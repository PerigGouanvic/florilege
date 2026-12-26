#!/usr/bin/env python3
"""Demander à Flora où en est une de ses fonctions, dans la page, comme ça vient (26 déc.).

L'IA du téléphone est fausse et compte les fois où on l'appelle. Données inventées.

- Les phrases mêmes de la panne (« Où en en sont les doi », un mot doublé par la dictée) ont leur réponse.
- Le nombre dit est le vrai : les cartes TikTok de l'espace, la corbeille, les liens.
- Le bouton sous la réponse lance la fonction ; « il y en a combien ? », juste après, parle encore d'elle.
- Une petite faute de l'IA (« ACTION lancer ») n'est pas nécessaire : aucune de ces réponses ne l'appelle.
- Ce qui a été dit sans l'IA est dans la conversation que l'IA lira ; rien des jardins n'y entre.
Captures dans /tmp/fonctions/.

Usage : python3 outils/tests/test_fonctions_navigateur.py
"""

import asyncio
import re
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402
from test_discuter_navigateur import APPLI, DERNIERE  # noqa: E402

SORTIE = Path("/tmp/fonctions")
RESERVE = """
window.Florilege.reserve = () => JSON.stringify({ attente: Array(28).fill(0).map((_, k) => '10.9999/a' + k), colles: ['10.9999/z1', '10.9999/z2', '10.9999/z3', '10.9999/z4'], lieux: {}, site: 'biblio.example', pause: true, prudente: true, acces: true });
localStorage.setItem('florilege-flora-cerveau', 'local');
"""


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=2, has_touch=True)
        await ctx.add_init_script(APPLI + RESERVE)
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit&visite=non")
        await pg.click("#flora")
        await pg.wait_for_selector("#texte")

        # la dernière réponse, neuve (deux questions peuvent avoir la même réponse)
        marquer = "document.querySelectorAll('.flora-bulle-fil > li').forEach(l => l.dataset.vu = 1)"

        async def fini(dit):
            await pg.wait_for_function("""([sel, dit]) => { const l = document.querySelector(sel), t = l?.textContent.trim(); return t && !l.dataset.vu && t !== dit; }""", arg=[DERNIERE, dit], timeout=15000)
            await pg.wait_for_timeout(300)
            return (await pg.text_content(DERNIERE)).strip()

        async def dire(texte):
            await pg.evaluate(marquer)
            await pg.fill("#texte", texte)
            await pg.click("#poser")
            return await fini(texte)

        boutons = lambda: pg.eval_on_selector_all(DERNIERE + " button", "l => l.map(b => b.textContent.trim())")  # noqa: E731

        # ── les phrases de la panne ──
        for phrase in ["Il y a combien de DOI en tout", "Où en en sont les doi"]:
            dit = await dire(phrase)
            assert re.search(r"\b(32|28)\b", dit), (phrase, dit)
        await pg.screenshot(path=str(SORTIE / "1-doi.png"))

        # ── le vrai nombre ──
        n = await pg.evaluate("window.florilegeEssai?.videos?.() ?? null")
        dit = await dire("combien de vidéos TikTok sont entrées dans ma carte ?")
        lu = int(re.sub(r"\D", "", re.search(r"^([\d\s\u00a0\u202f]+)", dit).group(1)))
        assert lu > 0 and (n is None or n == lu), dit
        assert "corbeille est vide" in await dire("y a-tu de quoi dans la corbeille"), "la corbeille"
        assert "aucune carte" in (await dire("combien de liens j'ai faits ?")).lower()

        # ── le bouton lance ; la suite parle encore de la même chose ──
        dit = await dire("où en est la réparation des images ?")
        assert "image" in dit and await boutons() == ["Réparer les images"], (dit, await boutons())
        await pg.screenshot(path=str(SORTIE / "2-images.png"))
        suite = await dire("il en reste combien ?")
        assert "image" in suite, suite
        await pg.evaluate(marquer)
        await pg.click(f"{DERNIERE} button:text-is('Réparer les images')")
        lance = await fini("")
        assert "réparer en série" in lance, lance   # la fausse application n'a pas la série : c'est bien elle qui répond

        # ── ce qui ne se voit pas d'ici se dit ──
        dit = await dire("de quand date ma sauvegarde ?")
        assert "Je ne peux pas le voir d'ici" in dit or "sauvegard" in dit.lower(), dit

        # ── répondre à la question de Flora n'est pas demander où en est une fonction ──
        contrat = "./flora-contrat.js"
        await pg.evaluate("""async c => { const m = await import(new URL(c, location.href).href); window.__dits = []; m.ecouter('flora:dire', d => __dits.push(d));
            m.emettre('flora:message', { id: 'q1', de: 'flora', texte: 'Je cherche où ?', quand: Date.now() }); }""", contrat)
        ia = await pg.evaluate("window.__ia")
        await dire("mes photos")
        assert await pg.evaluate("__dits") == [{"texte": "mes photos", "repond": True}], await pg.evaluate("__dits")
        await pg.evaluate("n => { window.__ia = n; }", ia)

        # ── la mémoire de la conversation : les nombres y sont, les jardins non ──
        assert "jardin" in (await dire("combien de jardins j'ai ?")).lower()
        assert await pg.evaluate("window.__ia") == 0, "aucune de ces réponses n'appelle l'IA"
        mem = await pg.evaluate("Object.entries(localStorage).filter(([k]) => /flora/.test(k) && /memoire|cerveau|conv/.test(k)).map(([k, v]) => v).join('\\n')")
        assert "28" in mem and "image" in mem, mem[:400]
        assert "jardin" not in mem.lower(), "rien des jardins dans ce que l'IA lira"
        assert "biblio.example" not in mem, "le site reste dans le téléphone"

        assert not erreurs, erreurs
        await b.close()


def main():
    s = servir()
    try:
        asyncio.run(essai(s.server_address[1]))
    finally:
        s.shutdown()
    print("où en sont les fonctions (navigateur) : le dire, le lancer, s'en souvenir : bon")


if __name__ == "__main__":
    main()
