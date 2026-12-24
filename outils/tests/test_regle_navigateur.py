#!/usr/bin/env python3
"""Essai : les dates de l'échelle (13 déc. ; Perig, après le premier essai de la règle : choix 2a, 3b).

Ouvre Florilège avec le petit jeu et la fausse Flora (?flora-bulle-essai=1), dans un
Chrome sans écran au format téléphone, vue inclinée, puis :
- Flora emportée : le coin en bas à gauche paraît ; la tête y entre, il s'allume, les dates de
  l'échelle déjà là passent en or (pas de règle à part) ; la vue ne bouge pas ;
- Flora remontée le long du bord : passer sur des dates, ou s'y promener, ne fait rien ;
  immobile un instant sur une date, la vue y va (un bond) : sur la première carte de la période,
  à la hauteur du vol, au milieu en X, inclinaison gardée ; puis, immobile, rien ;
- tenue en haut : des dates de plus en plus anciennes ; dans le coin (une fois sortie) : plus
  récentes ;
- deux doigts : la hauteur du vol change, la carte reste à sa place à l'écran ;
- lâchée : le temps du lâcher, puis la hauteur de départ au-dessus de l'arrivée ;
- ramenée vers le milieu : les dates s'éteignent ;
- lâchée dans le coin sans en être sortie : Flora demande l'année, puis le mois ; la vue y va.
Vérifie l'absence d'erreur ; garde des captures dans /tmp/regle/.

Usage : python3 outils/tests/test_regle_navigateur.py [chemin de Chrome]
"""

import asyncio
import sys
from datetime import datetime
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/regle")
W, HS = 412, 860
X = 37   # la tête tenue au bord gauche


async def tete(pg):
    return await pg.eval_on_selector("#flora", "f => { const r = f.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }")


async def temps(pg):
    return await pg.evaluate("__essai.temps()")


async def vue(pg):
    return await pg.evaluate("__essai.vue()")


async def envol(pg):
    return await pg.evaluate("__essai.envol()")


async def errer(pg, x, y, ms):
    """Tient Flora près de (x, y) sans s'arrêter : de petits allers-retours de 14 pixels."""
    for k in range(max(1, ms // 150)):
        await pg.mouse.move(x, y + (7 if k % 2 else -7), steps=1)
        await pg.wait_for_timeout(150)
    await pg.mouse.move(x, y, steps=1)


async def toucher(cdp, type_, pts):
    await cdp.send("Input.dispatchTouchEvent", {"type": type_, "touchPoints": [
        {"x": x, "y": y, "id": k + 10, "radiusX": 4, "radiusY": 4, "force": 1} for k, (x, y) in enumerate(pts)]})


async def au_coin(pg):
    """Emporte Flora jusqu'au coin en bas à gauche, sans la lâcher."""
    c = await tete(pg)
    await pg.mouse.move(*c)
    await pg.mouse.down()
    await pg.mouse.move(c[0] + (40 if c[0] < W / 2 else -40), c[1] - 30, steps=4)
    t = await temps(pg)
    assert t["coin"] and not t["actif"], ("emportée : le coin paraît", t)
    await pg.mouse.move(24, HS - 24, steps=14)
    await pg.wait_for_timeout(150)


async def attendre(pg, f, ms=6000, quoi=""):
    for _ in range(ms // 50):
        v = await f()
        if v:
            return v
        await pg.wait_for_timeout(50)
    raise AssertionError(f"jamais : {quoi}")


def date(ms):
    return datetime.fromtimestamp(ms / 1000)


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": W, "height": HS}, device_scale_factor=1,
                                  has_touch=True, timezone_id="America/Toronto")
        # l'horloge de la page est ramenée au 13 déc. 2026 : le petit jeu s'arrête au 29 nov., et l'échelle
        # n'écrit pas les périodes vides ; à la vraie date, les dates à l'écran se raréfiaient avec le temps
        await ctx.add_init_script("""(() => {
            const Vraie = Date, ecart = Vraie.UTC(2026, 11, 13, 17) - Vraie.now();
            window.Date = class extends Vraie {
                constructor(...a) { a.length ? super(...a) : super(Vraie.now() + ecart); }
                static now() { return Vraie.now() + ecart; }
            };
        })()""")
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit&flora-bulle-essai=1")
        await pg.wait_for_timeout(3000)
        cdp = await ctx.new_cdp_session(pg)
        await pg.evaluate("__essai.lenteur(0.5)")
        await pg.evaluate("__essai.regarder(0.6)")   # inclinée : elle doit le rester
        await pg.wait_for_timeout(400)

        # ── le coin : les dates de l'échelle s'allument ───────────────────────
        v0 = await vue(pg)
        t = await temps(pg)
        assert not t["coin"] and not t["actif"], t
        await au_coin(pg)
        await pg.wait_for_timeout(200)
        t = await temps(pg)
        assert t["actif"] and t["allume"] and not t["sorti"], ("dans le coin : les dates", t)
        assert t["enOr"] >= 3 and len(t["dates"]) >= 3, ("les dates de l'échelle, en or", t)
        assert not await pg.evaluate("document.querySelector('.regle, canvas.regle')"), "pas de règle à part"
        v1 = await vue(pg)
        assert all(abs(v1[k] - v0[k]) < 1e-6 for k in ("x", "y", "dist", "incl")), ("la vue ne bouge pas", v0, v1)
        print(f"  pas de l'échelle : {t['pas']}, {len(t['dates'])} dates à l'écran")
        await pg.screenshot(path=str(SORTIE / "1-coin.png"))

        # ── une date : passer dessus ne fait rien ; immobile, un bond ──────────
        cand = [d for d in t["dates"] if 220 < d["y"] < HS - 220]
        assert cand, t["dates"]
        cible = cand[len(cand) // 2]
        await pg.mouse.move(X, cible["y"] - 8, steps=16)   # en passant sur d'autres dates
        await errer(pg, X, cible["y"] - 8, 1200)
        t = await temps(pg)
        assert t["bonds"] == 0, ("se promener ne fait rien", t)
        assert t["choisie"] == cible["t"] and t["pleine"], ("la date sous la tête, en plein", t, cible)
        await pg.screenshot(path=str(SORTIE / "2-choisie.png"))
        e = await attendre(pg, lambda: pg.evaluate("__essai.envol().etat === 'pres' && __essai.envol()"), quoi="le bond")
        t = await temps(pg)
        assert t["bonds"] == 1 and t["date"] == cible["t"], ("immobile : un bond", t)
        assert e["depart"] and abs(e["depart"]["dist"] - v0["dist"]) < 1e-6 * v0["dist"], "la vue de départ retenue"
        v2 = await vue(pg)
        assert abs(v2["incl"] - 0.6) < 1e-6, ("inclinaison gardée", v2)
        ca = t["carte"]
        assert ca and ca["t"] >= t["date"], ("la première carte de la période", t)
        r = ca["rect"]
        assert abs(r["x"] + r["w"] / 2 - W / 2) < 3 and 0.4 * ca["f"] * HS < r["h"] < 1.02 * ca["f"] * HS and r["y"] > -2, ("à la hauteur du vol, au milieu en X", ca)
        print(f"  bond vers {date(t['date'])}, hauteur {v0['dist']:.1f} → {v2['dist']:.1f}")
        await pg.screenshot(path=str(SORTIE / "3-bond.png"))
        await pg.wait_for_timeout(1500)
        t = await temps(pg)
        assert t["bonds"] == 1, ("immobile : on lit", t)

        # ── tenue en haut : plus ancien, une date après l'autre ────────────────
        dates = [t["date"]]
        await pg.mouse.move(X, 26, steps=10)
        for _ in range(60):
            await pg.wait_for_timeout(50)
            d = (await temps(pg))["date"]
            if d != dates[-1]:
                dates.append(d)
        assert len(dates) >= 3 and all(b < a for a, b in zip(dates, dates[1:])), ("en haut : de plus en plus ancien", [str(date(x)) for x in dates])
        # ── dans le coin, une fois sortie : plus récent ─────────────────────────
        await pg.mouse.move(24, HS - 24, steps=14)
        bas = [dates[-1]]
        for _ in range(60):
            await pg.wait_for_timeout(50)
            d = (await temps(pg))["date"]
            if d != bas[-1]:
                bas.append(d)
        assert len(bas) >= 3 and all(b > a for a, b in zip(bas, bas[1:])), ("en bas : plus récent", [str(date(x)) for x in bas])
        q0 = (await temps(pg))["questions"]
        await attendre(pg, lambda: pg.evaluate("__essai.envol().etat === 'pres'"), quoi="arrivée")

        # ── deux doigts : la hauteur du vol ; la date reste à sa place ──────────
        await pg.mouse.move(X, HS / 2, steps=8)
        await attendre(pg, lambda: pg.evaluate("__essai.envol().etat === 'pres' && !__essai.envol().vol"), quoi="arrivée")
        await pg.wait_for_timeout(200)
        avant = await temps(pg)
        f0 = avant["carte"]["f"]
        a, bq = (120, 330), (370, 330)
        await toucher(cdp, "touchStart", [a, bq])
        for k in range(1, 9):
            await toucher(cdp, "touchMove", [(a[0] + 8 * k, a[1]), (bq[0] - 8 * k, bq[1])])
            await pg.mouse.move(X, HS / 2 + (7 if k % 2 else -7), steps=1)
            await pg.wait_for_timeout(40)
        await toucher(cdp, "touchEnd", [])
        apres = await temps(pg)
        ra, rb = avant["carte"]["rect"], apres["carte"]["rect"]
        assert apres["carte"]["f"] < f0 * 0.9 and rb["h"] < ra["h"] * 0.9, ("rapprochés : plus haut", avant["carte"], apres["carte"])
        assert abs((rb["y"] + rb["h"] / 2) - (ra["y"] + ra["h"] / 2)) < 4, ("la carte reste à sa place", ra, rb)
        assert apres["bonds"] == avant["bonds"], "pincer ne fait pas de bond"

        # ── lâchée : le temps du lâcher, puis la hauteur de départ au-dessus de l'arrivée ──
        va = await vue(pg)
        await pg.mouse.up()
        await pg.wait_for_timeout(150)
        e = await envol(pg)
        t = await temps(pg)
        assert e["etat"] == "pause" and not t["actif"] and not t["coin"] and t["questions"] == q0, ("lâchée : le vol", e, t)
        await attendre(pg, lambda: pg.evaluate("['loin', 'repos'].includes(__essai.envol().etat) && !__essai.envol().vol"), 8000, "le retour")
        vr = await vue(pg)
        assert abs(vr["dist"] / v0["dist"] - 1) < 1e-3 and abs(vr["incl"] - 0.6) < 1e-6, ("la hauteur de départ", v0, vr)
        assert abs(vr["y"] - va["y"]) < 1e-3 * va["dist"] and abs(vr["x"] - va["x"]) < 1e-3, ("au-dessus de l'arrivée", va, vr)
        assert (await temps(pg))["enOr"] == 0, "les dates éteintes"
        await pg.wait_for_timeout(500)

        # ── ramenée vers le milieu : les dates s'éteignent ─────────────────────
        await au_coin(pg)
        await pg.mouse.move(X, HS - 200, steps=6)
        assert (await temps(pg))["actif"]
        await pg.mouse.move(260, HS / 2, steps=10)
        await pg.wait_for_timeout(200)
        t = await temps(pg)
        assert not t["actif"] and t["enOr"] == 0, ("vers le milieu : les cartes", t)
        await errer(pg, 260, HS / 2, 300)
        await pg.mouse.up()
        await pg.wait_for_timeout(2500)

        # ── lâchée dans le coin sans en sortir : la question ───────────────────
        q0 = (await temps(pg))["questions"]
        await au_coin(pg)
        await pg.mouse.up()
        await pg.wait_for_timeout(300)
        t = await temps(pg)
        assert t["questions"] == q0 + 1 and not t["actif"] and not t["coin"], ("lâchée dans le coin : la question", t)
        boutons = await pg.eval_on_selector_all("#bulle button[data-choix^='an:']", "bs => bs.map(b => b.dataset.choix)")
        assert len(boutons) >= 2, boutons
        await pg.screenshot(path=str(SORTIE / "4-question.png"))
        an = int(boutons[-1].split(":")[1])   # la plus ancienne
        await pg.click(f"#bulle button[data-choix='an:{an}']")
        await pg.wait_for_timeout(3000)
        t = await temps(pg)
        assert await pg.evaluate(f"new Date({t['date']}).getFullYear()") == an and abs((await vue(pg))["incl"] - 0.6) < 1e-6, ("l'année", an, t)
        mois = await pg.eval_on_selector_all(f"#bulle button[data-choix^='mois:{an}-']", "bs => bs.map(b => b.dataset.choix)")
        if mois:
            m = int(mois[-1].split("-")[1])
            await pg.click(f"#bulle button[data-choix='mois:{an}-{m}']")
            await pg.wait_for_timeout(3000)
            t = await temps(pg)
            attendu = await pg.evaluate(f"new Date({an}, {m}, 1).getTime()")   # (à l'heure de la page)
            assert t["date"] == attendu, ("le mois", an, m + 1, date(t["date"]))
            fin = await pg.evaluate(f"new Date({an}, {m + 1}, 1).getTime()")
            assert t["carte"] and attendu <= t["carte"]["t"] < fin, ("sur une carte de ce mois", t["carte"])
        print(f"  question : {an}, {len(mois)} mois proposés")
        e = await envol(pg)
        assert e["etat"] == "repos" and not e["depart"], ("Flora pas tenue : pas de retour", e)
        await pg.screenshot(path=str(SORTIE / "5-mois.png"))

        assert not erreurs, erreurs
        await b.close()


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
    print("Les dates de l'échelle : le coin allume l'échelle déjà là, passer ne fait rien, immobile un bond à la hauteur du vol "
          "(inclinaison gardée), tenue en haut plus ancien, dans le coin plus récent, deux doigts la hauteur, lâchée le retour "
          "du vol, vers le milieu les cartes, lâchée dans le coin la question (l'année, le mois) : bon")
