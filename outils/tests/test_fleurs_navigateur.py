#!/usr/bin/env python3
"""Essai des fleurs sur la nuit, dans un Chrome sans écran au format téléphone.

Ouvre Florilège avec le petit jeu, pose une fleur inventée (« 🌸 Fleur · … »)
et une note, puis : la fleur est reconnue, la note non ; à mi-distance, la
fleur laisse voir la nuit autour de son texte, la note garde son papier ; de
près, la page vivante de la fleur est sur la nuit, sa tête à part, le bouton
↩ à droite, et rien de la fleur ne se dessine sous elle. Captures dans
/tmp/fleurs-nuit/.

Usage : python3 outils/tests/test_fleurs_navigateur.py
"""

import asyncio
import io
import sys
import time
from pathlib import Path

from PIL import Image
from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/fleurs-nuit")
NUIT = (14, 15, 20)   # le fond de l'espace


def proche(p, q, tol=12):
    return all(abs(a - b) <= tol for a, b in zip(p, q))


async def pixel(pg, x, y):
    img = Image.open(io.BytesIO(await pg.screenshot())).convert("RGB")
    return img.getpixel((int(x), int(y)))


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        pg.on("console", lambda m: erreurs.append(m.text) if m.type == "error" and "Shader" in m.text else None)
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_timeout(1500)
        now = int(time.time() * 1000)
        t1, t2 = now - 90 * 60000, now - 60 * 60000
        tete = "🌸 Fleur · " + time.strftime('%Y-%m-%d %H:%M', time.localtime(t1 / 1000))
        await pg.evaluate("e => localStorage.setItem('florilege-ecrits-v1', JSON.stringify(e))", [
            {"t": t1, "recu": now, "texte": tete + "\nUne décision inventée, courte.\nBourgeon : essayer (à toi)."},
            {"t": t2, "recu": now, "texte": "Une note inventée, écrite au présent."}])
        await pg.reload()
        await pg.wait_for_timeout(2500)
        notes = await pg.evaluate("__essai.notes()")
        fleur = next(n for n in notes if n["texte"].startswith("🌸 Fleur"))
        note = next(n for n in notes if n["texte"].startswith("Une note inventée"))
        assert fleur["fleur"] and not note["fleur"], notes

        # à mi-distance : la nuit sous la fin de la fleur (texte court), le papier sous la note
        for n, attendu in ((fleur, "nuit"), (note, "papier")):
            await pg.evaluate(f"__essai.cadrer({n['i']}, 0.4)")
            await pg.wait_for_timeout(1500)
            r = await pg.evaluate(f"__essai.rect({n['i']})")
            px = await pixel(pg, r["x"] + r["w"] * 0.5, r["y"] + r["h"] * 0.85)
            if attendu == "nuit":
                assert proche(px, NUIT), ("la fleur cache la nuit", px)
            else:
                assert sum(px) > 600, ("la note a perdu son papier", px)
            await pg.screenshot(path=str(SORTIE / f"mi-{attendu}.png"))

        # de près : la page vivante sur la nuit, rien dessous
        await pg.evaluate(f"__essai.allerA({fleur['i']})")
        await pg.wait_for_timeout(1800)
        assert await pg.evaluate("document.getElementById('page').classList.contains('nuit')")
        assert (await pg.text_content("#page .legende .tete")) == tete
        assert "Bourgeon" in await pg.text_content("#page .legende")
        bouton = await pg.evaluate("document.querySelector('#page .retourner').getBoundingClientRect().left")
        assert bouton > 412 / 2, ("le bouton ↩ couvre la tête", bouton)
        await pg.screenshot(path=str(SORTIE / "pres.png"))
        await pg.evaluate("document.getElementById('page').style.visibility = 'hidden'")
        await pg.wait_for_timeout(300)
        r = await pg.evaluate(f"__essai.rect({fleur['i']})")
        img = Image.open(io.BytesIO(await pg.screenshot())).convert("RGB")
        clairs = sum(sum(img.getpixel((int(r["x"] + r["w"] * (0.06 + 0.004 * k)), int(r["y"] + r["h"] * dy)))) > 200
                     for k in range(220) for dy in (0.08, 0.1, 0.12, 0.14))
        assert clairs == 0, ("sous la page, la fleur se dessine encore", clairs)
        await pg.evaluate("document.getElementById('page').style.visibility = ''")

        # la note, de près : son papier
        await pg.evaluate(f"__essai.allerA({note['i']})")
        await pg.wait_for_timeout(1800)
        assert not await pg.evaluate("document.getElementById('page').classList.contains('nuit')")
        assert not erreurs, erreurs
        await b.close()
        print("fleurs sur la nuit : reconnues, nuit autour du texte, note sur papier, page de près, rien dessous : bon")


if __name__ == "__main__":
    serveur = servir()
    asyncio.run(essai(serveur.server_address[1]))
