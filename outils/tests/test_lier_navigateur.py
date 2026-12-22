#!/usr/bin/env python3
"""Lier deux cartes de deux doigts (22 déc.), dans la page, sans réseau.

Des notes inventées. Un doigt sur chacune de deux cartes, un toucher bref : elles sont liées ;
Défaire ; le geste refait lie de nouveau ; refait encore, il propose Délier, puis Remettre.
Ne lient rien : un pincement, deux doigts sur la même carte, un doigt dans le vide, deux doigts
tenus longtemps (ni lien ni pli : le geste du pli est retiré), des cartes trop petites, Flora
lâchée d'une carte à l'autre. (Deux sœurs venues : test_fenetres_navigateur.py.) Captures dans /tmp/lier/.

Usage : python3 outils/tests/test_lier_navigateur.py [chemin de Chrome]
"""

import asyncio
import json
import random
import sys
import time
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/lier")
MAINTENANT = int(time.time() * 1000)
NOTES = [{"t": MAINTENANT - (k + 1) * 5 * 3600000, "recu": MAINTENANT, "texte": t} for k, t in enumerate(
    ["Arroser les courges", "Relire le chapitre deux", "Le vélo grince", "Une soupe au panais", "Appeler le garagiste", "Trois accords de guitare"])]


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        cdp = await ctx.new_cdp_session(pg)
        url = f"http://127.0.0.1:{port}/app/?jeu=petit"
        await pg.goto(url)
        await pg.evaluate("n => localStorage.setItem('florilege-ecrits-v1', JSON.stringify(n))", NOTES)
        await pg.reload()
        await pg.wait_for_function("window.__essai && __essai.notes().length >= 6", timeout=20000)
        await pg.wait_for_timeout(2500)

        async def liens():
            return await pg.evaluate("__essai.liens().map(l => [l.a, l.b])")

        async def doigts(pts, ms=90, vers=None):
            await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y, "id": 11 + k} for k, (x, y) in enumerate(pts)]})
            await pg.wait_for_timeout(ms)
            if vers:
                for n in range(1, 9):
                    await cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [
                        {"x": x + (vx - x) * n / 8, "y": y + (vy - y) * n / 8, "id": 11 + k} for k, ((x, y), (vx, vy)) in enumerate(zip(pts, vers))]})
                    await pg.wait_for_timeout(16)
            await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
            await pg.wait_for_timeout(250)

        # deux cartes bien à l'écran, l'une et l'autre dégagées à leur centre
        async def paire(hmin=40):
            return await pg.evaluate("""hmin => { const cs = __essai.liensVus().cartes.filter(c => c[1] >= hmin && c[2] > 20 && c[2] < 392 && c[3] > 130 && c[3] < 780
                && document.elementFromPoint(c[2], c[3])?.closest('#scene, #page'));   // rien par-dessus
              for (const p of cs) for (const q of cs) if (p[0] !== q[0] && Math.hypot(p[2] - q[2], p[3] - q[3]) > Math.max(p[1], q[1])) return [p, q];
              return null; }""", hmin)

        async def deux_cartes():
            # on recule depuis la carte la plus récente jusqu'à en voir deux
            i = await pg.evaluate("__essai.procheDe(Date.now() - 15 * 36e5)")
            for part in (0.5, 0.35, 0.25, 0.18, 0.12, 0.08):
                await pg.evaluate("([i, p]) => { __essai.cadrer(i, p); }", [i, part])
                await pg.wait_for_timeout(900)
                r = await paire()
                if r:
                    return r
            raise AssertionError(await pg.evaluate("__essai.liensVus().cartes.slice(0, 8)"))

        barre = "document.getElementById('barre-lien')"

        async def mot():
            return await pg.evaluate(f"{barre}.style.display === 'none' ? '' : {barre}.innerText.replace(/\\s+/g, ' ')")

        A, B = await deux_cartes()
        pts = [(A[2], A[3]), (B[2], B[3])]
        assert not await pg.evaluate("document.getElementById('lier')"), "le bouton Lier… est parti"

        # ── ce qui ne lie rien ──
        await doigts(pts, 60, [(pts[0][0] + 40, pts[0][1] + 40), (pts[1][0] - 40, pts[1][1] - 40)])
        assert not await liens(), "un pincement"
        A, B = await deux_cartes()
        pts = [(A[2], A[3]), (B[2], B[3])]
        await doigts([(A[2] - 6, A[3]), (A[2] + 6, A[3])])
        assert not await liens(), "la même carte"
        vue0 = await pg.evaluate("__essai.vue()")
        await doigts(pts, 700, [(pts[0][0], pts[0][1] + 30), (pts[1][0], pts[1][1] - 30)])
        assert not await liens() and not await pg.evaluate("__essai.plis().length"), "tenus puis rapprochés : ni lien, ni pli"
        A, B = await deux_cartes()
        pts = [(A[2], A[3]), (B[2], B[3])]
        for (x, y) in pts:
            await pg.evaluate("async ([x, y]) => { const c = await import('./flora-contrat.js'); c.emettre('flora:lachee', { px: x, py: y }); }", [x, y])
            await pg.wait_for_timeout(300)
        assert not await liens(), "Flora lâchée d'une carte à l'autre"
        vide = await pg.evaluate("""() => { const cs = __essai.liensVus().cartes;
          for (let y = 200; y < 780; y += 20) for (let x = 15; x < 400; x += 15) if (cs.every(c => Math.abs(c[2] - x) > c[1] * 1.2 + 12 || Math.abs(c[3] - y) > c[1] / 2 + 12)) return [x, y];
          return null; }""")
        if vide:
            await doigts([pts[0], vide])
            assert "sur aucune carte" in await pg.evaluate("document.body.innerText"), "le toucher raté dit pourquoi"
            assert not await liens(), "un doigt dans le vide"

        # ── lier, défaire, lier, délier, remettre ──
        await doigts(pts)
        l = await liens()
        assert len(l) == 1 and set(l[0]) == {A[0], B[0]}, (l, A, B)
        assert await mot() == "Liées. Défaire", await mot()
        assert (await pg.evaluate("__essai.constellation()"))["tracees"] == 1
        await pg.screenshot(path=str(SORTIE / "1-liees.png"))
        await pg.click("#barre-lien button")
        assert not await liens()
        assert await mot() == "Déliées. Remettre"
        assert (await pg.evaluate("__essai.constellation()"))["tracees"] == 0
        # un doigt à peine avant l'autre, levés l'un après l'autre
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": pts[0][0], "y": pts[0][1], "id": 1}]})
        await pg.wait_for_timeout(80)
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": pts[k][0], "y": pts[k][1], "id": k + 1} for k in (0, 1)]})
        await pg.wait_for_timeout(100)
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": [{"x": pts[1][0] + 3, "y": pts[1][1] + 2, "id": 2}]})
        await pg.wait_for_timeout(60)
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        await pg.wait_for_timeout(250)
        assert len(await liens()) == 1, "décalés"
        assert not json.loads(await pg.evaluate("localStorage.getItem('florilege-journal-liens-v1') || '[]'")), "pas mesuré tant qu'on peut le défaire"
        await pg.wait_for_timeout(6500)
        assert await mot() == "", "le bouton s'en va"
        assert len(json.loads(await pg.evaluate("localStorage.getItem('florilege-journal-liens-v1') || '[]'"))) == 1, "puis mesuré"
        await doigts(pts)
        assert await mot() == "Déjà liées. Délier", await mot()
        assert len(await liens()) == 1
        await pg.click("#barre-lien button")
        assert not await liens()
        assert not json.loads(await pg.evaluate("localStorage.getItem('florilege-journal-liens-v1')")), "sorti du journal"
        await pg.click("#barre-lien button")
        assert len(await liens()) == 1, "remis"
        assert len(json.loads(await pg.evaluate("localStorage.getItem('florilege-journal-liens-v1')"))) == 1

        # ── de vrais doigts (Perig, 22 déc. : « le deux doigts ne marche pas ») : l'un après l'autre,
        # ils tremblent, dérivent, restent ; la vue ne bouge pas, les deux cartes sont cerclées ──
        async def vrais(decale, tenir, trem, derive):
            o = {1: pts[0], 2: pts[1]}
            pos = {1: pts[0]}

            async def ev(t, p):
                await cdp.send("Input.dispatchTouchEvent", {"type": t, "touchPoints": [{"x": x, "y": y, "id": 50 + k} for k, (x, y) in p.items()]})

            async def rester(ms, f0, f1):
                t0 = time.monotonic()
                while (u := (time.monotonic() - t0) * 1000 / ms) < 1:
                    f = f0 + (f1 - f0) * u
                    for k in pos:
                        pos[k] = (o[k][0] + alea.uniform(-trem, trem) + derive * f, o[k][1] + alea.uniform(-trem, trem) + derive * f * 0.6)
                    await ev("touchMove", pos)
                    await pg.wait_for_timeout(12)
            await ev("touchStart", pos)
            await rester(decale, 0, 0)
            pos[2] = pts[1]
            await ev("touchStart", pos)
            vue = await pg.evaluate("__essai.vue()")
            await rester(tenir, 0, 1)
            cercles = await pg.evaluate("[...document.querySelectorAll('.cercle-paire')].filter(d => d.style.display === 'block').length")
            assert await pg.evaluate("__essai.vue()") == vue, "la vue attend"
            pos.pop(1)
            await ev("touchEnd", pos)
            await pg.wait_for_timeout(40)
            await ev("touchEnd", {})
            await pg.wait_for_timeout(250)
            assert not await pg.evaluate("[...document.querySelectorAll('.cercle-paire')].some(d => d.style.display === 'block')")
            return cercles
        alea = random.Random(4)
        A, B = await deux_cartes()
        pts = [(A[2], A[3]), (B[2], B[3])]
        for l in await liens():   # rien au départ
            await pg.evaluate("localStorage.removeItem('florilege-liens-v1')")
        for cas in ((150, 200, 1.5, 4), (300, 300, 2, 6), (60, 500, 2, 16), (60, 1500, 1, 4), (700, 300, 1, 3)):
            cercles = await vrais(*cas)
            assert len(await liens()) == 1, ("de vrais doigts", cas)
            assert cercles == 2, ("cerclées", cas, cercles)
            assert await pg.evaluate("__essai.saisie()") == -1, ("rien ne reste saisi", cas)
            await pg.click("#barre-lien button")
            assert not await liens()
        # une carte restée saisie n'empêche plus de lier
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": pts[0][0], "y": pts[0][1], "id": 60}]})
        await pg.wait_for_timeout(700)
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        assert await pg.evaluate("__essai.saisie()") >= 0
        await doigts(pts)
        assert len(await liens()) == 1 and await pg.evaluate("__essai.saisie()") == -1, "liées malgré la carte saisie"
        await pg.click("#barre-lien button")

        # ── déplacer plusieurs cartes de suite : appui long, glisser, lâcher, la suivante (22 déc.) ──
        async def appui(x, y, dx=0, ident=31):
            await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y, "id": ident}]})
            await pg.wait_for_timeout(650)
            tenue = await pg.evaluate("__essai.saisie()")
            for n in range(1, 9 if dx else 1):
                await cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x + dx * n / 8, "y": y, "id": ident}]})
                await pg.wait_for_timeout(16)
            await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
            await pg.wait_for_timeout(400)
            return tenue

        async def lien_de(i):
            return await pg.evaluate("i => __essai.notes().find(n => n.i === i)?.lien", i)
        await pg.evaluate("localStorage.removeItem('florilege-liens-v1')")   # sans lien : chacune seule
        for _ in range(2):   # deux fois de suite, sans rien toucher entre les deux
            A, B = await deux_cartes()
            for c in (A, B):
                x0 = await pg.evaluate("l => { const n = __essai.notes().find(n => n.lien === l); return n.x; }", c[0])
                r = next(d for d in await pg.evaluate("__essai.liensVus().cartes") if d[0] == c[0])
                i = await appui(r[2], r[3], 90 if r[2] < 206 else -90)
                assert i >= 0 and await lien_de(i) == c[0], (i, c)
                assert await pg.evaluate("__essai.saisie()") == -1, "relâchée en la lâchant"
                assert await pg.evaluate("document.getElementById('consigne').style.display") == "none"
                assert await pg.evaluate("l => __essai.notes().find(n => n.lien === l).x", c[0]) != x0, "déplacée"
        # sans glisser : elle reste saisie ; un appui long sur une autre prend l'autre ; toucher relâche
        A, B = await deux_cartes()
        assert await lien_de(await appui(A[2], A[3])) == A[0]
        assert await lien_de(await pg.evaluate("__essai.saisie()")) == A[0], "gardée, pour sa profondeur"
        assert await lien_de(await appui(B[2], B[3])) == B[0]
        await pg.touchscreen.tap(B[2], B[3])
        await pg.wait_for_timeout(300)
        assert await pg.evaluate("__essai.saisie()") == -1
        await pg.evaluate("([a, b]) => localStorage.setItem('florilege-liens-v1', JSON.stringify([{ a, b, quand: 1, de: '', vers: '' }]))", [A[0], B[0]])

        # ── de loin : trop petites ──
        await pg.evaluate("__essai.effacerLignes && __essai.effacerLignes()")
        petites = None
        for part in (0.04, 0.025, 0.015):
            await pg.evaluate("([i, p]) => { __essai.cadrer(i, p); }", [await pg.evaluate("__essai.procheDe(Date.now() - 15 * 36e5)"), part])
            await pg.wait_for_timeout(900)
            petites = await pg.evaluate("""() => { const cs = __essai.liensVus().cartes.filter(c => c[1] < 28 && c[1] > 6 && c[2] > 20 && c[2] < 392 && c[3] > 130 && c[3] < 780 && document.elementFromPoint(c[2], c[3])?.closest('#scene, #page'));
              for (const p of cs) for (const q of cs) if (Math.hypot(p[2] - q[2], p[3] - q[3]) > 80) return [p, q]; return null; }""")
            if petites:
                break
        assert petites, "pas de petites cartes à l'écran"
        await doigts([(c[2], c[3]) for c in petites])
        assert len(await liens()) == 1, "trop loin"
        assert "Trop loin pour lier" in await pg.text_content("#import")

        assert not erreurs, erreurs
        await b.close()
    print("lier de deux doigts : bref, sur deux cartes ; défaire, délier, remettre ; rien d'involontaire ; plus de pli à la main : bon")


def main():
    s = servir()
    try:
        asyncio.run(essai(s.server_address[1]))
    finally:
        s.shutdown()


if __name__ == "__main__":
    main()
