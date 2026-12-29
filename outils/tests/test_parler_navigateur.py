#!/usr/bin/env python3
"""Parler avec Flora de ce qu'elle sait faire, dans la page, avec une IA en ligne (27 déc.), sans
réseau : une fausse IA, des notes inventées.

- « qu'est-ce que tu es capable de faire ? » : toute la liste, sans l'IA, et on la lit depuis son début ;
- « 5b » ouvre un point ; « oui » lance ce qu'elle propose ;
- chaque point qui propose d'essayer : « oui » le lance pour vrai.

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

SORTIE = Path("/tmp/flora-parler")
T = lambda j: int(datetime.fromisoformat(j + "T10:00").timestamp() * 1000)
NOTES = [{"t": T(j), "recu": T(j), "texte": x} for j, x in [
    ("2025-02-11", "Le levain a doublé cette nuit, enfin."),
    ("2025-06-12", "Nourrir le levain deux fois par jour quand il fait froid."),
    ("2026-01-20", "Pain trop dense : le levain était fatigué."),
    ("2026-09-02", "Marché jusqu'à l'île à marée basse."),
]]


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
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
        fil = lambda: pg.eval_on_selector_all(".flora-bulle-fil > li", "l => { const k = l.findLastIndex(x => /personne/.test(x.className)); return l.slice(k + 1).map(x => x.innerText.replaceAll(String.fromCharCode(160), ' ')); }")

        async def dire(t):
            if not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"):
                await pg.click("#flora")
                await pg.wait_for_timeout(250)
            await pg.fill("#texte", t)
            await pg.click("#poser")
            dit, calme = "", 0   # jusqu'à ce que Flora ait fini : une réponse, puis plus rien de neuf pendant une seconde
            for _ in range(40):
                await pg.wait_for_timeout(200)
                x = "\n".join(await fil())
                calme = calme + 1 if x == dit and x.strip() else 0
                dit = x
                if calme >= 5 and not dit.rstrip().endswith("trouvées."):
                    break
            return dit

        bavard = lambda *x: "-v" in sys.argv and print(*x)
        liste = await dire("Qu'est-ce que tu es capable de faire ?")
        assert not recus and liste.startswith("Voici tout ce que je sais faire") and "8b." in liste and "rien n'y manque" in liste, liste[:300]
        haut = await pg.evaluate("(() => { const f = document.querySelector('.flora-bulle-fil'), li = f.lastElementChild; return li.getBoundingClientRect().top - f.getBoundingClientRect().top; })()")
        assert -4 <= haut <= 60, f"on la lit depuis son début ({haut})"
        await pg.screenshot(path=str(SORTIE / "1-liste.png"))
        haute = await pg.evaluate("document.getElementById('bulle').offsetHeight")
        assert haute > 500, f"une longue réponse a toute la place ({haute})"
        r = await dire("5b")
        await pg.screenshot(path=str(SORTIE / "2-un-point.png"))
        assert r.startswith("5b.") and r.rstrip().endswith("?") and not recus, r
        assert await pg.evaluate("(() => { const f = document.querySelector('.flora-bulle-fil'); return f.lastElementChild.offsetHeight <= f.clientHeight; })()"), "la bulle grandit juste assez pour tout montrer"
        r = await dire("oui")
        assert "La relieuse" in r and not recus, r
        r = await dire("et quoi d'autre ?")

        # les ordres que la liste cite : en ligne aussi, ils font ce qu'ils disent
        avant = len(recus)
        for q, voulu in [("emmène-moi en juin 2025", "Montrer la période"), ("rassemble ce qui parle du levain", "3 cartes parlent de « levain »"), ("garde-moi ça : le fleuve était gelé ce matin", "Poser une fleur"), ("supprime la note sur l'île", "Elle ira dans la corbeille")]:
            r = await dire(q)
            bavard(f"\n[{q}]\n{r}")
            assert voulu in r, f"{q} : {r}"
        assert len(recus) == avant, "sans l'IA"
        # chaque point qui propose d'essayer : « oui » le lance pour vrai
        for n in ["1a", "1b", "1c", "1d", "2a", "4a", "5a", "5c", "5d", "6c", "7a"]:
            r = await dire(n)
            assert r.startswith(n + ".") and any(x.rstrip().endswith("?") for x in r.splitlines()[-8:]), f"{n} : {r[-200:]}"
            avant = len(recus)
            suite = await dire("Oui")
            bavard(f"\n[{n}] … {r.rstrip().splitlines()[-1]}\n--- oui ({len(recus) - avant} appel) ---\n{suite}")
            assert suite.strip(), f"« oui » après {n}"
            # l'IA peut prendre la parole, mais avec les cartes trouvées sous les yeux
            assert "improvise" not in suite or "Pain trop dense" in recus[-1], f"« oui » laisse l'IA improviser après {n}\n{suite}"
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
