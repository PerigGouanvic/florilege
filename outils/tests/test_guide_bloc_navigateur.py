#!/usr/bin/env python3
"""Essai du guide dans l'espace, dans un Chrome sans écran au format téléphone.

Ouvre Florilège avec le petit jeu : le bloc du guide est posé (une carte par
fonction, une fleur par groupe, gestes et exemples derrière), avant la plus
ancienne carte, en x0, loin en Z− ; ses liens se voient avec les autres mais ne
sont pas gardés ; son dos porte les instructions et le pourquoi d'un lien ; un
lasso sur le guide ne l'efface pas ; « retire le guide » le retire (et il ne
revient pas au rechargement), « remets le guide » le ramène. Pas dans l'espace
inventé de la visite. Captures dans /tmp/guide-bloc/.

Usage : python3 outils/tests/test_guide_bloc_navigateur.py [chrome]
"""

import asyncio
import json
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

import pathlib as _pl
_MD = (_pl.Path(__file__).resolve().parents[2] / "docs/app/guide-liens.md").read_text(encoding="utf-8").splitlines()
NB_LIENS = sum(1 for l in _MD if l.startswith("- ") and "→" in l)
NB_FONCTIONS = (Path(__file__).resolve().parents[2] / "docs/app/manuel.md").read_text(encoding="utf-8").count("\n### ")   # une carte par fonction du manuel
NB_EXEMPLES = sum(1 for l in _MD if l.startswith("- ") and "→" not in l)

SORTIE = Path("/tmp/guide-bloc")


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
        await pg.wait_for_timeout(3500)

        async def guide():
            return await pg.evaluate("__essai.guide()")

        async def derniere():
            return await pg.eval_on_selector_all(".flora-bulle-fil > li", "l => l.at(-1).textContent")

        async def dire(texte):
            if not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"):
                await pg.click("#flora")
                await pg.wait_for_timeout(250)
            await pg.fill("#texte", texte)
            await pg.click("#poser")
            await pg.wait_for_timeout(1500)

        # en pause : il ne se pose pas de lui-même
        assert not await guide() and not await pg.evaluate("__essai.liensGeneres()"), "posé d'office"
        await dire("Retire le guide")
        assert "n'est pas dans ton espace" in await derniere(), await derniere()
        await dire("Remets le guide")
        await pg.wait_for_timeout(1500)
        g = await guide()
        sortes = {s: sum(1 for x in g if x["sorte"] == s) for s in ("fonction", "groupe", "geste", "exemple")}
        assert sortes["fonction"] == NB_FONCTIONS and sortes["groupe"] == 8 and sortes["geste"] > 100 and sortes["exemple"] == NB_EXEMPLES, sortes
        t_min = await pg.evaluate("__essai.plusAncienne()")
        assert all(x["t"] < t_min for x in g)
        fonctions = [x for x in g if x["sorte"] == "fonction"]
        fleurs = [x for x in g if x["sorte"] == "groupe"]
        assert max(abs(x["x"]) for x in fonctions) < 3, "en x0"
        assert all(x["prof"] == -4 for x in fonctions) and all(x["prof"] == -0.5 for x in fleurs), "Z de départ"
        assert all(f["fleur"] for f in fleurs)
        assert all(x["echelle"] > y["echelle"] for x in fleurs for y in fonctions), "les fleurs couvrent"

        # ses liens : lus avec les autres, jamais gardés
        assert len(await pg.evaluate("__essai.liensGeneres()")) == NB_LIENS
        assert not await pg.evaluate("__essai.liens()"), "le guide ne fait pas de liens à la personne"
        assert "guide:" not in (await pg.evaluate("localStorage.getItem('florilege-liens-v1') || ''"))

        # une fleur de groupe, de loin, puis une fonction de près, de dos : les instructions et le pourquoi
        premiere = min(fleurs, key=lambda x: x["t"])
        await pg.evaluate(f"__essai.cadrer({premiere['i']}, 0.6)")
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path=str(SORTIE / "1-fleur.png"))
        lasso = next(x for x in fonctions if x["titre"] == "Le lasso hors de Florilège")
        await pg.evaluate(f"__essai.cadrer({lasso['i']}, 0.6)")
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path=str(SORTIE / "2-fonction.png"))

        # le lasso autour d'une carte du guide : pas d'effacement, Flora dit comment le retirer
        assert await pg.evaluate("i => __essai.lassoAutour([i], 0.1)", lasso["i"])
        await pg.wait_for_timeout(700)
        assert "Retire le guide" in await derniere(), await derniere()
        assert not await pg.evaluate("__essai.corbeille()")

        # « retire le guide » : parti, et pas revenu au rechargement
        await dire("Retire le guide")
        assert "retiré le guide" in await derniere(), await derniere()
        assert not await guide() and not await pg.evaluate("__essai.liensGeneres()")
        await pg.reload()
        await pg.wait_for_timeout(3500)
        assert not await guide(), "revenu de lui-même"
        # « remets le guide » : revenu
        await dire("Remets le guide")
        assert "revenu" in await derniere(), await derniere()
        assert len(await guide()) == len(g)
        await pg.screenshot(path=str(SORTIE / "3-remis.png"))

        # ▶ Montre-moi, au dos d'une fonction dont la scène se joue dans l'espace inventé
        # (sur les cartes du guide : test_visite_bloc_navigateur.py)
        gp = next(x for x in await guide() if x["titre"] == "Les fenêtres à roulette" and x["sorte"] == "fonction")
        await pg.evaluate(f"__essai.allerA({gp['i']})")
        await pg.wait_for_timeout(1800)
        assert await pg.evaluate("document.getElementById('page').classList.contains('visible')"), "pas de page de près"
        await pg.evaluate("document.querySelector('#page .retourner').click()")
        await pg.wait_for_timeout(2000)
        dos = await pg.text_content("#page")
        assert "Instructions" in dos, dos[:300]
        await pg.screenshot(path=str(SORTIE / "4-dos.png"))
        await pg.evaluate("document.querySelector('#page .montre-moi').click()")
        await pg.wait_for_timeout(4500)
        assert "visite=1" in pg.url and await pg.evaluate("!!window.florilegeVisite"), pg.url
        # pas dans l'espace inventé de la visite
        assert not await guide(), "le guide dans l'espace inventé"
        assert not erreurs, erreurs
        await b.close()
        print(f"guide dans l'espace : {len(g)} cartes ({json.dumps(sortes)}), avant la plus ancienne, en x0, "
              "liens non gardés, lasso sans effacement, retiré puis remis, absent de la visite : bon")


if __name__ == "__main__":
    serveur = servir()
    asyncio.run(essai(serveur.server_address[1]))
