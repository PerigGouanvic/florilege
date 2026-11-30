#!/usr/bin/env python3
"""Essai de l'épreuve de charge dans un Chrome sans écran.

Sert docs/ en local, ouvre la page d'épreuve avec le petit jeu, laisse le
parcours se dérouler en entier, et vérifie qu'aucune erreur ne s'est
affichée et que les vignettes et les images nettes ont bien été peintes.
Les images par seconde mesurées ici ne disent rien du téléphone (rendu
logiciel) : seule la mesure sur le téléphone compte.

Usage : python3 outils/tests/test_epreuve_navigateur.py [chemin de Chrome]
"""

import asyncio
import functools
import glob
import subprocess
import tempfile
import http.server
import sys
import threading
from pathlib import Path

from playwright.async_api import async_playwright

DOCS = Path(__file__).resolve().parents[2] / "docs"
CHROME = sys.argv[1] if len(sys.argv) > 1 else "/usr/bin/google-chrome"


def servir():
    class Silencieux(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    gestion = functools.partial(Silencieux, directory=str(DOCS))
    serveur = http.server.ThreadingHTTPServer(("127.0.0.1", 0), gestion)
    threading.Thread(target=serveur.serve_forever, daemon=True).start()
    return serveur


async def essai(port):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width": 412, "height": 860}, device_scale_factor=2, has_touch=True)
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/epreuve/?jeu=petit&parcours=1")
        nettes_max = 0
        for _ in range(120):
            await pg.wait_for_timeout(500)
            m = await pg.evaluate("window.__mesures")
            if m:
                nettes_max = max(nettes_max, m.get("nettes", 0))
                if m.get("parcours") and m["parcours"]["fini"]:
                    break
        # l'importance : une spica qui compte pour une époque, puis la page vivante et ses boutons
        await pg.evaluate("localStorage.clear()")
        await pg.evaluate("(() => { const i = __essai.procheDe(Date.UTC(1986, 5, 1)); for (let k = 0; k < 6; k++) __essai.changerNiveau(i, 1); })()")
        await pg.wait_for_timeout(4000)
        importance = await pg.evaluate("document.querySelector('#page.visible .importance span')?.textContent")
        await pg.click('#page.visible .importance button[data-d="-1"]')
        await pg.wait_for_timeout(3000)
        apres = await pg.evaluate("document.querySelector('#page .importance span')?.textContent")
        garde = await pg.evaluate("localStorage.getItem('florilege-epreuve-importance-v1')")
        visible = await pg.evaluate("document.getElementById('erreur').textContent")
        await b.close()
    assert not erreurs, erreurs
    assert not visible, visible
    assert m and m["parcours"]["fini"], "le parcours ne s'est pas terminé"
    assert importance == "compte pour une époque", importance
    assert apres == "compte pour une année" and ":5}" in garde, (apres, garde)
    assert m["tuilesCompte"] > 0, "aucune vignette peinte"
    assert nettes_max > 0, "aucune image nette"
    st = m["parcours"]["stats"]
    print(f"épreuve : parcours fini en {st['duree'] / 1000:.1f} s, "
          f"{m['tuilesCompte']} vignettes peintes, jusqu'à {nettes_max} images nettes")
    print("importance : une époque puis une année, page vivante et mémoire locale")


async def essai_photos(port):
    """Des photos fabriquées, choisies comme sur le téléphone, lues sur place."""
    with tempfile.TemporaryDirectory() as dossier:
        subprocess.run([sys.executable, str(Path(__file__).parent / "fabriquer_photos.py"), "60", dossier], check=True,
                       stdout=subprocess.DEVNULL)
        fichiers = sorted(glob.glob(dossier + "/*.jpg"))
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path=CHROME, args=[
                "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
            pg = await b.new_page(viewport={"width": 412, "height": 860}, device_scale_factor=2, has_touch=True)
            erreurs = []
            pg.on("pageerror", lambda e: erreurs.append(str(e)))
            await pg.goto(f"http://127.0.0.1:{port}/epreuve/?jeu=petit")
            await pg.wait_for_timeout(2000)
            await pg.set_input_files("#f-photos", fichiers)
            for _ in range(40):
                await pg.wait_for_timeout(500)
                m = await pg.evaluate("window.__mesures")
                if m and m.get("photos") and m["photos"]["n"] == 60:
                    break
            # un deuxième choix s'ajoute au premier : des images WhatsApp, sans EXIF
            with tempfile.TemporaryDirectory() as wa:
                subprocess.run([sys.executable, str(Path(__file__).parent / "fabriquer_photos.py"), "5", wa, "whatsapp"],
                               check=True, stdout=subprocess.DEVNULL)
                await pg.set_input_files("#f-photos", sorted(glob.glob(wa + "/*.jpg")) + fichiers[:3])
                for _ in range(20):
                    await pg.wait_for_timeout(500)
                    m = await pg.evaluate("window.__mesures")
                    if m["photos"]["n"] == 65:
                        break
            await pg.click("#parcours")
            await pg.wait_for_timeout(16000)
            m = await pg.evaluate("window.__mesures")
            decodees = await pg.evaluate("document.getElementById('mesures').textContent")
            await b.close()
    assert not erreurs, erreurs
    assert m["photos"]["n"] == 65, m["photos"]
    assert m["photos"]["sources"]["exif"] == 60 and m["photos"]["sources"]["jour"] == 5, m["photos"]["sources"]
    assert "petites 65" in decodees, decodees
    print(f"photos : 60 avec EXIF puis 5 WhatsApp datées par leur nom (3 doublons écartés), "
          f"petites images décodées, {m['tuilesCompte']} posées dans les planches")


if __name__ == "__main__":
    s = servir()
    asyncio.run(essai(s.server_address[1]))
    asyncio.run(essai_photos(s.server_address[1]))
