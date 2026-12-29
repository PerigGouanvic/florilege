#!/usr/bin/env python3
"""Ranger avec Flora (17 déc.), dans la page, sans réseau.

Des notes inventées en trois sujets (le potager, la physique, le soccer), deux égarées,
et une intruse dans la physique : « Acheter des crampons ». On dit à Flora « range mes
notes du mois » ; elle propose ranger (la sorte : note ; depuis un mois) ; accepté, les amas
viennent un à un dans la grille de la revue, sans nom. Dans l'amas de la physique, on lance
l'intruse ; on garde le reste, Accepter : les cartes se resserrent en X et se lient à leurs
voisines (floriliens de contiguïté), l'intruse non. Les autres amas : on en accepte un, on
écarte le dernier. Puis « sélectionne tout ce qui est relié » : Flora propose selectionner ;
accepté, les cartes de la physique sont entourées ; un appui long sur l'une, glisser de
côté : toutes suivent du même nombre de couloirs (une translation) ; toucher le vide finit.
Ranger de nouveau ne propose plus les cartes déjà reliées. Captures dans /tmp/ranger/.

Usage : python3 outils/tests/test_ranger_navigateur.py [chemin de Chrome]
"""

import asyncio
import json
import re
import sys
import time
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402
from test_revue_navigateur import lancer, POSER  # noqa: E402

SORTIE = Path("/tmp/ranger")
MAINTENANT = int(time.time() * 1000)
SUJETS = {
    "potager": ["Arroser les courges du potager", "Le potager : semis de tomates", "Paillage du potager avant l'hiver",
                "Courges et potirons du potager", "Le compost du potager", "Récolte du potager ce matin"],
    "physique": ["Physique fondamentale : le champ quantique", "Physique : la gravité et le temps", "Physique fondamentale, les cordes",
                 "Relire Feynman, physique quantique", "Physique : l'entropie de l'univers"],
    "soccer": ["Soccer : le but de Messi", "Soccer, finale de la ligue", "Soccer : arrêt du gardien", "Soccer, le hors-jeu expliqué"],
}
INTRUSE = "Acheter des crampons"
NOTES, k = [], 0
for sujet, textes in SUJETS.items():
    for t in textes:
        NOTES.append({"t": MAINTENANT - (k + 1) * 3 * 3600000, "recu": MAINTENANT, "texte": t, "sujet": sujet})
        k += 1
for t in ["Acheter du pain", "Appeler le garagiste"]:
    NOTES.append({"t": MAINTENANT - (k + 1) * 3 * 3600000, "recu": MAINTENANT, "texte": t, "sujet": t})
    k += 1
NOTES.append({"t": MAINTENANT - (k + 1) * 3 * 3600000, "recu": MAINTENANT, "texte": INTRUSE, "sujet": "physique"})

# sans vecteur, comme une photo ou un lien seul (Perig, 29 déc. : « 4 alors qu'il y en a des dizaines »)
SANS_SENS = [{"t": MAINTENANT - (k + 2 + j) * 3 * 3600000, "recu": MAINTENANT, "texte": f"Sans vecteur {j}"} for j in range(3)]

FIL = ".flora-bulle-fil > li"


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        a_selectionner = []
        debut = time.strftime("%Y-%m-%d", time.localtime(MAINTENANT / 1000 - 30 * 86400))

        async def chat(route):
            d = json.loads(route.request.post_data)
            dernier = d["messages"][-1]["content"] if isinstance(d["messages"][-1]["content"], str) else ""
            rep = "Bien."
            if "range mes notes" in dernier:
                rep = f'Je les range.\nACTION ranger {{"sorte": "notes", "debut": "{debut}"}}'
            elif "sélectionne tout" in dernier and a_selectionner:
                rep = f'Je les entoure.\nACTION selectionner {{"id": "{a_selectionner[0]}"}}'
            await route.fulfill(json={"choices": [{"message": {"content": rep}}], "usage": {"prompt_tokens": 10, "completion_tokens": 5}})
        await ctx.route("https://openrouter.ai/api/v1/chat/completions", chat)
        pg = await ctx.new_page()
        cdp = await ctx.new_cdp_session(pg)
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_timeout(2000)
        await pg.evaluate("localStorage.setItem('florilege-flora-cle-openrouter', 'sk-or-v1-essai'); localStorage.removeItem('florilege-flora-bulle-fil'); localStorage.removeItem('florilege-flora-conversation'); localStorage.removeItem('florilege-liens-v1')")
        await pg.evaluate("n => localStorage.setItem('florilege-ecrits-v1', JSON.stringify(n.map(({ sujet, ...x }) => x)))", NOTES + SANS_SENS)
        await pg.evaluate(POSER, NOTES)
        await pg.reload()
        await pg.wait_for_timeout(3000)
        await pg.evaluate("__essai.lenteur(0.15)")
        await pg.evaluate("document.getElementById('proposition').classList.remove('visible')")
        notes = await pg.evaluate("__essai.notes()")
        sujet_de = {n["i"]: next((x["sujet"] for x in NOTES if x["texte"] == n["texte"]), None) for n in notes}
        intruse = next(n["i"] for n in notes if n["texte"] == INTRUSE)

        async def dire(texte):
            if not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"):
                await pg.click("#flora")
                await pg.wait_for_timeout(250)
            n = await pg.evaluate(f"document.querySelectorAll('{FIL}.proposition').length")
            await pg.fill("#texte", texte)
            await pg.click("#poser")
            await pg.wait_for_function(f"n => document.querySelectorAll('{FIL}.proposition').length > n", arg=n, timeout=8000)
            return await pg.evaluate(f"[...document.querySelectorAll('{FIL}.proposition')].at(-1).dataset.id")

        async def accepter(pid):
            await pg.click(f"li.proposition[data-id='{pid}'] button[data-choix=accepte]")

        async def carte_ranger():
            """la dernière carte de Flora qui propose d'accepter un amas"""
            await pg.wait_for_function(f"[...document.querySelectorAll('{FIL}')].some(l => l.querySelector('button[data-choix=non]') && /cartes/.test(l.textContent) && !l.dataset.vu)", timeout=8000)
            return await pg.evaluate(f"""(() => {{ const l = [...document.querySelectorAll('{FIL}')].filter(l => l.querySelector('button[data-choix=non]') && !l.dataset.vu).at(-1);
              l.dataset.vu = '1'; return {{ texte: l.textContent, choix: [...l.querySelectorAll('button[data-choix]')].map(b => b.dataset.choix) }}; }})()""")

        async def choisir(cle):
            await pg.click(f"{FIL}[data-vu='1'] >> nth=-1 >> button[data-choix={cle}]")

        TRI = f"[...document.querySelectorAll('{FIL}')].filter(l => l.querySelector('button[data-choix=toutes]')).at(-1)"

        async def par_amas(avant=0):
            """le compte de tout vient d'abord, et c'est la personne qui choisit : ici, amas par amas"""
            await pg.wait_for_function(f"n => [...document.querySelectorAll('{FIL}')].filter(l => l.querySelector('button[data-choix=toutes]')).length > n", arg=avant, timeout=8000)
            tri = await pg.evaluate(f"({TRI}).textContent")
            assert not await pg.evaluate("!!__essai.revue()"), "elle choisit d'abord"
            await pg.wait_for_timeout(600)
            await pg.evaluate(f"({TRI}).dataset.vu = 'tri'")
            await pg.click(f"{FIL}[data-vu='tri'] >> nth=-1 >> button[data-choix=amas]")
            return tri

        # ── où en est l'espace : chaque carte comptée une fois, et de quoi ranger ──
        await pg.click("#flora")
        await pg.wait_for_timeout(250)
        await pg.fill("#texte", "où en est mon espace ?")
        await pg.click("#poser")
        await pg.wait_for_function(f"[...document.querySelectorAll('{FIL}')].some(l => l.textContent.includes('dans ton espace.'))", timeout=8000)
        etat = await pg.evaluate(f"(() => {{ const l = [...document.querySelectorAll('{FIL}')].filter(l => l.textContent.includes('dans ton espace.')).at(-1); return {{ texte: l.innerText, choix: [...l.querySelectorAll('button[data-choix]')].map(b => b.dataset.choix) }}; }})()")
        await pg.screenshot(path=str(SORTIE / "0-etat.png"))
        nombre = lambda m: int(re.sub(r"\D", "", re.search(m, etat["texte"])[1]))
        N = r"([\d\s\u00a0\u202f]+) "
        assert nombre(N + "cartes? dans ton espace") == sum(nombre(N + m) for m in ("reliées? à", "prêtes? à ranger :", "que je n'ai pas encore", "sans rien à lire(?: :|\\.)")), etat
        assert nombre(N + "que je n'ai pas encore") >= 3 and etat["choix"] == ["ranger:0", "lire"], etat   # les trois sans vecteur
        # « Lire celles qui attendent » propose, sans rien envoyer
        await pg.click(f"{FIL} >> button[data-choix=lire]")
        await pg.wait_for_function(f"[...document.querySelectorAll('{FIL}')].some(l => /^Tes notes et partages|^Notes : /.test(l.textContent.trim()))", timeout=8000)
        # « Ranger : depuis trois jours » ouvre le compte de cette époque
        await pg.evaluate("document.querySelector(\".flora-bulle-fil button[data-choix='ranger:0']\").click()")   # (la carte s'est repliée)
        await pg.wait_for_function(f"!!({TRI})", timeout=8000)
        assert "répondent à ta demande" in await pg.evaluate(f"({TRI}).textContent")
        await pg.wait_for_timeout(500)
        await pg.evaluate(f"({TRI}).querySelector('button[data-choix=non]').click()")
        await pg.wait_for_timeout(300)

        # ── la demande : Flora propose ranger ──
        pid = await dire("range mes notes du mois")
        texte = await pg.text_content(f"li.proposition[data-id='{pid}']")
        assert re.search(r"Ranger les notes (?:depuis le|du) ", texte), texte
        await accepter(pid)
        tri = await par_amas(1 if await pg.evaluate(f"!!({TRI})") else 0)
        assert f"{len(NOTES) + 3} cartes répondent à ta demande" in tri and "3 n'ont pas de sens que je lise" in tri and f"Toutes ensemble ({len(NOTES) + 3})" in tri, tri
        await pg.wait_for_function("__essai.revue() && __essai.revue().sorte === 'ranger'", timeout=8000)
        rg = await pg.evaluate("__essai.rangement()")
        assert rg["dernier"]["cartes"] == len(NOTES), rg   # toutes les notes ont un vecteur
        n_amas = len(rg["dernier"]["amas"])
        assert n_amas >= 3, rg
        await pg.screenshot(path=str(SORTIE / "1-grille.png"))

        acceptes = []
        for k in range(n_amas):
            await pg.wait_for_function("__essai.revue() && __essai.revue().sorte === 'ranger'", timeout=8000)
            rv = await pg.evaluate("__essai.revue()")
            barre = await pg.evaluate("document.getElementById('revue').textContent")
            assert f"Amas {k + 1} sur {n_amas}" in barre and "«" not in barre.split("·")[0], barre   # sans nom
            cartes = [rv["i0"], *rv["page"]]
            # l'intruse, si elle est là : lancée vers le haut
            if intruse in rv["page"]:
                await pg.wait_for_timeout(4500)   # elles arrivent
                await lancer(pg, cdp, intruse)
                await pg.wait_for_timeout(400)
                assert len((await pg.evaluate("__essai.revue()"))["exclues"]) == 1, "l'intruse est renvoyée"
                cartes.remove(intruse)
            # garder page par page, jusqu'à la fin
            while await pg.evaluate("!!__essai.revue()"):
                await pg.click("#revue button[data-quoi=garder]")
                await pg.wait_for_timeout(300)
            c = await carte_ranger()
            assert "Amas" in c["texte"] and "nouveau" not in c["texte"], c
            if k == n_amas - 1:
                assert c["choix"][-1] == "non"
                await choisir("non")
                await pg.wait_for_timeout(300)
                continue
            if k == 0:
                assert c["choix"] == ["sans", "non"] and "ne ressemble à rien" in c["texte"], c   # rien n'est encore relié
            await choisir("sans")
            await pg.wait_for_timeout(1500)
            acceptes.append(cartes)
        # les amas vus, les cartes qui n'étaient dans aucun sont offertes, celles sans vecteur comprises
        await pg.wait_for_function(f"[...document.querySelectorAll('{FIL}')].some(l => l.textContent.includes('Les amas sont vus') && l.querySelector('button[data-choix=restes]'))", timeout=8000)
        await pg.wait_for_timeout(600)
        await pg.click(f"{FIL} >> button[data-choix=restes]")
        await pg.wait_for_function("__essai.revue() && __essai.revue().sorte === 'ranger'", timeout=8000)
        rv = await pg.evaluate("__essai.revue()")
        sans = {n["i"] for n in await pg.evaluate("__essai.notes().map(n => ({ i: n.i, texte: n.texte }))") if (n["texte"] or "").startswith("Sans vecteur")}
        assert len(sans) == 3 and sans <= {rv["i0"], *rv["page"]}, (sans, rv)
        while await pg.evaluate("!!__essai.revue()"):
            await pg.click("#revue button[data-quoi=garder]")
            await pg.wait_for_timeout(300)
        await pg.wait_for_timeout(400)
        await pg.evaluate(f"[...document.querySelectorAll('{FIL}')].filter(l => l.querySelector('button[data-choix=non]')).at(-1).dataset.vu = '1'")
        await choisir("non")
        await pg.wait_for_function(f"[...document.querySelectorAll('{FIL}')].some(l => l.textContent.includes('Le rangement est fini'))", timeout=8000)
        # « combien » : un compte, sans l'IA, jamais un nouveau rangement
        avant_n = await pg.evaluate(f"document.querySelectorAll('{FIL}.proposition').length")
        await pg.fill("#texte", "compte simplement combien il y en a depuis trois jours")
        await pg.click("#poser")
        await pg.wait_for_function(f"[...document.querySelectorAll('{FIL}')].some(l => /^\\d+ (?:cartes|notes), depuis le /.test(l.textContent.trim()))", timeout=8000)
        assert await pg.evaluate(f"document.querySelectorAll('{FIL}.proposition').length") == avant_n, "aucune proposition"
        await pg.screenshot(path=str(SORTIE / "2-relie.png"))

        # les liens : de contiguïté, entre les cartes de chaque amas accepté, jamais vers l'intruse
        ls = await pg.evaluate("__essai.liens()")
        assert ls and all(x["sorte"] == "contiguite" for x in ls), ls
        lien_de = {n["i"]: n["lien"] for n in notes}
        i_de = {v: k for k, v in lien_de.items()}
        assert lien_de[intruse] not in {x["a"] for x in ls} | {x["b"] for x in ls}, "l'intruse n'est pas reliée"
        for cartes in acceptes:
            dans = {lien_de[i] for i in cartes if i in lien_de}
            touchent = [x for x in ls if x["a"] in dans or x["b"] in dans]
            assert all(x["a"] in dans and x["b"] in dans for x in touchent), "nouveau : rien vers un autre amas"
            # chaque carte reliée, et le tout d'un seul tenant
            relies = {x["a"] for x in touchent} | {x["b"] for x in touchent}
            assert relies == dans, (relies, dans)
            # resserrées : sur peu de couloirs
            cs = [(await pg.evaluate(f"__essai.xDe({i})"))["couloir"] for i in cartes if i in lien_de]
            assert max(cs) - min(cs) <= 3, cs
            # quadrillage, pas tout à tout
            assert len(touchent) < len(dans) * (len(dans) - 1) / 2 or len(dans) <= 3, (len(touchent), len(dans))

        # ── sélectionner tout ce qui est relié, glisser : une translation ──
        premier = acceptes[0]
        a_selectionner[:] = await pg.evaluate("async i => { const c = await import('./flora-contrat.js'); return [c.laScene().idDe(i)]; }", premier[0])
        pid = await dire("sélectionne tout ce qui est relié")
        assert "Entourer tout ce qui est relié" in await pg.text_content(f"li.proposition[data-id='{pid}']")
        await accepter(pid)
        await pg.wait_for_function("__essai.rangement().selection", timeout=8000)
        sel = (await pg.evaluate("__essai.rangement()"))["selection"]
        assert sorted(sel) == sorted(i for i in premier if i in lien_de), (sel, premier)
        await pg.click("#flora")   # (la bulle se referme)
        await pg.wait_for_timeout(1500)
        avant = {i: (await pg.evaluate(f"__essai.xDe({i})"))["couloir"] for i in sel}
        await pg.screenshot(path=str(SORTIE / "3-selection.png"))
        r = await pg.evaluate(f"__essai.rect({sel[0]})")
        x, y = r["x"] + r["w"] / 2, r["y"] + r["h"] / 2
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y, "id": 7}]})
        await pg.wait_for_timeout(700)   # appui long
        for k in range(1, 21):
            await pg.wait_for_timeout(16)
            await cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x - 9 * k, "y": y, "id": 7}]})
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        await pg.wait_for_timeout(400)
        g = await pg.evaluate("__essai.glisseX()")
        assert g and g.get("selection") == len(sel) and g["couloirs"] < 0, g
        apres = {i: (await pg.evaluate(f"__essai.xDe({i})"))["couloir"] for i in sel}
        decal = {apres[i] - avant[i] for i in sel}
        assert decal == {g["couloirs"]}, (avant, apres, g)   # toutes du même nombre de couloirs
        await pg.screenshot(path=str(SORTIE / "4-deplace.png"))
        # la carte lâchée n'est plus saisie ; toucher le vide finit la sélection
        assert await pg.evaluate("__essai.saisie()") == -1
        vide = await pg.evaluate("""sel => { const rs = sel.map(i => __essai.rect(i)).filter(Boolean);
          for (const x of [400, 12, 200, 300, 100]) for (const y of [700, 250, 500, 820]) if (!rs.some(r => x > r.x - 20 && x < r.x + r.w + 20 && y > r.y - 20 && y < r.y + r.h + 20)) return [x, y];
          return [400, 700]; }""", sel)
        await pg.touchscreen.tap(*vide)
        await pg.wait_for_timeout(300)
        assert (await pg.evaluate("__essai.rangement()"))["selection"] is None, vide
        # gardé d'une ouverture à l'autre
        await pg.reload()
        await pg.wait_for_timeout(3000)
        recharge = {i: (await pg.evaluate(f"__essai.xDe({i})"))["couloir"] for i in sel}
        assert recharge == apres, (recharge, apres)

        # ── les liens élastiques : saisie à la main, la carte reliée tire son maillage ──
        tenue = sel[0]
        r = await pg.evaluate(f"__essai.rect({tenue})")
        x, y = r["x"] + r["w"] / 2, r["y"] + r["h"] / 2
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y, "id": 8}]})
        await pg.wait_for_timeout(700)   # appui long
        md = await pg.evaluate("__essai.modes()")
        assert md["mode"] == "liens" and md["modes"][:3] == ["liens", "seule", "bloc"], md
        assert "Avec ses liens" in await pg.text_content("#mode-groupe")
        for k in range(1, 31):
            await pg.wait_for_timeout(16)
            await cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x + 12 * k, "y": y, "id": 8}]})
        await pg.wait_for_timeout(300)
        assert (await pg.evaluate("__essai.detente()"))["en_cours"], "le maillage suit pendant qu'on tire"
        # les lignes de son groupe, et de lui seul, pendant qu'on la bouge
        gr = await pg.evaluate("__essai.constellation()")
        tous_l = {frozenset((l["a"], l["b"])) for l in await pg.evaluate("__essai.liens().concat(__essai.liensGeneres())")}
        du_groupe, bord_g = set(), {(await pg.evaluate(f"__essai.xDe({tenue})"))["lien"]}
        while neufs := {p for p in tous_l - du_groupe if p & bord_g}:
            du_groupe |= neufs
            bord_g |= set().union(*neufs)
        assert {frozenset(p) for p in gr["groupe"]} == du_groupe and len(gr["groupe"]) == len(du_groupe) < len(tous_l), (gr, len(du_groupe), len(tous_l))
        assert gr["force"] == 1 and gr["vues"] >= 1 and gr["tracees"] == 0, gr
        await pg.screenshot(path=str(SORTIE / "4a-lignes-du-groupe.png"))
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        await pg.wait_for_timeout(500)
        assert (await pg.evaluate("__essai.constellation()"))["force"] > 0, "lâchée : les lignes restent un instant"
        await pg.wait_for_timeout(2000)   # le petit rebond, puis posées
        g = await pg.evaluate("__essai.glisseX()")
        dt_ = await pg.evaluate("__essai.detente()")
        assert g and g.get("elastique", 0) >= 1 and not dt_["en_cours"], (g, dt_)
        el = {i: (await pg.evaluate(f"__essai.xDe({i})"))["couloir"] for i in sel}
        d_tenue = el[tenue] - recharge[tenue]
        assert d_tenue > 0, (el, recharge)
        autres = [el[i] - recharge[i] for i in sel if i != tenue]
        assert all(0 <= d <= d_tenue for d in autres) and any(d > 0 for d in autres), (d_tenue, autres)
        await pg.screenshot(path=str(SORTIE / "4b-elastique.png"))
        await pg.wait_for_function("__essai.constellation().vues === 0", timeout=8000)   # puis elles s'estompent, seules
        assert (await pg.evaluate("__essai.constellation()"))["groupe"] == []
        await pg.reload()
        await pg.wait_for_timeout(3000)
        assert {i: (await pg.evaluate(f"__essai.xDe({i})"))["couloir"] for i in sel} == el, "gardé d'une ouverture à l'autre"
        # bougée puis ramenée ; toucher ailleurs : ses lignes partent tout de suite
        r = await pg.evaluate(f"__essai.rect({tenue})")
        await pg.evaluate(f"__essai.cadrer({tenue}, 0.12)")   # loin des bords, où la vue défile avec la carte
        await pg.wait_for_timeout(1200)
        r = await pg.evaluate(f"__essai.rect({tenue})")
        x, y = r["x"] + r["w"] / 2, r["y"] + r["h"] / 2
        assert 80 < x < 280, r
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y, "id": 9}]})
        await pg.wait_for_timeout(700)
        for dx in (15, 30, 45, 30, 15, 0):
            await cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x + dx, "y": y, "id": 9}]})
            await pg.wait_for_timeout(30)
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        await pg.wait_for_timeout(100)
        assert (await pg.evaluate("__essai.constellation()"))["force"] == 1
        vide = await pg.evaluate("""is => { const rs = is.map(i => __essai.rect(i)).filter(Boolean);
          for (const x of [400, 12, 200, 300, 100]) for (const y of [700, 250, 500, 820]) if (!rs.some(r => x > r.x - 20 && x < r.x + r.w + 20 && y > r.y - 20 && y < r.y + r.h + 20)) return [x, y];
          return [400, 700]; }""", sel)
        await pg.touchscreen.tap(*vide)
        await pg.wait_for_timeout(500)
        c = await pg.evaluate("__essai.constellation()")
        assert c["groupe"] == [] and c["vues"] == 0, ("toucher ailleurs", c)
        ramenees = {i: (await pg.evaluate(f"__essai.xDe({i})"))["couloir"] for i in sel}
        assert ramenees == el, ("ramenée, rien n'a changé", ramenees, el)

        # ── « montre-moi tous les liens » : chaque lien en ligne, la vue les montre tous (sans l'IA) ──
        if not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"):
            await pg.click("#flora")
            await pg.wait_for_timeout(250)
        await pg.fill("#texte", "Flora, montre-moi tous les liens")
        await pg.click("#poser")
        await pg.wait_for_timeout(2500)
        c = await pg.evaluate("__essai.constellation()")
        guide = len({frozenset((l["a"], l["b"])) for l in await pg.evaluate("__essai.liensGeneres()")})   # les liens du guide aussi (deux liens inverses : une ligne)
        assert c["tracees"] == len(ls) + guide and c["vues"] >= 1, (c, len(ls), guide)
        await pg.screenshot(path=str(SORTIE / "5-tous-les-liens.png"))
        await pg.evaluate("__essai.effacerLignes ? __essai.effacerLignes() : null")

        # ── lier : toucher deux cartes de deux doigts ──
        deja = {frozenset((x["a"], x["b"])) for x in await pg.evaluate("__essai.liens()")}
        deux, cartes = [], []
        # assez près pour voir ce qu'on lie, sans rien par-dessus
        for part in (0.35, 0.25, 0.18, 0.12, 0.08):
            await pg.evaluate("([i, p]) => { __essai.cadrer(i, p); }", [sel[0], part])
            await pg.wait_for_timeout(900)
            cartes = await pg.evaluate("""() => __essai.liensVus().cartes.filter(c => c[1] >= 40 && c[2] > 10 && c[2] < 400 && c[3] > 130 && c[3] < 760
              && document.elementFromPoint(c[2], c[3])?.closest('#scene, #page'))""")
            deux = next(([p, q] for k, p in enumerate(cartes) for q in cartes[k + 1:] if p[0] != q[0] and frozenset((p[0], q[0])) not in deja
                         and max(abs(p[2] - q[2]), abs(p[3] - q[3])) > max(p[1], q[1])), [])
            if deux:
                break
        assert len(deux) == 2, (cartes, deja)
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y, "id": 11 + k} for k, (_, _, x, y) in enumerate(deux)]})
        await pg.wait_for_timeout(90)
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        await pg.wait_for_timeout(300)
        apres_l = await pg.evaluate("__essai.liens()")
        a_, b_ = deux[0][0], deux[1][0]
        assert any({x["a"], x["b"]} == {a_, b_} for x in apres_l), (a_, b_, apres_l[-3:])
        # passé le temps de le défaire, le lien fait à la main est mesuré et noté au journal ; faible (ou sans vecteur), Flora demande ce qui les relie
        await pg.wait_for_timeout(6800)
        journal = json.loads(await pg.evaluate("localStorage.getItem('florilege-journal-liens-v1') || '[]'"))
        assert any({e["a"], e["b"]} == {a_, b_} for e in journal), journal
        e = next(e for e in journal if {e["a"], e["b"]} == {a_, b_})
        if not (e.get("mesure") and not e["mesure"]["faible"]):
            if not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"):
                await pg.click("#flora")
                await pg.wait_for_timeout(300)
            carte = pg.locator(f"{FIL}").filter(has_text="Qu'est-ce qui les relie").last
            await carte.locator("input.flora-choix-mot").fill("la même idée de partage")
            await carte.locator("button[data-choix=dos-a]").click()
            await pg.wait_for_timeout(400)
            versos = json.loads(await pg.evaluate("localStorage.getItem('florilege-versos-v1') || '{}'"))
            assert "la même idée de partage" in versos.get(e["a"], {}).get("texte", ""), versos
            l2 = next(x for x in await pg.evaluate("__essai.liens()") if {x["a"], x["b"]} == {a_, b_})
            ancre = l2["de"] if l2["a"] == e["a"] else l2["vers"]
            assert ancre["face"] == "verso" and ancre["fin"] - ancre["debut"] == len("la même idée de partage"), l2
            await pg.click("#flora")
            await pg.wait_for_timeout(250)
        # le journal, à copier
        if not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"):
            await pg.click("#flora")
            await pg.wait_for_timeout(250)
        await pg.fill("#texte", "journal des liens")
        await pg.click("#poser")
        await pg.wait_for_timeout(500)
        assert "Journal des liens faits à la main" in await pg.locator(FIL).last.text_content()
        await pg.click("#flora")
        await pg.wait_for_timeout(250)
        await pg.evaluate("async () => { const c = await import('./flora-contrat.js'); c.emettre('flora:lachee', { px: 3, py: 3 }); }")

        # ── Flora passe sur une carte liée : ses liens, et les liens des liens, apparaissent ; lâchée, ils s'effacent ──
        await pg.evaluate("__essai.effacerLignes ? __essai.effacerLignes() : null")
        await pg.evaluate("async ([x, y]) => { const c = await import('./flora-contrat.js'); c.emettre('flora:portee', { px: x, py: y }); }", [deux[0][2], deux[0][3]])
        await pg.wait_for_timeout(200)
        survol = (await pg.evaluate("__essai.constellation()"))["tracees"]
        assert survol >= 1, survol
        await pg.evaluate("async () => { const c = await import('./flora-contrat.js'); c.emettre('flora:lachee', { px: 3, py: 3 }); }")

        # ── ranger de nouveau : les cartes reliées ne reviennent pas ──
        await pg.evaluate("__essai.lenteur(0.15)")
        pid = await dire("range mes notes du mois")
        await accepter(pid)
        tri = await par_amas(1 if await pg.evaluate(f"!!({TRI})") else 0)
        assert "déjà reliées" in tri, tri
        await pg.wait_for_function("__essai.revue() && __essai.revue().sorte === 'ranger'", timeout=8000)
        rg = await pg.evaluate("__essai.rangement()")
        n_relies = len({x["a"] for x in ls} | {x["b"] for x in ls})
        assert rg["dernier"]["cartes"] == len(NOTES) - n_relies, (rg, n_relies)
        await pg.click("#revue button[data-quoi=fin]")
        assert not erreurs, erreurs
        print("ranger, dans la page : ok")
        await b.close()


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
