#!/usr/bin/env python3
"""Essai de l'effacement au lasso et de la corbeille, dans un Chrome sans écran.

Ouvre Florilège avec le petit jeu et deux notes inventées, puis : le lasso
autour d'une note, Flora la nomme et demande ; « Laisser » ne change rien ;
« Effacer » l'enlève de l'espace, la corbeille la garde, et elle ne revient pas
au rechargement ; « ramène ce que j'ai effacé », dit à Flora, la remet ; deux
cartes entourées s'effacent ensemble et « Ramener » les rend ; une vidéo du
jeu (importée) s'efface aussi, et reste effacée au rechargement. Captures dans
/tmp/effacer/.

Usage : python3 outils/tests/test_effacer_navigateur.py
"""

import asyncio
import sys
import time
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/effacer")


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_timeout(1500)
        now = int(time.time() * 1000)
        await pg.evaluate("e => { localStorage.setItem('florilege-ecrits-v1', JSON.stringify(e)); localStorage.removeItem('florilege-flora-bulle-fil'); }", [
            {"t": now - 90 * 60000, "recu": now, "texte": "Note A inventée, à effacer."},
            {"t": now - 89 * 60000, "recu": now, "texte": "Note B inventée, sa voisine."}])
        await pg.reload()
        await pg.wait_for_timeout(2500)

        async def notes():
            return {n["texte"].split(",")[0]: n for n in await pg.evaluate("__essai.notes()")}

        async def derniere():
            return await pg.eval_on_selector_all(".flora-bulle-fil > li", "l => l.at(-1).textContent")

        async def toucher(choix):
            await pg.click(f".flora-bulle-fil > li:last-child button[data-choix='{choix}']")
            await pg.wait_for_timeout(700)

        async def entourer(*cles, distance=0.35):
            n = await notes()
            await pg.evaluate(f"__essai.cadrer({n[cles[0]]['i']}, {distance})")
            await pg.wait_for_timeout(1500)
            n = await notes()
            assert await pg.evaluate("is => __essai.lassoAutour(is, 0.1)", [n[c]["i"] for c in cles])
            await pg.wait_for_timeout(400)

        # une note entourée : Flora la nomme et demande ; « Laisser » ne change rien
        await entourer("Note A inventée")
        carte = await derniere()
        assert "Tu as entouré une carte" in carte and "note" in carte and "« Note A inventée, à effacer. »" in carte, carte
        assert "Je l'efface ?" in carte and "corbeille" in carte, carte
        await pg.screenshot(path=str(SORTIE / "1-entouree.png"))
        await toucher("laisser")
        assert "Note A inventée" in await notes() and not await pg.evaluate("__essai.corbeille()")

        # « Effacer » : partie de l'espace, gardée dans la corbeille, et pas revenue au rechargement
        await entourer("Note A inventée")
        await toucher("effacer")
        assert "Note A inventée" not in await notes() and "Note B inventée" in await notes()
        jetees = await pg.evaluate("__essai.corbeille()")
        assert len(jetees) == 1 and jetees[0]["lien"].startswith("ecrit:") and "Note A" in jetees[0]["titre"], jetees
        assert "Effacée, dans la corbeille" in await derniere()
        await pg.screenshot(path=str(SORTIE / "2-effacee.png"))
        await pg.reload()
        await pg.wait_for_timeout(2500)
        assert "Note A inventée" not in await notes(), "revenue au rechargement"
        ecrits = await pg.evaluate("JSON.parse(localStorage.getItem('florilege-ecrits-v1'))")
        assert len(ecrits) == 2, "l'écrit reste gardé, seulement hors de l'espace"

        # « ramène ce que j'ai effacé », dit à Flora (sans IA) : la corbeille, puis « La ramener »
        if not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"):
            await pg.click("#flora")
            await pg.wait_for_timeout(250)
        await pg.fill("#texte", "Ramène ce que j'ai effacé")
        await pg.click("#poser")
        await pg.wait_for_timeout(600)
        carte = await derniere()
        assert "Dans la corbeille, une carte" in carte and "Note A" in carte, carte
        await toucher("tout")
        await pg.wait_for_timeout(1200)
        n = await notes()
        assert "Note A inventée" in n and not await pg.evaluate("__essai.corbeille()")
        r = await pg.evaluate(f"__essai.rect({n['Note A inventée']['i']})")
        assert r and r["h"] > 100, ("la vue n'est pas allée à la carte ramenée", r)

        # deux cartes entourées ensemble ; « Ramener » les rend
        await entourer("Note A inventée", "Note B inventée", distance=0.2)
        carte = await derniere()
        assert "Tu as entouré 2 cartes" in carte and "Je les efface ?" in carte, carte
        await toucher("effacer")
        n = await notes()
        assert "Note A inventée" not in n and "Note B inventée" not in n, n
        assert "Effacées : 2 cartes" in await derniere()
        await pg.eval_on_selector_all(".flora-bulle-fil > li:last-child button", "l => l.find(b => b.dataset.choix.startsWith('ramener:')).click()")
        await pg.wait_for_timeout(1200)
        n = await notes()
        assert "Note A inventée" in n and "Note B inventée" in n, n
        assert "Ramenées : 2 cartes" in await derniere()

        # une vidéo du jeu (importée) : effacée, et toujours effacée au rechargement
        videos = await pg.evaluate("__essai.videos()")
        assert videos, "le petit jeu n'a pas de vidéo"
        v = videos[len(videos) // 2]
        await pg.evaluate(f"__essai.cadrer({v['i']}, 0.35)")
        await pg.wait_for_timeout(1500)
        assert await pg.evaluate("i => __essai.lassoAutour([i], 0.05)", v["i"])
        await pg.wait_for_timeout(400)
        carte = await derniere()
        assert "Tu as entouré" in carte, carte
        await toucher("effacer")
        assert not any(x["lien"] == v["lien"] for x in await pg.evaluate("__essai.videos()"))
        await pg.reload()
        await pg.wait_for_timeout(2500)
        assert not any(x["lien"] == v["lien"] for x in await pg.evaluate("__essai.videos()")), "la vidéo est revenue"
        await pg.screenshot(path=str(SORTIE / "3-video.png"))

        assert not erreurs, erreurs
        await b.close()
    print("effacer au lasso : Flora nomme et demande, laisser, effacer, gardé au rechargement, ramener en le disant, "
          "deux ensemble, une vidéo importée : bon")


def main():
    s = servir()
    try:
        asyncio.run(essai(s.server_address[1]))
    finally:
        s.shutdown()


if __name__ == "__main__":
    main()
