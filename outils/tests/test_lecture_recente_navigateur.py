#!/usr/bin/env python3
"""Le passé récent, lu par Flora (12 déc.), dans la page, sans réseau.

Des notes inventées, déposées ces derniers jours, en trois sujets (le potager,
la physique, le soccer) et trois égarées ; leurs vecteurs posés dans le
téléphone, un axe par sujet. On dit « lis le passé récent » à Flora : sa carte
dit trois amas et les égarées isolées ; un faux OpenRouter les nomme, la carte
se repeint. Toucher un amas : la bulle se ferme, la vue le cadre, ses cartes
s'entourent d'or. Plus fin, plus large : la carte se repeint. Copier l'analyse :
le texte pour la séance. Le bouton Voir › Passé récent ouvre la même lecture.
Captures dans /tmp/lecture-recente/.

Usage : python3 outils/tests/test_lecture_recente_navigateur.py [chemin de Chrome]
"""

import asyncio
import json
import sys
import time
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/lecture-recente")
MAINTENANT = int(time.time() * 1000)
SUJETS = {
    "potager": ["Arroser les courges du potager", "Le potager : semis de tomates", "Paillage du potager avant l'hiver",
                "Courges et potirons du potager", "Le compost du potager", "Récolte du potager ce matin"],
    "physique": ["Physique fondamentale : le champ quantique", "Physique : la gravité et le temps", "Physique fondamentale, les cordes",
                 "Relire Feynman, physique quantique", "Physique : l'entropie de l'univers"],
    "soccer": ["Soccer : le but de Messi", "Soccer, finale de la ligue", "Soccer : arrêt du gardien", "Soccer, le hors-jeu expliqué"],
}
EGAREES = ["Acheter du pain", "Appeler le garagiste", "Rendez-vous chez le dentiste"]
NOTES, k = [], 0
for sujet, textes in SUJETS.items():
    for t in textes:
        NOTES.append({"t": MAINTENANT - (k + 1) * 3 * 3600000, "recu": MAINTENANT, "texte": t, "sujet": sujet})
        k += 1
for t in EGAREES:
    NOTES.append({"t": MAINTENANT - (k + 1) * 3 * 3600000, "recu": MAINTENANT, "texte": t, "sujet": t})
    k += 1
# une note du 20 novembre : la lecture va maintenant au-delà du 1er décembre (les 2 000 plus récentes)
NOTES.append({"t": int(time.mktime((2026, 11, 20, 12, 0, 0, 0, 0, -1)) * 1000), "recu": MAINTENANT, "texte": "Soccer : un vieux match", "sujet": "soccer"})


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        nommes = []

        async def chat(route):
            d = json.loads(route.request.post_data)
            if "Tu nommes des amas" in d["messages"][0]["content"]:
                nommes.append(d["messages"][1]["content"])
                contenu = d["messages"][1]["content"]
                noms = {}
                if len(contenu.split("\n\n")) == 1:
                    # la lecture « tout réuni » (plus large) : sa réponse arrive en retard, après
                    # qu'on est revenu à trois amas ; elle ne doit pas les renommer
                    await asyncio.sleep(2)
                    await route.fulfill(json={"choices": [{"message": {"content": json.dumps({"1": "Tout"})}}], "usage": {"prompt_tokens": 10, "completion_tokens": 5}})
                    return
                for bloc in contenu.split("\n\n"):
                    n = bloc.split(" ", 2)[1]
                    noms[n] = "Le jardin" if "potager" in bloc else "La physique" if "hysique" in bloc else "Le soccer" if "Soccer" in bloc else "Autre"
                rep = json.dumps(noms)
            else:
                rep = "Bien."
            await route.fulfill(json={"choices": [{"message": {"content": rep}}], "usage": {"prompt_tokens": 10, "completion_tokens": 5}})
        await ctx.route("https://openrouter.ai/api/v1/chat/completions", chat)
        await ctx.add_init_script("window.__copie = ''; navigator.clipboard.writeText = t => { window.__copie = t; return Promise.resolve(); };")
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_timeout(2000)
        await pg.evaluate("localStorage.setItem('florilege-flora-cle-openrouter', 'sk-or-v1-essai'); localStorage.removeItem('florilege-flora-bulle-fil'); localStorage.removeItem('florilege-flora-conversation')")
        await pg.evaluate("n => localStorage.setItem('florilege-ecrits-v1', JSON.stringify(n.map(({ sujet, ...x }) => x)))", NOTES)
        await pg.evaluate("""async notes => {
          const e = await import('./vecteurs-elements.js?v=20261209-7');
          const axes = {};
          const vec = s => { if (!axes[s]) { const a = new Float32Array(256); a[Object.keys(axes).length] = 1; axes[s] = a; } return axes[s]; };
          await e.magasinElements('ecrit').ecrire(notes.map(n => [e.cleEcrit(e.texteEcrit(n.texte, '')), vec(n.sujet), e.empreinte(n.texte)]));
          await e.magasinElements('ecrit').ecrireMeta({ modele: 'qwen/qwen3-embedding-8b', quand: Date.now() });
        }""", NOTES)
        await pg.reload()
        await pg.wait_for_timeout(3000)

        # ── « lis le passé récent » : la carte de Flora, sans l'IA ──
        await pg.click("#flora")
        await pg.wait_for_timeout(250)
        await pg.fill("#texte", "Lis le passé récent")
        await pg.click("#poser")
        await pg.wait_for_function("[...document.querySelectorAll('.flora-bulle-fil > li')].some(l => l.textContent.includes('Le passé récent') && l.textContent.includes('dont je lis le sens'))", timeout=8000)
        carte = await pg.evaluate("[...document.querySelectorAll('.flora-bulle-fil > li')].find(l => l.textContent.includes('Le passé récent')).textContent")
        assert "depuis le 20 novembre : 19 cartes dont je lis le sens" in carte, carte
        assert "tout ça tient dans le couloir 0" in carte or "entre les couloirs" in carte, carte
        assert "J'y vois 3 amas et 3 cartes isolées" in carte, carte
        assert "Touche un amas" in carte, carte
        # les noms donnés par l'IA arrivent, la carte se repeint
        await pg.wait_for_function("[...document.querySelectorAll('.flora-bulle-fil button.ligne')].some(b => b.textContent.includes('Le jardin'))", timeout=8000)
        lignes = await pg.eval_on_selector_all(".flora-bulle-fil button.ligne", "l => l.map(b => b.textContent)")
        assert lignes[0].startswith("1 · Le jardin — 6 cartes"), lignes
        assert any(x.startswith("2 · La physique — 5 cartes") for x in lignes), lignes
        assert any(x.startswith("3 · Le soccer — 5 cartes") for x in lignes), lignes
        assert len(nommes) == 1 and "Arroser les courges du potager" in nommes[0], nommes
        pied = await pg.eval_on_selector_all(".flora-bulle-fil button.pied", "l => l.map(b => b.textContent)")
        CENTRE = "Nommer un centre d'intérêt"   # (Les centres d'intérêt, 12 déc.)
        # (Plus fin seulement s'il y a une coupe qui ajoute un amas : ici, trois sujets nets, non)
        assert pied in ([CENTRE, "Les isolées (3)", "Plus fin", "Plus large", "Copier l'analyse"], [CENTRE, "Les isolées (3)", "Plus large", "Copier l'analyse"]), pied
        # chaque amas sur sa ligne, avec son Revoir à côté (Perig, 12 déc. : deux par rangée, le
        # premier tassé lettre par lettre, faute de ✕ à côté)
        rangees = await pg.eval_on_selector_all(".flora-bulle-fil button.ligne", """l => l.map(b => {
          const r = b.getBoundingClientRect(), p = b.parentElement.getBoundingClientRect();
          const v = b.parentElement.querySelector(`button[data-choix="revoir:${b.dataset.choix.slice(6)}"]`).getBoundingClientRect();
          return [r.width / p.width, Math.abs(v.top - r.top), (r.width + v.width) / p.width]; })""")
        assert all(a > 0.6 and h < 2 and t > 0.98 for a, h, t in rangees), rangees
        await pg.screenshot(path=str(SORTIE / "1-carte.png"))

        # ── toucher un amas : la bulle se ferme, la vue le cadre, ses cartes entourées d'or ──
        v0 = await pg.evaluate("__essai.vue()")
        await pg.click(".flora-bulle-fil button.ligne >> nth=0")
        await pg.wait_for_timeout(1500)
        assert not await pg.evaluate("document.getElementById('bulle').classList.contains('visible')")
        v1 = await pg.evaluate("__essai.vue()")
        assert abs(v1["y"] - v0["y"]) + abs(v1["x"] - v0["x"]) + abs(v1["dist"] - v0["dist"]) > 1e-3, (v0, v1)
        anneaux = await pg.evaluate("[...document.querySelectorAll('.flora-montre')].filter(d => d.style.display === 'block').length")
        assert anneaux == 6, anneaux
        await pg.screenshot(path=str(SORTIE / "2-amas-montre.png"))
        # un autre amas : ses cartes à lui seulement, ailleurs
        await pg.click("#flora")
        await pg.wait_for_timeout(300)
        await pg.click(".flora-bulle-fil button.ligne:has-text('La physique')")
        await pg.wait_for_timeout(1500)
        anneaux = await pg.evaluate("[...document.querySelectorAll('.flora-montre')].filter(d => d.style.display === 'block').length")
        assert anneaux == 5, anneaux
        v2 = await pg.evaluate("__essai.vue()")
        assert abs(v2["y"] - v1["y"]) + abs(v2["x"] - v1["x"]) + abs(v2["dist"] - v1["dist"]) > 1e-3, (v1, v2)

        # ── plus large : un amas de moins à chaque fois, jusqu'à un seul (le bouton s'en va) ;
        # plus fin : les amas reviennent ──
        await pg.click("#flora")
        await pg.wait_for_timeout(300)
        vus = []
        for _ in range(10):
            await pg.click(".flora-bulle-fil button.pied:has-text('Plus large')")
            await pg.wait_for_timeout(150)
            carte = await pg.evaluate("[...document.querySelectorAll('.flora-bulle-fil > li')].find(l => l.textContent.includes('Le passé récent')).textContent")
            vus.append(carte.split("J'y vois ")[1][:7])
            if "J'y vois 1 amas" in carte:
                break
        assert "J'y vois 1 amas" in carte, vus
        assert len(vus) <= 2, vus   # (ici les trois sujets se réunissent d'un coup : ressemblance 0 entre eux)
        pied = await pg.eval_on_selector_all(".flora-bulle-fil button.pied", "l => l.map(b => b.textContent)")
        assert "Plus large" not in pied and "Plus fin" in pied, pied
        for _ in range(10):
            await pg.click(".flora-bulle-fil button.pied:has-text('Plus fin')")
            await pg.wait_for_timeout(150)
            carte = await pg.evaluate("[...document.querySelectorAll('.flora-bulle-fil > li')].find(l => l.textContent.includes('Le passé récent')).textContent")
            if "J'y vois 3 amas" in carte:
                break
        assert "J'y vois 3 amas" in carte, carte

        # les noms en retard de la lecture « tout réuni » n'écrasent pas ceux d'aujourd'hui
        await pg.wait_for_timeout(2800)
        lignes = await pg.eval_on_selector_all(".flora-bulle-fil button.ligne", "l => l.map(b => b.textContent)")
        assert not any("Tout" in x for x in lignes) and lignes[0].startswith("1 · Le jardin"), lignes

        # ── copier l'analyse ──
        await pg.click(".flora-bulle-fil button.pied:has-text(\"Copier l'analyse\")")
        await pg.wait_for_function("window.__copie.length > 0", timeout=5000)
        copie = await pg.evaluate("window.__copie")
        assert copie.startswith("Florilège · le passé récent, lu par Flora · depuis le 2026-11-20"), copie[:200]
        assert "\nAmas 1 · " in copie and "Arroser les courges du potager · X " in copie, copie
        assert "Isolées · 3" in copie and "Acheter du pain" in copie, copie
        assert "un vieux match" in copie, "le 20 novembre : dans la lecture"
        await pg.wait_for_function("[...document.querySelectorAll('.flora-bulle-fil > li')].some(l => l.textContent.includes('Copiée : la lecture du passé récent'))", timeout=5000)
        assert await pg.eval_on_selector_all(".flora-bulle-fil button.pied", "l => l.map(b => b.textContent).includes(\"Copier l'analyse\")"), "le bouton reste"

        # ── les isolées ──
        await pg.click(".flora-bulle-fil button.pied:has-text('Les isolées')")
        await pg.wait_for_timeout(1500)
        anneaux = await pg.evaluate("[...document.querySelectorAll('.flora-montre')].filter(d => d.style.display === 'block').length")
        assert anneaux == 3, anneaux

        # ── le bouton de Voir : une nouvelle lecture ; l'ancienne carte, touchée, relit ──
        await pg.click("#flora")
        await pg.wait_for_timeout(300)
        await pg.evaluate("document.getElementById('passe-recent').click()")
        await pg.wait_for_function("[...document.querySelectorAll('.flora-bulle-fil > li')].filter(l => l.textContent.includes('Le passé récent')).length === 2", timeout=8000)
        await pg.screenshot(path=str(SORTIE / "3-bouton.png"))

        # ── par lots (de 10 sens ici) : le passé récent, puis la période d'avant, et retour ──
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit&lot-essai=10")
        await pg.wait_for_timeout(3000)
        await pg.click("#flora")
        await pg.wait_for_timeout(250)
        await pg.fill("#texte", "Lis le passé récent")
        await pg.click("#poser")
        derniere = "[...document.querySelectorAll('.flora-bulle-fil > li')].at(-1)"
        await pg.wait_for_function(f"{derniere}.textContent.includes('dont je lis le sens')", timeout=8000)
        carte = await pg.evaluate(f"{derniere}.textContent")
        assert "Le passé récent" in carte and "(10 sens ; avant, un autre lot : tes groupes y cherchent après celui-ci)" in carte, carte
        assert "J'y vois 2 amas" in carte, carte   # le potager et la physique, les plus récents
        await pg.click(".flora-bulle-fil button.pied:has-text(\"La période d'avant\") >> nth=-1")
        await pg.wait_for_function(f"{derniere}.textContent.includes('La période d\\'avant (lot 2 sur 2)') && {derniere}.textContent.includes('dont je lis le sens')", timeout=8000)
        carte = await pg.evaluate(f"{derniere}.textContent")
        assert "au 20 novembre" not in carte and "du 20 novembre au" in carte and "(9 sens ; le plus ancien)" in carte, carte
        assert await pg.evaluate("JSON.parse(localStorage.getItem('florilege-lecture-recente-v1')).lot") == 1
        await pg.screenshot(path=str(SORTIE / "4-periode-avant.png"))
        await pg.click(".flora-bulle-fil button.pied:has-text('Le passé récent') >> nth=-1")
        await pg.wait_for_function(f"{derniere}.textContent.includes('**Le passé récent**'.replace(/\\*/g, '')) && {derniere}.textContent.includes('(10 sens')", timeout=8000)

        assert not erreurs, erreurs
        await b.close()
    print("lecture du passé récent : ok")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
