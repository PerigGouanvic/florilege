#!/usr/bin/env python3
"""Essai : la ligne du maintenant suit l'horloge (16 déc. ; Perig : « elle est toujours en retard »).

Ouvre Florilège avec le petit jeu, l'horloge du navigateur sous contrôle, puis :
- au départ, le présent est l'heure du chargement, à y = 0 ;
- la vue regardant le passé, trois heures plus tard (au retour dans l'appli) : le présent a
  avancé, l'heure qu'il est se trouve à y = 0, et la vue regarde toujours le même moment ;
- la vue regardant le présent, une heure plus tard (la minute qui passe) : elle reste au présent.
Puis « descends dans le présent », dit à Flora (22 déc.), sans clé : de loin dans le passé, à
plat puis inclinée, la vue va à la ligne du maintenant, qu'on voit, à la même hauteur, au même X ;
redemandé, elle y est déjà ; dit autrement, une fausse IA le propose, accepté, la vue y va ; dans la bulle seule, Flora dit que la carte n'est pas ouverte.
Vérifie l'absence d'erreur.

Usage : python3 outils/tests/test_present_navigateur.py [chemin de Chrome]
"""

import asyncio
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

HEURE = 3600_000
SORTIE = Path("/tmp/present")


async def essai(port):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width": 412, "height": 860}, has_touch=True)
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.clock.install()
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_function("window.__essai && __essai.n() > 0", timeout=60000)
        await pg.clock.run_for(3000)
        d = await pg.evaluate("__essai.present()")
        assert abs(d["yHorloge"]) < 0.5, d

        # la vue sur le passé, puis trois heures sans l'appli
        d = await pg.evaluate("__essai.present()")
        await pg.evaluate(f"__essai.voirY({3 * d['demiHauteur'] + 5})")
        avant = await pg.evaluate("__essai.present()")
        assert avant["vueY"] > avant["demiHauteur"], avant
        await pg.clock.fast_forward(3 * HEURE)
        await pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
        apres = await pg.evaluate("__essai.present()")
        assert apres["t"] - avant["t"] > 2.9 * HEURE, (avant, apres)
        assert abs(apres["yHorloge"]) < 0.5, apres
        assert abs(apres["tVue"] - avant["tVue"]) < 60_000, (avant, apres)
        print("trois heures plus tard : le présent a suivi, la vue garde son moment")

        # la vue au présent, puis une heure : elle le suit
        await pg.evaluate("__essai.voirY(0.5)")
        await pg.clock.fast_forward(HEURE)
        await pg.clock.run_for(61_000)
        d = await pg.evaluate("__essai.present()")
        assert abs(d["yHorloge"]) < 0.5 and abs(d["vueY"] - 0.5) < 1e-6, d
        print("au présent, une heure plus tard : y =", round(d["vueY"], 2), "t =", d["t"])

        assert not erreurs, erreurs
        await pg.close()
        await descendre(b, port)
        await b.close()


async def dire(pg, texte):
    if not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"):
        await pg.click("#flora")
        await pg.wait_for_timeout(300)
    await pg.fill("#texte", texte)
    await pg.click("#poser")


async def descendre(b, port):
    SORTIE.mkdir(exist_ok=True)
    pg = await b.new_page(viewport={"width": 412, "height": 860}, has_touch=True)
    erreurs, appels = [], []
    pg.on("pageerror", lambda e: erreurs.append(str(e)))
    pg.on("request", lambda r: appels.append(r.url) if "openrouter" in r.url else None)
    await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
    await pg.wait_for_function("window.__essai && __essai.n() > 0", timeout=60000)
    await pg.wait_for_timeout(1500)
    for nom, incline in (("a-plat", 0), ("inclinee", 2)):
        for _ in range(incline):
            await pg.evaluate("document.getElementById('incliner').click()")
            await pg.wait_for_timeout(1200)
        d = await pg.evaluate("__essai.present()")
        await pg.evaluate(f"__essai.voirY({12 * d['demiHauteur']})")
        await pg.wait_for_timeout(300)
        avant = await pg.evaluate("__essai.vue()")
        await dire(pg, "Descends dans le présent")
        await pg.wait_for_function("y => { const p = __essai.present(); return Math.abs(p.vueY - 0.4 * p.demiHauteur) < 1e-3; }", arg=0, timeout=15000)
        await pg.wait_for_timeout(400)
        apres = await pg.evaluate("__essai.vue()")
        for k in ("x", "z", "dist", "incl", "tour"):
            assert abs(apres[k] - avant[k]) < 1e-6, (nom, k, avant, apres)
        assert not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"), "la bulle se referme"
        await pg.screenshot(path=str(SORTIE / f"{nom}.png"))
        print(nom, ": au présent, même hauteur", round(apres["dist"], 1))
    await dire(pg, "va au présent")
    await pg.wait_for_function("[...document.querySelectorAll('body *')].some(e => !e.children.length && e.textContent === 'Tu es déjà au présent.')", timeout=3000)
    assert not appels, appels
    # dit autrement : l'IA (une fausse) annonce sans rien lancer, est reprise, propose ; Oui, la vue y va
    rendus = ["Je descends.", "Je t'emmène au présent ?\nACTION allerAuPresent {}"]
    async def chat(route):
        await route.fulfill(json={"choices": [{"message": {"content": rendus.pop(0)}}]})
    await pg.route("https://openrouter.ai/api/v1/chat/completions", chat)
    await pg.evaluate("localStorage.setItem('florilege-flora-cle-openrouter', 'sk-or-v1-essai')")
    d = await pg.evaluate("__essai.present()")
    await pg.evaluate(f"__essai.voirY({12 * d['demiHauteur']})")
    await dire(pg, "Le plus récent, amène-nous-y")
    await pg.click("li.proposition button[data-choix=accepte]", timeout=8000)
    await pg.wait_for_function("() => { const p = __essai.present(); return Math.abs(p.vueY - 0.4 * p.demiHauteur) < 1e-3; }", timeout=15000)
    assert not rendus and not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')")
    print("par l'IA : reprise, proposée, acceptée, au présent")
    # la bulle seule : pas de carte, Flora le dit
    await pg.goto(f"http://127.0.0.1:{port}/app/bulle.html")
    await pg.wait_for_timeout(800)
    await pg.fill("#texte", "Descends dans le présent")
    await pg.click("#poser")
    await pg.wait_for_function("[...document.querySelectorAll('.flora-bulle-fil > li')].some(l => /pas ouverte ici/.test(l.textContent))", timeout=3000)
    assert not erreurs, erreurs


if __name__ == "__main__":
    s = servir()
    asyncio.run(essai(s.server_address[1]))
    print("ok")
