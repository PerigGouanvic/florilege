#!/usr/bin/env python3
"""Essai des coins dans Florilège (12 déc.) : la tête de Flora poussée dans l'angle
en haut à droite ouvre l'aperçu des applications du téléphone ; dans l'angle en bas
à droite, elle ramène l'appli d'avant.

Ouvre Florilège avec le petit jeu et la fausse Flora (?flora-bulle-essai=1) dans
un Chrome sans écran au format téléphone, puis :
- sans l'application (pas de pont Android), pas de coin ;
- avec un faux pont `Florilege.applis` : le coin paraît quand on emporte la tête ;
  lâchée juste sous l'angle, elle se range en haut à droite (pas d'aperçu) ;
  poussée dans l'angle, le coin s'allume, l'aperçu est demandé une fois, la tête
  regagne sa place et ne se dit pas lâchée sur la carte ;
- le pont répond « acces » (service d'accessibilité pas activé) : Flora dit quoi
  activer, dans sa bulle ;
- en bas à droite (faux pont `Florilege.precedente`) : lâchée près de l'angle, elle se
  range (là où elle se met d'elle-même) ; poussée dans l'angle, l'appli d'avant est
  demandée une fois et elle regagne sa place ; « aucune » : Flora dit qu'elle apprend.
Vérifie l'absence d'erreur ; garde des captures dans /tmp/coin-applis/.

Usage : python3 outils/tests/test_coin_applis_navigateur.py
"""

import asyncio
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/coin-applis")
CENTRE = "f => { const r = f.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }"


async def emporter(pg, vers, pendant=None):
    """Emporte la tête jusqu'à `vers` ; `pendant` est évalué doigt posé, avant de lâcher."""
    c = await pg.eval_on_selector("#flora", CENTRE)
    await pg.mouse.move(*c)
    await pg.mouse.down()
    await pg.mouse.move(*vers, steps=10)
    vu = await pg.evaluate(pendant) if pendant else None
    await pg.mouse.up()
    await pg.wait_for_timeout(500)
    return c, vu


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit&flora-bulle-essai=1")
        await pg.wait_for_timeout(2500)
        await pg.evaluate("window.__lachee = 0; __floraEssai.ecouter('flora:lachee', () => __lachee++); 0")
        larg = await pg.evaluate("innerWidth")

        # ── sans l'application : pas de coin ───────────────────────────────────
        _, coin = await emporter(pg, (larg - 10, 10), "!!document.querySelector('.flora-coin-applis')")
        assert coin is False, "pas de coin hors de l'application"
        assert await pg.evaluate("__lachee") == 1
        x, y = await pg.eval_on_selector("#flora", "f => [f.getBoundingClientRect().x, f.getBoundingClientRect().y]")
        assert x >= 0 and y >= 0, (x, y)   # dans l'écran

        # ── avec le pont : le coin paraît ; juste sous l'angle, elle se range ──
        await pg.evaluate("""window.__applis = 0; window.__reponse = 'ok'; window.__prec = 0; window.__repPrec = 'ok';
            window.Florilege = { applis: () => { __applis++; return __reponse; }, precedente: () => { __prec++; return __repPrec; } }; 0""")
        await emporter(pg, (200, 400))   # au milieu, pour partir de là
        _, vu = await emporter(pg, (larg - 60, 70), """(() => { const c = document.querySelector('.flora-coin-applis');
            return c && { allume: c.classList.contains('allume'), r: c.getBoundingClientRect().toJSON() }; })()""")
        assert vu and not vu["allume"], vu
        assert abs(vu["r"]["right"] - larg) < 1 and abs(vu["r"]["top"]) < 1, vu   # dans l'angle
        assert await pg.evaluate("__applis") == 0
        assert not await pg.evaluate("!!document.querySelector('.flora-coin-applis')"), "le coin part au lâcher"
        assert await pg.evaluate("__lachee") == 3
        haut = await pg.eval_on_selector("#flora", "f => [f.getBoundingClientRect().right, f.getBoundingClientRect().top]")
        retenue = await pg.evaluate("JSON.parse(localStorage.getItem('florilege-flora-pos'))")
        await pg.screenshot(path=str(SORTIE / "1-sous-l-angle.png"))

        # ── poussée dans l'angle : l'aperçu, et elle regagne sa place ─────────
        _, vu = await emporter(pg, (larg - 8, 8), """(() => { const c = document.querySelector('.flora-coin-applis');
            const f = document.getElementById('flora').getBoundingClientRect();
            return c && { allume: c.classList.contains('allume'), droite: f.right, haut: f.top }; })()""")
        assert vu and vu["allume"], vu
        assert vu["droite"] > larg and vu["haut"] < 0, vu   # à moitié hors de l'écran pendant qu'on la pousse
        assert await pg.evaluate("__applis") == 1
        assert await pg.evaluate("__lachee") == 3, "pas lâchée sur la carte"
        assert await pg.evaluate("JSON.parse(localStorage.getItem('florilege-flora-pos'))") == retenue
        pos = await pg.eval_on_selector("#flora", "f => [f.getBoundingClientRect().right, f.getBoundingClientRect().top]")
        assert abs(pos[0] - haut[0]) < 2 and abs(pos[1] - haut[1]) < 2, (pos, haut)
        assert not await pg.is_visible("#bulle")

        # ── le service d'accessibilité pas activé : Flora le dit ───────────────
        await pg.evaluate("window.__reponse = 'acces'; 0")
        await emporter(pg, (larg - 8, 8))
        assert await pg.evaluate("__applis") == 2
        assert await pg.is_visible("#bulle")
        assert "Flora (lasso)" in await pg.inner_text("#bulle")
        await pg.screenshot(path=str(SORTIE / "2-acces.png"))

        # ── en bas à droite : près de l'angle, elle se range ; dans l'angle, l'appli d'avant
        bas = await pg.evaluate("innerHeight")
        n = await pg.evaluate("__lachee")
        _, vu = await emporter(pg, (larg - 45, bas - 60), """(() => { const c = document.querySelector('.flora-coin-precedente');
            return c && { allume: c.classList.contains('allume'), r: c.getBoundingClientRect().toJSON() }; })()""")
        assert vu and not vu["allume"], vu
        assert abs(vu["r"]["right"] - larg) < 1 and abs(vu["r"]["bottom"] - bas) < 1, vu   # dans l'angle du bas
        assert await pg.evaluate("__prec") == 0
        assert await pg.evaluate("__lachee") == n + 1
        ici = await pg.eval_on_selector("#flora", "f => [f.getBoundingClientRect().right, f.getBoundingClientRect().bottom]")
        assert ici[0] <= larg and ici[1] <= bas, ici   # rangée dans l'écran, en bas à droite
        await pg.screenshot(path=str(SORTIE / "3-pres-du-bas.png"))
        _, vu = await emporter(pg, (larg - 8, bas - 8), """(() => { const c = document.querySelector('.flora-coin-precedente');
            return c && c.classList.contains('allume'); })()""")
        assert vu, "le coin du bas s'allume"
        assert await pg.evaluate("__prec") == 1 and await pg.evaluate("__applis") == 2
        assert await pg.evaluate("__lachee") == n + 1, "pas lâchée sur la carte"
        pos = await pg.eval_on_selector("#flora", "f => [f.getBoundingClientRect().right, f.getBoundingClientRect().bottom]")
        assert abs(pos[0] - ici[0]) < 2 and abs(pos[1] - ici[1]) < 2, (pos, ici)
        await pg.evaluate("window.__repPrec = 'aucune'; 0")
        await emporter(pg, (larg - 8, bas - 8))
        assert await pg.evaluate("__prec") == 2
        assert await pg.is_visible("#bulle")
        assert "appli d'avant" in await pg.inner_text("#bulle")

        assert not erreurs, erreurs
        await b.close()
        print("coins : absents hors de l'application ; applis : rangée sous l'angle, aperçu dans l'angle, accès à activer ; "
              "appli d'avant : rangée près de l'angle, appelée dans l'angle, « aucune » dite : bon")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
