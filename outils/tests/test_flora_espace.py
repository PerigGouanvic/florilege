#!/usr/bin/env python3
"""Essai de Flora dans l'espace (flora-espace.js), sans IA ni bulle.

Ouvre Florilège avec ?essai=auto dans un Chrome sans écran : la pastille est
lâchée sur une spica, douze spicae réparties sur toute la vie sont rassemblées
puis dispersées, on vole, on cadre, on montre, une fleur née d'un butinage se
pose au-dessus de sa voisine. Vérifie qu'aucune place gardée n'a changé après
la dispersion et que tout passe par le bus du contrat. Prend des captures au
format téléphone dans /tmp. Les images par seconde ne valent que sur le téléphone.

Usage : python3 outils/tests/test_flora_espace.py [chemin de Chrome] [jeu]
"""

import asyncio
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402
from playwright.async_api import async_playwright  # noqa: E402

JEU = sys.argv[2] if len(sys.argv) > 2 else "petit"


async def essai(port):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width": 412, "height": 860}, device_scale_factor=2, has_touch=True)
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu={JEU}")
        await pg.wait_for_timeout(1500)
        await pg.evaluate("localStorage.clear()")
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu={JEU}&essai=auto")
        r = None
        for k in range(120):
            await pg.wait_for_timeout(500)
            r = await pg.evaluate("window.__essaiEspace && window.__essaiEspace.resultat")
            if r is None and k == 6:
                await pg.screenshot(path="/tmp/flora-espace-posee.png")
            if r and r.get("fini"):
                break
        await pg.screenshot(path="/tmp/flora-espace-fin.png")
        # le rassemblement vu à l'écran
        await pg.click("text=Rassembler 12")
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path="/tmp/flora-espace-rassemblees.png")
        await pg.click("text=Disperser")
        await pg.wait_for_timeout(1500)
        journal = await pg.evaluate("document.querySelector('#flora-espace-essai pre').textContent")
        visible = await pg.evaluate("document.getElementById('erreur').textContent")
        await b.close()
    print(json.dumps(r, ensure_ascii=False, indent=1)[:2500])
    assert not erreurs, erreurs
    assert not visible, visible
    assert r and r["fini"], "l'essai automatique ne s'est pas terminé"
    assert r["posee"] and r["posee"]["type"] == "spica", r["posee"]
    assert r["suivie"] and r["suivie"]["visible"], r["suivie"]
    assert r["regard"] > 0
    assert r["rassembler"]["ok"] and r["ailleurs"] == 12, (r["rassembler"], r["ailleurs"])
    assert r["disperser"]["ok"] and r["ailleursApres"] == 0
    assert r["verifie"] is True, "des places ont changé après disperser"
    assert r["voler"]["ok"] and r["cadrer"]["ok"]
    assert r["fleur"]["ok"] and r["nApresFleur"] == 1 and r["fleurPlacee"], r
    assert r["fleurDecrite"]["type"] == "fleur", r["fleurDecrite"]
    assert r["chercher"] >= 1
    assert "aucune place gardée n'a changé" in journal, journal
    print("Flora dans l'espace : posée, accrochée, rassemblement et dispersion sans rien écrire, voyages, fleur au-dessus de sa voisine")
    print("captures : /tmp/flora-espace-posee.png, /tmp/flora-espace-rassemblees.png, /tmp/flora-espace-fin.png")


if __name__ == "__main__":
    s = servir()
    asyncio.run(essai(s.server_address[1]))
