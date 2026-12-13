#!/usr/bin/env python3
"""Essai de Flora posée sur une carte TikTok (12 déc.) : réparer l'image.

Ouvre Florilège avec le petit jeu et la fausse Flora (?flora-bulle-essai=1), dans un
Chrome sans écran au format téléphone, avec un faux pont Android (Florilege.reparer,
capturees…), puis :
- une vidéo inventée reçoit une capture qui imite l'écran de refus de TikTok (fond
  presque noir, logo, titre blanc, texte gris, large bouton rose dans le bas), servie à
  l'adresse des captures ;
- la tête de Flora emportée au-dessus de la carte : la part visible de la carte
  s'entoure d'or, « Réparer l'image » au-dessus de la tête, qui s'allume ;
- lâchée : Flora dit que c'est l'écran de refus et propose de réparer ; « Réparer
  l'image » appelle l'application pour cette vidéo, et la bulle se referme ;
- une autre vidéo, à la bonne image : ni cadre, ni proposition ; mais « Répare son
  image », dit à Flora juste après, ouvre la réparation de cette vidéo ;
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


def jpeg(im):
    b = io.BytesIO()
    im.save(b, "JPEG", quality=90)
    return b.getvalue()


def refus():
    """L'écran de refus de TikTok, imité : fond presque noir, le logo dans un carré sombre,
    le titre blanc, le texte gris, le large bouton rose « Regarder maintenant » dans le bas."""
    im = Image.new("RGB", (360, 640), (8, 8, 8))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([130, 110, 230, 210], 22, fill=(31, 31, 31))
    d.line([175, 135, 175, 185], fill=(72, 227, 223), width=8)
    d.line([183, 135, 183, 185], fill=(250, 240, 245), width=8)
    for y in (270, 300):
        d.rectangle([40, y, 320, y + 16], fill=(230, 230, 230))
    for y in (340, 362, 384):
        d.rectangle([40, y, 320, y + 8], fill=(150, 150, 150))
    d.rounded_rectangle([24, 455, 336, 505], 25, fill=(254, 44, 85))
    d.rectangle([110, 474, 270, 486], fill=(255, 245, 248))
    return jpeg(im)


def bonne():
    """Une vraie image de vidéo, inventée : un dégradé coloré, un visage, sans écran de refus."""
    im = Image.new("RGB", (360, 640))
    d = ImageDraw.Draw(im)
    for y in range(640):
        d.line([0, y, 360, y], fill=(40 + y // 8, 90, 160 - y // 6))
    d.ellipse([110, 180, 250, 360], fill=(200, 150, 120))
    return jpeg(im)


async def emporter(pg, vers, pendant=None):
    c = await pg.eval_on_selector("#flora", "f => { const r = f.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }")
    await pg.mouse.move(*c)
    await pg.mouse.down()
    await pg.mouse.move(c[0] + (100 if c[0] < 206 else -100), c[1], steps=4)   # un détour : partie déjà dessus, elle bouge quand même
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
        images = {}   # id de la vidéo → l'image servie à l'adresse de sa capture
        await ctx.route("**/__capture/**", lambda r: r.fulfill(status=200, content_type="image/jpeg",
            body=images.get(r.request.url.rsplit("/", 1)[1].split("-")[0].split(".")[0], image)))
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
        # (la première fois, l'image se lit pendant le geste : un aller-retour suffit)
        await emporter(pg, centre)
        await pg.keyboard.press("Escape")
        await pg.evaluate("document.querySelector('#bulle button[data-choix=laisser]')?.click()")
        vu = await emporter(pg, centre, "__essai.posee()")
        assert vu and "Réparer" in vu["mot"] and vu["vise"], vu
        R, M = vu["rect"], vu["motRect"]
        assert R["x"] >= 0 and R["y"] >= 0 and R["right"] <= 412 and R["bottom"] <= 860, ("le cadre reste à l'écran", R)
        assert abs(R["x"] - max(r["x"] - 5, 4)) < 3 and abs(R["right"] - min(r["x"] + r["w"] + 5, 408)) < 3, (vu, r)
        assert M["x"] >= 0 and M["right"] <= 412 and M["y"] >= 0 and M["bottom"] <= 860, ("le mot reste à l'écran", M)
        assert abs((M["x"] + M["right"]) / 2 - centre[0]) < 40 and M["bottom"] < centre[1], ("le mot est au-dessus de la tête", M, centre)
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

        # ── une vidéo à la bonne image : ni cadre, ni proposition ──────────────
        w = videos[len(videos) // 2 + 1] if len(videos) > 1 else videos[0]
        assert w["id"] != v["id"], "deux vidéos différentes"
        images[w["id"]] = bonne()
        await pg.evaluate(f"__essai.capturer({w['i']})")
        await pg.evaluate(f"__essai.allerA({w['i']})")
        await pg.wait_for_timeout(1500)
        r2 = await pg.evaluate(f"__essai.rectCarte({w['i']})")
        c2 = (r2["x"] + r2["w"] / 2, r2["y"] + r2["h"] / 2)
        n = await pg.evaluate("document.querySelectorAll('#bulle li').length")
        await emporter(pg, c2)   # l'image se lit
        vu = await emporter(pg, c2, "__essai.posee()")
        assert not vu, ("pas de cadre sur une bonne image", vu)
        assert await pg.evaluate("document.querySelectorAll('#bulle li').length") == n, "rien de proposé"
        assert len(await pg.evaluate("__repare")) == 1

        # ── « répare son image », dit à Flora juste après : la réparation de cette vidéo
        assert await pg.evaluate("__essai.dernierePosee()") == w["i"]
        if not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"):
            await pg.click("#flora")
            await pg.wait_for_timeout(250)
        await pg.fill("#texte", "Répare son image")
        await pg.click("#poser")
        await pg.wait_for_timeout(500)
        repare = await pg.evaluate("__repare")
        assert len(repare) == 2 and repare[1][0] == w["id"], repare
        assert "touche-la encore" in await pg.inner_text("#bulle")
        await pg.keyboard.press("Escape")
        await pg.click("#flora")   # la bulle se referme
        await pg.wait_for_timeout(250)

        # ── lâchée sur le vide : rien ──────────────────────────────────────────
        n = await pg.evaluate("document.querySelectorAll('#bulle li').length")
        vu = await emporter(pg, (110, 840), "__essai.posee()")   # (hors du coin de la règle du temps)
        assert not vu, vu
        assert await pg.evaluate("document.querySelectorAll('#bulle li').length") == n
        assert len(await pg.evaluate("__repare")) == 2

        assert not erreurs, erreurs
        await b.close()
        print("Flora posée sur une carte TikTok : cadre doré à l'écran, mot au-dessus de la tête, refus reconnu, réparer appelé ; rien sur une bonne image ni sur le vide, réparée à la demande : bon")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
