#!/usr/bin/env python3
"""La revue des amas (12 déc.), dans la page, sans réseau.

Des notes inventées en trois sujets (le potager, la physique, le soccer), trois
égarées, et une intruse : « Acheter des crampons », dont le vecteur est celui de la
physique. On lit le passé récent ; sur la ligne de la physique, Revoir : ses cartes
accourent autour de la plus centrale ; toucher une carte dit ce que Flora en lit ; on lance
l'intruse vers le haut (geste vif au doigt) : elle sort du groupe. « ✓ Garder ces 5, fin » :
Flora propose un nom, on en écrit un autre, Garder. La lecture suivante montre le groupe
gardé, sans l'intruse ; le toucher ouvre son menu (Voir ses cartes, Nettoyer, Effacer).
Une nouvelle note de physique arrive : la lecture la propose au groupe ; Revoir, « ✓ Garder
ces 1 » : le groupe la prend. Fin sans rien garder : rien n'est gardé. Nettoyer : les
cartes du groupe viennent, les moins proches d'abord ; celle qu'on lance en sort. Les
notes, avancées en Z, ne passent pas devant la grille (elle vient devant elles). Puis un
centre d'intérêt nommé (« centre d'intérêt : le jardin ») : Flora fait venir les notes du
potager, les plus proches d'abord, page par page ; on garde la première, Fin ; puis on
l'efface. Captures dans /tmp/revue/.

Usage : python3 outils/tests/test_revue_navigateur.py [chemin de Chrome]
"""

import asyncio
import json
import sys
import time
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/revue")
MAINTENANT = int(time.time() * 1000)
SUJETS = {
    "potager": ["Arroser les courges du potager", "Le potager : semis de tomates", "Paillage du potager avant l'hiver",
                "Courges et potirons du potager", "Le compost du potager", "Récolte du potager ce matin"],
    "physique": ["Physique fondamentale : le champ quantique", "Physique : la gravité et le temps", "Physique fondamentale, les cordes",
                 "Relire Feynman, physique quantique", "Physique : l'entropie de l'univers"],
    "soccer": ["Soccer : le but de Messi", "Soccer, finale de la ligue", "Soccer : arrêt du gardien", "Soccer, le hors-jeu expliqué"],
}
EGAREES = ["Acheter du pain", "Appeler le garagiste", "Rendez-vous chez le dentiste"]
INTRUSE = "Acheter des crampons"
NOTES, k = [], 0
for sujet, textes in SUJETS.items():
    for t in textes:
        NOTES.append({"t": MAINTENANT - (k + 1) * 3 * 3600000, "recu": MAINTENANT, "texte": t, "sujet": sujet})
        k += 1
for t in EGAREES:
    NOTES.append({"t": MAINTENANT - (k + 1) * 3 * 3600000, "recu": MAINTENANT, "texte": t, "sujet": t})
    k += 1
NOTES.append({"t": MAINTENANT - (k + 1) * 3 * 3600000, "recu": MAINTENANT, "texte": INTRUSE, "sujet": "physique"})
NOUVELLE = {"t": MAINTENANT - 3600000, "recu": MAINTENANT, "texte": "Physique : les trous noirs s'évaporent", "sujet": "physique"}

# les vecteurs : un axe par sujet, et un peu de chaque note (pour que l'ordre soit défini)
POSER = """async notes => {
  const e = await import('./vecteurs-elements.js?v=20261209-7');
  const axes = {}, nAxes = () => Object.keys(axes).length;
  const vec = (s, k) => { if (!(s in axes)) axes[s] = nAxes(); const a = new Float32Array(256); a[axes[s]] = 1; a[100 + k] = 0.05 + 0.01 * k; return a; };
  // les sujets dans un ordre fixe (la nouvelle note retrouve l'axe de la physique)
  for (const s of ['potager', 'physique', 'soccer']) vec(s, 0);
  await e.magasinElements('ecrit').ecrire(notes.map((n, k) => [e.cleEcrit(e.texteEcrit(n.texte, '')), vec(n.sujet, k), e.empreinte(n.texte)]));
  await e.magasinElements('ecrit').ecrireMeta({ modele: 'qwen/qwen3-embedding-8b', quand: Date.now() });
}"""
CARTE = "[...document.querySelectorAll('.flora-bulle-fil > li')].filter(l => l.textContent.includes('Le passé récent') && l.textContent.includes('dont je lis le sens')).at(-1)"


async def lancer(pg, cdp, i, dy=-160, pas=3, ms=5):
    """Un geste vif sur la carte i : poser le doigt au milieu, filer vers le haut, lâcher."""
    r = await pg.evaluate(f"__essai.rect({i})")
    x, y = r["x"] + r["w"] / 2, r["y"] + r["h"] / 2
    await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y, "id": 5}]})
    for k in range(1, pas + 1):
        await pg.wait_for_timeout(ms)
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x, "y": y + dy * k / pas, "id": 5}]})
    await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})


async def lire(pg):
    await pg.click("#flora")
    await pg.wait_for_timeout(250)
    n = await pg.evaluate(f"[...document.querySelectorAll('.flora-bulle-fil > li')].filter(l => l.textContent.includes('dont je lis le sens')).length")
    await pg.fill("#texte", "Lis le passé récent")
    await pg.click("#poser")
    await pg.wait_for_function(f"[...document.querySelectorAll('.flora-bulle-fil > li')].filter(l => l.textContent.includes('dont je lis le sens')).length > {n}", timeout=8000)
    await pg.wait_for_timeout(600)   # les noms de l'IA


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)

        async def chat(route):
            d = json.loads(route.request.post_data)
            rep = "Bien."
            if "Tu nommes des amas" in d["messages"][0]["content"]:
                noms = {}
                for bloc in d["messages"][1]["content"].split("\n\n"):
                    n = bloc.split(" ", 2)[1]
                    noms[n] = "Le jardin" if "potager" in bloc else "La physique" if "hysique" in bloc else "Le soccer" if "Soccer" in bloc else "Autre"
                rep = json.dumps(noms)
            await route.fulfill(json={"choices": [{"message": {"content": rep}}], "usage": {"prompt_tokens": 10, "completion_tokens": 5}})
        await ctx.route("https://openrouter.ai/api/v1/chat/completions", chat)

        # le vecteur d'un nom : l'axe du potager (le premier), comme les notes de POSER
        demandes = []

        async def embeddings(route):
            d = json.loads(route.request.post_data)
            demandes.append(d["input"])
            v = [0.0] * 256
            v[0 if "jardin" in d["input"][0] else 1] = 1.0
            await route.fulfill(json={"data": [{"embedding": v}], "model": d["model"], "usage": {"prompt_tokens": 3}})
        await ctx.route("https://openrouter.ai/api/v1/embeddings", embeddings)
        pg = await ctx.new_page()
        cdp = await ctx.new_cdp_session(pg)
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_timeout(2000)
        await pg.evaluate("localStorage.setItem('florilege-flora-cle-openrouter', 'sk-or-v1-essai'); localStorage.removeItem('florilege-flora-bulle-fil'); localStorage.removeItem('florilege-flora-conversation')")
        await pg.evaluate("n => localStorage.setItem('florilege-ecrits-v1', JSON.stringify(n.map(({ sujet, ...x }) => x)))", NOTES)
        await pg.evaluate(POSER, NOTES)
        await pg.reload()
        await pg.wait_for_timeout(3000)
        await pg.evaluate("__essai.lenteur(0.15)")
        # (la proposition de largeur, en bas, couvrirait la dernière case de la grille)
        await pg.evaluate("document.getElementById('proposition').classList.remove('visible')")

        # ── la lecture : chaque amas a son Revoir ──
        await lire(pg)
        lignes = await pg.evaluate(f"[...{CARTE}.querySelectorAll('button.ligne')].map(b => [b.dataset.choix, b.textContent])")
        phys = next(c for c, t in lignes if "La physique" in t)
        assert "6 cartes" in next(t for c, t in lignes if c == phys), lignes   # cinq de physique et l'intruse
        revoirs = await pg.evaluate(f"[...{CARTE}.querySelectorAll('button.croix')].map(b => [b.dataset.choix, b.textContent])")
        assert ["revoir:" + phys[6:], "Revoir"] in revoirs, revoirs
        # chaque ligne et son Revoir sur la même rangée
        r1 = await pg.evaluate(f"{CARTE}.querySelector('button[data-choix=\"{phys}\"]').getBoundingClientRect().toJSON()")
        r2 = await pg.evaluate(f"{CARTE}.querySelector('button[data-choix=\"revoir:{phys[6:]}\"]').getBoundingClientRect().toJSON()")
        assert abs(r1["top"] - r2["top"]) < 2 and r2["left"] >= r1["right"] - 1, (r1, r2)
        assert "Nommer un centre d'intérêt" in await pg.evaluate(f"{CARTE}.textContent")
        await pg.screenshot(path=str(SORTIE / "1-carte.png"))

        # toutes les notes avancent en Z : sous la grille, celles qui restent chez elles (et
        # celles qu'on renverra) seraient entre elle et l'œil si elle ne venait pas devant
        notes = await pg.evaluate("__essai.notes()")
        for n in notes:
            await pg.evaluate(f"__essai.reglerProfondeur({n['i']}, 1.5)")
        zAvant = max([(await pg.evaluate(f"__essai.zDe({n['i']})"))["z"] for n in notes])

        # ── Revoir : la plus centrale au milieu, les autres accourent ──
        await pg.click(f".flora-bulle-fil button[data-choix=\"revoir:{phys[6:]}\"] >> nth=-1")
        await pg.wait_for_timeout(300)
        assert not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')")
        rv = await pg.evaluate("__essai.revue()")
        assert rv and rv["sorte"] == "amas" and rv["nom"] == "La physique" and rv["total"] == 6 and len(rv["page"]) == 5, rv
        barre = await pg.evaluate("document.getElementById('revue').textContent")
        assert "« La physique » · 6 vues sur 6" in barre and "✓ Garder ces 6, fin" in barre and "Fin · 0 gardée" in barre, barre
        assert rv["pages"] == 1 and rv["gardees"] == 0 and rv["q"], rv
        await pg.wait_for_function("__essai.ballet().mobiles.length >= 5", timeout=5000)
        await pg.wait_for_timeout(4500)   # elles arrivent
        await pg.screenshot(path=str(SORTIE / "2-revue.png"))
        # des notes : leur face montre déjà le texte que Flora en lit (rien par-dessus ; une
        # vidéo, une image ou un verso l'auraient)
        assert not await pg.evaluate("__essai.textesLus()")
        notes = await pg.evaluate("__essai.notes()")
        texteDe = {n["i"]: n["texte"] for n in notes}
        # une vidéo : sa face (une image, ou rien) ne dit pas ce que Flora en lit ; on le montre
        videos = await pg.evaluate("__essai.videos()")
        assert videos, "l'espace inventé a des vidéos"
        lu = await pg.evaluate(f"__essai.texteLu({videos[0]['i']})")
        assert lu["cache"] is True, lu
        assert (await pg.evaluate(f"__essai.texteLu({rv['page'][0]})"))["cache"] is False
        # toucher une carte : tout ce que Flora en lit
        r = await pg.evaluate(f"__essai.rect({rv['page'][0]})")
        await pg.touchscreen.tap(r["x"] + r["w"] / 2, r["y"] + r["h"] * 0.25)
        await pg.wait_for_timeout(300)
        assert await pg.evaluate("document.getElementById('import').textContent") == texteDe[rv["page"][0]]
        assert await pg.evaluate("!!__essai.revue()")
        # la grille vient devant : aucune carte, chez elle sous la grille, n'est entre elle et l'œil
        rv = await pg.evaluate("__essai.revue()")
        assert rv["z"] > zAvant, (rv["z"], zAvant)
        z0 = await pg.evaluate(f"__essai.zDe({rv['i0']})")
        assert abs(z0["z"] - rv["z"]) < 1e-3, (z0, rv["z"])   # la centrale est venue devant aussi
        for i in rv["page"]:
            assert abs((await pg.evaluate(f"__essai.zDe({i})"))["z"] - rv["z"]) < 0.05, (i, rv["z"])

        # un toucher dans le vide ne finit pas la revue
        await pg.touchscreen.tap(10, 300)
        await pg.wait_for_timeout(200)
        await pg.touchscreen.tap(10, 300)
        await pg.wait_for_timeout(300)
        assert await pg.evaluate("!!__essai.revue()"), "deux touchers dans le vide : la revue reste"

        # ── l'intruse, lancée vers le haut : hors du groupe, elle rentre chez elle ──
        intruse = next(n["i"] for n in notes if n["texte"] == INTRUSE)
        assert intruse in rv["page"], (intruse, rv)
        await lancer(pg, cdp, intruse)
        await pg.wait_for_timeout(400)
        rv2 = await pg.evaluate("__essai.revue()")
        assert len(rv2["exclues"]) == 1, (rv2, await pg.evaluate("__essai.lacher()"))
        assert await pg.evaluate("__essai.lacher().revue") is True
        barre = await pg.evaluate("document.getElementById('revue').textContent")
        assert "1 renvoyée" in barre and "✓ Garder ces 5, fin" in barre, barre

        # ── ✓ Garder ces 5, fin : Flora propose un nom, on en écrit un autre, Garder ──
        await pg.click("#revue button[data-quoi=garder]")
        await pg.wait_for_timeout(500)
        assert not await pg.evaluate("__essai.revue()") and await pg.evaluate("getComputedStyle(document.getElementById('revue')).display") == "none"
        assert await pg.evaluate("document.getElementById('bulle').classList.contains('visible')")
        champ = pg.locator(".flora-bulle-fil input.flora-choix-mot").last
        assert await champ.get_attribute("placeholder") == "La physique"
        assert "Quel nom lui donner" in await pg.evaluate("[...document.querySelectorAll('.flora-bulle-fil > li')].at(-1).textContent")
        await champ.fill("Physique fondamentale")
        await pg.click(".flora-bulle-fil button[data-choix=garder] >> nth=-1")
        await pg.wait_for_function(f"(({CARTE}) || {{}}).textContent?.includes('Tes groupes')", timeout=8000)
        g = await pg.evaluate("JSON.parse(localStorage.getItem('florilege-groupes-amas-v1'))")
        assert len(g["groupes"]) == 1 and g["groupes"][0]["nom"] == "Physique fondamentale", g
        assert len(g["groupes"][0]["cles"]) == 5 and len(g["groupes"][0]["exclues"]) == 1, g
        carte = await pg.evaluate(f"{CARTE}.textContent")
        assert "Gardé : « Physique fondamentale »" in await pg.evaluate("document.querySelector('.flora-bulle-fil').textContent")
        lignes = await pg.evaluate(f"[...{CARTE}.querySelectorAll('button.ligne')].map(b => b.textContent)")
        assert lignes[0].startswith("✓ Physique fondamentale — 5 cartes") and "pourraient" not in lignes[0], lignes
        assert "Dans le reste, j'y vois" in carte and "trouvés seule : des suggestions" in carte, carte
        assert "Touche un groupe pour le voir, le nettoyer ou l'effacer" in carte, carte
        assert not any("La physique" in x for x in lignes), lignes   # elle n'est plus un amas
        await pg.screenshot(path=str(SORTIE / "3-groupe-garde.png"))
        # toucher le groupe : son menu ; Voir ses cartes : ses cartes en or
        await pg.click(".flora-bulle-fil button.ligne:has-text('Physique fondamentale') >> nth=-1")
        await pg.wait_for_timeout(300)
        menu = await pg.evaluate("[...document.querySelectorAll('.flora-bulle-fil > li')].at(-1).textContent")
        assert "Voir ses cartes" in menu and "Nettoyer" in menu and "Effacer ce groupe" in menu and "En ajouter" not in menu, menu
        await pg.click(".flora-bulle-fil button[data-choix=voir] >> nth=-1")
        await pg.wait_for_timeout(1200)
        anneaux = await pg.evaluate("[...document.querySelectorAll('.flora-montre')].filter(d => d.style.display === 'block').length")
        assert anneaux == 5, anneaux

        # ── une nouvelle note de physique : la lecture la propose au groupe ──
        await pg.evaluate("n => { const l = JSON.parse(localStorage.getItem('florilege-ecrits-v1')); const { sujet, ...x } = n; l.push(x); localStorage.setItem('florilege-ecrits-v1', JSON.stringify(l)); }", NOUVELLE)
        await pg.evaluate(POSER, NOTES + [NOUVELLE])
        await pg.reload()
        await pg.wait_for_timeout(3000)
        await pg.evaluate("__essai.lenteur(0.15)")
        await pg.evaluate("document.getElementById('proposition').classList.remove('visible')")
        await lire(pg)
        lignes = await pg.evaluate(f"[...{CARTE}.querySelectorAll('button.ligne')].map(b => b.textContent)")
        assert lignes[0] == "✓ Physique fondamentale — 5 cartes · 1 pourraient y entrer", lignes
        await pg.click(".flora-bulle-fil button[data-choix='revoir:g1'] >> nth=-1")
        await pg.wait_for_timeout(300)
        rv = await pg.evaluate("__essai.revue()")
        assert rv["sorte"] == "groupe" and len(rv["page"]) == 1, rv
        barre = await pg.evaluate("document.getElementById('revue').textContent")
        assert "Pour « Physique fondamentale »" in barre and "✓ Garder ces 1, fin" in barre, barre
        await pg.click("#revue button[data-quoi=garder]")
        await pg.wait_for_function(f"(({CARTE}) || {{}}).textContent?.includes('✓ Physique fondamentale — 6 cartes')", timeout=8000)
        g = await pg.evaluate("JSON.parse(localStorage.getItem('florilege-groupes-amas-v1'))")
        assert len(g["groupes"][0]["cles"]) == 6, g
        # l'intruse renvoyée n'est jamais reproposée
        lignes = await pg.evaluate(f"[...{CARTE}.querySelectorAll('button.ligne')].map(b => b.textContent)")
        assert "pourraient" not in lignes[0], lignes

        # ── Copier l'analyse : le groupe en tête ──
        await pg.evaluate("window.__copie = ''; navigator.clipboard.writeText = t => { window.__copie = t; return Promise.resolve(); }")
        await pg.click(".flora-bulle-fil button.pied:has-text(\"Copier l'analyse\") >> nth=-1")
        await pg.wait_for_function("window.__copie.length > 0", timeout=5000)
        copie = await pg.evaluate("window.__copie")
        assert "\nGroupe gardé · Physique fondamentale · 6 cartes · 0 pourraient y entrer\n" in copie, copie
        assert "\nDans le reste :\n" in copie, copie

        # ── Fin sans rien garder : rien n'est gardé ──
        lignes = await pg.evaluate(f"[...{CARTE}.querySelectorAll('button.croix')].map(b => b.dataset.choix)")
        await pg.click(f".flora-bulle-fil button[data-choix='{lignes[0]}'] >> nth=-1")
        await pg.wait_for_timeout(300)
        assert await pg.evaluate("!!__essai.revue()")
        await pg.click("#revue button[data-quoi=fin]")
        await pg.wait_for_timeout(300)
        assert not await pg.evaluate("__essai.revue()")
        assert "rien n'est gardé" in await pg.evaluate("[...document.querySelectorAll('.flora-bulle-fil > li')].at(-1).textContent")
        assert len(json.loads(await pg.evaluate("localStorage.getItem('florilege-groupes-amas-v1')"))["groupes"]) == 1
        # la centrale est rentrée chez elle, derrière
        await pg.wait_for_function("!__essai.ballet().actif", timeout=8000)

        # ── Nettoyer le groupe : ses cartes, les moins proches d'abord ; celle qu'on lance en sort ──
        if not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"):
            await pg.click("#flora")
            await pg.wait_for_timeout(250)
        # demandée en mots, sans ⋯ : la lecture, ses groupes en tête ; puis le menu d'un groupe
        avant = await pg.evaluate("document.querySelectorAll('.flora-bulle-fil > li').length")
        await pg.fill("#texte", "Passe en revue mes groupes")
        await pg.click("#poser")
        await pg.wait_for_function(f"[...document.querySelectorAll('.flora-bulle-fil > li')].slice({avant}).some(li => /Tes groupes/.test(li.textContent))", timeout=15000)
        await pg.fill("#texte", "revois physique fondamentale")
        await pg.click("#poser")
        await pg.wait_for_timeout(400)
        menu = await pg.evaluate("[...document.querySelectorAll('.flora-bulle-fil > li')].at(-1).textContent")
        assert "Physique fondamentale" in menu and "Nettoyer" in menu, menu
        await pg.click(".flora-bulle-fil button[data-choix=nettoyer] >> nth=-1")
        await pg.wait_for_timeout(300)
        rv = await pg.evaluate("__essai.revue()")
        assert rv["sorte"] == "nettoyer" and rv["total"] == 6 and len(rv["page"]) == 5, rv
        assert rv["ordre"][1:] == sorted(rv["ordre"][1:]) and rv["ordre"][0] >= max(rv["ordre"]), rv["ordre"]   # la plus centrale, puis les moins proches
        barre = await pg.evaluate("document.getElementById('revue').textContent")
        assert "Nettoyer « Physique fondamentale »" in barre and "✓ Ces 5 restent, fin" in barre, barre
        await pg.wait_for_timeout(3500)
        douteuse = rv["page"][0]
        await lancer(pg, cdp, douteuse)
        await pg.wait_for_timeout(400)
        barre = await pg.evaluate("document.getElementById('revue').textContent")
        assert "1 sortie" in barre and "✓ Ces 4 restent, fin" in barre, barre
        await pg.click("#revue button[data-quoi=garder]")
        await pg.wait_for_function(f"(({CARTE}) || {{}}).textContent?.includes('✓ Physique fondamentale — 5 cartes')", timeout=8000)
        g = await pg.evaluate("JSON.parse(localStorage.getItem('florilege-groupes-amas-v1'))")
        assert len(g["groupes"][0]["cles"]) == 5 and len(g["groupes"][0]["exclues"]) == 2, g
        assert "cartes en sortent" in await pg.evaluate("document.querySelector('.flora-bulle-fil').textContent")
        await pg.wait_for_function("!__essai.ballet().actif", timeout=8000)

        # ── un centre d'intérêt : on le nomme à Flora, les plus proches viennent d'abord ──
        if not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"):
            await pg.click("#flora")
            await pg.wait_for_timeout(250)
        await pg.fill("#texte", "Centre d'intérêt : le jardin")
        await pg.click("#poser")
        await pg.wait_for_function("!!__essai.revue()", timeout=8000)
        assert demandes and demandes[-1] == ["Centre d'intérêt : le jardin"][0:0] + ["le jardin"], demandes
        rv = await pg.evaluate("__essai.revue()")
        # seules celles qui ressortent du fond de leur sorte : les six notes du potager, pas
        # d'autres pour faire le compte
        assert rv["sorte"] == "groupe" and rv["nom"] == "le jardin" and rv["total"] == 6, rv
        assert rv["ordre"] == sorted(rv["ordre"], reverse=True), rv["ordre"]   # les plus proches d'abord
        assert all(e is not None and e >= 2 for e in rv["ecarts"]), rv["ecarts"]
        notes = await pg.evaluate("__essai.notes()")
        jardin = {n["i"] for n in notes if "otager" in n["texte"]}
        assert rv["i0"] in jardin and set(rv["page"]) <= jardin and len(rv["page"]) == 5, (rv, jardin)
        barre = await pg.evaluate("document.getElementById('revue').textContent")
        assert "Pour « le jardin »" in barre and "✓ Garder ces 6, fin" in barre, barre
        await pg.wait_for_timeout(3500)
        await pg.screenshot(path=str(SORTIE / "4-centre.png"))
        # gardée : la page affine le centre ; plus rien ne ressort, la revue finit
        await pg.click("#revue button[data-quoi=garder]")
        await pg.wait_for_function(f"(({CARTE}) || {{}}).textContent?.includes('✓ le jardin — 6 cartes')", timeout=8000)
        assert not await pg.evaluate("__essai.revue()")
        g = await pg.evaluate("JSON.parse(localStorage.getItem('florilege-groupes-amas-v1'))")
        jg = next(x for x in g["groupes"] if x["nom"] == "le jardin")
        assert len(jg["cles"]) == 6 and jg["seuil"] is not None and jg["requete"], jg
        # seules les vues y sont entrées : rien d'autre que le potager
        lignes = await pg.evaluate(f"[...{CARTE}.querySelectorAll('button.ligne')].map(b => b.textContent)")
        assert any(x.startswith("✓ le jardin — 6 cartes") for x in lignes), lignes
        # le même nom, une autre fois : pas de nouvelle question au service, on revoit le groupe
        n = len(demandes)
        if not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"):
            await pg.click("#flora")
            await pg.wait_for_timeout(250)
        await pg.fill("#texte", "centre d'intérêt le jardin")
        await pg.click("#poser")
        await pg.wait_for_timeout(1500)
        assert len(demandes) == n
        assert len(json.loads(await pg.evaluate("localStorage.getItem('florilege-groupes-amas-v1')"))["groupes"]) == 2
        if await pg.evaluate("!!__essai.revue()"):
            await pg.click("#revue button[data-quoi=fin]")
            await pg.wait_for_timeout(1500)

        # ── effacer un groupe (avec confirmation) : ses cartes redeviennent libres ──
        if not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"):
            await pg.click("#flora")
            await pg.wait_for_timeout(250)
        await pg.click(".flora-bulle-fil button.ligne:has-text('le jardin') >> nth=-1")
        await pg.wait_for_timeout(300)
        await pg.click(".flora-bulle-fil button[data-choix=effacer] >> nth=-1")
        await pg.wait_for_timeout(300)
        assert "Effacer « le jardin » ?" in await pg.evaluate("[...document.querySelectorAll('.flora-bulle-fil > li')].at(-1).textContent")
        assert len(json.loads(await pg.evaluate("localStorage.getItem('florilege-groupes-amas-v1')"))["groupes"]) == 2
        await pg.click(".flora-bulle-fil button[data-choix=effacer] >> nth=-1")
        await pg.wait_for_function("JSON.parse(localStorage.getItem('florilege-groupes-amas-v1')).groupes.length === 1", timeout=5000)
        await pg.wait_for_function(f"!(({CARTE}) || {{}}).textContent?.includes('✓ le jardin')", timeout=8000)

        # ── par lots (de 8 sens ici ; Perig, 12 déc. : « Si je clique Revoir, il se passe rien.
        # Si je clique à nouveau, je vois les anciens ») : un groupe fait de cartes plus anciennes ;
        # Revoir ne fait venir que le lot qu'on lit, et la grille s'y tient ; la carte de lecture
        # d'avant un rechargement, touchée, agit du premier coup ──
        await pg.evaluate("""async notes => {
          const e = await import('./vecteurs-elements.js?v=20261209-7');
          const ph = notes.filter(n => n.sujet === 'physique').slice(2, 5);
          const cles = ph.map(n => e.cleEcrit(e.texteEcrit(n.texte, '')));
          localStorage.setItem('florilege-groupes-amas-v1', JSON.stringify({ groupes: [{ id: 7, nom: 'Physique ancienne', cles, liens: [], exclues: [], centre: [], seuil: 0.5, quand: 1 }] }));
          localStorage.removeItem('florilege-lecture-recente-v1');
        }""", NOTES)
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit&lot-essai=8")
        await pg.wait_for_timeout(3000)
        await pg.evaluate("__essai.lenteur(0.15); document.getElementById('proposition').classList.remove('visible')")
        await lire(pg)
        lignes = await pg.evaluate(f"[...{CARTE}.querySelectorAll('button')].map(b => [b.dataset.choix, b.textContent])")
        ligne = next(t for c, t in lignes if c == "aller:g7")
        assert "2 pourraient y entrer" in ligne and "dans les périodes d'avant" in ligne, ligne
        await pg.click(".flora-bulle-fil button[data-choix='revoir:g7'] >> nth=-1")
        await pg.wait_for_function("!!__essai.revue()", timeout=5000)
        r = await pg.evaluate("__essai.revue()")
        assert r["lot0"] == 0 and r["lots"] == [0] and r["total"] == 2, r   # la meilleure candidate accueille : le groupe n'a rien dans ce lot
        await pg.click("#revue button[data-quoi=fin]")
        await pg.wait_for_timeout(500)
        await pg.reload()
        await pg.wait_for_timeout(3000)
        await pg.click("#flora")
        await pg.wait_for_timeout(250)
        await pg.click(".flora-bulle-fil button[data-choix='revoir:g7'] >> nth=-1")
        await pg.wait_for_function("!!__essai.revue()", timeout=10000)
        assert (await pg.evaluate("__essai.revue()"))["lots"] == [0]
        await pg.click("#revue button[data-quoi=fin]")
        await pg.wait_for_timeout(800)
        # la lecture relue : l'ancienne carte n'a plus de boutons, seule la nouvelle en a
        assert await pg.eval_on_selector_all(".flora-bulle-fil button[data-choix='revoir:g7']", "l => l.length") == 1

        assert not erreurs, erreurs
        await b.close()
    print("revue des amas : revoir, toucher une carte, lancer l'intruse, garder page par page, le nom, "
          "le menu d'un groupe, proposer et prendre ce qui peut y entrer, copier, fin, nettoyer, effacer ; "
          "la grille devant ; un centre d'intérêt nommé : ok")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
