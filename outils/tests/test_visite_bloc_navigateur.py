#!/usr/bin/env python3
"""La visite de Flora dans le bloc du guide (visite-bloc.js), au format téléphone.

En pause (22 déc.) : le bloc ne se pose plus d'office et aucun groupe ne s'y visite. D'abord,
sans rien réveiller : le groupe mène à l'espace inventé. Puis l'essai réveille le code endormi.

Dans l'espace de la personne : le groupe « Se déplacer dans l'espace » se visite dans la
vraie carte (la fleur, puis une fiche, Flora à côté, la bulle rangée) ; Suivant ; un lien,
sa ligne et son pourquoi, y aller, revenir ; les gestes et l'exemple derrière, remonter ;
le favori ; les deux scènes, sur les cartes du guide ; arrêter rend la vue et les plis
d'avant ; reprendre. Le guide retiré : Flora propose de le remettre. Un autre groupe :
l'espace inventé, comme avant. Captures dans /tmp/visite-bloc/.

Usage : python3 outils/tests/test_visite_bloc_navigateur.py [chrome]
"""

import asyncio
import re
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/visite-bloc")
APP = Path(__file__).resolve().parents[2] / "docs" / "app"


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        # endormi : « Se déplacer dans l'espace » se visite dans l'espace inventé, comme les autres
        neuf = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        pg = await neuf.new_page()
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_function("window.__essai && __essai.n() > 0", timeout=20000)
        await pg.wait_for_timeout(1500)
        assert not await pg.evaluate("__essai.guide().length"), "le bloc se pose d'office"
        await pg.click("#flora")
        await pg.wait_for_timeout(250)
        await pg.fill("#texte", "le guide")
        await pg.click("#poser")
        await pg.wait_for_timeout(900)
        await pg.evaluate("[...document.querySelectorAll('.flora-bulle-fil button')].filter(x => x.textContent.startsWith('Se déplacer')).at(-1).click()")
        await pg.wait_for_url("**visite=1**", timeout=8000)
        await neuf.close()

        # réveillé, pour l'essai : le bloc demandé, le groupe nommé
        await ctx.add_init_script("if (!localStorage.getItem('florilege-guide-bloc-v1')) localStorage.setItem('florilege-guide-bloc-v1', '{\"retire\":false}')")
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        version = re.search(r"visite-bloc\.js\?v=\w+", (APP / "florilege.js").read_text()).group()
        await pg.evaluate("v => import('./' + v).then(m => { m.GROUPES.add('Se déplacer dans l\\'espace'); })", version)
        await pg.wait_for_function("window.__essai && __essai.guide().length > 300", timeout=20000)
        await pg.wait_for_timeout(1500)

        # la question de la largeur, posée à l'ouverture : répondue, pour voir l'espace
        await pg.wait_for_function("[...document.querySelectorAll('button')].some(b => b.textContent === 'Garder la largeur' && b.offsetParent)", timeout=15000)
        await pg.evaluate("[...document.querySelectorAll('button')].find(b => b.textContent === 'Garder la largeur').click()")

        async def bandeau():
            return await pg.evaluate("(b => b && !b.hidden ? b.innerText : '')(document.getElementById('visite-consigne'))")

        async def bouton(mot):
            await pg.evaluate("""mot => { const b = [...document.querySelectorAll('#visite-consigne button')].find(x => x.textContent.startsWith(mot));
              if (!b) throw new Error('pas de bouton ' + mot + ' : ' + document.getElementById('visite-consigne')?.innerText); b.click(); }""", mot)

        async def attendre(mot, ms=15000):
            try:
                await pg.wait_for_function("mot => { const b = document.getElementById('visite-consigne'); return b && !b.hidden && b.innerText.includes(mot); }", arg=mot, timeout=ms)
            except Exception:
                raise AssertionError(f"« {mot} » jamais dit ; bandeau : {await bandeau()!r}")

        async def pose():   # la vue ne bouge plus
            await pg.wait_for_function("""() => { const v = JSON.stringify(__essai.vue()), w = window; const t = performance.now();
              if (w._v !== v) { w._v = v; w._t = t; return false; } return t - w._t > 500; }""", timeout=15000)

        async def rect(titre, sorte="fonction", n=0):
            return await pg.evaluate("([t, s, n]) => __essai.rect(__essai.guide().filter(x => x.titre === t && x.sorte === s)[n].i)", [titre, sorte, n])

        async def lisible(titre, sorte="fonction", n=0):
            r = await rect(titre, sorte, n)
            bas = await pg.evaluate("document.getElementById('visite-consigne').getBoundingClientRect().bottom")
            assert r and r["x"] >= -1 and r["x"] + r["w"] <= 413 and r["y"] >= bas - 1 and r["y"] + r["h"] <= 861 and r["h"] > 250, (titre, r, bas)
            t = await pg.evaluate("(r => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 }))(document.getElementById('flora').getBoundingClientRect())")
            assert r["x"] - 40 < t["x"] < r["x"] + r["w"] + 60 and r["y"] < t["y"] < r["y"] + r["h"] + 40, ("Flora loin de la carte", t, r)

        async def dire(texte):
            if not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"):
                await pg.evaluate("document.getElementById('flora').scrollIntoView()")
                await pg.click("#flora")
                await pg.wait_for_timeout(250)
            await pg.fill("#texte", texte)
            await pg.click("#poser")
            await pg.wait_for_timeout(900)

        async def choisir(mot):
            await pg.evaluate("""mot => { const b = [...document.querySelectorAll('.flora-bulle-fil button')].filter(x => x.textContent.startsWith(mot)).at(-1);
              if (!b) throw new Error('pas de choix ' + mot); b.click(); }""", mot)

        ou_flora = "(r => [r.x, r.y].map(Math.round))(document.getElementById('flora').getBoundingClientRect())"
        tete = await pg.evaluate(ou_flora)
        depart = await pg.evaluate("__essai.vue()")
        await dire("le guide")
        await choisir("Se déplacer")

        # la fleur du groupe, puis la première fiche
        await attendre("Ses 13 fonctions")
        assert not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"), "la bulle reste devant"
        await pg.wait_for_timeout(5200)
        await pg.screenshot(path=str(SORTIE / "1-fleur.png"))
        await attendre("Glisser et pincer · 1 sur 13")
        await pose()
        await pg.screenshot(path=str(SORTIE / "2-fiche.png"))
        assert "visite=1" not in pg.url
        await lisible("Glisser et pincer")
        assert "parce que la pente" in await bandeau()
        assert (await pg.evaluate("__essai.constellation()"))["tracees"] == 1

        # derrière : l'exemple (et les gestes)
        await bouton("Gestes" if "Gestes et" in await bandeau() else "Les ")
        await attendre("1 sur")
        await pose()
        await pg.screenshot(path=str(SORTIE / "3-geste.png"))
        sorte = "geste" if "geste 1" in await bandeau() else "exemple"
        await lisible("Glisser et pincer", sorte)
        await bouton("Remonter")
        await attendre("Glisser et pincer · 1 sur 13")
        await pose()

        # le lien : y aller, revenir au fil
        await bouton("Y aller")
        await pg.wait_for_timeout(700)
        await pg.screenshot(path=str(SORTIE / "4-lien.png"))
        await attendre("Revenir à « Glisser")
        await pose()
        await lisible("Incliner la vue")
        await bouton("‹ Revenir")
        await attendre("Glisser et pincer · 1 sur 13")
        await bouton("☆")
        assert "★ En favori" in await bandeau()

        # la scène, sur les cartes du guide, puis à toi
        n = await pg.evaluate("__essai.n()")
        await bouton("▶")
        await attendre("À toi : glisse", 30000)
        await pg.screenshot(path=str(SORTIE / "5-a-toi.png"))
        assert not await pg.evaluate("document.getElementById('flora').classList.contains('accrochee')"), "Flora sous les doigts"
        assert await pg.evaluate(ou_flora) == tete, "Flora n'a pas regagné sa place"
        await bouton("Passer")
        await attendre("Glisser et pincer · 1 sur 13")
        assert await pg.evaluate("__essai.n()") == n

        # Suivant, jusqu'au pli : la scène plie puis tout est défait
        for t in ["Voir à travers", "Incliner la vue"]:
            await bouton("Suivant")
            await attendre(t + " ·")
        await pose()
        await lisible("Incliner la vue")
        for _ in range(8):
            await bouton("Suivant")
        await attendre("Plier le temps avec Flora · 11 sur 13")
        await pose()
        await bouton("▶")
        await pg.wait_for_function("__essai.plis().length === 1", timeout=8000)
        await pg.wait_for_timeout(3300)
        await pg.screenshot(path=str(SORTIE / "6-pli.png"))
        assert not await pg.evaluate("localStorage.getItem('florilege-plis-v1')"), "le pli de la visite est gardé"
        # plus de geste (22 déc.) : Flora montre, et revient à la fiche d'elle-même
        await attendre("dis-moi entre quoi et quoi", 30000)
        assert not await pg.evaluate("__essai.plis().length")
        await pg.screenshot(path=str(SORTIE / "7-pli-montre.png"))

        # puis arrêter ; tout est rendu
        await attendre("11 sur 13")
        await bouton("Arrêter")
        await pose()
        ici = await pg.evaluate("__essai.vue()")
        assert all(abs(ici[k] - depart[k]) < 0.02 * max(1, abs(depart[k])) for k in ("x", "y", "dist")), (depart, ici)
        assert not await bandeau()
        assert not (await pg.evaluate("__essai.constellation()"))["tracees"]
        assert not await pg.evaluate("document.getElementById('flora').classList.contains('accrochee')")

        # reprendre : la fiche d'après, dans le bloc
        await dire("reprends la visite")
        await attendre("12 sur 13")
        # retirer en pleine visite : elle s'arrête ; y revenir : Flora propose de le remettre
        await pose()
        await dire("retire le guide")
        await pg.wait_for_timeout(500)
        assert not await bandeau()
        await dire("reprends la visite")
        assert "Je le remets" in await pg.evaluate("document.querySelector('.flora-bulle-fil').innerText")
        await choisir("Remets-le")
        await attendre("sur 13")
        await pose()
        await bouton("Arrêter")
        await pose()

        # ▶ Montre-moi, au dos d'une carte du guide : la scène, dans le bloc
        await pg.evaluate("import('./flora-contrat.js').then(m => m.emettre('flora:guide-montre', { titre: 'Glisser et pincer' }))")
        await attendre("Regarde : le temps descend")
        # un autre groupe : l'espace inventé, comme avant
        await pg.evaluate("import('./flora-contrat.js').then(m => m.emettre('flora:guide-montre', { titre: 'Les fenêtres à roulette' }))")
        await pg.wait_for_url("**visite=1**", timeout=8000)
        assert not erreurs, erreurs
        await b.close()
        print("visite dans le bloc : fleur, fiches, liens, gestes, favori, deux scènes, vue et plis rendus, reprise, guide remis, espace inventé pour le reste : bon")


if __name__ == "__main__":
    serveur = servir()
    asyncio.run(essai(serveur.server_address[1]))
