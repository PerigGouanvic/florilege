#!/usr/bin/env python3
"""Essai : Flora prend, porte et pose une carte (13 déc., « Flora transporte », étape 2).

Ouvre Florilège avec le petit jeu et la fausse Flora (?flora-bulle-essai=1), dans un
Chrome sans écran au format téléphone, puis, vu de loin (cartes d'une dizaine de pixels) :
- Flora qui erre sur une carte ne la prend pas ;
- Flora immobile sur une carte : le cadre se remplit dans la lentille, puis la carte est
  prise (la tête s'allume, la consigne le dit, plus de coins) ;
- portée de côté : elle suit la tête en X, son heure ne bouge pas ; la lentille la montre ;
- lâchée : elle reste là (gardée dans le téléphone, comme à la main), ses voisines
  s'écartent s'il le faut ; la tête s'éteint, la consigne part ;
- reprise et ramenée chez elle : l'aimant la recolle, elle n'est plus « à la main » ;
- tenue au bord de l'écran : la vue défile et la carte avec elle, sous la tête ;
- de près (pas de lentille) : l'anneau se remplit autour de la tête, puis la prise.
Vérifie l'absence d'erreur ; garde des captures dans /tmp/porter/.

Usage : python3 outils/tests/test_porter_navigateur.py [chemin de Chrome]
"""

import asyncio
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402
from test_loupe_navigateur import prendre, errer  # noqa: E402

SORTIE = Path("/tmp/porter")


async def rect(pg, i):
    r = await pg.evaluate(f"__essai.rectCarte({i})")
    return r, (r["x"] + r["w"] / 2, r["y"] + r["h"] / 2)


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
        await pg.wait_for_timeout(3000)

        videos = await pg.evaluate("__essai.videos()")
        assert len(videos) > 20, len(videos)
        v = videos[len(videos) // 2]
        cible, lien = v["i"], v["lien"]
        assert lien not in await pg.evaluate("__essai.mainsX()")

        # ── de loin ────────────────────────────────────────────────────────────
        await pg.evaluate(f"__essai.cadrer({cible}, 0.012)")
        await pg.wait_for_timeout(1500)
        r0, c0 = await rect(pg, cible)
        assert 4 < r0["h"] < 25, r0

        # errer ne prend rien
        await prendre(pg, c0)
        await errer(pg, *c0, 1200)
        pr = await pg.evaluate("__essai.prise()")
        assert pr["portee"] < 0 and not pr["tient"], pr

        # s'attarder : le cadre se remplit, puis la carte est prise
        await pg.wait_for_timeout(450)
        pr = await pg.evaluate("__essai.prise()")
        assert pr["portee"] < 0 and pr["i"] == cible and 0.1 < pr["p"] < 0.95, ("le cadre se remplit", pr)
        await pg.screenshot(path=str(SORTIE / "1-se-remplit.png"))
        await pg.wait_for_timeout(600)
        pr = await pg.evaluate("__essai.prise()")
        assert pr["portee"] == cible and pr["tient"] and "Tu portes" in pr["consigne"], ("prise", pr)
        assert pr["attachee"] is True, pr
        assert not await pg.evaluate("document.querySelector('.flora-coin, .flora-poche, [class*=coin]') !== null && [...document.querySelectorAll('[class*=coin]')].some(e => e.offsetParent)"), "plus de coins pendant le transport"

        # portée de côté, loin : elle suit la tête en X, à son heure
        x1 = c0[0] - 150 if c0[0] > 206 else c0[0] + 150
        await pg.mouse.move(x1, c0[1] - 40, steps=20)
        await pg.wait_for_timeout(400)
        pr = await pg.evaluate("__essai.prise()")
        assert pr["portee"] == cible and pr["attachee"] is False, ("détachée, loin de chez elle", pr)
        r1, c1 = await rect(pg, cible)
        assert abs(c1[0] - x1) < 8, ("sous la tête en X", c1, x1)
        assert abs(c1[1] - c0[1]) < 1.5, ("son heure ne bouge pas", c1, c0)
        l = await pg.evaluate("__essai.loupe()")
        assert l["visible"] and l["i"] == cible, l
        await pg.screenshot(path=str(SORTIE / "2-portee.png"))

        # lâchée : elle reste là, gardée comme à la main
        await pg.mouse.up()
        await pg.wait_for_timeout(900)
        pr = await pg.evaluate("__essai.prise()")
        assert pr["portee"] < 0 and not pr["tient"] and not pr["consigne"], pr
        assert lien in await pg.evaluate("__essai.mainsX()"), "gardée dans le téléphone"
        g = await pg.evaluate("__essai.glisseX()")
        assert g and g["i"] == cible and not g["attachee"], g
        r2, c2 = await rect(pg, cible)
        assert abs(c2[0] - x1) < r2["w"] * 3, ("posée là où on l'a lâchée (à un couloir près)", c2, x1)
        assert abs(c2[1] - c0[1]) < 1.5
        assert not (await pg.evaluate("__essai.loupe()"))["active"]
        await pg.keyboard.press("Escape")

        # ── reprise et ramenée chez elle : l'aimant la recolle ─────────────────
        await prendre(pg, c2)
        await pg.wait_for_timeout(1200)
        pr = await pg.evaluate("__essai.prise()")
        assert pr["portee"] == cible and pr["attachee"] is False, pr
        await pg.mouse.move(c0[0], c2[1], steps=20)
        await pg.wait_for_timeout(300)
        pr = await pg.evaluate("__essai.prise()")
        assert pr["attachee"] is True, ("revenue chez elle", pr)
        await pg.mouse.up()
        await pg.wait_for_timeout(900)
        assert lien not in await pg.evaluate("__essai.mainsX()"), "recollée : plus à la main"
        r3, c3 = await rect(pg, cible)
        assert abs(c3[0] - c0[0]) < 1.5 and abs(c3[1] - c0[1]) < 1.5, ("à sa place", c3, c0)
        await pg.keyboard.press("Escape")

        # ── le bord de l'écran emporte la vue, et la carte avec elle ───────────
        vue0 = await pg.evaluate("__essai.vue()")
        await prendre(pg, c3)
        await pg.wait_for_timeout(1200)
        assert (await pg.evaluate("__essai.prise()"))["portee"] == cible
        await pg.mouse.move(4, c3[1], steps=25)
        await pg.wait_for_timeout(1500)
        vue1 = await pg.evaluate("__essai.vue()")
        tete = await pg.eval_on_selector("#flora", "f => { const r = f.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }")
        r4, c4 = await rect(pg, cible)
        assert vue1["x"] < vue0["x"] - 1, ("la vue a défilé vers la gauche", vue0["x"], vue1["x"])
        assert abs(c4[0] - tete[0]) < 10, ("la carte reste sous la tête", c4, tete)
        await pg.screenshot(path=str(SORTIE / "3-bord.png"))
        await pg.mouse.up()
        await pg.wait_for_timeout(900)
        assert lien in await pg.evaluate("__essai.mainsX()")
        await pg.keyboard.press("Escape")

        # ── de près, sans lentille : l'anneau autour de la tête ────────────────
        w = videos[len(videos) // 2 + 3]
        await pg.evaluate(f"__essai.cadrer({w['i']}, 0.45)")
        await pg.wait_for_timeout(1500)
        r5, c5 = await rect(pg, w["i"])
        assert r5["h"] > 200, r5
        await prendre(pg, (c5[0], c5[1] + 30))
        await pg.wait_for_timeout(550)
        anneau = await pg.evaluate("[...document.body.children].some(e => e.style.background.includes('conic-gradient') && e.style.display === 'block')")
        l = await pg.evaluate("__essai.loupe()")
        assert not l["visible"] and anneau, ("l'anneau autour de la tête", l, anneau)
        await pg.wait_for_timeout(600)
        pr = await pg.evaluate("__essai.prise()")
        assert pr["portee"] == w["i"], pr
        await pg.mouse.up()   # sans l'avoir bougée : rien ne change
        await pg.wait_for_timeout(600)
        assert w["lien"] not in await pg.evaluate("__essai.mainsX()")

        assert not erreurs, erreurs
        await b.close()
        print("Flora porte : errer ne prend rien, s'attarder remplit le cadre puis prend, portée en X à son heure, posée et gardée, recollée chez elle, le bord emporte la vue, l'anneau de près : bon")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
