#!/usr/bin/env python3
"""Essai : le labo du surplomb (16 déc. ; Perig : une carte en surplomb peut-elle couvrir un
groupe sans qu'il faille descendre sous elle, et ne plus rien voir autour ?).

Ouvre l'espace inventé avec ?labo=surplomb, dans un Chrome sans écran au format téléphone :
- le panneau couvre un amas de quinze cartes ; de loin, il les cache toutes ;
- le panneau suit la règle de Florilège : son Z suit sa taille (1,2 p, taille × e^(0,45 p)) ;
- dessous, on voit le groupe et peu autour, rien n'est caché ;
- plus petit que le groupe, il est plus bas ;
- en plein écran, il est opaque et se lit ; plus près, il devient transparent : on voit tout
  le groupe à travers, depuis au-dessus ; dessous, presque invisible.
Vérifie l'absence d'erreur ; garde des captures dans /tmp/labo-surplomb/.

Usage : python3 outils/tests/test_labo_surplomb_navigateur.py [chemin de Chrome]
"""

import asyncio
import math
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/labo-surplomb")


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width": 412, "height": 860}, has_touch=True)
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?visite=1&neuve=1&jeu=riche&labo=surplomb")
        await pg.wait_for_function("window.__essai && __essai.labo && __essai.labo()", timeout=90000)
        await pg.wait_for_timeout(2500)
        mesures = {}
        for taille in (1.15, 0.4):
            await pg.evaluate(f"__essai.laboRegler({{taille: {taille}}})")
            for a in ("loin", "lecture", "dessus", "dessous"):
                await pg.evaluate(f"__essai.laboFaire('{a}')")
                await pg.wait_for_timeout(2500)
                e = await pg.evaluate("__essai.labo()")
                mesures[(taille, a)] = (e["mesure"], e["opacite"], e["c"])
                await pg.screenshot(path=str(SORTIE / f"taille-{taille}-{a}.png"))
        e = await pg.evaluate("__essai.labo()")
        assert len(e["groupe"]) == 15, e
        for (taille, a), (m, o, c) in mesures.items():
            assert abs(c["alt"] - 1.2 * c["p"]) < 1e-9 and abs(c["h"] - 0.8 * math.exp(0.45 * c["p"])) < 1e-6, c
        m, _, _ = mesures[(1.15, "loin")]
        assert m["groupe"] == 15 and m["groupeCache"] == 15, m
        r1, o1, c1 = mesures[(1.15, "dessous")]
        assert r1["au"] < 0 and r1["caches"] == 0 and r1["groupe"] >= 12, r1   # dessous : le champ est juste (une carte du groupe peut déborder)
        _, ol, _ = mesures[(1.15, "lecture")]
        rp, od, _ = mesures[(1.15, "dessus")]
        assert ol > 0.9 and od < 0.1 and o1 < 0.1, (ol, od, o1)
        assert rp["caches"] == 0 and rp["groupe"] == 15 and rp["au"] > 0, rp   # au-dessus, on voit tout à travers
        _, _, c4 = mesures[(0.4, "dessous")]
        assert c4["alt"] < c1["alt"], (c1, c4)
        print(f"sous le panneau : {r1['ecran']} cartes à l'écran ; plus petit, il est à {c4['alt']:.1f} au lieu de {c1['alt']:.1f}")
        assert not erreurs, erreurs
        await b.close()


if __name__ == "__main__":
    s = servir()
    asyncio.run(essai(s.server_address[1]))
    print("ok")
