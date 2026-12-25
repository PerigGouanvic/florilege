#!/usr/bin/env python3
"""Le doigt tient la carte qu'il touche, à toute profondeur (25 déc.), dans la page, sans réseau.

Des notes et des profondeurs inventées. Glisser : la carte fait le chemin du doigt. Pincer : elle
grossit comme l'écart des doigts. Poser le doigt ne bouge rien à l'écran. On passe toujours
derrière une carte, même s'il n'y a rien d'autre sous les doigts. Aussi : la vue inclinée (le
surplomb), la vue de dos, Z au hasard, le vide entre les cartes, la molette.

Usage : python3 outils/tests/test_ancrage_navigateur.py [chemin de Chrome] [--mesures]
(--mesures : dit tous les chiffres, sans s'arrêter au premier écart)
"""

import asyncio
import json
import math
import sys
import time
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
MESURES = "--mesures" in sys.argv
if MESURES:
    sys.argv.remove("--mesures")
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

MAINTENANT = int(time.time() * 1000)
NOTES = [{"t": MAINTENANT - (k + 1) * 5 * 3600000, "recu": MAINTENANT, "texte": t} for k, t in enumerate(
    ["Arroser les courges", "Relire le chapitre deux", "Le vélo grince", "Une soupe au panais", "Appeler le garagiste", "Trois accords de guitare"])]
LARG, HAUT = 412, 860
TAN = math.tan(math.radians(25))
DATES = "[...document.querySelectorAll('#reperes .repere')].filter(x => x.style.display !== 'none').map(x => x.textContent)"
rates = []


def vue_a_travers(r):
    """Derrière l'œil, ou tout à fait transparente (la porte : 1,18 fois l'écran)."""
    return r is None or max(r["h"] / HAUT, r["w"] / LARG) > 1.18


def verifier(ok, dit):
    print(("  ok    " if ok else "  RATÉ  ") + dit)
    if not ok:
        rates.append(dit)
        assert MESURES, dit


async def essai(port):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": LARG, "height": HAUT}, device_scale_factor=1, has_touch=True)
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        cdp = await ctx.new_cdp_session(pg)
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.evaluate("n => localStorage.setItem('florilege-ecrits-v1', JSON.stringify(n))", NOTES)
        await pg.reload()
        await pg.wait_for_function("window.__essai && __essai.notes().length >= 6", timeout=20000)
        await pg.wait_for_timeout(2500)

        async def envoyer(sorte, pts):
            await cdp.send("Input.dispatchTouchEvent", {"type": sorte, "touchPoints": [{"x": x, "y": y, "id": 11 + k} for k, (x, y) in enumerate(pts)]})

        async def geste(de, vers, pas=12, lever=True):
            """Les doigts se posent, attendent un peu, vont de `de` à `vers`, s'arrêtent, se lèvent."""
            for k in range(len(de)):   # l'un après l'autre, comme de vrais doigts
                await envoyer("touchStart", de[:k + 1])
                await pg.wait_for_timeout(40)
            for n in range(1, pas + 1):
                await envoyer("touchMove", [(x + (u - x) * n / pas, y + (v - y) * n / pas) for (x, y), (u, v) in zip(de, vers)])
                await pg.wait_for_timeout(16)
            await pg.wait_for_timeout(150)   # immobiles : pas d'élan
            if lever:
                await envoyer("touchEnd", [])

        def ecart(l, cx=LARG / 2, cy=HAUT / 2):   # deux doigts en diagonale, écartés de l
            d = l / 2 / math.sqrt(2)
            return [(cx - d, cy - d), (cx + d, cy + d)]

        async def rect(i):
            return await pg.evaluate("i => __essai.rect(i)", i)

        async def vue():
            return await pg.evaluate("__essai.vue()")

        async def tous():
            """Les cartes à l'écran : { i: [x, y, h] }"""
            return await pg.evaluate("""() => { const o = {}; for (let i = 0; i < __essai.n(); i++) { const r = __essai.rect(i);
              if (r && r.h > 3 && r.x < innerWidth && r.x + r.w > 0 && r.y < innerHeight && r.y + r.h > 0) o[i] = [r.x + r.w / 2, r.y + r.h / 2, r.h]; } return o; }""")

        i = await pg.evaluate("__essai.procheDe(Date.now() - 15 * 36e5)")

        def part_de(prof, part=0.4):   # derrière le plan de départ, une carte ne peut pas être vue de plus près
            return part if prof >= 0 else 0.1 if prof > -3 else 0.025

        async def installer(prof, part, i=i, incl=0):
            """La carte i à la profondeur `prof` prend `part` de la hauteur, au milieu ; le plan de la vue, lui, est à Z 0."""
            await pg.evaluate("document.querySelector('#proposition.visible .garder')?.click()")   # la largeur proposée couvrirait le bas
            await pg.evaluate("__essai.regarder(0, 0)")
            await pg.evaluate("i => { __essai.reglerProfondeur(i, 0, false); }", i)
            h = 0.8 * math.exp(0.45 * prof)
            loin = h / part / (2 * TAN) + 1.2 * prof
            assert loin > 0.4, "l'œil serait derrière le plan"
            await pg.evaluate("([i, p]) => __essai.cadrer(i, p)", [i, 0.8 / (2 * TAN * loin)])
            await pg.wait_for_timeout(500)
            await pg.evaluate("([i, z]) => { __essai.reglerProfondeur(i, z, false); }", [i, prof])
            if incl:
                await pg.evaluate("a => __essai.regarder(a, 0)", incl)
            await pg.wait_for_timeout(200)
            return await rect(i)

        milieu = (LARG / 2, HAUT / 2)

        print("Glisser de 80 px, sur la carte")
        for prof in (0, 2, 5, -2, -4):
            r0 = await installer(prof, part_de(prof))
            await geste([milieu], [(milieu[0] + 48, milieu[1] + 64)])
            r1 = await rect(i)
            d = math.hypot(r1["x"] - r0["x"], r1["y"] - r0["y"])
            verifier(abs(d - 80) < 2, f"Z {prof:+d} : la carte fait {d:.0f} px")

        print("Écarter deux doigts, sur la carte")
        for prof in (0, 2, 5, -2, -4):
            for fois in (2, 0.5):
                r0 = await installer(prof, part_de(prof))
                l = 40 if prof < 0 else 110
                # sur la carte entière : les deux doigts partent du dedans
                await geste(ecart(l), ecart(l * fois))
                r1 = await rect(i)
                g = r1["h"] / r0["h"] if r1 else 0
                # (les premiers pixels disent si on pince ou si on incline : un peu moins que les doigts)
                voulu = fois
                verifier(voulu * (0.62 if l == 40 and fois > 1 else 0.84) < g < voulu * 1.03 if fois > 1 else voulu * 0.97 < g < voulu * 1.6,
                         f"Z {prof:+d}, doigts ×{fois} : la carte ×{g:.2f}")

        print("Poser le doigt ne bouge rien à l'écran")
        for prof, incl in ((3, 0), (-4, 0), (3, 0.6), (-3, 0.15)):
            await installer(prof, part_de(prof, 0.3), incl=incl)
            avant, r = await tous(), await rect(i)
            dates = await pg.evaluate(DATES)
            await envoyer("touchStart", [(r["x"] + r["w"] / 2, r["y"] + r["h"] / 2)])
            await pg.wait_for_timeout(200)
            apres, dates1 = await tous(), await pg.evaluate(DATES)
            await envoyer("touchEnd", [])
            await pg.wait_for_timeout(1200)
            pire = max(math.hypot(avant[k][0] - apres[k][0], avant[k][1] - apres[k][1]) for k in avant if k in apres)
            verifier(set(avant) == set(apres) and pire < 0.5 and dates == dates1, f"Z {prof:+d}, inclinée de {incl} : {len(avant)} cartes, au plus {pire:.2f} px ; {len(dates)} dates, {'les mêmes' if dates == dates1 else 'changées'}")
        # au bord du monde, sous le présent : la limite ne dépend pas de la carte tenue
        r0 = await pg.evaluate("__essai.procheDe(Date.now())")
        await pg.evaluate("i => __essai.reglerProfondeur(i, 6, false)", r0)
        await pg.evaluate("i => __essai.cadrer(i, 0.3)", r0)
        await pg.wait_for_timeout(500)
        await pg.evaluate("i => { const v = __essai.vue(); __essai.voirY(__essai.spica(i).y - 0.46 * v.dist); }", r0)
        await pg.wait_for_timeout(200)
        avant = await rect(r0)
        await envoyer("touchStart", [(LARG / 2, 60)])
        await pg.wait_for_timeout(200)
        apres, v = await rect(r0), await vue()
        await envoyer("touchEnd", [])
        await pg.evaluate("i => __essai.reglerProfondeur(i, 0, false)", r0)
        await pg.wait_for_timeout(1300)
        verifier(abs(avant["y"] - apres["y"]) < 0.5, f"au bord, sous le présent : {abs(avant['y'] - apres['y']):.2f} px (plan {v['z']:.1f})")

        print("Inclinée (le surplomb) : glisser")
        for prof, incl in ((0, 0.6), (3, 0.6), (-3, 0.15)):
            await installer(prof, part_de(prof, 0.3), incl=incl)
            r0 = await rect(i)
            c = (r0["x"] + r0["w"] / 2, r0["y"] + r0["h"] / 2)
            assert await pg.evaluate("([x, y]) => !!document.elementFromPoint(x, y)?.closest('#scene, #page')", list(c)), f"rien ne couvre la carte {c}"
            await geste([c], [(c[0] + 40, c[1] - 50)])
            r1 = await rect(i)
            c1 = (r1["x"] + r1["w"] / 2, r1["y"] + r1["h"] / 2)
            e = math.hypot(c1[0] - c[0] - 40, c1[1] - c[1] + 50)
            verifier(e < 3, f"Z {prof:+d} : la carte finit à {e:.1f} px du doigt")
        await pg.evaluate("__essai.regarder(0, 0)")

        print("De dos : glisser")
        await installer(3, 0.3)
        await pg.evaluate("""i => { __essai.regarder(0, Math.PI); }""", i)
        await pg.wait_for_timeout(400)
        r0 = await rect(i)
        if r0 and r0["h"] < HAUT and 0 < r0["x"] + r0["w"] / 2 < LARG:
            c = (r0["x"] + r0["w"] / 2, r0["y"] + r0["h"] / 2)
            await geste([c], [(c[0] + 48, c[1] + 64)])
            r1 = await rect(i)
            d = math.hypot(r1["x"] - r0["x"], r1["y"] - r0["y"])
            verifier(abs(d - 80) < 2, f"Z +3 : la carte fait {d:.0f} px")
        else:
            verifier(False, f"de dos, la carte n'est pas à l'écran : {r0}")
        await pg.evaluate("__essai.regarder(0, 0)")

        print("Passer derrière une carte")

        async def traverser(prof, gestes=8):
            await installer(prof, part_de(prof, 0.5))
            for n in range(gestes):
                await geste(ecart(90), ecart(330), pas=10)
                await pg.wait_for_timeout(60)
                r = await rect(i)
                if vue_a_travers(r):
                    return n + 1
            return None
        for prof in (0, 2, 5, 8, -2, -4):
            n = await traverser(prof)
            v = await vue()
            verifier(n is not None, f"Z {prof:+d} : " + (f"on voit derrière en {n} gestes" if n else f"on bute devant, à {v['dist']:.2f} du plan {v['z']:.1f}"))

        print("La carte derrière une autre")
        # j juste derrière i, au même endroit de l'écran : on traverse i, puis les doigts tiennent j
        j = await pg.evaluate("""i => { let m = -1, e = Infinity; const a = __essai.spica(i);
          for (let k = 0; k < __essai.n(); k++) { if (k === i) continue; const b = __essai.spica(k), d = Math.hypot(a.x - b.x, a.y - b.y); if (d < e) { e = d; m = k; } } return m; }""", i)
        await installer(3, 0.6)
        await pg.evaluate("j => __essai.reglerProfondeur(j, -1, false)", j)
        rj = await rect(j)
        cj = (min(LARG - 125, max(125, rj["x"] + rj["w"] / 2)), min(HAUT - 125, max(125, rj["y"] + rj["h"] / 2)))
        for _ in range(8):
            await geste(ecart(90, *cj), ecart(330, *cj), pas=10)
            if vue_a_travers(await rect(i)):
                break
        verifier(vue_a_travers(await rect(i)), "la première est traversée")
        r0 = await rect(j)
        c = (r0["x"] + r0["w"] / 2, r0["y"] + r0["h"] / 2)
        if 30 < c[0] < LARG - 90 and 100 < c[1] < HAUT - 200 and not vue_a_travers(r0):
            await geste([c], [(c[0] + 48, c[1] + 64)])
            r1 = await rect(j)
            d = math.hypot(r1["x"] - r0["x"], r1["y"] - r0["y"])
            verifier(abs(d - 80) < 2, f"et le doigt tient celle de derrière : {d:.0f} px")
        else:
            verifier(False, f"celle de derrière n'est pas sous les doigts : {r0}")
        await pg.evaluate("j => __essai.reglerProfondeur(j, 0, false)", j)

        print("Z au hasard")
        # hasard reproductible : chaque lancer est le même
        await pg.evaluate("""i => { let g = 7; Math.random0 = Math.random; Math.random = () => (g = g * 16807 % 2147483647) / 2147483647; __essai.reglerProfondeur(i, 0, false); __essai.profondeursAuHasard(true); Math.random = Math.random0; }""", i)
        chemins = []
        cartes = await pg.evaluate("""() => { const l = []; for (let k = 0; k < __essai.n() && l.length < 12; k += Math.ceil(__essai.n() / 40)) if (Math.abs(__essai.profondeur(k)) > 0.3) l.push(k); return l; }""")
        for k in cartes:
            # la vue vient d'une carte d'une autre profondeur : son plan n'est pas celui de k
            await pg.evaluate("""async ([k]) => { const p = __essai.profondeur(k); __essai.reglerProfondeur(k, 0, false); await __essai.cadrer(k, 0.09); __essai.reglerProfondeur(k, p, false); }""", [k])
            await pg.wait_for_timeout(200)
            dessous = await pg.evaluate("""() => { const r = {}; let m = -1, h = 0; for (let k = 0; k < __essai.n(); k++) { const q = __essai.rect(k);
              if (q && Math.max(q.h / innerHeight, q.w / innerWidth) < 1 && q.h > h && q.x <= innerWidth / 2 && q.x + q.w >= innerWidth / 2 && q.y <= innerHeight / 2 && q.y + q.h >= innerHeight / 2) { m = k; h = q.h; } } return m; }""")
            if dessous < 0:
                continue
            r0 = await rect(dessous)
            await geste([milieu], [(milieu[0] + 48, milieu[1] + 64)], pas=12)
            r1 = await rect(dessous)
            chemins.append(math.hypot(r1["x"] + r1["w"] / 2 - r0["x"] - r0["w"] / 2, r1["y"] + r1["h"] / 2 - r0["y"] - r0["h"] / 2))
        verifier(len(chemins) >= 4 and all(abs(c - 80) < 2 for c in chemins), "doigt 80 px, cartes : " + ", ".join(f"{c:.0f}" for c in chemins))

        print("Z au hasard : traverser l'espace en pinçant, sans buter ni sauter")
        await pg.evaluate("i => __essai.cadrer(i, 0.05)", i)
        await pg.wait_for_timeout(500)
        cam = "(v => v.z + v.dist * Math.cos(v.incl))(__essai.vue())"
        z0 = await pg.evaluate(cam)
        suite = [z0]
        for _ in range(14):
            await geste(ecart(90), ecart(330), pas=10)
            await pg.wait_for_timeout(40)
            suite.append(await pg.evaluate(cam))
        verifier(suite[-1] < 1, "hauteur de l'œil après chaque geste : " + " ".join(f"{s:.1f}" for s in suite))
        await pg.evaluate("__essai.profondeursAuHasard(false)")

        print("Le doigt dans le vide")
        r0 = await installer(4, 0.12)
        # un point sans carte dessous, à côté de la carte avancée
        x, y = r0["x"] + r0["w"] + 14, r0["y"] + r0["h"] / 2
        libre = await pg.evaluate("""([x, y]) => { for (let k = 0; k < __essai.n(); k++) { const q = __essai.rect(k); if (q && x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h) return k; } return -1; }""", [x, y])
        await geste([(x, y)], [(x + 48, y + 64)])
        r1 = await rect(i)
        d = math.hypot(r1["x"] - r0["x"], r1["y"] - r0["y"])
        if libre < 0:
            verifier(abs(d - 80) < 2, f"la carte la plus proche suit : {d:.0f} px")
        else:
            verifier(False, f"point pris par la carte {libre}")
        # pincer dans le vide, à côté d'une carte avancée, ne bute pas à sa hauteur
        await installer(4, 0.12)
        for _ in range(12):
            await geste(ecart(60, x, y), ecart(300, max(125, min(LARG - 125, x)), y), pas=10)
        z = await pg.evaluate(cam)
        verifier(z < 1, f"pincer dans le vide : l'œil descend jusqu'à {z:.2f} (la carte est à 4,8)")

        print("La molette")
        r0 = await installer(3, 0.3)
        await pg.mouse.move(*milieu)
        await pg.mouse.wheel(0, -200)
        await pg.wait_for_timeout(150)
        r1 = await rect(i)
        g, voulu = r1["h"] / r0["h"], math.exp(0.3)
        verifier(abs(g / voulu - 1) < 0.02, f"voulu ×{voulu:.2f}, la carte ×{g:.2f}")

        assert not erreurs, erreurs
        await b.close()


if __name__ == "__main__":
    serveur = servir()
    asyncio.run(essai(serveur.server_address[1]))
    serveur.shutdown()
    if rates:
        print(f"\n{len(rates)} écarts")
        sys.exit(1)
    print("\nTout passe.")
