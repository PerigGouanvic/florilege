#!/usr/bin/env python3
"""La place des groupes en X (13 déc.), dans la page, sans réseau.

Les notes inventées de test_revue_navigateur (le potager, la physique, le soccer, des
égarées), plus quatre notes du potager à une minute d'écart. Deux groupes gardés dans le
téléphone (« le jardin », « la physique ») : au rechargement, les cartes de chacun se serrent
sur trois couloirs ; celles du potager qui ne tiennent pas côte à côte reculent en Z ; un
vide sépare les deux groupes, et les autres notes n'y viennent pas. Puis « mets le jardin à
droite de la physique » à Flora : l'ordre est gardé, et les cartes y glissent.

Usage : python3 outils/tests/test_places_groupes_navigateur.py [chemin de Chrome]
"""

import asyncio
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402
from test_revue_navigateur import NOTES, POSER, MAINTENANT  # noqa: E402

PAS = 0.45 * 1.12   # un couloir
SERREES = [{"t": MAINTENANT - 1800000 + k * 60000, "recu": MAINTENANT, "texte": f"Le potager, rang {k}", "sujet": "potager"} for k in range(4)]
TOUTES = NOTES + SERREES

GROUPES = """async () => {
  const e = await import('./vecteurs-elements.js?v=20261209-7');
  const notes = JSON.parse(localStorage.getItem('florilege-ecrits-v1'));
  const cles = re => notes.filter(n => re.test(n.texte)).map(n => e.cleEcrit(e.texteEcrit(n.texte, '')));
  localStorage.setItem('florilege-groupes-amas-v1', JSON.stringify({ groupes: [
    { id: 1, nom: 'le jardin', cles: cles(/potager/), liens: [], exclues: [], centre: [], seuil: 1, quand: 1 },
    { id: 2, nom: 'la physique', cles: cles(/^(Physique|Relire)/), liens: [], exclues: [], centre: [], seuil: 1, quand: 2 } ] }));
}"""


def couloir(x):
    return round(x / PAS)


async def positions(pg):
    notes = await pg.evaluate("__essai.notes()")
    jardin = [n for n in notes if "otager" in n["texte"]]
    physique = [n for n in notes if n["texte"].startswith(("Physique", "Relire"))]
    autres = [n for n in notes if n not in jardin and n not in physique]
    return jardin, physique, autres


async def essai(port):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_timeout(2000)
        await pg.evaluate("localStorage.removeItem('florilege-flora-bulle-fil'); localStorage.removeItem('florilege-flora-conversation')")
        await pg.evaluate("n => localStorage.setItem('florilege-ecrits-v1', JSON.stringify(n.map(({ sujet, ...x }) => x)))", TOUTES)
        await pg.evaluate(POSER, TOUTES)
        await pg.evaluate(GROUPES)
        await pg.reload()
        await pg.wait_for_timeout(3000)

        jardin, physique, autres = await positions(pg)
        assert len(jardin) == 10 and len(physique) == 5, (len(jardin), len(physique))
        cj, cp = [sorted(couloir(n["x"]) for n in l) for l in (jardin, physique)]
        assert cj[-1] - cj[0] <= 2, ("le jardin sur trois couloirs", cj)
        assert cp[-1] - cp[0] <= 2, ("la physique sur trois couloirs", cp)
        mj, mp = cj[len(cj) // 2], cp[len(cp) // 2]
        assert abs(mj - mp) >= 9 - 2, ("un vide entre les deux groupes", mj, mp)
        for n in autres:
            c = couloir(n["x"])
            assert abs(c - mj) > 3 and abs(c - mp) > 3, ("une note d'aucun groupe dans le vide", n["texte"], c, mj, mp)
        reculees = [n for n in jardin if n["z"] < -0.5]
        assert reculees, ("les notes serrées du potager reculent en Z", [(n["texte"], n["z"]) for n in jardin])
        ordre = "gauche" if mj < mp else "droite"
        print(f"  jardin {cj}, physique {cp}, {len(reculees)} reculées ; le jardin est à {ordre}")

        # en mots : le jardin de l'autre côté de la physique
        cote = "droite" if mj < mp else "gauche"
        await pg.click("#flora")
        await pg.wait_for_timeout(250)
        await pg.fill("#texte", f"mets le jardin à {cote} de la physique")
        await pg.click("#poser")
        await pg.wait_for_timeout(300)
        mi = await pg.evaluate(f"__essai.notes().find(n => n.texte === {SERREES[0]['texte']!r}).x")
        await pg.wait_for_timeout(1800)   # le glissement
        jardin, physique, autres = await positions(pg)
        cj, cp = [sorted(couloir(n["x"]) for n in l) for l in (jardin, physique)]
        mj2, mp2 = cj[len(cj) // 2], cp[len(cp) // 2]
        assert (mj2 > mp2) == (cote == "droite"), ("l'ordre changé", cote, mj2, mp2)
        assert abs(mj2 - mp2) >= 7 and cj[-1] - cj[0] <= 2, (cj, cp)
        fin = next(n["x"] for n in jardin if n["texte"] == SERREES[0]["texte"])
        assert min(mj, mj2) * PAS - 1 <= mi <= max(mj, mj2) * PAS + 1, ("à mi-chemin pendant le glissement", mi, fin)
        ordreX = await pg.evaluate("JSON.parse(localStorage.getItem('florilege-groupes-amas-v1')).ordreX")
        assert ordreX == ([2, 1] if cote == "droite" else [1, 2]), ordreX
        fil = await pg.evaluate("document.querySelector('.flora-bulle-fil').textContent")
        assert "De gauche à droite" in fil, fil[-300:]
        print(f"  après « à {cote} » : jardin {cj}, physique {cp}, ordre gardé {ordreX}")

        # à la main : une carte du jardin saisie ; au départ, elle glisse seule
        cdp = await ctx.new_cdp_session(pg)
        await pg.evaluate("localStorage.removeItem('florilege-x-main-v1')")
        i = next(n["i"] for n in jardin if n["texte"] == NOTES[0]["texte"])

        async def cadrer():
            await pg.evaluate("i => __essai.cadrer(i, 0.05)", i)
            await pg.wait_for_timeout(900)
            r = await pg.evaluate("i => __essai.rect(i)", i)
            return r["x"] + r["w"] / 2, r["y"] + r["h"] / 2, r["w"] * 1.12

        async def glisser(x0, y0, dx, appui=0, pendant=None):
            await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x0, "y": y0, "id": 7}]})
            await pg.wait_for_timeout(appui or 30)
            for k in range(1, 13):
                await cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x0 + dx * k / 12, "y": y0, "id": 7}]})
                await pg.wait_for_timeout(30)
            if pendant:
                await pendant()
            await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
            await pg.wait_for_timeout(1800)

        await pg.keyboard.press("Escape")
        await pg.evaluate("document.querySelector('.flora-bulle')?.classList.remove('ouverte')")
        cx, cy, pc = await cadrer()
        avant = {n["i"]: n["x"] for n in (await positions(pg))[0] if n["i"] != i}
        avant_i = next(n["x"] for n in (await positions(pg))[0] if n["i"] == i)
        vu = {}

        async def voir():
            vu["saisie"] = await pg.evaluate("__essai.saisie()")
            vu["bouton"] = await pg.evaluate("document.getElementById('mode-groupe').textContent")
        await glisser(cx, cy, 6 * pc, appui=650, pendant=voir)
        assert vu["saisie"] == i and await pg.evaluate("__essai.saisie()") == -1, vu
        bouton = vu["bouton"]
        assert "Cette carte" in bouton and "le jardin" in bouton, bouton
        assert (await pg.evaluate("__essai.glisseX()")).get("groupe") is None
        j2, _, _ = await positions(pg)
        bouges = [n for n in j2 if n["i"] != i and abs(n["x"] - avant[n["i"]]) > PAS * 1.5]
        assert not bouges, ("les autres ne bougent pas", bouges)
        assert abs(next(n["x"] for n in j2 if n["i"] == i) - avant_i) > PAS * 3, "elle a bougé"
        assert await pg.evaluate("Object.keys(__essai.mainsX()).length") == 1, "la carte seule est déplacée à la main"

        # Tout le groupe : on touche le bouton, puis la carte glisse de nouveau, et le groupe suit
        await pg.evaluate("localStorage.removeItem('florilege-x-main-v1')")
        await pg.reload()
        await pg.wait_for_timeout(3000)
        j0, p0, _ = await positions(pg)
        mj0 = sorted(couloir(n["x"]) for n in j0)[5]
        mp0 = sorted(couloir(n["x"]) for n in p0)[2]
        cx, cy, pc = await cadrer()
        sens = -1 if mj0 > mp0 else 1   # vers la physique, et au-delà (le bord de l'écran fait défiler)
        dl = (abs(mj0 - mp0) + 12) * sens

        # le bouton touché d'un autre doigt, pendant qu'on tient la carte
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": cx, "y": cy, "id": 7}]})
        await pg.wait_for_timeout(650)
        r = await pg.evaluate("document.getElementById('mode-groupe').getBoundingClientRect().toJSON()")
        await pg.mouse.click(r["x"] + r["width"] * 0.8, r["y"] + r["height"] / 2)   # (un autre pointeur : le bouton seul le reçoit)
        assert "Tout" in await pg.evaluate("document.querySelector('#mode-groupe b').textContent")
        for k in range(1, 25):
            await cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": cx + dl * pc * k / 24, "y": cy, "id": 7}]})
            await pg.wait_for_timeout(30)
        pend, _, _ = await positions(pg)
        cpend = sorted(couloir(n["x"]) for n in pend)
        assert cpend[-1] - cpend[0] <= 3, ("tout le groupe suit le doigt", cpend)
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        await pg.wait_for_timeout(1800)
        g = await pg.evaluate("__essai.glisseX()")
        assert g.get("groupe") == 1, g
        G = await pg.evaluate("JSON.parse(localStorage.getItem('florilege-groupes-amas-v1'))")
        jard = next(x for x in G["groupes"] if x["id"] == 1)
        assert "placeX" in jard and G["ordreX"] == ([1, 2] if sens < 0 else [2, 1]), G["ordreX"]
        j3, p3, _ = await positions(pg)
        mj3 = sorted(couloir(n["x"]) for n in j3)[5]
        mp3 = sorted(couloir(n["x"]) for n in p3)[2]
        assert (mj3 - mp3) * sens >= 7, ("passé de l'autre côté, avec le vide", mj0, mp0, mj3, mp3)
        await pg.reload()
        await pg.wait_for_timeout(3000)
        j4, _, _ = await positions(pg)
        assert sorted(couloir(n["x"]) for n in j4)[5] == mj3, "gardé au rechargement"
        print(f"  à la main : la carte seule d'abord ; puis tout le jardin, de {mj0} à {mj3} (la physique {mp0} → {mp3})")
        assert not erreurs, erreurs
        await b.close()


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
    print("places des groupes (navigateur) : ok")
