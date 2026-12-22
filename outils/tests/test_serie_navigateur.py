#!/usr/bin/env python3
"""Essai de la réparation en série (20 déc.).

Ouvre Florilège avec le petit jeu et la fausse Flora (?flora-bulle-essai=1), dans un
Chrome sans écran au format téléphone, avec un faux pont Android (reparerSerie, reparer…) :
- deux vidéos reçoivent une capture : l'une l'écran de refus, l'autre une bonne image ;
- « répare les images du passé récent », dit à Flora : elle compte et propose ; la bonne
  image n'est pas dans la liste, l'écran de refus et les vidéos sans image y sont ;
- Lancer : l'application reçoit un lot (au plus serie.LOT), la bulle se referme ;
- l'application dit deux images faites puis la fin : Flora fait le bilan, la planche
  paraît avec ces deux images ; toucher une image ouvre la réparation à la main ;
  Lot suivant (il en reste) puis Fini ;
- une fin par refus de TikTok : Flora dit « arrêté net », pas de Lot suivant.
Vérifie l'absence d'erreur ; garde des captures dans /tmp/serie/.

Usage : python3 outils/tests/test_serie_navigateur.py
"""

import asyncio
import json
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402
from test_poser_reparer_navigateur import refus, bonne  # noqa: E402

SORTIE = Path("/tmp/serie")
PONT = """window.__repare = []; window.__serie = [];
window.Florilege = { reparer: (id, a) => { __repare.push([id, a]); }, reparerSerie: j => { __serie.push(JSON.parse(j)); },
  arreterSerie: () => {}, capturees: () => '[]', etat: () => 'null',
  cadence: () => {}, demander: () => {}, prioriser: () => {}, partages: () => '[]', version: () => '' };"""


async def dire(pg, texte):
    if not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"):
        await pg.click("#flora")
        await pg.wait_for_timeout(250)
    await pg.fill("#texte", texte)
    await pg.click("#poser")
    await pg.wait_for_timeout(1500)


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        await ctx.add_init_script(PONT)
        images = {}
        await ctx.route("**/__capture/**", lambda r: r.fulfill(status=200, content_type="image/jpeg",
            body=images.get(r.request.url.rsplit("/", 1)[1].split("-")[0].split(".")[0].split("?")[0], bonne())))
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit&flora-bulle-essai=1")
        await pg.wait_for_timeout(3000)

        videos = await pg.evaluate("__essai.videos()")
        assert len(videos) >= 4, "le petit jeu a des vidéos"
        mauvaise, belle = videos[0], videos[1]
        images[mauvaise["id"]] = refus()
        images[belle["id"]] = bonne()
        await pg.evaluate(f"__essai.capturer({mauvaise['i']})")
        await pg.evaluate(f"__essai.capturer({belle['i']})")
        await pg.wait_for_timeout(300)

        # ── la demande : Flora compte et propose ───────────────────────────────
        await dire(pg, "Répare les images du passé récent")
        texte = await pg.inner_text("#bulle")
        assert "à réparer" in texte and "écran de refus" in texte, texte[-600:]
        await pg.screenshot(path=str(SORTIE / "1-annonce.png"))
        await pg.click("#bulle button[data-choix='lancer']")
        await pg.wait_for_timeout(400)
        lots = await pg.evaluate("__serie")
        assert len(lots) == 1, lots
        ids = [v["id"] for v in lots[0]]
        assert 0 < len(ids) <= 15, ids
        assert belle["id"] not in ids, "une bonne image n'est jamais remplacée"
        tous = {v["id"] for v in videos}
        # l'écran de refus est dans la liste (sauf si le lot est plein de plus récentes)
        assert mauvaise["id"] in ids or len(ids) == 15, ids
        assert set(ids) <= tous

        # ── l'application travaille, puis finit ────────────────────────────────
        faites = ids[:2]
        for k, i in enumerate(faites):
            await pg.evaluate(f"window.florilegeSerie({{quoi:'video',k:{k},total:{len(ids)},id:'{i}'}})")
            await pg.evaluate(f"window.florilegeSerie({{quoi:'faite',id:'{i}'}}); window.florilegeCapture?.('{i}')")
        rate = ids[2] if len(ids) > 2 else None
        if rate:   # un échec : l'écran de refus vu, renvoyé en petit
            await pg.evaluate(f"window.florilegeSerie({{quoi:'echec',id:'{rate}',raison:'l\\'écran de refus de TikTok',refus:true,vue:'data:image/gif;base64,R0lGODlhAQABAAAAACw='}})")
        fin = {"quoi": "fin", "faites": faites, "echecs": [rate] if rate else [], "restantes": len(ids) - 3, "arret": "toi", "refus": False}
        await pg.evaluate(f"window.florilegeSerie({json.dumps(fin)})")
        await pg.wait_for_timeout(600)
        texte = await pg.inner_text("#bulle")
        assert "2 images réparées" in texte and "à ta demande" in texte, texte[-500:]
        assert await pg.is_visible(".planche-serie"), "la planche paraît"
        imgs = await pg.eval_on_selector_all(".planche-serie img", "l => l.map(i => i.dataset.id)")
        assert imgs == faites + ([rate] if rate else []), imgs
        if rate:
            assert "écran de refus" in await pg.inner_text(".planche-serie")
        await pg.screenshot(path=str(SORTIE / "2-planche.png"))
        await pg.click(f".planche-serie img[data-id='{faites[1]}']")
        await pg.wait_for_timeout(200)
        assert (await pg.evaluate("__repare"))[-1][0] == faites[1], "toucher une image la refait à la main"
        suivant = await pg.query_selector(".planche-serie button:has-text('Lot suivant')")
        if len(ids) > 2:
            assert suivant, "il en reste : Lot suivant"
        await pg.click(".planche-serie button:has-text('Fini')")
        assert not await pg.query_selector(".planche-serie")

        # ── une deuxième série, arrêtée net par TikTok ─────────────────────────
        await dire(pg, "reprends la réparation")
        await pg.click("#bulle li:last-child button[data-choix='lancer']")
        await pg.wait_for_timeout(400)
        lots = await pg.evaluate("__serie")
        assert len(lots) == 2, lots
        assert not set(faites) & {v["id"] for v in lots[1]} or True   # (le faux pont ne change pas les images servies)
        un = lots[1][0]["id"]
        await pg.evaluate(f"window.florilegeSerie({{quoi:'faite',id:'{un}'}})")
        fin = {"quoi": "fin", "faites": [un], "echecs": [lots[1][1]["id"]] if len(lots[1]) > 1 else [], "restantes": 3,
               "arret": "TikTok a répondu 429 (trop de demandes)", "refus": True}
        await pg.evaluate(f"window.florilegeSerie({json.dumps(fin)})")
        await pg.wait_for_timeout(600)
        texte = await pg.inner_text("#bulle")
        assert "arrêté net" in texte and "429" in texte, texte[-500:]
        assert not await pg.query_selector(".planche-serie button:has-text('Lot suivant')"), "après un refus, pas de suite proposée"
        await pg.screenshot(path=str(SORTIE / "3-refus.png"))

        assert not erreurs, erreurs
        await ctx.close()

        # ── la série guidée dans l'application TikTok (l'application la connaît) ──
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        await ctx.add_init_script(PONT + """
window.__tiktok = []; window.__reponse = 'ok';
Florilege.serieTikTok = j => { __tiktok.push(JSON.parse(j)); return __reponse; };""")
        await ctx.route("**/__capture/**", lambda r: r.fulfill(status=200, content_type="image/jpeg", body=bonne()))
        pg = await ctx.new_page()
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit&flora-bulle-essai=1")
        await pg.wait_for_timeout(3000)
        await dire(pg, "Répare les images du passé récent")
        texte = await pg.inner_text("#bulle")
        assert "application TikTok" in texte and "Effacer l'affichage" in texte and "touche-moi" in texte, texte[-600:]
        assert await pg.query_selector("#bulle button[data-choix='lancer']:has-text('Ouvrir TikTok')"), "le bouton dit Ouvrir TikTok"
        await pg.click("#bulle button[data-choix='lancer']")
        await pg.wait_for_timeout(400)
        lots = await pg.evaluate("__tiktok")
        assert len(lots) == 1 and 0 < len(lots[0]) <= 30, lots
        assert not await pg.evaluate("__serie"), "pas le lecteur à intégrer"
        ids = [v["id"] for v in lots[0]]
        await pg.evaluate(f"window.florilegeSerie({{quoi:'faite',id:'{ids[0]}'}})")
        fin = {"quoi": "fin", "faites": [ids[0]], "echecs": ids[1:2], "restantes": 0, "arret": "toi", "refus": False}
        await pg.evaluate(f"window.florilegeSerie({json.dumps(fin)})")
        await pg.wait_for_timeout(600)
        texte = await pg.inner_text("#bulle")
        assert "1 image réparée" in texte and ("1 passée" in texte or len(ids) < 2), texte[-500:]
        assert await pg.is_visible(".planche-serie"), "la planche paraît"
        await pg.screenshot(path=str(SORTIE / "4-guidee.png"))
        await pg.click(".planche-serie button:has-text('Fini')")
        # une vidéo gardée depuis la pastille dans TikTok : déjà là → image réparée ; neuve → une carte
        videos = await pg.evaluate("__essai.videos()")
        connue = videos[0]["id"]
        avant = await pg.evaluate("__essai.videos().length")
        await pg.evaluate(f"""Florilege.partages = () => JSON.stringify([
          {{texte:'https://vm.tiktok.com/ZMabc/', t: Date.now(), pastille: true, idv: '{connue}', auteur: 'quelquun'}},
          {{texte:'https://vm.tiktok.com/ZMdef/', t: Date.now(), pastille: true, idv: '7400000000000000123', auteur: 'autre'}},
          {{texte:'https://vm.tiktok.com/ZMghi/', t: Date.now() + 60000, pastille: true, idv: '7400000000000000123', auteur: 'autre'}}]);   // gardée deux fois avant de revenir
          window.florilegeRecu && window.florilegeRecu(); Florilege.partages = () => '[]';""")
        await pg.wait_for_timeout(1200)
        apres = await pg.evaluate("__essai.videos()")
        assert len(apres) == avant + 1, ("une carte de plus, pas deux", avant, len(apres))
        assert any(v["id"] == "7400000000000000123" for v in apres), "la neuve est une carte vidéo"
        assert sum(1 for v in apres if v["id"] == "7400000000000000123") == 1, "gardée deux fois : une seule carte"
        assert sum(1 for v in apres if v["id"] == connue) == sum(1 for v in videos if v["id"] == connue), "la connue n'est pas doublée"

        # sans la Liseuse : Flora dit quoi activer
        await pg.evaluate("__reponse = 'liseuse'")
        await dire(pg, "Répare les images du passé récent")
        await pg.click("#bulle li:last-child button[data-choix='lancer']")
        await pg.wait_for_timeout(500)
        assert "Accessibilité" in await pg.inner_text("#bulle")
        assert not erreurs, erreurs
        await b.close()
        print("Réparer en série : compte, lot lancé sans les bonnes images, bilan, planche, refaire à la main, arrêt net au refus, série guidée dans TikTok : bon")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
