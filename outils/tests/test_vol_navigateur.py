#!/usr/bin/env python3
"""Essai : le vol de Flora (13 déc., brief « le vol de Flora » ; remplace la loupe).

Ouvre Florilège avec le petit jeu et la fausse Flora (?flora-bulle-essai=1), dans un
Chrome sans écran au format téléphone, puis, vu de loin (cartes d'une dizaine de pixels) :
- Flora qui erre sur une carte n'y plonge pas ;
- arrêtée, la caméra descend vers elle d'un seul mouvement, sans recul ; arrivée, la carte
  occupe la hauteur du vol, au milieu en X, dans la moitié de l'écran où Flora n'est pas ;
- immobile, on lit : rien ne se passe (ni saut, ni prise) ;
- contre le bord du haut : la voisine plus ancienne, puis la suivante tant que Flora y est
  tenue, sans bouger ; une voisine visible, Flora arrêtée dessus : on y passe ;
- attardée sur la carte plongée : l'anneau se remplit, la carte est prise ;
- prise, Flora porte une image de la carte, de taille fixe, au-dessus de sa tête ;
- portée de côté : la caméra monte, la carte garde son heure et suit la tête (sans aimant) ;
  hors de la zone du milieu, la vue file de ce côté ; revenue au milieu et arrêtée, la vue
  redescend et montre la carte au-dessus de l'image ;
- lâchée : la carte reste là (gardée comme à la main) ; un temps sans rien bouger, puis la
  caméra remonte à la hauteur de départ, au-dessus de l'arrivée ;
- le manche à balai (deux doigts pendant que Flora est tenue, ou dans le temps du lâcher) :
  écartés, la carte grandit ; la hauteur est gardée et sert au vol suivant ;
- reprise dans le temps du lâcher : le vol continue ;
- la vue inclinée le reste pendant tout le vol ;
- lâchée sans rien prendre : rien n'a bougé dans l'espace.
Vérifie l'absence d'erreur ; garde des captures dans /tmp/vol/.

Usage : python3 outils/tests/test_vol_navigateur.py [chemin de Chrome]
"""

import asyncio
import math
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/vol")
W, HS = 412, 860


async def tete(pg):
    return await pg.eval_on_selector("#flora", "f => { const r = f.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }")


async def emporter(pg, vers):
    """Emporte Flora jusqu'à vers, sans la lâcher."""
    c = await tete(pg)
    await pg.mouse.move(*c)
    await pg.mouse.down()
    await pg.mouse.move(c[0] + (60 if c[0] < W / 2 else -60), c[1] - 20, steps=4)
    await pg.mouse.move(*vers, steps=14)


async def errer(pg, x, y, ms):
    """Tient Flora près de (x, y) sans s'arrêter : de petits allers-retours de 14 pixels."""
    for k in range(max(1, ms // 150)):
        await pg.mouse.move(x, y + (7 if k % 2 else -7), steps=1)
        await pg.wait_for_timeout(150)
    await pg.mouse.move(x, y, steps=1)


async def envol(pg):
    return await pg.evaluate("__essai.envol()")


async def attendre_etat(pg, etat, ms=6000):
    for _ in range(ms // 50):
        e = await envol(pg)
        if e["etat"] == etat:
            return e
        await pg.wait_for_timeout(50)
    raise AssertionError(f"jamais « {etat} » : {await envol(pg)}")


async def toucher(cdp, type_, pts):
    """Des doigts de l'autre main sur l'écran (pendant que la souris tient Flora)."""
    await cdp.send("Input.dispatchTouchEvent", {"type": type_, "touchPoints": [
        {"x": x, "y": y, "id": k + 10, "radiusX": 4, "radiusY": 4, "force": 1} for k, (x, y) in enumerate(pts)]})


async def visible(pg, exclure):
    """Une vidéo bien à l'écran, loin des bords, qui n'est pas dans exclure."""
    return await pg.evaluate(f"""(() => {{
      const ex = new Set({list(exclure)});
      for (const v of __essai.videos()) {{
        if (ex.has(v.i)) continue;
        const r = __essai.rectCarte(v.i);
        if (!r) continue;
        const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
        if (cx > 100 && cx < {W} - 100 && cy > 200 && cy < {HS} - 120 && r.h > 3) return v;
      }}
      return null;
    }})()""")


async def rect(pg, i):
    r = await pg.evaluate(f"__essai.rectCarte({i})")
    return r, (r["x"] + r["w"] / 2, r["y"] + r["h"] / 2)


def proche(a, b, tol):
    return abs(a - b) <= tol


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": W, "height": HS}, device_scale_factor=1, has_touch=True)
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit&flora-bulle-essai=1")
        await pg.wait_for_timeout(3000)
        cdp = await ctx.new_cdp_session(pg)
        await pg.evaluate("__essai.lenteur(0.5)")

        videos = await pg.evaluate("__essai.videos()")
        assert len(videos) > 20, len(videos)
        # la cible : une vidéo qui a une voisine assez proche pour se voir de près (le petit
        # jeu est clairsemé : des heures entre deux cartes)
        cible = await pg.evaluate("""(() => {
          const n = __essai.n();
          for (const v of __essai.videos()) {
            const a = __essai.zDe(v.i);
            for (let j = 0; j < n; j++) {
              if (j === v.i) continue;
              const b = __essai.zDe(j), dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y);
              if (dx < 0.8 && dy > 0.9 && dy < 2.2) return v.i;
            }
          }
          return -1;
        })()""")
        assert cible >= 0, "une vidéo avec une voisine proche"
        v = next(x for x in videos if x["i"] == cible)
        f0 = (await envol(pg))["f"]
        assert proche(f0, 0.65, 1e-9), f0

        # ── de loin ────────────────────────────────────────────────────────────
        await pg.evaluate(f"__essai.cadrer({cible}, 0.012)")
        await pg.wait_for_timeout(1500)
        # la carte vers le bas de l'écran (Flora est tenue par le pouce, en bas) : un glisser
        await pg.mouse.move(W / 2, 250)
        await pg.mouse.down()
        await pg.mouse.move(W / 2, 520, steps=12)
        await pg.wait_for_timeout(150)
        await pg.mouse.up()
        await pg.wait_for_timeout(500)
        vue0 = await pg.evaluate("__essai.vue()")
        r0, c0 = await rect(pg, cible)
        assert 4 < r0["h"] < 25 and c0[1] > 600, r0
        await emporter(pg, c0)
        await errer(pg, *c0, 1200)
        e = await envol(pg)
        assert e["etat"] == "loin" and e["cible"] == cible, ("errer ne plonge pas", e)
        await pg.screenshot(path=str(SORTIE / "1-vise.png"))

        # ── arrêtée : la caméra descend d'un seul mouvement ────────────────────
        d0 = vue0["dist"]
        dists = [d0]
        for _ in range(30):
            await pg.wait_for_timeout(40)
            dists.append((await pg.evaluate("__essai.vue()"))["dist"])
        e = await envol(pg)
        assert e["etat"] in ("plonge", "pres") and e["i"] == cible, e
        assert dists[-1] < d0 * 0.5, ("elle descend", d0, dists[-1])
        assert all(b <= a * (1 + 1e-9) for a, b in zip(dists, dists[1:])), ("sans recul : elle ne remonte jamais", dists)
        e = await attendre_etat(pg, "pres")
        assert e["depart"] and proche(e["depart"]["dist"], d0, d0 * 1e-6), "la vue de départ retenue"
        r1, c1 = await rect(pg, cible)
        assert proche(r1["h"] / HS, f0, 0.02), ("à la hauteur du vol", r1["h"] / HS, f0)
        assert proche(c1[0], W / 2, 2), ("au milieu en X", c1)
        assert r1["y"] + r1["h"] < c0[1] - 20 and r1["y"] > -2, ("dans la moitié où Flora n'est pas", r1, c0)
        assert not e["bouge"], e
        await pg.screenshot(path=str(SORTIE / "2-plonge.png"))

        # ── immobile, on lit : rien ne se passe ────────────────────────────────
        await pg.wait_for_timeout(1500)
        e = await envol(pg)
        pr = await pg.evaluate("__essai.prise()")
        assert e["etat"] == "pres" and e["i"] == cible and e["sauts"] == 0, e
        assert pr["portee"] < 0 and pr["p"] == 0, pr

        # ── le manche à balai : deux doigts de l'autre main qui se rapprochent, on vole plus haut ──
        cour = cible
        fx, fy = c0
        a, bq = (40, 330), (370, 330)
        await toucher(cdp, "touchStart", [a, bq])
        for k in range(1, 13):
            await toucher(cdp, "touchMove", [(a[0] + 11.25 * k, a[1]), (bq[0] - 11.25 * k, bq[1])])
            await pg.mouse.move(fx, fy + (7 if k % 2 else -7), steps=1)
            await pg.wait_for_timeout(40)
        await toucher(cdp, "touchEnd", [])
        await pg.mouse.move(fx, fy, steps=1)
        e = await envol(pg)
        f1 = e["f"]
        assert proche(f1, f0 * 60 / 330, 0.01), ("rapprochés : plus haut", f0, f1)
        assert e["etat"] == "pres" and e["i"] == cour, ("le vol continue, même carte", e)
        rc, cc = await rect(pg, cour)
        assert proche(rc["h"] / HS, f1, 0.02) and proche(cc[0], W / 2, 2), ("la carte rapetisse sur place", rc)
        assert proche(e["gardee"] or 0, f1, 1e-3), ("hauteur gardée", e)
        await pg.screenshot(path=str(SORTIE / "4-plus-haut.png"))

        # ── une voisine visible, Flora arrêtée dessus : on y passe ─────────────
        voisines = await pg.evaluate(f"""(() => {{
          const out = [];
          for (let i = 0; i < __essai.n(); i++) {{
            if (i === {cour}) continue;
            const r = __essai.rectCarte(i);
            if (!r || r.h < 30) continue;
            const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
            if (cx > 70 && cx < {W} - 70 && cy > 70 && cy < {HS} - 70) out.push({{ i, cx, cy, h: r.h }});
          }}
          return out;
        }})()""")
        # une voisine qui ne recouvre pas la carte plongée
        hors = [x for x in voisines if not (rc["x"] <= x["cx"] <= rc["x"] + rc["w"] and rc["y"] <= x["cy"] <= rc["y"] + rc["h"])]
        assert hors, ("des voisines visibles autour", voisines, rc)
        nv = hors[0]
        await pg.mouse.move(nv["cx"], nv["cy"], steps=10)
        await pg.wait_for_timeout(250)
        e = await envol(pg)
        assert e["cible"] == nv["i"], ("sous la tête, la voisine", e, nv)
        await pg.wait_for_timeout(500)
        e = await attendre_etat(pg, "pres")
        assert e["i"] == nv["i"], ("passée à la voisine visible", e, nv)
        cour = e["i"]
        r2, c2 = await rect(pg, cour)
        assert proche(r2["h"] / HS, f1, 0.02), ("à la nouvelle hauteur", r2["h"] / HS, f1)

        # ── contre le bord du haut : la voisine plus ancienne ──────────────────
        t_avant = (await pg.evaluate(f"__essai.spica({cour})"))["t"]
        await pg.mouse.move(W / 2, 20, steps=12)
        await pg.wait_for_timeout(150)
        h = await tete(pg)
        assert h[1] < 52, ("la tête au bord du haut", h)
        await pg.wait_for_timeout(250)
        e = await attendre_etat(pg, "pres")
        assert e["sauts"] >= 2 and e["i"] != cour, ("on est passé à une voisine", e)
        haut = e["i"]
        t_haut = (await pg.evaluate(f"__essai.spica({haut})"))["t"]
        assert t_haut < t_avant, ("en haut : plus ancienne", t_haut, t_avant)
        # tenue contre le bord, sans bouger : on continue (la suivante, puis la suivante…)
        s_bord = e["sauts"]
        await pg.wait_for_timeout(2500)
        e = await envol(pg)
        assert e["sauts"] > s_bord, ("tenue au bord : le vol continue", s_bord, e)
        # on quitte le bord (sinon la suivante, la suivante…), sans s'arrêter (on prendrait la carte)
        await pg.mouse.move(W / 2, HS - 160, steps=10)
        e = await attendre_etat(pg, "pres")
        cour = e["i"]
        await pg.screenshot(path=str(SORTIE / "3-bord-du-haut.png"))

        # ── attardée sur la carte plongée : prise ──────────────────────────────
        rc, cc = await rect(pg, cour)
        await pg.mouse.move(cc[0], cc[1] + rc["h"] * 0.2, steps=10)
        await pg.wait_for_timeout(500)
        pr = await pg.evaluate("__essai.prise()")
        assert pr["i"] == cour and 0.05 < pr["p"] < 0.95, ("l'anneau se remplit", pr)
        await pg.screenshot(path=str(SORTIE / "5-se-remplit.png"))
        await pg.wait_for_timeout(600)
        pr = await pg.evaluate("__essai.prise()")
        assert pr["portee"] == cour and pr["tient"], ("prise", pr)
        e = await envol(pg)
        assert e["etat"] == "porte"
        im = e["image"]
        ht = await tete(pg)
        assert im and proche(im["h"], 192, 1) and proche(im["w"], 192 * 0.45 / 0.8, 1), ("l'image portée, de taille fixe", im)
        assert proche(im["x"] + im["w"] / 2, ht[0], 1) and im["y"] + im["h"] <= ht[1] - 30, ("au-dessus de la tête", im, ht)
        sp0 = await pg.evaluate(f"__essai.spica({cour})")
        lien_cour = await pg.evaluate(f"__essai.videos().find(v => v.i === {cour})?.lien || ''")

        # ── portée : la caméra monte pendant le voyage, redescend à l'arrêt ────
        dpres = (await pg.evaluate("__essai.vue()"))["dist"]
        h0 = await tete(pg)
        haute = dpres
        for k in range(16):
            await pg.mouse.move(h0[0] - 8 * (k + 1), h0[1], steps=1)
            await pg.wait_for_timeout(60)
            haute = max(haute, (await pg.evaluate("__essai.vue()"))["dist"])
        assert haute > dpres * 2, ("la caméra monte pendant le voyage", dpres, haute)
        sp1 = await pg.evaluate(f"__essai.spica({cour})")
        assert sp1["x"] < sp0["x"] and proche(sp1["y"], sp0["y"], 1e-9), ("de côté, à son heure", sp0, sp1)
        rt, ct = await rect(pg, cour)
        ht = await tete(pg)
        assert proche(ct[0], ht[0], rt["w"] * 0.6 + 4), ("elle suit la tête, sans aimant", ct, ht)
        im = (await envol(pg))["image"]
        assert proche(im["x"] + im["w"] / 2, ht[0], 1) and proche(im["h"], 192, 1), ("l'image suit la tête, même taille", im, ht)
        await pg.screenshot(path=str(SORTIE / "6-en-voyage.png"))
        # hors de la zone du milieu, tenue sans bouger : la vue file à gauche, la carte sous la tête
        await pg.mouse.move(45, ht[1], steps=6)
        await pg.wait_for_timeout(300)
        vz0 = await pg.evaluate("__essai.vue()")
        await pg.wait_for_timeout(1000)
        vz1 = await pg.evaluate("__essai.vue()")
        e = await envol(pg)
        assert e["vit"] < -100 and vz1["x"] < vz0["x"], ("hors de la zone : la vue file", e["vit"], vz0["x"], vz1["x"])
        rz, cz = await rect(pg, cour)
        hz = await tete(pg)
        assert proche(cz[0], hz[0], rz["w"] * 0.6 + 6), ("la carte reste sous la tête", cz, hz)
        sp2 = await pg.evaluate(f"__essai.spica({cour})")
        assert sp2["x"] < sp1["x"] and proche(sp2["y"], sp0["y"], 1e-9), ("emportée plus loin, à son heure", sp1, sp2)
        # revenue dans la zone du milieu : la vue s'arrête ; Flora arrêtée, elle redescend
        await pg.mouse.move(W / 2 + 20, ht[1], steps=8)
        await pg.wait_for_timeout(2500)
        assert abs((await envol(pg))["vit"]) < 1, "dans la zone : la vue ne file plus"
        bas = (await pg.evaluate("__essai.vue()"))["dist"]
        assert proche(bas, dpres, dpres * 0.08), ("redescendue à la hauteur du vol", dpres, bas)
        r5, c5 = await rect(pg, cour)
        assert proche(c5[0], W / 2, 6), ("elle se montre au milieu", c5)
        im = (await envol(pg))["image"]
        hb = await tete(pg)
        haut_b, bas_b = min(im["y"], hb[1] - 32), max(im["y"] + im["h"], hb[1] + 32)
        assert (r5["y"] + r5["h"] <= haut_b + 2 and r5["y"] >= -2) or (r5["y"] >= bas_b - 2 and r5["y"] + r5["h"] <= HS + 2), \
            ("la vraie carte, hors de Flora et de l'image portée", r5, im, hb)
        await pg.screenshot(path=str(SORTIE / "7-redescendue.png"))

        # ── lâchée : posée là ; un temps ; puis la hauteur de départ, au-dessus de l'arrivée ──
        await pg.mouse.up()
        await pg.wait_for_timeout(100)
        vueL = await pg.evaluate("__essai.vue()")
        e = await envol(pg)
        assert e["etat"] == "pause" and 1.0 < e["pause"] <= 1.5, e
        await pg.wait_for_timeout(1000)
        vueP = await pg.evaluate("__essai.vue()")
        assert (await envol(pg))["etat"] == "pause", "le temps du lâcher"
        for k in ("x", "y", "dist"):
            assert proche(vueP[k], vueL[k], 1e-9 * max(1, abs(vueL[k]))), ("rien ne bouge pendant le temps du lâcher", k, vueL[k], vueP[k])
        await attendre_etat(pg, "retour")
        await attendre_etat(pg, "repos")
        vue2 = await pg.evaluate("__essai.vue()")
        for k in ("x", "y"):
            assert proche(vue2[k], vueL[k], 1e-6 * max(1, abs(vueL[k]))), ("au-dessus de l'arrivée", k, vueL, vue2)
        for k in ("z", "dist", "incl", "tour"):
            assert proche(vue2[k], vue0[k], 1e-6 * max(1, abs(vue0[k]))), ("à la hauteur de départ", k, vue0, vue2)
        if lien_cour:
            assert lien_cour in await pg.evaluate("__essai.mainsX()"), "gardée dans le téléphone"
        pr = await pg.evaluate("__essai.prise()")
        assert pr["portee"] < 0 and not pr["tient"], pr
        assert (await envol(pg))["image"] is None, "posée : l'image s'en va"
        await pg.screenshot(path=str(SORTIE / "8-retour.png"))

        # ── le manche à balai dans le temps du lâcher, l'autre sens : écartés, plus bas ──
        w = await visible(pg, [cible, cour])
        assert w, "une vidéo à l'écran"
        rw, cw = await rect(pg, w["i"])
        await emporter(pg, cw)
        await attendre_etat(pg, "pres")
        r6, _ = await rect(pg, w["i"])
        assert proche(r6["h"] / HS, f1, 0.02), ("le vol suivant garde la hauteur", r6["h"] / HS, f1)
        await pg.mouse.up()
        await pg.wait_for_timeout(300)
        assert (await envol(pg))["etat"] == "pause"
        a, bq = (150, 380), (260, 380)
        await toucher(cdp, "touchStart", [a, bq])
        for k in range(1, 11):
            await toucher(cdp, "touchMove", [(a[0] - 4 * k, a[1]), (bq[0] + 4 * k, bq[1])])
            await pg.wait_for_timeout(30)
        await pg.wait_for_timeout(1700)
        e = await envol(pg)
        assert e["etat"] == "pause", ("les doigts posés repoussent le retour", e)
        await toucher(cdp, "touchEnd", [])
        await pg.wait_for_timeout(200)
        e = await envol(pg)
        f2 = e["f"]
        assert proche(f2, f1 * (110 + 80) / 110, 0.01), ("écartés : on vole plus bas", f1, f2)
        assert e["etat"] == "pause" and e["i"] == w["i"], ("encore le temps du lâcher", e)
        r7, c7 = await rect(pg, w["i"])
        assert proche(r7["h"] / HS, f2, 0.02) and proche(c7[0], W / 2, 2), ("la carte grandit sur place", r7)
        await pg.screenshot(path=str(SORTIE / "9-plus-bas.png"))
        await attendre_etat(pg, "repos")
        vue3 = await pg.evaluate("__essai.vue()")
        assert proche(vue3["dist"], vue0["dist"], vue0["dist"] * 1e-6), ("revenue", vue3)
        assert w["lien"] not in await pg.evaluate("__essai.mainsX()"), "rien de pris, rien de bougé"
        f1 = f2

        # le vol suivant garde la hauteur choisie
        u = await visible(pg, [cible, cour, w["i"]])
        assert u, "une autre vidéo à l'écran"
        ru, cu = await rect(pg, u["i"])
        await emporter(pg, cu)
        await attendre_etat(pg, "pres")
        r8, c8 = await rect(pg, u["i"])
        assert proche(r8["h"] / HS, f1, 0.02), ("à la hauteur gardée", r8["h"] / HS, f1)
        # reprise dans le temps du lâcher : le vol continue, sans retour
        await pg.mouse.up()
        await pg.wait_for_timeout(400)
        assert (await envol(pg))["etat"] == "pause"
        vueR = await pg.evaluate("__essai.vue()")
        await emporter(pg, (c8[0], c8[1] + r8["h"] * 0.2))
        e = await envol(pg)
        assert e["etat"] == "pres" and e["i"] == u["i"], ("reprise : le vol continue", e)
        assert proche((await pg.evaluate("__essai.vue()"))["dist"], vueR["dist"], vueR["dist"] * 1e-6), "sans retour"
        await pg.mouse.up()
        await attendre_etat(pg, "repos")

        # inclinée, la vue le reste pendant tout le vol (Perig : « On peut garder la vue inclinée ? »)
        await pg.evaluate("__essai.regarder(0.6)")
        await pg.wait_for_timeout(400)
        w4 = await visible(pg, [cible, cour, w["i"], u["i"]])
        assert w4, "une vidéo à l'écran, vue inclinée"
        r4, c4 = await rect(pg, w4["i"])
        await emporter(pg, c4)
        incls = []
        for _ in range(120):
            incls.append((await pg.evaluate("__essai.vue()"))["incl"])
            if (await envol(pg))["etat"] == "pres":
                break
            await pg.wait_for_timeout(40)
        e = await envol(pg)
        assert e["etat"] == "pres" and e["i"] == w4["i"], e
        assert all(proche(a, 0.6, 1e-9) for a in incls), ("l'inclinaison reste pendant la plongée", min(incls), max(incls))
        r9, c9 = await rect(pg, w4["i"])
        h9 = await tete(pg)
        assert proche(c9[0], W / 2, 3), ("au milieu en X", c9)
        assert r9["y"] + r9["h"] < h9[1] - 20 and r9["y"] > -2, ("au-dessus de Flora", r9, h9)
        assert f1 * 0.5 < r9["h"] / HS < f1 * 1.02, ("à peu près la hauteur du vol, un peu plus courte inclinée", r9["h"] / HS, f1)
        await pg.screenshot(path=str(SORTIE / "10-inclinee.png"))
        await pg.mouse.up()
        await attendre_etat(pg, "repos")
        assert proche((await pg.evaluate("__essai.vue()"))["incl"], 0.6, 1e-9), "revenue, toujours inclinée"

        # la loupe n'est plus montrée (choix 11a)
        lp = await pg.evaluate("__essai.loupe()")
        assert not lp["visible"], lp

        assert not erreurs, erreurs
        await b.close()
        print("Le vol de Flora : errer ne plonge pas, arrêtée elle descend sans recul à la hauteur du vol, on lit sans risque, le bord (tenu, on continue) et les voisines visibles mènent plus loin, attardée elle prend, portée Flora porte son image et la vue file hors de la zone du milieu, monte et redescend, lâchée la carte reste, un temps pour régler ou reprendre, puis la hauteur de départ au-dessus de l'arrivée, le manche à balai règle et garde la hauteur, l'inclinaison reste : bon")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
