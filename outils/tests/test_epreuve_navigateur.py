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
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit&parcours=1")
        nettes_max = 0
        for _ in range(120):
            await pg.wait_for_timeout(500)
            m = await pg.evaluate("window.__mesures")
            if m:
                nettes_max = max(nettes_max, m.get("nettes", 0))
                if m.get("parcours") and m["parcours"]["fini"]:
                    break
        # la profondeur : Z au hasard, puis une spica réglée et gardée dans le téléphone
        await pg.evaluate("localStorage.clear()")
        await pg.click("#flora")   # Flora ouvre sa bulle, où sont les commandes
        await pg.click("#hasard")
        await pg.wait_for_timeout(1500)
        await pg.evaluate("(() => { const i = __essai.procheDe(Date.UTC(1986, 5, 1)); __essai.reglerProfondeur(i, 5.5); __essai.garderProfondeurs(); __essai.allerA(i); })()")
        await pg.wait_for_timeout(3000)
        garde = await pg.evaluate("JSON.stringify(__essai.gardees())")
        # écrire dans Flora : le texte devient une spica au présent, gardée dans le téléphone
        avant = await pg.evaluate("__essai.n()")
        await pg.click("#flora")
        await pg.fill("#texte", "Une idée inventée pour l'essai, posée au présent.")
        await pg.click("#poser")
        await pg.wait_for_timeout(2500)
        apres = await pg.evaluate("__essai.n()")
        ecrits = await pg.evaluate("localStorage.getItem('florilege-ecrits-v1')")
        # chercher dans Flora : le texte écrit se retrouve, accents et majuscules ignorés
        await pg.click("#flora")
        await pg.fill("#cherche", "IDEE inventee")
        await pg.wait_for_timeout(700)
        trouves = await pg.evaluate("document.querySelectorAll('#trouves li:not(.rien)').length")
        await pg.click("#trouves li")
        await pg.wait_for_timeout(1500)
        # le verso : passer derrière une vignette vue de près, y écrire, c'est gardé
        await pg.evaluate("__essai.allerA(Math.floor(__essai.n() / 2))")
        await pg.wait_for_timeout(2500)
        await pg.click("#page .retourner")   # la vue passe derrière l'élément, en reculant
        await pg.wait_for_timeout(2500)
        await pg.evaluate("__essai.allerA(Math.floor(__essai.n() / 2))")   # puis s'en approche, de dos
        await pg.wait_for_timeout(2500)
        await pg.fill("#page .verso textarea", "Un souvenir inventé pour l'essai.")
        await pg.wait_for_timeout(800)
        versos = await pg.evaluate("localStorage.getItem('florilege-versos-v1')")
        visible = await pg.evaluate("document.getElementById('erreur').textContent")
        await b.close()
    assert not erreurs, erreurs
    assert not visible, visible
    assert m and m["parcours"]["fini"], "le parcours ne s'est pas terminé"
    assert ":5.5}" in garde, garde
    assert "souvenir inventé" in (versos or ""), versos
    assert trouves >= 1, "la recherche n'a rien trouvé"
    assert apres == avant + 1 and "idée inventée" in (ecrits or ""), (avant, apres, ecrits)
    assert m["tuilesCompte"] > 0, "aucune vignette peinte"
    assert nettes_max > 0, "aucune image nette"
    st = m["parcours"]["stats"]
    print(f"épreuve : parcours fini en {st['duree'] / 1000:.1f} s, "
          f"{m['tuilesCompte']} vignettes peintes, jusqu'à {nettes_max} images nettes")
    print("profondeur : Z au hasard, une spica réglée à 5,5 et gardée dans le téléphone")
    print("Flora : bulle ouverte, un texte écrit posé au présent et gardé ; un verso écrit et gardé ; retrouvé par la recherche")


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
            await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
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
            await pg.click("#flora")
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


FAUSSE_APPLI = """
(() => {
  // une fausse application Florilège : un partage TikTok neuf (lien court),
  // et un plus ancien, d'avant que l'application sache suivre les liens
  if (!localStorage.getItem('florilege-ecrits-v1'))
    localStorage.setItem('florilege-ecrits-v1', JSON.stringify([
      { t: Date.now() - 12 * 3600e3, recu: Date.now() - 12 * 3600e3, texte: 'https://vt.tiktok.com/ZSancien1/', partage: true }]));
  let envoyes = false;
  window.__priorisees = [];
  window.__reparees = [];
  window.Florilege = {
    reparer: (id, auteur) => { window.__reparees.push([id, auteur]); },
    capturees: () => '[]', demander: () => {}, prioriser: ids => { window.__priorisees.push(...JSON.parse(ids)); },
    etat: () => '{}', cadence: () => {}, version: () => 'essai',
    partages: () => { if (envoyes) return '[]'; envoyes = true;
      return JSON.stringify([{ texte: 'https://vt.tiktok.com/ZSneuf22/', t: Date.now() - 60e3 }]); },
    resoudre: lien => setTimeout(() => window.florilegeResolu(lien,
      lien.includes('neuf') ? '7300000000000000002' : '7300000000000000001', 'quelquun'), 200),
  };
})();
"""


async def essai_partages(port):
    """Deux vidéos TikTok partagées en lien court deviennent des cartes vidéo."""
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width": 412, "height": 860}, device_scale_factor=2, has_touch=True)
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.add_init_script(FAUSSE_APPLI)
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_timeout(5000)
        ecrits = await pg.evaluate("JSON.parse(localStorage.getItem('florilege-ecrits-v1'))")
        videos = await pg.evaluate("__essai.partagees()")
        priorisees = await pg.evaluate("window.__priorisees")
        trouve = await pg.evaluate("__essai.chercher('quelquun').length")
        # réparer l'image : au dos d'une vidéo, le bouton demande à l'application de la revoir ;
        # l'image gardée revient comme une capture et la carte se repeint
        v = next(x for x in videos if x["idv"] == "7300000000000000002")
        await pg.evaluate(f"__essai.allerA({v['i']})")
        await pg.wait_for_timeout(2500)
        await pg.evaluate("document.querySelector('#page .retourner').click()")   # (la proposition de largeur couvre le bas)
        await pg.wait_for_timeout(2500)
        await pg.evaluate(f"__essai.allerA({v['i']})")
        await pg.wait_for_timeout(2500)
        assert await pg.locator("#page .verso .reparer").count() == 1, "le bouton, au dos d'une vidéo, dans l'application"
        await pg.evaluate("document.querySelector('#page .verso .reparer').click()")
        reparees = await pg.evaluate("window.__reparees")
        await pg.evaluate("window.florilegeCapture('7300000000000000002')")
        await pg.wait_for_timeout(300)
        apres = next(x for x in await pg.evaluate("__essai.partagees()") if x["idv"] == "7300000000000000002")
        visible = await pg.evaluate("document.getElementById('erreur').textContent")
        await b.close()
    assert not erreurs, erreurs
    assert not visible, visible
    assert sorted(e.get("idv") for e in ecrits) == ["7300000000000000001", "7300000000000000002"], ecrits
    assert len(videos) == 2 and all(v["tiktok"] and not v["ecrit"] for v in videos), videos
    assert "7300000000000000002" in priorisees, priorisees
    assert trouve == 2, trouve
    assert reparees == [["7300000000000000002", "quelquun"]], reparees
    assert apres["capturee"] and "__capture/7300000000000000002.jpg" in apres["url"], apres
    print("réparer l'image : le dos de la vidéo appelle l'application, l'image gardée revient comme une capture")
    print("partages TikTok : deux liens courts suivis jusqu'au numéro, devenus cartes vidéo, "
          "photographiées en tête de file, retrouvées par l'auteur")


if __name__ == "__main__":
    s = servir()
    asyncio.run(essai_partages(s.server_address[1]))
    asyncio.run(essai(s.server_address[1]))
    asyncio.run(essai_photos(s.server_address[1]))
