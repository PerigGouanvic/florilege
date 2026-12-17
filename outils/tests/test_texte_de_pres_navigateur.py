#!/usr/bin/env python3
"""Le texte de près comme de loin, et le pincement à travers la carte.

Ouvre Florilège avec le petit jeu, pose une note longue, une courte et une fleur
longue (inventées), puis, de près : le texte tient dans la carte (il ne déborde
pas), la note longue est plus petite que la courte, la proportion est celle de la
face vue à mi-distance (la plus grande taille où le texte tient). Deux doigts
posés sur le texte et écartés rapprochent la vue (on peut passer derrière la
carte) ; un doigt qui glisse de côté sur le texte déplace la vue. Captures dans
/tmp/texte-de-pres/.

Usage : python3 outils/tests/test_texte_de_pres_navigateur.py
"""

import asyncio
import sys
import time
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/texte-de-pres")
LONG = " ".join(["Une phrase inventée pour remplir la carte, assez longue pour qu'elle déborde."] * 12)


async def toucher(cdp, type_, points):
    await cdp.send("Input.dispatchTouchEvent", {"type": type_, "touchPoints": [
        {"x": x, "y": y, "id": k} for k, (x, y) in enumerate(points)]})


async def mesure(pg):
    return await pg.evaluate("""() => { const p = document.getElementById('page'), lg = p.querySelector('.legende');
      return { visible: p.classList.contains('visible'), w: p.getBoundingClientRect().width,
        fs: parseFloat(lg.style.fontSize), sh: lg.scrollHeight, ch: lg.clientHeight, ta: lg.style.touchAction,
        r: lg.getBoundingClientRect().toJSON() }; }""")


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_timeout(1500)
        now = int(time.time() * 1000)
        tete = "🌸 Fleur · " + time.strftime('%Y-%m-%d %H:%M', time.localtime((now - 150 * 60000) / 1000))
        await pg.evaluate("e => localStorage.setItem('florilege-ecrits-v1', JSON.stringify(e))", [
            {"t": now - 90 * 60000, "recu": now, "texte": "Note longue. " + LONG},
            {"t": now - 60 * 60000, "recu": now, "texte": "Une note courte, inventée."},
            {"t": now - 150 * 60000, "recu": now, "texte": tete + "\n" + LONG}])
        await pg.reload()
        await pg.wait_for_timeout(2500)
        notes = await pg.evaluate("__essai.notes()")
        longue = next(n for n in notes if n["texte"].startswith("Note longue"))
        courte = next(n for n in notes if n["texte"].startswith("Une note courte"))
        fleur = next(n for n in notes if n["fleur"])

        tailles = {}
        for nom, n in (("longue", longue), ("courte", courte), ("fleur", fleur)):
            await pg.evaluate(f"__essai.allerA({n['i']})")
            await pg.wait_for_timeout(1800)
            m = await mesure(pg)
            assert m["visible"], (nom, "pas de page de près", m)
            assert m["sh"] <= m["ch"] + 1, (nom, "le texte déborde de la carte", m)
            assert m["ta"] == "none", (nom, "un texte qui tient ne garde pas les doigts", m)
            tailles[nom] = m["fs"] / m["w"]
            await pg.wait_for_timeout(1200)
            m = await mesure(pg)
            assert m["sh"] <= m["ch"] + 1, (nom, "le texte déborde une fois la vue posée", m)
            await pg.locator("#page").screenshot(path=str(SORTIE / f"pres-{nom}.png"))
        assert tailles["longue"] < tailles["courte"], tailles
        assert abs(tailles["courte"] - 0.085) < 0.002, ("la courte : la taille de la face", tailles)
        assert tailles["longue"] >= 0.035 - 1e-3, tailles

        # deux doigts sur le texte de la note longue, écartés : la vue se rapproche
        await pg.evaluate(f"__essai.allerA({longue['i']})")
        await pg.wait_for_timeout(1800)
        m = await mesure(pg)
        cx, cy = m["r"]["x"] + m["r"]["width"] / 2, m["r"]["y"] + m["r"]["height"] / 2
        avant = (await pg.evaluate("__essai.vue()"))["dist"]
        cdp = await ctx.new_cdp_session(pg)
        await toucher(cdp, "touchStart", [(cx, cy - 30)])
        await toucher(cdp, "touchStart", [(cx, cy - 30), (cx, cy + 30)])
        for k in range(1, 11):
            await toucher(cdp, "touchMove", [(cx, cy - 30 - 8 * k), (cx, cy + 30 + 8 * k)])
            await pg.wait_for_timeout(16)
        await toucher(cdp, "touchEnd", [])
        apres = (await pg.evaluate("__essai.vue()"))["dist"]
        assert apres < avant * 0.6, ("pincer sur la carte ne rapproche pas la vue", avant, apres)

        # un doigt qui glisse de côté sur le texte : la vue se déplace
        await pg.evaluate(f"__essai.allerA({longue['i']})")
        await pg.wait_for_timeout(1800)
        m = await mesure(pg)
        cx, cy = m["r"]["x"] + m["r"]["width"] / 2, m["r"]["y"] + m["r"]["height"] / 2
        x0 = (await pg.evaluate("__essai.vue()"))["x"]
        await toucher(cdp, "touchStart", [(cx, cy)])
        for k in range(1, 11):
            await toucher(cdp, "touchMove", [(cx - 10 * k, cy)])
            await pg.wait_for_timeout(16)
        await toucher(cdp, "touchEnd", [])
        x1 = (await pg.evaluate("__essai.vue()"))["x"]
        assert x1 != x0, ("glisser sur le texte ne déplace pas la vue", x0, x1)
        assert not erreurs, erreurs
        await b.close()
        print("texte de près : tient dans la carte, taille de la face, pincer et glisser à travers : bon")


if __name__ == "__main__":
    serveur = servir()
    asyncio.run(essai(serveur.server_address[1]))
