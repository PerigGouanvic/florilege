#!/usr/bin/env python3
"""Essai des conversations importées dans la page (docs/app/conversations.js).

Un fichier léger inventé (quelques conversations) est choisi dans la page
d'import (export.html?quoi=conversations), comme sur le téléphone ; la carte
s'ouvre. On vérifie : les conversations sont posées à leur heure, dans leur
propre couloir ; la recherche les trouve par le titre, la question et la
réponse ; réimporter le même fichier ne crée pas de doublon ; elles restent
d'une ouverture à l'autre. Des captures d'écran (de face, de près, de dos)
sont rangées dans /tmp pour être regardées.

Usage : python3 outils/tests/test_conversations_navigateur.py [chemin de Chrome]
"""

import asyncio
import json
import sys
import tempfile
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

JOUR = 86400000
T0 = 1764000000000   # fin nov. 2025

FICHIER = {
    "format": "florilege-conversations-1", "n": 4, "source": "sourcefictive",
    "adresse": "https://exemple.org/c/{uuid}",
    "conversations": [
        {"uuid": "c1", "t": T0 - 40 * JOUR, "titre": "Quand planter les tomates sous un climat froid ?",
         "verso": "Après les dernières gelées, souvent fin mai ; on peut commencer les semis à l'intérieur six semaines avant.", "n": 2, "modele": "essai"},
        {"uuid": "c2", "t": T0 - 12 * JOUR, "maj": T0 - 11 * JOUR, "titre": "Pourquoi les chats ronronnent-ils…",
         "question": "Pourquoi les chats ronronnent-ils quand on les caresse, et aussi quand ils ont mal ?",
         "verso": "Le ronronnement accompagne le bien-être, mais aussi la douleur : il aiderait à guérir.", "n": 6, "modele": "essai"},
        {"uuid": "c3", "t": T0 - 3 * JOUR, "titre": "Une recette de pain au levain sans pétrissage",
         "verso": "Mélanger farine, eau, sel et levain ; laisser reposer douze heures ; plier deux fois ; cuire en cocotte.", "n": 4},
        {"uuid": "c4", "t": T0 - 3 * JOUR + 600000, "titre": "Le levain : combien de temps le garder au frigo ?",
         "verso": "Une à deux semaines sans nourrir.", "n": 2},
    ],
}


async def choisir(pg, port, chemin):
    await pg.goto(f"http://127.0.0.1:{port}/app/export.html?quoi=conversations")
    async with pg.expect_navigation(url="**/index.html?conversations=1", timeout=15000):
        await pg.set_input_files("#f", chemin)
    await pg.wait_for_timeout(3000)


async def essai(port):
    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f:
        json.dump(FICHIER, f)
        chemin = f.name
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=2, has_touch=True)
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))

        await choisir(pg, port, chemin)
        convs = await pg.evaluate("__essai.conversations()")
        assert len(convs) == 4, convs
        assert sorted(c["t"] for c in convs) == sorted(c["t"] for c in FICHIER["conversations"]), convs
        # plus de couloir à part (Perig, 9 déc. : « une absurdité ») : sans ordre de groupes, au milieu du reste
        xs_autres = await pg.evaluate("(() => { const ids = new Set(__essai.conversations().map(c => c.i)); const r = []; for (let i = 0; i < __essai.n(); i++) if (!ids.has(i)) r.push(__essai.spica(i).x); return r; })()")
        assert min(xs_autres) < min(c["x"] for c in convs) and max(c["x"] for c in convs) < max(xs_autres), ([c["x"] for c in convs], min(xs_autres), max(xs_autres))

        # la recherche : par le titre, la question, la réponse
        for q, uuid in (("tomates", "c1"), ("caresse", "c2"), ("cocotte", "c3")):
            trouves = await pg.evaluate(f"__essai.chercher({q!r})")
            ids = await pg.evaluate(f"__essai.conversations().filter(c => {trouves!r}.includes(c.i)).map(c => c.uuid)")
            assert ids == [uuid], (q, ids)
        assert len(await pg.evaluate("__essai.chercher('levain')")) == 2

        # de près : la carte, puis la page vivante
        i = next(c["i"] for c in convs if c["uuid"] == "c2")
        await pg.evaluate(f"__essai.allerA({i})")
        await pg.wait_for_timeout(2500)
        await pg.screenshot(path="/tmp/florilege-conv-pres.png")
        # de près, une conversation est une fenêtre à roulette (test_fenetres_navigateur.py) :
        # titre en tête, le signe de l'IA ouvre l'original, le coin plié fait passer au verso
        f = await pg.evaluate("i => __essai.fenetres().find(f => f.i === i)", i)
        assert f, await pg.evaluate("__essai.fenetres()")
        assert "ronronnent" in (await pg.text_content(".fenetre .tete .titre") or "")
        assert await pg.locator('.fenetre [data-b="ouvrir"]').count() == 1
        bt = await pg.locator('.fenetre .coin').bounding_box()   # le coin plié : toucher dans le triangle
        await pg.touchscreen.tap(bt["x"] + bt["width"] * 0.8, bt["y"] + bt["height"] * 0.2)
        await pg.wait_for_timeout(2500)
        assert abs(abs((await pg.evaluate("__essai.vue()"))["tour"]) - 3.14159) < 0.01, "de dos"
        assert await pg.evaluate("__essai.fenetres().length") == 0, "de dos, plus de fenêtre"
        await pg.evaluate(f"__essai.allerA({i})")   # de près, de dos : la page vivante et son verso
        await pg.wait_for_timeout(2500)
        assert "douleur" in (await pg.text_content("#page .verso") or "")
        await pg.screenshot(path="/tmp/florilege-conv-dos.png")
        # de loin : tout voir
        await pg.evaluate("document.querySelector('#page .retourner').click()")
        await pg.wait_for_timeout(1800)
        await pg.click("#flora")
        await pg.evaluate("document.getElementById('tout').click()")
        await pg.wait_for_timeout(2500)
        await pg.screenshot(path="/tmp/florilege-conv-loin.png")

        # réimporter le même fichier : pas de doublon ; gardées d'une ouverture à l'autre
        await choisir(pg, port, chemin)
        assert len(await pg.evaluate("__essai.conversations()")) == 4
        await pg.goto(f"http://127.0.0.1:{port}/app/")
        await pg.wait_for_timeout(3000)
        assert len(await pg.evaluate("__essai.conversations()")) == 4

        assert not erreurs, erreurs
        await b.close()
        print("conversations dans la page : import, couloir, recherche, page, verso, sans doublon, gardées : bon")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
