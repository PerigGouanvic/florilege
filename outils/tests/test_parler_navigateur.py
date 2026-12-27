#!/usr/bin/env python3
"""Parler avec Flora de ce qu'elle sait faire, dans la page, avec une IA en ligne (27 déc.), sans
réseau : une fausse IA, des notes inventées.

Perig, 27 déc. : « elle me répond toujours la même chose », et quand on dit oui « il n'y a rien qui marche ».

- « qu'est-ce que tu es capable de faire ? », cinq fois : cinq réponses, sans l'IA ;
- « oui » lance chaque fois ce qu'elle vient de proposer : quelque chose de vrai arrive dans le fil.

Usage : python3 outils/tests/test_parler_navigateur.py
"""

import asyncio
import json
import sys
from datetime import datetime
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

T = lambda j: int(datetime.fromisoformat(j + "T10:00").timestamp() * 1000)
NOTES = [{"t": T(j), "recu": T(j), "texte": x} for j, x in [
    ("2025-02-11", "Le levain a doublé cette nuit, enfin."),
    ("2025-06-12", "Nourrir le levain deux fois par jour quand il fait froid."),
    ("2026-01-20", "Pain trop dense : le levain était fatigué."),
    ("2026-09-02", "Marché jusqu'à l'île à marée basse."),
]]


async def essai(port):
    recus = []

    async def chat(route):
        d = json.loads(route.request.post_data)
        recus.append(d["messages"][-1]["content"])
        await route.fulfill(json={"model": d.get("model"), "choices": [{"message": {"role": "assistant", "content": "(l'IA improvise)"}}], "usage": {}})

    async with async_playwright() as p:
        nav = await p.chromium.launch(executable_path=CHROME, args=["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"])
        ctx = await nav.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True, is_mobile=True, service_workers="block")
        await ctx.route("https://openrouter.ai/**", lambda r: r.fulfill(status=404, body="{}"))
        await ctx.route("https://openrouter.ai/api/v1/chat/completions", chat)
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_timeout(1500)
        await pg.evaluate("n => { localStorage.setItem('florilege-ecrits-v1', JSON.stringify(n)); localStorage.setItem('florilege-flora-cle-openrouter', 'sk-or-v1-essai'); }", NOTES)
        await pg.reload()
        await pg.wait_for_function("window.__essai && __essai.notes().length >= 4", timeout=20000)
        # ce que Flora a dit depuis le dernier mot de la personne
        fil = lambda: pg.eval_on_selector_all(".flora-bulle-fil > li", "l => { const k = l.findLastIndex(x => /personne/.test(x.className)); return l.slice(k + 1).map(x => x.innerText); }")

        async def dire(t):
            if not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"):
                await pg.click("#flora")
                await pg.wait_for_timeout(250)
            await pg.fill("#texte", t)
            await pg.click("#poser")
            await pg.wait_for_timeout(2500)
            return "\n".join(await fil())

        dits = []
        for k in range(5):   # les cinq tours
            avant = len(recus)
            r = await dire("Qu'est-ce que tu es capable de faire ?")
            assert len(recus) == avant, f"réponse {k + 1} : écrite, sans l'IA"
            assert r and r not in dits, f"réponse {k + 1} : {r!r}"
            dits.append(r)
            assert r.rstrip().endswith("?"), f"elle propose d'essayer : {r}"
            avant = len(recus)
            suite = await dire("Oui")
            if "-v" in sys.argv:
                print(f"\n[{k + 1}] {r}\n--- oui ({len(recus) - avant} appel) ---\n{suite}")
            assert suite.strip(), f"« oui » après : {r}"
            # l'IA peut prendre la parole, mais avec les cartes trouvées sous les yeux
            assert "improvise" not in suite or "3 trouvées" in suite and "Pain trop dense" in recus[-1], f"« oui » laisse l'IA improviser après : {r}\n{suite}"
            assert suite.count("Je cherche") <= 1, suite
        assert not erreurs, erreurs
        await nav.close()
    print("parler d'elle dans la page, en ligne : tout passe")


def main():
    s = servir()
    try:
        asyncio.run(essai(s.server_address[1]))
    finally:
        s.shutdown()


if __name__ == "__main__":
    main()
