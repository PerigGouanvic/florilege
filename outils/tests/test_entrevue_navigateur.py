#!/usr/bin/env python3
"""L'entrevue d'accueil dans la page, sans réseau.

300 conversations inventées en cinq familles ; un faux OpenRouter rend des
vecteurs par famille et les réponses de Flora. On vectorise tout ; Flora
regroupe, nomme, ouvre l'entrevue (« ta vie semble s'organiser en … grands
groupes ») ; on lui répond ; elle propose l'ordre ; on accepte ; les
conversations prennent leur place en X, de gauche à droite dans l'ordre choisi.
Captures dans /tmp/entrevue/.

Usage : python3 outils/tests/test_entrevue_navigateur.py [chemin de Chrome]
"""

import asyncio
import json
import random
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/entrevue")
FAMILLES = ["jardin", "musique", "voyage", "cuisine", "lecture"]
FICHIER = json.dumps({"format": "florilege-conversations-1", "source": "sourcefictive", "conversations": [
    {"uuid": f"u{i:03d}", "t": 1700000000000 + i * 3600000, "titre": f"{FAMILLES[i % 5]} : question {i}", "question": f"{FAMILLES[i % 5]} {i}", "verso": "réponse", "n": 2}
    for i in range(300)]})
rnd = random.Random(3)
AXES = {f: [rnd.random() - 0.5 for _ in range(1024)] for f in FAMILLES}


def vecteur(texte):
    f = next(x for x in FAMILLES if texte.startswith(x))
    return [x + (rnd.random() - 0.5) * 0.3 for x in AXES[f]]


PAS = 0.45 * 1.12   # un couloir, dans l'espace


async def deplacer_a_la_main(pg, port):
    """Le déplacement en X à la main : appui long, glisser de côté ; sans aimant (13 déc.)."""
    cdp = await pg.context.new_cdp_session(pg)
    uuid = "u150"
    ind = lambda: pg.evaluate("u => __essai.conversations().find(c => c.uuid === u).i", uuid)
    i = await ind()

    async def cadrer():
        await pg.evaluate("i => __essai.cadrer(i, 0.05)", i)
        await pg.wait_for_timeout(900)
        r = await pg.evaluate("i => __essai.rect(i)", i)
        return r["x"] + r["w"] / 2, r["y"] + r["h"] / 2, r["w"] * 1.12   # pixels par couloir

    async def glisser(x0, y0, dx, appui=0, pas=12, tenir=None):
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x0, "y": y0, "id": 7}]})
        await pg.wait_for_timeout(appui or 30)
        for k in range(1, pas + 1):
            await cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x0 + dx * k / pas, "y": y0 + 3 * k / pas, "id": 7}]})
            await pg.wait_for_timeout(30)
        pendant = await pg.evaluate("i => __essai.spica(i)", i)
        if tenir: await tenir()
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        await pg.wait_for_timeout(400)
        return pendant

    s0 = await pg.evaluate("i => __essai.spica(i)", i)
    assert s0["x"] == s0["xMaison"], s0
    cx, cy, pc = await cadrer()
    # un appui long la saisit ; deux couloirs de côté : elle suit le doigt, exactement (plus d'aimant)
    async def saisie_pendant():
        assert await pg.evaluate("__essai.saisie()") == i
    pendant = await glisser(cx, cy, 2 * pc, appui=650, tenir=saisie_pendant)
    assert await pg.evaluate("__essai.saisie()") == -1, "déplacée puis lâchée : plus saisie (22 déc.)"
    assert 1.7 * PAS < pendant["x"] - s0["x"] < 2.3 * PAS, (pendant["x"] - s0["x"]) / PAS
    assert pendant["y"] == s0["y"], "son heure ne bouge pas"
    s1 = await pg.evaluate("i => __essai.spica(i)", i)
    m = await pg.evaluate("__essai.mainsX()")
    assert len(m) == 1 and abs(list(m.values())[0]["c"] - 2) <= 0.5, ("lâchée à deux couloirs : elle y reste", m)
    assert abs((s1["x"] - s0["x"]) / PAS - 2) <= 0.5, (s1["x"] - s0["x"]) / PAS
    # reprise d'un nouvel appui long, huit couloirs à gauche en deux fois (loin du bord,
    # qui ferait défiler) : six couloirs à gauche de sa place
    for _ in range(2):
        cx, cy, pc = await cadrer()
        await pg.wait_for_timeout(200)
        await glisser(cx, cy, -4 * pc, appui=650)
    g = await pg.evaluate("__essai.glisseX()")
    assert g and not g["attachee"] and abs(g["couloirs"] + 6) < 1, g
    m = await pg.evaluate("__essai.mainsX()")
    assert len(m) == 1 and abs(list(m.values())[0]["c"] + 6) <= 1 and "s" in list(m.values())[0], m
    s2 = await pg.evaluate("i => __essai.spica(i)", i)
    assert abs((s2["x"] - s2["xMaison"]) / PAS + 6) <= 1.5, (s2["x"] - s2["xMaison"]) / PAS
    await pg.screenshot(path=str(SORTIE / "4-deplacee.png"))
    # la densité change : elle bouge avec le reste (son écart, en unités de sens, se resserre aussi)
    regler = "v => { const c = document.getElementById('densiteX'); c.value = v; c.dispatchEvent(new Event('input')); c.dispatchEvent(new Event('change')); }"
    await pg.evaluate(regler, 1)
    await pg.wait_for_timeout(500)
    s3 = await pg.evaluate("i => __essai.spica(i)", i)
    assert abs((s3["x"] - s3["xMaison"]) / PAS + 3) <= 1.5, (s3["x"] - s3["xMaison"]) / PAS
    await pg.evaluate(regler, 0)
    await pg.wait_for_timeout(500)
    # gardée dans le téléphone : à la réouverture, elle est où on l'a laissée
    await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit&conversations=1")
    await pg.wait_for_timeout(3000)
    i = await ind()
    s4 = await pg.evaluate("i => __essai.spica(i)", i)
    assert abs(s4["x"] - s2["x"]) < 1e-9, (s4, s2)
    # lâchée dans le couloir de sa place : elle y reprend sa place, placée par le sens
    cx, cy, pc = await cadrer()
    await glisser(cx, cy, 6 * pc, appui=650)
    g = await pg.evaluate("__essai.glisseX()")
    assert g["attachee"], g
    assert await pg.evaluate("__essai.mainsX()") == {}
    s5 = await pg.evaluate("i => __essai.spica(i)", i)
    assert s5["x"] == s0["x"] == s5["xMaison"], (s5, s0)
    # de près, une fenêtre : appui long sur son en-tête, puis le doigt tenu au bord droit,
    # la vue défile et l'emporte au-delà de l'écran
    await pg.evaluate("i => __essai.allerA(i)", i)
    await pg.wait_for_timeout(2500)
    f = next(x for x in await pg.evaluate("__essai.fenetres()") if x["i"] == i)["rect"]
    v0 = await pg.evaluate("__essai.vue()")
    s6 = await pg.evaluate("i => __essai.spica(i)", i)
    hx, hy = f["x"] + f["width"] / 2, f["y"] + 25 * f["height"] / 640
    await glisser(hx, hy, 400 - hx, appui=650, tenir=lambda: pg.wait_for_timeout(2500))
    assert await pg.evaluate("__essai.saisie()") == -1
    assert await pg.evaluate("document.querySelectorAll('.fenetre.lecture').length") == 0
    g2 = await pg.evaluate("__essai.glisseX()")
    assert g2 and not g2["attachee"] and g2["couloirs"] > 3, g2
    s7 = await pg.evaluate("i => __essai.spica(i)", i)
    v1 = await pg.evaluate("__essai.vue()")
    assert s7["y"] == s6["y"], "son heure ne bouge pas"
    assert v1["x"] - v0["x"] > 2 * PAS, (v0["x"], v1["x"])   # la vue a suivi
    assert len(await pg.evaluate("__essai.mainsX()")) == 1
    await pg.screenshot(path=str(SORTIE / "5-fenetre-emportee.png"))
    print("déplacement à la main : suit le doigt", round((pendant["x"] - s0["x"]) / PAS, 2), "couloir ; posée à", round(g["couloirs"], 1) if g else None)


async def videos_par_le_sens(pg, port):
    """Les vidéos TikTok : leurs versos vectorisés par Flora, puis placées par le sens."""
    videos = await pg.evaluate("__essai.videos()")
    assert videos, "des vidéos dans le jeu"
    # des versos inventés : deux vidéos sur trois en ont un, par famille ; une en erreur
    versos, famille = {}, {}
    for k, v in enumerate(videos):
        if k % 3 == 2:
            continue
        f = FAMILLES[k % 5]
        famille[v["id"]] = f
        versos[v["id"]] = {"description": f"{f} : vidéo {k}", "texte": f"{f} paroles {k}" if k % 2 else "", "resume": "inventé"}
    versos[videos[2]["id"]] = {"erreur": "Your IP address is blocked from accessing this post"}   # sans famille (k % 3 == 2)
    await pg.evaluate("""async d => { const g = await import('./garde-export.js?v=11'); await g.garder('versos-tiktok', { donnees: d }); }""", versos)
    await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit&conversations=1")
    await pg.wait_for_timeout(3000)
    bx = await pg.evaluate("__essai.bilanX()")
    assert not bx.get("videosSens"), "pas encore de vecteurs : les vidéos restent où elles étaient"
    # Flora le propose dans le fil ; on accepte, une fois pour le premier paquet, une fois pour le reste
    await pg.click("#flora"); await pg.wait_for_timeout(300)
    await pg.click(".flora-bulle-commandes summary"); await pg.click(".flora-bulle-commandes summary")
    # la proposition est une nouvelle (14 déc.) : elle entre dans le fil quand on touche la ligne
    await pg.locator(".flora-nouvelles").wait_for(state="visible", timeout=10000)
    await pg.click(".flora-nouvelles")
    carte = pg.locator(".flora-bulle-fil li.vecteurs", has_text="Tes vidéos TikTok").last
    await carte.locator("button[data-choix=continuer]").wait_for(timeout=10000)
    await carte.locator("button[data-choix=continuer]").click()
    fini = pg.locator(".flora-bulle-fil li.note", has_text="sont vectorisées")
    suite = pg.locator(".flora-bulle-fil li.vecteurs", has_text="Je continue").last
    for _ in range(100):
        if await fini.count():
            break
        if await suite.count() and await suite.locator("button[data-choix=continuer]").count():
            await suite.locator("button[data-choix=continuer]").click()
        await pg.wait_for_timeout(200)
    assert await fini.count(), await pg.text_content(".flora-bulle-fil")
    await pg.wait_for_timeout(1500)
    etat = "".join(c for c in await pg.text_content(".flora-videos-etat") if c not in " \u00a0\u202f")
    assert f"{len(famille)}sur{len(famille)}" in etat, etat
    bx = await pg.evaluate("__essai.bilanX()")
    assert bx["videosSens"] == len(famille) and bx["videosTemps"] == len(videos) - len(famille), bx
    apres = {v["id"]: v for v in await pg.evaluate("__essai.videos()")}
    conv = await pg.evaluate("__essai.conversations()")
    fam_conv = {c["uuid"]: json.loads(FICHIER)["conversations"][int(c["uuid"][1:])]["titre"].split(" ")[0] for c in conv}
    moy = lambda l: sum(l) / len(l)
    mv = {f: moy([apres[i]["x"] for i, ff in famille.items() if ff == f]) for f in FAMILLES}
    mc = {f: moy([c["x"] for c in conv if fam_conv[c["uuid"]] == f]) for f in FAMILLES}
    assert mv["musique"] < mv["jardin"] < mv["voyage"] < mv["lecture"], mv
    for f in FAMILLES:   # chaque famille de vidéos avec les conversations qui lui ressemblent
        proche = min(FAMILLES, key=lambda g: abs(mv[f] - mc[g]))
        assert proche == f or {proche, f} == {"jardin", "cuisine"}, (f, proche, mv, mc)
    assert all(apres[i]["z"] == 0 for i in famille), "plus de Z par faux thème"
    assert bx["loin"] is not None and bx["loin"] < 0.15 * len(famille), bx["loin"]   # des vidéos qui ressemblent : peu loin de tout
    print("vidéos par le sens :", {f: round(v, 1) for f, v in mv.items()}, "; par le temps :", bx["videosTemps"], "; loin :", bx["loin"])
    # une vidéo refusée par TikTok : ton verso, écrit au dos de sa carte, la place par le sens, sans rien demander
    refusee = videos[2]
    assert refusee["lien"] and f"/video/{refusee['id']}" in refusee["lien"], refusee
    await pg.evaluate("""async l => { const v = JSON.parse(localStorage.getItem('florilege-versos-v1') || '{}'); v[l] = { texte: 'lecture : un livre que j\\'aime', t: Date.now() };
      localStorage.setItem('florilege-versos-v1', JSON.stringify(v)); (await import('./flora-contrat.js')).emettre('flora:verso', { lien: l }); }""", refusee["lien"])
    await pg.wait_for_function(f"__essai.bilanX().videosSens === {len(famille) + 1}", timeout=15000)
    x0 = next(v for v in await pg.evaluate("__essai.videos()") if v["id"] == refusee["id"])["x"]
    assert abs(x0 - mc["lecture"]) < abs(x0 - mc["musique"]), (x0, mc)
    print("vidéo refusée, placée par ton verso :", round(x0, 1))
    await pg.click("#flora"); await pg.wait_for_timeout(300)
    await pg.screenshot(path=str(SORTIE / "6-videos.png"))


def evenements(debut, fin):
    """Un agenda inventé, par famille : des répétitions, des sans titre, une description en HTML."""
    l = []
    for k in range(debut, fin):
        f = FAMILLES[k % 5]
        e = {"id": f"e{k}", "titre": f"{f} : rendez-vous {k}", "debut": 1700000000000 + k * 4 * 3600000 + 1800000,
             "lieu": f"salle {k}" if k % 2 else "", "description": "", "invites": ["Alex Martin"], "journee": False, "agenda": "Perso", "agendaId": "4"}
        if k % 7 == 0:
            e["description"] = "<p>Apporter le cahier.<br>https://exemple.org/inscription quelquun@exemple.org</p>"
        e["fin"] = e["debut"] + 3600000
        l.append(e)
    return l


async def agenda_par_le_sens(pg, port):
    """L'agenda : Flora le vectorise (titre, lieu, description), puis il se place par le sens ;
    un événement qui arrive ensuite se vectorise de lui-même."""
    ev = evenements(0, 64)
    rep = [dict(ev[3], id=f"r{j}", debut=ev[3]["debut"] + (j + 1) * 86400000) for j in range(2)]   # il se répète
    for e in rep:
        e["fin"] = e["debut"] + 3600000
    vides = [dict(ev[10], id=f"v{j}", titre="(sans titre)", lieu="", description="", debut=ev[10]["debut"] + j * 600000) for j in range(2)]
    tous = ev + rep + vides
    tous.sort(key=lambda e: e["debut"])
    await pg.evaluate("d => localStorage.setItem('florilege-agenda-v1', JSON.stringify({ evenements: d, choisis: ['4'], ecartes: [], lu: Date.now() }))", tous)
    await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit&conversations=1")
    await pg.wait_for_timeout(3000)
    assert len(await pg.evaluate("__essai.agenda()")) == len(tous)
    bx = await pg.evaluate("__essai.bilanX()")
    assert not bx.get("agendaSens") and not bx.get("agendaTemps"), "pas encore de vecteurs : l'agenda reste où il était"
    await pg.click("#flora"); await pg.wait_for_timeout(300)
    await pg.click(".flora-bulle-commandes summary"); await pg.click(".flora-bulle-commandes summary")
    await pg.locator(".flora-nouvelles").wait_for(state="visible", timeout=10000)
    await pg.click(".flora-nouvelles")
    carte = pg.locator(".flora-bulle-fil li.vecteurs", has_text="Ton agenda a 64 événements différents").last
    await carte.locator("button[data-choix=continuer]").wait_for(timeout=10000)
    assert "pas les invités" in await carte.text_content()
    await carte.locator("button[data-choix=continuer]").click()
    fini = pg.locator(".flora-bulle-fil li.note", has_text="événements sont vectorisés")
    suite = pg.locator(".flora-bulle-fil li.vecteurs", has_text="Agenda :").filter(has_text="Je continue").last
    for _ in range(100):
        if await fini.count():
            break
        if await suite.count() and await suite.locator("button[data-choix=continuer]").count():
            await suite.locator("button[data-choix=continuer]").click()
        await pg.wait_for_timeout(200)
    assert await fini.count(), await pg.text_content(".flora-bulle-fil")
    await pg.wait_for_timeout(1500)
    etat = "".join(c for c in await pg.text_content(".flora-agenda-sens-etat") if c not in " \u00a0\u202f")
    assert "64sur64" in etat, etat
    bx = await pg.evaluate("__essai.bilanX()")
    assert bx["agendaSens"] == 66 and bx["agendaTemps"] == 2, bx   # les répétitions par le sens ; les sans titre par le temps
    assert bx["videosSens"] > 0, "les vidéos restent par le sens"
    cartes = await pg.evaluate("__essai.agenda()")
    fam = lambda c: c["titre"].split(" ")[0]
    moy = lambda l: sum(l) / len(l)
    ma = {f: moy([c["x"] for c in cartes if fam(c) == f]) for f in FAMILLES}
    assert ma["musique"] < ma["jardin"] < ma["voyage"] < ma["lecture"], ma
    assert all(c["z"] == 0 for c in cartes), "à plat"
    assert bx["loinAgenda"] is not None and bx["loinAgenda"] < 0.15 * 64, bx["loinAgenda"]
    print("agenda par le sens :", {f: round(v, 1) for f, v in ma.items()}, "; par le temps :", bx["agendaTemps"], "; loin :", bx["loinAgenda"])
    await pg.click("#flora"); await pg.wait_for_timeout(300)
    await pg.screenshot(path=str(SORTIE / "7-agenda.png"))
    # un événement arrive dans l'agenda : il se vectorise de lui-même, sans rien demander
    neuf = evenements(64, 65)[0]
    await pg.evaluate("e => { const g = JSON.parse(localStorage.getItem('florilege-agenda-v1')); g.evenements.push(e); localStorage.setItem('florilege-agenda-v1', JSON.stringify(g)); }", neuf)
    await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit&conversations=1")
    await pg.wait_for_function("__essai.bilanX() && __essai.bilanX().agendaSens === 67", timeout=10000)
    await pg.click("#flora"); await pg.wait_for_timeout(300)
    # (une carte repliée garde son texte entier sous sa ligne : on compte les cartes, pas les mots)
    assert await pg.locator(".flora-bulle-fil li.vecteurs", has_text="Ton agenda a").count() == 1, "rien demandé la seconde fois"
    await pg.click("#flora"); await pg.wait_for_timeout(300)


async def notes_par_le_sens(pg, port):
    """Les notes (écrites, partagées, fleurs) : Flora les vectorise, elles se placent par le sens ;
    les liens seuls restent par le temps et se comptent par site dans les Mesures ; un verso les place."""
    base = 1700000000000 + 1800000
    notes = [{"t": base + k * 9 * 3600000, "recu": base + k * 9 * 3600000, "texte": f"{FAMILLES[k % 5]} : une note rapide {k}"} for k in range(30)]
    notes[3]["texte"] = f"🌸 Fleur · 2023-11-15 10:00\n{FAMILLES[3]} : une fleur du développement"
    liens = [{"t": base + 5000 + k * 3600000, "recu": base, "partage": True, "texte": u} for k, u in enumerate([
        "https://www.instagram.com/reel/AbCdEf1/?igsh=essai", "https://www.instagram.com/p/AbCdEf2/", "https://www.youtube.com/watch?v=essai"])]
    await pg.evaluate("d => localStorage.setItem('florilege-ecrits-v1', JSON.stringify(d))", notes + liens)
    await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit&conversations=1")
    await pg.wait_for_timeout(3000)
    bx = await pg.evaluate("__essai.bilanX()")
    assert not bx.get("notesSens"), "pas encore de vecteurs : les notes restent où elles étaient"
    await pg.click("#flora"); await pg.wait_for_timeout(300)
    await pg.click(".flora-bulle-commandes summary"); await pg.click(".flora-bulle-commandes summary")
    await pg.locator(".flora-nouvelles").wait_for(state="visible", timeout=10000)
    await pg.click(".flora-nouvelles")
    carte = pg.locator(".flora-bulle-fil li.vecteurs", has_text="Tes notes et partages (30 avec du texte)").last
    await carte.locator("button[data-choix=continuer]").wait_for(timeout=10000)
    await carte.locator("button[data-choix=continuer]").click()
    fini = pg.locator(".flora-bulle-fil li.note", has_text="Notes : les 30 sont vectorisées")
    await fini.wait_for(timeout=15000)
    await pg.wait_for_timeout(1500)
    bx = await pg.evaluate("__essai.bilanX()")
    assert bx["notesSens"] == 30 and bx["notesTemps"] == 3, bx
    cartes = await pg.evaluate("__essai.notes()")
    fam = lambda c: next((f for f in FAMILLES if f in c["texte"]), None)
    moy = lambda l: sum(l) / len(l)
    mn = {f: moy([c["x"] for c in cartes if fam(c) == f]) for f in FAMILLES}
    assert mn["musique"] < mn["jardin"] < mn["voyage"] < mn["lecture"], mn
    # ce qui reste à part, dans les Mesures : les liens seuls, par site
    await pg.click("#flora"); await pg.wait_for_timeout(300)
    await pg.evaluate("document.getElementById('detail').click()"); await pg.wait_for_timeout(800)
    mesures = await pg.text_content("#mesures")
    ligne = next(l for l in mesures.split("\n") if l.startswith("pas encore par le sens"))
    assert "3 liens seuls (instagram.com 2, youtube.com 1)" in ligne, ligne
    print("notes par le sens :", {f: round(v, 1) for f, v in mn.items()}, ";", ligne)
    await pg.evaluate("document.getElementById('detail').click()")
    # un lien Instagram : son verso le place, de lui-même
    lien = "ecrit:" + str(liens[0]["t"])
    await pg.evaluate("l => __essai.garderVerso(l, 'musique : un concert filmé')", lien)
    await pg.wait_for_function("__essai.bilanX().notesSens === 31", timeout=15000)


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        usage = {"v": 1.0}
        noms_vus = {}

        async def cle(route):
            await route.fulfill(json={"data": {"usage": usage["v"]}})

        async def emb(route):
            d = json.loads(route.request.post_data)
            usage["v"] += 0.0001 * len(d["input"])
            await route.fulfill(json={"model": d["model"], "usage": {"prompt_tokens": 10 * len(d["input"])},
                                      "data": [{"index": i, "embedding": vecteur(t)} for i, t in enumerate(d["input"])]})

        async def chat(route):
            d = json.loads(route.request.post_data)
            sys_ = d["messages"][0]["content"]
            if "nom court" in sys_:
                # nommer : le groupe dont les titres commencent par la famille
                contenu = d["messages"][1]["content"]
                for bloc in contenu.split("Groupe ")[1:]:
                    n = bloc.split(" ")[0]
                    fam = next(f for f in FAMILLES if f"- {f}" in bloc)
                    noms_vus[fam] = int(n)
                rep = json.dumps({str(n): fam.capitalize() for fam, n in noms_vus.items()})
            elif "Musique" in d["messages"][-1]["content"]:
                o = [noms_vus["musique"], [noms_vus["jardin"], noms_vus["cuisine"]], noms_vus["voyage"], noms_vus["lecture"]]
                rep = f'Je place donc la musique à gauche.\nACTION ordonnerGroupes {{"ordre": {json.dumps(o)}}}'
            else:
                rep = "D'accord."
            await route.fulfill(json={"choices": [{"message": {"content": rep}}]})
        await ctx.route("https://openrouter.ai/api/v1/key", cle)
        await ctx.route("https://openrouter.ai/api/v1/embeddings", emb)
        await ctx.route("https://openrouter.ai/api/v1/chat/completions", chat)

        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_timeout(2000)
        await pg.evaluate("""async f => { const c = await import('./conversations.js?v=20261203-0500'); return c.ranger(f, 'essai.json'); }""", FICHIER)
        corps = "\n".join([json.dumps({"format": "florilege-corps-1"})] + [json.dumps({"uuid": c["uuid"], "tours": [["personne", c["titre"]], ["ia", c["titre"] + " : une réponse inventée, assez longue pour faire un passage."]]}) for c in json.loads(FICHIER)["conversations"]])
        await pg.evaluate("""async t => { const c = await import('./corps.js?v=20261205-2000'); return c.ranger(new Blob([t])); }""", corps)
        await pg.evaluate("localStorage.setItem('florilege-flora-cle-openrouter', 'sk-or-v1-essai')")
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit&conversations=1")
        await pg.wait_for_timeout(3000)
        avant = {c["uuid"]: c["x"] for c in await pg.evaluate("__essai.conversations()")}
        assert len(avant) == 300, len(avant)
        assert len(set(round(x) for x in avant.values())) <= 4, "avant : leur couloir à part"

        await pg.click("#flora"); await pg.wait_for_timeout(300)
        await pg.click(".flora-bulle-commandes summary"); await pg.click(".flora-bulle-commandes summary")
        await pg.wait_for_timeout(500)
        await pg.locator("#flora-vecteurs-lancer").scroll_into_view_if_needed()
        await pg.click("#flora-vecteurs-lancer")
        carte = pg.locator(".flora-bulle-fil li.vecteurs").last
        await carte.locator("button[data-choix=continuer]").wait_for(timeout=10000)
        await carte.locator("button[data-choix=continuer]").click()
        await pg.wait_for_function("document.querySelector('.flora-bulle-fil').textContent.includes('comment tu les organises')", timeout=20000)
        fil = await pg.text_content(".flora-bulle-fil")
        assert "300 conversations. Ta vie semble s'organiser en 5 grands groupes" in fil, fil[-600:]
        assert "Musique" in fil and "Lecture" in fil, fil[-600:]
        await pg.screenshot(path=str(SORTIE / "1-ouverture.png"))

        await pg.fill("#texte", "La Musique est mon fondement, puis le jardin, puis le voyage")
        await pg.click("#poser")
        prop = pg.locator(".flora-bulle-fil li.proposition").last
        await prop.wait_for(timeout=10000)
        assert "Musique" in await prop.text_content(), await prop.text_content()
        await pg.screenshot(path=str(SORTIE / "2-proposition.png"))
        await prop.locator("button[data-choix=accepte]").click()
        await pg.wait_for_timeout(1500)
        apres = await pg.evaluate("__essai.conversations()")
        x = {f: [c["x"] for c in apres if json.loads(FICHIER)["conversations"][int(c["uuid"][1:])]["titre"].startswith(f)] for f in FAMILLES}
        moy = {f: sum(v) / len(v) for f, v in x.items()}
        assert moy["musique"] < moy["jardin"] < moy["voyage"] < moy["lecture"], moy
        assert abs(moy["jardin"] - moy["cuisine"]) < 3, ("réunis : même place", moy)
        # par le sens (sens-x.js) : quatre places, aucune conversation laissée de côté, rien de tassé
        bx = await pg.evaluate("__essai.bilanX()")
        assert bx["places"] == 4 and bx["parSens"] == 300 and bx["parTemps"] == 0, bx
        assert bx["largeurConv"] > 20, bx
        print("bilan X :", {k: bx[k] for k in ("places", "douceur", "parUnite", "largeurConv")})
        g = await pg.evaluate("""async () => { const v = await import('./vecteurs.js?v=20261205-2000'); const g = await v.lireGroupes(); return [g.ordre, g.groupes.map(x => x.nom)]; }""")
        assert g[0] and len(g[0]) == 4 and isinstance(g[0][1], list), g
        await pg.click("#flora"); await pg.wait_for_timeout(400)
        await pg.screenshot(path=str(SORTIE / "3-places.png"))
        await deplacer_a_la_main(pg, port)
        await videos_par_le_sens(pg, port)
        await agenda_par_le_sens(pg, port)
        await notes_par_le_sens(pg, port)
        assert not erreurs, erreurs
        assert not (await pg.text_content("#erreur") or "").strip(), await pg.text_content("#erreur")
        await b.close()
    print("entrevue (navigateur) : ok", {f: round(v, 1) for f, v in moy.items()})


if __name__ == "__main__":
    s = servir()
    asyncio.run(essai(s.server_address[1]))
