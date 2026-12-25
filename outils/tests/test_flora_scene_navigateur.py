#!/usr/bin/env python3
"""Flora branchée sur l'espace (10 déc.), dans la page, sans réseau.

Trente conversations inventées (jardin, musique, voyage), leur corps, une clé
inventée ; un faux OpenRouter joue Flora d'après ce qu'on lui envoie. On parle
à Flora dans sa bulle :
- « où est… » : elle cherche elle-même dans la carte, trouve, propose d'y aller ;
  on accepte, la bulle se ferme, la vue vole jusqu'à la carte, entourée d'or ;
- « lis-la » : elle lit la conversation entière (son corps) ;
- « montre ce que je regarde » : elle reçoit les cartes visibles, en entoure trois ;
- « fais venir… » : elle cherche, puis rassemble ; les cartes accourent ; « range »
  les renvoie chez elles ;
- « montre-moi le 15 novembre 2023 » : la vue cadre ce jour.
Vérifie aussi ce que Flora reçoit (ce qu'on regarde, les résultats) et l'absence
d'erreur. Captures dans /tmp/flora-scene/.

Usage : python3 outils/tests/test_flora_scene_navigateur.py
"""

import asyncio
import json
import re
import sys
from datetime import datetime
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/flora-scene")
SUJETS = ["jardin", "musique", "voyage"]
T0 = int(datetime(2023, 11, 10, 12).timestamp() * 1000)
CONVS = [{"uuid": f"u{i:03d}", "t": T0 + i * 7 * 3600000,
          "titre": (f"jardin : courges le long du mur" if i == 9 else f"{SUJETS[i % 3]} : question {i}"),
          "question": f"{SUJETS[i % 3]} {i}", "verso": "réponse", "n": 2} for i in range(30)]
FICHIER = json.dumps({"format": "florilege-conversations-1", "source": "sourcefictive", "conversations": CONVS})
T9 = T0 + 9 * 7 * 3600000   # « jardin : courges le long du mur »
NOTES = [{"t": T9 + 2 * 3600000, "recu": T9, "texte": "Arrosé le potager ce soir"},          # même moment
         {"t": T0 - 120 * 864e5, "recu": T0, "texte": "Les courges du voisin débordent sur le jardin"},   # même sens (mots)
         {"t": T0 - 100 * 864e5, "recu": T0, "texte": "Acheter du pain"},                     # ni l'un ni l'autre
         {"t": T0 + 20 * 864e5, "recu": T0, "texte": "Semer les potirons en avril"}]          # même sens (vecteurs), aucun mot commun
CORPS = "\n".join([json.dumps({"format": "florilege-corps-1"})] + [
    json.dumps({"uuid": c["uuid"], "tours": [["personne", c["titre"]], ["ia", c["titre"] + " : une réponse inventée, avec des courges plantées au sud en mai [1]." if c["uuid"] == "u009" else c["titre"] + " : une réponse inventée.",
        [[1, "Guide des courges", "https://exemple.org/courges", "Planter au sud, en mai."]] if c["uuid"] == "u009" else []]]})
    for c in CONVS])


def demande(messages):
    """Le message de la personne, ou le retour de Florilège, au bout de la liste."""
    dernier = messages[-1]["content"]
    if "[Message de la personne]\n" in dernier:
        return "personne", dernier.split("[Message de la personne]\n", 1)[1], dernier
    return "florilege", dernier, dernier


def ids_des_resultats(texte, sorte="conversation"):
    return re.findall(r"^- ([a-z][0-9a-z-]+) \| " + sorte, texte, re.M)


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    recus = []   # tout ce que Flora a reçu
    trouvee = []  # la carte des courges, trouvée au premier message
    a_plier = []  # les identifiants (de la scène) des deux cartes que Flora pliera

    async def chat(route):
        d = json.loads(route.request.post_data)
        msgs = d["messages"]
        recus.append(msgs)
        qui, texte, brut = demande(msgs)
        hist = "\n".join(m["content"] for m in msgs if m["role"] != "system")   # pas les exemples du wiki
        # Florilège a déjà regardé dans la carte : la réponse vient tout de suite
        deja = brut.split("Florilège a déjà regardé dans sa carte pour toi :\n", 1)
        if qui == "personne" and len(deja) > 1:
            qui, texte = "florilege", re.sub(r"^(?!\(Florilège\) )", "(Florilège) ", deja[1].split("[Message de la personne]")[0])
        if qui == "personne":
            if texte.startswith("Où est"):
                rep = "Je regarde dans ta carte.\nACTION chercher {\"mots\": \"courges\"}"
            elif texte.startswith("Lis-la"):
                cible = re.findall(r'ACTION voler \{"id": ?"([^"]+)"\}', hist)[-1]
                rep = f'ACTION lire {{"id": "{cible}"}}'
            elif texte.startswith("Montre ce que je regarde"):
                vis = re.findall(r"^- ([a-z][0-9a-z-]+) \| ", brut.split("Cartes visibles", 1)[1], re.M)[:3]
                rep = f"Je les entoure.\nACTION montrer {json.dumps({'ids': vis})}"
            elif texte.startswith("Fais venir"):
                rep = 'ACTION chercher {"mots": "jardin"}'
            elif texte.startswith("Range"):
                rep = "Je les renvoie.\nACTION disperser {}"
            elif texte.startswith("Qu'est-ce que je faisais"):
                cible = trouvee[0]
                rep = f'ACTION ailleurs {{"id": "{cible}"}}'
            elif texte.startswith("Traduis le passage entouré"):
                rep = "Squash along the wall."
            elif texte.startswith("Avance-la"):
                cible = trouvee[0]
                rep = f'Je l\'avance.\nACTION avancer {{"ids": ["{cible}"]}}'
            elif texte.startswith("Rapproche"):
                rep = f'Je plie le temps entre elles.\nACTION plier {json.dumps({"ids": a_plier})}'
            elif texte.startswith("Défais les plis"):
                rep = "Je les défais.\nACTION deplier {}"
            elif texte.startswith("Montre-moi le 15"):
                rep = 'Voici ce jour-là.\nACTION cadrer {"debut": "2023-11-15", "fin": "2023-11-16"}'
            else:
                rep = "D'accord."
        else:
            if "chercher « courges »" in texte:
                i = ids_des_resultats(texte)[0]
                trouvee.append(i)
                rep = f"J'ai trouvé « jardin : courges le long du mur ». J'y vais ?\nACTION voler {{\"id\": \"{i}\"}}"
            elif "chercher « jardin »" in texte:
                ids = ids_des_resultats(texte)[:4]
                rep = f"Voici tes conversations de jardin.\nACTION rassembler {json.dumps({'ids': ids})}"
            elif texte.startswith("(Florilège) ailleurs"):
                rep = "Ce soir-là, tu as arrosé le potager."
            elif texte.startswith("(Florilège) periode du 2023-11-15"):
                rep = 'Voici ce jour-là.\nACTION cadrer {"debut": "2023-11-15", "fin": "2023-11-16"}'
            elif texte.startswith("(Florilège) lire :"):
                rep = "Tu y parlais de courges plantées au sud, en mai."
            else:
                rep = "Bien."
        await route.fulfill(json={"choices": [{"message": {"content": rep}}]})

    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        await ctx.route("https://openrouter.ai/api/v1/chat/completions", chat)

        # de faux vecteurs : un axe pour le potager (courges, potirons), un autre pour le reste
        def axe(t):
            v = [0.0] * 256
            v[0 if re.search(r"courges|potirons", t) else 1] = 1.0
            return v

        async def emb(route):
            d = json.loads(route.request.post_data)
            await route.fulfill(json={"model": d["model"], "usage": {"prompt_tokens": 10},
                                      "data": [{"index": i, "embedding": axe(t)} for i, t in enumerate(d["input"])]})
        await ctx.route("https://openrouter.ai/api/v1/embeddings", emb)
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_timeout(2000)
        await pg.evaluate("""async f => { const c = await import('./conversations.js?v=20261203-0500'); return c.ranger(f, 'essai.json'); }""", FICHIER)
        await pg.evaluate("""async t => { const c = await import('./corps.js?v=20261205-2000'); return c.ranger(new Blob([t])); }""", CORPS)
        await pg.evaluate("localStorage.setItem('florilege-flora-cle-openrouter', 'sk-or-v1-essai'); localStorage.removeItem('florilege-flora-bulle-fil'); localStorage.removeItem('florilege-flora-conversation')")
        await pg.evaluate("n => localStorage.setItem('florilege-ecrits-v1', JSON.stringify(n))", NOTES)
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit&conversations=1")
        await pg.wait_for_timeout(3000)
        await pg.evaluate("__essai.lenteur(0.08)")   # les venues, en accéléré

        async def dire(texte, attendre_proposition=True):
            if not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"):
                await pg.click("#flora")
                await pg.wait_for_timeout(250)
            n = await pg.evaluate("document.querySelectorAll('.flora-bulle-fil > li.proposition').length")
            await pg.fill("#texte", texte)
            await pg.click("#poser")
            if attendre_proposition:
                await pg.wait_for_function("n => document.querySelectorAll('.flora-bulle-fil > li.proposition').length > n", arg=n, timeout=8000)
                return await pg.evaluate("[...document.querySelectorAll('.flora-bulle-fil > li.proposition')].at(-1).dataset.id")
            await pg.wait_for_timeout(1200)

        async def accepter(pid):
            await pg.click(f"li.proposition[data-id='{pid}'] button[data-choix=accepte]")

        # ── « où est… » : chercher (sans accord), puis voler (accepté) ──
        pid = await dire("Où est ma conversation sur les courges ?")
        fil = await pg.eval_on_selector_all(".flora-bulle-fil > li", "l => l.map(x => x.textContent)")
        assert any("Je cherche « courges » dans ta carte : 2 trouvées" in f for f in fil), fil
        assert any("Aller voir « jardin : courges le long du mur »" in f for f in fil), fil
        # ce que Flora a reçu : ce qu'on regarde, puis les résultats de sa recherche
        premier = recus[0][-1]["content"]
        assert "La personne regarde du" in premier and "Cartes visibles (id | type | date | titre" in premier, premier[:800]
        assert "Sa carte compte" in premier
        assert 'ACTION chercher {"mots"' in recus[0][0]["content"], "les consignes disent les lectures"
        assert "chercher « courges » : 2 cartes" in premier, premier
        assert len(recus) == 1, "cherché d'avance : une seule demande à l'IA"
        await pg.screenshot(path=str(SORTIE / "1-proposition-voler.png"))
        await accepter(pid)
        await pg.wait_for_timeout(300)
        assert not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"), "la bulle se referme : on regarde l'espace"
        await pg.wait_for_function("id => /Fait\\./.test(document.querySelector(`li.proposition[data-id='${id}']`).textContent)", arg=pid, timeout=8000)
        await pg.wait_for_timeout(200)
        u9 = await pg.evaluate("__essai.conversations().find(c => c.uuid === 'u009')")
        r = await pg.evaluate("i => __essai.rect(i)", u9["i"])
        assert r and r["h"] > 860 * 0.35 and abs(r["x"] + r["w"] / 2 - 206) < 80, r
        anneaux = await pg.evaluate("[...document.querySelectorAll('.flora-montre')].filter(d => d.style.display === 'block').length")
        assert anneaux == 1, anneaux
        await pg.screenshot(path=str(SORTIE / "2-vole-entouree.png"))

        # ── « lis-la » : la conversation entière arrive à Flora ──
        await dire("Lis-la et dis-moi ce que j'y disais.", attendre_proposition=False)
        await pg.wait_for_function("[...document.querySelectorAll('.flora-bulle-fil > li')].some(l => /courges plantées au sud/.test(l.textContent))", timeout=8000)
        lu = recus[-1][-1]["content"]
        assert "lire : " in lu and "une réponse inventée, avec des courges plantées au sud en mai" in lu and "## ia" in lu, lu[:600]
        fil = await pg.eval_on_selector_all(".flora-bulle-fil > li", "l => l.map(x => x.textContent)")
        assert any("Je lis « jardin : courges le long du mur »" in f for f in fil), fil

        # ── le lasso, « Photos, TikTok, notes » : hors des conversations, le même moment et le même sens ──
        await pg.wait_for_function("i => __essai.fenetres().some(f => f.i === i && f.tours > 0)", arg=u9["i"], timeout=10000)
        notes = {n["texte"]: n["i"] for n in await pg.evaluate("__essai.notes()")}
        await pg.evaluate("([i, t]) => __essai.lasso(i, 0, t)", [u9["i"], "jardin : courges le long du mur"])
        await pg.wait_for_timeout(300)
        boutons = await pg.eval_on_selector_all(".flora-bulle-fil > li:last-child button", "l => l.map(b => b.textContent)")
        assert boutons == ["Appeler les sœurs", "Photos, TikTok, notes", "Planter", "Demander à Flora", "⋯"], boutons
        await pg.click(".flora-bulle-fil > li:last-child button[data-choix=ailleurs]")
        await pg.wait_for_function("__essai.ballet().mobiles.length >= 2", timeout=8000)
        venues = set(await pg.evaluate("__essai.ballet().mobiles"))
        assert notes["Arrosé le potager ce soir"] in venues, "le même moment"
        assert notes["Les courges du voisin débordent sur le jardin"] in venues, "le même sens, par les mots"
        assert notes["Acheter du pain"] not in venues
        assert not any(c["i"] in venues for c in await pg.evaluate("__essai.conversations()")), "rien que hors des conversations"
        fil = await pg.eval_on_selector_all(".flora-bulle-fil > li", "l => l.map(x => x.textContent)")
        dit = next(f for f in fil if "Du même moment" in f)
        assert "Du même moment (autour du 13 novembre 2023)" in dit and "1 note" in dit and "Du même sens (par les mots" in dit, dit
        assert any("Je cherche hors des conversations." in f for f in fil), fil
        await pg.wait_for_function("!__essai.regard().actif", timeout=10000)   # la vue est allée les chercher, puis revenue
        await pg.wait_for_timeout(500)
        await pg.screenshot(path=str(SORTIE / "2b-ailleurs.png"))
        await pg.evaluate("__essai.finirAppel()")
        await pg.wait_for_function("__essai.ballet().mobiles.length === 0", timeout=10000)

        # ── la première fois, au fil du temps : par les mots (pas encore de vecteurs) ──
        async def lasso_plus(choix):
            # revenir à la conversation, sa fenêtre ouverte, pour l'entourer
            await pg.evaluate("i => __essai.cadrer(i, 0.55)", u9["i"])
            await pg.wait_for_function("i => __essai.fenetres().some(f => f.i === i && f.tours > 0)", arg=u9["i"], timeout=10000)
            await pg.evaluate("([i, t]) => __essai.lasso(i, 0, t)", [u9["i"], "jardin : courges le long du mur"])
            await pg.wait_for_timeout(300)
            await pg.click(".flora-bulle-fil > li:last-child button[data-choix=plus]")
            plus = await pg.eval_on_selector_all(".flora-bulle-fil > li:last-child .plus button", "l => l.map(b => b.textContent)")
            assert plus == ["La première fois", "Au fil du temps", "Traduire", "Au verso", "Copier", "Avancer", "Reculer", "Effacer la conversation"], plus
            n = await pg.evaluate("document.querySelectorAll('.flora-bulle-fil > li').length")
            await pg.click(f".flora-bulle-fil > li:last-child button[data-choix={choix}]")
            await pg.wait_for_function("n => [...document.querySelectorAll('.flora-bulle-fil > li')].slice(n).some(l => /Tu en parlais déjà|première fois|Cette idée revient|nulle part/.test(l.textContent))", arg=n, timeout=8000)
            return [x for x in await pg.eval_on_selector_all(".flora-bulle-fil > li", "l => l.map(x => x.textContent)") if re.search("Tu en parlais déjà|première fois :|Cette idée revient|nulle part", x)][-1]
        dit = await lasso_plus("premiere")
        assert "Tu en parlais déjà le 13 juillet 2023, dans la note « Les courges du voisin débordent sur le jardin » (par les mots" in dit, dit
        await pg.wait_for_timeout(3500)
        r = await pg.evaluate("i => __essai.rect(i)", notes["Les courges du voisin débordent sur le jardin"])
        assert r and abs(r["y"] + r["h"] / 2 - 430) < 120 and r["h"] > 150, r
        dit = await lasso_plus("frise")
        assert re.search(r"Cette idée revient \d+ fois, du 13 juillet 2023 au ", dit) and "(celle-ci)" in dit and "la note « Les courges du voisin" in dit, dit
        await pg.wait_for_timeout(3500)
        anneaux = await pg.evaluate("[...document.querySelectorAll('.flora-montre')].filter(d => d.style.display === 'block').length")
        assert anneaux >= 3, anneaux
        await pg.screenshot(path=str(SORTIE / "2c-frise-mots.png"))

        # ── la même chose, avec les vecteurs : le sens d'abord, plus les mots ──
        await pg.evaluate("""async notes => {
          const v = await import('./vecteurs.js?v=20261205-2000'), e = await import('./vecteurs-elements.js?v=20261209-7');
          await v.magasinTelephone().ecrireMeta({ modele: 'qwen/qwen3-embedding-8b', n: 30 });
          const vec = k => { const a = new Float32Array(256); a[k] = 1; return a; };
          const sens = t => /potirons|potager/.test(t) ? 0 : 1;   // les courges du voisin : un autre sens, malgré les mots
          await e.magasinElements('ecrit').ecrire(notes.map(n => [e.cleEcrit(e.texteEcrit(n.texte, '')), vec(sens(n.texte)), e.empreinte(n.texte)]));
          // les passages des conversations : trois d'entre elles parlent du potager (la 3, la 9, la 21), au tour 1
          const conv = k => ['u003', 'u009', 'u021'].includes('u' + String(k).padStart(3, '0')) ? 0 : 1;
          await v.magasinTelephone().ecrire(Array.from({ length: 30 }, (_, k) => {
            const x = vec(conv(k));
            return ['u' + String(k).padStart(3, '0'), x, v.serrer([x], [{ tour: 1, part: 0 }])];
          }));
        }""", NOTES)
        await pg.evaluate("i => __essai.cadrer(i, 0.55)", u9["i"])
        await pg.wait_for_function("i => __essai.fenetres().some(f => f.i === i && f.tours > 0)", arg=u9["i"], timeout=10000)
        await pg.evaluate("([i, t]) => __essai.lasso(i, 0, t)", [u9["i"], "jardin : courges le long du mur"])
        await pg.wait_for_timeout(300)
        await pg.click(".flora-bulle-fil > li:last-child button[data-choix=ailleurs]")
        await pg.wait_for_function("__essai.ballet().mobiles.length >= 2", timeout=8000)
        venues = set(await pg.evaluate("__essai.ballet().mobiles"))
        assert notes["Semer les potirons en avril"] in venues, "le même sens, sans un mot commun"
        assert notes["Les courges du voisin débordent sur le jardin"] not in venues, "les mots seuls ne suffisent plus"
        assert notes["Arrosé le potager ce soir"] in venues and notes["Acheter du pain"] not in venues
        fil = await pg.eval_on_selector_all(".flora-bulle-fil > li", "l => l.map(x => x.textContent)")
        dit = [f for f in fil if "Du même moment" in f][-1]
        assert "Du même sens : 1 note." in dit, dit
        await pg.wait_for_function("!__essai.regard().actif", timeout=10000)
        await pg.evaluate("__essai.finirAppel()")
        await pg.wait_for_function("__essai.ballet().mobiles.length === 0", timeout=10000)

        # ── la première fois, au fil du temps : par le sens ──
        u3 = await pg.evaluate("__essai.conversations().find(c => c.uuid === 'u003')")
        dit = await lasso_plus("premiere")
        assert "Tu en parlais déjà le 11 novembre 2023, dans la conversation « jardin : question 3 »." in dit, dit
        await pg.wait_for_function("i => __essai.fenetres().some(f => f.i === i && f.tours > 0)", arg=u3["i"], timeout=10000)
        await pg.wait_for_timeout(800)
        f3 = next(f for f in await pg.evaluate("__essai.fenetres()") if f["i"] == u3["i"])
        assert f3["visee"] == 1, f3   # la fenêtre s'ouvre sur le passage qui résonne
        await pg.screenshot(path=str(SORTIE / "2d-premiere-fois.png"))
        dit = await lasso_plus("frise")
        assert "Cette idée revient 5 fois, du 11 novembre 2023 au 30 novembre 2023. Je les entoure :" in dit, dit
        lignes = [l for l in dit.split("· ")[1:]]
        assert [l.split(" : ")[0] for l in lignes] == ["11 novembre 2023", "13 novembre 2023", "13 novembre 2023", "16 novembre 2023", "30 novembre 2023"], lignes
        assert "(celle-ci)" in lignes[1] and "Arrosé le potager" in lignes[2] and "Semer les potirons" in lignes[4], lignes
        await pg.wait_for_timeout(3500)
        await pg.screenshot(path=str(SORTIE / "2e-frise-sens.png"))

        # ── « qu'est-ce que je faisais à ce moment-là ? » : Flora regarde ailleurs elle-même ──
        await dire("Qu'est-ce que je faisais à ce moment-là ?", attendre_proposition=False)
        await pg.wait_for_function("[...document.querySelectorAll('.flora-bulle-fil > li')].some(l => /tu as arrosé le potager/.test(l.textContent))", timeout=8000)
        vu = recus[-1][-1]["content"]
        assert vu.startswith("(Florilège) ailleurs ") and "Du même moment (trois jours autour) :\n- n" in vu and "Arrosé le potager ce soir" in vu, vu[:800]
        assert "Semer les potirons" in vu.split("Du même sens", 1)[1] and "Du même sens, par le sens" in vu, vu

        # ── le lasso, derrière ⋯ : traduire, copier, au verso ──
        async def entourer_puis(choix):
            await pg.evaluate("i => __essai.cadrer(i, 0.55)", u9["i"])
            await pg.wait_for_function("i => __essai.fenetres().some(f => f.i === i && f.tours > 0)", arg=u9["i"], timeout=10000)
            await pg.evaluate("([i, t]) => __essai.lasso(i, 0, t)", [u9["i"], "jardin : courges le long du mur"])
            await pg.wait_for_timeout(300)
            await pg.click(".flora-bulle-fil > li:last-child button[data-choix=plus]")
            await pg.click(f".flora-bulle-fil > li:last-child button[data-choix={choix}]")
        await entourer_puis("traduire")
        await pg.wait_for_function("[...document.querySelectorAll('.flora-bulle-fil > li')].some(l => /Squash along the wall/.test(l.textContent))", timeout=8000)
        trad = recus[-1][-1]["content"]
        assert "Traduis le passage entouré : en français, ou en anglais s'il est déjà en français." in trad, trad[-400:]
        assert "(Florilège)" in trad and "Texte :\njardin : courges le long du mur" in trad, trad[-900:]
        await pg.evaluate("navigator.clipboard.writeText = t => { window.__copie = t; return Promise.resolve(); }")
        await entourer_puis("copier")
        await pg.wait_for_timeout(200)
        copie = await pg.evaluate("window.__copie")
        assert copie.startswith("« jardin : courges le long du mur »\n— jardin : courges le long du mur, 13 novembre 2023"), copie
        await entourer_puis("verso")
        await pg.wait_for_function("Math.abs(__essai.vue().tour - Math.PI) < 1e-3", timeout=8000)
        await pg.wait_for_timeout(600)
        versos = await pg.evaluate("JSON.parse(localStorage.getItem('florilege-versos-v1') || '{}')")
        assert any(v["texte"].startswith("« jardin : courges le long du mur »") for v in versos.values()), versos
        champ = await pg.evaluate("(() => { const z = document.activeElement; return z && z.tagName === 'TEXTAREA' && z.closest('.verso') ? z.value : null; })()")
        assert champ and champ.startswith("« jardin : courges le long du mur »"), champ
        await pg.screenshot(path=str(SORTIE / "2f-au-verso.png"))
        await pg.evaluate("document.activeElement.blur(); __essai.regarder(0, 0)")
        await pg.wait_for_timeout(500)

        # ── un vrai lasso, tracé au doigt autour du renvoi [1] : Références (1) ──
        await pg.evaluate("i => __essai.cadrer(i, 0.55)", u9["i"])
        await pg.wait_for_function("i => __essai.fenetres().some(f => f.i === i && f.tours > 0)", arg=u9["i"], timeout=10000)
        await pg.wait_for_function("document.querySelector('.fenetre .renvoi') && document.querySelector('.fenetre .renvoi').getBoundingClientRect().width > 0", timeout=8000)
        await pg.wait_for_timeout(800)
        if await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"):
            await pg.click("#flora")
        rv = await pg.evaluate("document.querySelector('.fenetre .renvoi').getBoundingClientRect().toJSON()")
        tete = await pg.evaluate("document.getElementById('flora').getBoundingClientRect().toJSON()")
        cx, cy = rv["x"] + rv["width"] / 2, rv["y"] + rv["height"] / 2
        boucle = [(cx + 14, cy - 12), (cx - 110, cy - 12), (cx - 110, cy + 12), (cx + 14, cy + 12), (cx + 14, cy - 12)]
        await pg.mouse.move(tete["x"] + tete["width"] / 2, tete["y"] + tete["height"] / 2)
        await pg.mouse.down()
        await pg.wait_for_timeout(900)
        for (x, y) in boucle:
            await pg.mouse.move(x, y, steps=8)
        await pg.mouse.up()
        await pg.wait_for_timeout(400)
        carte = await pg.eval_on_selector(".flora-bulle-fil > li:last-child", "l => l.textContent")
        assert "Tu as entouré" in carte and "« en mai »" in carte, carte   # sans le numéro du renvoi
        await pg.click(".flora-bulle-fil > li:last-child button[data-choix=plus]")
        rangee = await pg.eval_on_selector_all(".flora-bulle-fil > li:last-child .plus button", "l => l.map(b => b.textContent)")
        assert rangee == ["La première fois", "Au fil du temps", "Traduire", "Au verso", "Copier", "Avancer", "Reculer", "Références (1)", "Effacer la conversation"], rangee
        await ctx.route("https://exemple.org/**", lambda r: r.fulfill(body="<title>Guide</title>courges", content_type="text/html"))
        pages = []
        ctx.on("page", lambda pp: pages.append(pp))
        await pg.click(".flora-bulle-fil > li:last-child button[data-choix=refs]")
        await pg.wait_for_timeout(1500)
        assert len(pages) == 1 and pages[0].url == "https://exemple.org/courges", [x.url for x in pages]   # une seule : elle s'ouvre
        await pages[0].close()
        lien = await pg.eval_on_selector_all(".flora-bulle-fil li a[href='https://exemple.org/courges']", "l => l.map(a => a.textContent)")
        assert lien == ["Guide des courges"], lien
        await pg.screenshot(path=str(SORTIE / "2g-references.png"))

        # ── derrière ⋯ : avancer, reculer (gardé, comme au geste) ──
        p0 = await pg.evaluate("i => __essai.profondeur(i) || 0", u9["i"])
        e0 = await pg.evaluate("i => __essai.echelle(i)", u9["i"])
        await entourer_puis("avancer")
        await pg.wait_for_timeout(200)
        p1 = await pg.evaluate("i => __essai.profondeur(i) || 0", u9["i"])
        assert abs(p1 - p0 - 1.5) < 1e-6, (p0, p1)
        assert await pg.evaluate("i => __essai.echelle(i)", u9["i"]) > e0 * 1.05, "elle grandit"
        assert abs(sum(await pg.evaluate("Object.values(__essai.gardees())")) - p1) < 1e-3, "gardée"
        assert await pg.evaluate("document.getElementById('bulle').classList.contains('visible')"), "la bulle reste : on voit la carte avancer"
        await entourer_puis("reculer")
        await pg.wait_for_timeout(200)
        assert abs((await pg.evaluate("i => __essai.profondeur(i) || 0", u9["i"])) - p0) < 1e-6
        assert await pg.evaluate("Object.keys(__essai.gardees()).length") == 0, "revenue à zéro, plus rien à garder"
        for _ in range(8):   # tout au fond : elle s'arrête, et Flora le dit
            await entourer_puis("reculer")
            await pg.wait_for_timeout(100)
        fil = await pg.eval_on_selector_all(".flora-bulle-fil > li", "l => l.map(x => x.textContent)")
        assert any("Elle est déjà tout au fond." in f for f in fil), fil[-3:]
        await entourer_puis("avancer")   # rien de gardé ne doit gêner la suite : on remet à zéro
        await pg.evaluate("i => { __essai.reglerProfondeur(i, 0); __essai.garderProfondeurs(); }", u9["i"])

        # ── deux lassos dans deux conversations éloignées : « Plier jusqu'à… » ──
        convs = await pg.evaluate("__essai.conversations()")
        c0 = next(c for c in convs if c["uuid"] == "u000")
        c29 = next(c for c in convs if c["uuid"] == "u029")
        async def entourer(c, texte):
            await pg.evaluate("i => __essai.cadrer(i, 0.55)", c["i"])
            await pg.wait_for_function("i => __essai.fenetres().some(f => f.i === i && f.tours > 0)", arg=c["i"], timeout=10000)
            await pg.evaluate("([i, t]) => __essai.lasso(i, 0, t)", [c["i"], texte])
            await pg.wait_for_timeout(300)
        await entourer(c0, "jardin : question 0")
        await entourer(c29, "voyage : question 29")
        await pg.click(".flora-bulle-fil > li:last-child button[data-choix=plus]")
        rangee = await pg.eval_on_selector_all(".flora-bulle-fil > li:last-child .plus button", "l => l.map(b => b.textContent)")
        assert rangee[-2:] == ["Plier jusqu'à « jardin : question 0 »", "Effacer la conversation"], rangee
        ecart0 = abs((await pg.evaluate("i => __essai.spica(i)", c29["i"]))["y"] - (await pg.evaluate("i => __essai.spica(i)", c0["i"]))["y"])
        await pg.click(".flora-bulle-fil > li:last-child button[data-choix=plier]")
        await pg.wait_for_timeout(2500)
        plis = await pg.evaluate("__essai.plis()")
        assert len(plis) == 1 and plis[0]["angle"] > 0.3, plis
        assert c0["t"] < plis[0]["tb"] < plis[0]["ta"] < c29["t"], (plis, c0["t"], c29["t"])
        ecart1 = abs((await pg.evaluate("i => __essai.spica(i)", c29["i"]))["y"] - (await pg.evaluate("i => __essai.spica(i)", c0["i"]))["y"])
        assert ecart1 < ecart0 * 0.75, (ecart0, ecart1)
        assert await pg.evaluate("__essai.appel()") is None, "plier n'appelle pas les sœurs"
        assert await pg.evaluate("__essai.ordreIntact()"), "le temps reste dans l'ordre"
        for c in (c0, c29):
            r = await pg.evaluate("i => __essai.rect(i)", c["i"])
            assert r and r["y"] > -r["h"] and r["y"] < 860 and r["h"] > 20, ("les deux à l'écran", c["uuid"], r)
        fil = await pg.eval_on_selector_all(".flora-bulle-fil > li", "l => l.map(x => x.textContent)")
        assert any("Le temps est plié entre le 10 novembre 2023 et le 18 novembre 2023" in f for f in fil), fil[-3:]
        assert len(json.loads(await pg.evaluate("localStorage.getItem('florilege-plis-v1')")).popitem()[1]) == 1, "gardé"
        await pg.screenshot(path=str(SORTIE / "2h-plie.png"))

        # ── « fais venir… » : chercher, puis rassembler ; « range » : disperser ──
        pid = await dire("Fais venir mes conversations de jardin")
        assert "Rassembler près de toi 4 éléments" in await pg.text_content(f"li.proposition[data-id='{pid}']")
        await accepter(pid)
        await pg.wait_for_function("__essai.ballet().mobiles.length >= 3", timeout=8000)
        await pg.wait_for_timeout(2500)
        await pg.screenshot(path=str(SORTIE / "3-rassemblees.png"))
        assert await pg.evaluate("__essai.appel() !== null"), "deux touchers dans le vide les renverront"
        pid = await dire("Range tout")
        await accepter(pid)
        await pg.wait_for_function("__essai.ballet().mobiles.length === 0", timeout=10000)
        assert await pg.evaluate("__essai.appel()") is None

        # ── Flora défait les plis, plie elle-même entre deux cartes, avance une carte ──
        pid = await dire("Défais les plis")
        assert "Défaire les plis du temps" in await pg.text_content(f"li.proposition[data-id='{pid}']")
        await accepter(pid)
        await pg.wait_for_timeout(600)
        assert await pg.evaluate("__essai.plis().length") == 0
        a_plier[:] = await pg.evaluate("""async is => { const c = await import('./flora-contrat.js'); return is.map(i => c.laScene().idDe(i)); }""", [c0["i"], c29["i"]])
        pid = await dire("Rapproche la première et la dernière")
        assert "Plier le temps entre « jardin" in await pg.text_content(f"li.proposition[data-id='{pid}']")
        await accepter(pid)
        await pg.wait_for_function("__essai.plis().length === 1", timeout=8000)
        await pg.wait_for_timeout(2200)
        assert (await pg.evaluate("__essai.plis()"))[0]["angle"] > 0.3
        pid = await dire("Défais les plis")
        await accepter(pid)
        await pg.wait_for_timeout(600)
        pid = await dire("Avance-la")
        assert "Avancer « jardin : courges le long du mur »" in await pg.text_content(f"li.proposition[data-id='{pid}']")
        await accepter(pid)
        await pg.wait_for_function("i => Math.abs((__essai.profondeur(i) || 0) - 1.5) < 1e-6", arg=u9["i"], timeout=8000)
        await pg.evaluate("i => { __essai.reglerProfondeur(i, 0); __essai.garderProfondeurs(); }", u9["i"])

        # ── « montre-moi le 15 novembre 2023 » : la vue cadre ce jour ──
        pid = await dire("Montre-moi le 15 novembre 2023")
        await accepter(pid)
        await pg.wait_for_timeout(4000)
        t = await pg.evaluate("__essai.tVue()")
        jour = datetime.fromtimestamp(t / 1000)
        assert jour.date().isoformat() in ("2023-11-15", "2023-11-16"), jour
        await pg.screenshot(path=str(SORTIE / "4-cadre.png"))

        # ── « montre ce que je regarde » : trois cartes entourées, sans bouger la vue ──
        vue0 = await pg.evaluate("__essai.vue()")
        pid = await dire("Montre ce que je regarde")
        await accepter(pid)
        await pg.wait_for_timeout(600)
        anneaux = await pg.evaluate("[...document.querySelectorAll('.flora-montre')].filter(d => d.style.display === 'block').length")
        if anneaux < 2:
            ctx_vis = recus[-1][-1]["content"].split("Cartes visibles", 1)[1][:900]
            fil = await pg.eval_on_selector_all(".flora-bulle-fil > li", "l => l.slice(-3).map(x => x.textContent)")
            rects = await pg.evaluate("[...document.querySelectorAll('.flora-montre')].map(d => d.style.cssText)")
            print(ctx_vis, fil, rects, sep="\n")
        assert anneaux >= 2, anneaux
        vue1 = await pg.evaluate("__essai.vue()")
        assert abs(vue1["y"] - vue0["y"]) < 1e-6 and abs(vue1["dist"] - vue0["dist"]) < 1e-6, "montrer ne bouge pas la vue"
        await pg.screenshot(path=str(SORTIE / "5-montrees.png"))

        # la mémoire de Flora garde ses recherches, en court
        tours = await pg.evaluate("JSON.parse(localStorage.getItem('florilege-flora-conversation')).tours.map(t => t.content)")
        assert any(re.search(r"periode du 2023-11-15 au 2023-11-15 : 3 cartes ; c[0-9a-z-]+ « musique", t) for t in tours), tours

        # ── lasso, ⋯, « Effacer la conversation » : Flora demande, puis elle va dans la corbeille ──
        u9 = await pg.evaluate("__essai.conversations().find(c => c.uuid === 'u009')")
        await pg.evaluate("i => __essai.cadrer(i, 0.55)", u9["i"])
        await pg.wait_for_function("i => __essai.fenetres().some(f => f.i === i && f.tours > 0)", arg=u9["i"], timeout=10000)
        await pg.evaluate("([i, t]) => __essai.lasso(i, 0, t)", [u9["i"], "jardin : courges le long du mur"])
        await pg.wait_for_timeout(300)
        await pg.click(".flora-bulle-fil > li:last-child button[data-choix=plus]")
        await pg.click(".flora-bulle-fil > li:last-child .plus button[data-choix=effacer]")
        await pg.wait_for_timeout(300)
        carte = await pg.eval_on_selector_all(".flora-bulle-fil > li", "l => l.at(-1).textContent")
        assert "Tu as entouré une carte" in carte and "conversation" in carte and "jardin : courges" in carte, carte
        uuid = u9["uuid"]
        await pg.click(".flora-bulle-fil > li:last-child button[data-choix=effacer]")
        await pg.wait_for_timeout(800)
        assert not any(c["uuid"] == uuid for c in await pg.evaluate("__essai.conversations()")), "la conversation est restée"
        assert len(await pg.evaluate("__essai.corbeille()")) == 1
        await b.close()
    print("Flora dans l'espace (navigateur) : elle voit, cherche, lit, emmène, entoure, rassemble, renvoie, cadre : bon")


def main():
    s = servir()
    try:
        asyncio.run(essai(s.server_address[1]))
    finally:
        s.shutdown()


if __name__ == "__main__":
    main()
