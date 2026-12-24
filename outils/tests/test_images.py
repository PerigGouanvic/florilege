#!/usr/bin/env python3
"""Essai des images reçues (docs/app/images.js), avec une fausse application.

Le faux pont annonce une image partagée ; les adresses …/__image/ et
…/__distante/ sont servies par l'essai, comme l'application le fait. On
vérifie : l'image devient une photo à l'heure de sa prise de vue (EXIF), elle
est gardée dans la liste des écrits, la même image reçue deux fois n'est posée
qu'une fois, et l'image d'une fleur est peinte dans sa carte. Puis, dans la
bulle seule, une image copiée devient un message de Flora qu'on plante.

Usage : python3 outils/tests/test_images.py [chemin de Chrome]
"""

import asyncio
import io
import struct
import sys
from pathlib import Path

from PIL import Image
from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

NOM = "0123456789abcdef0123456789abcdef.jpg"
NOM2 = "fedcba9876543210fedcba9876543210.png"


def jpeg_exif(date):
    """Un JPEG inventé avec la date de prise de vue dans son en-tête EXIF."""
    s = date.encode() + b"\0"
    ifd0, exifoff, stroff = 8, 26, 44
    t = b"MM" + struct.pack(">HI", 42, ifd0)
    t += struct.pack(">H", 1) + struct.pack(">HHII", 0x8769, 4, 1, exifoff) + struct.pack(">I", 0)
    t += struct.pack(">H", 1) + struct.pack(">HHII", 0x9003, 2, len(s), stroff) + struct.pack(">I", 0)
    assert len(t) == stroff, len(t)
    t += s
    corps = b"Exif\0\0" + t
    app1 = b"\xff\xe1" + struct.pack(">H", len(corps) + 2) + corps
    b = io.BytesIO()
    Image.new("RGB", (64, 48), (200, 120, 40)).save(b, "JPEG")
    j = b.getvalue()
    return j[:2] + app1 + j[2:]


def png():
    b = io.BytesIO()
    Image.new("RGB", (40, 40), (40, 120, 200)).save(b, "PNG")
    return b.getvalue()


PONT = """
window.__partages = [];
window.Florilege = {
  capturees: () => '[]', demander() {}, prioriser() {}, etat: () => '{}', cadence() {},
  version: () => 'essai', dossierChoisi: () => false,
  partages: () => { const p = JSON.stringify(window.__partages); window.__partages = []; return p; },
};
"""


async def essai(port):
    jpg, pn = jpeg_exif("2019:06:21 14:30:00"), png()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860})

        async def image(route):
            nom = route.request.url.split("/__image/")[1]
            corps = jpg if nom == NOM else pn if nom == NOM2 else None
            if corps is None:
                await route.fulfill(status=404, body="")
            else:
                await route.fulfill(status=200, body=corps, content_type="image/jpeg" if nom.endswith("jpg") else "image/png")

        async def distante(route):
            await route.fulfill(status=200, body=pn, content_type="image/png")

        await ctx.route("**/__image/**", image)
        await ctx.route("**/__distante/**", distante)
        pg = await ctx.new_page()
        await pg.add_init_script(PONT)
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_timeout(2000)
        await pg.evaluate("localStorage.removeItem('florilege-ecrits-v1')")

        # une image partagée : posée à l'heure de sa prise de vue
        recu = 1767225600000   # 1er janv. 2026
        await pg.evaluate(f"""window.__partages = [{{ image: '{NOM}', nomFichier: 'IMG-20250101-WA0001.jpg', t: {recu} }}];
                              window.florilegeRecu()""")
        await pg.wait_for_timeout(1500)
        imgs = await pg.evaluate("__essai.images()")
        assert len(imgs) == 1 and imgs[0]["photo"], imgs
        attendu = await pg.evaluate("new Date(2019, 5, 21, 14, 30, 0).getTime()")
        assert imgs[0]["t"] == attendu, (imgs[0]["t"], attendu)
        ecrits = await pg.evaluate("JSON.parse(localStorage.getItem('florilege-ecrits-v1'))")
        assert any(e.get("image") == NOM and e.get("sourceDate") == "exif" for e in ecrits), ecrits

        # la même image une seconde fois : pas de doublon ; une image sans EXIF : l'heure de réception
        await pg.evaluate(f"""window.__partages = [{{ image: '{NOM}', t: {recu + 5000} }}, {{ image: '{NOM2}', t: {recu} }}];
                              window.florilegeRecu()""")
        await pg.wait_for_timeout(1500)
        imgs = await pg.evaluate("__essai.images()")
        assert len(imgs) == 2, imgs
        assert any(i["lien"] == "image:" + NOM2 and i["t"] == recu for i in imgs), imgs

        # gardée d'une ouverture à l'autre
        await pg.reload()
        await pg.wait_for_timeout(2000)
        assert len(await pg.evaluate("__essai.images()")) == 2

        # l'image d'une fleur : chargée par l'application et peinte dans sa carte
        fleur = "Le jardin ![vue](https://exemple.org/jardin.png) au printemps"
        await pg.evaluate(f"""localStorage.setItem('florilege-ecrits-v1', JSON.stringify(
            [...JSON.parse(localStorage.getItem('florilege-ecrits-v1')), {{ t: Date.now(), recu: Date.now(), texte: {fleur!r} }}]));
            dispatchEvent(new Event('florilege-ecrits'))""")
        await pg.wait_for_timeout(500)
        await pg.evaluate(f"__essai.allerA(__essai.procheDe(Date.now()))")
        await pg.wait_for_timeout(2500)
        assert await pg.evaluate(f"__essai.imageFleurPeinte({fleur!r})"), "image de la fleur non chargée"
        await pg.screenshot(path="/tmp/florilege-images-carte.png")

        # la bulle seule : une image copiée, montrée par Flora, plantée
        bulle = await ctx.new_page()
        await bulle.add_init_script(f"window.FloraBulle = {{ prendreEcran: () => null, pressePapiers: () => null, imagePressePapiers: () => '{NOM2}' }};")
        await bulle.goto(f"http://127.0.0.1:{port}/app/bulle.html")
        await bulle.evaluate("localStorage.removeItem('florilege-flora-presse-papiers-vus'); localStorage.removeItem('florilege-ecrits-v1')")
        await bulle.reload()
        await bulle.wait_for_timeout(800)
        await bulle.click(".flora-nouvelles")   # l'image copiée est une nouvelle, pas un mot dans le fil (14 déc.)
        await bulle.wait_for_selector("li.adresse img.flora-image-recue", state="visible", timeout=5000)   # le temps qu'elle se charge
        assert await bulle.evaluate("document.querySelector('li.adresse img.flora-image-recue').naturalWidth") == 40, "image copiée non chargée"
        await bulle.screenshot(path="/tmp/florilege-images-bulle.png")
        await bulle.eval_on_selector_all("li.adresse button[data-choix=poser]", "l => l.at(-1).click()")
        await bulle.wait_for_timeout(800)
        ecrits = await bulle.evaluate("JSON.parse(localStorage.getItem('florilege-ecrits-v1'))")
        assert any(e.get("image") == NOM2 and e.get("source") == "presse-papiers" for e in ecrits), ecrits
        assert "Plantée" in await bulle.eval_on_selector_all("li.adresse", "l => l.at(-1).textContent")
        n = await bulle.eval_on_selector_all(".flora-bulle-fil > li", "l => l.length")
        await bulle.evaluate("window.dispatchEvent(new Event('flora-focus'))")   # déjà montrée : rien de plus
        assert await bulle.eval_on_selector_all(".flora-bulle-fil > li", "l => l.length") == n

        assert not erreurs, erreurs
        await b.close()
        print("images : partage daté par l'EXIF, sans doublon, gardé ; image de fleur peinte ; presse-papiers planté : bon")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
