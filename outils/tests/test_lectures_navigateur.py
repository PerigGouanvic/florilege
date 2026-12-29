#!/usr/bin/env python3
"""Une vidéo lue en entier par l'application (29 déc.) : son texte au dos de la carte, et Flora qui le dit,
une seule fois ; une lecture coupée en route dit où. Pont Android imité, vidéos inventées.

Usage : python3 outils/tests/test_lectures_navigateur.py [chemin de Chrome]
"""
import asyncio
import json
import sys
import time
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

M = int(time.time() * 1000)
ID = ["7400000000000000010", "7400000000000000011"]
ECRITS = [{"t": M - (k + 1) * 3600000, "recu": M, "partage": True, "pastille": True, "texte": f"https://www.tiktok.com/@potager/video/{i}", "idv": i, "auteur": "potager"} for k, i in enumerate(ID)]
LECTURES = [{"id": "2", "idv": ID[1], "auteur": "potager", "etat": "en cours", "vivante": False, "etape": "J'écoute les paroles", "ecrit": "Arroser le matin"},
            {"id": "1", "idv": ID[0], "auteur": "potager", "etat": "fini", "paroles": "On sème les fèves au printemps", "ecrit": "Trois choses à savoir\n1. La terre"}]


async def essai(port):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, has_touch=True)
        await ctx.route("**/tiktok.com/**", lambda r: r.abort())
        pg, erreurs = await ctx.new_page(), []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.add_init_script("window.Florilege = { lectures: () => " + json.dumps(json.dumps(LECTURES)) + ", capturees: () => '[]', partages: () => '[]', version: () => '' };")
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_timeout(1200)
        await pg.evaluate("""e => { localStorage.setItem('florilege-ecrits-v1', JSON.stringify(e));
          for (const k of ['florilege-flora-bulle-fil', 'florilege-lectures-v1', 'florilege-lectures-dites-v1']) localStorage.removeItem(k); }""", ECRITS)
        await pg.reload()
        await pg.wait_for_timeout(6000)
        fil = await pg.evaluate("document.querySelector('.flora-bulle-fil').textContent")
        assert "On sème les fèves au printemps" in fil and "au dos de sa carte" in fil, fil
        assert "arrêtée en route (J'écoute les paroles)" in fil and "Arroser le matin" in fil, fil
        gardees = await pg.evaluate("JSON.parse(localStorage.getItem('florilege-lectures-v1'))")
        assert set(gardees) == set(ID), gardees
        n = fil.count("On sème les fèves")
        await pg.evaluate("window.florilegeLecture()")
        await pg.wait_for_timeout(500)
        fil = await pg.evaluate("document.querySelector('.flora-bulle-fil').textContent")
        assert fil.count("On sème les fèves") == n, "dit une seule fois"
        dos = await pg.evaluate("i => __essai.dos(i)", ID[0])
        assert "Les paroles" in dos and "On sème les fèves au printemps" in dos and "Écrit dans l'image" in dos, dos
        assert not erreurs, erreurs
        await b.close()
    print("les vidéos lues, dans la page : tout passe")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
