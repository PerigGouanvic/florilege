#!/usr/bin/env python3
"""Les lemmes dehors (14 déc.) : dans la bulle seule (pont Android simulé), un lasso
de la pastille dans Chrome → « ✿ Lemme » → le commentaire → le lemme est planté
(un écrit qui garde son ancre) et l'application reçoit la fin du passage ; la fleur
touchée dehors montre le lemme ; Effacer l'envoie à la corbeille et sa fleur s'en
va. Dans l'espace : le lemme est une carte sur la nuit. Données inventées.

Usage : python3 outils/tests/test_lemmes_dehors_navigateur.py
"""

import asyncio
import json
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402
from test_sessions_navigateur import PONT  # noqa: E402

BULLE = """window.__ecrans = []; window.__lemmes = [];
window.FloraBulle = { prendreEcran: () => window.__ecrans.shift() || null, pressePapiers: () => '',
  lemmes: j => window.__lemmes.push(JSON.parse(j)), ouvrirFlorilege: () => {} };"""
LASSO = {
    "lasso": True, "app": "Chrome", "paquet": "com.android.chrome", "url": "https://www.exemple.org/essai.html",
    "titre": "Un essai inventé", "texte": "Un paragraphe inventé où la boucle a pris quelques mots, et le reste du paragraphe.",
    "passage": {"texte": "la boucle a pris quelques mots", "avant": "Un paragraphe inventé où ",
                "apres": ", et le reste du paragraphe.", "fin": "la boucle a pris quelques mots", "precis": True},
}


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
        assert await seule.evaluate("window.__lemmes.length") >= 1, "à l'ouverture, l'application reçoit la liste"

        # une application d'avant (sans le paquet) : pas de ✿ Lemme
        await poser(seule, {**LASSO, "paquet": None, "passage": None})
        assert await seule.locator('.flora-bulle-fil li button[data-choix="lemme"]').count() == 0

        # le lasso, ✿ Lemme, le commentaire
        await poser(seule, LASSO)
        carte = seule.locator(".flora-bulle-fil li", has_text="Voici ce que j'ai lu").last
        await carte.locator('button[data-choix="lemme"]').click()
        await seule.wait_for_timeout(200)
        assert await seule.get_attribute("#texte", "placeholder") == "Ton lemme sur ce passage…"
        await seule.fill("#texte", "Un commentaire inventé sur ce passage.")
        await seule.press("#texte", "Enter")
        await seule.wait_for_timeout(400)
        ecrits = await seule.evaluate("JSON.parse(localStorage.getItem('florilege-ecrits-v1'))")
        e = ecrits[-1]
        assert e["texte"].startswith("✿ Lemme · Un essai inventé\nUn commentaire inventé sur ce passage."), e["texte"]
        assert e["dehors"]["citation"] == "la boucle a pris quelques mots" and e["dehors"]["hote"] == "exemple.org", e["dehors"]
        envoye = await seule.evaluate("window.__lemmes[window.__lemmes.length - 1]")
        assert len(envoye) == 1 and envoye[0]["fin"] == "la boucle a pris quelques mots" and envoye[0]["paquet"] == "com.android.chrome", envoye
        assert envoye[0]["apres"] == ", et le reste du paragraphe."
        assert "Lemme posé" in await seule.locator(".flora-bulle-fil li").last.text_content()
        assert await seule.get_attribute("#texte", "placeholder") == "Dire à Flora…", "le champ redevient le champ"
        ident = envoye[0]["id"]

        # la fleur touchée dehors : le lemme, en petit
        await poser(seule, {"lemmeVu": ident})
        vu = seule.locator(".flora-bulle-fil li", has_text="Ton lemme du").last
        txt = await vu.text_content()
        assert "Un commentaire inventé" in txt and "la boucle a pris quelques mots" in txt, txt

        # dans l'espace : une carte sur la nuit, un lemme
        pg = await ctx.new_page()
        await pg.add_init_script(PONT)
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/index.html?jeu=petit")
        await pg.wait_for_timeout(4000)
        notes = [n for n in await pg.evaluate("__essai.notes()") if n["texte"].startswith("✿ Lemme")]
        assert len(notes) == 1 and notes[0]["fleur"] and notes[0]["lemme"], notes
        await pg.close()

        # Effacer : à la corbeille, et l'application reçoit une liste vide
        await vu.locator('button[data-choix="effacer"]').click()
        await seule.wait_for_timeout(300)
        assert await seule.evaluate("window.__lemmes[window.__lemmes.length - 1].length") == 0
        assert await seule.evaluate(f"JSON.parse(localStorage.getItem('florilege-corbeille-v1')).some(x => x.lien === {json.dumps(ident)})")
        # une fleur restée dehors, touchée : Flora dit qu'il n'y est plus
        await poser(seule, {"lemmeVu": ident})
        assert "n'est plus dans Florilège" in await seule.locator(".flora-bulle-fil li").last.text_content()

        # par-dessus l'écran (le fil transparent de la pastille) : un lemme à écrire ne laisse que la saisie,
        # en bas ; la vue est libre (Perig, 14 déc. : « on ne peut pas avoir toute la conversation qui bouche la vue »)
        dessus = await ctx.new_page()
        await dessus.add_init_script(BULLE)
        dessus.on("pageerror", lambda e: erreurs.append(str(e)))
        await dessus.goto(f"http://127.0.0.1:{port}/app/bulle.html?pardessus=1")
        await dessus.wait_for_timeout(800)
        await poser(dessus, LASSO)
        assert await dessus.locator(".flora-bulle-fil").is_visible(), "avant le geste, le fil est là"
        await dessus.locator(".flora-bulle-fil li", has_text="Voici ce que j'ai lu").last.locator('button[data-choix="lemme"]').click()
        await dessus.wait_for_timeout(200)
        assert await dessus.evaluate("document.getElementById('bulle').classList.contains('lemme')")
        assert not await dessus.locator(".flora-bulle-fil").is_visible(), "le fil ne bouche plus la vue"
        assert await dessus.locator("#texte").is_visible() and await dessus.locator("#poser").is_visible()
        saisie = await dessus.locator(".flora-bulle-saisie").bounding_box()
        assert saisie["y"] + saisie["height"] > 640 - 24 and saisie["height"] < 120, saisie   # une bande basse, pas l'écran
        await dessus.screenshot(path="/tmp/florilege-lemme-bande.png")
        await dessus.fill("#texte", "Un autre commentaire inventé.")
        await dessus.press("#texte", "Enter")
        await dessus.wait_for_timeout(400)
        assert not await dessus.evaluate("document.getElementById('bulle').classList.contains('lemme')")
        assert await dessus.locator(".flora-bulle-fil").is_visible(), "le lemme posé, le fil revient"
        await dessus.close()

        # l'application sait où est le passage (Liseuse : haut, bas) et où est le fil (origine) :
        # la saisie se pose juste sous le passage ; le clavier monté, au-dessus ; le lemme posé, le fil se referme
        sous = await ctx.new_page()
        await sous.add_init_script(BULLE + "window.__fermer = 0; FloraBulle.origine = () => 100; FloraBulle.fermer = () => { window.__fermer++; };")
        sous.on("pageerror", lambda e: erreurs.append(str(e)))
        await sous.goto(f"http://127.0.0.1:{port}/app/bulle.html?pardessus=1")
        await sous.wait_for_timeout(800)
        await poser(sous, {**LASSO, "passage": {**LASSO["passage"], "haut": 300, "bas": 340}})
        await sous.locator(".flora-bulle-fil li", has_text="Voici ce que j'ai lu").last.locator('button[data-choix="lemme"]').click()
        await sous.wait_for_timeout(400)
        assert await sous.evaluate("document.getElementById('bulle').classList.contains('lemme-place')")
        assert await sous.text_content("#flora-bulle-mode") == "✿", "le bouton dit qu'on écrit un lemme"
        b1 = await sous.locator(".flora-bulle-saisie").bounding_box()
        assert abs(b1["y"] - (340 - 100 + 10)) <= 2 and b1["height"] < 120, b1   # sous le passage, pas en bas
        await sous.screenshot(path="/tmp/florilege-lemme-sous.png")
        await sous.set_viewport_size({"width": 360, "height": 280})   # le clavier monte : plus de place dessous
        await sous.wait_for_timeout(500)
        b2 = await sous.locator(".flora-bulle-saisie").bounding_box()
        assert b2["y"] + b2["height"] <= 300 - 100 - 10 + 2 and b2["y"] >= 0, b2   # au-dessus du passage
        await sous.fill("#texte", "Un troisième commentaire inventé.")
        await sous.press("#texte", "Enter")
        await sous.wait_for_timeout(400)
        assert await sous.evaluate("window.__fermer") == 1, "le lemme posé, le fil se referme (la fleur s'allume dehors)"
        ecrits = await sous.evaluate("JSON.parse(localStorage.getItem('florilege-ecrits-v1'))")
        assert ecrits[-1]["texte"].endswith("https://www.exemple.org/essai.html") and "Un troisième commentaire" in ecrits[-1]["texte"]
        assert "haut" not in json.dumps(ecrits[-1]["dehors"]), "la place à l'écran ne se garde pas"
        # un passage d'une ouverture précédente du fil : sa place ne vaut plus, la saisie va en bas
        await sous.reload()
        await sous.wait_for_timeout(800)
        await sous.set_viewport_size({"width": 360, "height": 640})
        vieille = sous.locator(".flora-bulle-fil li", has_text="Voici ce que j'ai lu").last
        if await vieille.locator('button[data-choix="lemme"]').count():
            await vieille.locator('button[data-choix="lemme"]').click()
            await sous.wait_for_timeout(300)
            assert not await sous.evaluate("document.getElementById('bulle').classList.contains('lemme-place')")
        await sous.close()

        assert not erreurs, erreurs
        await b.close()
        print("lemmes dehors : ✿ Lemme après un lasso, commentaire, lemme planté avec son ancre, fin envoyée à l'application, "
              "fleur touchée, carte sur la nuit, effacé, saisie seule par-dessus l'écran (en bas, ou sous le passage, "
              "ou au-dessus si le clavier la chasse), fil refermé le lemme posé : bon")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
