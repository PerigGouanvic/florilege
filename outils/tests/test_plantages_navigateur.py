#!/usr/bin/env python3
"""Essai du journal des plantages (12 déc.) : quand l'application est tombée,
Flora le dit au retour, avec de quoi copier le rapport.

Ouvre Florilège (petit jeu, fausse Flora) avec un faux pont `Florilege.plantages`
qui rend deux plantages inventés (une exception et un arrêt du moteur des pages),
une seule fois, comme l'application (Journal.prendre efface ce qu'il rend) :
- Flora dit « tombée 2 fois », avec la ligne de chez nous de l'exception ;
- « Copier le rapport » copie tout (les deux traces, la date de l'appli) ;
- rechargée, la page ne le redit pas (le pont n'a plus rien).
Vérifie l'absence d'erreur.

Usage : python3 outils/tests/test_plantages_navigateur.py
"""

import asyncio
import json
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

PLANTAGES = [
    {"t": 1765500000000, "genre": "exception", "ou": "dans le fil « pool-3-thread-1 »",
     "detail": "java.lang.IllegalStateException: essai inventé\n\tat android.graphics.Bitmap.copy(Bitmap.java:1)\n\tat org.florilege.Liseuse$1.onSuccess(Liseuse.java:449)\n\tat java.lang.Thread.run(Thread.java:1012)",
     "appli": "20261211-2253", "android": 34},
    {"t": 1765500600000, "genre": "moteur", "ou": "la carte",
     "detail": "le moteur des pages a été arrêté par Android (faute de mémoire, sans doute)", "appli": "20261211-2253", "android": 34},
]

FAUX_PONT = """
(() => {
  window.Florilege = { plantages: () => { if (sessionStorage.getItem('plantages-pris')) return '[]'; sessionStorage.setItem('plantages-pris', '1'); return %s; } };
})();
""" % json.dumps(json.dumps(PLANTAGES))


async def essai(port):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        await ctx.grant_permissions(["clipboard-read", "clipboard-write"])
        await ctx.add_init_script(FAUX_PONT)
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit&flora-bulle-essai=1")
        await pg.wait_for_timeout(3000)
        dit = await pg.evaluate("[...document.querySelectorAll('.flora-bulle-fil li')].map(l => l.textContent).join('\\n')")
        assert "tombée 2 fois" in dit, dit[-600:]
        assert "Liseuse$1.onSuccess(Liseuse.java:449)" in dit, dit[-600:]
        assert "la carte" in dit, dit[-600:]
        bouton = pg.locator(".flora-bulle-fil button[data-choix='copier']").last
        await pg.evaluate("document.getElementById('bulle').classList.add('visible')")
        await bouton.evaluate("b => b.click()")
        await pg.wait_for_timeout(300)
        copie = await pg.evaluate("navigator.clipboard.readText()")
        assert "essai inventé" in copie and "faute de mémoire" in copie and "appli 20261211-2253" in copie, copie
        # rechargée : plus rien à dire
        n = await pg.evaluate("[...document.querySelectorAll('.flora-bulle-fil li')].filter(l => l.textContent.includes('tombée')).length")
        await pg.reload()
        await pg.wait_for_timeout(3000)
        n2 = await pg.evaluate("[...document.querySelectorAll('.flora-bulle-fil li')].filter(l => l.textContent.includes('tombée')).length")
        assert n2 == n, (n, n2)
        assert not erreurs, erreurs
        await b.close()
    print("plantages : ok (dits une fois, rapport copié)")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
