#!/usr/bin/env python3
"""Essai des vecteurs des conversations dans la page, sans réseau.

Range 150 conversations inventées, garde une fausse clé, remplace OpenRouter
par une fausse réponse (le premier modèle sans fournisseur sans rétention),
puis dans Flora › ⋯ › Outils : « Vectoriser les conversations » fait un paquet
et dit le prix du reste ; « Continuer » fait le reste ; « Effacer » vide.
Captures dans /tmp/vecteurs/.

Usage : python3 outils/tests/test_vecteurs_navigateur.py [chemin de Chrome]
"""

import asyncio
import json
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/vecteurs")
CORPS = "\n".join([json.dumps({"format": "florilege-corps-1"})] + [json.dumps({"uuid": f"u{i:03d}", "tours": [["personne", f"Question {i} ?"], ["ia", f"Réponse inventée numéro {i}, assez longue pour faire un passage."]]}) for i in range(150)])
FICHIER = json.dumps({"format": "florilege-conversations-1", "source": "sourcefictive", "conversations": [
    {"uuid": f"u{i:03d}", "t": 1700000000000 + i * 3600000, "titre": f"Sujet inventé {i}", "question": f"Question {i}", "verso": f"Réponse {i}", "n": 2}
    for i in range(150)]})


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        usage = {"v": 2.0}
        modeles = []

        async def cle(route):
            await route.fulfill(json={"data": {"usage": usage["v"]}})

        async def emb(route):
            d = json.loads(route.request.post_data)
            modeles.append(d["model"])
            assert d["provider"] == {"data_collection": "deny", "zdr": True}, d
            if d["model"] == "qwen/qwen3-embedding-8b":
                await route.fulfill(status=404, json={"error": {"message": "No endpoints found matching your data policy"}})
                return
            usage["v"] += 0.0002 * len(d["input"])
            await route.fulfill(json={"model": d["model"], "usage": {"prompt_tokens": 30 * len(d["input"])},
                                      "data": [{"index": i, "embedding": [((i + k) % 5) - 2 for k in range(3072)]} for i in range(len(d["input"]))]})
        await ctx.route("https://openrouter.ai/api/v1/key", cle)
        await ctx.route("https://openrouter.ai/api/v1/embeddings", emb)

        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_timeout(2500)
        r = await pg.evaluate("""async f => { const c = await import('./conversations.js?v=20261203-0500'); return c.ranger(f, 'essai.json'); }""", FICHIER)
        assert r["total"] == 150, r
        nc = await pg.evaluate("""async t => { const c = await import('./corps.js?v=20261205-2000'); return c.ranger(new Blob([t])); }""", CORPS)
        assert nc == 150, nc
        await pg.evaluate("localStorage.setItem('florilege-flora-cle-openrouter', 'sk-or-v1-essai')")
        await pg.reload()
        await pg.wait_for_timeout(2500)

        await pg.click("#flora")
        await pg.wait_for_timeout(300)
        await pg.click(".flora-bulle-commandes summary")   # ⋯ : les plus utilisées
        await pg.click(".flora-bulle-commandes summary")   # tout : les vecteurs sont dans Outils
        await pg.wait_for_timeout(600)
        etat = await pg.text_content(".flora-vecteurs-etat")
        assert "150 conversations à vectoriser, entières" in etat, etat
        await pg.locator("#flora-vecteurs-lancer").scroll_into_view_if_needed()
        await pg.click("#flora-vecteurs-lancer")
        await pg.wait_for_function("document.querySelector('.flora-vecteurs-etat').textContent.includes('100 conversations sur 150')", timeout=10000)
        etat = await pg.text_content(".flora-vecteurs-etat")
        assert "openai/text-embedding-3-large" in etat and "(100 passages)" in etat and "0,02 $" in etat and "Reste 50" in etat, etat
        bouton = await pg.text_content("#flora-vecteurs-lancer")
        assert "Continuer (environ 0,01 $)" in bouton, bouton
        await pg.screenshot(path=str(SORTIE / "1-premier-paquet.png"))
        # la carte du fil propose de continuer
        carte = pg.locator(".flora-bulle-fil li.vecteurs").last
        assert "Je continue ?" in await carte.text_content(), await carte.text_content()
        # sans carte (fil effacé), rouvrir Florilège la repropose
        await pg.evaluate("localStorage.removeItem('florilege-flora-bulle-fil')")
        await pg.reload(); await pg.wait_for_timeout(2500)
        await pg.click("#flora"); await pg.wait_for_timeout(1200)
        # la reproposition est une nouvelle (14 déc.) : elle entre dans le fil quand on la touche
        await pg.locator(".flora-nouvelles").wait_for(state="visible", timeout=10000)
        await pg.click(".flora-nouvelles")
        carte = pg.locator(".flora-bulle-fil li.vecteurs").last
        assert "100 conversations sur 150 sont faites" in await carte.text_content(), await pg.text_content(".flora-bulle-fil")
        assert await pg.locator(".flora-bulle-fil li.vecteurs").count() == 1
        await pg.screenshot(path=str(SORTIE / "1b-carte.png"))
        await carte.locator("button[data-choix=continuer]").click()
        await pg.wait_for_function("document.querySelector('.flora-vecteurs-etat').textContent.includes('Tout est fait')", timeout=10000)
        assert await pg.is_hidden("#flora-vecteurs-lancer")
        assert "Lancé" in await carte.text_content() or "En cours" in await carte.text_content()
        await pg.click(".flora-bulle-commandes summary"); await pg.click(".flora-bulle-commandes summary")
        await pg.wait_for_timeout(300)
        fil = await pg.text_content("#bulle")
        assert "les 150 conversations sont faites" in fil, fil[-400:]
        await pg.screenshot(path=str(SORTIE / "2-fini.png"))
        n = await pg.evaluate("""async () => { const v = await import('./vecteurs.js?v=20261205-2000'); const t = await v.magasinTelephone().tous(); return [t.size, t.get('u042').length]; }""")
        assert n == [150, 256], n
        q = await pg.evaluate("""async () => { const v = await import('./vecteurs.js?v=20261205-2000'); const p = (await v.magasinTelephone().passages()).get('u042'); return [p.n, p.tours[0], p.q.length]; }""")
        assert q == [1, 1, 256], q
        assert modeles.count("qwen/qwen3-embedding-8b") == 1 and modeles.count("openai/text-embedding-3-large") == 2, modeles
        await pg.click("#flora-vecteurs-effacer")
        await pg.wait_for_function("document.querySelector('.flora-vecteurs-etat').textContent.includes('à vectoriser')", timeout=5000)
        assert not erreurs, erreurs
        assert not (await pg.text_content("#erreur") or "").strip(), await pg.text_content("#erreur")
        await b.close()
    print("vecteurs (navigateur) : ok")


if __name__ == "__main__":
    s = servir()
    asyncio.run(essai(s.server_address[1]))
