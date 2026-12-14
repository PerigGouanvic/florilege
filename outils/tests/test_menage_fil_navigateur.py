#!/usr/bin/env python3
"""Le ménage du fil de Flora (14 déc.) : un geste, une réponse ; le reste, quand on le demande.

Dans la bulle seule (pont Android simulé, données inventées) :
1. un lasso de la pastille donne UNE carte (le passage replié en deux lignes, une rangée courte,
   ⋯) : pas de page repliée, pas de carte d'adresse, pas de pastilles de résultats autour de Flora ;
   Planter replie la carte (une ligne : le début, ce qui a été choisi), la toucher la rouvre ;
   un nouveau geste replie la carte encore en attente ; « Qu'est-ce que tu vois ? » : une carte aussi ;
2. ce que personne n'a demandé (une adresse copiée) attend derrière « N nouvelles › » : le « 1 » de la
   pastille ne bouge pas, une même adresse ne compte qu'une fois, toucher la ligne fait entrer les cartes ;
   les plantages, eux, restent dans le fil ;
3. la bulle seule qui se ferme replie ses cartes en attente.
Dans la page (fausse Flora) : fermer le fil replie une carte en attente, la toucher la rouvre, choix compris.

Usage : python3 outils/tests/test_menage_fil_navigateur.py
"""

import asyncio
import json
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

PONT = """window.__ecrans = []; window.__resultats = []; window.__presse = '';
window.FloraBulle = { prendreEcran: () => window.__ecrans.shift() || null, pressePapiers: () => window.__presse,
  resultats: j => window.__resultats.push(j), ouvrirFlorilege: () => {},
  plantages: () => { const r = window.__plantages || '[]'; window.__plantages = null; return r; } };"""
PLANTAGE = [{"t": 1765500000000, "genre": "exception", "ou": "dans le fil « pool-3-thread-1 »",
             "detail": "java.lang.IllegalStateException: essai inventé\n\tat org.florilege.Liseuse$1.onSuccess(Liseuse.java:449)",
             "appli": "20261211-2253", "android": 34}]
LASSO = {"lasso": True, "app": "Chrome", "url": "https://www.exemple.org/essai.html", "titre": "Un essai inventé",
         "texte": "Un paragraphe inventé, assez long pour tenir sur plusieurs lignes de la bulle, et qui dit des choses inventées sur les mésanges."}
LASSO2 = {"lasso": True, "app": "Notes", "texte": "Un autre passage inventé, pris dans une autre application."}
VU = {"lasso": True, "vu": True, "app": "Chrome", "url": "https://www.exemple.org/essai.html", "titre": "Un essai inventé",
      "texte": "Tout l'écran inventé : un titre, un paragraphe, un pied de page."}
FIL = ".flora-bulle-fil > li"
LIGNE = ".flora-nouvelles"


async def poser(pg, o):
    await pg.evaluate(f"window.__ecrans.push({json.dumps(json.dumps(o))}); document.dispatchEvent(new Event('visibilitychange'))")
    await pg.wait_for_timeout(500)


async def choix(pg, sel):
    return await pg.eval_on_selector_all(sel + " button", "l => l.map(b => b.dataset.choix)")


async def essai(port):
    erreurs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 360, "height": 640}, device_scale_factor=1, has_touch=True)

        # ── 1. un lasso : une seule carte ──
        pg = await ctx.new_page()
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.add_init_script("localStorage.clear();" + PONT)
        await pg.goto(f"http://127.0.0.1:{port}/app/bulle.html?pardessus=1")
        await pg.wait_for_timeout(1500)
        assert await pg.locator(FIL).count() == 1 and await pg.locator(".flora-bulle-fil li.vide").count() == 1
        await poser(pg, LASSO)
        assert await pg.locator(FIL).count() == 1, await pg.eval_on_selector_all(FIL, "l => l.map(x => x.className)")
        carte = pg.locator(f"{FIL}.passage")
        assert await carte.count() == 1, "une seule carte pour un lasso"
        assert await pg.locator(".flora-bulle-fil li.page, .flora-bulle-fil li.adresse").count() == 0, "ni page repliée ni carte d'adresse"
        assert await pg.evaluate("window.__resultats.length") == 0, "pas de pastilles de résultats sans demande"
        assert "Voici ce que j'ai lu dans ton lasso (Chrome)" in await carte.text_content()
        assert await pg.eval_on_selector(".flora-passage-texte", "e => getComputedStyle(e).webkitLineClamp") == "5", "le passage en bref : quelques lignes"
        assert await choix(pg, f"{FIL}.passage .flora-lasso-choix:not(.plus)") == ["demander", "planter", "plus"]
        # ⋯ : le reste, derrière
        await carte.locator("button[data-choix=plus]").click()
        assert await choix(pg, f"{FIL}.passage .flora-lasso-choix.plus") == ["resonance", "video", "page", "copier"]
        # le toucher déplie le passage
        await carte.locator(".flora-passage-texte").click()
        assert await pg.eval_on_selector(".flora-passage-texte", "e => e.classList.contains('deplie')")
        assert await pg.locator(f"{FIL}.passage .flora-lasso-choix.plus").count() == 1, "⋯ reste ouvert après avoir déplié"
        await pg.screenshot(path="/tmp/menage-1-une-carte.png")

        # Planter : le passage avec sa source ; la carte se replie sur ce qu'on a choisi
        await carte.locator("button[data-choix=planter]").click()
        await pg.wait_for_timeout(300)
        ecrits = await pg.evaluate("JSON.parse(localStorage.getItem('florilege-ecrits-v1')).map(e => e.texte)")
        assert ecrits and ecrits[-1].startswith("Un paragraphe inventé") and "— « Un essai inventé », Chrome\nhttps://www.exemple.org/essai.html" in ecrits[-1], ecrits
        assert await carte.evaluate("e => e.classList.contains('plie')"), "répondue : elle se replie"
        assert await carte.locator(".flora-pli-ligne .choisi").text_content() == "Planter"
        assert (await carte.locator(".flora-pli-ligne .debut").text_content()).startswith("Passage : « Un paragraphe inventé")
        assert not await carte.locator(".flora-passage-texte").is_visible(), "repliée : une ligne"
        # la toucher la rouvre ; Planter a été fait, il ne reste que le reste
        await carte.locator(".flora-pli-ligne").click()
        assert not await carte.evaluate("e => e.classList.contains('plie')")
        assert await carte.locator(".flora-passage-texte").is_visible()
        assert await choix(pg, f"{FIL}.passage .flora-lasso-choix:not(.plus)") == ["demander"]

        # un nouveau geste : la carte rouverte se replie, la nouvelle reste ouverte
        await poser(pg, LASSO2)
        cartes = pg.locator(f"{FIL}.passage")
        assert await cartes.count() == 2
        assert await cartes.nth(0).evaluate("e => e.classList.contains('plie')"), "l'ancienne se replie"
        assert not await cartes.nth(1).evaluate("e => e.classList.contains('plie')")
        assert await choix(pg, f"{FIL}.passage:last-child .flora-lasso-choix:not(.plus)") == ["demander", "planter", "plus"], "sans adresse : pas de page"
        await cartes.nth(1).locator("button[data-choix=plus]").click()
        assert await choix(pg, f"{FIL}.passage:last-child .flora-lasso-choix.plus") == ["resonance", "video", "copier"]

        # Ce qui résonne : seulement sur demande (la fenêtre de la roulette ou le message de Flora)
        n = await pg.locator(FIL).count()
        await cartes.nth(1).locator("button[data-choix=resonance]").click()
        await pg.wait_for_function(f"document.querySelectorAll('{FIL}').length > {n}", timeout=8000)

        # le surligneur : un long passage, montré par son début et sa fin entière (« début … fin »)
        long = "Début inventé du passage surligné, " + "et une phrase du milieu qui revient, " * 12 + "jusqu'à la toute dernière phrase choisie, qui finit ici."
        await poser(pg, {"lasso": True, "surligneur": True, "app": "Chrome", "texte": long,
                         "passage": {"texte": long, "fin": "qui finit ici.", "indice": 812, "precis": True, "surligneur": True}})
        sur = pg.locator(f"{FIL}.passage").last
        assert "Voici ce que tu as surligné (Chrome)" in await sur.text_content()
        bref = await sur.locator(".flora-passage-texte").text_content()
        assert bref.startswith("Début inventé") and " … " in bref and bref.endswith("jusqu'à la toute dernière phrase choisie, qui finit ici."), bref
        await sur.locator(".flora-passage-texte").click()
        assert await sur.locator(".flora-passage-texte").text_content() == long, "déplié : le passage entier"
        # le lasso a pris la main sur du texte : pourquoi pas de surligneur, en petit
        await poser(pg, {**LASSO2, "sansFeutre": "rien sous le doigt à 120,640 (3 textes relevés)"})
        assert await pg.locator(f"{FIL}.passage").last.locator(".flora-passage-note").text_content() == "(Sans surligneur : rien sous le doigt à 120,640 (3 textes relevés).)"

        # « Qu'est-ce que tu vois ? » : une carte aussi, la résonance derrière ⋯
        await poser(pg, VU)
        vue = pg.locator(f"{FIL}.passage").last
        assert "Je vois « Un essai inventé » dans Chrome" in await vue.text_content()
        assert await choix(pg, f"{FIL}.passage:last-child .flora-lasso-choix:not(.plus)") == ["demander", "plus"]
        await vue.locator("button[data-choix=plus]").click()
        assert await choix(pg, f"{FIL}.passage:last-child .flora-lasso-choix.plus") == ["resonance", "page", "copier"]
        assert await pg.evaluate("window.__resultats.length") == 0
        await pg.close()

        # ── 2. les nouvelles : ce que personne n'a demandé ──
        pn = await ctx.new_page()
        pn.on("pageerror", lambda e: erreurs.append(str(e)))
        await pn.add_init_script("localStorage.clear();" + PONT + "window.__presse = 'Regarde : https://exemple.org/une/page.';"
                                 f"window.__plantages = {json.dumps(json.dumps(PLANTAGE))};")
        await pn.goto(f"http://127.0.0.1:{port}/app/bulle.html")
        await pn.wait_for_timeout(2500)
        assert await pn.text_content(LIGNE) == "1 nouvelle ›", "l'adresse copiée attend derrière la ligne"
        assert await pn.locator(".flora-bulle-fil li.adresse").count() == 0
        assert await pn.evaluate("localStorage.getItem('florilege-flora-nonlus') || '0'") == "0", "le « 1 » de la pastille ne compte pas les nouvelles"
        # un plantage reste dans la conversation
        assert await pn.locator(FIL, has_text="tombée").count() == 1, "les plantages restent dans le fil"
        # la même adresse ne compte qu'une fois ; une autre fait « 2 nouvelles »
        await pn.evaluate("window.dispatchEvent(new Event('flora-focus'))")
        await pn.wait_for_timeout(300)
        assert await pn.text_content(LIGNE) == "1 nouvelle ›"
        await pn.evaluate("window.__presse = 'https://exemple.org/une/autre'; window.dispatchEvent(new Event('flora-focus'))")
        await pn.wait_for_timeout(300)
        assert await pn.text_content(LIGNE) == "2 nouvelles ›"
        # la ligne, absente quand il n'y en a pas : visible ici, au-dessus du fil
        ligne = await pn.eval_on_selector(LIGNE, "e => e.getBoundingClientRect().toJSON()")
        haut = await pn.eval_on_selector(".flora-bulle-fil", "e => e.getBoundingClientRect().toJSON()")
        assert ligne["bottom"] <= haut["top"] + 1, (ligne, haut)
        await pn.screenshot(path="/tmp/menage-2-nouvelles.png")
        # la toucher : les cartes entrent, la ligne s'efface, le compte retombe à zéro
        await pn.click(LIGNE)
        await pn.wait_for_timeout(300)
        assert await pn.locator(".flora-bulle-fil li.adresse").count() == 2
        assert await pn.locator(LIGNE).is_hidden()
        assert await pn.evaluate("JSON.parse(localStorage.getItem('florilege-flora-nouvelles-v1'))") == []
        deux = pn.locator(".flora-bulle-fil li.adresse")
        for k in (0, 1):
            assert not await deux.nth(k).evaluate("e => e.classList.contains('plie')"), "entrées ouvertes : c'est ce qu'on a demandé"
        # répondre à l'une la replie ; l'autre reste ouverte jusqu'à un nouveau geste
        await deux.nth(0).locator("button[data-choix=laisser]").click()
        await pn.wait_for_timeout(200)
        assert await deux.nth(0).evaluate("e => e.classList.contains('plie')")
        assert await deux.nth(0).locator(".flora-pli-ligne .choisi").text_content() == "Laissée."
        assert not await deux.nth(1).evaluate("e => e.classList.contains('plie')")
        # ── 3. la bulle seule qui se ferme replie ses cartes en attente ──
        await pn.evaluate("Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange'))")
        assert await deux.nth(1).evaluate("e => e.classList.contains('plie')"), "fermée : en attente, elle se replie"
        await pn.evaluate("delete document.hidden; document.dispatchEvent(new Event('visibilitychange'))")
        await deux.nth(1).locator(".flora-pli-ligne").click()
        assert not await deux.nth(1).evaluate("e => e.classList.contains('plie')")
        assert await deux.nth(1).locator("button").evaluate_all("l => l.map(b => b.dataset.choix)") == ["poser", "laisser"], "rouverte, choix compris"
        await pn.close()

        # ── dans la page : fermer le fil replie la carte en attente ──
        pf = await ctx.new_page()
        pf.on("pageerror", lambda e: erreurs.append(str(e)))
        await pf.goto(f"http://127.0.0.1:{port}/app/?jeu=petit&flora-bulle-essai=1")
        await pf.wait_for_timeout(2500)
        await pf.evaluate("localStorage.removeItem('florilege-flora-bulle-fil'); localStorage.removeItem('florilege-flora-nouvelles-v1')")
        await pf.reload()
        await pf.wait_for_timeout(2500)
        await pf.click("#flora")
        await pf.evaluate("__floraEssai.emettre('flora:message', { id: 'q1', de: 'flora', texte: 'Je cherche où ?', reponses: ['Dans mes notes', 'Dans mes vidéos'], quand: Date.now() })")
        await pf.wait_for_timeout(200)
        carte = pf.locator("li[data-id=q1]")
        assert not await carte.evaluate("e => e.classList.contains('plie')")
        await pf.click("#flora")   # le fil se ferme
        await pf.wait_for_timeout(200)
        assert await carte.evaluate("e => e.classList.contains('plie')"), "le fil se ferme : la carte se replie"
        await pf.click("#flora")
        await pf.wait_for_timeout(200)
        assert await carte.evaluate("e => e.classList.contains('plie')")
        await carte.locator(".flora-pli-ligne").click()
        assert await choix(pf, "li[data-id=q1]") == ["reponse:0", "reponse:1"], "rouverte, ses choix aussi"
        await carte.locator("button[data-choix='reponse:1']").click()
        await pf.wait_for_timeout(200)
        assert await carte.evaluate("e => e.classList.contains('plie')"), "répondue : elle se replie"
        assert await carte.locator(".flora-pli-ligne .choisi").text_content() == "Dans mes vidéos"
        await pf.close()

        assert not erreurs, erreurs
        await b.close()
    print("ménage du fil : un lasso, une carte (⋯, Planter, replié, rouvert, un nouveau geste le replie), « Qu'est-ce que tu vois ? » "
          "une carte, ce qui résonne sur demande ; les nouvelles (le « 1 » intact, sans doublon, entrer), les plantages dans le fil ; "
          "le fil qui se ferme replie ses cartes : bon")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
