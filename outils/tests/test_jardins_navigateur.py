#!/usr/bin/env python3
"""Les jardins (23 déc.), sous de vrais doigts (tactile), sans réseau : la page à part, puis sa
porte dans Florilège et dans la bulle seule. Des noms inventés.

Répondre à Flora fait naître des jardins ; toucher le vide aussi, nommé ou laissé vide. Glisser
fait migrer sans changer aucune taille ; deux doigts élargissent la vie et les autres se poussent ;
une poignée écrase le voisin sans changer la largeur de la vie. Défaire, garder, l'espace inventé
à part, le retour du téléphone. Captures dans /tmp/jardins/.

Usage : python3 outils/tests/test_jardins_navigateur.py [chemin de Chrome]
"""

import asyncio
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/jardins")
CLE = "florilege-jardins-v1"


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 384, "height": 780}, device_scale_factor=2, has_touch=True, is_mobile=True)
        erreurs, dehors = [], []
        ctx.on("request", lambda r: None if "127.0.0.1" in r.url or r.url.startswith(("data:", "blob:")) else dehors.append(r.url))
        pg = await ctx.new_page()
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        cdp = await ctx.new_cdp_session(pg)

        async def doigts(sorte, *pts):
            await cdp.send("Input.dispatchTouchEvent", {"type": sorte, "touchPoints": [{"x": x, "y": y, "id": i} for i, (x, y) in enumerate(pts)]})

        async def geste(de, vers, pas=10, photo=None):
            await doigts("touchStart", *de[:1])
            if len(de) > 1:
                await doigts("touchStart", *de)
            for k in range(1, pas + 1):
                await doigts("touchMove", *[(a[0] + (c[0] - a[0]) * k / pas, a[1] + (c[1] - a[1]) * k / pas) for a, c in zip(de, vers)])
                await pg.wait_for_timeout(16)
            if photo:
                await pg.wait_for_timeout(350)
                await pg.screenshot(path=str(SORTIE / photo))
            pendant = await etat()
            await doigts("touchEnd")
            await repos()
            return pendant

        async def etat():
            e = await pg.evaluate("__jardins()")
            e["noms"] = [j["nom"] for j in e["js"]]
            e["l"] = {j["nom"]: j["l"] for j in e["js"]}
            e["ou"] = {v["nom"]: v for v in e["vus"] if v}
            return e

        async def repos():
            await pg.wait_for_function("__jardins().repos", timeout=8000)
            return await etat()

        async def dire(t):
            await pg.fill("#texte", t)
            await pg.click("#envoyer")
            await pg.wait_for_timeout(150)
            return await repos()

        async def dit():
            return (await pg.inner_text("#dit")).replace("\u00a0", " ")
        vie = lambda e: sum(e["l"].values())

        # ── la page nue ──
        url = f"http://127.0.0.1:{port}/app/jardins.html"
        await pg.goto(url)
        e = await repos()
        assert e["noms"] == [] and "les grandes régions de ta vie" in await dit() and not await pg.locator("#horizon text").count()
        await pg.screenshot(path=str(SORTIE / "1-vide.png"))
        e = await dire("le sommeil, mon violon et les enfants")
        assert e["noms"] == ["Le sommeil", "Mon violon", "Les enfants"], e["noms"]
        assert "Touche un jardin pour l'agrandir" in await dit()
        await pg.screenshot(path=str(SORTIE / "2-trois.png"))

        # ── toucher le vide : nommé, puis laissé vide ──
        await pg.touchscreen.tap(360, 90)
        assert "Un jardin ici" in await dit()
        e = await dire("Chorale")
        assert e["noms"][-1] == "Chorale" and e["mode"] == "dire", e["noms"]
        await pg.touchscreen.tap(14, 90)
        await pg.get_by_text("Laisser vide").click()
        e = await repos()
        assert e["noms"][0] == "" and len(e["noms"]) == 5
        await pg.click("#defaire")
        e = await repos()
        assert e["noms"] == ["Le sommeil", "Mon violon", "Les enfants", "Chorale"]

        # ── migrer : aucune taille ne change ──
        o, avant = e["ou"], e
        pendant = await geste([(o["Le sommeil"]["x"], o["Le sommeil"]["y"])], [(o["Chorale"]["x"] + 30, o["Le sommeil"]["y"] + 40)], photo="3-glisser.png")
        assert pendant["geste"] == "glisser"
        e = await etat()
        assert e["noms"] == ["Mon violon", "Les enfants", "Chorale", "Le sommeil"] and e["l"] == avant["l"], e["noms"]

        # ── l'ampleur : la vie s'élargit, les autres gardent leur taille et se poussent ──
        v, avant = e["ou"]["Les enfants"], e
        pendant = await geste([(v["x"] - 14, v["y"]), (v["x"] + 14, v["y"])], [(v["x"] - 60, v["y"] - 10), (v["x"] + 60, v["y"] + 10)], photo="4-ampleur.png")
        assert pendant["e"] == avant["e"], "l'échelle ne bouge pas pendant le geste"
        assert abs(pendant["ou"]["Les enfants"]["x"] - v["x"]) < 1, "il grandit sous les doigts"
        assert pendant["ou"]["Mon violon"]["x"] < avant["ou"]["Mon violon"]["x"] - 20 and pendant["ou"]["Chorale"]["x"] > avant["ou"]["Chorale"]["x"] + 20
        e = await etat()
        assert e["l"]["Les enfants"] > 3 and all(e["l"][n] == 1 for n in ("Mon violon", "Chorale", "Le sommeil")), e["l"]
        assert "la vie s'élargit" in await dit() and e["e"] < avant["e"]

        # ── les mêmes tailles, sans connaître le geste : toucher, puis + ou − ──
        v, avant = e["ou"]["Chorale"], e
        await pg.touchscreen.tap(v["x"], v["y"])
        await pg.get_by_role("button", name="Agrandir").click()
        await pg.get_by_role("button", name="Agrandir").click()
        e = await repos()
        assert e["l"]["Chorale"] > 1.8 and e["l"]["Mon violon"] == 1 and "la vie s'élargit" in await dit(), e["l"]
        await pg.screenshot(path=str(SORTIE / "4b-agrandir.png"))
        for _ in range(2):
            await pg.get_by_role("button", name="Rapetisser").click()
        e = await repos()
        assert abs(e["l"]["Chorale"] - 1) < 1e-6

        # ── écraser : la vie garde sa largeur ──
        v = e["ou"]["Mon violon"]
        await pg.touchscreen.tap(v["x"], v["y"])
        e = await repos()
        assert e["sel"] and "« Mon violon », au début, avant « Les enfants »" in await dit(), await dit()
        d = next(q for q in e["poignees"] if q["cote"] == "droite")
        await pg.screenshot(path=str(SORTIE / "5-choisi.png"))
        assert e["H"] == avant["H"], "l'horizon ne bouge pas quand les boutons paraissent"
        avant = e
        await geste([(d["x"], d["y"])], [(d["x"] + 90, d["y"])], photo="6-ecraser.png")
        e = await etat()
        assert abs(vie(e) - vie(avant)) < 1e-6 and e["l"]["Mon violon"] > 2 and e["l"]["Les enfants"] < avant["l"]["Les enfants"] - 1, e["l"]
        assert "« Mon violon » prend la place de « Les enfants »" in await dit(), await dit()

        # ── renommer, retirer, défaire ; gardé ──
        await pg.get_by_text("Renommer").click()
        e = await dire("Mon alto")
        assert e["noms"][0] == "Mon alto"
        await pg.get_by_text("Retirer").click()
        assert len((await repos())["noms"]) == 3
        await pg.click("#defaire")
        e = await repos()
        assert e["noms"] == ["Mon alto", "Les enfants", "Chorale", "Le sommeil"]
        await pg.reload()
        r = await repos()
        assert r["js"] == e["js"], "gardé d'une ouverture à l'autre"

        # ── une vie pleine : dix-sept jardins, tous leurs noms lisibles ──
        await dire("Course à pied, Potager, Lecture du soir, Menuiserie, Apiculture, Amis d'enfance, Comptabilité, Poterie, Géologie, Randonnée, Bénévolat, Cuisine, Théâtre")
        e = await repos()
        assert len(e["noms"]) == 17
        await pg.screenshot(path=str(SORTIE / "7-dix-sept.png"))
        boites = await pg.evaluate("[...document.querySelectorAll('#horizon g[transform] ')].filter(g => g.querySelector('.nom')).map(g => { const r = g.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom, g.textContent]; })")
        assert len(boites) == 17
        for i, x in enumerate(boites):
            assert x[0] > -3 and x[2] < 387, x
            for y in boites[i + 1:]:
                assert min(x[2], y[2]) - max(x[0], y[0]) < 5 or min(x[3], y[3]) - max(x[1], y[1]) < 5, ("deux noms se recouvrent", x, y)
        assert not dehors, dehors
        garde = await pg.evaluate(f"localStorage.getItem('{CLE}')")

        # ── la phrase déjà donnée à Flora ; l'espace inventé a sa propre mémoire ──
        await pg.evaluate("localStorage.setItem('visite:florilege-aires-v1', JSON.stringify({ format: 1, phrases: [{ t: 1, themes: [{ theme: 'Marées', place: 90 }, { theme: 'Violon', place: 40 }] }], aires: [], reponses: [] }))")
        await pg.goto(url + "?visite=1")
        await repos()
        await pg.get_by_text("Partir de ma phrase").click()
        assert (await repos())["noms"] == ["Violon", "Marées"]
        assert await pg.evaluate(f"localStorage.getItem('{CLE}')") == garde

        # ── la porte, dans Florilège : ouverte par-dessus, refermée par ✕ ou par le retour ──
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_timeout(2500)
        await pg.evaluate("document.getElementById('proposition').classList.remove('visible'); window.__meme = 1")
        for fin in ("croix", "retour"):
            if not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"):
                await pg.tap("#flora")
                await pg.wait_for_timeout(300)
            await pg.fill("#texte", "montre-moi mes jardins")
            await pg.click("#poser")
            f = pg.frame_locator("#jardins")
            await f.locator(".nom").first.wait_for(timeout=8000)
            await pg.wait_for_timeout(600)
            if fin == "croix":
                await pg.screenshot(path=str(SORTIE / "8-dans-florilege.png"))
                await f.locator("#fermer").click()
            else:
                await pg.evaluate("history.back()")
            await pg.wait_for_function("!document.getElementById('jardins')", timeout=4000)
            assert await pg.evaluate("window.__meme") == 1, "la carte n'a pas été rechargée"
        # ── et dans la bulle seule ──
        await pg.goto(f"http://127.0.0.1:{port}/app/bulle.html")
        await pg.wait_for_timeout(800)
        await pg.fill("#texte", "mes jardins")
        await pg.click("#poser")
        await pg.frame_locator("#jardins").locator(".nom").first.wait_for(timeout=8000)
        assert await pg.evaluate(f"localStorage.getItem('{CLE}')") == garde
        assert not erreurs, erreurs
        await b.close()
    print("jardins (navigateur) : ok")


if __name__ == "__main__":
    s = servir()
    asyncio.run(essai(s.server_address[1]))
