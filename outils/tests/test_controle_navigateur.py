#!/usr/bin/env python3
"""Le contrôle avant de ranger (29 déc.), dans la page, sans réseau, sur des cartes inventées.

Des vidéos TikTok, un reel Instagram, un reel Facebook, des notes et une vieille carte. Sans période, Flora la
demande ; des années, elle refuse ; trois jours, elle compte ce qui est prêt et ce qui manque ; un texte se
complète au dos, un par un, et la carte devient bonne. Rien ne bouge. Captures dans /tmp/controle/.

Usage : python3 outils/tests/test_controle_navigateur.py [chemin de Chrome]
"""

import asyncio
import json
import re
import sys
import time
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/controle")
M, H = int(time.time() * 1000), 3600000
FIL = ".flora-bulle-fil > li"
ID = [7400000000000000000 + k for k in range(3)]
ECRITS = [
    {"t": M - 2 * H, "recu": M, "partage": True, "texte": f"https://www.tiktok.com/@jardin/video/{ID[0]}", "idv": str(ID[0]), "auteur": "jardin"},
    {"t": M - 3 * H, "recu": M, "partage": True, "texte": f"https://www.tiktok.com/@but/video/{ID[1]}", "idv": str(ID[1]), "auteur": "but"},
    {"t": M - 5 * H, "recu": M, "partage": True, "texte": "https://www.instagram.com/reel/abcDEF/", "apercu": {"vide": True, "site": "instagram.com", "quand": M}},
    {"t": M - 6 * H, "recu": M, "partage": True, "texte": "https://www.facebook.com/reel/123456/", "apercu": {"vide": True, "site": "facebook.com", "quand": M}},
    {"t": M - 7 * H, "recu": M, "texte": "Acheter du pain"},
    {"t": M - 40 * 24 * H, "recu": M, "texte": "Une vieille note"},
]
LEGENDES = {str(ID[1]): {"legende": "Quel but", "auteur": "but", "quand": M}}   # une ancienne lecture, à refaire


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        await ctx.route("**/tiktok.com/**", lambda r: r.abort())
        ia = []
        await ctx.route("https://openrouter.ai/**", lambda r: (ia.append(1), r.abort())[1])
        pg, erreurs = await ctx.new_page(), []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        # l'application, imitée : Instagram donne sa légende à la relecture, Facebook refuse, et la page s'ouvre
        await pg.add_init_script(r"""(() => { window.__ouverts = []; window.__lus = [];
          const page = (id, desc, piste) => '<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">' + JSON.stringify({ __DEFAULT_SCOPE__: { 'webapp.reflow.video.detail': { statusCode: 0, itemInfo: { itemStruct: { id, desc, author: { uniqueId: 'x' }, video: { originCover: 'https://image.test/' + id + '.jpg', subtitleInfos: piste ? [{ Url: 'https://sous-titres.test/a', Format: 'webvtt', Source: 'ASR' }] : [] } } } } } }) + '</' + 'script>';
          window.__pages = []; window.Florilege = {
            chercher: (n, u) => { __pages.push(u); const id = (u.match(/video\/(\d+)/) || [])[1];
              setTimeout(() => window.florilegeChercher(n, { statut: 200, url: u, texte: id ? page(id, id.endsWith('0') ? 'Mes fèves #jardin' : 'Quel but #foot #goal #fyp', id.endsWith('0')) : 'WEBVTT\n\n00:00:00.000 --> 00:00:09.000\nComment je sème mes fèves au printemps, une par une, dans une terre bien réchauffée par le soleil' }), 50); },
            apercuImage: (a, i) => setTimeout(() => window.florilegeApercuImage(a, '0123456789abcdef0123456789abcdef.jpg'), 50),
            apercu: (a, p) => { __lus.push(a); setTimeout(() => window.florilegeApercu(a, a.includes('instagram') ? { statut: 200, url: a, html: '<div class="Caption"><a class="CaptionUsername">@bois</a>Comment je restaure une vieille chaise en noyer, du décapage jusqu à la dernière couche de cire, sans abîmer la patine<div class="CaptionComments"></div></div>' } : { statut: 200, url: a, html: '<title>Facebook</title>' }), 200); },
            revoir: a => { __ouverts.push(a); setTimeout(() => window.florilegeApercuGarde(a, { titre: 'Facebook', texte: 'Une chorale de quartier répète un vieux chant de Noël dans une église presque vide, et on entend chaque voix' }), 400); } }; })()""")
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_timeout(1500)
        await pg.evaluate("""([e, l]) => { localStorage.setItem('florilege-ecrits-v1', JSON.stringify(e)); localStorage.setItem('florilege-legendes-tiktok-v1', JSON.stringify(l));
          for (const k of ['florilege-flora-bulle-fil', 'florilege-versos-v1', 'florilege-x-main-v1']) localStorage.removeItem(k); }""", [ECRITS, LEGENDES])
        await pg.reload()
        await pg.wait_for_timeout(3000)
        await pg.evaluate("document.getElementById('proposition').classList.remove('visible')")

        async def attendre(texte):
            await pg.wait_for_function(f"t => [...document.querySelectorAll('{FIL}:not(.personne)')].at(-1)?.textContent.includes(t)", arg=texte, timeout=20000)
            await pg.wait_for_timeout(350)
            return re.sub("[\u00a0\u202f]", " ", await pg.locator(FIL).last.inner_text())

        async def dire(texte, attendu):
            if not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"):
                await pg.click("#flora")
                await pg.wait_for_timeout(300)
            await pg.fill("#texte", texte)
            await pg.click("#poser")
            return await attendre(attendu)

        async def choisir(cle):
            await pg.locator(FIL).last.locator(f"button[data-choix='{cle}']").click()
        place = "JSON.stringify([__essai.notes().map(n => [n.x, n.z]), __essai.mainsX(), __essai.liens()])"
        avant = await pg.evaluate(place)

        # ── sans période, puis des années ──
        await dire("fais le contrôle", "De quand à quand ?")
        t = await dire("contrôle mes cartes depuis 2022", "trop long")
        assert "du 1er janvier 2022 au" in t, t
        # ── trois jours ──
        await choisir("3")
        t = await attendre("Je n'ai rien déplacé")
        await pg.screenshot(path=str(SORTIE / "1-controle.png"))
        n = int(re.search(r": ([\d ]+) cartes", t)[1].replace(" ", ""))
        # Flora est allée chercher elle-même : le texte, les paroles et l'image des deux vidéos, et la légende du reel Instagram
        assert n >= 5 and re.search(r"ce qui manquait : trouvé pour (?:2 cartes sur 3|3 cartes sur 4)", t) and "Images à prendre : 2. Instagram 1, Facebook 1" in t, t
        l = await pg.evaluate("JSON.parse(localStorage.getItem('florilege-legendes-tiktok-v1'))")
        assert "une par une" in l[str(ID[0])]["paroles"] and l[str(ID[1])]["image"] and l[str(ID[1])]["lu"] == 2, l
        assert all(x["capturee"] and "__image/" in x["url"] for x in await pg.evaluate("__essai.partagees()")), "l'image de TikTok est sur la carte"
        mince = int(re.search(r"compléter : ([\d ]+)\.", t)[1].replace(" ", ""))
        assert mince == 2, t

        # ── compléter un texte ──
        await choisir("textes")
        for _ in range(12):
            t = await attendre(" sur ")
            if "Quel but" in t:
                break
            await choisir("passer")
            await pg.wait_for_timeout(200)
        assert "Tout ce que j'ai : « Quel but" in t, t
        await pg.screenshot(path=str(SORTIE / "2-completer.png"))
        # partie voir la vidéo, revenue : la même carte attend, la case ouverte, même si la page a été rechargée
        await pg.evaluate("window.open = () => null")
        await choisir("voir")
        await pg.reload()
        await pg.wait_for_timeout(1000)
        t = await attendre("Te revoilà")
        assert "Quel but" in t and await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"), t
        await pg.locator(FIL).last.locator("input").fill("soccer, une reprise de volée")
        await choisir("garder")
        # le reel Instagram : sa page relue suffit, rien n'est demandé ; Facebook refuse : sa légende se prend sur la page
        t = await attendre("Prendre sa légende sur la page")
        assert "Facebook ne m'a pas laissé lire la page" in t, t
        assert "vieille chaise" in await pg.evaluate("localStorage.getItem('florilege-ecrits-v1')"), "la légende du reel est lue sans rien demander"
        await pg.screenshot(path=str(SORTIE / "3-lien.png"))
        await choisir("ouvrir")
        t = await attendre("Je n'ai rien déplacé")
        assert "rien à compléter" in t and await pg.evaluate("__ouverts.length") == 1, t
        assert "soccer, une reprise de volée" in await pg.evaluate("localStorage.getItem('florilege-versos-v1')")

        # ── ranger est borné aussi ──
        r = await pg.evaluate("async () => { const c = await import('./flora-contrat.js'); return c.laScene().executer('ranger', { sortes: ['note'] }); }")
        assert not r["ok"] and "De quand à quand" in r["message"], r
        assert await pg.evaluate(place) == avant, "rien n'a bougé"
        assert not erreurs and not ia, (erreurs, ia)
        print("le contrôle, dans la page : ok")
        await b.close()


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
