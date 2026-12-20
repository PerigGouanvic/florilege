#!/usr/bin/env python3
"""Lier dès la capture (20 déc., refait après le premier essai) : pont Android simulé, données inventées.

1. la page invisible (capture.html) compare chaque vidéo gardée aux captures de la même série ;
   sur des vidéos sans rapport, elle ne dit rien ; sur une semblable, une phrase courte pour la
   petite bulle de la pastille (« Semblable à @… ») ;
2. la bulle touchée ouvre le fil sur cette vidéo seule : « Gardée », une case pour le verso, la
   proposition (Lier / Non / Plus tard), le reste du fil caché ; Lier met le lien en attente ;
3. un mot au verso : gardé pour le verso, et une recherche par analogie avec lui ;
4. une proposition jamais vue va dans les nouvelles à l'ouverture suivante ;
5. une note déposée entre-temps coupe la série.

Usage : python3 outils/tests/test_capture_liens_navigateur.py
"""

import asyncio
import hashlib
import json
import math
import sys
import time
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

PONT = """window.__ecrans = []; window.__presse = '';
window.FloraBulle = { prendreEcran: () => window.__ecrans.shift() || null, pressePapiers: () => window.__presse,
  resultats: () => {}, ouvrirFlorilege: () => {}, plantages: () => '[]' };"""
PREPARER = """localStorage.setItem('florilege-flora-cle-openrouter', 'sk-or-inventee');
await new Promise(ok => { const r = indexedDB.open('florilege-vecteurs', 2);
  r.onupgradeneeded = () => { for (const n of ['vecteurs', 'meta', 'passages']) r.result.createObjectStore(n); };
  r.onsuccess = () => { const tr = r.result.transaction('meta', 'readwrite'); tr.objectStore('meta').put({ modele: 'inventé/modele' }, 'meta'); tr.oncomplete = () => { r.result.close(); ok(); }; }; });"""
FIL = ".flora-bulle-fil > li"
VUES = ".flora-bulle-fil > li.garde-vue"
ECRAN = "Pour toi\nSuivis\n12,3K\nPartager\n{}\nson original - inventee"


def vecteur(texte):
    # ce que toutes les vidéos TikTok ont en commun (une grosse part), du bruit propre à chaque
    # texte (comme de vrais vecteurs), puis le sens : le pain, ou un sujet à part
    t = texte.lower()
    h = int(hashlib.sha1(t.encode()).hexdigest(), 16)
    v = [0.12 * math.sin(h % 997 * (k + 1)) for k in range(256)]
    v[255] = 3.0
    if "levain" in t or "pain" in t:
        v[0] += 2.0
    elif "dort" in t:
        v[1] += 2.0
    else:
        v[2 + h % 240] += 2.0
    return v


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
            await route.fulfill(json={"title": "Le levain du dimanche #pain" if "pain1" in route.request.url else ""})
        await ctx.route("https://openrouter.ai/**", openrouter)
        await ctx.route("https://www.tiktok.com/oembed**", oembed)

        async def comparer(garde):
            pg = await ctx.new_page()
            pg.on("pageerror", lambda e: erreurs.append(str(e)))
            await pg.add_init_script("window.__dits = []; window.FloraFond = { garde: () => " + json.dumps(json.dumps(garde))
                                     + ", dire: (t, i) => window.__dits.push([t, i]), fini: () => { window.__fini = true; } };")
            await pg.goto(f"http://127.0.0.1:{port}/app/capture.html")
            await pg.wait_for_function("window.__fini === true", timeout=15000)
            dits = await pg.evaluate("window.__dits")
            await pg.close()
            return dits

        async def bulle(ecran=None):
            pg = await ctx.new_page()
            pg.on("pageerror", lambda e: erreurs.append(str(e)))
            await pg.add_init_script(PONT + (f"window.__ecrans.push({json.dumps(json.dumps(ecran))});" if ecran else ""))
            await pg.goto(f"http://127.0.0.1:{port}/app/bulle.html?pardessus=1")
            await pg.wait_for_timeout(1500)
            return pg

        pg = await ctx.new_page()
        await pg.goto(f"http://127.0.0.1:{port}/app/bulle.html?pardessus=1")
        await pg.evaluate("localStorage.clear()")
        await pg.evaluate("(async () => {" + PREPARER + "})()")
        await pg.evaluate("localStorage.setItem('florilege-flora-bulle-fil', JSON.stringify([{ id: 'x1', de: 'flora', texte: 'Un vieux mot du fil.', quand: 1 }]))")
        await pg.close()
        t0 = int(time.time() * 1000) - 60 * 60000

        # ── 1. des vidéos sans rapport : rien ; une semblable : une phrase courte ──
        sujets = ["Un renard dans la neige", "Accorder une guitare", "Le métro de Tokyo", "Plier une chemise", "Une éclipse",
                  "Réparer un vélo", "Danse en ligne", "Origami grue", "Course en montagne", "Le chant des baleines"]
        for i, s in enumerate(sujets):
            assert await comparer({"idv": f"a{i}", "t": t0 + i * 60000, "auteur": f"auteur{i}", "ecran": ECRAN.format(s)}) == [], s
        assert await comparer({"idv": "pain1", "t": t0 + 20 * 60000, "auteur": "boulange", "ecran": ECRAN.format("Le pain de campagne")}) == []
        dits = await comparer({"idv": "pain2", "t": t0 + 25 * 60000, "auteur": "fournil", "ecran": ECRAN.format("Faire son levain")})
        assert len(dits) == 1 and dits[0][1] == "pain2" and dits[0][0].startswith("Semblable à @boulange, gardée il y a 40 min"), dits
        assert all("son original" not in t for d in demandes for t in d), "le son ne compte pas pour le sens"

        # ── 2. la bulle touchée : le fil sur cette vidéo seule ──
        pg = await bulle({"captureVoir": "pain2"})
        vues = await pg.eval_on_selector_all(VUES, "l => l.map(x => x.textContent)")
        assert len(vues) == 2 and vues[0].startswith("Gardée : @fournil.") and "Semblable à @boulange" in vues[1] and "par le contenu" in vues[1], vues
        assert not await pg.locator(FIL + ":not(.garde-vue)").first.is_visible(), "le reste du fil est caché"
        assert await pg.eval_on_selector_all(VUES + ":last-child button", "l => l.map(b => b.dataset.choix)") == ["lier", "non", "plus"]
        await pg.locator(VUES + " button[data-choix=lier]").click()
        await pg.wait_for_timeout(300)
        attente = json.loads(await pg.evaluate("localStorage.getItem('florilege-liens-capture-v1')"))
        assert [(l["a"], l["b"]) for l in attente] == [("pain2", "pain1")], attente

        # ── 3. un mot au verso : le verso, et la recherche par le mot ──
        avant = len(demandes)
        await pg.locator(VUES + " input.flora-choix-mot").first.fill("comme le pain de grand-mère")
        await pg.locator(VUES + " button[data-choix=verso]").click()
        await pg.wait_for_timeout(1500)
        assert json.loads(await pg.evaluate("localStorage.getItem('florilege-versos-capture-v1')")) == {"pain2": "comme le pain de grand-mère"}
        assert len(demandes) == avant + 1 and demandes[-1] == ["comme le pain de grand-mère"], "seul le mot est vectorisé : le contenu ne change pas"
        vues = await pg.eval_on_selector_all(VUES, "l => l.map(x => x.textContent)")
        assert any("Au verso" in v for v in vues), vues
        await pg.close()

        # ── 4. une proposition jamais vue : dans les nouvelles ──
        dits = await comparer({"idv": "pain3", "t": t0 + 30 * 60000, "auteur": "mie", "ecran": ECRAN.format("Pain au levain, la croûte")})
        assert len(dits) == 1, dits
        pg = await bulle()
        props = json.loads(await pg.evaluate("localStorage.getItem('florilege-captures-propositions-v1')"))
        assert [p["etat"] for p in props if p["idv"] == "pain3"] == ["montree"], props
        nouvelles = json.loads(await pg.evaluate("localStorage.getItem('florilege-flora-nouvelles-v1') || '[]'"))
        assert any(n["cle"].startswith("capture:") for n in nouvelles), nouvelles
        await pg.close()

        # ── 5. une note déposée entre-temps coupe la série ──
        pg = await ctx.new_page()
        await pg.goto(f"http://127.0.0.1:{port}/app/bulle.html?pardessus=1")
        await pg.evaluate(f"localStorage.setItem('florilege-ecrits-v1', JSON.stringify([{{ t: {t0 + 31 * 60000}, texte: 'Une note inventée.' }}]))")
        await pg.close()
        assert await comparer({"idv": "pain4", "t": t0 + 32 * 60000, "auteur": "boulange", "ecran": ECRAN.format("Encore du levain")}) == [], "après la note, une nouvelle série"

        await b.close()
    assert not erreurs, erreurs
    print("lier dès la capture : ok")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
