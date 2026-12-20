#!/usr/bin/env python3
"""Lier dès la capture (20 déc.) : dans la bulle par-dessus TikTok (pont Android simulé, données inventées).

1. une vidéo gardée par la pastille : une seule carte « Gardée : @auteur » avec une case pour le verso,
   le reste du fil caché ; la première de sa série : rien à comparer ;
2. une deuxième, semblable par le sens (légende d'oEmbed et texte lu à l'écran) : Flora propose
   « Semblable à @… » avec Lier / Non / Plus tard ; Lier met le lien en attente pour la page ;
3. une troisième, sans rapport : rien ; un mot au verso qui la rapproche : Flora compare de nouveau
   et propose ; Non : elle ne repropose pas la même ;
4. une note déposée entre-temps coupe la série.

Usage : python3 outils/tests/test_capture_liens_navigateur.py
"""

import asyncio
import json
import time
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

PONT = """window.__ecrans = []; window.__presse = '';
window.FloraBulle = { prendreEcran: () => window.__ecrans.shift() || null, pressePapiers: () => window.__presse,
  resultats: () => {}, ouvrirFlorilege: () => {}, plantages: () => '[]' };"""
# une clé inventée et un modèle déjà choisi (comme après « Vectoriser les conversations »)
PREPARER = """localStorage.setItem('florilege-flora-cle-openrouter', 'sk-or-inventee');
await new Promise(ok => { const r = indexedDB.open('florilege-vecteurs', 2);
  r.onupgradeneeded = () => { for (const n of ['vecteurs', 'meta', 'passages']) r.result.createObjectStore(n); };
  r.onsuccess = () => { const tr = r.result.transaction('meta', 'readwrite'); tr.objectStore('meta').put({ modele: 'inventé/modele' }, 'meta'); tr.oncomplete = () => { r.result.close(); ok(); }; }; });"""
FIL = ".flora-bulle-fil > li"
VUES = ".flora-bulle-fil > li.garde-vue"
ECRAN = "Pour toi\nSuivis\n12,3K\nPartager\n{}\nson original"


def vecteur(texte):
    # trois sens inventés : le pain, les chats, le reste
    t = texte.lower()
    return [1.0 if "levain" in t or "pain" in t else 0.0, 1.0 if "chat" in t else 0.0, 0.3] + [0.0] * 253


async def essai(port):
    erreurs, demandes = [], []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width": 360, "height": 640}, has_touch=True)

        async def openrouter(route):
            corps = json.loads(route.request.post_data)
            demandes.append(corps["input"])
            await route.fulfill(json={"data": [{"index": i, "embedding": vecteur(t)} for i, t in enumerate(corps["input"])], "usage": {"cost": 0}})

        async def oembed(route):
            u = route.request.url
            titre = "Le levain du dimanche #pain" if "201" in u else "Mon chat dort encore" if "203" in u else ""
            await route.fulfill(json={"title": titre, "author_unique_id": "inventee"})
        await ctx.route("https://openrouter.ai/**", openrouter)
        await ctx.route("https://www.tiktok.com/oembed**", oembed)

        async def ouvrir(garde):
            # chaque ouverture du fil par-dessus l'écran recharge la page (FilActivity)
            pg = await ctx.new_page()
            pg.on("pageerror", lambda e: erreurs.append(str(e)))
            await pg.add_init_script(PONT + f"window.__ecrans.push({json.dumps(json.dumps({'garde': garde}))});")
            await pg.goto(f"http://127.0.0.1:{port}/app/bulle.html?pardessus=1")
            await pg.wait_for_timeout(1800)
            return pg

        # préparer le téléphone : un fil d'avant, une clé, un modèle
        pg = await ctx.new_page()
        await pg.goto(f"http://127.0.0.1:{port}/app/bulle.html?pardessus=1")
        await pg.evaluate("localStorage.clear()")
        await pg.evaluate("(async () => {" + PREPARER + "})()")
        await pg.evaluate("localStorage.setItem('florilege-flora-bulle-fil', JSON.stringify([{ id: 'x1', de: 'flora', texte: 'Un vieux mot du fil.', quand: 1 }]))")
        await pg.close()
        t0 = int(time.time() * 1000) - 30 * 60000

        # ── 1. la première : une carte, rien à comparer ──
        pg = await ouvrir({"idv": "201", "t": t0, "auteur": "boulange", "image": True, "ecran": ECRAN.format("Le pain de campagne #levain"), "lien": "https://vm.tiktok.com/INVENTE1/"})
        assert await pg.locator(VUES).count() == 1, await pg.eval_on_selector_all(FIL, "l => l.map(x => x.className + ' ' + x.textContent)")
        assert "Gardée : @boulange." in await pg.locator(VUES).text_content()
        assert await pg.locator(VUES + " input.flora-choix-mot").count() == 1, "une case pour le verso"
        assert not await pg.locator(FIL + ":not(.garde-vue)").first.is_visible(), "le reste du fil est caché"
        assert not await pg.locator(".flora-bulle-saisie").is_visible(), "pas de saisie par-dessus TikTok"
        assert demandes == [], "la première de sa série : rien à vectoriser"
        caps = json.loads(await pg.evaluate("localStorage.getItem('florilege-captures-pastille-v1')"))
        assert caps[0]["legende"] == "Le levain du dimanche #pain", caps
        await pg.close()

        # ── 2. une semblable : Flora propose de les lier ──
        pg = await ouvrir({"idv": "202", "t": t0 + 5 * 60000, "auteur": "fournil", "image": True, "ecran": ECRAN.format("Faire son levain en 5 jours")})
        await pg.wait_for_timeout(800)
        vues = await pg.eval_on_selector_all(VUES, "l => l.map(x => x.textContent)")
        assert len(vues) == 2 and "Semblable à @boulange, gardée il y a 30 min" in vues[1], vues
        assert await pg.eval_on_selector_all(VUES + ":last-child button", "l => l.map(b => b.dataset.choix)") == ["lier", "non", "plus"]
        assert len(demandes) == 1 and len(demandes[0]) == 2, "un seul envoi, pour les deux vidéos"
        await pg.locator(VUES + " button[data-choix=lier]").click()
        await pg.wait_for_timeout(300)
        attente = json.loads(await pg.evaluate("localStorage.getItem('florilege-liens-capture-v1')"))
        assert [(l["a"], l["b"]) for l in attente] == [("202", "201")], attente
        assert "Liées" in (await pg.eval_on_selector_all(VUES, "l => l.map(x => x.textContent)"))[-1]
        await pg.close()

        # ── 3. sans rapport, puis un mot au verso qui la rapproche ──
        pg = await ouvrir({"idv": "203", "t": t0 + 9 * 60000, "auteur": "minou", "image": True, "ecran": ECRAN.format("Réveil difficile")})
        await pg.wait_for_timeout(800)
        assert await pg.locator(VUES).count() == 1, "un chat n'est pas du pain : rien à proposer"
        await pg.locator(VUES + " input.flora-choix-mot").fill("il dort sur le pain de levain")
        await pg.locator(VUES + " button[data-choix=verso]").click()
        await pg.wait_for_timeout(1500)
        vues = await pg.eval_on_selector_all(VUES, "l => l.map(x => x.textContent)")
        assert any("Semblable à @" in v for v in vues), vues
        assert json.loads(await pg.evaluate("localStorage.getItem('florilege-versos-capture-v1')")) == {"203": "il dort sur le pain de levain"}
        premiere = [v for v in vues if "Semblable" in v][0]
        await pg.locator(VUES + ":last-child button[data-choix=non]").click()
        await pg.wait_for_timeout(300)
        caps = {c["idv"]: c for c in json.loads(await pg.evaluate("localStorage.getItem('florilege-captures-pastille-v1')"))}
        assert len(caps["203"]["refusees"]) == 1, caps["203"]
        await pg.close()

        # ── 4. une note déposée entre-temps coupe la série ──
        pg = await ctx.new_page()
        await pg.goto(f"http://127.0.0.1:{port}/app/bulle.html?pardessus=1")
        await pg.evaluate(f"localStorage.setItem('florilege-ecrits-v1', JSON.stringify([{{ t: {t0 + 10 * 60000}, texte: 'Une note inventée.' }}]))")
        await pg.close()
        avant = len(demandes)
        pg = await ouvrir({"idv": "204", "t": t0 + 12 * 60000, "auteur": "boulange", "image": True, "ecran": ECRAN.format("Encore du levain #pain")})
        await pg.wait_for_timeout(800)
        assert await pg.locator(VUES).count() == 1, "après la note, une nouvelle série commence"
        assert len(demandes) == avant
        await pg.close()

        await b.close()
    assert not erreurs, erreurs
    print("lier dès la capture : ok")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
