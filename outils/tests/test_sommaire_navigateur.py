#!/usr/bin/env python3
"""Le sommaire d'une session, et la pastille lâchée sur une zone de saisie (12 déc.).

Dans la bulle seule (pont Android simulé) : un lasso sur une page de conversation
d'IA → une seule carte, dont le geste « Sommaire de la session » (rien ne part seul :
plus de question) : la session (inconnue, puis effacée) le garde ; dans l'espace,
sa carte le montre. Puis la pastille
lâchée sur la zone de saisie d'une IA → « J'y écris » → Demander un sommaire :
le texte part vers l'application (ecrireIci). Données inventées.

Usage : python3 outils/tests/test_sommaire_navigateur.py
"""

import asyncio
import json
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402
from test_sessions_navigateur import PONT  # noqa: E402

U = "https://claude.ai/chat/dddddddd-0000-4000-8000-000000000004"
SOMMAIRE = "Où on en était : un potager inventé sur le balcon. Où on s'en va : semer les radis inventés."
BULLE = """window.__ecrans = []; window.__ecrits = [];
window.FloraBulle = { prendreEcran: () => window.__ecrans.shift() || null, pressePapiers: () => '',
  ecrireIci: t => { window.__ecrits.push(t); return true; }, ouvrirFlorilege: () => {} };"""


async def poser(pg, o):
    await pg.evaluate(f"window.__ecrans.push({json.dumps(json.dumps(o))}); document.dispatchEvent(new Event('visibilitychange'))")
    await pg.wait_for_timeout(500)


async def essai(port):
    erreurs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(**({"executable_path": CHROME} if CHROME else {}))
        ctx = await b.new_context(viewport={"width": 360, "height": 640})
        seule = await ctx.new_page()
        await seule.add_init_script(BULLE)
        seule.on("pageerror", lambda e: erreurs.append(str(e)))
        await seule.goto(f"http://127.0.0.1:{port}/app/bulle.html")
        await seule.wait_for_timeout(800)
        # déjà effacée : poser son sommaire la ramène
        await seule.evaluate("localStorage.setItem('florilege-corbeille-v1', JSON.stringify([{ lien: 'session:Claude:dddddddd-0000-4000-8000-000000000004', titre: 'session', t: null, jete: Date.now() }]))")

        # un lasso hors d'une conversation : une carte, sans le geste du sommaire
        await poser(seule, {"lasso": True, "app": "Chrome", "url": "https://exemple.org/page", "texte": "Un paragraphe inventé assez long pour être lu en entier ici."})
        assert await seule.locator(".flora-bulle-fil li.passage").count() == 1
        assert await seule.locator('.flora-bulle-fil li button[data-choix="sommaire"]').count() == 0
        # sur une conversation : une seule carte de plus, le geste en tête de la rangée ; rien ne part seul
        avant = await seule.locator(".flora-bulle-fil > li").count()
        await poser(seule, {"lasso": True, "app": "Chrome", "url": U, "titre": "Balcon inventé - Claude", "texte": SOMMAIRE})
        assert await seule.locator(".flora-bulle-fil > li").count() == avant + 1, "une seule carte pour le lasso"
        assert await seule.evaluate("JSON.parse(localStorage.getItem('florilege-sessions-v1') || '{}').sessions?.['Claude:dddddddd-0000-4000-8000-000000000004'] === undefined"), "rien n'est posé sans le geste"
        carte = seule.locator(".flora-bulle-fil li", has_text="Voici ce que j'ai lu dans ton lasso (Chrome)").last
        assert await carte.locator("button").first.text_content() == "Sommaire de la session", "le geste qui va à la page passe en tête"
        await carte.locator('button[data-choix="sommaire"]').click()
        await seule.wait_for_timeout(400)
        dit = await seule.locator(".flora-bulle-fil li").last.text_content()
        assert "C'est noté" in dit and "Balcon inventé" in dit, dit
        g = await seule.evaluate("JSON.parse(localStorage.getItem('florilege-sessions-v1'))")
        s = g["sessions"]["Claude:dddddddd-0000-4000-8000-000000000004"]
        assert s["sommaires"][-1]["texte"] == SOMMAIRE and g["majSommaire"], s
        assert await seule.evaluate("JSON.parse(localStorage.getItem('florilege-corbeille-v1')).length") == 0, "ramenée de la corbeille"

        # la pastille lâchée sur la zone de saisie d'une IA
        await poser(seule, {"saisie": True, "app": "Chrome", "url": U, "texte": ""})
        carte = seule.locator(".flora-bulle-fil li", has_text="Tu m'as posée sur la zone de saisie de Chrome").last
        await carte.locator('button[data-choix="sommaire"]').click()
        await seule.wait_for_timeout(300)
        ecrits = await seule.evaluate("window.__ecrits")
        assert len(ecrits) == 1 and "où on en était" in ecrits[0] and "150 mots" in ecrits[0], ecrits
        # ailleurs qu'une IA : rien à proposer pour l'instant
        await poser(seule, {"saisie": True, "app": "Notes", "texte": ""})
        assert "rien à y proposer" in await seule.locator(".flora-bulle-fil li").last.text_content()

        # la pastille lâchée sur le bouton Copier : le message entier, lu au presse-papiers
        LONG = "Où on en était : " + "un très long sommaire inventé qui dépasse l'écran. " * 60 + "Fin inventée."
        await seule.evaluate(f"window.FloraBulle.pressePapiers = () => window.__presse || null")
        await poser(seule, {"copie": True, "app": "Chrome", "url": U, "titre": "Balcon inventé - Claude"})
        await seule.evaluate(f"window.__presse = {json.dumps(LONG)}; window.dispatchEvent(new Event('flora-focus'))")
        await seule.wait_for_timeout(500)
        carte = seule.locator(".flora-bulle-fil li", has_text="dans le message copié (Chrome)").last
        await carte.locator('button[data-choix="sommaire"]').click()
        await seule.wait_for_timeout(300)
        g = await seule.evaluate("JSON.parse(localStorage.getItem('florilege-sessions-v1'))")
        s = g["sessions"]["Claude:dddddddd-0000-4000-8000-000000000004"]
        assert s["sommaires"][-1]["texte"] == LONG and len(s["sommaires"]) == 2, s["sommaires"]
        fil = await seule.eval_on_selector_all(".flora-bulle-fil > li", "l => l.map(x => x.textContent.slice(0, 400))")
        assert any("message copié" in x for x in fil), fil[-6:]
        choisis = await seule.eval_on_selector_all(".flora-bulle-fil .flora-pli-ligne .choisi", "l => l.map(x => x.textContent)")
        assert "Sommaire de la session" in choisis, "la carte repliée dit ce qui a été choisi"
        # rien n'est arrivé dans le presse-papiers : elle le dit
        await seule.evaluate("window.__presse = null")
        await poser(seule, {"copie": True, "app": "Chrome", "url": U})
        await seule.wait_for_timeout(2800)
        assert "rien n'est arrivé" in await seule.locator(".flora-bulle-fil li").last.text_content()

        # dans l'espace : la carte montre le sommaire
        pg = await ctx.new_page()
        await pg.add_init_script(PONT)
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/index.html?jeu=petit")
        await pg.wait_for_timeout(4000)
        await pg.evaluate("window.florilegeSessions()")
        await pg.wait_for_timeout(800)
        c = [x for x in await pg.evaluate("__essai.sessions()") if x["titre"] == "Balcon inventé"]
        assert c and "Sommaire du" in c[0]["texte"] and "Fin inventée." in c[0]["texte"], "le dernier, en entier"
        assert not erreurs, erreurs
        await b.close()
        print("sommaire : un geste de la carte du lasso, sur une conversation seulement, posé, session créée et ramenée, carte qui le montre ; "
              "pastille sur une zone de saisie : écrire à ma place ; sur le bouton Copier : le message entier : bon")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
