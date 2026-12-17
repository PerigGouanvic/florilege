#!/usr/bin/env python3
"""Essai de la correction de ce qui est dicté (17 déc. 2026), sans téléphone.

1. Dans la fenêtre de l'assistant (bulle.html?assistant=1&dictee=1, faux pont Android) : les mots
   du dictionnaire sont donnés à la reconnaissance (dicterMots) ; la phrase dictée est plantée
   corrigée par le dictionnaire (« florilage » → « Florilège », « est-ce qui est » en tête →
   « Ce qui est »), l'original dans `dicte`.
2. La fenêtre de l'assistant ne relit pas ; la bulle de la pastille, ouverte ensuite, relit en
   silence avec un faux modèle du téléphone (iaEtat, iaDemander) : `texte` relu,
   `dicte` intact, un doute (chat → chien) ; « 1 nouvelle › » : « Un doute à revoir » ; Revoir,
   puis Remettre : ce qui avait été entendu revient.
3. Verrouillé : rien n'est relu (le modèle n'est pas appelé).
4. Dans l'espace (index.html?jeu=petit) : la page d'une note dictée souligne le doute en
   pointillés ; le toucher montre ce qui avait été entendu, Garder enlève le pointillé ; ✎ corrige
   à la main et Flora propose « Je retiens : … → … ? » ; Oui l'ajoute au dictionnaire ; au dos,
   « Entendu » garde l'original.

Usage : python3 outils/tests/test_correction_navigateur.py /opt/pw-browsers/chromium
"""

import asyncio
import json
import sys
import time
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

# le faux pont : la dictée, et un faux modèle du téléphone qui rend ce qu'on lui a préparé
PONT = r"""window.__appels = []; window.__demandes = [];
window.__relu = %RELU%;
try { localStorage.setItem('florilege-dictee-pause', '2000'); } catch (e) {}
window.FloraBulle = {
  clavier: () => {}, micro: () => true,
  dicter: () => window.__appels.push('dicter'),
  dicterPause: ms => window.__appels.push('dicter:' + ms),
  dicterMots: json => window.__appels.push('mots:' + json),
  dicterArreter: () => window.__appels.push('arreter'),
  dicterAnnuler: () => window.__appels.push('annuler'),
  demanderMicro: () => {}, prendreEcran: () => null, pressePapiers: () => '', fermer: () => {},
  iaEtat: () => JSON.stringify({ present: true }),
  iaDemander: (id, json) => {
    window.__demandes.push(JSON.parse(json));
    setTimeout(() => { window.florilegeIa(id, 'morceau', window.__relu); window.florilegeIa(id, 'fin', '{}'); }, 30);
  },
  iaAnnuler: () => {},
};"""

DIT = "est-ce qui est drôle avec florilage c'est que mon chat dort"
RELU = "Ce qui est drôle avec Florilège, c'est que mon chien dort."


async def ecrits(pg):
    return await pg.evaluate("JSON.parse(localStorage.getItem('florilege-ecrits-v1') || '[]')")


async def bulle(b, port, verrou=False, assistant=True, ctx=None):
    if ctx is None:
        ctx = await b.new_context(viewport={"width": 412, "height": 700}, device_scale_factor=1, has_touch=True)
        await ctx.add_init_script(PONT.replace("%RELU%", json.dumps(RELU)))
    pg = await ctx.new_page()
    erreurs = []
    pg.on("pageerror", lambda e: erreurs.append(str(e)))
    await pg.goto(f"http://127.0.0.1:{port}/app/bulle.html" + ("?assistant=1&dictee=1" if assistant else "") + ("&verrou=1" if verrou else ""))
    await pg.wait_for_timeout(1200)
    return ctx, pg, erreurs


async def dicter(pg, phrase):
    await pg.evaluate("window.florilegeDictee({t:'etat', v:'ecoute'})")
    await pg.evaluate("p => window.florilegeDictee({t:'final', texte:p})", phrase)
    await pg.click("#dicter")   # 🎙 pendant l'écoute : on finit, ce qui est dit est noté
    await pg.wait_for_timeout(200)
    await pg.evaluate("window.florilegeDictee({t:'etat', v:'repos'})")
    await pg.wait_for_timeout(400)


async def essai(port):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])

        # ── 1. le dictionnaire, tout de suite ────────────────────────────────────────
        ctx, pg, erreurs = await bulle(b, port)
        mots = [a for a in await pg.evaluate("window.__appels") if a.startswith("mots:")]
        assert mots and "Florilège" in json.loads(mots[0][5:]), "les mots du dictionnaire vont à la reconnaissance"
        await dicter(pg, DIT)
        e = await ecrits(pg)
        assert len(e) == 1, e
        assert e[0]["dicte"] == DIT, "l'original reste"
        assert e[0]["texte"] == "Ce qui est drôle avec Florilège c'est que mon chat dort", e[0]["texte"]
        assert len(e[0]["retouches"]) == 2
        fil = await pg.text_content(".flora-bulle-fil")
        assert "Florilège" in fil and "Noté." in fil

        # ── 2. Flora relit en silence, plus tard ; le doute revient ──────────────────
        # pas dans la fenêtre de l'assistant (on y note vite) : à la prochaine ouverture de la bulle
        await pg.wait_for_timeout(5500)
        assert await pg.evaluate("window.__demandes.length") == 0, "l'assistant ne relit pas"
        assert not erreurs, erreurs
        await pg.close()
        _, pg, erreurs = await bulle(b, port, assistant=False, ctx=ctx)
        await pg.wait_for_timeout(7000)   # (la relecture attend six secondes après l'ouverture)
        demandes = await pg.evaluate("window.__demandes")
        assert len(demandes) == 1, demandes
        assert demandes[0]["temperature"] <= 0.2 and "Florilège" in demandes[0]["messages"][0]["content"]
        assert demandes[0]["messages"][1]["content"] == e[0]["texte"]
        e = await ecrits(pg)
        assert e[0]["texte"] == RELU and e[0]["dicte"] == DIT and e[0]["relu"], e[0]
        doutes = [r for r in e[0]["retouches"] if r.get("doute")]
        assert [r["apres"] for r in doutes] == ["chien"], e[0]["retouches"]
        assert await pg.is_visible(".flora-nouvelles"), "« 1 nouvelle › »"
        await pg.click(".flora-nouvelles")
        await pg.wait_for_timeout(300)
        assert "Un doute à revoir" in await pg.text_content(".flora-bulle-fil")
        await pg.click("button[data-choix='revoir']")
        await pg.wait_for_timeout(300)
        fil = await pg.text_content(".flora-bulle-fil")
        assert "on avait entendu « chat »" in fil, fil[-300:]
        await pg.click("button[data-choix^='remettre|']")
        await pg.wait_for_timeout(500)
        e = await ecrits(pg)
        assert e[0]["texte"] == "Ce qui est drôle avec Florilège, c'est que mon chat dort.", e[0]["texte"]
        assert "Aucun doute" not in await pg.text_content(".flora-bulle-fil")
        assert not await pg.is_visible(".flora-nouvelles")
        assert not erreurs, erreurs
        # « retiens … → … » dit à Flora
        await pg.fill("#texte", "retiens spicat → spica")
        await pg.click("#poser")
        await pg.wait_for_timeout(300)
        dico = await pg.evaluate("JSON.parse(localStorage.getItem('florilege-dictionnaire-v1'))")
        assert dico[0]["de"] == "spicat" and dico[0]["vers"] == "spica", dico
        await ctx.close()

        # ── 3. verrouillé : la note, le dictionnaire, mais pas de relecture ───────────
        ctx, pg, erreurs = await bulle(b, port, verrou=True)
        await dicter(pg, "florilage sous verrou")
        e = await ecrits(pg)
        assert e[0]["texte"] == "Florilège sous verrou", e
        await pg.wait_for_timeout(5000)
        assert await pg.evaluate("window.__demandes.length") == 0, "verrouillé : le modèle n'est pas appelé"
        assert not erreurs, erreurs
        await ctx.close()

        # ── 4. dans l'espace : la page d'une note dictée ─────────────────────────────
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_timeout(1500)
        now = int(time.time() * 1000)
        t = now - 30 * 60000
        texte = "Le matin, mon chien dort au soleil."
        await pg.evaluate("e => { localStorage.setItem('florilege-ecrits-v1', JSON.stringify(e)); localStorage.removeItem('florilege-dictionnaire-v1'); }", [
            {"t": t, "recu": t, "texte": texte, "dicte": "le matin mon chat dort au soleil", "relu": now,
             "retouches": [{"i": 14, "avant": "chat", "apres": "chien", "source": "flora", "doute": True}]}])
        await pg.reload()
        await pg.wait_for_timeout(2500)
        note = next(n for n in await pg.evaluate("__essai.notes()") if n["lien"] == f"ecrit:{t}")
        await pg.evaluate(f"__essai.allerA({note['i']})")
        await pg.wait_for_timeout(1800)
        assert await pg.evaluate("__essai.page()") is not None, "la page est ouverte"
        assert await pg.text_content("#page .legende .doute") == "chien", "le doute en pointillés"
        await pg.evaluate("document.querySelector('#page .legende .doute').click()")
        await pg.wait_for_timeout(200)
        assert "On avait entendu « chat »" in await pg.text_content("#page .doute-choix")
        await pg.evaluate("[...document.querySelectorAll('#page .doute-choix button')].find(b => b.textContent === 'Garder').click()")
        await pg.wait_for_timeout(400)
        assert await pg.evaluate("__essai.page()") is not None, "la page reste ouverte"
        assert await pg.query_selector("#page .legende .doute") is None, "gardé : plus de pointillé"
        e = await ecrits(pg)
        assert e[0]["retouches"][0]["etat"] == "garde"

        # ✎ : corriger à la main ; Flora propose de retenir
        await pg.evaluate("document.querySelector('#page .corriger').click()")
        await pg.wait_for_timeout(200)
        assert await pg.input_value("#page .corriger-zone textarea") == texte
        await pg.fill("#page .corriger-zone textarea", "Le matin, mon chien dort au soleil de Montréal.")
        await pg.evaluate("[...document.querySelectorAll('#page .corriger-zone button')].find(b => b.textContent === 'Ce qui avait été entendu').click()")
        assert await pg.input_value("#page .corriger-zone textarea") == "le matin mon chat dort au soleil"
        await pg.fill("#page .corriger-zone textarea", "Le matin, mon chiot dort au soleil.")
        await pg.evaluate("[...document.querySelectorAll('#page .corriger-zone button')].find(b => b.textContent === 'Garder').click()")
        await pg.wait_for_timeout(600)
        e = await ecrits(pg)
        assert e[0]["texte"] == "Le matin, mon chiot dort au soleil." and e[0]["dicte"] == "le matin mon chat dort au soleil"
        assert "chiot" in await pg.text_content("#page .legende"), "la page se repeint"
        fil = await pg.text_content(".flora-bulle-fil")
        assert "Je retiens : « chien » → « chiot » ?" in fil, fil[-300:]
        await pg.click("button[data-choix^='oui|']")
        await pg.wait_for_timeout(300)
        dico = await pg.evaluate("JSON.parse(localStorage.getItem('florilege-dictionnaire-v1'))")
        assert dico[0] == {**dico[0], "de": "chien", "vers": "chiot"}, dico

        # au dos : l'original
        await pg.evaluate("document.querySelector('#page .retourner').click()")
        await pg.wait_for_timeout(500)
        dos = await pg.text_content("#page .verso")
        assert "Entendu" in dos and "le matin mon chat dort au soleil" in dos, dos
        assert not erreurs, erreurs
        await ctx.close()
        await b.close()
    print("correction : dictionnaire tout de suite, mots à la reconnaissance, relecture en silence, doute revu et remis, "
          "rien sous verrou, pointillés dans la page, Garder, ✎ et « Je retiens », l'original au dos : bon")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
