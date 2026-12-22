#!/usr/bin/env python3
"""« Approche-moi toutes les cartes qui parlent de X » (22 déc.), dans la page, sans réseau.

Trente conversations inventées et quatre notes, étalées sur des mois. Sans carte regardée : elles
viennent autour de la plus proche du sujet ; assez grandes, sans se recouvrir au point de ne plus
pouvoir les toucher ; deux doigts sur deux d'entre elles les lient (une note de juillet, une
conversation de novembre) ; Les suivantes ; Renvoyer, et tout est rentré. Devant une carte : elles
viennent autour d'elle. Un sujet absent : Flora le dit. L'IA qui converse n'est jamais appelée.
Par le sens : une note sans aucun mot commun vient aussi. Captures dans /tmp/approcher/.

Usage : python3 outils/tests/test_approcher_navigateur.py [chemin de Chrome]
"""

import asyncio
import json
import re
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402
from test_flora_scene_navigateur import FICHIER, CORPS, NOTES  # noqa: E402

SORTIE = Path("/tmp/approcher")


async def vectoriser(pg):
    """de faux vecteurs : trois conversations et deux notes parlent du potager"""
    await pg.evaluate("""async notes => {
      const v = await import('./vecteurs.js?v=20261205-2000'), e = await import('./vecteurs-elements.js?v=20261209-7');
      await v.magasinTelephone().ecrireMeta({ modele: 'qwen/qwen3-embedding-8b', n: 30 });
      const vec = k => { const a = new Float32Array(256); a[k] = 1; return a; };
      await e.magasinElements('ecrit').ecrire(notes.map(n => [e.cleEcrit(e.texteEcrit(n.texte, '')), vec(/potirons|potager/.test(n.texte) ? 0 : 1), e.empreinte(n.texte)]));
      await v.magasinTelephone().ecrire(Array.from({ length: 30 }, (_, k) => {
        const u = 'u' + String(k).padStart(3, '0'), x = vec(['u003', 'u009', 'u021'].includes(u) ? 0 : 1);
        return [u, x, v.serrer([x], [{ tour: 1, part: 0 }])];
      }));
    }""", NOTES)


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        causeries = []

        async def chat(route):
            causeries.append(route.request.post_data)
            await route.fulfill(json={"choices": [{"message": {"content": "Bien."}}]})
        await ctx.route("https://openrouter.ai/api/v1/chat/completions", chat)

        def axe(t):
            v = [0.0] * 256
            v[0 if re.search(r"courges|potirons|potager", t) else 1] = 1.0
            return v

        async def emb(route):
            d = json.loads(route.request.post_data)
            await route.fulfill(json={"model": d["model"], "usage": {"prompt_tokens": 10},
                                      "data": [{"index": i, "embedding": axe(t)} for i, t in enumerate(d["input"])]})
        await ctx.route("https://openrouter.ai/api/v1/embeddings", emb)
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        cdp = await ctx.new_cdp_session(pg)
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_timeout(1500)
        await pg.evaluate("""async f => { const c = await import('./conversations.js?v=20261203-0500'); return c.ranger(f, 'essai.json'); }""", FICHIER)
        await pg.evaluate("""async t => { const c = await import('./corps.js?v=20261205-2000'); return c.ranger(new Blob([t])); }""", CORPS)
        await pg.evaluate("n => localStorage.setItem('florilege-ecrits-v1', JSON.stringify(n))", NOTES)
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit&conversations=1")
        await pg.wait_for_function("window.__essai && __essai.notes().length >= 4", timeout=20000)
        await pg.wait_for_timeout(2500)
        await pg.evaluate("[...document.querySelectorAll('#proposition button')].at(-1)?.click()")

        async def dire(texte):
            await pg.evaluate("[...document.querySelectorAll('#proposition button')].at(-1)?.click()")   # (l'encart des couloirs)
            if not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"):
                await pg.click("#flora")
                await pg.wait_for_timeout(250)
            await pg.fill("#texte", texte)
            await pg.click("#poser")

        async def venues():
            await pg.wait_for_function("__essai.approche()", timeout=8000)
            await pg.wait_for_timeout(4500)
            a = await pg.evaluate("__essai.approche()")
            r = {i: await pg.evaluate("i => __essai.rect(i)", i) for i in [a["i0"], *a["ici"]]}
            return a, r

        async def degagee(r):
            """chacune entière à l'écran, sans recouvrir une autre, ni la barre ni Flora par-dessus"""
            l = list(r.items())
            for k, (i, q) in enumerate(l):
                assert q and q["w"] >= 80 and q["x"] >= -2 and q["x"] + q["w"] <= 414 and q["y"] >= -2, (i, q)
                for j, o in l[k + 1:]:
                    assert q["x"] + q["w"] <= o["x"] + 2 or o["x"] + o["w"] <= q["x"] + 2 or q["y"] + q["h"] <= o["y"] + 2 or o["y"] + o["h"] <= q["y"] + 2, (i, q, j, o)
                haut = await pg.evaluate("document.getElementById('approche').getBoundingClientRect().top")
                assert q["y"] + q["h"] <= haut, (q, haut)

        def libres(r, i):
            """des points de la carte i que nulle autre ne recouvre, à l'écran"""
            q = r[i]
            l = []
            for v in (0.5, 0.25, 0.75, 0.1, 0.9):
                for u in (0.5, 0.2, 0.8):
                    x, y = q["x"] + q["w"] * u, q["y"] + q["h"] * v
                    if 6 < x < 406 and 6 < y < 760 and not any(k != i and o["x"] - 10 <= x <= o["x"] + o["w"] + 10 and o["y"] - 10 <= y <= o["y"] + o["h"] + 10 for k, o in r.items()):
                        l.append((x, y))
            return l

        # ── de loin, sans carte devant soi : les notes et les conversations de jardin accourent ──
        await dire("approche moi à toutes les cartes qui parlent de jardin")
        a, r = await venues()
        await pg.screenshot(path=str(SORTIE / "1-venues.png"))
        assert not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"), "la bulle laisse voir"
        assert a["total"] == 10 and len(a["ici"]) == 6 and not a["parLeSens"], a   # dix conversations, une note, dont une au milieu
        await degagee(r)
        prises = {i: libres(r, i) for i in r}
        assert all(prises.values()), ("chacune se touche", {i: len(v) for i, v in prises.items()})
        mot = await pg.text_content("#approche .mot")
        assert "« jardin » : 1 à 6 sur 10 autour (par les mots)" in mot, mot
        # deux doigts : une note et une conversation, à des mois l'une de l'autre
        lien = {i: await pg.evaluate("async i => (await import('./flora-contrat.js')).laScene().idDe(i)", i) for i in r}
        deux = list(r)[:2]
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": prises[i][0][0], "y": prises[i][0][1], "id": 40 + k} for k, i in enumerate(deux)]})
        await pg.wait_for_timeout(100)
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        await pg.wait_for_timeout(400)
        assert len(await pg.evaluate("__essai.liens()")) == 1, lien
        assert await pg.evaluate("__essai.approche()"), "elles restent là : on peut continuer"
        await pg.screenshot(path=str(SORTIE / "2-liees.png"))
        # les suivantes, puis renvoyer
        await pg.click("#approche button[data-quoi=suite]")
        a2, r2 = await venues()
        assert a2["page"] == 1 and len(a2["ici"]) == 4 and not set(a2["ici"]) & set(a["ici"]) and a2["i0"] == a["i0"], a2
        await pg.screenshot(path=str(SORTIE / "3-suivantes.png"))
        await degagee(r2)
        await pg.click("#approche button[data-quoi=fin]")
        await pg.wait_for_function("__essai.ballet().mobiles.length === 0", timeout=15000)
        assert await pg.evaluate("__essai.approche()") is None and not await pg.is_visible("#approche")
        for i in r:
            s = await pg.evaluate("i => __essai.spica(i)", i)
            assert abs(s["y"] - s["yDroit"]) < 1e-6, "rentrée chez elle"

        # ── devant une carte : elles viennent autour d'elle ; mes notes seulement ──
        pain = await pg.evaluate("__essai.notes().find(n => n.texte.startsWith('Acheter du pain')).i")
        await pg.evaluate("i => __essai.cadrer(i, 0.5)", pain)
        await pg.wait_for_timeout(1500)
        await dire("Peux-tu m'amener mes notes qui parlent des courges ?")
        a3, r3 = await venues()
        assert a3["i0"] == pain and len(a3["ici"]) == 1, a3
        assert "courges du voisin" in await pg.evaluate("i => __essai.notes().find(n => n.i === i).texte", a3["ici"][0])
        await pg.screenshot(path=str(SORTIE / "4-devant-une-carte.png"))
        await pg.click("#approche button[data-quoi=fin]")
        await pg.wait_for_function("__essai.ballet().mobiles.length === 0", timeout=15000)

        # ── « X, Y et Z » : chacun cherché ──
        await dire("Approche-moi mes notes qui parlent de potager, de courges et de potirons")
        a5, r5 = await venues()
        assert sorted(await pg.evaluate("is => __essai.notes().filter(n => is.includes(n.i)).map(n => n.texte.split(' ')[0])", a5["ici"])) == ["Arrosé", "Les", "Semer"], a5
        await degagee(r5)
        await pg.click("#approche button[data-quoi=fin]")
        await pg.wait_for_function("__essai.ballet().mobiles.length === 0", timeout=15000)

        # ── rien ──
        await dire("Approche-moi les cartes qui parlent de zeppelins")
        await pg.wait_for_function("[...document.querySelectorAll('.flora-bulle-fil > li')].at(-1).textContent.includes('Je ne trouve aucune carte qui parle de « zeppelins »')", timeout=8000)

        # ── par le sens : « Semer les potirons » n'a aucun mot commun avec « courges » ──
        await pg.evaluate("localStorage.setItem('florilege-flora-cle-openrouter', 'sk-or-v1-essai')")
        await vectoriser(pg)
        await dire("Approche-moi toutes les cartes qui parlent de courges")
        a4, r4 = await venues()
        assert a4["parLeSens"], a4
        await degagee(r4)
        textes = await pg.evaluate("is => __essai.notes().filter(n => is.includes(n.i)).map(n => n.texte)", a4["ici"])   # (au milieu : celle qu'on regardait encore, le pain)
        assert any("potirons" in t for t in textes) and not any("pain" in t for t in textes), textes
        await pg.screenshot(path=str(SORTIE / "5-par-le-sens.png"))

        assert not causeries, "l'IA qui converse n'a pas été appelée"
        assert not erreurs, erreurs
        await b.close()
    print("approcher les cartes d'un sujet : autour de la plus proche ou de celle qu'on regarde, touchables, liées de deux doigts, les suivantes, renvoyées ; par les mots, par le sens ; sans l'IA qui converse : bon")


def main():
    s = servir()
    try:
        asyncio.run(essai(s.server_address[1]))
    finally:
        s.shutdown()


if __name__ == "__main__":
    main()
