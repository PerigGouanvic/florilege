#!/usr/bin/env python3
"""La liste des sessions dans la bulle seule (bulle.html, par-dessus les autres
applications), sans l'espace : ✕ efface sur place (corbeille), Copier copie,
toucher une ligne laisse le choix en attente et ouvre Florilège (pont Android
simulé), qui le reprend. Données inventées.

Usage : python3 outils/tests/test_sessions_bulle.py
"""

import asyncio
import json
import sys
import time
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

A = "https://claude.ai/chat/une-conversation-inventee"
B = "https://kagi.com/assistant/une-autre-inventee"


async def essai(port):
    t = int(time.time() * 1000)
    sessions = {"sessions": {
        "a": {"cle": "a", "service": "Claude", "titre": "Recette inventée", "adresse": A, "navigateurs": ["Chrome"], "visites": [[t - 3600e3, t - 3000e3]], "t": t - 3600e3},
        "b": {"cle": "b", "service": "Kagi", "titre": "Jardin inventé", "adresse": B, "navigateurs": ["Chrome"], "visites": [[t - 600e3, t - 500e3]], "t": t - 600e3},
    }}
    fil = [{"id": "liste1", "de": "choix", "source": "sessions", "etat": "attente", "liste": True, "garde": ["aller:", "x:"], "quand": t,
            "texte": "Tes sessions ailleurs : 2.",
            "choix": [["aller:a", "Claude · Recette inventée"], ["x:a", "✕"], ["aller:b", "Kagi · Jardin inventé"], ["x:b", "✕"],
                      ["copier", "Copier la liste"], ["tout", "Effacer ces 2"]]}]
    erreurs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(**({"executable_path": CHROME} if CHROME else {}))
        ctx = await b.new_context(viewport={"width": 360, "height": 640})
        await ctx.add_init_script(f"""if (!sessionStorage.getItem('pose')) {{ sessionStorage.setItem('pose', '1');
          localStorage.setItem('florilege-sessions-v1', {json.dumps(json.dumps(sessions))});
          localStorage.setItem('florilege-flora-bulle-fil', {json.dumps(json.dumps(fil))}); }}
          window.__ouvert = 0; window.FloraBulle = {{ prendreEcran: () => null, pressePapiers: () => '', ouvrirFlorilege: () => {{ window.__ouvert++; }} }};""")
        pg = await ctx.new_page()
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/bulle.html")
        await pg.wait_for_timeout(800)
        liste = pg.locator(".flora-bulle-fil li", has_text="Tes sessions ailleurs").last
        assert await liste.locator("button.ligne").count() == 2
        # ✕ : dans la corbeille, sans ouvrir l'espace
        await liste.locator('button[data-choix="x:b"]').click()
        await pg.wait_for_timeout(300)
        corb = await pg.evaluate("JSON.parse(localStorage.getItem('florilege-corbeille-v1') || '[]').map(x => x.lien)")
        assert corb == ["session:b"], corb
        assert await liste.locator("button.ligne").count() == 1 and await pg.evaluate("window.__ouvert") == 0
        # Copier : sur place
        await pg.evaluate("window.__copie = ''; document.execCommand = () => { window.__copie = document.activeElement.value; return true; }")
        await liste.locator('button[data-choix="copier"]').click()
        await pg.wait_for_timeout(300)
        copie = await pg.evaluate("window.__copie")
        assert "Recette inventée" in copie and A in copie and "visites :" in copie, copie
        assert "Copiée" in await pg.locator(".flora-bulle-fil li").last.text_content()
        liste = pg.locator(".flora-bulle-fil li", has_text="Tes sessions ailleurs").last
        assert await liste.locator("button.ligne").count() == 1, "la liste reste ouverte"
        # une ligne : en attente, et Florilège s'ouvre
        await liste.locator('button[data-choix="aller:a"]').click()
        await pg.wait_for_timeout(300)
        assert await pg.evaluate("window.__ouvert") == 1
        a = await pg.evaluate("JSON.parse(localStorage.getItem('florilege-choix-en-attente'))")
        assert a and a["source"] == "sessions" and a["cle"] == "aller:a" and a["id"] == "liste1", a
        assert not erreurs, erreurs
        await b.close()
        print("sessions dans la bulle seule : ✕ sur place, Copier, une ligne ouvre Florilège : bon")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
