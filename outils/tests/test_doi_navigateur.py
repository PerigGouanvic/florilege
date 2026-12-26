#!/usr/bin/env python3
"""Les DOI confiés à Flora, dans un navigateur, sans réseau. Données inventées ; la réserve de
l'application (Reserve.java) est simulée. Une liste copiée est gardée une seule fois, sans demander ;
deux DOI dans un texte ne le sont pas ; la pastille lâchée sur un champ propose « Coller les DOI ici » ;
l'état, remettre, arrêter ; une ancienne application ne fait rien de travers. Dans l'espace, une liste
partagée va à la réserve et ne devient pas une carte.

Usage : python3 outils/tests/test_doi_navigateur.py
"""

import asyncio
import json
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

RESERVE = """window.__r = { attente: [], colles: [], lieux: {}, pause: false }; window.__gestes = []; window.__presse = ''; window.__ecrans = [];
const reserve = (g, a) => { window.__gestes.push([g, a]); const r = window.__r, plus = {};
  if (g === 'ajouter') { const l = JSON.parse(a), n = l.filter(d => !r.attente.includes(d) && !r.colles.includes(d));
    plus.deja = l.filter(d => r.attente.includes(d)).length; plus.dejaColles = l.filter(d => r.colles.includes(d)).length; plus.ajoutes = n.length; r.attente.push(...n); }
  if (g === 'remettre' && r.colles.length) r.attente.unshift(r.colles.pop());
  if (g === 'site') r.site = a ? new URL(a).hostname : '';
  if (g === 'pause') r.pause = true; if (g === 'reprendre') r.pause = false;
  return JSON.stringify({ ...r, ...plus, acces: true, prudente: !window.__ancienne }); };
"""
BULLE = RESERVE + """window.FloraBulle = { prendreEcran: () => window.__ecrans.shift() || null, pressePapiers: () => window.__presse,
  ecrireIci: () => true, ouvrirFlorilege: () => {}, reserve };"""
VIEILLE = """window.FloraBulle = { prendreEcran: () => null, pressePapiers: () => window.__presse || '', ecrireIci: () => true, ouvrirFlorilege: () => {} };"""
ESPACE = RESERVE + """window.__partages = [];
window.Florilege = { partages: () => { const p = JSON.stringify(window.__partages); window.__partages = []; return p; }, version: () => '20261225-1430', reserve };"""
LISTE = "\n".join(f"10.9999/invente.{k}" for k in range(31))


async def dire(pg, texte):
    await pg.locator("#texte").fill(texte)
    await pg.keyboard.press("Enter")
    await pg.wait_for_timeout(400)


async def essai(port):
    erreurs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(**({"executable_path": CHROME} if CHROME else {}))
        ctx = await b.new_context(viewport={"width": 360, "height": 640})
        pg = await ctx.new_page()
        await pg.add_init_script(BULLE)
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/bulle.html")
        await pg.wait_for_timeout(800)
        fil = pg.locator(".flora-bulle-fil > li")
        relire = "document.dispatchEvent(new Event('visibilitychange'))"

        # copiée, une liste est gardée, une seule fois ; deux DOI dans un texte, non
        await pg.evaluate("window.__presse = 'Voir 10.9999/a et 10.9999/b.';" + relire)
        await pg.wait_for_timeout(300)
        assert await pg.evaluate("window.__r.attente.length") == 0, "deux DOI : pas une liste"
        await pg.evaluate(f"window.__presse = {json.dumps(LISTE)};" + relire)
        await pg.wait_for_timeout(300)
        await pg.evaluate(relire)
        await pg.wait_for_timeout(300)
        assert await pg.evaluate("window.__r.attente.length") == 31
        assert await pg.evaluate("window.__gestes.filter(g => g[0] === 'ajouter').length") == 1, "une seule fois"
        assert await fil.filter(has_text="31 DOI gardés").count() == 1

        # la pastille sur un champ : le geste part, une seule fois
        await pg.evaluate("window.__ecrans.push(JSON.stringify({ saisie: true, app: 'Chrome', url: 'https://biblio.example/', texte: '' }));" + relire)
        await pg.wait_for_timeout(400)
        await fil.last.locator('button[data-choix="doi"]').click()
        assert await pg.evaluate("window.__gestes.filter(g => g[0] === 'ici').length") == 1

        # l'état, remettre, arrêter
        await pg.evaluate("window.__r.colles.push(window.__r.attente.shift())")
        await dire(pg, "où en sont les DOI ?")
        t = await fil.last.text_content()
        assert "31 DOI en tout : 30 à coller, 1 déjà collé" in t and "invente.0" in t, t
        # les deux phrases du téléphone (25 déc.), et la suite sans nommer les DOI
        for phrase in ["Il y a combien de DOI en tout", "Où en en sont les doi", "et il en reste combien ?"]:
            await dire(pg, phrase)
            assert "31 DOI en tout" in await fil.last.text_content(), phrase
        # la pastille lâchée sur Copier : le presse-papiers et le geste apportent la même liste, dite une fois
        QUATRE = "\n".join(f"10.8888/autre.{k}" for k in range(4))
        n = await fil.count()
        await pg.evaluate(f"window.__presse = {json.dumps(QUATRE)}; window.__ecrans.push(JSON.stringify({{ copie: true, app: 'Chrome', url: 'https://claude.example/', texte: '' }}));" + relire)
        await pg.wait_for_timeout(700)
        assert await fil.count() == n + 1, [await fil.nth(k).text_content() for k in range(n, await fil.count())]
        assert "4 DOI gardés, 34 à coller en tout" in await fil.last.text_content()
        await pg.evaluate("window.__r.attente.splice(30)")
        # tout jeter : seulement si on le confirme
        await dire(pg, "vide les DOI")
        assert "30 DOI ne sont pas encore collés" in await fil.last.text_content()
        await fil.last.locator('button[data-choix="etat"]').click()
        await pg.wait_for_timeout(300)
        assert await pg.evaluate("window.__r.attente.length") == 30
        await fil.last.locator('button[data-choix="remettre"]').click()
        await pg.wait_for_timeout(300)
        assert await pg.evaluate("window.__r.attente[0]") == "10.9999/invente.0"
        await fil.last.locator('button[data-choix="pause"]').click()
        await pg.wait_for_timeout(300)
        assert "C'est arrêté" in await fil.last.text_content()
        # une liste neuve ne la relance pas ; « Reprendre », oui
        await dire(pg, "10.7777/neuf.1 10.7777/neuf.2 10.7777/neuf.3")
        assert "je le reste" in await fil.last.text_content(), await fil.last.text_content()
        await fil.last.locator('button[data-choix="reprendre"]').click()
        await pg.wait_for_timeout(300)
        assert await pg.evaluate("window.__r.pause") is False
        # « arrête », sans dire de quoi (26 déc.) ; une plainte montre le bouton
        for phrase in ["arrête", "arrête de me coller des choses"]:
            await pg.evaluate("window.__r.pause = false")
            await dire(pg, phrase)
            assert await pg.evaluate("window.__r.pause") is True, phrase
            assert "C'est arrêté" in await fil.last.text_content(), phrase
        await pg.evaluate("window.__r.pause = false")
        await dire(pg, "tu me colles encore des affaires")
        await fil.last.locator('button[data-choix="pause"]').click()
        await pg.wait_for_timeout(300)
        assert await pg.evaluate("window.__r.pause") is True
        # on rouvre Flora pendant qu'elle colle : Arrêter est là, sans rien écrire, une seule fois
        await pg.evaluate("window.__r.pause = false; window.__r.colles.push('10.9999/z'); window.__presse = '';" + relire)
        await pg.evaluate(relire)
        await pg.wait_for_timeout(300)
        assert "Je colle tes DOI" in await fil.last.text_content()
        assert await fil.filter(has_text="Je colle tes DOI", has=pg.locator('button[data-choix="pause"]')).count() == 1, "une seule fois"
        await fil.last.locator('button[data-choix="pause"]').click()
        await pg.wait_for_timeout(300)
        assert await pg.evaluate("window.__r.pause") is True
        await pg.evaluate("window.__r.attente = window.__r.attente.filter(d => !d.includes('neuf')); window.__r.colles = window.__r.colles.filter(d => d !== '10.9999/z')")
        # le site, dit comme on parle
        await dire(pg, 'Flora, pour la suite, le site sera "https://biblio.example/"')
        assert await pg.evaluate("window.__r.site") == "biblio.example"
        assert "C'est retenu : biblio.example" in await fil.last.text_content()
        # la liste dite à Flora : rien de neuf
        await dire(pg, LISTE.replace("\n", " "))
        assert "Rien de neuf" in await fil.last.text_content()

        # l'application d'avant, qui recolle dans la case qu'on efface : ouvrir Flora l'arrête, et elle le dit
        avant = await (await b.new_context(viewport={"width": 360, "height": 640})).new_page()
        await avant.add_init_script(BULLE + "window.__ancienne = true; window.__r.attente = ['10.9999/a', '10.9999/b']; window.__r.colles = ['10.9999/c'];")
        avant.on("pageerror", lambda e: erreurs.append(str(e)))
        await avant.goto(f"http://127.0.0.1:{port}/app/bulle.html")
        await avant.wait_for_timeout(800)
        assert await avant.evaluate("window.__r.pause") is True, "ouvrir Flora suffit à l'arrêter"
        assert "Je me suis arrêtée de coller" in await avant.locator(".flora-bulle-fil > li").last.text_content()
        await avant.screenshot(path="/tmp/doi-arret.png")
        await dire(avant, "arrête")
        assert "C'est arrêté" in await avant.locator(".flora-bulle-fil > li").last.text_content()

        # une ancienne application : la liste copiée ne dérange rien
        vieux = await (await b.new_context(viewport={"width": 360, "height": 640})).new_page()
        await vieux.add_init_script(VIEILLE)
        vieux.on("pageerror", lambda e: erreurs.append(str(e)))
        await vieux.goto(f"http://127.0.0.1:{port}/app/bulle.html")
        await vieux.wait_for_timeout(600)
        await vieux.evaluate(f"window.__presse = {json.dumps(LISTE)};" + relire)
        await vieux.wait_for_timeout(300)
        assert await vieux.locator(".flora-bulle-fil li", has_text="DOI").count() == 0

        # l'espace : partagée, une liste va à la réserve ; un autre partage reste une carte
        esp = await (await b.new_context(viewport={"width": 360, "height": 640})).new_page()
        await esp.add_init_script(ESPACE + f"window.__partages = [{{ texte: {json.dumps(LISTE)}, t: Date.now() }}, {{ texte: 'Un partage inventé', t: Date.now() }}];")
        esp.on("pageerror", lambda e: erreurs.append(str(e)))
        await esp.goto(f"http://127.0.0.1:{port}/app/index.html")
        await esp.wait_for_function("(localStorage.getItem('florilege-ecrits-v1') || '').includes('partage inventé')", timeout=15000)
        assert await esp.evaluate("window.__r.attente.length") == 31
        assert "invente.0" not in await esp.evaluate("localStorage.getItem('florilege-ecrits-v1')"), "pas une carte"
        assert not erreurs, erreurs
        await b.close()
    print("doi, navigateur : ok")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
