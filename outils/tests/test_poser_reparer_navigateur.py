#!/usr/bin/env python3
"""Essai de Flora posée sur une carte TikTok (12 déc.) : réparer l'image.

Ouvre Florilège avec le petit jeu et la fausse Flora (?flora-bulle-essai=1), dans un
Chrome sans écran au format téléphone, avec un faux pont Android (Florilege.reparer,
capturees…), puis :
- une vidéo inventée reçoit une capture qui imite l'écran de refus de TikTok (fond
  noir, une ligne de texte clair, un bouton rouge), servie à l'adresse des captures ;
- la tête de Flora emportée au-dessus de la carte : la carte s'entoure d'or, avec
  « Réparer l'image » ;
- lâchée : Flora dit que c'est l'écran de refus et propose de réparer ; « Réparer
  l'image » appelle l'application pour cette vidéo, et la bulle se referme ;
- lâchée sur le vide : Flora ne propose rien.
Vérifie l'absence d'erreur ; garde des captures dans /tmp/poser-reparer/.

Usage : python3 outils/tests/test_poser_reparer_navigateur.py
"""

import asyncio
import io
import sys
from pathlib import Path

from PIL import Image, ImageDraw
from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/poser-reparer")
PONT = """window.__repare = [];
window.Florilege = { reparer: (id, a) => { __repare.push([id, a]); }, capturees: () => '[]', etat: () => 'null',
  cadence: () => {}, demander: () => {}, prioriser: () => {}, partages: () => '[]', version: () => '' };"""


def refus():
    """L'écran de refus de TikTok, inventé : noir, une ligne de texte, un bouton rouge."""
    im = Image.new("RGB", (180, 320), (12, 12, 14))
    d = ImageDraw.Draw(im)
    d.rectangle([30, 150, 150, 156], fill=(235, 235, 235))
    d.rounded_rectangle([55, 190, 125, 210], 8, fill=(254, 44, 85))
    b = io.BytesIO()
    im.save(b, "JPEG", quality=90)
    return b.getvalue()


async def emporter(pg, vers, pendant=None):
    c = await pg.eval_on_selector("#flora", "f => { const r = f.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }")
    await pg.mouse.move(*c)
    await pg.mouse.down()
    await pg.mouse.move(*vers, steps=12)
    await pg.wait_for_timeout(100)
    vu = await pg.evaluate(pendant) if pendant else None
    await pg.mouse.up()
    await pg.wait_for_timeout(700)
    return vu


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    image = refus()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        await ctx.add_init_script(PONT)
        await ctx.route("**/__capture/**", lambda r: r.fulfill(status=200, content_type="image/jpeg", body=image))
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit&flora-bulle-essai=1")
        await pg.wait_for_timeout(3000)

        videos = await pg.evaluate("__essai.videos()")
        assert videos, "le petit jeu a des vidéos"
        v = videos[len(videos) // 2]
        assert v["id"], v
        await pg.evaluate(f"__essai.capturer({v['i']})")   # sa capture arrive : l'écran de refus
        await pg.evaluate(f"__essai.allerA({v['i']})")
        await pg.wait_for_timeout(1500)
        r = await pg.evaluate(f"__essai.rectCarte({v['i']})")
        assert r, "la carte est à l'écran"
        centre = (r["x"] + r["w"] / 2, r["y"] + r["h"] / 2)

        # ── emportée au-dessus de la carte : elle s'entoure d'or ───────────────
        vu = await emporter(pg, centre, "__essai.posee()")
        assert vu and "Réparer" in vu["mot"], vu
        assert abs(vu["rect"]["x"] - (r["x"] - 5)) < 3 and abs(vu["rect"]["width"] - (r["w"] + 10)) < 3, (vu, r)
        assert not await pg.evaluate("__essai.posee()"), "le cadre part au lâcher"

        # ── lâchée : Flora reconnaît le refus et propose ───────────────────────
        assert await pg.is_visible("#bulle")
        texte = await pg.inner_text("#bulle")
        assert "écran de refus" in texte, texte[-400:]
        await pg.screenshot(path=str(SORTIE / "1-proposition.png"))
        await pg.click("#bulle button[data-choix='reparer']")
        await pg.wait_for_timeout(300)
        repare = await pg.evaluate("__repare")
        assert len(repare) == 1 and repare[0][0] == v["id"], repare
        assert not await pg.is_visible("#bulle")

        # ── lâchée sur le vide : rien ──────────────────────────────────────────
        n = await pg.evaluate("document.querySelectorAll('#bulle li').length")
        vu = await emporter(pg, (30, 840), "__essai.posee()")
        assert not vu, vu
        assert await pg.evaluate("document.querySelectorAll('#bulle li').length") == n
        assert len(await pg.evaluate("__repare")) == 1

        assert not erreurs, erreurs
        await b.close()
        print("Flora posée sur une carte TikTok : cadre doré, refus reconnu, réparer appelé ; rien sur le vide : bon")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
