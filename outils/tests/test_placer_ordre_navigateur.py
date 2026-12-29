#!/usr/bin/env python3
"""Les cartes dans l'ordre de la personne (29 déc.), dans la page, sans réseau.

Des notes inventées, un ordre collé à Flora ; elle demande avant d'envoyer les noms des thèmes, montre
ce que ça donnerait, puis place : jardinage à gauche, violon à droite, le reste à part. Ce qui a été déplacé
à la main ne bouge pas, ce qui est relié reste d'un seul tenant ; les dernières se tranchent une par une ;
« revenir comme avant » remet tout. Captures dans /tmp/ordre/.

Usage : python3 outils/tests/test_placer_ordre_navigateur.py [chemin de Chrome]
"""

import asyncio
import json
import sys
import time
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/ordre")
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

PHRASE = "Jardinage | 10 | la terre\nViolon | 50 | ce que je travaille\nCuisine | 90 | pour les autres"
FIL = ".flora-bulle-fil > li"
POSER = """async notes => {
  const e = await import('./vecteurs-elements.js?v=20261209-7');
  let g = 20261223;
  const alea = () => (g = (g * 16807) % 2147483647) / 2147483647, normal = () => Math.sqrt(-2 * Math.log(alea())) * Math.cos(2 * Math.PI * alea());
  const sujets = {}, vec = () => Float32Array.from({ length: 256 }, normal), commun = vec();
  const de = s => { const c = sujets[s] ??= vec(), v = vec(); for (let k = 0; k < 256; k++) v[k] += 1.2 * c[k] + commun[k]; const n = Math.hypot(...v); return v.map(x => x / n); };
  await e.magasinElements('ecrit').ecrire(notes.filter(n => n.sujet).map(n => [e.cleEcrit(e.texteEcrit(n.texte, '')), de(n.sujet), e.empreinte(n.texte)]));
  await e.magasinElements('ecrit').ecrireMeta({ modele: 'qwen/qwen3-embedding-8b', quand: Date.now() });
  return Object.fromEntries([['Jardinage', 'jardin'], ['Violon', 'violon'], ['Cuisine', 'cuisine']].map(([n, s]) => [n, Array.from(de(s))]));
}"""


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        noms, envoyes, erreurs = {}, [], []

        async def ia(route):
            d = json.loads(route.request.post_data)
            if "embeddings" in route.request.url:
                envoyes.append(d["input"])
                await route.fulfill(json={"data": [{"index": k, "embedding": noms[x]} for k, x in enumerate(d["input"])], "usage": {"prompt_tokens": 5}})
            else:
                envoyes.append("ia")
                await route.fulfill(json={"choices": [{"message": {"content": "Bien."}}], "usage": {}})
        await ctx.route("https://openrouter.ai/**", ia)
        pg = await ctx.new_page()
        pg.on("pageerror", lambda e: (erreurs.append(str(e)), print("ERREUR", e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_timeout(1500)
        lien = {n["texte"]: f"ecrit:{n['t']}" for n in NOTES}
        relies = [lien["Violon : le vibrato"], lien["Violon : la justesse"], lien["Violon : le trille"]]
        mailles = [{"a": x, "b": y, "quand": MAINTENANT, "de": "", "vers": ""} for x, y in zip(relies, relies[1:])]
        main = lien["Jardin : le compost"]
        await pg.evaluate("""([n, l, m]) => { for (const k of ['florilege-flora-bulle-fil', 'florilege-flora-conversation', 'florilege-aires-v1', 'florilege-placement-v1']) localStorage.removeItem(k);
          localStorage.setItem('florilege-flora-cle-openrouter', 'sk-or-v1-essai'); localStorage.setItem('florilege-placement-essai', '1'); localStorage.setItem('florilege-x-main-v1', JSON.stringify({ [m]: { c: 7 } }));
          localStorage.setItem('florilege-ecrits-v1', JSON.stringify(n.map(({ sujet, ...x }) => x))); localStorage.setItem('florilege-liens-v1', JSON.stringify(l)); }""", [NOTES, mailles, main])
        noms.update(await pg.evaluate(POSER, NOTES))

        async def ouvrir():
            await pg.reload()
            await pg.wait_for_timeout(3000)
            await pg.evaluate("document.getElementById('proposition').classList.remove('visible')")
        await ouvrir()
        i_de = {n["lien"]: n["i"] for n in await pg.evaluate("__essai.notes()")}

        async def couloirs():
            return await pg.evaluate("l => Promise.all(Object.entries(l).map(async ([k, i]) => [k, (await __essai.xDe(i)).couloir])).then(Object.fromEntries)", i_de)

        async def attendre(texte):
            await pg.wait_for_function(f"t => [...document.querySelectorAll('{FIL}:not(.personne)')].at(-1)?.textContent.includes(t)", arg=texte, timeout=9000)
            await pg.wait_for_timeout(350)
            return (await pg.locator(FIL).last.inner_text()).replace("\u00a0", " ")

        async def dire(texte, attendu):
            if not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"):
                await pg.click("#flora")
                await pg.wait_for_timeout(300)
            await pg.fill("#texte", texte)
            await pg.click("#poser")
            return await attendre(attendu)

        async def choisir(cle):
            await pg.locator(FIL).last.locator(f"button[data-choix='{cle}']").click()
        avant = await couloirs()

        # ── l'ordre, puis les noms demandés avant de partir ──
        await dire(PHRASE, "De gauche à droite")
        await choisir("placer")
        t = await attendre("Je les envoie une fois")
        assert "Jardinage, Violon, Cuisine" in t and not envoyes, (t, envoyes)
        await choisir("oui")
        t = await attendre("À part, à droite")
        assert envoyes == [["Jardinage", "Violon", "Cuisine"]], envoyes
        assert "D'après ta phrase" in t and await couloirs() == avant, "rien ne bouge avant son oui"
        await pg.screenshot(path=str(SORTIE / "1-apercu.png"))
        await choisir("oui")
        await attendre("C'est placé dans ton ordre")
        await pg.wait_for_timeout(1800)
        c = await couloirs()
        moy = lambda s: sum(c[lien[n["texte"]]] for n in NOTES if n["sujet"] == s and lien[n["texte"]] != main) / sum(n["sujet"] == s and lien[n["texte"]] != main for n in NOTES)
        assert moy("jardin") < moy("violon") < moy("cuisine") < moy("train") - 5, (moy("jardin"), moy("violon"), moy("cuisine"), moy("train"))
        assert c[main] == avant[main], "déplacée à la main : elle ne bouge pas"
        assert c[relies[1]] - c[relies[0]] == avant[relies[1]] - avant[relies[0]], "reliées : d'un seul tenant"

        # ── les dernières, une par une ──
        await choisir("trancher")
        t = await attendre("1 sur")
        await pg.screenshot(path=str(SORTIE / "2-une.png"))
        assert "Violon : le démanché" in t and "Je la vois chez Violon" in t, t
        await choisir("theme:1")
        await attendre("2 sur")
        vu = 0
        while "La clé perdue" not in (t := await pg.locator(FIL).last.inner_text()):
            vu += 1
            assert vu < 8, t
            await choisir("part")
            await pg.wait_for_timeout(250)
        if await pg.locator(FIL).last.locator("button[data-choix=tous]").count():
            await choisir("tous")
            await attendre("Chez quel thème")
        await choisir("theme:0")
        await pg.wait_for_timeout(250)
        await choisir("fin")
        t = await attendre("cartes, dans ton ordre.")
        await pg.wait_for_timeout(1800)
        d = await couloirs()
        assert abs(d[lien["La clé perdue"]] - d[lien["Jardin : le paillis"]]) < 6, ("son oui la place chez le jardinage", d[lien["La clé perdue"]], t)
        await pg.screenshot(path=str(SORTIE / "3-bilan.png"))

        # ── gardé d'une ouverture à l'autre, puis tout revient ──
        await ouvrir()
        assert await couloirs() == d, "la même place à la prochaine ouverture"
        await dire("où en est mon espace ?", "cartes, dans ton ordre.")
        await choisir("revenir")
        await attendre("Tout est revenu comme avant")
        await pg.wait_for_timeout(1800)
        assert await couloirs() == avant, "revenir comme avant"
        assert len(envoyes) == 1 and not erreurs, (envoyes, erreurs)
        print("placer dans l'ordre de la personne, dans la page : ok")
        await b.close()


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
