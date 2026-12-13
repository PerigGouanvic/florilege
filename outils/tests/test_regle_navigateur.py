#!/usr/bin/env python3
"""Essai : la règle du temps (13 déc. ; Perig, choix 3c et 4c).

Ouvre Florilège avec le petit jeu et la fausse Flora (?flora-bulle-essai=1), dans un
Chrome sans écran au format téléphone, puis :
- Flora emportée : le coin en bas à gauche paraît ; la tête y entre, il s'allume, le bord
  gauche devient une règle (des années, des mois) ; la vue ne bouge pas encore ;
- Flora remontée le long de la règle : le mois s'écrit à côté de la tête, la vue y va
  (l'inclinaison reste) ; plus haut, plus ancien ;
- lâchée sur la règle : on reste là (aucun retour), le vol est fini ; le mot reste un moment,
  le toucher : Flora demande « Où veux-tu aller dans le temps ? » ;
- une année touchée : la vue y va, Flora demande le mois ; un mois touché : la vue y va ;
- sur la règle puis ramenée vers le milieu : annulé, la vue revient où elle était ;
- lâchée dans le coin sans avoir glissé : la question de Flora.
Vérifie l'absence d'erreur ; garde des captures dans /tmp/regle/.

Usage : python3 outils/tests/test_regle_navigateur.py [chemin de Chrome]
"""

import asyncio
import re
import sys
from datetime import datetime
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/regle")
W, HS = 412, 860
MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août",
        "septembre", "octobre", "novembre", "décembre"]


async def tete(pg):
    return await pg.eval_on_selector("#flora", "f => { const r = f.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }")


async def temps(pg):
    return await pg.evaluate("__essai.temps()")


async def vue(pg):
    return await pg.evaluate("__essai.vue()")


async def errer(pg, x, y, ms):
    """Tient Flora près de (x, y) sans s'arrêter (elle ne plonge pas)."""
    for k in range(max(1, ms // 150)):
        await pg.mouse.move(x, y + (7 if k % 2 else -7), steps=1)
        await pg.wait_for_timeout(150)
    await pg.mouse.move(x, y, steps=1)


async def au_coin(pg):
    """Emporte Flora jusqu'au coin en bas à gauche, sans la lâcher."""
    c = await tete(pg)
    await pg.mouse.move(*c)
    await pg.mouse.down()
    await pg.mouse.move(c[0] + (40 if c[0] < W / 2 else -40), c[1] - 30, steps=4)
    t = await temps(pg)
    assert t["coin"] and not t["actif"], ("emportée : le coin paraît", t)
    await pg.mouse.move(24, HS - 24, steps=14)
    await pg.wait_for_timeout(120)


def date(ms):
    return datetime.fromtimestamp(ms / 1000)


def mois_de(ms):
    d = date(ms)
    return f"{MOIS[d.month - 1]} {d.year}"


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": W, "height": HS}, device_scale_factor=1,
                                  has_touch=True, timezone_id="America/Toronto")
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit&flora-bulle-essai=1")
        await pg.wait_for_timeout(3000)
        await pg.evaluate("__essai.lenteur(0.5)")
        await pg.evaluate("__essai.regarder(0.6)")   # inclinée : elle doit le rester
        await pg.wait_for_timeout(300)

        # ── le coin, la règle ──────────────────────────────────────────────────
        v0 = await vue(pg)
        t = await temps(pg)
        assert not t["coin"] and not t["regle"], ("au repos, ni coin ni règle", t)
        await au_coin(pg)
        t = await temps(pg)
        assert t["actif"] and t["regle"] and t["allume"] and not t["bouge"], ("dans le coin : la règle", t)
        assert t["mot"].startswith("↑"), t
        assert t["annees"] > 10, ("des graduations", t["annees"])
        v1 = await vue(pg)
        assert abs(v1["y"] - v0["y"]) < 1e-6 and abs(v1["dist"] - v0["dist"]) < 1e-6, ("la vue ne bouge pas encore", v0, v1)
        await pg.screenshot(path=str(SORTIE / "1-coin.png"))
        r = t["r"]

        # ── remontée : le mois s'écrit, la vue y va ────────────────────────────
        py1 = r["haut"] + 0.7 * (r["bas"] - r["haut"])
        await pg.mouse.move(24, py1, steps=12)
        await pg.wait_for_timeout(1500)
        t1 = await temps(pg)
        assert t1["actif"] and t1["bouge"], t1
        assert re.fullmatch(r"(%s) \d{4}" % "|".join(MOIS), t1["mot"]), ("le mois à côté de la tête", t1["mot"])
        assert t1["mot"] == mois_de(t1["t"]), (t1["mot"], date(t1["t"]))
        assert abs(t1["tVue"] - t1["t"]) < 20 * 86400e3, ("la vue est arrivée à ce temps", date(t1["tVue"]), date(t1["t"]))
        v2 = await vue(pg)
        assert abs(v2["incl"] - 0.6) < 1e-6, ("l'inclinaison reste", v2)
        await pg.screenshot(path=str(SORTIE / "2-regle.png"))
        py2 = r["haut"] + 0.25 * (r["bas"] - r["haut"])
        await pg.mouse.move(24, py2, steps=12)
        await pg.wait_for_timeout(1500)
        t2 = await temps(pg)
        assert t2["t"] < t1["t"] - 30 * 86400e3, ("plus haut, plus ancien", date(t1["t"]), date(t2["t"]))
        assert abs(t2["tVue"] - t2["t"]) < 20 * 86400e3, (date(t2["tVue"]), date(t2["t"]))

        # ── lâchée : on reste là ───────────────────────────────────────────────
        await pg.mouse.up()
        await pg.wait_for_timeout(200)
        t3 = await temps(pg)
        e = await pg.evaluate("__essai.envol()")
        assert not t3["actif"] and not t3["regle"] and not t3["coin"], ("lâchée : plus de règle", t3)
        assert t3["motTouchable"] and t3["mot"] == t2["mot"], ("le mot reste, touchable", t3)
        assert e["etat"] == "repos" and not e["depart"], ("le vol est fini", e)
        await pg.wait_for_timeout(1000)
        v3 = await vue(pg)
        # le mot touché : la question
        await pg.click("text=" + t2["mot"])
        await pg.wait_for_timeout(300)
        t4 = await temps(pg)
        assert t4["questions"] == 1 and not t4["mot"], ("le mot touché : la question", t4)
        boutons = await pg.eval_on_selector_all("#bulle button[data-choix^='an:']", "bs => bs.map(b => b.dataset.choix)")
        assert len(boutons) >= 2, ("les années", boutons)
        await pg.wait_for_timeout(1500)
        v4 = await vue(pg)
        assert abs(v4["y"] - v3["y"]) < v3["dist"] * 0.01 and abs(v4["dist"] / v3["dist"] - 1) < 0.01, ("aucun retour", v3, v4)
        assert abs(v4["y"] - v2["y"]) > v2["dist"] * 0.1, "la vue est restée au temps de la règle, pas à celui d'avant"
        await pg.screenshot(path=str(SORTIE / "3-question.png"))

        # ── une année, puis un mois ────────────────────────────────────────────
        an = int(boutons[-1].split(":")[1])   # la plus ancienne
        await pg.click(f"#bulle button[data-choix='an:{an}']")
        await pg.wait_for_timeout(3500)
        tv = await pg.evaluate("__essai.temps().tVue")
        assert abs(date(tv).year - an) <= 1 and datetime(an, 1, 1).timestamp() * 1000 - 60 * 86400e3 < tv < datetime(an + 1, 1, 1).timestamp() * 1000 + 60 * 86400e3, ("l'année", an, date(tv))
        mois = await pg.eval_on_selector_all(f"#bulle button[data-choix^='mois:{an}-']", "bs => bs.map(b => b.dataset.choix)")
        if mois:
            m = int(mois[0].split("-")[1])
            await pg.click(f"#bulle button[data-choix='mois:{an}-{m}']")
            await pg.wait_for_timeout(3500)
            tv = await pg.evaluate("__essai.temps().tVue")
            d0 = datetime(an, m + 1, 1).timestamp() * 1000
            d1 = (datetime(an + 1, 1, 1) if m == 11 else datetime(an, m + 2, 1)).timestamp() * 1000
            assert d0 - 20 * 86400e3 < tv < d1 + 20 * 86400e3, ("le mois", an, m + 1, date(tv))
        print(f"  année {an}, {len(mois)} mois proposés")
        assert abs((await vue(pg))["incl"] - 0.6) < 1e-6, "l'inclinaison reste"
        await pg.screenshot(path=str(SORTIE / "4-mois.png"))

        # ── annulée : la vue revient où elle était ─────────────────────────────
        await pg.wait_for_timeout(300)
        va = await vue(pg)
        await au_coin(pg)
        assert (await temps(pg))["actif"]
        await pg.mouse.move(24, r["haut"] + 0.5 * (r["bas"] - r["haut"]), steps=10)
        await pg.wait_for_timeout(1200)
        vb = await vue(pg)
        assert abs(vb["y"] - va["y"]) > va["dist"] * 0.05 or abs(vb["dist"] / va["dist"] - 1) > 0.05, ("la vue a suivi la règle", va, vb)
        await pg.mouse.move(250, HS / 2, steps=10)
        t5 = await temps(pg)
        assert not t5["actif"] and not t5["regle"], ("ramenée vers le milieu : annulé", t5)
        await errer(pg, 250, HS / 2, 2400)
        vc = await vue(pg)
        for k in ("x", "y", "z", "incl", "tour"):
            assert abs(vc[k] - va[k]) < 1e-3 * max(1, va["dist"]), ("revenue où elle était", k, va, vc)
        assert abs(vc["dist"] / va["dist"] - 1) < 1e-3, ("revenue où elle était", va, vc)
        await pg.mouse.up()
        await pg.wait_for_timeout(2500)

        # ── lâchée dans le coin sans glisser : la question ─────────────────────
        q0 = (await temps(pg))["questions"]
        await au_coin(pg)
        await pg.mouse.up()
        await pg.wait_for_timeout(300)
        t6 = await temps(pg)
        assert t6["questions"] == q0 + 1 and not t6["actif"] and not t6["coin"], ("lâchée dans le coin : la question", t6)
        await pg.screenshot(path=str(SORTIE / "5-coin-question.png"))

        assert not erreurs, erreurs
        await b.close()


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
    print("La règle du temps : le coin, la règle, le mois sous la tête, la vue qui suit (inclinée), lâchée on reste, "
          "le mot touché ou lâchée dans le coin : la question, l'année puis le mois, ramenée au milieu : annulé : bon")
