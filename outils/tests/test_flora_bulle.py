#!/usr/bin/env python3
"""Essai de la bulle de Flora (chantier flora-bulle), sans IA ni espace.

Ouvre Florilège avec le petit jeu et la fausse Flora (?flora-bulle-essai=1),
dans un Chrome sans écran au format téléphone, puis : ouvre la bulle, parle à
Flora, attend sa réponse, passe en ✎ et pose un texte, déplie les commandes,
tire la poignée. Vérifie le fil et l'absence d'erreur ; garde des captures
d'écran dans /tmp/flora-bulle/.

Usage : python3 outils/tests/test_flora_bulle.py [chemin de Chrome]
"""

import asyncio
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/flora-bulle")


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=2, has_touch=True)
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit&flora-bulle-essai=1")
        await pg.wait_for_timeout(2500)
        await pg.evaluate("localStorage.removeItem('florilege-flora-bulle-fil')")

        await pg.click("#flora")
        await pg.wait_for_timeout(300)
        await pg.screenshot(path=str(SORTIE / "1-ouverte.png"))

        await pg.fill("#texte", "Bonjour Flora")
        await pg.click("#poser")
        await pg.wait_for_timeout(1300)
        fil = await pg.eval_on_selector_all(".flora-bulle-fil li", "l => l.map(x => x.className + ':' + x.textContent)")
        assert any(f.startswith("personne:Bonjour Flora") for f in fil), fil
        assert any(f.startswith("flora:") for f in fil), fil
        await pg.screenshot(path=str(SORTIE / "2-conversation.png"))

        await pg.click("#flora-bulle-mode")
        assert await pg.eval_on_selector("#bulle", "b => b.classList.contains('poser')")
        await pg.fill("#texte", "Une pensée posée au présent")
        await pg.screenshot(path=str(SORTIE / "3-poser.png"))
        await pg.click("#poser")
        await pg.wait_for_timeout(600)
        fil = await pg.eval_on_selector_all(".flora-bulle-fil li", "l => l.map(x => x.className)")
        assert "fleur" in fil, fil
        assert await pg.evaluate("__essai.n()") > 0

        await pg.click("#flora")
        await pg.wait_for_timeout(300)
        await pg.click(".flora-bulle-commandes summary")
        await pg.wait_for_timeout(200)
        await pg.screenshot(path=str(SORTIE / "4-commandes.png"))
        assert await pg.is_visible("#tout")

        # tirer la poignée agrandit la bulle
        h0 = await pg.eval_on_selector("#bulle", "b => b.getBoundingClientRect().height")
        poi = await pg.eval_on_selector(".flora-bulle-poignee", "p => { const r = p.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }")
        vers_haut = await pg.eval_on_selector("#bulle", "b => b.classList.contains('vers-haut')")
        await pg.mouse.move(*poi)
        await pg.mouse.down()
        await pg.mouse.move(poi[0], poi[1] + (-150 if vers_haut else 150), steps=6)
        await pg.mouse.up()
        h1 = await pg.eval_on_selector("#bulle", "b => b.getBoundingClientRect().height")
        assert h1 > h0 + 50, (h0, h1)
        await pg.screenshot(path=str(SORTIE / "5-agrandie.png"))

        assert not erreurs, erreurs

        # la bulle seule (bulle.html, ouverte par la bulle Android) : même fil,
        # et ce qu'on y pose rejoint la carte quand on y revient
        seule = await ctx.new_page()
        await seule.set_viewport_size({"width": 360, "height": 640})
        seule.on("pageerror", lambda e: erreurs.append(str(e)))
        await seule.goto(f"http://127.0.0.1:{port}/app/bulle.html")
        await seule.wait_for_timeout(800)
        fil = await seule.eval_on_selector_all(".flora-bulle-fil li", "l => l.map(x => x.className)")
        assert "fleur" in fil and "personne" in fil, fil
        if not await seule.eval_on_selector("#bulle", "b => b.classList.contains('poser')"):
            await seule.click("#flora-bulle-mode")
        n0 = await pg.evaluate("__essai.n()")
        await seule.fill("#texte", "Posée depuis la bulle")
        await seule.click("#poser")
        await seule.wait_for_timeout(300)
        ecrits = await seule.evaluate("JSON.parse(localStorage.getItem('florilege-ecrits-v1')).map(e => e.texte)")
        assert "Posée depuis la bulle" in ecrits, ecrits
        await seule.screenshot(path=str(SORTIE / "6-seule.png"))
        await pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
        await pg.wait_for_timeout(500)
        assert await pg.evaluate("__essai.n()") == n0 + 1
        # ce que l'assistant du téléphone a vu (pont simulé) : Flora le dit et prépare l'adresse
        await seule.add_init_script("""window.FloraBulle = { prendreEcran: (() => { let s = JSON.stringify({ titre: 'Une page inventée', url: 'https://exemple.org/article', app: 'com.android.chrome' }); return () => { const r = s; s = null; return r; }; })() };""")
        await seule.reload()
        await seule.wait_for_timeout(800)
        dernier = await seule.eval_on_selector_all(".flora-bulle-fil li.flora", "l => l.at(-1).textContent")
        assert "exemple.org/article" in dernier, dernier
        assert "exemple.org/article" in await seule.input_value("#texte")
        await seule.screenshot(path=str(SORTIE / "7-ecran.png"))
        assert not erreurs, erreurs
        await b.close()
        print("bulle : fil, réponse, fleur, commandes, poignée, bulle seule, écran vu : bon")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
