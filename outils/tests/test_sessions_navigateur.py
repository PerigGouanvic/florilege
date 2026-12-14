#!/usr/bin/env python3
"""Essai des sessions tenues ailleurs dans la page (docs/app/sessions.js).

L'application est imitée par un faux pont (window.Florilege) : il rend des
passages dans des onglets d'IA (Claude, Kagi, un autre site) et des
notifications inventées, comme Liseuse.java et Veilleur.java les noteraient.
On vérifie : les cartes à l'heure de la dernière visite, la carte de Flora
(Ouvrir › Sessions) et ses choix, la carte dorée après une notification et
le mot de Flora, le lien « rouvrir chez Claude » (dans le navigateur où on
l'a vue), la dorure qui s'efface à la visite suivante, ce qui reste d'une
ouverture à l'autre ; un titre lu dans l'application Claude ne fait plus de carte.

Usage : python3 outils/tests/test_sessions_navigateur.py [chemin de Chrome]
"""

import asyncio
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

A = "https://claude.ai/chat/aaaaaaaa-0000-4000-8000-000000000001"
B = "https://kagi.com/assistant/bbbbbbbb-0002"

PONT = """
(() => {
  window.__passages = []; window.__notifs = []; window.__notifsPermises = false; window.__accessibilite = 0; window.__ouvertes = [];
  const prendre = k => { const s = JSON.stringify(window[k]); window[k] = []; return s; };
  window.Florilege = {
    sessions: () => prendre('__passages'), notifsIA: () => prendre('__notifs'),
    sessionsEtat: () => JSON.stringify({ onglets: true, notifications: window.__notifsPermises }),
    permettreNotifications: () => { window.__notifsPermises = true; },
    ouvrirAccessibilite: () => { window.__accessibilite++; },
    ouvrirSession: (u, p) => { window.__ouvertes.push([u, p]); },
    capturees: () => '[]', demander: () => {}, prioriser: () => {}, etat: () => '{}', cadence: () => {},
    version: () => 'essai', pastille: () => '', pastilleActive: () => false, partages: () => '[]',
    dossierChoisi: () => false, choisirDossier: () => {}, ecrireSauvegarde: () => {}, lireSauvegarde: () => '',
    resoudre: () => {}, iaEtat: () => '{}', agendaPermis: () => false,
  };
})();
"""


async def essai(port):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        await ctx.add_init_script(PONT)
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/index.html?jeu=petit")
        await pg.wait_for_timeout(4000)

        cartes = "__essai.sessions()"
        assert await pg.evaluate(cartes) == [], "rien avant le premier onglet"

        # deux sessions visitées, et un autre site (ignoré)
        await pg.evaluate(f"""(() => {{
          const H = 3600e3, m = Date.now();
          window.__passages.push(
            {{ url: '{A}', titre: 'Recette du pain au levain - Claude', navigateur: 'Chrome', paquet: 'com.android.chrome', t: m - 2 * H }},
            {{ url: '{B}', titre: 'Questions de jardinage | Kagi Assistant', navigateur: 'Chrome', t: m - H }},
            {{ url: 'https://claude.ai/new', titre: 'Claude', navigateur: 'Chrome', t: m - H }},
            {{ url: 'https://exemple.org/', titre: 'Autre chose', navigateur: 'Chrome', t: m - H }});
          window.florilegeSessions();
        }})()""")
        await pg.wait_for_timeout(1500)
        c = await pg.evaluate(cartes)
        assert sorted(x["titre"] for x in c) == ["Questions de jardinage", "Recette du pain au levain"], c
        claude = next(x for x in c if x["service"] == "Claude")
        kagi = next(x for x in c if x["service"] == "Kagi")
        assert claude["y"] > kagi["y"], "la plus ancienne visite plus haut (le temps descend)"
        assert claude["adresse"] == A and not claude["attend"]

        # Flora › Ouvrir › Sessions : le compte, et de quoi permettre les notifications
        await pg.evaluate("document.getElementById('sessions').click()")
        await pg.wait_for_timeout(1000)
        carte = pg.locator(".flora-bulle-fil li", has_text="Tes sessions ailleurs").last
        texte = await carte.text_content()
        assert "2 dans l'espace" in texte and "Claude (1)" in texte and "Kagi (1)" in texte, texte
        assert "pas encore permises" in texte, texte
        await pg.screenshot(path="/tmp/florilege-sessions-flora.png")
        await carte.locator('button[data-choix="notifications"]').click()
        await pg.wait_for_timeout(300)
        assert await pg.evaluate("window.__notifsPermises") is True

        # une notification de Claude qui nomme la session : la carte dorée, et Flora le dit
        await pg.evaluate("""(() => {
          window.__notifs.push({ paquet: 'com.anthropic.claude', app: 'Claude', titre: 'Recette du pain au levain', texte: 'Claude a répondu', t: Date.now() - 60e3 },
                               { paquet: 'com.android.chrome', app: 'Chrome', titre: 'Promo', texte: 'Achetez', sous: 'boutique.exemple', t: Date.now() });
          window.florilegeSessions();
        })()""")
        await pg.wait_for_timeout(1500)
        claude = next(x for x in await pg.evaluate(cartes) if x["service"] == "Claude")
        assert claude["attend"] is True, claude
        assert "A répondu à" in claude["texte"]
        # personne ne l'a demandé : c'est une nouvelle (14 déc.), qui n'entre dans le fil que si on la touche
        assert await pg.text_content(".flora-nouvelles") == "1 nouvelle ›"
        assert await pg.locator(".flora-bulle-fil li", has_text="pendant ton absence").count() == 0
        await pg.evaluate("document.querySelector('.flora-nouvelles').click()")
        dit = await pg.locator(".flora-bulle-fil li", has_text="pendant ton absence").last.text_content()
        assert "Claude « Recette du pain au levain »" in dit, dit

        # de près : la page vivante propose de la rouvrir chez elle
        await pg.evaluate("document.getElementById('scene').dispatchEvent(new PointerEvent('pointerdown'))")   # la bulle se range
        await pg.evaluate(f"__essai.allerA({claude['i']})")
        await pg.wait_for_timeout(2500)
        page = await pg.evaluate("__essai.page()")
        assert page and page["lien"] == "rouvrir chez Claude" and page["href"] == A, page
        await pg.screenshot(path="/tmp/florilege-sessions-carte.png")
        await pg.evaluate("document.querySelector('#page .lien').click()")
        await pg.wait_for_timeout(300)
        assert await pg.evaluate("window.__ouvertes") == [[A, "com.android.chrome"]], "rouverte dans Chrome, pas comme un lien"
        assert len(ctx.pages) == 1, "pas d'onglet ouvert par la page"


        # on y retourne : elle descend avec le présent et n'attend plus
        await pg.evaluate(f"window.__passages.push({{ url: '{A}', titre: 'Recette du pain au levain - Claude', navigateur: 'Chrome', t: Date.now() }}); window.florilegeSessions()")
        await pg.wait_for_timeout(1500)
        claude2 = next(x for x in await pg.evaluate(cartes) if x["service"] == "Claude")
        assert claude2["attend"] is False and claude2["t"] > claude["t"], claude2
        assert claude2["y"] < kagi["y"], "elle est passée sous Kagi"

        # gardé d'une ouverture à l'autre
        await pg.goto(f"http://127.0.0.1:{port}/app/index.html?jeu=petit")
        await pg.wait_for_timeout(4000)
        assert sorted(x["titre"] for x in await pg.evaluate(cartes)) == ["Questions de jardinage", "Recette du pain au levain"]

        # un titre lu dans l'application Claude : plus pris pour une conversation (11 déc. :
        # la liste et les messages de l'appli devenaient des sessions qu'on n'avait pas ouvertes)
        await pg.evaluate("window.__passages.push({ appli: 'com.anthropic.claude', titre: 'Plan du potager', t: Date.now() - 600e3 }, { appli: 'com.anthropic.claude', titre: 'Chats', t: Date.now() - 300e3 }); window.florilegeSessions()")
        await pg.wait_for_timeout(1500)
        assert sorted(x["titre"] for x in await pg.evaluate(cartes)) == ["Questions de jardinage", "Recette du pain au levain"], "pas de carte d'appli"

        # la ligne des Mesures
        await pg.evaluate("document.getElementById('detail').click()")
        await pg.wait_for_timeout(1200)
        mes = await pg.evaluate("document.body.innerText")
        assert "sessions ailleurs : 2 (" in mes and "Claude 1" in mes and "dans une appli" not in mes and "adresses d'IA sans conversation" in mes, mes[-1500:]
        assert "dernier titre lu dans l'appli Claude : « Chats » (pas pris pour une conversation)" in mes, mes[-1500:]

        # la liste dans Flora (« mes sessions ») : une ligne par carte, filtres, Copier, ✕ l'efface,
        # Effacer ces N ; effacées, elles ne reviennent pas quand on y retourne
        await pg.evaluate("document.getElementById('detail').click()")
        await pg.evaluate("document.getElementById('flora').click()")
        await pg.wait_for_timeout(300)
        if await pg.eval_on_selector("#bulle", "b => b.classList.contains('poser')"):
            await pg.evaluate("document.getElementById('flora-bulle-mode').click()")
        await pg.evaluate("document.getElementById('texte').value = 'mes sessions'")
        await pg.evaluate("document.getElementById('poser').click()")
        await pg.wait_for_timeout(800)
        liste = pg.locator(".flora-bulle-fil li", has_text="Tes sessions ailleurs").last
        lignes = await liste.locator("button.ligne").all_text_contents()
        assert len(lignes) == 2 and any(l.startswith("Kagi · Questions de jardinage") for l in lignes) and any(l.startswith("Claude · Recette du pain au levain — ") for l in lignes), lignes
        assert await liste.locator("button.croix").count() == 2
        pieds = await liste.locator("button.pied").all_text_contents()
        assert any("1 mois" in p for p in pieds) and any("Kagi" in p for p in pieds) and any("Copier" in p for p in pieds), pieds
        # filtre de provenance : Kagi seulement, la carte repeinte
        await liste.locator('button[data-choix^="prov:Kagi"]').click()
        await pg.wait_for_timeout(600)
        liste = pg.locator(".flora-bulle-fil li", has_text="Tes sessions ailleurs").last
        assert await liste.locator("button.ligne").all_text_contents() == [l for l in lignes if l.startswith("Kagi")]
        await liste.locator('button[data-choix="prov:"]').click()
        await pg.wait_for_timeout(600)
        liste = pg.locator(".flora-bulle-fil li", has_text="Tes sessions ailleurs").last
        assert len(await liste.locator("button.ligne").all_text_contents()) == 2
        await pg.evaluate("window.__copie = ''; navigator.clipboard.writeText = t => { window.__copie = t; return Promise.resolve(); }")
        await liste.locator('button[data-choix="copier"]').click()
        await pg.wait_for_timeout(600)
        copie = await pg.evaluate("window.__copie")
        assert "Recette du pain au levain" in copie and "visites :" in copie and "Kagi" in copie, copie
        liste = pg.locator(".flora-bulle-fil li", has_text="Tes sessions ailleurs").last
        await pg.screenshot(path="/tmp/florilege-sessions-liste.png")
        await liste.locator("button.croix").nth([l.startswith("Kagi") for l in lignes].index(True)).click()
        await pg.wait_for_timeout(1200)
        assert sorted(x["titre"] for x in await pg.evaluate(cartes)) == ["Recette du pain au levain"]
        assert len(await liste.locator("button.ligne").all_text_contents()) == 1
        await liste.locator('button[data-choix="tout"]').click()
        await pg.wait_for_timeout(1200)
        assert await pg.evaluate(cartes) == []
        assert "Effacée" in await pg.locator(".flora-bulle-fil li").last.text_content()
        await pg.evaluate(f"window.__passages.push({{ url: '{B}', titre: 'Questions de jardinage | Kagi Assistant', navigateur: 'Chrome', t: Date.now() }}); window.florilegeSessions()")
        await pg.wait_for_timeout(1500)
        assert await pg.evaluate(cartes) == [], "effacée, elle ne revient pas en y retournant"
        assert len(await pg.evaluate("JSON.parse(localStorage.getItem('florilege-corbeille-v1'))")) == 2

        assert not erreurs, erreurs
        await b.close()
        print("sessions ailleurs dans la page : cartes à leur visite, Flora et ses choix, dorée après une notification, rouvrir dans le navigateur, pas l'appli, Mesures, la liste, ses filtres, Copier et ses ✕ : bon")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
