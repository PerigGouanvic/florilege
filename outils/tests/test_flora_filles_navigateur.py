#!/usr/bin/env python3
"""Les filles de Flora dans la page (25 déc.), sans réseau : une fausse IA, des notes inventées.

- « envoie la désherbeuse » : elle part seule, la carte du fil dit où elle en est, et au retour
  la nouvelle attend dans « Les nouvelles de Flora » ;
- sa récolte se regarde une trouvaille à la fois ; « Corbeille » jette le double, et lui seul ;
- « envoie la relieuse sur le figuier » : un lien proposé avec les mots des deux notes ; « Relier »
  le pose, « Non » n'en pose pas ;
- rien ne change dans la carte tant qu'on n'a pas dit oui. Captures dans /tmp/flora-filles/.

Usage : python3 outils/tests/test_flora_filles_navigateur.py
"""

import asyncio
import json
import sys
from datetime import datetime
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/flora-filles")
T = lambda j: int(datetime.fromisoformat(j + "T10:00").timestamp() * 1000)
NOTES = [{"t": T(j), "recu": T(j), "texte": x} for j, x in [
    ("2024-05-03", "Planté le figuier du jardin contre le mur du sud. Il faudrait le tailler l'an prochain."),
    ("2024-05-04", "Acheter du pain et des timbres pour la carte de Noël."),
    ("2025-02-11", "La marée était basse, on a marché jusqu'à l'île."),
    ("2025-02-12", "La marée était basse, on a marché jusqu'à l'île."),
    ("2026-09-02", "Trois figues mûres sur le figuier du jardin, mangées debout."),
]]


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    recus = []

    async def chat(route):
        d = json.loads(route.request.post_data)
        q = d["messages"][-1]["content"]
        recus.append(q)
        rep = "1" if "par son numéro" in q or "par un numéro" in q else "RIEN"
        await route.fulfill(json={"model": d.get("model"), "choices": [{"message": {"role": "assistant", "content": rep}}], "usage": {}})

    async with async_playwright() as p:
        nav = await p.chromium.launch(executable_path=CHROME, args=["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"])
        ctx = await nav.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True, is_mobile=True, service_workers="block")
        await ctx.route("https://openrouter.ai/**", lambda r: r.fulfill(status=404, body="{}"))
        await ctx.route("https://openrouter.ai/api/v1/chat/completions", chat)
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_timeout(1500)
        await pg.evaluate("n => { localStorage.setItem('florilege-ecrits-v1', JSON.stringify(n)); localStorage.setItem('florilege-flora-cle-openrouter', 'sk-or-v1-essai'); }", NOTES)
        await pg.reload()
        await pg.wait_for_function("window.__essai && __essai.notes().length >= 5", timeout=20000)

        filles = lambda: pg.evaluate("JSON.parse(localStorage.getItem('florilege-flora-filles-v1') || '{\"filles\":[]}').filles")
        ecrits = lambda: pg.evaluate("JSON.parse(localStorage.getItem('florilege-ecrits-v1')).length")
        fil = lambda: pg.eval_on_selector_all(".flora-bulle-fil > li", "l => l.map(x => x.innerText)")

        async def dire(t):
            if not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"):
                await pg.click("#flora")
                await pg.wait_for_timeout(250)
            await pg.fill("#texte", t)
            await pg.click("#poser")

        async def toucher(debut):
            await pg.evaluate("d => { const b = [...document.querySelectorAll('.flora-bulle-fil > li button')].filter(x => x.textContent.trim().startsWith(d) && x.offsetParent && !x.disabled).at(-1); if (!b) throw new Error('pas de bouton « ' + d + ' »'); b.click(); }", debut)
            await pg.wait_for_timeout(400)

        async def revenue(metier):
            # les filles laissent d'abord finir la conversation (douze secondes de silence)
            await pg.wait_for_function("m => JSON.parse(localStorage.getItem('florilege-flora-filles-v1') || '{\"filles\":[]}').filles.some(f => f.metier === m && /finie|vide|pause/.test(f.etat))", arg=metier, timeout=60000)
            f = [x for x in await filles() if x["metier"] == metier][-1]
            assert f["etat"] == "finie", f
            return f

        # ── la désherbeuse : un double, trouvé sans l'IA ──
        await dire("envoie la désherbeuse")
        await pg.wait_for_function("[...document.querySelectorAll('.flora-bulle-fil > li')].some(l => /La désherbeuse/.test(l.innerText))", timeout=8000)
        f = await revenue("desherbeuse")
        doubles = [r for r in f["recolte"] if "marée" in r["cartes"][0]["titre"]]
        assert len(doubles) == 1 and doubles[0]["cartes"][0]["t"] == T("2025-02-12"), f["recolte"]
        assert not recus, "sans l'IA"
        assert await ecrits() == 5, "elle n'a rien touché"
        nouvelles = await pg.evaluate("localStorage.getItem('florilege-flora-nouvelles') || Object.entries(localStorage).filter(([k]) => /nouvelles/.test(k)).map(x => x[1]).join()")
        assert "La désherbeuse est revenue" in nouvelles, nouvelles[:400]
        await toucher("Voir la récolte")
        await pg.screenshot(path=str(SORTIE / "1-desherbeuse.png"))
        assert any("À jeter ?" in x for x in await fil()), await fil()
        while "marée" not in (await fil())[-1]:
            await toucher("Non")
        await toucher("Corbeille")
        await pg.wait_for_function("Object.entries(localStorage).some(([k, v]) => /corbeille/.test(k) && /marée/.test(v))", timeout=8000)
        await pg.wait_for_function("__essai.notes().filter(n => /marée/.test(n.texte)).length === 1", timeout=8000)

        # ── la relieuse : un lien, avec les mots des deux notes ──
        liens = lambda: pg.evaluate("Object.entries(localStorage).filter(([k]) => /lien/.test(k)).map(x => x[1]).join()")
        avant = await liens()
        await dire("envoie la relieuse sur le figuier")
        f = await revenue("relieuse")
        assert await liens() == avant, "rien n'est lié avant le oui"
        assert recus and all(len(q) < 6000 for q in recus), "de petites questions"
        await toucher("Voir la récolte")
        await pg.screenshot(path=str(SORTIE / "2-relieuse.png"))
        dernier = (await fil())[-1]
        assert "Un lien ?" in dernier and "Planté le figuier" in dernier and "Trois figues mûres" in dernier, dernier
        await toucher("Relier")
        await pg.wait_for_function("a => Object.entries(localStorage).filter(([k]) => /lien/.test(k)).map(x => x[1]).join() !== a", arg=avant, timeout=8000)

        # ── où en sont-elles ? ──
        await dire("où en sont tes filles ?")
        await pg.wait_for_timeout(500)
        assert any("Mes filles" in x and "La relieuse" in x and "La désherbeuse" in x for x in await fil()), await fil()
        await pg.screenshot(path=str(SORTIE / "3-les-filles.png"))
        assert not erreurs, erreurs
        await nav.close()
    print("filles de Flora dans la page : tout passe")


def main():
    s = servir()
    try:
        asyncio.run(essai(s.server_address[1]))
    finally:
        s.shutdown()


if __name__ == "__main__":
    main()
