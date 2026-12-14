#!/usr/bin/env python3
"""Le bouquet (14 déc.), dans un navigateur, sans réseau. Données inventées.

Dans l'espace : l'action de Flora met des cartes dans le bouquet (la scène, comme après un Oui),
le signe paraît à côté de la pastille, sans nombre ; le toucher ouvre la liste dans l'ordre du temps,
sans passer par le fil ; ✕ retire, Copier met le texte dans le presse-papiers, Vider efface et
le signe disparaît. Dans la bulle seule (pont Android simulé) : la pastille lâchée sur une zone de
saisie propose « Coller le bouquet » seulement quand il y a des fleurs ; rien n'est vidé après.

Usage : python3 outils/tests/test_bouquet_navigateur.py
"""

import asyncio
import json
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402
from test_sessions_navigateur import PONT  # noqa: E402

BULLE = """window.__ecrans = []; window.__ecrits = [];
window.FloraBulle = { prendreEcran: () => window.__ecrans.shift() || null, pressePapiers: () => '',
  ecrireIci: t => { window.__ecrits.push(t); return true; }, ouvrirFlorilege: () => {} };"""
BOUQUET = {"cree": 1, "fleurs": [
    {"id": "n2", "t": 1_800_000_000_000, "source": "note", "titre": "Compost inventé", "texte": "Le compost inventé chauffe.", "adresse": ""},
    {"id": "n1", "t": 1_790_000_000_000, "source": "conversation", "titre": "Semis inventés", "texte": "Les semis inventés lèvent.", "adresse": ""},
]}


async def poser(pg, o):
    await pg.evaluate(f"window.__ecrans.push({json.dumps(json.dumps(o))}); document.dispatchEvent(new Event('visibilitychange'))")
    await pg.wait_for_timeout(500)


async def essai(port):
    erreurs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(**({"executable_path": CHROME} if CHROME else {}))
        ctx = await b.new_context(viewport={"width": 360, "height": 640}, permissions=["clipboard-read", "clipboard-write"])

        # la bulle seule : sans fleur, rien à coller ; avec, « Coller le bouquet »
        seule = await ctx.new_page()
        await seule.add_init_script(BULLE)
        seule.on("pageerror", lambda e: erreurs.append(str(e)))
        await seule.goto(f"http://127.0.0.1:{port}/app/bulle.html")
        await seule.wait_for_timeout(800)
        await poser(seule, {"saisie": True, "app": "Notes", "texte": ""})
        assert "rien à y proposer" in await seule.locator(".flora-bulle-fil li").last.text_content(), "bouquet vide : rien"
        await seule.evaluate(f"localStorage.setItem('florilege-bouquet', JSON.stringify({json.dumps(BOUQUET)}))")
        await poser(seule, {"saisie": True, "app": "Notes", "texte": ""})
        carte = seule.locator(".flora-bulle-fil li", has_text="Tu m'as posée sur la zone de saisie de Notes").last
        assert await carte.locator('button[data-choix="bouquet"]').text_content() == "Coller le bouquet"
        assert await carte.locator('button[data-choix="sommaire"]').count() == 0, "pas une IA : pas de sommaire"
        await carte.locator('button[data-choix="bouquet"]').click()
        await seule.wait_for_timeout(300)
        ecrits = await seule.evaluate("window.__ecrits")
        assert len(ecrits) == 1, ecrits
        t = ecrits[0]
        assert t.index("Semis inventés") < t.index("Compost inventé"), "dans l'ordre du temps"
        assert "🌸 Fleur · AAAA-MM-JJ HH:MM" in t, "la consigne de fin"
        assert await seule.evaluate("JSON.parse(localStorage.getItem('florilege-bouquet')).fleurs.length") == 2, "le bouquet reste ouvert"
        # sans la bulle de l'application : le bouquet est copié
        await seule.evaluate("window.FloraBulle.ecrireIci = () => false")
        await poser(seule, {"saisie": True, "app": "Notes", "texte": ""})
        carte = seule.locator(".flora-bulle-fil li", has_text="Tu m'as posée sur la zone de saisie de Notes").last
        await carte.locator('button[data-choix="bouquet"]').click()
        await seule.wait_for_timeout(300)
        assert "le bouquet est copié" in await seule.locator(".flora-bulle-fil li").last.text_content()
        await seule.evaluate("localStorage.removeItem('florilege-bouquet')")

        # l'espace : l'action de Flora, le signe, la liste
        pg = await ctx.new_page()
        await pg.add_init_script(PONT)
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/index.html?jeu=petit")
        await pg.wait_for_timeout(4000)
        assert await pg.locator(".flora-bouquet-signe").is_hidden(), "vide : pas de signe"
        ids = await pg.evaluate("""async () => {
          const { laScene } = await import('./flora-contrat.js');
          const s = laScene(); return [0, 1, 2].map(i => s.idDe(i)); }""")
        r = await pg.evaluate("""async ids => {
          const { laScene } = await import('./flora-contrat.js');
          return await laScene().executer('bouquet', { geste: 'mettre', ids }); }""", ids)
        assert r["ok"] and "3 fleurs dans le bouquet" in r["message"], r
        await pg.wait_for_timeout(300)
        # la proposition de largeur (« 18 couloirs ») recouvre le bas de l'écran : on l'écarte
        await pg.evaluate("document.getElementById('proposition')?.classList.remove('visible')")
        signe = pg.locator(".flora-bouquet-signe")
        assert await signe.is_visible()
        assert not any(c.isdigit() for c in await signe.text_content()), "pas de nombre sur le signe"
        # le toucher ouvre la liste, sans ouvrir le fil de Flora
        await signe.click()
        await pg.wait_for_timeout(300)
        assert await pg.locator(".flora-bouquet-vue").is_visible()
        assert not await pg.evaluate("document.getElementById('bulle')?.classList.contains('visible')"), "le fil reste fermé"
        n = await pg.locator(".flora-bouquet-liste li").count()
        assert n == 3, n
        dates = await pg.eval_on_selector_all(".flora-bouquet-ou", "l => l.map(x => x.textContent.slice(0, 16))")
        assert dates == sorted(dates), f"dans l'ordre du temps : {dates}"
        # ✕ retire une fleur
        await pg.locator(".flora-bouquet-retirer").first.click()
        await pg.wait_for_timeout(300)
        assert await pg.locator(".flora-bouquet-liste li").count() == 2
        assert await pg.evaluate("JSON.parse(localStorage.getItem('florilege-bouquet')).fleurs.length") == 2
        # Copier
        await pg.locator(".flora-bouquet-copier").click()
        await pg.wait_for_timeout(300)
        copie = await pg.evaluate("navigator.clipboard.readText()")
        assert copie.startswith("Voici des extraits de ma carte Florilège") and "🌸 Fleur · AAAA-MM-JJ HH:MM" in copie, copie[:200]
        assert "Copié" in await pg.locator(".flora-bouquet-copier").text_content()
        # la scène retire par identifiant et dit ce qui reste
        restant = await pg.evaluate("JSON.parse(localStorage.getItem('florilege-bouquet')).fleurs.map(f => f.id)")
        r = await pg.evaluate("async id => { const { laScene } = await import('./flora-contrat.js'); return await laScene().executer('bouquet', { geste: 'retirer', ids: [id] }); }", restant[0])
        assert r["ok"] and "Il reste 1 fleur" in r["message"], r
        await pg.wait_for_timeout(300)
        # Vider : le signe disparaît
        await pg.locator(".flora-bouquet-vider").click()
        await pg.wait_for_timeout(300)
        assert await pg.locator(".flora-bouquet-signe").is_hidden() and await pg.locator(".flora-bouquet-vue").is_hidden()
        assert await pg.evaluate("localStorage.getItem('florilege-bouquet')") is None
        assert not erreurs, erreurs
        await b.close()
        print("bouquet : l'action de Flora met, retire ; le signe sans nombre ; la liste dans l'ordre du temps sans le fil ; ✕, Copier, Vider ; "
              "Coller le bouquet sur une zone de saisie seulement quand il y a des fleurs : bon")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
