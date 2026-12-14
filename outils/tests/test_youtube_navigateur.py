#!/usr/bin/env python3
"""Essai de « ce que vaut une vidéo » dans la bulle seule, sans YouTube ni IA.

Le titre d'une vidéo inventée, entouré au lasso de la pastille dans l'application de
YouTube (pont Android simulé : prendreEcran, et chercher qui répond avec des réponses
inventées de la forme de celles de YouTube) : une seule carte, rien ne part seul ; au geste
« Ce que vaut la vidéo », Flora cherche la vidéo, lit ses infos et sa transcription, les
montre, et une fausse IA (OpenRouter détourné) dit ce qu'elle vaut ; puis La transcription, Planter, Regarder. Ensuite : l'application trop ancienne
(pas de chercher), et un titre introuvable (les plus proches). Captures dans /tmp/youtube/.

Usage : python3 outils/tests/test_youtube_navigateur.py [chemin de Chrome]
"""

import asyncio
import json
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/youtube")

ID = "bbbbbbbbbbb"
RECHERCHE = {"contents": {"sectionListRenderer": {"contents": [{"itemSectionRenderer": {"contents": [
    {"videoRenderer": {"videoId": "aaaaaaaaaaa", "title": {"runs": [{"text": "Les mésanges du matin"}]},
                       "ownerText": {"runs": [{"text": "Autre Chaîne"}]}}},
    {"videoRenderer": {"videoId": ID, "title": {"runs": [{"text": "Pourquoi les mésanges chantent"}]},
                       "ownerText": {"runs": [{"text": "Chaîne Inventée"}]}, "viewCountText": {"simpleText": "4 512 vues"}}},
]}}]}}}
PLAYER = {"playabilityStatus": {"status": "OK"},
          "videoDetails": {"videoId": ID, "title": "Pourquoi les mésanges chantent", "author": "Chaîne Inventée",
                           "lengthSeconds": "723", "viewCount": "4512", "shortDescription": "Une description inventée."},
          "captions": {"playerCaptionsTracklistRenderer": {"captionTracks": [
              {"baseUrl": f"https://www.youtube.com/api/timedtext?v={ID}&lang=fr&fmt=srv3", "languageCode": "fr",
               "name": {"simpleText": "Français"}}]}}}
XML = ('<?xml version="1.0" encoding="utf-8" ?><transcript>'
       '<text start="0.5" dur="2">Bonjour et bienvenue</text>'
       '<text start="3" dur="2">les mésanges chantent pour dire où elles vivent</text>'
       '<text start="250" dur="2">à l&#39;aube surtout</text></transcript>')


def pont(recherche=True, avec_chercher=True, transcription=True, lasso=None):
    """Le pont Android simulé : le lasso (une fois), et chercher qui répond comme YouTube."""
    reponses = {"/youtubei/v1/search": RECHERCHE if recherche else {"contents": {"sectionListRenderer": {"contents": [{
                    "itemSectionRenderer": {"contents": [{"videoRenderer": {"videoId": "ccccccccccc",
                        "title": {"runs": [{"text": "Les volcans d'Islande"}]}, "ownerText": {"runs": [{"text": "Une Autre"}]}}}]}}]}}},
                "/youtubei/v1/player": PLAYER, "/api/timedtext": XML if transcription else ""}
    lasso = lasso or {"lasso": True, "app": "YouTube",
             "texte": "12:03\nPourquoi les mésanges chantent\nChaîne Inventée • 4,5 k vues • il y a 2 semaines\nPlus d'options"}
    chercher = """, chercher: (id, url, corps, entetes) => {
        window.__demandes.push({ url, corps, entetes });
        let r = { statut: 404, texte: '' };
        for (const [motif, rep] of Object.entries(window.__reponses))
          if (url.includes(motif)) r = { statut: 200, url, texte: typeof rep === 'string' ? rep : JSON.stringify(rep) };
        setTimeout(() => window.florilegeChercher(id, r), 30);
      }""" if avec_chercher else ""
    return f"""window.__demandes = []; window.__reponses = {json.dumps(reponses)};
    window.__ecran = {json.dumps(json.dumps(lasso))};
    window.FloraBulle = {{ prendreEcran: () => {{ const r = window.__ecran; window.__ecran = null; return r; }},
      pressePapiers: () => ''{chercher} }};"""


async def demander(pg, plus=False):
    """Le lasso donne une seule carte ; la vidéo ne se lit que sur le geste « Ce que vaut la vidéo »
    (en tête de la rangée quand la page dit YouTube, derrière ⋯ pour un titre seul)."""
    carte = ".flora-bulle-fil > li.passage:last-child"
    await pg.wait_for_selector(carte + " button[data-choix=demander]")
    if plus:
        await pg.click(carte + " button[data-choix=plus]")
    await pg.click(carte + " button[data-choix=video]")


def dernier(pg, sel=".flora-bulle-fil > li"):
    return pg.eval_on_selector_all(sel, "l => l.length ? l.at(-1).textContent : ''")


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME)
        ctx = await b.new_context(viewport={"width": 360, "height": 640}, device_scale_factor=2, has_touch=True)
        recus = []

        async def chat(route):
            corps = json.loads(route.request.post_data or "{}")
            recus.append(corps.get("messages", []))
            rep = ("Elle dit seulement que les mésanges chantent pour dire où elles vivent. "
                   "Le titre promet plus qu'elle ne donne ; le passage utile est à 4:10.")
            await route.fulfill(json={"choices": [{"message": {"content": rep}}]})
        await ctx.route("https://openrouter.ai/api/v1/chat/completions", chat)
        regardee = []

        async def yt(route):
            regardee.append(route.request.url)
            await route.fulfill(body="<html>YouTube (inventé)</html>", content_type="text/html")
        await ctx.route("https://www.youtube.com/**", yt)
        erreurs = []

        # ── avec la clé : la vidéo lue, puis ce qu'elle vaut ──
        pg = await ctx.new_page()
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.add_init_script("localStorage.setItem('florilege-flora-cle-openrouter', 'sk-or-v1-essai');"
                                 "localStorage.removeItem('florilege-flora-bulle-fil');" + pont())
        await pg.goto(f"http://127.0.0.1:{port}/app/bulle.html")
        await pg.wait_for_selector(".flora-bulle-fil > li.passage button[data-choix=video]")
        assert await pg.locator(".flora-bulle-fil > li").count() == 1, "le lasso donne une seule carte"
        assert await pg.evaluate("window.__demandes.length") == 0 and not regardee, "rien ne part seul"
        assert await pg.locator(".flora-bulle-fil > li.passage button").first.text_content() == "Ce que vaut la vidéo", "en tête de la rangée"
        await demander(pg)
        await pg.wait_for_function("() => [...document.querySelectorAll('.flora-bulle-fil > li')].some(l => l.textContent.includes('promet'))",
                                   timeout=10000)
        fil = await pg.eval_on_selector_all(".flora-bulle-fil > li", "l => l.map(x => x.textContent)")
        assert any("Je cherche « Pourquoi les mésanges chantent »" in f for f in fil), fil
        carte = next(f for f in fil if f.startswith("▶"))
        assert "Pourquoi les mésanges chantent" in carte and "Chaîne Inventée · 12 min · 4" in carte, carte
        assert "Transcription : 14 mots (fr)" in carte, carte
        demandes = await pg.evaluate("window.__demandes.map(d => d.url)")
        assert [d.split("?")[0] for d in demandes] == [
            "https://www.youtube.com/youtubei/v1/search", "https://www.youtube.com/youtubei/v1/player",
            "https://www.youtube.com/api/timedtext"], demandes
        assert "fmt=" not in demandes[2], demandes
        # ce que la fausse IA a reçu : la consigne, et la transcription comme page regardée
        dit = recus[-1][-1]["content"]
        assert "tient-elle la promesse de son titre" in dit, dit
        assert "Vidéo YouTube : « Pourquoi les mésanges chantent »" in dit and "[4:10] à l'aube surtout" in dit, dit
        boutons = await pg.eval_on_selector_all(".flora-bulle-fil > li.choix button[data-choix]", "l => l.map(x => x.dataset.choix)")
        assert boutons[-4:] == ["regarder", "transcription", "planter", "laisser"], boutons
        await pg.screenshot(path=str(SORTIE / "1-ce-quelle-vaut.png"))

        await pg.eval_on_selector_all("button[data-choix=transcription]", "l => l.at(-1).click()")
        await pg.wait_for_timeout(200)
        await pg.click("li.page .flora-page-tete")
        corps = await pg.inner_text("li.page .flora-page-corps")
        assert corps.startswith("[0:00] Bonjour et bienvenue") and "[4:10] à l'aube surtout" in corps, corps
        # la carte de la vidéo reste ouverte : on lit, puis on décide
        boutons = await pg.eval_on_selector_all(".flora-bulle-fil > li.choix button[data-choix]", "l => l.map(x => x.dataset.choix)")
        assert boutons == ["regarder", "planter", "laisser"], boutons

        await pg.eval_on_selector_all("button[data-choix=planter]", "l => l.at(-1).click()")
        await pg.wait_for_timeout(200)
        ecrits = await pg.evaluate("JSON.parse(localStorage.getItem('florilege-ecrits-v1')).map(e => e.texte)")
        assert (f"▶ Pourquoi les mésanges chantent — Chaîne Inventée (12 min)\nhttps://www.youtube.com/watch?v={ID}\n\n"
                "Flora : Elle dit seulement que les mésanges chantent pour dire où elles vivent. "
                "Le titre promet plus qu'elle ne donne ; le passage utile est à 4:10.") in ecrits, ecrits
        boutons = await pg.eval_on_selector_all(".flora-bulle-fil > li.choix button[data-choix]", "l => l.map(x => x.dataset.choix)")
        assert boutons == ["regarder", "laisser"], boutons
        await pg.screenshot(path=str(SORTIE / "2-transcription-plantee.png"))

        await pg.eval_on_selector_all("button[data-choix=regarder]", "l => l.at(-1).click()")
        await pg.wait_for_timeout(500)
        assert regardee and regardee[-1].startswith(f"https://www.youtube.com/watch?v={ID}"), regardee
        assert not erreurs, erreurs
        await pg.close()

        # ── sans clé : la vidéo lue, et la note ; personne ne la juge ──
        n = len(recus)
        sc = await ctx.new_page()
        sc.on("pageerror", lambda e: erreurs.append(str(e)))
        await sc.add_init_script("localStorage.removeItem('florilege-flora-cle-openrouter');"
                                 "localStorage.removeItem('florilege-flora-bulle-fil');" + pont())
        await sc.goto(f"http://127.0.0.1:{port}/app/bulle.html")
        await demander(sc)
        await sc.wait_for_function("() => [...document.querySelectorAll('.flora-bulle-fil > li')].some(l => l.textContent.startsWith('▶'))",
                                   timeout=10000)
        await sc.wait_for_timeout(300)
        assert "Avec une clé" in await dernier(sc), await dernier(sc)
        assert len(recus) == n
        await sc.close()

        # ── avec la clé, mais sans transcription : Flora ne juge pas (elle inventerait), elle dit ce qu'elle a essayé ──
        st = await ctx.new_page()
        st.on("pageerror", lambda e: erreurs.append(str(e)))
        await st.add_init_script("localStorage.setItem('florilege-flora-cle-openrouter', 'sk-or-v1-essai');"
                                 "localStorage.removeItem('florilege-flora-bulle-fil');" + pont(transcription=False))
        await st.goto(f"http://127.0.0.1:{port}/app/bulle.html")
        await demander(st)
        await st.wait_for_function("() => [...document.querySelectorAll('.flora-bulle-fil > li')].some(l => l.textContent.startsWith('▶'))",
                                   timeout=10000)
        await st.wait_for_timeout(800)
        carte = await dernier(st)
        assert "Pas de transcription : je ne te dis pas ce qu'elle vaut, je l'inventerais." in carte, carte
        assert "(Essais : android : 1 piste, vide · vr : 1 piste, vide · ios : 1 piste, vide · tv : 1 piste, vide · page : réponse 404.)" in carte, carte
        assert len(recus) == n, "pas d'IA sans transcription"
        boutons = await st.eval_on_selector_all(".flora-bulle-fil > li.choix button[data-choix]", "l => l.map(x => x.dataset.choix)")
        assert boutons == ["regarder", "description", "planter", "laisser"], boutons
        await st.screenshot(path=str(SORTIE / "4-sans-transcription.png"))
        await st.eval_on_selector_all("button[data-choix=description]", "l => l.at(-1).click()")
        await st.wait_for_timeout(200)
        await st.click("li.page .flora-page-tete")
        assert "Une description inventée." in await st.inner_text("li.page .flora-page-corps")
        await st.eval_on_selector_all("button[data-choix=planter]", "l => l.at(-1).click()")
        await st.wait_for_timeout(200)
        ecrits = await st.evaluate("JSON.parse(localStorage.getItem('florilege-ecrits-v1')).map(e => e.texte)")
        assert ecrits[-1] == f"▶ Pourquoi les mésanges chantent — Chaîne Inventée (12 min)\nhttps://www.youtube.com/watch?v={ID}", ecrits[-1]
        await st.close()

        # ── un titre seul, dans un navigateur : rien ne dit YouTube ; le bouton sous le lasso ──
        nav = await ctx.new_page()
        nav.on("pageerror", lambda e: erreurs.append(str(e)))
        await nav.add_init_script("localStorage.removeItem('florilege-flora-cle-openrouter');localStorage.removeItem('florilege-flora-bulle-fil');"
                                  + pont(lasso={"lasso": True, "app": "Chrome", "texte": "Pourquoi les mésanges chantent"}))
        await nav.goto(f"http://127.0.0.1:{port}/app/bulle.html")
        await nav.wait_for_timeout(800)
        assert await nav.evaluate("window.__demandes.length") == 0, "pas reconnue : rien cherché d'office"
        assert await nav.locator(".flora-bulle-fil > li.passage button[data-choix=video]").count() == 0, "derrière ⋯, pas dans la rangée"
        await demander(nav, plus=True)
        await nav.wait_for_function("() => [...document.querySelectorAll('.flora-bulle-fil > li')].some(l => l.textContent.startsWith('▶'))", timeout=10000)
        await nav.close()
        # des vues et une date dans le lasso d'un navigateur : reconnue d'office
        vu = await ctx.new_page()
        vu.on("pageerror", lambda e: erreurs.append(str(e)))
        await vu.add_init_script("localStorage.removeItem('florilege-flora-cle-openrouter');localStorage.removeItem('florilege-flora-bulle-fil');"
                                 + pont(lasso={"lasso": True, "app": "Chrome", "texte": "Pourquoi les mésanges chantent\nChaîne Inventée · 4,5 k vues · il y a 2 ans"}))
        await vu.goto(f"http://127.0.0.1:{port}/app/bulle.html")
        await vu.wait_for_selector(".flora-bulle-fil > li.passage button[data-choix=video]")
        assert await vu.evaluate("window.__demandes.length") == 0, "reconnue, mais rien ne part seul"
        await demander(vu)
        await vu.wait_for_function("() => [...document.querySelectorAll('.flora-bulle-fil > li')].some(l => l.textContent.startsWith('▶'))", timeout=10000)
        await vu.close()

        # ── l'application trop ancienne : pas de chercher ──
        vieux = await ctx.new_page()
        vieux.on("pageerror", lambda e: erreurs.append(str(e)))
        await vieux.add_init_script("localStorage.removeItem('florilege-flora-bulle-fil');" + pont(avec_chercher=False))
        await vieux.goto(f"http://127.0.0.1:{port}/app/bulle.html")
        await demander(vieux)
        await vieux.wait_for_timeout(1000)
        assert "il me faut la nouvelle application" in await dernier(vieux), await dernier(vieux)
        await vieux.close()

        # ── un titre que la recherche ne retrouve pas : les plus proches ──
        loin = await ctx.new_page()
        loin.on("pageerror", lambda e: erreurs.append(str(e)))
        await loin.add_init_script("localStorage.removeItem('florilege-flora-bulle-fil');" + pont(recherche=False))
        await loin.goto(f"http://127.0.0.1:{port}/app/bulle.html")
        await demander(loin)
        await loin.wait_for_timeout(1000)
        d = await dernier(loin)
        assert "Je ne retrouve pas de vidéo qui porte ce titre (« Pourquoi les mésanges chantent »)" in d and "Les volcans d'Islande" in d, d
        await loin.screenshot(path=str(SORTIE / "3-introuvable.png"))
        await loin.close()

        assert not erreurs, erreurs
        await b.close()
    print("youtube (navigateur) : lasso (une carte, rien ne part seul), le geste, recherche, lecteur, transcription, ce qu'elle vaut, planter, regarder, sans clé, sans transcription, titre seul dans un navigateur, vieille application, introuvable : bon")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
