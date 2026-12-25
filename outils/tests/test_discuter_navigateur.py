#!/usr/bin/env python3
"""Discuter librement avec Flora de ce qu'elle sait faire (25 déc.), dans la page, comme on arrive.

L'IA du téléphone est fausse (window.Florilege.iaDemander) et compte les fois où on l'appelle.

- On ouvre la bulle et on parle : aucune règle à connaître, ni menu, ni bouton, ni mode ; la petite IA n'est pas appelée.
- « et quoi d'autre ? » apporte autre chose ; une vraie demande, au milieu, est traitée comme telle.
- Quand Flora hésite, elle demande « ceci, cela, ou… ? » ; la réponse se touche. Elle retient la phrase : redite, elle répond.
- Ce qu'elle a retenu se voit dans « qu'est-ce que tu as appris ? » et s'efface.
Captures dans /tmp/discuter/.

Usage : python3 outils/tests/test_discuter_navigateur.py
"""

import asyncio
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/discuter")
DERNIERE = ".flora-bulle-fil > li:last-child"
APPLI = """
window.__ia = 0;
window.Florilege = {
  iaEtat: () => JSON.stringify({ present: true }),
  iaDemander: id => { window.__ia++; setTimeout(() => { window.florilegeIa(id, 'morceau', 'Bien.'); window.florilegeIa(id, 'fin', '{}'); }, 20); },
  iaAnnuler: () => {},
};
"""
HESITE = "toi pis tes affaires de machine, ça se passe comment"


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=2, has_touch=True)
        await ctx.add_init_script(APPLI + "localStorage.setItem('florilege-flora-cerveau', 'local');")
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit&visite=non")
        await pg.click("#flora")
        await pg.wait_for_selector("#texte")

        # le fil finit par une réponse de Flora, autre que celle d'avant
        async def fini(avant, dit):
            await pg.wait_for_function("""([sel, avant, dit]) => { const t = document.querySelector(sel)?.textContent.trim(); return t && t !== avant && t !== dit; }""", arg=[DERNIERE, avant, dit], timeout=15000)
            await pg.wait_for_timeout(300)
            return (await pg.text_content(DERNIERE)).strip()

        async def dire(texte):
            avant = ((await pg.locator(DERNIERE).text_content()) if await pg.locator(DERNIERE).count() else "").strip()
            await pg.fill("#texte", texte)
            await pg.click("#poser")
            return await fini(avant, texte)

        boutons = lambda: pg.eval_on_selector_all(DERNIERE + " button", "l => l.map(b => b.textContent.trim())")  # noqa: E731

        # ── on arrive, et on parle ──
        dites = [await dire("Qu'est-ce que tu sais faire ?")]
        assert "ta carte" in dites[0] and await boutons() == [], dites[0]
        dites.append(await dire("et quoi d'autre ?"))
        dites.append(await dire("moé si mon cell tombe dans l'eau, tu perds-tu toute ma vie"))
        assert "Sauvegarde" in dites[2], dites[2]
        dites.append(await dire("pis la nuit quand j'dors, tu continues-tu à travailler"))
        assert len(set(dites)) == 4, "jamais deux fois la même chose"
        assert await pg.evaluate("window.__ia") == 0, "parler d'elle n'appelle pas la petite IA"
        await pg.screenshot(path=str(SORTIE / "1-jaser.png"))

        # ── elle hésite : elle demande, on touche ──
        dit = await dire(HESITE)
        choix = await boutons()
        assert "Tu me demandes" in dit and 2 <= len(choix) <= 3, dit
        await pg.screenshot(path=str(SORTIE / "2-hesite.png"))
        await pg.click(f"{DERNIERE} button >> nth=1")
        await pg.wait_for_timeout(1200)
        apres = await fini(dit, choix[1])
        assert "Tu me demandes" not in apres and len(apres) > 40, apres
        await pg.screenshot(path=str(SORTIE / "3-touche.png"))
        assert "Tu me demandes" not in await dire(HESITE), "la deuxième fois, elle sait"

        # ── ça se voit, ça s'efface ──
        appris = await dire("Qu'est-ce que tu as appris ?")
        assert HESITE[:30] in appris and choix[1].lower() in appris.lower(), appris
        await pg.screenshot(path=str(SORTIE / "4-appris.png"))
        await pg.click(f"{DERNIERE} button:text-is('✕')")
        await pg.wait_for_timeout(300)
        assert await pg.evaluate("JSON.parse(localStorage.getItem('florilege-flora-memoire-v1')).tournures.length") == 0

        assert not erreurs, erreurs
        await b.close()


def main():
    s = servir()
    try:
        asyncio.run(essai(s.server_address[1]))
    finally:
        s.shutdown()
    print("discuter avec Flora (navigateur) : arriver et parler, hésiter et toucher, retenir et effacer : bon")


if __name__ == "__main__":
    main()
