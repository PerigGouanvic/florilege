#!/usr/bin/env python3
"""Essai de la photo d'une session (12 déc., choix 4b de Perig) : la carte d'une
session tenue ailleurs montre en haut la photo de sa page, telle qu'on l'a quittée,
puis le titre et le début du sommaire ; de près, la même chose.

Le faux pont (window.Florilege) rend des passages dans un onglet de Claude, dont
une photo (comme Liseuse.photoDeSession la noterait) ; la photo est une fausse
conversation dessinée ici, servie à …/__session/<nom> comme par l'application.
On vérifie : la carte porte la photo (texte et champ), la face la peint en haut
(pixels de la photo en haut, papier mauve en bas), de près l'image se charge au-dessus
du titre, une photo plus récente remplace la précédente. Captures dans /tmp/photo-session/.

Usage : python3 outils/tests/test_photo_session_navigateur.py
"""

import asyncio
import base64
import io
import sys
from pathlib import Path

from PIL import Image, ImageDraw
from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402
from test_sessions_navigateur import PONT  # noqa: E402

SORTIE = Path("/tmp/photo-session")
A = "https://claude.ai/chat/aaaaaaaa-0000-4000-8000-000000000001"
P1, P2 = "0123456789abcdef-mj2k8f0a.jpg", "0123456789abcdef-mj2k9z1b.jpg"


def fausse_page(fond):
    """Une conversation inventée : bulles à droite (la personne), texte à gauche (l'IA)."""
    im = Image.new("RGB", (480, 900), fond)
    d = ImageDraw.Draw(im)
    y = 30
    for k in range(7):
        if k % 2 == 0:
            d.rounded_rectangle([170, y, 455, y + 60], 18, fill=(225, 214, 196))
            y += 80
        else:
            for _ in range(5):
                d.rectangle([25, y, 25 + 380, y + 10], fill=(60, 55, 50))
                y += 22
            y += 20
    d.rounded_rectangle([20, 820, 460, 880], 20, outline=(120, 120, 120), width=3)
    o = io.BytesIO()
    im.save(o, "JPEG", quality=85)
    return o.getvalue()


IMAGES = {P1: fausse_page((40, 120, 200)), P2: fausse_page((250, 248, 240))}


def moyenne(png, haut, bas):
    im = Image.open(io.BytesIO(base64.b64decode(png.split(",")[1]))).convert("RGB")
    w, h = im.size
    zone = im.crop((0, int(h * haut), w, int(h * bas))).resize((1, 1), Image.BOX)
    return zone.getpixel((0, 0)), im


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        await ctx.add_init_script(PONT)
        servies = []

        async def photo(route):
            nom = route.request.url.rsplit("/", 1)[1]
            servies.append(nom)
            if nom in IMAGES:
                await route.fulfill(status=200, content_type="image/jpeg", body=IMAGES[nom])
            else:
                await route.fulfill(status=404, body="")
        await ctx.route("**/__session/*", photo)
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/index.html?jeu=petit")
        await pg.wait_for_timeout(4000)

        await pg.evaluate(f"""(() => {{
          const m = Date.now();
          window.__passages.push(
            {{ url: '{A}', titre: 'Recette du pain au levain - Claude', navigateur: 'Chrome', paquet: 'com.android.chrome', t: m - 120e3 }},
            {{ url: '{A}', photo: '{P1}', t: m - 60e3 }});
          window.florilegeSessions();
        }})()""")
        await pg.wait_for_timeout(1500)
        c = await pg.evaluate("__essai.sessions()")
        assert len(c) == 1 and c[0]["texte"].startswith("![](") and P1 in c[0]["texte"], c
        i = c[0]["i"]
        assert not c[0]["photo"] and c[0]["photoSession"] == P1, ("pas prise pour une photo du téléphone", c[0])
        # la face : peinte une fois l'image arrivée
        await pg.evaluate(f"__essai.face({i})")
        await pg.wait_for_timeout(800)
        face = await pg.evaluate(f"__essai.face({i})")
        (rh, gh, bh), im = moyenne(face, 0.05, 0.45)
        (rb, gb, bb), _ = moyenne(face, 0.8, 0.98)
        im.save(SORTIE / "face-1.png")
        assert bh > rh + 40, ("en haut, la photo (bleue)", (rh, gh, bh))
        assert abs(rb - 232) < 30 and abs(bb - 239) < 30, ("en bas, le papier mauve", (rb, gb, bb))
        assert P1 in servies

        # une photo plus récente remplace la précédente
        await pg.evaluate(f"window.__passages.push({{ url: '{A}', photo: '{P2}', t: Date.now() }}); window.florilegeSessions()")
        await pg.wait_for_timeout(1500)
        c = await pg.evaluate("__essai.sessions()")
        assert P2 in c[0]["texte"] and P1 not in c[0]["texte"], c[0]["texte"][:200]
        i = c[0]["i"]
        await pg.evaluate(f"__essai.face({i})")
        await pg.wait_for_timeout(800)
        face = await pg.evaluate(f"__essai.face({i})")
        _, im = moyenne(face, 0, 1)
        im.save(SORTIE / "face-2.png")

        # de près : l'image au-dessus du titre, chargée
        await pg.evaluate("document.getElementById('scene').dispatchEvent(new PointerEvent('pointerdown'))")
        await pg.evaluate(f"__essai.allerA({i})")
        await pg.wait_for_timeout(5000)
        pres = await pg.evaluate("""(() => {
          const img = document.querySelector('#page img.photo-session'), titre = [...document.querySelectorAll('#page .legende strong')].find(x => x.textContent === 'Claude');
          return img && { charge: img.naturalWidth, haut: img.getBoundingClientRect().top, bas: img.getBoundingClientRect().bottom,
                          titre: titre ? titre.getBoundingClientRect().top : null, page: document.getElementById('page').getBoundingClientRect().toJSON() };
        })()""")
        await pg.screenshot(path=str(SORTIE / "de-pres.png"))
        # sous la photo, le papier mauve de la page (pas le noir d'une photo absente)
        bas = pres["page"]["top"] + pres["page"]["height"] * 0.7
        png = await pg.screenshot(clip={"x": pres["page"]["left"] + pres["page"]["width"] * 0.015, "y": bas, "width": pres["page"]["width"] * 0.04, "height": 8})
        r_, g_, b_ = Image.open(io.BytesIO(png)).convert("RGB").resize((1, 1), Image.BOX).getpixel((0, 0))
        assert r_ > 180 and b_ > 180, ("le papier de la page", (r_, g_, b_))
        assert pres and pres["charge"] == 480, pres
        assert pres["titre"] is not None and pres["titre"] >= pres["bas"] - 1, pres
        assert pres["titre"] < pres["page"]["bottom"] - 20, ("le titre se voit sous la photo", pres)
        assert abs(pres["haut"] - pres["page"]["top"]) < 2, ("la photo en haut de la page", pres)
        assert not await pg.evaluate("!!document.querySelector('#page .legende img')"), "pas une seconde fois dans le texte"
        assert not erreurs, erreurs
        await b.close()
    print("photo de session : sur la carte, peinte en haut de la face, de près au-dessus du titre, remplacée par la plus récente : bon")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
