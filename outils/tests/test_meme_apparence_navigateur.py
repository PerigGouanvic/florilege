#!/usr/bin/env python3
"""Une carte écrite a la même apparence de loin et de près (Perig, 25 déc.).

Pose dans le petit jeu des cartes inventées : un rendez-vous d'agenda avec des adresses
longues, une session tenue ailleurs, une note mise en forme, une note trop longue, une
fleur. De près, chaque ligne de la page vivante est comparée à la même ligne de la carte
peinte : même texte, même taille, même place, même largeur. Captures côte à côte
(à gauche la carte, à droite la page) dans /tmp/meme-apparence/.

Usage : python3 outils/tests/test_meme_apparence_navigateur.py [chemin de Chrome]
"""

import asyncio
import base64
import sys
import time
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/meme-apparence")
H = 3600_000
RICHE = ("## Un titre inventé\nUne **idée** posée, avec *douceur* et `code`.\n\n- un premier point assez long pour passer à la ligne\n"
         "- un second, [avec un lien](https://exemple.org/page)\n\n1. d'abord\n2. ensuite\n\n> une citation inventée, qui passe aussi à la ligne\n\n---\nFin, ~~barré~~.")
AGENDA = ("Objectif du jour : 140 mots, sur 538. Pour noter où tu en es : ajoute au titre le mot « fait » suivi des mots faits.\n\n"
          "• Utiliser le texte pré-traduit avec prudence ; vérifier l'exactitude !\n• Consulter https://exemple.org/multiterm et les ressources.\n\n"
          "Courriel :\nhttps://courriel.exemple.org/mail/u/0/#all/1a2b3c4d5e6f7a8b\nDossier :\nhttps://dossiers.exemple.org/drive/folders/1abCDefGHijKLmnOPqrSTuvWXyz-ZW")

# les lignes de la page vivante, telles que le navigateur les a coupées (en largeurs de carte)
LIGNES = """() => { const p = document.getElementById('page'), lg = p.querySelector('.legende'), r = p.getBoundingClientRect(), out = [];
  const tw = document.createTreeWalker(lg, NodeFilter.SHOW_TEXT); let n;
  while ((n = tw.nextNode())) for (let k = 0; k < n.data.length; k++) {
    const g = document.createRange(); g.setStart(n, k); g.setEnd(n, k + 1);
    const q = g.getClientRects(), c = q[q.length - 1]; if (!c) continue;
    const d = out[out.length - 1], ym = c.top + c.height / 2;
    if (!d || Math.abs(d.ym - ym) > c.height * 0.45) out.push({ t: n.data[k], ym, x0: c.left, x1: c.right });
    else { d.t += n.data[k]; if (n.data[k].trim()) d.x1 = c.right; }
  }
  return out.map(o => ({ t: o.t.trim(), x: (o.x0 - r.left) / r.width, l: (o.x1 - o.x0) / r.width, y: (o.ym - r.top) / r.width })); }"""


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=2, has_touch=True)
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/galerie.html")   # la même origine : on pose les cartes avant d'ouvrir
        m = int(time.time() * 1000)
        tete = "🌸 Fleur · " + time.strftime('%Y-%m-%d %H:%M', time.localtime((m - 14 * H) / 1000))
        await pg.evaluate("g => { for (const [k, v] of Object.entries(g)) localStorage.setItem(k, JSON.stringify(v)); }", {
            "florilege-ecrits-v1": [
                {"t": m - 11 * H, "recu": m, "texte": RICHE},
                {"t": m - 13 * H, "recu": m, "texte": "Note longue. " + "Une phrase inventée pour remplir la carte, assez longue pour qu'elle déborde. " * 40},
                {"t": m - 14 * H, "recu": m, "texte": tete + "\n" + RICHE}],
            "florilege-agenda-v1": {"evenements": [{"id": "1-a", "titre": "✍️ Notice [ABC] · objectif_140 mots", "debut": m - 5 * H, "fin": m - 4 * H,
                "lieu": "", "invites": [], "agenda": "P", "agendaId": 4, "description": AGENDA}], "choisis": [4], "ecartes": [], "lu": m},
            "florilege-sessions-v1": {"sessions": {"claude:x": {"cle": "claude:x", "service": "Claude", "id": "x", "adresse": "https://claude.ai/chat/x",
                "titre": "", "navigateurs": ["Chrome"], "visites": [[m - 7 * H, m - 7 * H]]}}, "ecartees": [], "notifs": [], "sansId": []}})
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_timeout(2500)
        await pg.add_style_tag(content="#proposition, #bulle, #flora { display: none !important }")
        cartes = {"agenda": (await pg.evaluate("__essai.agenda()"))[0]["i"], "session": (await pg.evaluate("__essai.sessions()"))[0]["i"]}
        for n in await pg.evaluate("__essai.notes()"):
            if n["fleur"]:
                cartes["fleur"] = n["i"]
            elif n["texte"].startswith("##"):
                cartes["note"] = n["i"]
            elif n["texte"].startswith("Note longue"):
                cartes["longue"] = n["i"]
        assert len(cartes) == 5, cartes

        for nom, i in cartes.items():
            await pg.evaluate(f"__essai.allerA({i})")
            await pg.wait_for_function("document.getElementById('page').classList.contains('visible')", timeout=8000)
            await pg.wait_for_timeout(500)
            pres = await pg.evaluate(LIGNES)
            loin = await pg.evaluate(f"__essai.composition({i})")
            w = await pg.evaluate("document.getElementById('page').getBoundingClientRect().width")
            fs = await pg.evaluate("parseFloat(document.querySelector('#page .legende').style.fontSize)")
            (SORTIE / f"{nom}-loin.png").write_bytes(base64.b64decode((await pg.evaluate(f"__essai.face({i}, {round(w * 2)})")).split(",")[1]))
            await pg.locator("#page").screenshot(path=str(SORTIE / f"{nom}-pres.png"))
            k = loin["k"]
            assert abs(fs / w - k) < 1e-3, (nom, "la taille du texte", fs / w, k)
            if loin["tient"]:
                assert len(pres) == len(loin["lignes"]), (nom, "le nombre de lignes", [x["t"] for x in pres], [x["t"] for x in loin["lignes"]])
            for a, c in zip(pres, loin["lignes"]):
                assert a["t"].replace(" ", "") == c["t"].replace(" ", ""), (nom, "une ligne coupée ailleurs", a["t"], c["t"])
                assert abs(a["y"] - c["y"] - c["h"] / 2) < 0.12 * k, (nom, "une ligne à une autre hauteur", a, c)
                assert abs(a["l"] - c["l"]) < 0.15 * k and abs(a["x"] - c["x"]) < 0.05 * k, (nom, "une ligne d'une autre largeur", a, c)
            assert "\\" not in "".join(x["t"] for x in pres), (nom, "une barre oblique visible")
        assert not erreurs, erreurs
        await b.close()
        print("même apparence de loin et de près (agenda, session, note, note longue, fleur) : bon")


if __name__ == "__main__":
    serveur = servir()
    asyncio.run(essai(serveur.server_address[1]))
