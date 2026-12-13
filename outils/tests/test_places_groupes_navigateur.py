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
        assert not erreurs, erreurs
        await b.close()


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
    print("places des groupes (navigateur) : ok")
