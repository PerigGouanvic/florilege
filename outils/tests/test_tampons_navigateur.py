#!/usr/bin/env python3
"""Ce que la carte graphique a vraiment reçu (22 déc.), dans la page, sans réseau.

Perig : « presque toutes les images étaient dupliquées », « certaines cartes disparaissent selon
le niveau de zoom ». La copie dessinée par la carte graphique restait à une ancienne place, tandis
que l'image nette, la ligne et le doigt étaient à la bonne. On garde ici une ombre de chaque tampon,
remplie seulement par ce qui est envoyé (tout, ou des tranches) : après chaque geste, elle doit être
pareille à ce que la page voulait envoyer, et la place de chaque carte pareille à celle de S.
Gestes : une carte reliée tirée avec ses liens, « approcher », tout reposer pendant ce temps,
une profondeur réglée en même temps, renvoyer, passer de dos puis de face.
Captures dans /tmp/tampons/.

Usage : python3 outils/tests/test_tampons_navigateur.py [chemin de Chrome]
"""

import asyncio
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402
from test_flora_scene_navigateur import FICHIER, CORPS, NOTES  # noqa: E402

SORTIE = Path("/tmp/tampons")

OMBRE = """(() => {
  const P = WebGL2RenderingContext.prototype, ombres = new Map();
  const data = P.bufferData, sub = P.bufferSubData;
  P.bufferData = function (cible, a, ...r) {
    if (cible === this.ARRAY_BUFFER && a && a.length) ombres.set(a, a.slice());
    return data.call(this, cible, a, ...r);
  };
  P.bufferSubData = function (cible, ou, a, de, n) {
    const o = cible === this.ARRAY_BUFFER && ombres.get(a);
    if (o) { if (n === undefined) o.set(a); else o.set(a.subarray(de, de + n), de); }
    return sub.apply(this, arguments);
  };
  // les tampons en retard : { long, retard (nombre de valeurs), pire }
  window.__retards = () => [...ombres].map(([a, o]) => {
    let retard = 0, pire = 0;
    for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - o[i]); if (d > 1e-5) { retard++; pire = Math.max(pire, d); } }
    return { long: a.length, retard, pire };
  }).filter(x => x.retard);
})()"""


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    fautes = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        await ctx.add_init_script(OMBRE)
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        cdp = await ctx.new_cdp_session(pg)
        url = f"http://127.0.0.1:{port}/app/?jeu=petit"
        await pg.goto(url)
        await pg.wait_for_timeout(1500)
        await pg.evaluate("async f => (await import('./conversations.js?v=20261203-0500')).ranger(f, 'essai.json')", FICHIER)
        await pg.evaluate("async t => (await import('./corps.js?v=20261205-2000')).ranger(new Blob([t]))", CORPS)
        await pg.evaluate("n => localStorage.setItem('florilege-ecrits-v1', JSON.stringify(n))", NOTES)
        await pg.goto(url + "&conversations=1")
        await pg.wait_for_function("window.__essai && __essai.notes().length >= 4", timeout=20000)
        await pg.wait_for_timeout(2500)
        await pg.evaluate("[...document.querySelectorAll('#proposition button')].at(-1)?.click()")

        async def verifier(nom):
            # deux images de suite : ce qui était à envoyer l'est
            await pg.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")
            # mesuré à la fin d'une image, juste après le rendu
            r = await pg.evaluate("() => new Promise(r => requestAnimationFrame(() => r(__retards())))")
            print(f"  {nom} :", r or "à jour")
            if r:
                fautes.append((nom, r))

        await verifier("au départ")

        # ── une carte reliée, tirée de côté avec ses liens, la vue ayant bougé depuis ──
        n = await pg.evaluate("__essai.notes().sort((a, b) => b.t - a.t).map(n => [n.i, n.lien])")
        (i, a), (_, c) = n[0], n[1]
        await pg.evaluate("([a, b]) => localStorage.setItem('florilege-liens-v1', JSON.stringify([{ a, b, quand: 1, de: '', vers: '' }]))", [a, c])
        await pg.evaluate("i => __essai.cadrer(i, 0.2)", i)
        await pg.wait_for_timeout(1200)
        r = await pg.evaluate("i => __essai.rect(i)", i)
        x, y = r["x"] + r["w"] / 2, r["y"] + r["h"] / 2
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y, "id": 8}]})
        await pg.wait_for_timeout(700)
        assert (await pg.evaluate("__essai.modes()"))["mode"] == "liens"
        for k in range(1, 13):
            await cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x + 10 * k, "y": y, "id": 8}]})
            await pg.wait_for_timeout(16)
        await verifier("pendant qu'on tire")
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        await pg.wait_for_timeout(2500)
        assert (await pg.evaluate("__essai.glisseX()")).get("elastique", 0) >= 1
        await pg.screenshot(path=str(SORTIE / "1-tiree.png"))
        await verifier("tirée avec ses liens, puis lâchée")

        # ── approcher, et tout ce qui peut arriver pendant ce temps ──
        await pg.click("#flora")
        await pg.wait_for_timeout(250)
        await pg.fill("#texte", "approche moi à toutes les cartes qui parlent de jardin")
        await pg.click("#poser")
        await pg.wait_for_function("__essai.approche()", timeout=8000)
        await pg.wait_for_timeout(4500)
        await verifier("approchées")
        await pg.click("#approche button[data-quoi=suite]")
        await pg.wait_for_timeout(600)
        await pg.evaluate("""() => { __essai.voirY(__essai.vue().y + 3); document.getElementById('zDefaut').dispatchEvent(new Event('input')); }""")
        await verifier("tout reposé pendant qu'elles viennent")
        await pg.evaluate("i => __essai.reglerProfondeur(i, __essai.profondeur(i) + 0.5)", i)
        await verifier("une profondeur réglée en même temps")
        await pg.wait_for_timeout(3000)
        await pg.screenshot(path=str(SORTIE / "2-reposees.png"))
        await pg.click("#approche button[data-quoi=fin]")
        await pg.wait_for_function("__essai.ballet().mobiles.length === 0", timeout=15000)
        await verifier("renvoyées")

        # ── de dos, puis de face : les cases des petites images ──
        await pg.evaluate("i => __essai.cadrer(i, 0.1)", i)
        await pg.wait_for_timeout(2000)
        for tour in (3.14159, 0):
            await pg.evaluate("t => __essai.regarder(0, t)", tour)
            await verifier("de dos" if tour else "de face")

        assert not erreurs, erreurs
        await b.close()
    assert not fautes, ("la carte graphique n'a pas reçu", fautes)
    print("ce que la carte graphique a reçu est ce qu'on voulait lui envoyer, à chaque geste : bon")


def main():
    s = servir()
    try:
        asyncio.run(essai(s.server_address[1]))
    finally:
        s.shutdown()


if __name__ == "__main__":
    main()
