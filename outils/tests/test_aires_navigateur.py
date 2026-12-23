#!/usr/bin/env python3
"""Les aires de Flora (23 déc.), dans la page, sans réseau et sans l'IA.

Trois cents notes inventées sur vingt sujets ; huit notes de violon et six de jardin, reliées à
la main (des liens bruts), quelques dépôts neufs. On colle la phrase à Flora : elle redit
l'ordre. Une carte de violon au milieu de l'écran, « c'est mon violon » : ses huit cartes
s'entourent, Oui, l'aire naît et Flora dit ce qu'elle reconnaît. De même pour le jardin,
Flora lâchée sur une de ses cartes (et plus quand on ne la voit plus). « Qu'est-ce que tu attirerais ? » : les réclamées une par une, Regarder
la carte, Oui, Non ; celles dont aucune ne veut. Rien n'a bougé dans l'espace (places, liens,
notes, versos), rien n'est parti vers l'IA, et tout est gardé d'une ouverture à l'autre. La bulle
seule garde la phrase et renvoie à Florilège pour le reste. Captures dans /tmp/aires/.

Usage : python3 outils/tests/test_aires_navigateur.py [chemin de Chrome]
"""

import asyncio
import json
import sys
import time
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/aires")
MAINTENANT = int(time.time() * 1000)
H = 3600000
FOND = ["cuisine", "vélo", "lecture", "météo", "cinéma", "train", "menuiserie", "couture", "échecs", "photographie",
        "randonnée", "poterie", "histoire", "géologie", "natation", "théâtre", "apiculture", "dessin", "cartes", "pain"]
NOTES = []


def note(texte, sujet, heures):
    NOTES.append({"t": MAINTENANT - heures * H, "recu": MAINTENANT - heures * H, "texte": texte, "sujet": sujet})


for k, x in enumerate(["la gamme de sol", "le vibrato", "l'archet neuf", "une étude lente", "le concert du village", "changer la corde", "la justesse", "le trille"]):
    note(f"Violon : {x}", "violon", 200 + 2 * k)
for k, x in enumerate(["semer les fèves", "le paillis", "la taille du pommier", "les limaces", "le compost", "les boutures"]):
    note(f"Jardin : {x}", "jardin", 260 + 2 * k)
for k in range(300):
    note(f"{FOND[k % 20].capitalize()}, note {k}", FOND[k % 20], 320 + 3 * k)
NEUFS = ["Violon : le démanché", "Violon : jouer sans regarder", "Jardin : l'arrosage du soir", "Un rêve de falaise", "La clé perdue"]
for k, (x, s) in enumerate(zip(NEUFS, ["violon", "violon", "jardin", "falaise", "clé"])):
    note(x, s, 2 + 3 * k)
note("https://exemple.org/", "", 6)   # un lien seul : aucun sens

PHRASE = "Voici le classement :\n\n- **Jardinage** | **10** | la terre\n- Violon | 50 ? | ce que je travaille\n- Marées | 90 | sans moi"
FIL = ".flora-bulle-fil > li"
POSER = """async notes => {
  const e = await import('./vecteurs-elements.js?v=20261209-7');
  let g = 20261223;
  const alea = () => (g = (g * 16807) % 2147483647) / 2147483647, normal = () => Math.sqrt(-2 * Math.log(alea())) * Math.cos(2 * Math.PI * alea());
  const sujets = {}, vec = () => Float32Array.from({ length: 256 }, normal), commun = vec();
  const de = s => { const c = sujets[s] ??= vec(), v = vec(); for (let k = 0; k < 256; k++) v[k] += 1.2 * c[k] + commun[k]; const n = Math.hypot(...v); return v.map(x => x / n); };
  await e.magasinElements('ecrit').ecrire(notes.filter(n => n.sujet).map(n => [e.cleEcrit(e.texteEcrit(n.texte, '')), de(n.sujet), e.empreinte(n.texte)]));
  await e.magasinElements('ecrit').ecrireMeta({ modele: 'qwen/qwen3-embedding-8b', quand: Date.now() });
}"""


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        vers_ia, erreurs = [], []

        async def ia(route):
            vers_ia.append(route.request.post_data)
            await route.fulfill(json={"choices": [{"message": {"content": "Bien."}}], "usage": {}})
        await ctx.route("https://openrouter.ai/**", ia)
        pg = await ctx.new_page()
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_timeout(1500)
        lien = {n["texte"]: f"ecrit:{n['t']}" for n in NOTES}

        def chaine(debut):
            l = [lien[n["texte"]] for n in NOTES if n["texte"].startswith(debut) and n["texte"] not in NEUFS]
            return [{"a": x, "b": y, "quand": MAINTENANT, "de": "", "vers": ""} for x, y in zip(l, l[1:])]
        await pg.evaluate("""([n, l]) => { for (const k of ['florilege-flora-bulle-fil', 'florilege-flora-conversation', 'florilege-aires-v1']) localStorage.removeItem(k);
          localStorage.setItem('florilege-flora-cle-openrouter', 'sk-or-v1-essai');
          localStorage.setItem('florilege-ecrits-v1', JSON.stringify(n.map(({ sujet, ...x }) => x))); localStorage.setItem('florilege-liens-v1', JSON.stringify(l)); }""",
                          [NOTES, chaine("Violon") + chaine("Jardin")])
        await pg.evaluate(POSER, NOTES)
        await pg.reload()
        await pg.wait_for_timeout(3000)
        await pg.evaluate("document.getElementById('proposition').classList.remove('visible')")
        notes = {n["texte"]: n["i"] for n in await pg.evaluate("__essai.notes()")}
        espace = """() => JSON.stringify([__essai.notes(), __essai.liens(), __essai.mainsX(), localStorage.getItem('florilege-versos-v1'), localStorage.getItem('florilege-ecrits-v1'), localStorage.getItem('florilege-epreuve-profondeur-v1')])"""
        avant = await pg.evaluate(espace)

        async def bulle(oui=True):
            if await pg.evaluate("document.getElementById('bulle').classList.contains('visible')") != oui:
                await pg.click("#flora")
                await pg.wait_for_timeout(300)

        async def dernier():
            return (await pg.locator(FIL).last.inner_text()).replace("\u00a0", " ")

        async def dire(texte, attendu):
            await bulle()
            await pg.fill("#texte", texte)
            await pg.click("#poser")
            await pg.wait_for_function(f"t => [...document.querySelectorAll('{FIL}:not(.personne)')].at(-1)?.textContent.includes(t)", arg=attendu, timeout=8000)
            return await dernier()

        async def choisir(cle):
            await pg.locator(FIL).last.locator(f"button[data-choix='{cle}']").click()
            await pg.wait_for_timeout(250)

        # ── la phrase, telle qu'une IA la rend ──
        t = await dire(PHRASE, "De gauche à droite")
        assert "Jardinage · Violon ? · Marées" in t, t
        t = await dire("mets les marées à gauche du violon", "De gauche à droite")
        assert "Jardinage · Marées · Violon ?" in t, t
        await pg.screenshot(path=str(SORTIE / "1-phrase.png"))

        # ── une aire naît de la zone qu'on regarde ──
        await bulle(False)
        await pg.evaluate(f"__essai.cadrer({notes['Violon : le vibrato']}, 0.4)")
        await pg.wait_for_timeout(1500)
        t = await dire("c'est mon violon", "c'est cette zone ?")
        assert "8 cartes reliées" in t and "proposés" not in t, t
        await pg.wait_for_timeout(300)
        assert await pg.evaluate("[...document.querySelectorAll('.flora-montre')].some(d => d.style.display === 'block')"), "ses cartes s'entourent"
        await pg.screenshot(path=str(SORTIE / "2-naissance.png"))
        await choisir("tout")
        await pg.wait_for_function(f"[...document.querySelectorAll('{FIL}')].at(-1).textContent.includes('sur 8')", timeout=8000)
        t = await dernier()
        assert "j'en reconnais" in t and "Défaire" in t, t
        await pg.screenshot(path=str(SORTIE / "3-nee.png"))
        # Flora lâchée sur une carte du jardin, puis la vue s'en va : une carte qui n'est reliée à rien, elle le dit
        async def lacher_sur(i):
            r = await pg.evaluate(f"__essai.rect({i})")
            await pg.evaluate("async ([x, y]) => { const c = await import('./flora-contrat.js'); c.emettre('flora:lachee', { px: x, py: y }); }", [r["x"] + r["w"] / 2, r["y"] + r["h"] / 2])
            await pg.wait_for_timeout(300)
        await bulle(False)
        await pg.evaluate(f"__essai.cadrer({notes['Jardin : le paillis']}, 0.4)")
        await pg.wait_for_timeout(1500)
        await lacher_sur(notes['Jardin : le paillis'])
        await pg.evaluate(f"__essai.cadrer({notes['Un rêve de falaise']}, 0.8)")
        await pg.wait_for_timeout(1500)
        t = await dire("cette zone, c'est le jardinage", "n'est reliée à rien")
        await bulle(False)
        await pg.evaluate(f"__essai.cadrer({notes['Jardin : le paillis']}, 0.4)")
        await pg.wait_for_timeout(1500)
        await lacher_sur(notes['Jardin : le paillis'])
        t = await dire("ces cartes sont mon jardinage", "c'est cette zone ?")
        assert "6 cartes reliées" in t, t
        await choisir("tout")
        await pg.wait_for_function(f"[...document.querySelectorAll('{FIL}')].at(-1).textContent.includes('sur 6')", timeout=8000)

        # ── le flair ──
        t0 = time.time()
        t = await dire("qu'est-ce que tu attirerais ?", "derniers dépôts hors des aires")
        print(f"   flair dans la page : {time.time() - t0:.1f} s, {len(NOTES)} notes")
        assert "Violon 8 sur 8" in t and "Jardinage 6 sur 6" in t, t
        assert "1 partage" not in t and "pas encore de sens" in t, t
        assert await pg.evaluate("""s => { const f = document.querySelector('.flora-bulle-fil').getBoundingClientRect(), l = document.querySelector(s + ':last-child').getBoundingClientRect();
          return l.top >= f.top - 1 && (l.bottom <= f.bottom + 1 || l.top <= f.top + 8); }""", FIL), "la réponse est sous les yeux, depuis son début"
        await pg.screenshot(path=str(SORTIE / "4-flair.png"))
        await choisir("suite")
        vues, reponses = [], {}
        while await pg.locator(FIL).last.locator("button[data-choix=non]").count():
            t = await dernier()
            qui = next(n for n in NOTES if f"« {n['texte']} »" in t.split("réclame")[0])
            vues.append(qui["texte"])
            if len(vues) == 1:
                await pg.screenshot(path=str(SORTIE / "5-une.png"))
                await pg.locator(FIL).last.locator("button[data-choix^='aller:']").click()   # la regarder : la vue y va, la question attend
                await pg.wait_for_timeout(2200)
                assert not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')")
                r = await pg.evaluate(f"__essai.rect({notes[qui['texte']]})")
                assert r and r["h"] > 200, r
                await pg.screenshot(path=str(SORTIE / "6-regarder.png"))
                await bulle()
            juste = qui["sujet"] in ("violon", "jardin")
            if juste:
                assert ("Violon" if qui["sujet"] == "violon" else "Jardinage") + " la réclame : proche de «" in t, t
            reponses[qui["texte"]] = juste
            await choisir("oui:0" if juste else "non")
        assert {x for x in NEUFS if reponses.get(x)} == set(NEUFS[:3]), reponses
        t = await dernier()
        assert "Depuis le début" in t, t
        await pg.screenshot(path=str(SORTIE / "7-bilan.png"))

        # ── rien n'a bougé, rien n'est parti ; gardé d'une ouverture à l'autre ──
        assert await pg.evaluate(espace) == avant, "l'espace n'a pas changé"
        assert not vers_ia, vers_ia
        garde = await pg.evaluate("localStorage.getItem('florilege-aires-v1')")
        await pg.reload()
        await pg.wait_for_timeout(3000)
        await pg.evaluate("document.getElementById('proposition').classList.remove('visible')")
        t = await dire("mes aires", "Tes aires")
        assert "Violon · 8 cartes · " in t and "Jardinage · 6 cartes · 1 oui sur 1" in t, t
        await pg.screenshot(path=str(SORTIE / "8-mes-aires.png"))
        assert await pg.evaluate("localStorage.getItem('florilege-aires-v1')") == garde
        t = await dire("qu'est-ce que tu attirerais ?", "derniers dépôts hors des aires")
        assert await pg.evaluate("__essai.notes().length") == len(NOTES)
        await choisir("autres")
        t = await dernier()
        assert not any(x in t for x in NEUFS[:3]) and "Un rêve de falaise" in t, t
        await pg.screenshot(path=str(SORTIE / "9-aucune.png"))
        await pg.close()

        # ── la bulle seule ──
        pg = await ctx.new_page()
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/bulle.html")
        await pg.wait_for_timeout(1500)
        for texte, attendu in [("Marées | 5 | a\nViolon | 95 | b", "Marées · Violon."), ("c'est mon violon", "Ouvre Florilège")]:
            await pg.fill("#texte", texte)
            await pg.click("#poser")
            await pg.wait_for_function(f"t => [...document.querySelectorAll('{FIL}')].at(-1)?.textContent.includes(t)", arg=attendu, timeout=5000)
        assert len(json.loads(await pg.evaluate("localStorage.getItem('florilege-aires-v1')"))["phrases"]) == 3
        assert not vers_ia, vers_ia
        assert not erreurs, erreurs
        print("aires, dans la page : ok")
        await b.close()


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
