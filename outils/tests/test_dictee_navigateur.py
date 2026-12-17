#!/usr/bin/env python3
"""Essai de la dictée de l'assistant (16 déc. 2026), sans téléphone : un faux pont Android
(FloraBulle) dans la page bulle.html?assistant=1&dictee=1.

Vérifie : la case a le focus et le pont est prié de monter le clavier ; la dictée démarre seule ;
les mots partiels s'écrivent dans la case ; la phrase finale est plantée aussitôt (écrit daté,
`dicte` = la phrase brute, Flora dit « Noté. ») ; une phrase vide ne plante rien ; sans accord du
micro, le clavier reste et la case le dit ; 🎙 relance, arrête ; envoyer à Flora annule l'écoute.
Puis téléphone verrouillé (&verrou=1) : note seule (fil caché, rien dans le fil, ni écran ni
presse-papiers lus, un texte tapé se plante sans `dicte`).

Usage : python3 outils/tests/test_dictee_navigateur.py /opt/pw-browsers/chromium
"""

import asyncio
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

# le faux pont : il note ce que la page lui demande
PONT = r"""window.__appels = [];
window.__micro = %MICRO%;
try { localStorage.setItem('florilege-dictee-pause', '2000'); } catch (e) {}
window.__ecranLu = 0;
window.FloraBulle = {
  clavier: () => window.__appels.push('clavier'),
  micro: () => window.__micro,
  dicter: () => window.__appels.push('dicter'),
  dicterPause: ms => window.__appels.push('dicter:' + ms),
  dicterArreter: () => window.__appels.push('arreter'),
  dicterAnnuler: () => window.__appels.push('annuler'),
  demanderMicro: () => window.__appels.push('demanderMicro'),
  prendreEcran: () => { window.__ecranLu++; return null; },
  pressePapiers: () => { window.__ecranLu++; return ''; },
  fermer: () => window.__appels.push('fermer'),
};"""


async def ouvrir(b, port, verrou=False, micro=True):
    ctx = await b.new_context(viewport={"width": 412, "height": 500}, device_scale_factor=2, has_touch=True)
    await ctx.add_init_script(PONT.replace("%MICRO%", "true" if micro else "false"))
    pg = await ctx.new_page()
    erreurs = []
    pg.on("pageerror", lambda e: erreurs.append(str(e)))
    await pg.goto(f"http://127.0.0.1:{port}/app/bulle.html?assistant=1&dictee=1" + ("&verrou=1" if verrou else ""))
    await pg.wait_for_timeout(1200)
    return pg, erreurs


async def ecrits(pg):
    return await pg.evaluate("JSON.parse(localStorage.getItem('florilege-ecrits-v1') || '[]')")


async def essai(port):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])

        # ── à l'ouverture : la case ouverte, le clavier, la dictée ─────────────────────
        pg, erreurs = await ouvrir(b, port)
        assert await pg.evaluate("document.activeElement.id") == "texte", "la case a le focus"
        appels = await pg.evaluate("window.__appels")
        assert "clavier" in appels and "dicter:2000" in appels, appels
        assert await pg.is_visible("#dicter"), "le bouton micro est là"
        assert await pg.evaluate("document.documentElement.classList.contains('verrou')") is False

        # les mots viennent en direct dans la case
        await pg.evaluate("window.florilegeDictee({t:'etat', v:'ecoute'})")
        assert await pg.evaluate("document.documentElement.classList.contains('ecoute')")
        await pg.evaluate("window.florilegeDictee({t:'partiel', texte:'est-ce qui est intéress'})")
        assert await pg.input_value("#texte") == "est-ce qui est intéress"

        # Android finit une phrase au moindre arrêt : on cherche ses mots, rien n'est noté,
        # l'écoute reprend, et les bouts s'ajoutent
        await pg.evaluate("window.florilegeDictee({t:'final', texte:'je cherche'})")
        await pg.wait_for_timeout(250)
        assert await ecrits(pg) == [], "un arrêt ne note pas"
        assert (await pg.evaluate("window.__appels")).count("dicter:2000") == 2, "l'écoute reprend"
        await pg.evaluate("window.florilegeDictee({t:'etat', v:'ecoute'})")
        await pg.evaluate("window.florilegeDictee({t:'final', texte:'mes mots'})")
        assert await pg.input_value("#texte") == "je cherche mes mots"
        await pg.wait_for_timeout(250)
        await pg.evaluate("window.florilegeDictee({t:'etat', v:'ecoute'})")
        assert await ecrits(pg) == []
        # la pause de silence écoulée : Flora demande le dernier résultat, puis plante la note entière
        await pg.wait_for_timeout(2600)
        assert (await pg.evaluate("window.__appels"))[-1] == "arreter"
        await pg.evaluate("window.florilegeDictee({t:'final', texte:''})")
        await pg.wait_for_timeout(200)
        l = await ecrits(pg)
        assert len(l) == 1 and l[0]["texte"] == "je cherche mes mots" and l[0]["dicte"] == "je cherche mes mots", l
        assert isinstance(l[0]["t"], int) and abs(l[0]["t"] - await pg.evaluate("Date.now()")) < 5000, "datée de maintenant"
        assert await pg.input_value("#texte") == "", "la case est vidée"
        assert await pg.inner_text("#dictee-etat") == "Noté."
        fil = await pg.inner_text(".flora-bulle-fil")
        assert "Noté." in fil and "je cherche mes mots" in fil, fil
        assert not await pg.evaluate("document.documentElement.classList.contains('ecoute')")

        # une phrase vide ou annulée ne plante rien
        await pg.evaluate("window.florilegeDictee({t:'final', texte:''})")
        assert len(await ecrits(pg)) == 1
        await pg.click("#dicter", force=True)
        await pg.evaluate("window.florilegeDictee({t:'etat', v:'ecoute'})")
        await pg.wait_for_timeout(2600)
        await pg.evaluate("window.florilegeDictee({t:'final', texte:''})")
        await pg.wait_for_timeout(200)
        assert len(await ecrits(pg)) == 1
        assert "Rien entendu" in await pg.inner_text("#dictee-etat")

        # la pause se règle d'un toucher (3, 5, 8, 15 s) et se retient
        assert await pg.inner_text("#dictee-pause") == "⏱ 2 s"
        await pg.click("#dictee-pause")
        assert await pg.inner_text("#dictee-pause") == "⏱ 3 s"
        assert await pg.evaluate("localStorage.getItem('florilege-dictee-pause')") == "3000"
        await pg.evaluate("localStorage.setItem('florilege-dictee-pause', '2000')")

        # 🎙 relance l'écoute ; touché pendant l'écoute, il arrête (ce qui est dit est noté)
        await pg.evaluate("window.__appels.length = 0")
        await pg.click("#dicter", force=True)
        assert await pg.evaluate("window.__appels") == ["dicter:2000"]
        await pg.evaluate("window.florilegeDictee({t:'etat', v:'ecoute'})")
        await pg.click("#dicter", force=True)
        assert (await pg.evaluate("window.__appels"))[-1] == "arreter"
        await pg.evaluate("window.florilegeDictee({t:'final', texte:'bonjour'})")
        await pg.wait_for_timeout(150)
        assert [e["texte"] for e in await ecrits(pg)][-1] == "bonjour", "🎙 touché : ce qui est dit est noté"
        await pg.evaluate("window.__appels.length = 0")
        await pg.click("#dicter", force=True)
        await pg.evaluate("window.florilegeDictee({t:'etat', v:'ecoute'})")

        # envoyer à Flora pendant l'écoute annule la dictée : rien n'est noté de ce qu'elle entendait
        await pg.evaluate("window.florilegeDictee({t:'partiel', texte:'à moitié dit'})")
        await pg.click("#poser")
        assert (await pg.evaluate("window.__appels"))[-1] == "annuler"
        assert len(await ecrits(pg)) == 2
        await pg.screenshot(path="/tmp/dictee-ouverte.png")
        assert not erreurs, erreurs
        await pg.context.close()

        # ── sans accord du micro : le clavier reste, la case le dit, 🎙 demande l'accord ─
        pg, erreurs = await ouvrir(b, port, micro=False)
        assert await pg.evaluate("document.activeElement.id") == "texte"
        assert not [a for a in await pg.evaluate("window.__appels") if a.startswith("dicter")]
        assert "micro" in (await pg.inner_text("#dictee-etat")).lower()
        await pg.click("#dicter", force=True)
        assert (await pg.evaluate("window.__appels"))[-1] == "demanderMicro"
        await pg.evaluate("window.florilegeDictee({t:'etat', v:'indisponible'})")
        assert "clavier" in await pg.inner_text("#dictee-etat")
        assert not erreurs, erreurs
        await pg.context.close()

        # ── téléphone verrouillé : note seule ───────────────────────────────────────────
        pg, erreurs = await ouvrir(b, port, verrou=True)
        assert await pg.evaluate("document.documentElement.classList.contains('verrou')")
        for sel in (".flora-bulle-fil", "#flora-bulle-mode", "#flora-ouvrir-appli"):
            assert not await pg.is_visible(sel), f"{sel} caché quand le téléphone est verrouillé"
        assert await pg.is_visible("#texte") and await pg.is_visible("#dicter")
        assert await pg.evaluate("window.__ecranLu") == 0, "ni l'écran ni le presse-papiers lus"
        assert "dicter:2000" in await pg.evaluate("window.__appels")
        await pg.evaluate("window.florilegeDictee({t:'etat', v:'ecoute'})")
        await pg.evaluate("window.florilegeDictee({t:'final', texte:'acheter du lait'})")
        await pg.wait_for_timeout(250)
        await pg.evaluate("window.florilegeDictee({t:'etat', v:'ecoute'})")
        await pg.wait_for_timeout(2600)
        await pg.evaluate("window.florilegeDictee({t:'final', texte:''})")
        await pg.wait_for_timeout(150)
        l = await ecrits(pg)
        assert len(l) == 1 and l[0]["dicte"] == "acheter du lait", l
        assert await pg.inner_text("#dictee-etat") == "Noté."
        fil = await pg.evaluate("JSON.parse(localStorage.getItem('florilege-flora-fil') || '[]').length")
        assert fil == 0, "rien n'est ajouté au fil de Flora, verrouillé"
        # un texte tapé se plante aussi (jamais une conversation), sans `dicte`
        await pg.fill("#texte", "rappeler le garagiste")
        await pg.click("#poser")
        await pg.wait_for_timeout(150)
        l = await ecrits(pg)
        assert len(l) == 2 and l[1]["texte"] == "rappeler le garagiste" and "dicte" not in l[1], l
        await pg.fill("#texte", "et le pain")
        await pg.press("#texte", "Enter")
        await pg.wait_for_timeout(150)
        assert [e["texte"] for e in await ecrits(pg)][-1] == "et le pain"
        assert await pg.evaluate("window.__ecranLu") == 0
        # sans accord du micro et verrouillé : pas de demande (impossible verrouillé), le clavier marche
        await pg.screenshot(path="/tmp/dictee-verrou.png")
        assert not erreurs, erreurs
        await pg.context.close()

        pg, erreurs = await ouvrir(b, port, verrou=True, micro=False)
        assert "déverrouille" in await pg.inner_text("#dictee-etat")
        await pg.click("#dicter", force=True)
        assert "demanderMicro" not in await pg.evaluate("window.__appels")
        await pg.context.close()

        # ── la page ordinaire n'a pas de dictée ─────────────────────────────────────────
        ctx = await b.new_context(viewport={"width": 412, "height": 500})
        pg = await ctx.new_page()
        await pg.goto(f"http://127.0.0.1:{port}/app/bulle.html")
        await pg.wait_for_timeout(800)
        assert not await pg.is_visible("#dicter")
        await b.close()
        print("dictée : case ouverte, clavier, écoute, partiels, note plantée (dicte), vide, sans micro, verrouillé : bon")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
