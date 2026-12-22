#!/usr/bin/env python3
"""L'espace inventé de la visite (?visite=1), dans la page (10 déc.).

- En entrant (?visite=1&neuve=1), tout ce que la page garde est mis à part :
  l'espace de la personne n'est ni lu ni touché ; « neuve » quitte l'adresse.
- Restent partagés : l'état du guide (ses favoris), la clé de Flora.
- Ce qu'on fait dans la visite tient jusqu'à la sortie (un rechargement le garde).
- En sortant, tout est oublié, et l'on revient d'où l'on venait.
- La visite du guide s'y fait : on y entre, on y avance, on en sort, on la reprend.
- Dans l'application, le pont du téléphone n'y sert ni la vraie sauvegarde, ni
  les partages reçus, ni l'agenda ; l'importation est cachée.

Usage : python3 outils/tests/test_visite_navigateur.py
"""

import asyncio
import json
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

SORTIE = Path("/tmp/visite")

INSTANTANE = """async () => {
  const ls = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); ls[k] = localStorage.getItem(k); }
  const bases = (await indexedDB.databases()).map(d => d.name).sort();
  return { ls, bases };
}"""


async def essai(port):
    SORTIE.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        base = f"http://127.0.0.1:{port}/app/"
        attendre = "() => document.querySelector('#flora') && !!window.__essai"

        # ── l'espace de la personne : quelques traces à elle ──
        await pg.goto(base + "?jeu=petit")
        await pg.evaluate("localStorage.clear()")
        await pg.goto(base + "?jeu=petit")
        await pg.wait_for_function(attendre, timeout=20000)
        await pg.evaluate("""() => {
          localStorage.setItem('florilege-a-moi', 'à moi');
          localStorage.setItem('florilege-guide-etat', JSON.stringify({ vus: {}, annonces: {}, favoris: { 'Le relief': true } }));
          localStorage.setItem('florilege-flora-cle-openrouter', 'cle-inventee');
          localStorage.setItem('florilege-visite-retour', location.href);
        }""")
        await pg.wait_for_timeout(1500)
        avant = await pg.evaluate(INSTANTANE)
        assert "florilege-a-moi" in avant["ls"]

        # ── entrer dans l'espace inventé ──
        await pg.goto(base + "?visite=1&neuve=1&jeu=riche")
        await pg.wait_for_function(attendre, timeout=20000)
        assert await pg.evaluate("document.documentElement.classList.contains('visite')")
        assert "neuve" not in pg.url, pg.url
        vu = await pg.evaluate("""() => ({
          aMoi: localStorage.getItem('florilege-a-moi'),
          guide: JSON.parse(localStorage.getItem('florilege-guide-etat') || '{}'),
          cle: localStorage.getItem('florilege-flora-cle-openrouter'),
        })""")
        assert vu["aMoi"] is None, "l'espace de la personne n'est pas lu"
        assert vu["guide"].get("favoris") == {"Le relief": True}, "l'état du guide est partagé"
        assert vu["cle"] == "cle-inventee", "la clé de Flora est partagée"
        # le contenu inventé : conversations, notes et une fleur, agenda, photos dessinées
        await pg.wait_for_function("window.__essai.conversations().length >= 7", timeout=15000)
        contenu = await pg.evaluate("""() => ({ conv: window.__essai.conversations().length, notes: window.__essai.notes().map(n => n.texte),
          agenda: window.__essai.agenda().map(a => a.titre), n: window.__essai.n() })""")
        assert contenu["conv"] == 7, contenu
        assert any(t.startswith("🌸 Fleur") for t in contenu["notes"]) and len(contenu["notes"]) == 4, contenu["notes"]
        assert "Dîner chez Camille" in contenu["agenda"] and len(contenu["agenda"]) == 6, contenu["agenda"]
        photos = await pg.evaluate("window.__essai.chercher('basilic.jpg').length")
        assert photos >= 1, "les photos dessinées sont posées"
        await pg.evaluate("window.__essai.allerA(window.__essai.conversations().at(-1).i)")
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path=str(SORTIE / "1b-contenu.png"))
        # ce qu'on y fait
        await pg.evaluate("localStorage.setItem('florilege-dans-la-visite', 'oui')")
        await pg.wait_for_timeout(1500)
        dedans = await pg.evaluate(INSTANTANE)
        await pg.screenshot(path=str(SORTIE / "1-visite.png"))

        # rechargée : la visite tient
        await pg.reload()
        await pg.wait_for_function(attendre, timeout=20000)
        assert await pg.evaluate("localStorage.getItem('florilege-dans-la-visite')") == "oui"

        # ── sortir : tout est oublié, retour d'où l'on venait ──
        await pg.evaluate("window.florilegeVisite.sortir()")
        await pg.wait_for_function(attendre, timeout=20000)
        assert "visite=1" not in pg.url, pg.url
        await pg.wait_for_timeout(1500)
        apres = await pg.evaluate(INSTANTANE)
        assert not any(k.startswith("visite:") for k in apres["ls"]), [k for k in apres["ls"] if k.startswith("visite:")]
        assert not any(x.startswith("visite-") for x in apres["bases"]), apres["bases"]
        assert apres["ls"].get("florilege-a-moi") == "à moi"
        assert "florilege-dans-la-visite" not in apres["ls"]
        # rien d'autre de l'espace de la personne n'a bougé (la page réelle a pu écrire ses propres clés en se rouvrant)
        for k, v in avant["ls"].items():
            if k == "florilege-visite-retour":
                continue
            assert apres["ls"].get(k) == v or k.startswith("florilege-flora-bulle") or k in ("florilege-camera",), (k, v, apres["ls"].get(k))
        print("visite : dedans", len(dedans["ls"]), "clés,", len([x for x in dedans["bases"] if x]), "bases ; dehors", json.dumps(apres["bases"]))

        # ── la visite du guide s'y fait : on y entre, on y avance, on en sort ──
        DERNIERE = ".flora-bulle-fil > li:last-child"
        async def toucher(mot):
            await pg.click(f"{DERNIERE} button:text-is('{mot}')")
            await pg.wait_for_timeout(150)
        await pg.click("#flora")
        await pg.wait_for_timeout(200)
        await pg.fill("#texte", "Qu'est-ce que tu sais faire ?")
        await pg.click("#poser")
        await pg.wait_for_timeout(400)
        async with pg.expect_navigation(timeout=15000):
            await toucher("Premiers pas")
            dit = await pg.text_content(DERNIERE)
            assert dit.startswith("Je t'emmène dans un espace inventé"), dit
        await pg.wait_for_function(attendre, timeout=20000)
        # l'accueil : la bulle rangée, Flora fait le tour de l'espace, puis le laisse
        CONSIGNE = "document.querySelector('#visite-consigne:not([hidden]) .texte')?.textContent || ''"
        await pg.wait_for_function(f"({CONSIGNE}).startsWith(\"Voici l'espace inventé\")", timeout=20000)
        assert not await pg.is_visible("#bulle")
        await pg.wait_for_function(f"({CONSIGNE}).startsWith('Ses conversations')", timeout=10000)
        await pg.wait_for_timeout(2500)
        await pg.screenshot(path=str(SORTIE / "1b-accueil.png"))
        await pg.click("#visite-consigne button:text-is('Passer le tour')")
        try:
            await pg.wait_for_function(f"({CONSIGNE}).startsWith('À toi de te promener')", timeout=10000)
        except Exception:
            print("CONSIGNE", await pg.evaluate(CONSIGNE)); raise
        await pg.click("#visite-consigne button:text-is('Continuer la visite ›')")
        await pg.wait_for_function("document.querySelector('.flora-bulle-fil > li:last-child')?.textContent.startsWith(\"Installer l'application\")", timeout=10000)
        assert await pg.is_visible("#bulle") and not await pg.is_visible("#visite-consigne")
        # 👁 Voir l'espace : la bulle se range, l'espace seul, puis la même fiche
        await pg.click(f'{DERNIERE} button:text-is("👁 Voir l\'espace")')
        await pg.wait_for_function(f"({CONSIGNE}).startsWith('À toi de te promener')", timeout=10000)
        assert not await pg.is_visible("#bulle")
        await pg.click("#visite-consigne button:text-is('Continuer la visite ›')")
        await pg.wait_for_function("document.querySelector('.flora-bulle-fil > li:last-child')?.textContent.startsWith(\"Installer l'application\")", timeout=10000)
        assert "visite=1" in pg.url and "fiche" not in pg.url and "neuve" not in pg.url, pg.url
        assert await pg.is_visible("#visite-sortir")
        fil = await pg.eval_on_selector_all(".flora-bulle-fil > li", "l => l.length")
        assert fil == 3, f"le fil de la visite part de zéro : bienvenue, la fiche, la fiche revue ({fil})"
        await pg.screenshot(path=str(SORTIE / "2-visite-fiche.png"))
        await toucher("Suivant (3) ›")
        assert (await pg.text_content(DERNIERE)).startswith("Une page toujours à jour")
        async with pg.expect_navigation(timeout=15000):
            await toucher("Arrêter la visite")
        await pg.wait_for_function(attendre, timeout=20000)
        assert "visite=1" not in pg.url, pg.url
        # chez soi : Flora dit où la visite reprendra ; le fil de la visite est oublié
        await pg.wait_for_function("document.querySelector('.flora-nonlus') && !document.querySelector('.flora-nonlus').hidden", timeout=10000)
        await pg.click("#flora")
        await pg.wait_for_timeout(300)
        dit = await pg.text_content(DERNIERE)
        assert dit.startswith("Te revoilà chez toi. La visite reprendra à « Flora, la pastille et sa bulle »"), dit
        fil = await pg.eval_on_selector_all(".flora-bulle-fil > li", "l => l.map(x => x.textContent)")
        assert not any(x.startswith("Une page toujours à jour") for x in fil), "rien de la visite dans le fil d'ici"
        await pg.screenshot(path=str(SORTIE / "3-rentre.png"))
        async with pg.expect_navigation(timeout=15000):
            await toucher("Reprendre la visite")
        await pg.wait_for_function(f"({CONSIGNE}).startsWith('Voici')", timeout=20000)
        await pg.click("#visite-consigne button:text-is('Passer le tour')")
        await pg.click("#visite-consigne button:text-is('Continuer la visite ›')")
        await pg.wait_for_function("document.querySelector('.flora-bulle-fil > li:last-child')?.textContent.startsWith('Flora, la pastille et sa bulle')", timeout=20000)

        # ── les mises en scène : ▶ Montre-moi, Flora fait, puis à toi ──
        async def demander(question, titre):
            await pg.fill("#texte", question)
            await pg.click("#poser")
            await pg.wait_for_timeout(300)
            dit = await pg.text_content(DERNIERE)
            assert titre in dit and "▶ Montre-moi" in dit, dit
            await toucher("▶ Montre-moi")
        # sans IA, une question reçoit la fiche du guide (la clé inventée d'en haut ferait parler l'IA)
        await pg.evaluate("localStorage.removeItem('florilege-flora-cle-openrouter')")
        await pg.wait_for_function("window.__essai.notes().length >= 4", timeout=10000)   # le contenu inventé est posé
        notes0 = await pg.evaluate("window.__essai.notes().length")
        await demander("Comment écrire au présent ?", "Écrire au présent")
        await pg.wait_for_function(f"({CONSIGNE}).startsWith('Regarde : je pose un mot')", timeout=20000)
        assert not await pg.is_visible("#bulle"), "la bulle se range pendant que Flora montre"
        await pg.wait_for_function(f"({CONSIGNE}).startsWith('À toi')", timeout=10000)
        assert await pg.is_visible("#bulle"), "la bulle revient pour écrire"
        notes1 = await pg.evaluate("window.__essai.notes().map(n => n.texte.slice(0, 40))")
        assert len(notes1) == notes0 + 1, (notes0, notes1)
        await pg.screenshot(path=str(SORTIE / "4-scene-a-toi.png"))
        await pg.click("#flora-bulle-mode")
        await pg.fill("#texte", "Ma première ligne au présent.")
        await pg.click("#poser")
        await pg.wait_for_function(f"({CONSIGNE}).startsWith('✓ C')", timeout=5000)
        await pg.wait_for_function("document.querySelector('.flora-bulle-fil > li:last-child')?.textContent.startsWith('✓ Réussi : « Écrire au présent »')", timeout=8000)
        assert "Suivant (" in await pg.text_content(DERNIERE)
        await pg.click("#flora-bulle-mode")   # on revient à 💬
        # les trois autres : Flora fait le geste (la vue bouge, le temps se plie), puis on passe
        for question, titre, signe in [
            ("Comment glisser et pincer ?", "Glisser et pincer", None),
            ("Comment plier le temps avec Flora ?", "Plier le temps avec Flora", "window.__essai.plis().length > 0"),
            ("Comment marchent les fenêtres à roulette ?", "Les fenêtres à roulette", None),
        ]:
            vue0 = await pg.evaluate("JSON.stringify(window.__essai.vue())")
            await demander(question, titre)
            if signe:
                await pg.wait_for_function(signe, timeout=10000)
            if signe:   # le pli : Flora montre seulement, il n'y a plus de geste (22 déc.)
                await pg.wait_for_function("document.querySelector('.flora-bulle-fil > li:last-child')?.textContent.startsWith('Voilà. On continue')", timeout=25000)
                assert await pg.evaluate("JSON.stringify(window.__essai.vue())") != vue0, f"{titre} : Flora a bougé la vue"
                continue
            await pg.wait_for_function(f"({CONSIGNE}).startsWith('À toi')", timeout=20000)
            assert await pg.evaluate("JSON.stringify(window.__essai.vue())") != vue0, f"{titre} : Flora a bougé la vue"
            await pg.click("#visite-consigne button:text-is('Passer')")
            await pg.wait_for_function("document.querySelector('.flora-bulle-fil > li:last-child')?.textContent.startsWith(\"D'accord, on passe.\")", timeout=5000)
            assert not await pg.is_visible("#visite-consigne")
        assert await pg.evaluate("window.__essai.plis().length") == 0, "Flora a déplié ce qu'elle a plié"
        # le bandeau ramène aussi
        async with pg.expect_navigation(timeout=15000):
            await pg.click("#visite-sortir")
        await pg.wait_for_function(attendre, timeout=20000)
        assert "visite=1" not in pg.url, pg.url
        await pg.wait_for_timeout(1500)
        fin = await pg.evaluate(INSTANTANE)
        assert not any(k.startswith("visite:") for k in fin["ls"]), [k for k in fin["ls"] if k.startswith("visite:")]

        # ── dans l'application : le pont du téléphone ne sert ni la vraie sauvegarde, ni les partages, ni l'agenda ──
        appli = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        await appli.add_init_script("""
          window.__appels = [];
          const rend = { dossierChoisi: true, partages: '[{"texte":"https://exemple.org/vrai","t":1}]', capturees: '[]',
            agendaPermis: true, agendaLire: '[]', agendaListe: '[]', lireSauvegarde: '', version: 'essai' };
          window.Florilege = new Proxy({}, { get: (_, k) => typeof k === 'string'
            ? (...a) => { window.__appels.push(k); return rend[k] ?? ''; } : undefined });
        """)
        pa = await appli.new_page()
        pa.on("pageerror", lambda e: erreurs.append("appli : " + str(e)))
        await pa.goto(base + "?visite=1&neuve=1&jeu=petit")
        await pa.wait_for_function(attendre, timeout=20000)
        await pa.wait_for_timeout(2500)
        await pa.evaluate("""() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
          document.dispatchEvent(new Event('visibilitychange')); }""")
        await pa.wait_for_timeout(800)
        appels = set(await pa.evaluate("window.__appels"))
        interdits = {"ecrireSauvegarde", "lireSauvegarde", "dossierChoisi", "partages", "agendaLire", "agendaListe", "agendaChoisir"}
        assert not (appels & interdits), appels & interdits
        assert not await pa.is_visible("#export") and not await pa.is_visible("#sauvegarde")
        await appli.close()

        assert not erreurs, erreurs
        await b.close()
    print("espace inventé (navigateur) : à part, partagé ce qu'il faut, tenu au rechargement, oublié en sortant ; la visite du guide y entre, y avance, en sort et reprend : bon")


def main():
    s = servir()
    try:
        asyncio.run(essai(s.server_address[1]))
    finally:
        s.shutdown()


if __name__ == "__main__":
    main()
