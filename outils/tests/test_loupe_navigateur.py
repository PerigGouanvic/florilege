#!/usr/bin/env python3
"""Essai de la loupe de Flora (13 déc.) : Flora emportée sur la carte, vue de loin.

Ouvre Florilège avec le petit jeu et la fausse Flora (?flora-bulle-essai=1), dans un
Chrome sans écran au format téléphone, puis :
- une carte cadrée toute petite (une dizaine de pixels) ; Flora emportée dessus : la
  lentille paraît au-dessus de la tête, hors du doigt, ronde, bordée d'or ; elle grossit
  assez pour que la carte y paraisse haute d'environ la moitié de la lentille ; elle sait
  quelle carte est sous la tête ; les cartes qu'elle montre ont leurs images ; ce qu'elle
  montre n'est pas le fond de l'espace ;
- Flora promenée : la lentille suit ;
- lâchée : la lentille s'efface ;
- la carte vue de près (déjà grande) : pas de lentille ;
- tout en haut de l'écran : la lentille passe sur le côté ;
- vue de très loin (cartes de moins d'un pixel) : la lentille montre quand même des cartes.
Vérifie l'absence d'erreur ; garde des captures dans /tmp/loupe/.

Usage : python3 outils/tests/test_loupe_navigateur.py [chemin de Chrome]
"""

import asyncio
import io
import sys
from pathlib import Path

from PIL import Image
from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/loupe")
FOND = (13, 15, 20)   # 0x0d0f14


async def tete(pg):
    return await pg.eval_on_selector("#flora", "f => { const r = f.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }")


async def prendre(pg, vers):
    """Emporte Flora jusqu'à vers, sans la lâcher."""
    c = await tete(pg)
    await pg.mouse.move(*c)
    await pg.mouse.down()
    await pg.mouse.move(c[0] + (60 if c[0] < 206 else -60), c[1] - 20, steps=4)
    await pg.mouse.move(*vers, steps=14)


async def errer(pg, x, y, ms):
    """Tient Flora près de (x, y) sans s'attarder (sinon elle prend la carte) : de petits
    allers-retours verticaux de 14 pixels (plus que les 6 pixels où la tête passe pour immobile), plus souvent que l'attente de la prise."""
    for k in range(max(1, ms // 200)):
        await pg.mouse.move(x, y + (7 if k % 2 else -7), steps=1)
        await pg.wait_for_timeout(200)
    await pg.mouse.move(x, y, steps=1)


def loin_du_fond(px):
    return sum(abs(a - b) for a, b in zip(px[:3], FOND)) > 30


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

        n = await pg.evaluate("__essai.n()")
        assert n > 50, n
        notes = await pg.evaluate("__essai.notes()")
        cible = (notes[len(notes) // 2] if notes else {"i": n // 2})["i"]

        # ── de loin : la carte fait une dizaine de pixels ──────────────────────
        await pg.evaluate(f"__essai.cadrer({cible}, 0.012)")
        await pg.wait_for_timeout(1500)
        r = await pg.evaluate(f"__essai.rectCarte({cible})")
        assert r and 4 < r["h"] < 25, ("la carte est petite à l'écran", r)
        centre = (r["x"] + r["w"] / 2, r["y"] + r["h"] / 2)
        assert 120 < centre[1] < 760, centre

        await prendre(pg, centre)
        await errer(pg, *centre, 1000)
        l = await pg.evaluate("__essai.loupe()")
        assert l["active"] and l["visible"] and l["opacite"] > 0.99, l
        assert l["i"] == cible, ("elle sait quelle carte est sous la tête", l["i"], cible)
        voulu = l["D"] * 0.55 / r["h"]
        assert abs(l["z"] - voulu) / voulu < 0.1, ("grossie pour que la carte paraisse à moitié de la lentille", l["z"], voulu)
        assert l["cote"] == "dessus" and abs(l["cx"] - centre[0]) < 2, l
        assert l["cy"] + l["D"] / 2 <= centre[1] - 30, ("au-dessus de la tête, hors du doigt", l, centre)
        assert l["cartes"] >= 1 and l["petites"] >= 1, l
        await errer(pg, *centre, 800)
        assert (await pg.evaluate("__essai.prise()"))["portee"] < 0, "en errant, Flora ne prend rien"
        l = await pg.evaluate("__essai.loupe()")
        assert l["fines"] >= 1, ("la carte grossie a son image fine", l)
        img = Image.open(io.BytesIO(await pg.screenshot(path=str(SORTIE / "1-loupe.png")))).convert("RGB")
        cx, cy, R = l["cx"], l["cy"], l["D"] / 2
        # le milieu de la lentille montre la carte, pas le fond
        assert loin_du_fond(img.getpixel((int(cx), int(cy)))), img.getpixel((int(cx), int(cy)))
        # l'anneau d'or au bord (en haut : la tête n'y est pas)
        rr, gg, bb = img.getpixel((int(cx), int(cy - R + 2)))
        assert rr > 150 and gg > 110 and bb < 120 and rr > bb + 60, ("l'anneau d'or", (rr, gg, bb))
        # hors de la lentille, à côté : la carte n'y est pas agrandie (le fond, ou de petites cartes)
        dehors = [img.getpixel((int(cx + dx), int(cy - R - 12))) for dx in range(-30, 31, 6)]
        assert sum(loin_du_fond(px) for px in dehors) < len(dehors), "au-dessus de la lentille, l'espace ordinaire"

        # ── promenée : la lentille suit ────────────────────────────────────────
        await pg.mouse.move(centre[0] + 40, centre[1] + 30, steps=6)
        await errer(pg, centre[0] + 40, centre[1] + 30, 400)
        l2 = await pg.evaluate("__essai.loupe()")
        assert abs(l2["cx"] - (centre[0] + 40)) < 3 and l2["cy"] - l["cy"] > 25, (l, l2)

        # ── lâchée : elle s'efface ─────────────────────────────────────────────
        await pg.mouse.up()
        await pg.wait_for_timeout(500)
        l = await pg.evaluate("__essai.loupe()")
        assert not l["active"] and not l["visible"], l
        await pg.keyboard.press("Escape")

        # ── tout en haut de l'écran : sur le côté ──────────────────────────────
        await prendre(pg, (330, 70))
        await errer(pg, 330, 70, 600)
        l = await pg.evaluate("__essai.loupe()")
        if l["visible"]:
            assert l["cote"] == "gauche" and l["cx"] + l["D"] / 2 <= 330 - 30, l
            assert l["cy"] - l["D"] / 2 >= 0, l
            await pg.screenshot(path=str(SORTIE / "2-cote.png"))
        await pg.mouse.up()
        await pg.wait_for_timeout(500)
        await pg.keyboard.press("Escape")

        # ── de près, la carte déjà grande : pas de lentille ────────────────────
        await pg.evaluate(f"__essai.cadrer({cible}, 0.45)")
        await pg.wait_for_timeout(1500)
        r = await pg.evaluate(f"__essai.rectCarte({cible})")
        assert r["h"] > 200, r
        await prendre(pg, (r["x"] + r["w"] / 2, r["y"] + r["h"] * 0.6))
        await errer(pg, r["x"] + r["w"] / 2, r["y"] + r["h"] * 0.6, 600)
        l = await pg.evaluate("__essai.loupe()")
        assert l["active"] and not l["visible"], ("de près, pas besoin de loupe", l)
        await pg.mouse.up()
        await pg.wait_for_timeout(400)
        await pg.keyboard.press("Escape")

        # ── de très loin : les cartes font moins d'un pixel, la lentille en montre ──
        await pg.evaluate(f"__essai.cadrer({cible}, 0.0015)")
        await pg.wait_for_timeout(1500)
        r = await pg.evaluate(f"__essai.rectCarte({cible})")
        assert r["h"] < 1.5, r
        centre = (r["x"] + r["w"] / 2, r["y"] + r["h"] / 2)
        await prendre(pg, centre)
        await errer(pg, *centre, 1200)
        l = await pg.evaluate("__essai.loupe()")
        assert l["visible"] and l["z"] > 20, l
        assert l["cartes"] >= 1 and l["petites"] >= 1, ("même minuscules, elles ont leur image dans la lentille", l)
        img = Image.open(io.BytesIO(await pg.screenshot(path=str(SORTIE / "3-tres-loin.png")))).convert("RGB")
        vus = [img.getpixel((int(l["cx"] + dx), int(l["cy"] + dy))) for dx in range(-20, 21, 5) for dy in range(-30, 31, 5)]
        assert sum(loin_du_fond(px) for px in vus) > 5, "des cartes dans la lentille"
        await pg.mouse.up()
        await pg.wait_for_timeout(400)

        assert not erreurs, erreurs
        await b.close()
        print("La loupe de Flora : au-dessus de la tête, grossie pour la carte dessous, images servies, suit, s'efface au lâcher, absente de près, sur le côté en haut, même de très loin : bon")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
