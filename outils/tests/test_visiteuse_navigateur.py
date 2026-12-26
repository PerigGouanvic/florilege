#!/usr/bin/env python3
"""La visiteuse dans la page, sans réseau : des conversations, des notes et des vecteurs inventés, une fausse IA.

- la visite du jour part seule et attend dans « Les nouvelles de Flora » : le passage mot pour mot, puis
  à part pourquoi il vient ; rien n'est écrit dans la carte ;
- « Faire venir » : l'ancienne conversation traverse l'espace, se pose près de la note d'aujourd'hui et
  s'ouvre au bon échange, le passage éclairé ; « Renvoyer » la ramène exactement chez elle ;
- « Garder » : deux lemmes, un à chaque heure, reliés entre eux et à leurs cartes ;
- « qu'est-ce que le passé en dit ? » : dans le fil ; un passage refusé ne revient pas ; un passage très
  général, proche de tout, ne passe pas devant.
Captures dans /tmp/flora-visite/.

Usage : python3 outils/tests/test_visiteuse_navigateur.py [chemin de Chrome]
"""

import asyncio
import json
import sys
import tempfile
import time
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
import test_fenetres_navigateur as fen  # noqa: E402
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/flora-visite")
JOUR = 86400000
ICI = int(time.time() * 1000)
VIEUX = ("Quand le levain retombe, il a faim, il n'est pas mort. Nourris-le deux fois avant de le juger, au chaud, "
         "et attends qu'il double. Tu avais failli le jeter la première fois, et il était reparti le lendemain.")
SUJETS = [
    ("levain", 500, "Mon premier levain", [
        ("personne", "Comment démarrer un levain ?"), ("ia", "Farine de seigle et eau, à parts égales, un peu chaque jour."),
        ("personne", "Il est tout plat ce matin, je le jette ?"), ("ia", VIEUX),
        ("personne", "Il est reparti !"), ("ia", "Bravo. Garde-le au frais entre deux fournées.")]),
    ("aimant", 420, "Parle-moi de la vie", [
        ("personne", "Parle-moi de la vie."), ("ia", "Tout demande du temps et du soin : le pain, le corps, les mots, les gens. Rien n'est jamais tout à fait perdu, et tout recommence si on laisse faire.")]),
    ("bateau", 300, "Vernir un bateau", [("personne", "Quel vernis pour une coque ?"), ("ia", "Un vernis marin, en cinq couches fines, poncées entre chacune.")]),
    ("recent", 20, "La pâte à pizza", [("personne", "Une pâte à pizza rapide ?"), ("ia", "Une heure de repos suffit avec un peu plus de levure ; le levain retombe moins vite au frais.")]),
] + [(f"divers{k}", 200 + 10 * k, f"Divers {k}", [("personne", f"Question {k} ?"), ("ia", f"Une réponse sans rapport, numéro {k}, qui parle d'autre chose encore et encore.")]) for k in range(56)]
NOTE = "Mon levain est encore retombé cette nuit, tout plat. Je pense le jeter et tout recommencer."

NOTES = [{"t": ICI - 5 * 3600000, "recu": ICI - 5 * 3600000, "texte": NOTE}, {"t": ICI - 7 * 3600000, "recu": ICI - 7 * 3600000, "texte": "Acheter du pain."}]

# Des vecteurs faits main : un axe par conversation. Ce qu'on vit est surtout sur l'axe du levain, et un
# peu partout ; « aimant » est partout à la fois, donc plus proche encore, comme les passages très généraux.
DIM = 256
def vecteur(*axes):
    v = [0.0] * DIM
    for k, p in axes:
        v[k] += p
    n = sum(x * x for x in v) ** 0.5
    return [x / n for x in v]
PARTOUT = [(k, 1 / 60 ** 0.5) for k in range(60)]
PRESENT = vecteur((0, 0.8), *[(k, 0.6 * p) for k, p in PARTOUT])
RANGES = {"levain": [([vecteur((200, 1)), vecteur((0, 0.8), (100, 0.6)), vecteur((201, 1))], [1, 3, 5])], "aimant": [([vecteur(*PARTOUT)], [1])], "recent": [([vecteur((0, 1))], [1])]}


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    recus = []

    async def chat(route):
        d = json.loads(route.request.post_data)
        q = d["messages"][-1]["content"]
        recus.append(q)
        if "Réponds seulement par son numéro" in q:
            rep = next((x.split(".")[0] for x in q.split("\n") if x[:1].isdigit() and "il a faim" in x), "0")
        elif "pourquoi ce passage répond" in q:
            rep = "Ton premier levain aussi était tout plat, et tu avais failli le jeter : il était reparti le lendemain, après deux repas."
        else:
            rep = "RIEN"
        await route.fulfill(json={"model": d.get("model"), "choices": [{"message": {"role": "assistant", "content": rep}}], "usage": {}})

    async def plonger(route):
        d = json.loads(route.request.post_data)
        await route.fulfill(json={"model": d["model"], "data": [{"index": k, "embedding": PRESENT if "levain" in x else vecteur((210, 1))} for k, x in enumerate(d["input"])], "usage": {}})

    fen.SUJETS, fen.T0 = SUJETS, ICI
    leger, gz = fen.fichiers(tempfile.mkdtemp())
    async with async_playwright() as p:
        nav = await p.chromium.launch(executable_path=CHROME, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await nav.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True, is_mobile=True, service_workers="block")
        await ctx.route("https://openrouter.ai/**", lambda r: r.fulfill(status=404, body="{}"))
        await ctx.route("https://openrouter.ai/api/v1/embeddings", plonger)
        await ctx.route("https://openrouter.ai/api/v1/chat/completions", chat)
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await fen.choisir(pg, port, leger)
        await fen.choisir(pg, port, gz)
        await pg.wait_for_function("window.__essai && __essai.conversations().length === %d" % len(SUJETS), timeout=60000)
        ranges = {u: [[v, t] for v, t in zip(*RANGES[u][0])] if u in RANGES else [[vecteur((2 + k, 1)), 1]] for k, (u, *_) in enumerate(SUJETS)}
        await pg.evaluate("""async r => {
          const V = await import('./vecteurs.js?v=20261205-2000'), m = V.magasinTelephone();
          await m.ecrire(Object.entries(r).map(([u, l]) => { const vs = l.map(x => Float32Array.from(x[0])); return [u, V.moyenne(vs), V.serrer(vs, l.map(x => ({ tour: x[1], part: 0 })))]; }));
          await m.ecrireMeta({ modele: 'qwen/qwen3-embedding-8b', n: Object.keys(r).length, quand: Date.now() });
        }""", ranges)
        await pg.evaluate("n => { localStorage.setItem('florilege-ecrits-v1', JSON.stringify(n)); localStorage.setItem('florilege-flora-cle-openrouter', 'sk-or-v1-essai'); }", NOTES)
        await pg.goto(f"http://127.0.0.1:{port}/app/index.html?conversations=1")
        await pg.wait_for_function("window.__essai && __essai.notes().length === 2", timeout=30000)
        await pg.add_style_tag(content="#proposition { display: none !important; }")

        ecrits = lambda: pg.evaluate("JSON.parse(localStorage.getItem('florilege-ecrits-v1'))")
        fil = lambda: pg.eval_on_selector_all(".flora-bulle-fil > li", "l => l.map(x => x.innerText)")

        async def ouvrir():
            if not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"):
                await pg.click("#flora")
                await pg.wait_for_timeout(300)

        async def dire(t):
            await ouvrir()
            await pg.fill("#texte", t)
            await pg.click("#poser")

        async def toucher(debut):
            await ouvrir()
            await pg.evaluate("d => { const b = [...document.querySelectorAll('#bulle button')].filter(x => x.textContent.trim().startsWith(d) && x.offsetParent && !x.disabled).at(-1); if (!b) throw new Error('pas de bouton ' + d); b.click(); }", debut)
            await pg.wait_for_timeout(400)

        async def posee():
            """La caméra s'est posée (lente, sans carte graphique) : où est la fenêtre de la visiteuse."""
            avant = None
            for _ in range(20):
                await pg.wait_for_timeout(1200)
                r = next((x["rect"] for x in await pg.evaluate("__essai.fenetres()") if x["i"] == i), None)
                if r and avant and abs(r["height"] - avant["height"]) < 1 and abs(r["y"] - avant["y"]) < 1:
                    return r
                avant = r
            raise AssertionError("elle ne se pose pas")

        # ── la visite du jour : elle est partie seule, et attend dans les nouvelles ──
        await pg.wait_for_function("Object.values(localStorage).some(v => v.includes('venir:'))", timeout=40000)
        await pg.wait_for_timeout(500)
        assert not any("visite" in x.lower() for x in await fil()), "personne n'est interrompu"
        assert len(recus) == 2, recus
        assert "il a faim" in recus[0] and "moins vite au frais" not in recus[0], "rien de moins de trois mois"
        await ouvrir()
        await pg.click(".flora-nouvelles")
        await pg.wait_for_timeout(500)
        carte = next(x for x in await fil() if "Une visite du" in x)
        assert "Une visite du " in carte and VIEUX in carte and carte.index(VIEUX) < carte.index("Pourquoi elle vient"), carte
        assert "Tu demandais : « Il est tout plat ce matin, je le jette ? » Perplexity te répondait" in carte, carte
        assert await pg.evaluate("v => [...document.querySelectorAll('.flora-bulle-fil blockquote')].some(b => b.textContent === v)", VIEUX), "le passage est cité, à part"
        assert len(await ecrits()) == 2, "rien n'est écrit"
        await pg.screenshot(path=str(SORTIE / "1-la-visite.png"))
        await toucher("Autour")
        assert any("Il est reparti !" in x for x in await fil()), await fil()
        await pg.screenshot(path=str(SORTIE / "2-autour.png"))
        await toucher("Refermer")

        # ── faire venir : elle traverse, s'ouvre au passage, et rentre chez elle ──
        convs = {c["uuid"]: c for c in await pg.evaluate("__essai.conversations()")}
        i, chez = convs["levain"]["i"], convs["levain"]
        await toucher("Faire venir")
        await pg.wait_for_function("i => (__essai.fenetres().find(f => f.i === i) || {}).visee === 3", arg=i, timeout=20000)
        r = await posee()
        await pg.screenshot(path=str(SORTIE / "4-elle-est-la.png"))
        f = next(x for x in await pg.evaluate("__essai.fenetres()") if x["i"] == i)
        r = f["rect"]
        assert r["x"] >= -2 and r["x"] + r["width"] <= 414 and r["y"] >= -2 and r["height"] > 860 * 0.38, r
        teinte = await pg.evaluate("[...document.querySelectorAll('.fenetre mark.teinte')].map(m => m.textContent).join('')")
        assert "il a faim" in teinte, teinte
        v = await pg.evaluate("(() => { const m = [...document.querySelectorAll('.fenetre mark')].find(x => /faim/.test(x.textContent)).getBoundingClientRect(); return [m.top, m.bottom]; })()")
        assert v[0] > r["y"] and v[1] < r["y"] + r["height"], (v, r)
        assert "Une visite du" in await pg.inner_text("#approche")
        ici = {c["uuid"]: c for c in await pg.evaluate("__essai.conversations()")}
        autres = [u for u in ici if u != "levain" and abs(ici[u]["y"] - convs[u]["y"]) > 1]
        assert not autres, autres
        assert len(await ecrits()) == 2, "la voir n'écrit rien"
        await pg.click("#approche [data-quoi=fin]")
        await pg.wait_for_timeout(4000)
        la = next(c for c in await pg.evaluate("__essai.conversations()") if c["uuid"] == "levain")
        assert abs(la["y"] - chez["y"]) < 1 and abs(la["x"] - chez["x"]) < 1, (la, chez)

        # ── garder, d'où on la regarde : deux lemmes, à leur heure, reliés ──
        await pg.evaluate("document.querySelector('.flora-bulle-fil > li.visite.plie')?.click()")
        await toucher("Faire venir")
        await posee()
        await pg.wait_for_timeout(1500)
        await pg.click("#approche [data-quoi=oui]")
        await pg.wait_for_function("__essai.notes().filter(n => n.lemme).length === 2", timeout=10000)
        l = sorted([e for e in await ecrits() if "Lemme" in e["texte"]], key=lambda e: e["t"])
        assert l[0]["t"] == next(c["t"] for c in convs.values() if c["uuid"] == "levain") + 1000 and VIEUX in l[0]["texte"], l
        assert abs(l[1]["t"] - ICI) < 600000 and "failli le jeter" in l[1]["texte"] and "Réveillé" in l[1]["texte"], l
        paires = [{x["a"], x["b"]} for x in await pg.evaluate("__essai.liens()")]
        a, b = (f"ecrit:{e['t']}" for e in l)
        assert {a, b} in paires and any(a in x and b not in x for x in paires) and {b, f"ecrit:{NOTES[0]['t']}"} in paires, paires
        assert any("Gardé" in x for x in await fil())
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path=str(SORTIE / "5-gardee.png"))
        assert abs(await pg.evaluate("__essai.tVue()") - ICI) < 3 * JOUR, "la vue reste près d'aujourd'hui"
        await ouvrir()
        await pg.screenshot(path=str(SORTIE / "5b-gardee.png"))

        # ── demandée : dans le fil ; et ce qui est gardé ou refusé ne revient pas ──
        n = len(recus)
        await dire("Mon levain est encore tout plat ce matin, ça me décourage pour de bon.")
        await pg.wait_for_timeout(1500)
        await dire("Qu'est-ce que le passé en dit ?")
        await pg.wait_for_function("[...document.querySelectorAll('.flora-bulle-fil > li')].some(l => /Rien d'assez solide|Une visite du/.test(l.innerText.split('Gardé').pop()) && /Rien d'assez/.test(l.innerText))", timeout=20000)
        demandes = [q for q in recus[n:] if "anciennes conversations" in q]
        assert demandes and all("il a faim" not in q for q in demandes), demandes
        await pg.screenshot(path=str(SORTIE / "6-rien-de-solide.png"))
        assert not erreurs, erreurs
        await nav.close()
    print("la visiteuse dans la page : tout passe")


def main():
    global CHROME
    if len(sys.argv) > 1:
        CHROME = sys.argv[1]
    s = servir()
    try:
        asyncio.run(essai(s.server_address[1]))
    finally:
        s.shutdown()


if __name__ == "__main__":
    main()
