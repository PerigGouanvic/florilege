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


async def commandes(pg):
    """Ouvre la bulle de Flora (si elle est fermée), puis toutes ses commandes, repliées derrière ⋯."""
    if not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"):
        await pg.click("#flora")
    for _ in range(3):   # ⋯ : les plus utilisées, puis tout
        if await pg.evaluate("(d => d.open && !d.classList.contains('frequents'))(document.querySelector('.flora-bulle-commandes'))"):
            return
        await pg.click(".flora-bulle-commandes summary")
        await pg.wait_for_timeout(100)
    raise AssertionError("les commandes de Flora ne s'ouvrent pas en entier")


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
        await commandes(pg)
        await pg.click("#hasard")
        await pg.wait_for_timeout(1500)
        await pg.evaluate("(() => { const i = __essai.procheDe(Date.UTC(1986, 5, 1)); __essai.reglerProfondeur(i, 5.5); __essai.garderProfondeurs(); __essai.allerA(i); })()")
        await pg.wait_for_timeout(3000)
        garde = await pg.evaluate("JSON.stringify(__essai.gardees())")
        # écrire dans Flora : le texte devient une spica au présent, gardée dans le téléphone
        avant = await pg.evaluate("__essai.n()")
        await commandes(pg)
        await pg.click("#flora-bulle-mode")   # de 💬 (dire à Flora) à ✎ (poser au présent)
        await pg.fill("#texte", "Une idée inventée pour l'essai, posée au présent.")
        await pg.click("#poser")
        await pg.wait_for_timeout(2500)
        apres = await pg.evaluate("__essai.n()")
        ecrits = await pg.evaluate("localStorage.getItem('florilege-ecrits-v1')")
        # chercher dans Flora : le texte écrit se retrouve, accents et majuscules ignorés
        await commandes(pg)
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
            await commandes(pg)
            await pg.click("#parcours")
            await pg.wait_for_timeout(16000)
            m = await pg.evaluate("window.__mesures")
            await pg.evaluate("document.getElementById('detail').click()")   # fermées, les mesures ne donnent que leur première ligne
            await pg.wait_for_timeout(800)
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
    capturees: () => '[]', demander: ids => { window.__demandees = JSON.parse(ids); }, prioriser: ids => { window.__priorisees.push(...JSON.parse(ids)); },
    etat: () => '{}', cadence: ms => { window.__cadence = ms; }, version: () => 'essai',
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
        await pg.route("https://www.tiktok.com/**", lambda r: r.abort())   # leur légende : rien ici (essai_legendes)
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_timeout(5000)
        ecrits = await pg.evaluate("JSON.parse(localStorage.getItem('florilege-ecrits-v1'))")
        videos = await pg.evaluate("__essai.partagees()")
        priorisees = await pg.evaluate("[window.__priorisees, window.__demandees || null, window.__cadence || 0]")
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
    # les images TikTok en pause depuis le 11 déc. : rien demandé, l'application mise en attente
    assert priorisees == [[], None, 2147483647], priorisees
    assert trouve == 2, trouve
    assert reparees == [["7300000000000000002", "quelquun"]], reparees
    assert apres["capturee"] and "__capture/7300000000000000002.jpg" in apres["url"], apres
    print("réparer l'image : le dos de la vidéo appelle l'application, l'image gardée revient comme une capture")
    print("partages TikTok : deux liens courts suivis jusqu'au numéro, devenus cartes vidéo, "
          "rien demandé à TikTok (images en pause), retrouvées par l'auteur")


FAUSSE_APPLI_APERCUS = """
(() => {
  // une fausse application : trois notes avec un lien (un article, une publication
  // Instagram, une fleur du développement) ; l'application lit les pages (inventées)
  const maintenant = Date.now();
  if (!localStorage.getItem('florilege-ecrits-v1'))
    localStorage.setItem('florilege-ecrits-v1', JSON.stringify([
      { t: maintenant - 5 * 3600e3, recu: maintenant - 5 * 3600e3, texte: 'à lire https://www.example.org/article/jardins' },
      { t: maintenant - 4 * 3600e3, recu: maintenant - 4 * 3600e3, texte: 'https://www.instagram.com/p/AbC1/?igsh=1', partage: true },
      { t: maintenant - 3 * 3600e3, recu: maintenant - 3 * 3600e3, texte: '🌸 Fleur · 2026-12-01 13:40\\nLe code : https://github.com/exemple/depot' }]));
  window.__pages = []; window.__images = []; window.__revus = [];
  const PAGES = {
    'https://www.example.org/article/jardins': '<meta property="og:site_name" content="Le Journal"><meta property="og:title" content="Les jardins &amp; la pluie">'
      + '<meta property="og:description" content="Comment les jardins gardent l\\'eau."><meta property="og:image" content="/img/jardin.jpg">',
    'https://www.instagram.com/p/AbC1/embed/captioned/': '<title>Instagram</title><meta property="og:description" content="Create an account or log in to Instagram">',
  };
  window.Florilege = {
    capturees: () => '[]', demander: () => {}, prioriser: () => {}, etat: () => '{}', cadence: () => {}, version: () => 'essai',
    partages: () => '[]',
    apercu: (adresse, page) => { window.__pages.push(page); setTimeout(() => window.florilegeApercu(adresse,
      { statut: 200, url: page, type: 'text/html; charset=utf-8', html: PAGES[page] || '' }), 100); },
    apercuImage: (adresse, image) => { window.__images.push(image); setTimeout(() => window.florilegeApercuImage(adresse, 'f00dfeed00000000000000000000beef.jpg'), 100); },
    revoir: adresse => { window.__revus.push(adresse); },
  };
})();
"""


async def essai_apercus(port):
    """Les liens notés ont leur aperçu ; celui qu'Instagram ne laisse pas lire se revoit à la main."""
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width": 412, "height": 860}, device_scale_factor=2, has_touch=True)
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.add_init_script(FAUSSE_APPLI_APERCUS)
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_timeout(9000)
        pages = await pg.evaluate("window.__pages")
        imgs = await pg.evaluate("window.__images")
        ecrits = await pg.evaluate("JSON.parse(localStorage.getItem('florilege-ecrits-v1'))")
        notes = await pg.evaluate("__essai.notes()")
        article = next(n for n in notes if "example.org" in n["texte"])
        insta = next(n for n in notes if "instagram.com" in n["texte"])
        # au dos de la carte Instagram : « Revoir le lien »
        await pg.evaluate(f"__essai.allerA({insta['i']})")
        await pg.wait_for_timeout(2500)
        await pg.evaluate("document.querySelector('#page .retourner').click()")
        await pg.wait_for_timeout(2500)
        await pg.evaluate(f"__essai.allerA({insta['i']})")
        await pg.wait_for_timeout(2500)
        dos = await pg.evaluate("document.querySelector('#page .verso').textContent")
        assert await pg.locator("#page .verso .revoir").count() == 1, "le bouton, au dos d'une note avec un lien"
        await pg.evaluate("document.querySelector('#page .verso .revoir').click()")
        revus = await pg.evaluate("window.__revus")
        # ce que la personne garde dans la vraie page revient à la carte
        await pg.evaluate("""window.florilegeApercuGarde('https://www.instagram.com/p/AbC1/?igsh=1', { titre: 'Instagram',
          description: '12 likes, 3 comments - une.jardiniere on December 1, 2026: "Les semis"', texte: 'Les semis de tomates sont levés',
          site: 'Instagram', url: 'https://www.instagram.com/p/AbC1/', image: 'abcdabcdabcdabcdabcdabcdabcdabcd.jpg' })""")
        await pg.wait_for_timeout(300)
        insta2 = next(n for n in await pg.evaluate("__essai.notes()") if "instagram.com" in n["texte"])
        ecrits2 = await pg.evaluate("JSON.parse(localStorage.getItem('florilege-ecrits-v1'))")
        await b.close()
    assert not erreurs, erreurs
    assert pages == ["https://www.instagram.com/p/AbC1/embed/captioned/", "https://www.example.org/article/jardins"], pages   # les plus récents d'abord, pas la fleur
    assert imgs == ["https://www.example.org/img/jardin.jpg"], imgs
    ea = next(e for e in ecrits if "example.org" in e["texte"])
    assert ea["apercu"]["titre"] == "Les jardins & la pluie" and ea["apercu"]["image"] == "f00dfeed00000000000000000000beef.jpg", ea
    assert ea["texte"] == "à lire https://www.example.org/article/jardins", "la note elle-même ne change pas"
    assert "**Les jardins & la pluie**" in article["texte"] and "/__image/f00dfeed" in article["texte"], article
    assert next(e for e in ecrits if "instagram" in e["texte"])["apercu"]["vide"] is True
    assert not any("apercu" in e for e in ecrits if "Fleur" in e["texte"])
    assert "pas laissé lire" in dos, dos
    assert revus == ["https://www.instagram.com/p/AbC1/?igsh=1"], revus
    ei = next(e for e in ecrits2 if "instagram" in e["texte"])
    assert ei["apercu"].get("main") and ei["apercu"]["titre"] == "@une.jardiniere", ei
    assert "Les semis de tomates sont levés" in insta2["texte"] and "**@une.jardiniere**" in insta2["texte"], insta2
    print("aperçus : un article lu (titre, description, image gardée), Instagram vide puis revu à la main ; la fleur laissée")


FAUSSE_APPLI_LEGENDES = """
(() => {
  // trois vidéos TikTok partagées (inventées), sans verso de machine ; l'application lit les pages
  const maintenant = Date.now();
  localStorage.setItem('florilege-ecrits-v1', JSON.stringify([
    { t: maintenant - 5 * 3600e3, recu: maintenant - 5 * 3600e3, texte: 'https://www.tiktok.com/@personne/video/7300000000000000013', partage: true },
    { t: maintenant - 4 * 3600e3, recu: maintenant - 4 * 3600e3, texte: 'https://www.tiktok.com/@un.chercheur/video/7300000000000000012', partage: true },
    { t: maintenant - 3 * 3600e3, recu: maintenant - 3 * 3600e3, texte: 'https://www.tiktok.com/@une.autrice/video/7300000000000000011', partage: true }]));
  window.__pages = [];
  const PAGES = {
    'https://www.tiktok.com/@un.chercheur/video/7300000000000000012': '<title>TikTok - Make Your Day</title>'
      + '<meta name="description" content="12 J&#39;aime. Vidéo TikTok de Un Chercheur (@un.chercheur) : « Les machines qui lisent ». son original.">',
    'https://www.tiktok.com/@personne/video/7300000000000000013': '<title>TikTok - Make Your Day</title><meta name="description" content="TikTok - trends start here.">',
  };
  window.Florilege = {
    capturees: () => '[]', demander: () => {}, prioriser: () => {}, etat: () => '{}', cadence: () => {}, version: () => 'essai',
    partages: () => '[]',
    apercu: (adresse, page) => { window.__pages.push(page); setTimeout(() => window.florilegeApercu(adresse,
      { statut: 200, url: page, type: 'text/html', html: PAGES[page] || '' }), 100); },
  };
})();
"""


async def essai_legendes(port):
    """Les vidéos TikTok partagées ont leur légende : par oEmbed, sinon par la page de la vidéo."""
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        demandes = []

        async def oembed(route):
            u = route.request.url
            demandes.append(u)
            if "7300000000000000011" in u:   # une réponse pleine : la légende dans le titre
                await route.fulfill(json={"title": "Pourquoi le temps a une flèche #physique", "author_unique_id": "une.autrice"},
                                    headers={"Access-Control-Allow-Origin": "*"})
            elif "7300000000000000012" in u:   # comme en novembre : un lecteur, sans titre
                await route.fulfill(json={"html": '<iframe src="https://www.tiktok.com/player/v1/7300000000000000012"></iframe>'},
                                    headers={"Access-Control-Allow-Origin": "*"})
            else:
                await route.fulfill(status=404, body="", headers={"Access-Control-Allow-Origin": "*"})
        await ctx.route("https://www.tiktok.com/oembed*", oembed)
        await ctx.add_init_script(FAUSSE_APPLI_LEGENDES)
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_function("Object.keys(JSON.parse(localStorage.getItem('florilege-legendes-tiktok-v1') || '{}')).length === 3", timeout=30000)
        legendes = await pg.evaluate("JSON.parse(localStorage.getItem('florilege-legendes-tiktok-v1'))")
        pages = await pg.evaluate("window.__pages")
        trouve = await pg.evaluate("__essai.chercher('flèche').length + __essai.chercher('machines lisent').length")
        # Flora les compte avec les vidéos à vectoriser (Outils)
        await pg.wait_for_function("(document.querySelector('.flora-videos-etat') || {}).textContent?.includes('2 ont un verso')", timeout=15000)
        await b.close()
    assert not erreurs, erreurs
    # les plus récentes d'abord, avec leur auteur
    assert [u.split("%2Fvideo%2F")[1][:19] for u in demandes] == ["7300000000000000011", "7300000000000000012", "7300000000000000013"], demandes
    assert "%40une.autrice" in demandes[0], demandes
    a, c, e = legendes["7300000000000000011"], legendes["7300000000000000012"], legendes["7300000000000000013"]
    assert a["legende"] == "Pourquoi le temps a une flèche #physique" and a["source"] == "oembed" and a["auteur"] == "une.autrice", a
    assert c["legende"] == "Les machines qui lisent" and c["source"] == "page" and c["auteur"] == "un.chercheur", c
    assert e.get("vide") and e["statut"] == 200, e
    # la page n'est lue que si oEmbed ne dit rien
    assert pages == ["https://www.tiktok.com/@un.chercheur/video/7300000000000000012", "https://www.tiktok.com/@personne/video/7300000000000000013"], pages
    assert trouve == 2, trouve
    print("légendes : une par oEmbed, une par la page de la vidéo, une sans rien (redemandée dans une semaine) ; "
          "retrouvées par Chercher, comptées par Flora avec les vidéos")


if __name__ == "__main__":
    s = servir()
    asyncio.run(essai_legendes(s.server_address[1]))
    asyncio.run(essai_apercus(s.server_address[1]))
    asyncio.run(essai_partages(s.server_address[1]))
    asyncio.run(essai(s.server_address[1]))
    asyncio.run(essai_photos(s.server_address[1]))
