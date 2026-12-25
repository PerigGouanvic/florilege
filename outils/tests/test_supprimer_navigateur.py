#!/usr/bin/env python3
"""Essai : supprimer une carte sans le lasso, dans un Chrome sans écran.

Des notes inventées. Tenue du doigt (appui long), le bouton Effacer paraît, Flora
nomme la carte et demande ; regardée de près, « supprime cette carte » ; décrite,
« supprime la note sur les courges » (une seule la nomme, plusieurs demandent
laquelle, de loin « La voir » y mène, et la question revient) ; l'IA (inventée) propose l'action effacer,
et un oui la fait. Chaque fois la corbeille garde la carte, et « Ramener » la rend.
Captures dans /tmp/supprimer/.

Usage : python3 outils/tests/test_supprimer_navigateur.py
"""

import asyncio
import json
import sys
import time
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/supprimer")
JOUR = 86400_000


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        pg = await ctx.new_page()
        pg.set_default_timeout(5000)
        cdp = await ctx.new_cdp_session(pg)
        erreurs, demandes, reponses = [], [], []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))

        async def ia(route):
            demandes.append(route.request.post_data_json)
            await route.fulfill(status=200, content_type="application/json",
                                body=json.dumps({"choices": [{"message": {"content": reponses.pop(0)}}]}))
        await pg.route("https://openrouter.ai/**", ia)
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_timeout(1500)
        now = int(time.time() * 1000)
        await pg.evaluate("e => { localStorage.setItem('florilege-ecrits-v1', JSON.stringify(e)); localStorage.removeItem('florilege-flora-bulle-fil'); }", [
            {"t": now - 90 * 60000, "recu": now, "texte": "Courges inventées, au sud."},
            {"t": now - 3 * JOUR, "recu": now, "texte": "Zinnias inventés, premier semis."},
            {"t": now - 40 * JOUR, "recu": now, "texte": "Zinnias inventés, second semis."}])
        await pg.reload()
        await pg.wait_for_timeout(2500)

        async def note(debut):
            return next((n for n in await pg.evaluate("__essai.notes()") if n["texte"].startswith(debut)), None)

        async def derniere():
            return await pg.eval_on_selector_all(".flora-bulle-fil > li", "l => l.at(-1).textContent")

        async def ouverte():
            return await pg.evaluate("document.getElementById('bulle').classList.contains('visible')")

        async def fermer():
            if await ouverte():
                await pg.evaluate("document.getElementById('flora').click()")
                await pg.wait_for_timeout(300)

        async def dire(texte):
            if not await ouverte():
                await pg.click("#flora")
                await pg.wait_for_timeout(250)
            await pg.fill("#texte", texte)
            await pg.click("#poser")
            await pg.wait_for_timeout(700)

        async def toucher(choix):
            await pg.click(f".flora-bulle-fil > li:last-child button[data-choix='{choix}']")
            await pg.wait_for_timeout(900)

        async def ramener():
            await pg.eval_on_selector_all(".flora-bulle-fil > li:last-child button", "l => l.find(b => b.dataset.choix.startsWith('ramener:')).click()")
            await pg.wait_for_timeout(1300)
            assert not await pg.evaluate("__essai.corbeille()")
            await fermer()

        async def cadrer(n, part):
            await fermer()
            await pg.evaluate(f"__essai.cadrer({n['i']}, {part})")
            await pg.wait_for_timeout(1300)

        # tenue du doigt : le bouton Effacer, puis la confirmation ; « Laisser » ne change rien
        n = await note("Courges")
        await cadrer(n, 0.25)
        assert not await pg.is_visible("#effacer-saisie")
        r = await pg.evaluate(f"__essai.rectCarte({n['i']})")
        point = {"x": r["x"] + r["w"] / 2, "y": r["y"] + r["h"] / 2, "id": 1}

        async def tenir():
            await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [point]})
            await pg.wait_for_timeout(650)

        async def lever():
            await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
            await pg.wait_for_timeout(200)
        await tenir()
        await lever()
        assert await pg.evaluate("__essai.saisie()") == n["i"]
        assert await pg.is_visible("#effacer-saisie")
        await pg.screenshot(path=str(SORTIE / "1-tenue.png"))
        await pg.click("#effacer-saisie")
        await pg.wait_for_timeout(500)
        carte = await derniere()
        assert "C'est bien cette carte que j'efface ?" in carte and "« Courges inventées, au sud. »" in carte and "Elle ira dans la corbeille" in carte, carte
        assert "La voir" not in carte, "elle est sous les yeux"
        assert await pg.evaluate("__essai.saisie()") == -1 and not await pg.is_visible("#effacer-saisie")
        await pg.screenshot(path=str(SORTIE / "2-confirmer.png"))
        await toucher("laisser")
        assert await note("Courges") and not await pg.evaluate("__essai.corbeille()")
        await fermer()
        # relâchée en touchant l'écran : le bouton s'en va
        await cadrer(await note("Courges"), 0.25)
        await tenir()
        await lever()
        assert await pg.is_visible("#effacer-saisie")
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": 330, "y": 280, "id": 2}]})
        await lever()
        assert not await pg.is_visible("#effacer-saisie")
        # effacée pour de bon, puis ramenée
        await tenir()
        await lever()
        await pg.click("#effacer-saisie")
        await pg.wait_for_timeout(500)
        await toucher("effacer")
        assert not await note("Courges") and len(await pg.evaluate("__essai.corbeille()")) == 1
        await ramener()
        assert await note("Courges")

        # regardée de près : « supprime cette carte », à mi-distance puis toute proche (la page vivante)
        for part in (0.4, 0.9):
            await cadrer(await note("Courges"), part)
            await dire("Supprime cette carte")
            carte = await derniere()
            assert "C'est bien cette carte que j'efface ?" in carte and "Courges inventées" in carte, (part, carte)
            await toucher("effacer")
            assert not await note("Courges"), part
            await ramener()

        # décrite, une seule, vue de loin : Flora la nomme ; La voir y mène, la question reste
        await cadrer(await note("Zinnias inventés, second"), 0.02)
        await dire("Supprime la note sur les courges inventées")
        carte = await derniere()
        assert "Tu parles bien de cette carte ?" in carte and "Courges inventées" in carte and "La voir" in carte, carte
        await toucher("voir")
        await pg.wait_for_timeout(1500)
        n = await note("Courges")
        r = await pg.evaluate(f"__essai.rectCarte({n['i']})")
        carte = await derniere()
        assert r["h"] > 300 and await ouverte() and "C'est bien cette carte que j'efface ?" in carte and "La voir" not in carte, (r, carte)
        await toucher("effacer")
        assert not await note("Courges")
        await ramener()

        # décrite, deux possibles : laquelle ? puis la même confirmation
        await dire("Supprime la carte qui parle de zinnias inventés")
        carte = await derniere()
        assert "De laquelle parles-tu ?" in carte and "premier semis" in carte and "second semis" in carte, carte
        await pg.screenshot(path=str(SORTIE / "3-laquelle.png"))
        await pg.click(".flora-bulle-fil > li:last-child button:has-text('second semis')")
        await pg.wait_for_timeout(500)
        carte = await derniere()
        assert "C'est bien cette carte que j'efface ?" in carte and "second semis" in carte, carte
        await toucher("effacer")
        assert await note("Zinnias inventés, premier") and not await note("Zinnias inventés, second")
        await ramener()

        # rien sous les yeux ni sous les mots, et pas d'IA : Flora dit quoi faire
        await dire("Efface la note sur les hippopotames")
        assert "Je ne trouve aucune carte" in await derniere()
        assert not demandes

        # l'IA : elle sait que ça se peut, propose, et un oui le fait
        await pg.evaluate("localStorage.setItem('florilege-flora-cle-openrouter', 'sk-or-v1-essai')")
        await cadrer(await note("Courges"), 0.4)
        reponses.append("Laquelle veux-tu supprimer ?")
        await dire("Il y a une erreur, supprime la note d'avant")
        await pg.wait_for_timeout(500)
        systeme = demandes[0]["messages"][0]["content"]
        assert 'ACTION effacer {"ids"' in systeme and "C'est possible, et rien n'est perdu" in systeme, systeme
        contexte = demandes[0]["messages"][-1]["content"]
        ligne = next(x for x in contexte.split("\n") if "Courges inventées" in x and x.startswith("- "))
        reponses.append('Tu parles bien de cette note ?\nACTION effacer {"ids": ["' + ligne[2:].split(" |")[0] + '"]}')
        await dire("Celle des courges, c'est une erreur")
        await pg.wait_for_timeout(500)
        carte = await derniere()
        assert "Mettre à la corbeille « Courges inventées, au sud. » (note, " in carte, carte
        assert await note("Courges"), "rien avant le oui"
        await pg.screenshot(path=str(SORTIE / "4-ia.png"))
        await toucher("accepte")
        assert not await note("Courges")
        assert "Effacée, dans la corbeille" in await derniere()
        await ramener()
        assert await note("Courges")

        assert not erreurs, erreurs
        await b.close()
    print("supprimer : tenue du doigt, regardée, décrite (une, plusieurs, aucune), par l'IA ; confirmée, gardée à la corbeille, ramenée : bon")


def main():
    s = servir()
    try:
        asyncio.run(essai(s.server_address[1]))
    finally:
        s.shutdown()


if __name__ == "__main__":
    main()
