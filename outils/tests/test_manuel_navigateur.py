#!/usr/bin/env python3
"""Le manuel dans la page : premier dans les commandes de Flora (⋯ comme tout),
chaque fonction avec sa couleur, ses instructions au toucher, les couleurs qui
filtrent, le retour du téléphone qui referme. Captures dans /tmp/manuel/.

Usage : python3 outils/tests/test_manuel_navigateur.py [chemin de Chrome]
"""

import asyncio
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/manuel")


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width": 412, "height": 860}, device_scale_factor=2, has_touch=True)
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_timeout(3000)
        await pg.click("#flora")
        await pg.wait_for_timeout(300)
        await pg.click(".flora-bulle-commandes summary")   # ⋯ : les dernières, le manuel en tête
        await pg.wait_for_timeout(300)
        rangee = await pg.eval_on_selector_all(".flora-frequents > *", "l => l.map(x => x.id)")
        await pg.screenshot(path=str(SORTIE / "1-menu.png"))
        await pg.click(".flora-bulle-commandes summary")   # tout : le manuel, première section
        await pg.wait_for_timeout(300)
        tout = await pg.eval_on_selector_all(".flora-bulle-commandes > section", "l => l.map(x => x.className)")
        await pg.click("#manuel")
        await pg.wait_for_selector("#manuel-vue li.entree")
        entrees = await pg.eval_on_selector_all("#manuel-vue li.entree", "l => l.map(x => x.dataset.couleur)")
        await pg.screenshot(path=str(SORTIE / "2-manuel.png"))
        await pg.click("#manuel-vue li.entree:nth-of-type(1) > button")
        corps = await pg.eval_on_selector("#manuel-vue li.entree .corps", "c => c.hidden ? '' : c.textContent")
        await pg.screenshot(path=str(SORTIE / "3-instructions.png"))
        await pg.click("#manuel-vue .couleurs button[data-couleur=orange]")
        oranges = await pg.eval_on_selector_all("#manuel-vue li.entree", "l => l.filter(x => !x.hidden).map(x => x.dataset.couleur)")
        await pg.screenshot(path=str(SORTIE / "4-orange.png"))
        await pg.go_back()   # le retour du téléphone
        await pg.wait_for_timeout(300)
        reste = await pg.locator("#manuel-vue").count()
        # et le bouton × : rouvert puis refermé
        await pg.click("#flora"); await pg.wait_for_timeout(300)
        await pg.click(".flora-bulle-commandes summary"); await pg.wait_for_timeout(300)
        await pg.click("#manuel")
        await pg.wait_for_selector("#manuel-vue li.entree")
        await pg.click("#manuel-vue .fermer")
        await pg.wait_for_timeout(300)
        ferme = await pg.locator("#manuel-vue").count()
        await b.close()
    assert not erreurs, erreurs
    assert rangee[0] == "manuel" and len(rangee) == 5, rangee
    assert tout[0] == "manuel", tout
    assert len(entrees) >= 30 and set(entrees) <= {"vert", "jaune", "orange", "rouge"}, entrees
    assert "État" in corps, corps
    assert oranges and set(oranges) == {"orange"} and len(oranges) == entrees.count("orange"), oranges
    assert reste == 0 and ferme == 0, (reste, ferme)
    print(f"manuel (navigateur) : en tête du menu, {len(entrees)} fonctions, instructions, filtre par couleur, "
          "retour et × qui referment : bon")


if __name__ == "__main__":
    s = servir()
    asyncio.run(essai(s.server_address[1]))
