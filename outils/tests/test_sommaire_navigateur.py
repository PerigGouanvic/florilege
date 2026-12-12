#!/usr/bin/env python3
"""Le sommaire d'une session, et la pastille lâchée sur une zone de saisie (12 déc.).

Dans la bulle seule (pont Android simulé) : un lasso sur une page de conversation
d'IA → « C'est le sommaire de cette session ? » → Oui : la session (inconnue,
puis effacée) le garde ; dans l'espace, sa carte le montre. Puis la pastille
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

        # un lasso hors d'une conversation : pas de proposition
        await poser(seule, {"lasso": True, "app": "Chrome", "url": "https://exemple.org/page", "texte": "Un paragraphe inventé assez long pour être lu en entier ici."})
        assert await seule.locator('.flora-bulle-fil li button[data-choix="oui"]').count() == 0
        # sur une conversation : la proposition, puis Oui
        await poser(seule, {"lasso": True, "app": "Chrome", "url": U, "titre": "Balcon inventé - Claude", "texte": SOMMAIRE})
        carte = seule.locator(".flora-bulle-fil li", has_text="C'est le sommaire de cette session Claude").last
        assert "je la crée" in await carte.text_content()
        await carte.locator('button[data-choix="oui"]').click()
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
        assert len(ecrits) == 1 and "où on en était" in ecrits[0], ecrits
        # ailleurs qu'une IA : rien à proposer pour l'instant
        await poser(seule, {"saisie": True, "app": "Notes", "texte": ""})
        assert "rien à y proposer" in await seule.locator(".flora-bulle-fil li").last.text_content()

        # dans l'espace : la carte montre le sommaire
        pg = await ctx.new_page()
        await pg.add_init_script(PONT)
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/index.html?jeu=petit")
        await pg.wait_for_timeout(4000)
        await pg.evaluate("window.florilegeSessions()")
        await pg.wait_for_timeout(800)
        c = [x for x in await pg.evaluate("__essai.sessions()") if x["titre"] == "Balcon inventé"]
        assert c and "Sommaire du" in c[0]["texte"] and "radis inventés" in c[0]["texte"], c
        assert not erreurs, erreurs
        await b.close()
        print("sommaire : proposé sur une conversation seulement, posé, session créée et ramenée, carte qui le montre ; "
              "pastille sur une zone de saisie : écrire à ma place : bon")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
