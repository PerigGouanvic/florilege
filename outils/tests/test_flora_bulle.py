#!/usr/bin/env python3
"""Essai de la bulle de Flora (chantier flora-bulle), sans IA ni espace.

Ouvre Florilège avec le petit jeu et la fausse Flora (?flora-bulle-essai=1),
dans un Chrome sans écran au format téléphone, puis : ouvre la bulle, parle à
Flora, attend sa réponse, passe en ✎ et pose un texte, déplie les commandes,
tire la poignée ; puis les états de la tête, le petit message replié, les
non-lus, les propositions (oui, corriger, non), la clé et le modèle, la tête
lâchée, accrochée puis décrochée, et dans la bulle seule le presse-papiers
(pont Android simulé). Vérifie le fil et l'absence d'erreur ; garde des captures
d'écran dans /tmp/flora-bulle/.

Usage : python3 outils/tests/test_flora_bulle.py [chemin de Chrome]
"""

import asyncio
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/flora-bulle")

# des écrans inventés, comme la Liseuse les rend (pont Android simulé)
ECRAN_FLEURS = r"""window.__ecran = JSON.stringify({ lasso: true, app: 'Une IA', texte: [
  'Une conversation inventée',
  '1 🌸 Fleur · 2026-12-03 16:04', 'Recadrage : le jardin se lit dans le carnet.', "Bourgeon : décider ce qu'on lit. 🌸",
  '2 🌸 Fleur · 2026-12-03 16:08', 'Décision : seulement le titre. 🌸',
  '3 🌸 Fleur · 2026-12-03 18:46', 'Coupée par le bas…'].join('\n') });
window.FloraBulle = { prendreEcran: () => { const r = window.__ecran; window.__ecran = null; return r; }, pressePapiers: () => '' };"""
ECRAN_SUITE = r"""window.__ecran = JSON.stringify({ lasso: true, app: 'Une IA', texte:
  '2 🌸 Fleur · 2026-12-03 16:08\nDécision : seulement le titre. 🌸\n3 🌸 Fleur · 2026-12-03 18:46\nCoupée par le bas, maintenant entière. 🌸' });
document.dispatchEvent(new Event('visibilitychange'));"""
ECRAN_DEJA = r"""window.__ecran = JSON.stringify({ lasso: true, app: 'Une IA', texte:
  '1 🌸 Fleur · 2026-12-03 16:08\nDécision : seulement  le titre.\n🌸' });
document.dispatchEvent(new Event('visibilitychange'));"""
# tout l'écran (deux touchers) : les fleurs ne s'y prennent plus, seulement au lasso (11 déc.)
ECRAN_VU = r"""window.__ecran = JSON.stringify({ lasso: true, vu: true, app: 'Une IA', texte:
  '🌸 Fleur · 2026-12-03 20:10\nUne fleur vue avec tout l écran.\n🌸' });
document.dispatchEvent(new Event('visibilitychange'));"""
# un lasso qui ne prend rien : Flora dit en petit ce que la Liseuse a vu (12 déc.)
ECRAN_VIDE = r"""window.__ecran = JSON.stringify({ lasso: true, texte: '',
  essais: 'claude (812 nœuds) ; boucle 40,900 → 1000,1500 ; écran 1080×2340 ; textes touchés : 0 ; relu après avoir vidé le cache' });
document.dispatchEvent(new Event('visibilitychange'));"""


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=2, has_touch=True)
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit&flora-bulle-essai=1")
        await pg.wait_for_timeout(2500)
        await pg.evaluate("localStorage.removeItem('florilege-flora-bulle-fil')")

        await pg.click("#flora")
        await pg.wait_for_timeout(300)
        await pg.screenshot(path=str(SORTIE / "1-ouverte.png"))

        await pg.fill("#texte", "Bonjour Flora")
        await pg.click("#poser")
        await pg.wait_for_timeout(1300)
        fil = await pg.eval_on_selector_all(".flora-bulle-fil > li", "l => l.map(x => x.classList[0] + ':' + x.textContent)")
        assert any(f.startswith("personne:Bonjour Flora") for f in fil), fil
        assert any(f.startswith("flora:") for f in fil), fil
        await pg.screenshot(path=str(SORTIE / "2-conversation.png"))

        await pg.click("#flora-bulle-mode")
        assert await pg.eval_on_selector("#bulle", "b => b.classList.contains('poser')")
        await pg.fill("#texte", "Une pensée posée au présent")
        await pg.screenshot(path=str(SORTIE / "3-poser.png"))
        await pg.click("#poser")
        await pg.wait_for_timeout(600)
        fil = await pg.eval_on_selector_all(".flora-bulle-fil > li", "l => l.map(x => x.classList[0])")
        assert "fleur" in fil, fil
        assert await pg.evaluate("__essai.n()") > 0

        await pg.click("#flora")
        await pg.wait_for_timeout(300)
        await pg.click(".flora-bulle-commandes summary")
        await pg.wait_for_timeout(200)
        await pg.screenshot(path=str(SORTIE / "4-commandes.png"))
        assert await pg.is_visible("#tout")

        # tirer la poignée agrandit la bulle
        h0 = await pg.eval_on_selector("#bulle", "b => b.getBoundingClientRect().height")
        poi = await pg.eval_on_selector(".flora-bulle-poignee", "p => { const r = p.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }")
        vers_haut = await pg.eval_on_selector("#bulle", "b => b.classList.contains('vers-haut')")
        await pg.mouse.move(*poi)
        await pg.mouse.down()
        await pg.mouse.move(poi[0], poi[1] + (-150 if vers_haut else 150), steps=6)
        await pg.mouse.up()
        h1 = await pg.eval_on_selector("#bulle", "b => b.getBoundingClientRect().height")
        assert h1 > h0 + 50, (h0, h1)
        await pg.screenshot(path=str(SORTIE / "5-agrandie.png"))

        # ── la tête : l'état de Flora ─────────────────────────────────────────
        await pg.click(".flora-bulle-commandes summary")
        await pg.click("#flora")   # refermer
        await pg.wait_for_timeout(200)
        assert not await pg.is_visible("#bulle")
        for etat in ["ecoute", "reflechit", "propose", "erreur", "sans-ia", "repos"]:
            await pg.evaluate(f"__floraEssai.emettre('flora:etat', {{ etat: '{etat}' }})")
            assert await pg.eval_on_selector("#flora", "f => f.dataset.etat") == etat
            if etat in ("reflechit", "sans-ia"):
                await pg.wait_for_timeout(450)
                await pg.screenshot(path=str(SORTIE / f"8-etat-{etat}.png"), clip={"x": 250, "y": 680, "width": 162, "height": 180})

        # ── bulle fermée : le petit message replié et les non-lus ──────────────
        await pg.evaluate("localStorage.setItem('florilege-flora-nonlus', '0')")
        await pg.evaluate("""__floraEssai.emettre('flora:message', { id: 'r1', de: 'flora', replie: true,
            texte: 'J\\'ai trouvé trois photos de ce jour-là.', quand: Date.now() })""")
        await pg.wait_for_timeout(300)
        assert await pg.is_visible(".flora-replie")
        assert await pg.text_content(".flora-nonlus") == "1"
        tete = await pg.eval_on_selector("#flora", "f => f.getBoundingClientRect().toJSON()")
        rep = await pg.eval_on_selector(".flora-replie", "f => f.getBoundingClientRect().toJSON()")
        # la tête est à droite : le message à sa gauche, dans l'écran, sans la couvrir
        assert rep["right"] <= tete["left"] and rep["left"] >= 0, (rep, tete)
        assert rep["top"] < tete["bottom"] and rep["bottom"] > tete["top"], (rep, tete)
        await pg.evaluate("__floraEssai.emettre('flora:message', { id: 'r2', de: 'flora', texte: 'Et une vidéo.', quand: Date.now() })")
        assert await pg.text_content(".flora-nonlus") == "2"
        await pg.screenshot(path=str(SORTIE / "9-replie.png"))
        await pg.click(".flora-replie")
        await pg.wait_for_timeout(250)
        assert await pg.is_visible("#bulle")
        assert not await pg.is_visible(".flora-nonlus")
        assert not await pg.is_visible(".flora-replie")
        # tête à gauche : le message passe à droite
        await pg.click("#flora")
        await pg.evaluate("localStorage.setItem('florilege-flora-pos', JSON.stringify({x: 14, y: 300}))")
        await pg.evaluate("__floraEssai.emettre('flora:decrocher', {})")
        await pg.evaluate("__floraEssai.emettre('flora:message', { id: 'r3', de: 'flora', replie: true, texte: 'Je suis là.', quand: Date.now() })")
        tete = await pg.eval_on_selector("#flora", "f => f.getBoundingClientRect().toJSON()")
        rep = await pg.eval_on_selector(".flora-replie", "f => f.getBoundingClientRect().toJSON()")
        assert rep["left"] >= tete["right"] and rep["right"] <= 412, (rep, tete)
        await pg.screenshot(path=str(SORTIE / "10-replie-droite.png"))

        # ── les propositions : oui, corriger, non ─────────────────────────────
        await pg.evaluate("window.__reponses = []; __floraEssai.ecouter('flora:reponse', r => __reponses.push(r)); 0")  # « ; 0 » : Playwright appellerait la fonction rendue
        await pg.evaluate("__floraEssai.emettre('flora:proposition', { id: 'p1', action: 'voler', args: { id: 'x' }, resume: 'Je t\\'emmène à la photo du lac ?' })")
        assert await pg.text_content(".flora-nonlus") == "2"   # r3 + p1
        await pg.click("#flora")
        await pg.wait_for_timeout(200)
        carte = "li.proposition[data-id=p1]"
        assert await pg.eval_on_selector_all(f"{carte} button", "l => l.map(b => b.textContent)") == ["Oui", "Corriger", "Non"]
        await pg.screenshot(path=str(SORTIE / "11-proposition.png"))
        await pg.click(f"{carte} button[data-choix=accepte]")
        await pg.wait_for_timeout(200)
        # une action sur la vue, acceptée : la bulle se referme pour laisser voir l'espace
        assert not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')")
        await pg.click("#flora")
        await pg.wait_for_timeout(800)   # la fausse Flora fait semblant, puis flora:fait
        assert await pg.evaluate("__reponses.at(-1)") == {"id": "p1", "choix": "accepte"}, (await pg.evaluate("__reponses"), await pg.text_content(carte))
        assert "Fait." in await pg.text_content(carte)
        assert await pg.eval_on_selector_all(f"{carte} button", "l => l.length") == 0
        await pg.screenshot(path=str(SORTIE / "12-faite.png"))

        await pg.evaluate("__floraEssai.emettre('flora:proposition', { id: 'p2', action: 'cadrer', args: {}, resume: 'Je te montre juillet ?' })")
        await pg.click("li.proposition[data-id=p2] button[data-choix=corrige]")
        assert "changer" in await pg.get_attribute("#texte", "placeholder")
        n_dire = await pg.evaluate("window.__dits = 0; __floraEssai.ecouter('flora:dire', () => __dits++); 0")
        await pg.fill("#texte", "Plutôt août")
        await pg.click("#poser")
        await pg.wait_for_timeout(200)
        assert await pg.evaluate("__reponses.at(-1)") == {"id": "p2", "choix": "refuse", "correction": "Plutôt août"}
        assert await pg.evaluate("__dits") == n_dire   # la correction n'est pas un message à Flora
        assert "Corrigé" in await pg.text_content("li.proposition[data-id=p2]")
        await pg.wait_for_timeout(900)   # la fausse Flora repropose avec la correction
        assert "Plutôt août" in await pg.eval_on_selector_all("li.proposition", "l => l.at(-1).textContent")

        await pg.evaluate("__floraEssai.emettre('flora:proposition', { id: 'p3', action: 'disperser', args: {}, resume: 'Je range tout ?' })")
        await pg.click("li.proposition[data-id=p3] button[data-choix=refuse]")
        assert await pg.evaluate("__reponses.at(-1)") == {"id": "p3", "choix": "refuse"}
        assert "Refusé" in await pg.text_content("li.proposition[data-id=p3]")
        await pg.evaluate("__floraEssai.emettre('flora:fait', { id: 'inconnu', ok: false })")   # sans carte : rien
        await pg.screenshot(path=str(SORTIE / "13-propositions.png"))
        # la carte garde son état d'une ouverture à l'autre
        fil_garde = await pg.evaluate("JSON.parse(localStorage.getItem('florilege-flora-bulle-fil')).filter(m => m.de === 'proposition').map(m => [m.id, m.etat])")
        assert {k: v for k, v in fil_garde if k in ("p1", "p2", "p3")} == {"p1": "faite", "p2": "corrigee", "p3": "refusee"}, fil_garde

        # ── une question de Flora : ses réponses se touchent, dites comme écrites ──
        await pg.evaluate("window.__textes = []; __floraEssai.ecouter('flora:dire', d => __textes.push(d.texte)); 0")
        await pg.evaluate("__floraEssai.emettre('flora:message', { id: 'q1', de: 'flora', texte: 'Je cherche où ?', reponses: ['Dans mes notes', 'Dans mes vidéos'], quand: Date.now() })")
        assert await pg.eval_on_selector_all("li[data-id=q1] button", "l => l.map(b => b.textContent)") == ["Dans mes notes", "Dans mes vidéos"]
        await pg.click("li[data-id=q1] button >> text=Dans mes vidéos")
        await pg.wait_for_timeout(200)
        assert await pg.evaluate("__textes.at(-1)") == "Dans mes vidéos"
        assert "Dans mes vidéos" in await pg.text_content("li[data-id=q1]")
        assert await pg.eval_on_selector_all("li[data-id=q1] button", "l => l.length") == 0
        dits = await pg.eval_on_selector_all(".flora-bulle-fil li.personne", "l => l.map(x => x.textContent)")
        assert dits and "Dans mes vidéos" in dits[-1], dits
        await pg.screenshot(path=str(SORTIE / "13b-reponses.png"))
        # bulle fermée, une question compte comme un non-lu
        await pg.click("#flora")
        await pg.wait_for_timeout(200)
        await pg.evaluate("localStorage.setItem('florilege-flora-nonlus', '0')")
        await pg.evaluate("__floraEssai.emettre('flora:message', { id: 'q2', de: 'flora', texte: 'On y va ?', reponses: ['Oui', 'Non'], quand: Date.now() })")
        await pg.wait_for_timeout(200)
        assert await pg.text_content(".flora-nonlus") == "1"
        await pg.click("#flora")
        await pg.wait_for_timeout(200)

        # ── Outils : la clé et le modèle ──────────────────────────────────────
        await pg.evaluate("window.__cles = 0; __floraEssai.ecouter('flora:cle', () => __cles++); 0")
        await pg.click(".flora-bulle-commandes summary")   # ⋯ : les plus utilisées
        await pg.click(".flora-bulle-commandes summary")   # tout : la clé est dans Outils
        await pg.wait_for_timeout(200)
        await pg.eval_on_selector("#flora-cle", "c => c.scrollIntoView()")
        assert await pg.get_attribute("#flora-cle", "type") == "password"
        await pg.fill("#flora-cle", "sk-or-inventee-0123456789")
        await pg.press("#flora-cle", "Enter")
        assert await pg.evaluate("localStorage.getItem('florilege-flora-cle-openrouter')") == "sk-or-inventee-0123456789"
        assert await pg.input_value("#flora-cle") == ""
        assert "gardée" in await pg.get_attribute("#flora-cle", "placeholder")
        assert "0123456789" not in await pg.evaluate("document.body.innerHTML")
        assert await pg.is_visible(".flora-cle-oublier")
        await pg.fill("#flora-modele", "exemple/modele-invente")
        await pg.press("#flora-modele", "Enter")
        await pg.wait_for_timeout(100)
        assert await pg.evaluate("localStorage.getItem('florilege-flora-modele')") == "exemple/modele-invente"
        assert await pg.evaluate("__cles") == 2
        assert await pg.is_visible("#bulle")   # remplir la clé ne referme pas la bulle
        await pg.screenshot(path=str(SORTIE / "14-cle.png"))
        await pg.click(".flora-cle-oublier")
        assert await pg.evaluate("localStorage.getItem('florilege-flora-cle-openrouter')") is None
        assert not await pg.is_visible(".flora-cle-oublier")
        await pg.click(".flora-bulle-commandes summary")
        await pg.click("#flora")   # refermer

        # ── la tête dans l'espace : lâchée, levée, accrochée, décrochée ────────
        await pg.evaluate("window.__tete = []; for (const t of ['flora:lachee', 'flora:levee']) __floraEssai.ecouter(t, d => __tete.push([t, d])); 0")
        c = await pg.eval_on_selector("#flora", "f => { const r = f.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }")
        await pg.mouse.move(*c)
        await pg.mouse.down()
        await pg.mouse.move(c[0] + 120, c[1] - 200, steps=8)
        await pg.mouse.up()
        tete = await pg.evaluate("__tete")
        assert [t[0] for t in tete] == ["flora:levee", "flora:lachee"], tete
        lachee = tete[1][1]
        assert abs(lachee["px"] - (c[0] + 120)) < 2 and abs(lachee["py"] - (c[1] - 200)) < 2, (lachee, c)
        assert not await pg.is_visible("#bulle")   # glisser n'ouvre pas la bulle
        retenue = await pg.evaluate("JSON.parse(localStorage.getItem('florilege-flora-pos'))")
        await pg.evaluate("__floraEssai.emettre('flora:suivre', { px: 150, py: 220, visible: true })")
        centre = await pg.eval_on_selector("#flora", "f => { const r = f.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }")
        assert abs(centre[0] - 150) < 1 and abs(centre[1] - 220) < 1, centre
        await pg.screenshot(path=str(SORTIE / "15-accrochee.png"))
        await pg.evaluate("__floraEssai.emettre('flora:suivre', { px: 150, py: 2000, visible: false })")
        assert not await pg.is_visible("#flora")
        assert await pg.evaluate("JSON.parse(localStorage.getItem('florilege-flora-pos'))") == retenue   # suivre ne change pas la place retenue
        await pg.evaluate("__floraEssai.emettre('flora:decrocher', {})")
        assert await pg.is_visible("#flora")
        pos = await pg.eval_on_selector("#flora", "f => [f.getBoundingClientRect().x, f.getBoundingClientRect().y]")
        assert abs(pos[0] - retenue["x"]) < 1 and abs(pos[1] - retenue["y"]) < 1, (pos, retenue)

        assert not erreurs, erreurs

        # la bulle seule (bulle.html, ouverte par la bulle Android) : même fil,
        # et ce qu'on y pose rejoint la carte quand on y revient
        seule = await ctx.new_page()
        await seule.set_viewport_size({"width": 360, "height": 640})
        seule.on("pageerror", lambda e: erreurs.append(str(e)))
        await seule.goto(f"http://127.0.0.1:{port}/app/bulle.html")
        await seule.wait_for_timeout(800)
        fil = await seule.eval_on_selector_all(".flora-bulle-fil > li", "l => l.map(x => x.classList[0])")
        assert "fleur" in fil and "personne" in fil, fil
        if not await seule.eval_on_selector("#bulle", "b => b.classList.contains('poser')"):
            await seule.click("#flora-bulle-mode")
        n0 = await pg.evaluate("__essai.n()")
        await seule.fill("#texte", "Posée depuis la bulle")
        await seule.click("#poser")
        await seule.wait_for_timeout(300)
        ecrits = await seule.evaluate("JSON.parse(localStorage.getItem('florilege-ecrits-v1')).map(e => e.texte)")
        assert "Posée depuis la bulle" in ecrits, ecrits
        await seule.screenshot(path=str(SORTIE / "6-seule.png"))
        await pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
        await pg.wait_for_timeout(500)
        assert await pg.evaluate("__essai.n()") == n0 + 1
        # ce que l'assistant du téléphone a vu (pont simulé) : Flora le dit et prépare l'adresse
        await seule.add_init_script("""window.FloraBulle = { prendreEcran: (() => { let s = JSON.stringify({ titre: 'Une page inventée', app: 'Navigateur', url: 'https://exemple.org/article', texte: 'Premier paragraphe inventé.\\n'.repeat(400) }); return () => { const r = s; s = null; return r; }; })() };""")
        await seule.reload()
        await seule.wait_for_timeout(800)
        # un seul message de Flora porte l'adresse (lien titré) et le geste ; le champ reste libre
        href = await seule.eval_on_selector_all(".flora-bulle-fil li.adresse a", "l => l.at(-1).href")
        assert "exemple.org/article" in href, href
        assert "exemple.org/article" not in await seule.input_value("#texte")
        await seule.eval_on_selector_all(".flora-bulle-fil li.adresse button[data-choix=poser]", "l => l.at(-1).click()")
        await seule.wait_for_timeout(200)
        ecrits = await seule.evaluate("JSON.parse(localStorage.getItem('florilege-ecrits-v1')).map(e => e.texte)")
        assert any("exemple.org/article" in e for e in ecrits), ecrits
        assert "Plantée" in await seule.eval_on_selector_all(".flora-bulle-fil li.adresse", "l => l.at(-1).textContent")
        # le texte entier de la page : replié, déplié d'un toucher
        assert await seule.is_visible("li.page .flora-page-tete")
        assert not await seule.is_visible("li.page .flora-page-corps")
        await seule.click("li.page .flora-page-tete")
        assert await seule.is_visible("li.page .flora-page-corps")
        assert len(await seule.inner_text("li.page .flora-page-corps")) > 10000
        await seule.screenshot(path=str(SORTIE / "7-ecran.png"))

        # des fleurs écrites par une IA, entourées au lasso de la pastille : Flora
        # les nomme, propose de les planter à leur heure ; la coupée attend ; pas deux fois
        fl = await ctx.new_page()
        await fl.set_viewport_size({"width": 360, "height": 640})
        fl.on("pageerror", lambda e: erreurs.append(str(e)))
        await fl.add_init_script(ECRAN_FLEURS)
        await fl.goto(f"http://127.0.0.1:{port}/app/bulle.html")
        await fl.wait_for_timeout(800)
        carte = await fl.eval_on_selector_all(".flora-bulle-fil > li", "l => l.at(-1).textContent")
        assert "2 fleurs dans Une IA" in carte and "16 h 04" in carte and "Décision : seulement le titre." in carte, carte
        assert "Une autre est coupée" in carte, carte
        await fl.screenshot(path=str(SORTIE / "18-fleurs-vues.png"))
        await fl.eval_on_selector_all(".flora-bulle-fil > li button[data-choix=planter]", "l => l.at(-1).click()")
        await fl.wait_for_timeout(200)
        ecrits = await fl.evaluate("JSON.parse(localStorage.getItem('florilege-ecrits-v1'))")
        plantees = [e for e in ecrits if e["texte"].startswith("🌸 Fleur · 2026-12-03")]
        assert len(plantees) == 2, plantees
        assert plantees[0]["texte"] == ("🌸 Fleur · 2026-12-03 16:04\nRecadrage : le jardin se lit dans le carnet.\n"
                                        "Bourgeon : décider ce qu'on lit."), plantees
        assert await fl.evaluate("new Date(2026, 11, 3, 16, 4).getTime()") == plantees[0]["t"]
        dit = await fl.eval_on_selector_all(".flora-bulle-fil > li", "l => l.at(-1).textContent")
        assert "Plantées : 2 fleurs, de 3 déc., 16 h 04 à 3 déc., 16 h 08" in dit, dit
        # la page a défilé : la coupée est entière, l'autre est déjà plantée
        await fl.evaluate(ECRAN_SUITE)
        await fl.wait_for_timeout(300)
        carte = await fl.eval_on_selector_all(".flora-bulle-fil > li", "l => l.at(-1).textContent")
        assert "une fleur dans Une IA" in carte and "18 h 46" in carte and "et 1 déjà plantée" in carte, carte
        assert "coupée" not in carte.replace("Coupée par le bas", ""), carte
        await fl.evaluate(ECRAN_DEJA)
        await fl.wait_for_timeout(300)
        assert "déjà plantée" in await fl.eval_on_selector_all(".flora-bulle-fil > li", "l => l.at(-1).textContent")
        await fl.evaluate(ECRAN_VU)
        await fl.wait_for_timeout(300)
        fil = await fl.eval_on_selector_all(".flora-bulle-fil > li", "l => l.slice(-3).map(x => x.textContent).join(' | ')")
        assert "Je vois" in fil and "20 h 10" not in fil, fil
        await fl.evaluate(ECRAN_VIDE)
        await fl.wait_for_timeout(300)
        dit = await fl.eval_on_selector_all(".flora-bulle-fil > li", "l => l.at(-1).textContent")
        assert "rien pu lire dans ton lasso" in dit and "bouton Copier" in dit and "claude (812 nœuds)" in dit and "relu après" in dit, dit
        await fl.close()

        # le presse-papiers (pont Android simulé) : une adresse nouvelle est préparée, une seule fois
        pp = await ctx.new_page()
        await pp.set_viewport_size({"width": 360, "height": 640})
        pp.on("pageerror", lambda e: erreurs.append(str(e)))
        await pp.add_init_script("""window.__presse = 'Regarde ça : https://exemple.org/copiee/page?x=1.';
            window.FloraBulle = { prendreEcran: () => null, pressePapiers: () => window.__presse };""")
        await pp.goto(f"http://127.0.0.1:{port}/app/bulle.html")
        await pp.wait_for_timeout(600)
        if await pp.eval_on_selector("#bulle", "b => b.classList.contains('poser')"):
            await pp.click("#flora-bulle-mode")   # partir de 💬 : Flora doit passer d'elle-même en ✎
        await pp.fill("#texte", "")
        await pp.evaluate("localStorage.removeItem('florilege-flora-presse-papiers-vus')")
        await pp.reload()
        await pp.wait_for_timeout(600)
        # personne ne l'a demandé : une nouvelle (14 déc.), qui n'entre dans le fil que si on la touche
        assert await pp.text_content(".flora-nouvelles") == "1 nouvelle ›"
        avant_adresses = await pp.eval_on_selector_all(".flora-bulle-fil li.adresse", "l => l.length")
        await pp.click(".flora-nouvelles")
        assert await pp.eval_on_selector_all(".flora-bulle-fil li.adresse", "l => l.length") == avant_adresses + 1
        dernier = await pp.eval_on_selector_all(".flora-bulle-fil li.adresse", "l => l.at(-1).textContent")
        assert "https://exemple.org/copiee/page?x=1" in dernier and "x=1." not in dernier, dernier
        assert await pp.input_value("#texte") == ""
        await pp.screenshot(path=str(SORTIE / "16-presse-papiers.png"))
        n = await pp.eval_on_selector_all(".flora-bulle-fil li", "l => l.length")
        await pp.evaluate("window.dispatchEvent(new Event('flora-focus'))")   # déjà proposée : rien
        assert await pp.eval_on_selector_all(".flora-bulle-fil li", "l => l.length") == n
        await pp.evaluate("window.__presse = 'du texte sans adresse'; window.dispatchEvent(new Event('flora-focus'))")
        assert await pp.eval_on_selector_all(".flora-bulle-fil li", "l => l.length") == n
        # une nouvelle adresse pendant qu'on écrit : mise de côté, et le champ n'est pas écrasé
        await pp.fill("#texte", "Ce que j'écris")
        await pp.evaluate("window.__presse = 'https://exemple.org/autre'; window.dispatchEvent(new Event('flora-focus'))")
        assert await pp.text_content(".flora-nouvelles") == "1 nouvelle ›"
        await pp.click(".flora-nouvelles")
        assert "exemple.org/autre" in await pp.eval_on_selector_all(".flora-bulle-fil li.adresse", "l => l.at(-1).textContent")
        assert await pp.input_value("#texte") == "Ce que j'écris"
        assert await pp.evaluate("localStorage.getItem('florilege-flora-nonlus')") == "0"   # ouverte, tout est lu
        # le texte qui circule : un bloc à copier, un extrait donné à Flora puis retiré
        await ctx.grant_permissions(["clipboard-read", "clipboard-write"])
        await pg.bring_to_front()
        if not await pg.eval_on_selector("#bulle", "b => b.classList.contains('visible')"):
            await pg.click("#flora")
        await pg.evaluate("""__floraEssai.emettre('flora:message', { id: 'bloc1', de: 'flora', texte: 'Voici pour Kagi :\\n```\\nUne question inventée à copier.\\n```', quand: Date.now() })""")
        await pg.wait_for_timeout(300)
        await pg.click("li[data-id='bloc1'] .flora-bloc-copier")
        await pg.wait_for_timeout(200)
        assert await pg.evaluate("navigator.clipboard.readText()") == "Une question inventée à copier."
        await pg.evaluate("""() => { const t = document.querySelector("li[data-id='bloc1'] .flora-bloc-texte");
          const r = document.createRange(); r.selectNodeContents(t); getSelection().removeAllRanges(); getSelection().addRange(r); }""")
        await pg.wait_for_timeout(300)
        assert await pg.is_visible("#flora-vers-flora")
        await pg.click("#flora-vers-flora")
        await pg.wait_for_timeout(200)
        ex = await pg.evaluate("JSON.parse(localStorage.getItem('florilege-flora-extraits'))")
        assert ex and ex[-1]["texte"] == "Une question inventée à copier.", ex
        await pg.screenshot(path=str(SORTIE / "17-extrait.png"))
        await pg.click("li.extrait:last-of-type .flora-extrait-retirer")
        assert await pg.evaluate("JSON.parse(localStorage.getItem('florilege-flora-extraits')).length") == len(ex) - 1
        assert not erreurs, erreurs
        await b.close()
        print("bulle : fil, réponse, fleur, commandes, poignée, état, replié, non-lus, propositions, clé, "
              "tête dans l'espace, bulle seule, écran vu, fleurs vues, presse-papiers, blocs, extraits : bon")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
