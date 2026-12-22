#!/usr/bin/env python3
"""Une nouvelle version publiée pendant que la page reste ouverte (13 déc.), sans réseau.

L'application garde la page en mémoire : au retour (window.florilegeSessions, appelé par
l'application), en ouvrant Flora, la page relit index.html et compare le numéro de
florilege.js au sien. Plus récent : une nouvelle (« 1 nouvelle › » en haut du fil, pas le
« 1 » de la pastille) ; la toucher fait entrer la carte de Flora, avec Recharger.
"""
import asyncio
import re
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

RACINE = Path(__file__).resolve().parents[2]
ICI = re.search(r"florilege\.js\?v=([\d-]+)", (RACINE / "docs/app/index.html").read_text()).group(1)
NOUVELLE = "<!DOCTYPE html><script type=\"module\" src=\"florilege.js?v=20991231-2359\"></script>"
LIGNE = "document.querySelector('.flora-nouvelles') && !document.querySelector('.flora-nouvelles').hidden"
CARTES = "[...document.querySelectorAll('.flora-bulle-fil > li')].filter(l => l.textContent.includes('Une nouvelle version de Florilège')).length"


async def essai(port):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_timeout(1500)
        await pg.evaluate("localStorage.removeItem('florilege-flora-bulle-fil'); localStorage.removeItem('florilege-flora-nonlus')")
        await pg.reload()
        await pg.wait_for_timeout(2500)

        # la même version : rien à dire
        assert await pg.evaluate("__essai.version()") == ICI
        assert await pg.evaluate(CARTES) == 0

        # publiée pendant qu'on était ailleurs : au retour dans l'application, Flora le dit
        async def nouvelle(route):
            await route.fulfill(body=NOUVELLE, content_type="text/html")
        await ctx.route(re.compile(r".*/app/index\.html\?verifier=.*"), nouvelle)
        await pg.evaluate("window.florilegeSessions()")
        await pg.click("#flora")
        await pg.wait_for_function(LIGNE, timeout=5000)
        assert await pg.evaluate("document.querySelector('.flora-nouvelles').textContent") == "1 nouvelle ›"
        assert (await pg.evaluate("+localStorage.getItem('florilege-flora-nonlus') || 0")) == 0, "le « 1 » de la pastille ne compte pas les nouvelles"
        assert await pg.evaluate(CARTES) == 0, "pas dans le fil tant qu'on ne le demande pas"
        await pg.click(".flora-nouvelles")
        await pg.wait_for_timeout(400)
        assert await pg.evaluate("document.querySelector('.flora-nouvelles').hidden"), "la ligne s'efface quand les nouvelles sont entrées"
        texte = await pg.evaluate("[...document.querySelectorAll('.flora-bulle-fil > li')].at(-1).textContent")
        assert "Une nouvelle version de Florilège" in texte and "page du 31 déc. 23 h 59" in texte, texte
        # une seule fois par version
        assert await pg.evaluate("__essai.version()") == "20991231-2359"
        assert await pg.evaluate(CARTES) == 1

        # Recharger : la page se refait avec la nouvelle adresse
        await pg.click(".flora-bulle-fil button[data-choix=recharger] >> nth=-1")
        await pg.wait_for_url(re.compile(r".*[?&]r=.*"), timeout=8000)
        await ctx.unroute(re.compile(r".*/app/index\.html\?verifier=.*"))
        await pg.wait_for_timeout(2500)
        assert await pg.evaluate("__essai.version()") == ICI
        assert await pg.evaluate(CARTES) == 1

        assert not erreurs, erreurs

        # ── l'application : une nouvelle version dans Releases (la pré-version « apk ») ──
        app = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        await app.add_init_script("window.Florilege = { version: () => '20261210-1200' }; window.__plus = 0; { const n = performance.now.bind(performance); performance.now = () => n() + window.__plus; }")
        publiee = {"nom": "florilege-appli-2026-12-10-12h00.apk"}
        demandes = []

        panne = {"code": 0}

        async def release(route):
            demandes.append(route.request.url)
            if panne["code"]:
                await route.fulfill(status=panne["code"], body="{}", headers={"Access-Control-Allow-Origin": "*"})
                return
            await route.fulfill(json={"tag_name": "apk", "assets": [{"name": "florilege.apk"}, {"name": publiee["nom"]}]}, headers={"Access-Control-Allow-Origin": "*"})
        await app.route("https://api.github.com/repos/PerigGouanvic/florilege/releases/tags/apk", release)
        telechargee = []

        async def apk(route):
            telechargee.append(route.request.url)
            await route.fulfill(body=b"apk", content_type="application/vnd.android.package-archive")
        await app.route("https://github.com/PerigGouanvic/florilege/releases/download/apk/florilege.apk", apk)
        pa = await app.new_page()
        pa.on("pageerror", lambda e: erreurs.append(str(e)))
        await pa.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pa.wait_for_timeout(2500)
        APPLI = CARTES.replace("Une nouvelle version de Florilège", "Une nouvelle version de l\\'application")
        # la même : rien à dire
        assert await pa.evaluate("__essai.appli()") == "20261210-1200"
        assert await pa.evaluate(APPLI) == 0
        # publiée depuis : au retour dans l'application, Flora le dit
        publiee["nom"] = "florilege-appli-2026-12-13-01h05.apk"
        n = len(demandes)
        await pa.evaluate("window.florilegeSessions()")
        await pa.wait_for_function(LIGNE, timeout=5000)
        assert len(demandes) == n + 1
        assert await pa.evaluate(APPLI) == 0, "pas dans le fil tant qu'on ne le demande pas"
        await pa.click("#flora")
        await pa.click(".flora-nouvelles")
        await pa.wait_for_timeout(400)
        assert await pa.evaluate(APPLI) == 1
        texte = await pa.evaluate("[...document.querySelectorAll('.flora-bulle-fil > li')].at(-1).textContent")
        assert "dans Releases (du 13 déc. 01 h 05 ; tu as celle du 10 déc. 12 h 00). Veux-tu la télécharger ?" in texte, texte
        # (ouvrir Flora aussitôt ne redemande pas au service)
        assert len(demandes) == n + 1
        await pa.click(".flora-bulle-fil button[data-choix=telecharger] >> nth=-1")
        await pa.wait_for_timeout(1500)
        assert telechargee, "le téléchargement de l'application"

        # une autre paraît quatre minutes plus tard : dite sans attendre une demi-heure (22 déc.)
        publiee["nom"] = "florilege-appli-2026-12-13-01h09.apk"
        n = len(demandes)
        await pa.evaluate("window.__plus += 4 * 60000; window.florilegeSessions()")
        await pa.wait_for_function(LIGNE, timeout=5000)
        assert len(demandes) == n + 1
        # une question sans réponse ne compte pas : la suivante repart aussitôt
        publiee["nom"] = "florilege-appli-2026-12-13-01h20.apk"
        panne["code"] = 500
        await pa.evaluate("window.__plus += 4 * 60000; window.florilegeSessions()")
        await pa.wait_for_timeout(500)
        panne["code"] = 0
        n = len(demandes)
        await pa.evaluate("window.florilegeSessions()")
        await pa.wait_for_timeout(500)
        assert len(demandes) == n + 1
        assert "01h20" not in await pa.evaluate("document.querySelector('.flora-bulle-fil').textContent")

        # demandé : tout de suite, dans le fil, et la nouvelle ne se répète pas
        DERNIERE = "[...document.querySelectorAll('.flora-bulle-fil > li')].at(-1)"
        await pa.evaluate("document.getElementById('nouvelle-appli').click()")
        await pa.wait_for_timeout(500)
        texte = await pa.evaluate(DERNIERE + ".textContent")
        assert "13 déc. 01 h 20" in texte and "Télécharger" in texte, texte
        assert not await pa.evaluate(LIGNE)
        # la même : elle le dit
        publiee["nom"] = "florilege-appli-2026-12-10-12h00.apk"
        await pa.evaluate("document.getElementById('nouvelle-appli').click()")
        await pa.wait_for_timeout(500)
        assert "Tu as la dernière application" in await pa.evaluate(DERNIERE + ".textContent")
        # GitHub refuse : elle dit pourquoi, et propose quand même ; en mots, sans l'IA
        panne["code"] = 403
        if not await pa.is_visible(".flora-bulle textarea, #bulle textarea"):
            await pa.click("#flora")
        await pa.fill("#bulle textarea", "Y a-t-il une nouvelle version ?")
        await pa.keyboard.press("Enter")
        await pa.wait_for_timeout(700)
        texte = await pa.evaluate(DERNIERE + ".textContent")
        assert "GitHub répond 403" in texte and "Télécharger" in texte, texte

        # « es-tu à jour ? » : vérifié, jamais laissé à l'IA ; la page aussi
        panne["code"] = 0
        await pa.fill("#bulle textarea", "Est-ce que tu es à jour ?")
        await pa.keyboard.press("Enter")
        await pa.wait_for_timeout(700)
        texte = await pa.evaluate(DERNIERE + ".textContent")
        assert "Tu as la dernière application (celle du 10 déc. 12 h 00). La page aussi est la dernière" in texte, texte
        await app.route(re.compile(r".*/app/index\.html\?verifier=.*"), nouvelle)
        await pa.fill("#bulle textarea", "As-tu la dernière version ?")
        await pa.keyboard.press("Enter")
        await pa.wait_for_timeout(700)
        texte = await pa.evaluate(DERNIERE + ".textContent")
        assert "La page, elle, a une version plus récente (du 31 déc. 23 h 59" in texte and "Recharger" in texte, texte
        await app.unroute(re.compile(r".*/app/index\.html\?verifier=.*"))

        # dans le fil de la pastille (la bulle seule), Télécharger télécharge aussi
        avant = len(telechargee)
        pb = await app.new_page()
        pb.on("pageerror", lambda e: erreurs.append(str(e)))
        await pb.goto(f"http://127.0.0.1:{port}/app/bulle.html?pardessus=1")
        await pb.wait_for_timeout(1500)
        # la même question y est vérifiée, d'après la version que l'espace a retenue
        for nom, attendu in (("2026-12-10-12h00", "Tu as la dernière application (celle du 10 déc. 12 h 00)."), ("2026-12-13-01h30", "La dernière application est celle du 13 déc. 01 h 30. La dernière fois que Florilège s'est ouvert, il avait celle du 10 déc. 12 h 00.")):
            publiee["nom"] = f"florilege-appli-{nom}.apk"
            await pb.fill("textarea", "Es-tu à jour ?")
            await pb.keyboard.press("Enter")
            await pb.wait_for_timeout(700)
            texte = await pb.evaluate(DERNIERE + ".textContent")
            assert attendu in texte, texte
        await pb.click(".flora-bulle-fil button[data-choix=telecharger] >> nth=-1")
        await pb.wait_for_timeout(1200)
        assert len(telechargee) == avant + 1, "Télécharger, dans la bulle seule"
        assert not erreurs, erreurs
        await b.close()
    print("nouvelle version : rien si c'est la même, une nouvelle au retour (pas le « 1 »), une fois, Recharger ; "
          "l'application : la version de Releases, Télécharger ; quatre minutes après, une question sans réponse, demandé (bouton, mots), un refus, « es-tu à jour ? » (l'application et la page), la bulle seule : ok")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
