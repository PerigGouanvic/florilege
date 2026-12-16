#!/usr/bin/env python3
"""Essai : la ligne du maintenant suit l'horloge (16 déc. ; Perig : « elle est toujours en retard »).

Ouvre Florilège avec le petit jeu, l'horloge du navigateur sous contrôle, puis :
- au départ, le présent est l'heure du chargement, à y = 0 ;
- la vue regardant le passé, trois heures plus tard (au retour dans l'appli) : le présent a
  avancé, l'heure qu'il est se trouve à y = 0, et la vue regarde toujours le même moment ;
- la vue regardant le présent, une heure plus tard (la minute qui passe) : elle reste au présent.
Vérifie l'absence d'erreur.

Usage : python3 outils/tests/test_present_navigateur.py [chemin de Chrome]
"""

import asyncio
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

HEURE = 3600_000


async def essai(port):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width": 412, "height": 860}, has_touch=True)
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.clock.install()
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_function("window.__essai && __essai.n() > 0", timeout=60000)
        await pg.clock.run_for(3000)
        d = await pg.evaluate("__essai.present()")
        assert abs(d["yHorloge"]) < 0.5, d

        # la vue sur le passé, puis trois heures sans l'appli
        d = await pg.evaluate("__essai.present()")
        await pg.evaluate(f"__essai.voirY({3 * d['demiHauteur'] + 5})")
        avant = await pg.evaluate("__essai.present()")
        assert avant["vueY"] > avant["demiHauteur"], avant
        await pg.clock.fast_forward(3 * HEURE)
        await pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
        apres = await pg.evaluate("__essai.present()")
        assert apres["t"] - avant["t"] > 2.9 * HEURE, (avant, apres)
        assert abs(apres["yHorloge"]) < 0.5, apres
        assert abs(apres["tVue"] - avant["tVue"]) < 60_000, (avant, apres)
        print("trois heures plus tard : le présent a suivi, la vue garde son moment")

        # la vue au présent, puis une heure : elle le suit
        await pg.evaluate("__essai.voirY(0.5)")
        await pg.clock.fast_forward(HEURE)
        await pg.clock.run_for(61_000)
        d = await pg.evaluate("__essai.present()")
        assert abs(d["yHorloge"]) < 0.5 and abs(d["vueY"] - 0.5) < 1e-6, d
        print("au présent, une heure plus tard : y =", round(d["vueY"], 2), "t =", d["t"])

        assert not erreurs, erreurs
        await b.close()


if __name__ == "__main__":
    s = servir()
    asyncio.run(essai(s.server_address[1]))
    print("ok")
