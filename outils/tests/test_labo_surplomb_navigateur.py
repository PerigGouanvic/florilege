#!/usr/bin/env python3
"""Essai : le labo du surplomb (16 déc. ; Perig : une carte en surplomb peut-elle couvrir un
groupe sans qu'il faille descendre sous elle, et ne plus rien voir autour ?).

Ouvre l'espace inventé avec ?labo=surplomb, dans un Chrome sans écran au format téléphone :
- le panneau couvre un amas de quinze cartes ; de loin, il les cache toutes ;
- à la règle de Florilège (l'altitude suit la taille), dessous on voit le groupe et peu autour ;
- quatre fois plus haut, dessous on en voit nettement plus, et rien n'est caché ;
- qui s'efface : juste au-dessus, il est à demi transparent ; dessous, presque invisible.
Vérifie l'absence d'erreur ; garde des captures dans /tmp/labo-surplomb/.

Usage : python3 outils/tests/test_labo_surplomb_navigateur.py [chemin de Chrome]
"""

import asyncio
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
        for monte in (1, 4):
            await pg.evaluate(f"__essai.laboRegler({{monte: {monte}}})")
            for a in ("loin", "dessus", "dessous"):
                await pg.evaluate(f"__essai.laboFaire('{a}')")
                await pg.wait_for_timeout(2500)
                e = await pg.evaluate("__essai.labo()")
                mesures[(monte, a)] = (e["mesure"], e["opacite"])
                await pg.screenshot(path=str(SORTIE / f"altitude-{monte}-{a}.png"))
        e = await pg.evaluate("__essai.labo()")
        assert len(e["groupe"]) == 15, e
        m, _ = mesures[(1, "loin")]
        assert m["groupe"] == 15 and m["groupeCache"] == 15, m
        r1, o1 = mesures[(1, "dessous")]
        r4, o4 = mesures[(4, "dessous")]
        assert r1["au"] < 0 and r4["au"] < 0 and r1["caches"] == 0 and r4["caches"] == 0, (r1, r4)
        assert r1["groupe"] == 15 and r4["groupe"] == 15, (r1, r4)
        assert r4["ecran"] > 1.5 * r1["ecran"], (r1, r4)
        _, od = mesures[(1, "dessus")]
        assert 0.2 < od < 0.9 and o1 < 0.1, (od, o1)
        print(f"à la règle, dessous : {r1['ecran']} cartes à l'écran ; quatre fois plus haut : {r4['ecran']}")
        assert not erreurs, erreurs
        await b.close()


if __name__ == "__main__":
    s = servir()
    asyncio.run(essai(s.server_address[1]))
    print("ok")
