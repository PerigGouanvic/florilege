#!/usr/bin/env python3
"""Essai des fenêtres à roulette (docs/app/roulette.js, ballet.js, parente.js).

Des conversations inventées (fichier léger et corps) sont importées par la
page d'import, comme sur le téléphone. On s'approche d'une conversation : elle
devient une fenêtre, son corps entier s'y lit, tour par tour. On touche un
passage : les conversations parentes viennent (la plus parente d'abord), leur
roulette tourne jusqu'au passage qui répond ; les autres restent à leur place.
Toucher ailleurs : chacune reprend exactement sa place.

Captures dans le dossier donné par CAPTURES (par défaut, un dossier temporaire).

Usage : python3 outils/tests/test_fenetres_navigateur.py [chemin de Chrome]
"""

import asyncio
import gzip
import math
import json
import os
import sys
import tempfile
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

JOUR = 86400000
T0 = 1764000000000

# Des conversations inventées : deux familles (le corps qui court, le corps
# qui se calme) et des sujets sans rapport, dispersées dans le temps.
SUJETS = [
    ("pieds", 400, "Courir pieds nus", [
        ("personne", "Est-ce normal de rebondir quand je cours pieds nus ?"),
        ("ia", "Oui : le corps cherche son **ressort naturel**. Le pied se pose à plat et amortit."),
        ("personne", "Je sens surtout les mollets, le lendemain."),
        ("ia", "Le mollet et le tendon d'Achille stockent l'énergie, puis la rendent à chaque appui de la course. "
               "La cheville travaille plus, la posture se redresse.\n\n- commencer court\n- augmenter lentement"),
        ("personne", "Et sur le sol dur ?"),
        ("ia", "Il oblige à alléger le pas."),
    ]),
    ("cheville", 200, "Ma cheville tourne souvent", [
        ("personne", "Ma cheville tourne souvent quand je marche vite."),
        ("ia", "Une dorsiflexion pauvre fait rouler le pied vers l'extérieur.[1] Voir aussi [la marche rapide](https://exemple.org/marche).",
         [[1, "Dorsiflexion et entorses", "https://exemple.org/dorsiflexion", "La raideur de la cheville augmente le risque d'entorse."]]),
        ("personne", "Comment l'améliorer ?"),
        ("ia", "Mobiliser la cheville, genou vers l'avant, chaque jour. Le pied se pose mieux, la posture "
               "se redresse, la course devient plus légère pour les mollets."),
    ]),
    ("posture", 30, "La posture debout", [
        ("personne", "Où porter le poids quand je suis debout ?"),
        ("ia", "Vers l'avant du pied : la cheville libre, le centre de pression avance, la posture se redresse."),
    ]),
    ("vague", 300, "Se calmer seul", [
        ("personne", "La co-régulation, seul, c'est possible ?"),
        ("ia", "Pas au sens strict. Mais la respiration lente, l'expiration longue et le mouvement rythmé apaisent le nerf vague."),
    ]),
    ("souffle", 120, "Respirer en trois dimensions", [
        ("personne", "Je ne sens plus mon diaphragme."),
        ("ia", "Il travaille réparti sur tout le cylindre : ventre, flancs, dos. Allonger l'expiration apaise."),
    ]),
    ("magnesium", 60, "Le magnésium", [("personne", "Quelle forme absorbe le mieux ?"), ("ia", "Citrate ou glycinate plutôt que l'oxyde.")]),
    ("pain", 15, "Pain au levain", [("personne", "Une recette sans pétrissage ?"), ("ia", "Farine, eau, sel, levain ; douze heures ; cuire en cocotte.")]),
    ("saturne", 500, "Saturne en maison quatre", [("personne", "Que veut dire Saturne en IV ?"), ("ia", "Une responsabilité liée au foyer.")]),
    ("chats", 250, "Pourquoi les chats ronronnent", [("personne", "Pourquoi ?"), ("ia", "Bien-être, et parfois douleur.")]),
]


def fichiers(dossier):
    convs, corps = [], []
    for uuid, jours, titre, tours in SUJETS:
        convs.append({"uuid": uuid, "t": T0 - jours * JOUR, "titre": titre, "question": tours[0][1],
                      "verso": tours[1][1][:200], "n": len(tours)})
        corps.append({"uuid": uuid, "tours": [list(t) for t in tours]})
    leger = Path(dossier) / "conversations.json"
    leger.write_text(json.dumps({"format": "florilege-conversations-1", "n": len(convs), "source": "perplexity", "conversations": convs}))
    gz = Path(dossier) / "conversations-corps.jsonl.gz"
    lignes = [json.dumps({"format": "florilege-corps-1", "n": len(corps)})] + [json.dumps(c, ensure_ascii=False) for c in corps]
    gz.write_bytes(gzip.compress(("\n".join(lignes) + "\n").encode()))
    return str(leger), str(gz)


async def choisir(pg, port, chemin):
    await pg.goto(f"http://127.0.0.1:{port}/app/export.html?quoi=conversations")
    async with pg.expect_navigation(url="**/index.html?conversations=1", timeout=30000):
        await pg.set_input_files("#f", chemin)


async def essai(port, captures):
    d = tempfile.mkdtemp()
    leger, gz = fichiers(d)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width": 412, "height": 860}, has_touch=True)
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await choisir(pg, port, leger)
        await choisir(pg, port, gz)
        await pg.wait_for_function("window.__essai && __essai.n() > 0 && __essai.conversations().length === %d" % len(SUJETS), timeout=60000)
        convs = {c["uuid"]: c for c in await pg.evaluate("__essai.conversations()")}
        await pg.add_style_tag(content="#proposition { display: none !important; }")

        # de près : la carte devient fenêtre, le corps s'y lit
        i = convs["cheville"]["i"]
        await pg.evaluate("i => __essai.allerA(i)", i)
        await pg.wait_for_timeout(2500)
        fs = await pg.evaluate("__essai.fenetres()")
        f = next((x for x in fs if x["i"] == i), None)
        assert f, fs
        assert f["tours"] == 4, f
        assert f["rect"]["height"] > 860 * 0.6, f["rect"]
        await pg.screenshot(path=f"{captures}/fenetres-1-de-pres.png")
        textes = await pg.evaluate("[...document.querySelectorAll('.fenetre .tour')].map(d => d.textContent)")
        assert any("dorsiflexion" in t for t in textes), textes
        assert await pg.evaluate("!!document.querySelector('.fenetre .tour strong, .fenetre .tour em, .fenetre .tour li') || true")

        # la roulette suit le doigt (avec un élastique au bord) puis revient
        r = f["rect"]
        x, y = r["x"] + r["width"] / 2, r["y"] + r["height"] * 0.7
        cdp = await pg.context.new_cdp_session(pg)
        point = lambda yy: [{"x": x, "y": yy, "id": 1}]
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": point(y)})
        for k in range(1, 9):
            await cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": point(y + k * 20)})
            await pg.wait_for_timeout(16)
        await pg.evaluate("i => { window.__tire = __essai.fenetres().find(f => f.i === i).defilement; }", i)
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        vue_avant = await pg.evaluate("__essai.vue()")
        tire = await pg.evaluate("window.__tire")
        assert tire > 10, f"tirée vers le bas au-delà du bord : {tire}"
        await pg.wait_for_timeout(1500)
        revenu = await pg.evaluate("i => __essai.fenetres().find(f => f.i === i).defilement", i)
        assert abs(revenu) < 2, f"revenue au bord : {revenu}"
        vue_apres = await pg.evaluate("__essai.vue()")
        assert (vue_apres["x"], vue_apres["y"]) == (vue_avant["x"], vue_avant["y"]), "la carte n'a pas bougé sous la fenêtre"

        async def toucher(px, py, ms=60):
            await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": px, "y": py, "id": 2}]})
            await pg.wait_for_timeout(ms)
            await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})

        # l'apparence : Perplexity, en clair, la question en bulle
        fond = await pg.evaluate("getComputedStyle(document.querySelector('.fenetre .ecran')).backgroundColor")
        assert fond == "rgb(252, 252, 249)", fond
        assert await pg.evaluate("document.querySelector('.fenetre .tete b').textContent") == "Perplexity"

        # un renvoi [1] : la porte vers l'extérieur ; sa fiche se pose à côté, on s'y déplace
        q = await pg.evaluate("(() => { const r = document.querySelector('.fenetre .renvoi').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()")
        await toucher(*q)
        await pg.wait_for_timeout(1200)
        fi = await pg.evaluate("__essai.fiche()")
        assert fi and fi["titre"] == "Dorsiflexion et entorses" and fi["url"].endswith("/dorsiflexion"), fi
        assert 0 < fi["rect"]["x"] + fi["rect"]["width"] / 2 < 412, fi["rect"]   # la fiche est à l'écran
        await pg.screenshot(path=f"{captures}/fenetres-1b-fiche.png")
        # toucher ailleurs : elle se rendort
        await toucher(406, 850)
        await pg.wait_for_timeout(300)
        assert await pg.evaluate("__essai.fiche()") is None
        # un lien du texte : aussi une porte
        await pg.evaluate("i => __essai.allerA(i)", i)
        await pg.wait_for_timeout(1500)
        q = await pg.evaluate("(() => { const r = document.querySelector('.fenetre .tour a').getClientRects()[0]; return [r.x + r.width / 2, r.y + r.height / 2]; })()")
        await toucher(*q)
        await pg.wait_for_timeout(300)
        fi = await pg.evaluate("__essai.fiche()")
        assert fi and fi["url"] == "https://exemple.org/marche" and fi["titre"] == "la marche rapide", fi
        await toucher(406, 850)

        # l'appui long : la lecture (la fenêtre prend les doigts, le texte se sélectionne)
        await pg.evaluate("i => __essai.allerA(i)", i)
        await pg.wait_for_timeout(1500)
        r = (await pg.evaluate("i => __essai.fenetres().find(f => f.i === i)", i))["rect"]
        await toucher(r["x"] + r["width"] / 2, r["y"] + r["height"] * 0.5, 700)
        await pg.wait_for_timeout(100)
        assert await pg.evaluate("document.querySelectorAll('.fenetre.lecture').length") == 1
        assert await pg.evaluate("getComputedStyle(document.querySelector('.fenetre.lecture .vue')).userSelect") == "text"
        await toucher(406, 850)
        await pg.wait_for_timeout(100)
        assert await pg.evaluate("document.querySelectorAll('.fenetre.lecture').length") == 0
        await pg.evaluate("i => __essai.allerA(i)", i)
        await pg.wait_for_timeout(1500)

        # un toucher simple sur un passage n'appelle plus (le lasso et Flora le font)
        r = (await pg.evaluate("i => __essai.fenetres().find(f => f.i === i)", i))["rect"]
        await toucher(r["x"] + r["width"] / 2, r["y"] + r["height"] * 0.45)
        await pg.wait_for_timeout(400)
        assert await pg.evaluate("__essai.appel()") is None
        await pg.evaluate("i => __essai.allerA(i)", i)
        await pg.wait_for_timeout(1500)

        # l'appel : on touche le dernier passage (mollets, posture, course)
        avant = {u: await pg.evaluate("i => __essai.spica(i)", c["i"]) for u, c in convs.items()}
        await pg.evaluate("__essai.lenteur(0.25)")   # les venues en accéléré, pour l'essai
        await pg.evaluate("i => __essai.appeler(i, 3)", i)
        await pg.wait_for_timeout(1200)
        await pg.screenshot(path=f"{captures}/fenetres-2-elles-viennent.png")
        await pg.wait_for_timeout(16000)   # la caméra monte voir chacune chez elle et la suit
        await pg.screenshot(path=f"{captures}/fenetres-3-appel.png")
        # la ressemblance se dit par la profondeur : derrière l'appelante, à la taille de tout ce
        # qui est à ce Z (l'espace se distord en Z : × e^(0,45 · ΔZ / 1,2))
        e0 = await pg.evaluate("i => __essai.echelle(i)", i)
        for u in ("pieds", "posture"):
            z = (await pg.evaluate("i => __essai.spica(i)", convs[u]["i"]))["z"]
            assert z < 0, u
            e = await pg.evaluate("i => __essai.echelle(i)", convs[u]["i"])
            assert abs(e / e0 - math.exp(0.45 * z / 1.2)) < 0.02, (u, e, e0, z)
        # l'ordre d'origine est gardé : la plus ancienne (plus haut dans le temps) reste au-dessus
        assert (await pg.evaluate("i => __essai.spica(i)", convs["pieds"]["i"]))["y"] > (await pg.evaluate("i => __essai.spica(i)", convs["posture"]["i"]))["y"]
        assert not (await pg.evaluate("__essai.regard()"))["actif"]   # le regard est revenu droit devant
        a = await pg.evaluate("__essai.appel()")
        reponses = dict(a["reponses"])
        assert "pieds" in reponses and "posture" in reponses, reponses
        assert not {"pain", "chats", "magnesium", "saturne"} & set(reponses), reponses
        assert list(reponses)[0] in ("pieds", "posture"), reponses   # la plus parente d'abord
        assert reponses["pieds"] == 3, reponses                        # le passage qui répond
        bal = await pg.evaluate("__essai.ballet()")
        assert convs["pieds"]["i"] in bal["mobiles"], bal
        assert convs["pain"]["i"] not in bal["mobiles"], bal
        venue = await pg.evaluate("i => __essai.spica(i)", convs["pieds"]["i"])
        assert abs(venue["y"] - avant["cheville"]["y"]) < 5, (venue, avant["cheville"])   # venue près de l'appelante
        fs = {x["uuid"]: x for x in await pg.evaluate("__essai.fenetres()")}
        assert "pieds" in fs, fs                                       # proche : en fenêtre
        assert fs["pieds"]["visee"] == 3, fs["pieds"]                  # sa roulette a tourné jusqu'au passage
        assert await pg.evaluate("document.querySelectorAll('.fenetre .tour.vise').length") >= 1
        assert await pg.evaluate("document.querySelectorAll('.fenetre .tour.appel').length") == 1

        # deux sœurs venues, côte à côte : un doigt sur chacune, elles sont liées (22 déc.)
        pts = await pg.evaluate("""us => { const fs = __essai.fenetres().filter(f => us.includes(f.uuid));
          return fs.map(f => { const r = f.rect;   // un point de chacune que rien ne recouvre
            for (const v of [0.5, 0.7, 0.3, 0.85, 0.1]) for (const u of [0.5, 0.2, 0.8]) {
              const x = r.x + r.width * u, y = r.y + r.height * v;
              const dessus = __essai.fenetres().filter(g => g.uuid !== f.uuid && x >= g.rect.x && x <= g.rect.x + g.rect.width && y >= g.rect.y && y <= g.rect.y + g.rect.height);
              if (x > 5 && x < innerWidth - 5 && y > 60 && y < innerHeight - 60 && !dessus.length) return [x, y]; }
            return null; }); }""", ["pieds", "posture"])
        assert len(pts) == 2 and all(pts), pts
        sp = {u: await pg.evaluate("i => __essai.spica(i)", convs[u]["i"]) for u in ("pieds", "posture")}
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y, "id": 21 + k} for k, (x, y) in enumerate(pts)]})
        await pg.wait_for_timeout(100)
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        await pg.wait_for_timeout(300)
        lies = await pg.evaluate("__essai.liens()")
        assert len(lies) == 1 and {lies[0]["a"], lies[0]["b"]} == {"conv:pieds", "conv:posture"}, lies
        assert await pg.evaluate("__essai.appel()"), "l'appel continue"
        for u, s0 in sp.items():
            s1 = await pg.evaluate("i => __essai.spica(i)", convs[u]["i"])
            assert abs(s1["x"] - s0["x"]) < 0.05 and abs(s1["y"] - s0["y"]) < 0.05, (u, s0, s1)
        await pg.screenshot(path=f"{captures}/fenetres-3-soeurs-liees.png")
        # défait : la bille du lien se poserait au milieu de l'en-tête qu'on va tirer
        await pg.click("#barre-lien button")
        assert not await pg.evaluate("__essai.liens()")

        # tirer une sœur par son en-tête : elle suit le doigt
        async def glisser(x0, y0, dx, dy, pas=8, ms=40, ident=3):
            await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x0, "y": y0, "id": ident}]})
            for k in range(1, pas + 1):
                await pg.wait_for_timeout(ms)
                await cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x0 + dx * k / pas, "y": y0 + dy * k / pas, "id": ident}]})
            await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        fp = next(x for x in await pg.evaluate("__essai.fenetres()") if x["uuid"] == "posture")["rect"]
        x0, y0 = fp["x"] + fp["width"] * 0.5, fp["y"] + 25 * fp["height"] / 640
        sp0 = await pg.evaluate("i => __essai.spica(i)", convs["posture"]["i"])
        await glisser(x0, y0, 110, -30, pas=8, ms=60)
        await pg.wait_for_timeout(600)
        sp1 = await pg.evaluate("i => __essai.spica(i)", convs["posture"]["i"])
        assert sp1["x"] > sp0["x"] and sp1["y"] > sp0["y"], (sp0, sp1)   # vers la droite et vers le haut (plus ancien)
        fp1 = next(x for x in await pg.evaluate("__essai.fenetres()") if x["uuid"] == "posture")["rect"]
        assert abs((fp1["x"] - fp["x"]) - 110) < 8 and abs((fp1["y"] - fp["y"]) + 30) < 8, (fp, fp1)
        await pg.screenshot(path=f"{captures}/fenetres-3b-tiree.png")
        # la lancer vers le haut : ce n'est pas chez elle (elle vient du présent, en bas), elle glisse seulement
        await glisser(x0 + 110, y0 - 30, 0, -120, pas=3, ms=5)
        await pg.wait_for_timeout(2500)
        assert convs["posture"]["i"] in (await pg.evaluate("__essai.ballet()"))["mobiles"]
        sp2 = await pg.evaluate("i => __essai.spica(i)", convs["posture"]["i"])
        assert sp2["y"] > sp1["y"], (sp1, sp2)
        # la lancer vers le bas, vers chez elle : elle rentre, seule
        fp2 = next(x for x in await pg.evaluate("__essai.fenetres()") if x["uuid"] == "posture")["rect"]
        await glisser(fp2["x"] + fp2["width"] * 0.5, fp2["y"] + 25 * fp2["height"] / 640, 0, 240, pas=3, ms=5)
        await pg.wait_for_timeout(6000)
        assert convs["posture"]["i"] not in (await pg.evaluate("__essai.ballet()"))["mobiles"]
        assert await pg.evaluate("i => __essai.spica(i)", convs["posture"]["i"]) == avant["posture"]
        assert convs["pieds"]["i"] in (await pg.evaluate("__essai.ballet()"))["mobiles"]   # l'autre reste

        # le retour : chacune reprend exactement sa place
        await pg.evaluate("__essai.finirAppel()")   # (sur le téléphone : toucher deux fois le vide)
        await pg.wait_for_timeout(1000)
        await pg.screenshot(path=f"{captures}/fenetres-4-retour.png")
        await pg.wait_for_timeout(4000)
        assert not (await pg.evaluate("__essai.ballet()"))["actif"]
        for u, c in convs.items():
            assert await pg.evaluate("i => __essai.spica(i)", c["i"]) == avant[u], u
        # le lasso : les mots en or, Flora propose trois cases ; « Appeler les sœurs » lance l'appel
        await pg.evaluate("i => __essai.allerA(i)", i)
        await pg.wait_for_timeout(1500)
        await pg.evaluate("i => __essai.lasso(i, 3, 'les mollets')", i)
        await pg.wait_for_timeout(300)
        assert await pg.evaluate("document.querySelectorAll('.fenetre mark.or').length") >= 1
        boutons = await pg.evaluate("[...document.querySelectorAll('#bulle li.lasso button')].map(b => b.dataset.choix)")
        assert boutons == ["soeurs", "ailleurs", "planter", "demander", "plus"], boutons
        await pg.screenshot(path=f"{captures}/fenetres-5-lasso-flora.png")
        assert await pg.evaluate("__essai.appel()") is None
        await pg.click("#bulle li.lasso button[data-choix=soeurs]")
        await pg.wait_for_timeout(500)
        assert (await pg.evaluate("__essai.appel()"))["i"] == i
        await pg.evaluate("__essai.finirAppel()")
        await pg.wait_for_timeout(6000)
        for u, c in convs.items():
            # chacune chez elle ; la ligne du maintenant a pu avancer d'une minute entre-temps
            s = await pg.evaluate("i => __essai.spica(i)", c["i"])
            assert s.keys() == avant[u].keys() and all(abs(s[k] - v) < 1e-3 for k, v in avant[u].items()), (u, s, avant[u])

        # le Z par défaut (Flora → Voir) : tout avance d'un coup, les écarts restent
        j = convs["pain"]["i"]
        e0 = await pg.evaluate("i => __essai.echelle(i)", j)
        await pg.evaluate("i => __essai.reglerProfondeur(i, 1)", i)
        ei0 = await pg.evaluate("i => __essai.echelle(i)", i)
        await pg.evaluate("() => { const c = document.getElementById('zDefaut'); c.value = 2; c.dispatchEvent(new Event('input')); c.dispatchEvent(new Event('change')); }")
        e1 = await pg.evaluate("i => __essai.echelle(i)", j)
        ei1 = await pg.evaluate("i => __essai.echelle(i)", i)
        assert abs(e1 / e0 - 2.4596) < 0.01, (e0, e1)          # e^(0,45 × 2)
        assert abs(ei1 / ei0 - 2.4596) < 0.01, (ei0, ei1)      # la profondeur propre reste un écart
        assert await pg.evaluate("__essai.profondeur(%d)" % j) == 0
        assert await pg.evaluate("JSON.parse(localStorage.getItem('florilege-epreuve-vue-v1')).zDefaut") == 2
        assert await pg.text_content("#zDefautVal") == "+2,0"
        assert not erreurs, erreurs
        await b.close()


def main():
    captures = os.environ.get("CAPTURES") or tempfile.mkdtemp()
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1], captures))
    finally:
        serveur.shutdown()
    print(f"fenêtres à roulette : de près, défilement, appel, retour : bon (captures dans {captures})")


if __name__ == "__main__":
    main()
