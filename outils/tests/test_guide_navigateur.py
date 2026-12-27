#!/usr/bin/env python3
"""Le guide de Flora, dans la page (10 déc.), sans réseau ni IA.

La visite reste ici sur place (?visite=non) ; l'espace inventé où elle se fait
d'ordinaire a son essai (test_visite_navigateur.py).

- La première fois, Flora se présente d'elle-même (un non-lu) ; « Par le début »
  montre les fiches une à une, « Suivant » passe à la suivante.
- ⋯ › tout › Guide : les groupes ; un groupe, sa première fiche ; au bout d'un
  groupe, « Suite » passe au suivant.
- Précédent, ☆ Mettre en favori, ★ Favoris et « mes favoris » ; plus de « Plus tard »
  ambigu (Arrêter la visite, Pas maintenant, Fermer le guide).
- La reprise : « Arrêter la visite » dit comment revenir ; « Reprendre » en tête du guide,
  « reprends la visite », « recommence la visite » ; interrompue sans l'arrêter,
  Flora propose de reprendre, une fois, à l'ouverture suivante.
- « le guide » l'ouvre ; « qu'est-ce que tu sais faire ? » se discute, sans menu ; sans IA, « comment je plie
  le temps ? » reçoit la fiche qui en parle.
- Ce qui est neuf : une fiche changée est annoncée une fois, puis montrée.
- Le mode essais (développement) : ✓ ½ ✗ ou plus tard, un mot, le bilan copié.
- La bulle seule a le guide aussi.
Captures dans /tmp/guide/.

Usage : python3 outils/tests/test_guide_navigateur.py
"""

import asyncio
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME, DOCS  # noqa: E402

SORTIE = Path("/tmp/guide")
DERNIERE = ".flora-bulle-fil > li:last-child"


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
        await pg.goto(base + "?jeu=petit&visite=non")
        await pg.evaluate("localStorage.clear()")

        # ── la première fois : Flora se présente d'elle-même ──
        await pg.goto(base + "?jeu=petit&visite=non&guide=annonce")
        await pg.wait_for_function("document.querySelector('.flora-nonlus') && !document.querySelector('.flora-nonlus').hidden", timeout=10000)
        assert await pg.text_content(".flora-nonlus") == "1"
        await pg.click("#flora")
        await pg.wait_for_timeout(300)
        accueil = await pg.text_content(DERNIERE)
        assert accueil.startswith("Bonjour, je suis Flora."), accueil
        boutons = await pg.eval_on_selector_all(DERNIERE + " button", "l => l.map(b => b.textContent)")
        assert boutons == ["Par le début", "Tout ce que je sais faire", "Pas maintenant"], boutons
        await pg.screenshot(path=str(SORTIE / "1-accueil.png"))

        async def toucher(mot):
            await pg.click(f"{DERNIERE} button:text-is('{mot}')")
            await pg.wait_for_timeout(150)

        await toucher("Par le début")
        fiche = await pg.text_content(DERNIERE)
        assert fiche.startswith("Installer l'application") and "florilege.apk" in fiche, fiche
        assert await pg.eval_on_selector_all(DERNIERE + " button", "l => l.map(b => b.textContent)") == ["Suivant (3) ›", "☆ Mettre en favori", "Arrêter la visite"]
        await toucher("Suivant (3) ›")
        assert (await pg.text_content(DERNIERE)).startswith("Une page toujours à jour")
        # la carte d'avant garde ce qu'on a choisi
        avant = await pg.eval_on_selector(".flora-bulle-fil > li:nth-last-child(2) .suite", "s => s.textContent")
        assert avant == "Suivant (3) ›", avant
        await toucher("Suivant (2) ›")
        await toucher("Suivant (1) ›")
        assert await pg.eval_on_selector_all(DERNIERE + " button", "l => l.map(b => b.textContent)") == ["‹ Précédent", "Suite : Se déplacer dans l'espace ›", "☆ Mettre en favori", "Sommaire", "Arrêter la visite"]
        await toucher("Sommaire")
        await pg.screenshot(path=str(SORTIE / "2-pas-a-pas.png"))

        # ── le sommaire : les groupes ──
        groupes = await pg.eval_on_selector_all(DERNIERE + " button", "l => l.map(b => b.textContent)")
        # le groupe lu, la visite reprendra au suivant
        assert groupes[0] == "Reprendre (« Glisser et pincer »)", groupes
        assert groupes[1:] == ["Premiers pas", "Se déplacer dans l'espace", "Ce qui entre dans l'espace", "Lire", "Placer", "Flora", "Garder", "Outils", "Fermer le guide"], groupes
        await toucher("Lire")
        assert (await pg.text_content(DERNIERE)).startswith("S'approcher d'une carte")
        # arrêtée en route : Flora dit comment revenir
        await toucher("Arrêter la visite")
        dit = await pg.text_content(DERNIERE)
        assert dit.startswith("D'accord, on s'arrête là. Pour reprendre, dis-moi « reprends la visite »"), dit

        # ── ⋯ › tout › Guide ──
        await pg.click(".flora-bulle-commandes summary")
        await pg.click(".flora-bulle-commandes summary")
        await pg.click("#guide")
        await pg.wait_for_timeout(300)
        assert not await pg.evaluate("document.querySelector('.flora-bulle-commandes').open"), "le menu se referme"
        dit = await pg.text_content(DERNIERE)
        assert dit.startswith("Je peux te montrer ce que je sais faire, une chose à la fois. La visite reprend à « Écrire au dos d'une carte » : on y va ?"), dit
        assert await pg.eval_on_selector(DERNIERE + " button", "b => b.textContent") == "Reprendre (« Écrire au dos d'une carte »)"
        await toucher("Flora")
        # une de moins que les fiches du groupe Flora
        n_flora = (DOCS / "app" / "guide.md").read_text(encoding="utf-8").split("\n## Flora\n", 1)[1].split("\n## ", 1)[0].count("\n### ") - 1
        await toucher(f"Suivant ({n_flora - 0}) ›")
        fiche = await pg.text_content(DERNIERE)
        assert fiche.startswith("Discuter avec Flora de ce qu'elle sait faire") and fiche.endswith(f"C'est tout neuf.‹ PrécédentSuivant ({n_flora - 1}) ›☆ Mettre en favoriArrêter la visite"), fiche
        await toucher(f"Suivant ({n_flora - 1}) ›")
        fiche = await pg.text_content(DERNIERE)
        assert fiche.startswith("Demander à Flora où elle en est") and fiche.endswith(f"C'est tout neuf.‹ PrécédentSuivant ({n_flora - 2}) ›☆ Mettre en favoriArrêter la visite"), fiche
        await toucher(f"Suivant ({n_flora - 2}) ›")
        fiche = await pg.text_content(DERNIERE)
        assert fiche.startswith("Les réponses à toucher") and fiche.endswith(f"C'est tout neuf.‹ PrécédentSuivant ({n_flora - 3}) ›☆ Mettre en favoriArrêter la visite"), fiche

        # ── ce qu'on lui demande, sans IA ──
        async def dire(texte):
            n = await pg.evaluate("document.querySelectorAll('.flora-bulle-fil > li').length")
            await pg.fill("#texte", texte)
            await pg.click("#poser")
            await pg.wait_for_function("n => document.querySelectorAll('.flora-bulle-fil > li').length > n + 1", arg=n, timeout=5000)
            await pg.wait_for_timeout(200)
            return await pg.text_content(DERNIERE)
        # « qu'est-ce que tu sais faire ? » se discute, sans menu ni bouton (flora-parler.js)
        dit = await dire("Qu'est-ce que tu sais faire ?")
        assert dit.startswith("Voici tout ce que je sais faire") and "8b." in dit and "pas de tête" in dit, dit
        assert await pg.locator(f"{DERNIERE} button.reponse, {DERNIERE} .choix button").count() == 0, "pas de menu"
        autre = await dire("Et quoi d'autre ?")
        assert autre.startswith("C'est tout."), autre
        point = await dire("5b")
        assert point.startswith("5b.") and "Les filles de Flora (pas encore éprouvé)" in point.replace("\u00a0", " "), point
        dit = await dire("Ça me servirait à quoi, tes filles ?")
        assert "jardin" in dit, dit
        dit = await dire("Le guide")
        assert dit.startswith("Je peux te montrer ce que je sais faire"), dit
        dit = await dire("Comment je plie le temps ?")
        assert dit.startswith("Voici ce que je sais là-dessus.Plier le temps avec Flora"), dit
        await pg.wait_for_timeout(2800)
        fil = await pg.eval_on_selector_all(".flora-bulle-fil > li", "l => l.map(x => x.textContent)")
        assert not any("pas encore de cerveau" in f for f in fil[-3:]), "le guide a répondu : pas de note « sans cerveau »"
        await pg.screenshot(path=str(SORTIE / "3-question.png"))

        # ── la reprise ──
        dit = await dire("Reprends la visite")
        assert dit.startswith("Les réponses à toucher"), dit
        dit = await dire("recommence la visite")
        assert dit.startswith("Installer l'application"), dit
        await toucher("Suivant (3) ›")
        # « on refait la visite » (Perig, 10 déc.) : Flora demande, la reprise ou le début
        dit = await dire("On refait la visite")
        assert dit.startswith("On reprend à « Une page toujours à jour », ou on repart du début ?"), dit
        await toucher("Reprendre à « Une page toujours à jour »")
        assert (await pg.text_content(DERNIERE)).startswith("Une page toujours à jour"), await pg.text_content(DERNIERE)
        # interrompue sans « Arrêter la visite » : à l'ouverture suivante, Flora propose de reprendre, une fois
        await pg.evaluate("localStorage.setItem('florilege-flora-nonlus', '0')")
        await pg.goto(base + "?jeu=petit&visite=non&guide=annonce")
        # personne ne l'a demandé : une nouvelle (14 déc.), pas le « 1 » de la pastille
        await pg.wait_for_function("document.querySelector('.flora-nouvelles') && !document.querySelector('.flora-nouvelles').hidden", timeout=10000)
        assert await pg.evaluate("document.querySelector('.flora-nonlus').hidden"), "la pastille ne compte pas les nouvelles"
        await pg.click("#flora")
        await pg.click(".flora-nouvelles")
        await pg.wait_for_timeout(300)
        dit = await pg.text_content(DERNIERE)
        assert dit.startswith("La visite s'était arrêtée en route. Elle reprend à « Une page toujours à jour » : on y va ?"), dit
        await pg.screenshot(path=str(SORTIE / "3b-reprise.png"))
        n = await pg.evaluate("document.querySelectorAll('.flora-bulle-fil > li').length")
        await pg.goto(base + "?jeu=petit&visite=non&guide=annonce")
        await pg.wait_for_timeout(3500)
        # rechargée de nouveau : la reprise a déjà été proposée pour cet arrêt
        assert await pg.evaluate("document.querySelectorAll('.flora-bulle-fil > li').length") == n
        await pg.click("#flora")
        await pg.wait_for_timeout(300)
        await toucher("Reprendre")
        assert (await pg.text_content(DERNIERE)).startswith("Une page toujours à jour")

        # ── précédent et favoris ──
        boutons = lambda sel=DERNIERE: pg.eval_on_selector_all(sel + " button", "l => l.map(b => b.textContent)")
        assert await boutons() == ["‹ Précédent", "Suivant (2) ›", "☆ Mettre en favori", "Arrêter la visite"], await boutons()
        await toucher("☆ Mettre en favori")
        AVANT = ".flora-bulle-fil > li:nth-last-child(2)"
        assert await boutons(AVANT) == ["‹ Précédent", "Suivant (2) ›", "★ En favori", "Arrêter la visite"], await boutons(AVANT)
        # la première fois, Flora dit où les retrouver
        assert (await pg.text_content(DERNIERE)).startswith("C'est noté, je garde tes favoris."), await pg.text_content(DERNIERE)
        await pg.click(f"{AVANT} button:text-is('‹ Précédent')")
        await pg.wait_for_timeout(150)
        assert (await pg.text_content(DERNIERE)).startswith("Installer l'application")
        await toucher("☆ Mettre en favori")
        assert (await pg.text_content(DERNIERE)).startswith("Installer l'application"), "une seule fois, la note"
        await pg.screenshot(path=str(SORTIE / "3c-favori.png"))
        dit = await dire("mes favoris")
        assert dit.startswith("Installer l'application"), dit
        assert await boutons() == ["Suivant (1) ›", "★ En favori", "Arrêter la visite"], await boutons()
        await toucher("Suivant (1) ›")
        assert (await pg.text_content(DERNIERE)).startswith("Une page toujours à jour")
        assert await boutons() == ["‹ Précédent", "★ En favori", "Sommaire", "Arrêter la visite"], await boutons()
        await toucher("★ En favori")   # l'enlève
        await toucher("Sommaire")
        assert "★ Favoris (1)" in await boutons(), await boutons()
        await toucher("★ Favoris (1)")
        assert (await pg.text_content(DERNIERE)).startswith("Installer l'application")
        await toucher("Arrêter la visite")
        assert (await pg.text_content(DERNIERE)).startswith("D'accord. Tes favoris t'attendent")

        # ── ce qui est neuf : une fiche changée, annoncée une fois ──
        await pg.evaluate("""async () => {
          const g = await import('./guide.js?v=20261214-0400'); const G = await g.charger();
          const e = { vus: {}, annonces: {} };
          for (const f of G.fiches) e.vus[f.titre] = e.annonces[f.titre] = f.empreinte;
          e.vus['Le relief'] = e.annonces['Le relief'] = 'autrefois';
          localStorage.setItem('florilege-guide-etat', JSON.stringify(e));
          localStorage.setItem('florilege-flora-nonlus', '0');
        }""")
        await pg.goto(base + "?jeu=petit&visite=non&guide=annonce")
        await pg.wait_for_function("document.querySelector('.flora-nouvelles') && !document.querySelector('.flora-nouvelles').hidden", timeout=10000)
        await pg.click("#flora")
        await pg.click(".flora-nouvelles")
        await pg.wait_for_timeout(300)
        assert (await pg.text_content(DERNIERE)).startswith("J'ai appris du nouveau : « Le relief ». Je te montre ?")
        await toucher("Montre-moi")
        assert (await pg.text_content(DERNIERE)).startswith("Le relief")
        assert await pg.eval_on_selector_all(DERNIERE + " button", "l => l.map(b => b.textContent)") == ["☆ Mettre en favori", "Sommaire", "Arrêter la visite"]
        # rechargée : plus d'annonce (déjà dite, déjà vue)
        n = await pg.evaluate("document.querySelectorAll('.flora-bulle-fil > li').length")
        await pg.goto(base + "?jeu=petit&visite=non&guide=annonce")
        await pg.wait_for_timeout(3500)
        assert await pg.evaluate("document.querySelectorAll('.flora-bulle-fil > li').length") == n

        # ── le mode essais (développement) ──
        await pg.click("#flora")
        await pg.wait_for_timeout(200)
        dit = await dire("mode essais")
        assert dit.startswith("Mode essais : oui.") and "choses à essayer" in dit, dit
        assert await pg.text_content("#essais") == "Essais : oui"
        a_essayer = await pg.eval_on_selector(DERNIERE + " button", "b => b.textContent")
        assert a_essayer.startswith("À essayer ("), a_essayer
        await pg.click(f"{DERNIERE} button:text-is('{a_essayer}')")
        await pg.wait_for_timeout(150)
        premiere = await pg.text_content(DERNIERE)
        assert premiere.startswith("🟠 Une page toujours à jour"), premiere
        await toucher("… Plus tard")
        premiere = await pg.text_content(DERNIERE)
        assert premiere.startswith("🟡 Flora, la pastille et sa bulle"), premiere
        assert await pg.eval_on_selector_all(DERNIERE + " button", "l => l.map(b => b.textContent)") == ["✓ Ça marche", "½ En partie", "✗ Non", "… Plus tard", "☆ Mettre en favori", "Arrêter"]
        await pg.fill(DERNIERE + " input.flora-choix-mot", "le bouton est loin")
        await pg.screenshot(path=str(SORTIE / "4-essai.png"))
        await toucher("½ En partie")
        assert (await pg.text_content(".flora-bulle-fil > li:nth-last-child(2) .suite")) == "½ En partie : « le bouton est loin »"
        assert (await pg.text_content(DERNIERE)).startswith("🟠 Le guide de Flora")
        await toucher("… Plus tard")
        assert (await pg.text_content(DERNIERE)).startswith("🟡 Glisser et pincer")
        await toucher("… Plus tard")
        assert (await pg.text_content(DERNIERE)).startswith("🟠 Voir à travers")
        await toucher("… Plus tard")
        assert (await pg.text_content(DERNIERE)).startswith("🟡 Le vol de Flora")
        await toucher("✓ Ça marche")
        await toucher("Arrêter")
        assert (await pg.text_content(DERNIERE)).startswith("D'accord. Les essais reprennent quand tu veux")
        dit = await dire("le guide")
        boutons = await pg.eval_on_selector_all(DERNIERE + " button", "l => l.map(b => b.textContent)")
        assert boutons[1] == "Bilan (2)", boutons
        await pg.evaluate("navigator.clipboard.writeText = t => { window.__copie = t; return Promise.resolve(); }")
        await toucher("Bilan (2)")
        bloc = await pg.text_content(DERNIERE + " .flora-bloc-texte")
        lignes = bloc.split("\n")
        assert lignes[1:] == ["✓ Le vol de Flora", "½ Flora, la pastille et sa bulle : le bouton est loin", "Plus tard : Une page toujours à jour ; Le guide de Flora ; Glisser et pincer ; Voir à travers"], lignes
        await toucher("Copier")
        assert (await pg.evaluate("window.__copie")).split("\n")[1:] == lignes[1:]
        await pg.screenshot(path=str(SORTIE / "5-bilan.png"))
        # remis à plus tard : proposé de nouveau à la prochaine ouverture, pas pendant celle-ci
        dit = await dire("le guide")
        a_essayer2 = await pg.eval_on_selector(DERNIERE + " button", "b => b.textContent")
        assert int(a_essayer2.split("(")[1].rstrip(")")) == int(a_essayer.split("(")[1].rstrip(")")) - 6, (a_essayer, a_essayer2)
        # éteint : les fiches redeviennent celles de tout le monde
        await dire("mode essais : non")
        assert await pg.text_content("#essais") == "Essais : non"

        # ── la bulle seule a le guide aussi ──
        bulle = await ctx.new_page()
        bulle.on("pageerror", lambda e: erreurs.append("bulle : " + str(e)))
        await bulle.goto(base + "bulle.html")
        await bulle.wait_for_timeout(800)
        await bulle.fill("#texte", "ton guide")
        await bulle.click("#poser")
        await bulle.wait_for_timeout(500)
        dit = await bulle.text_content(DERNIERE)
        assert dit.startswith("Je peux te montrer ce que je sais faire"), dit

        assert not erreurs, erreurs
        await b.close()
    print("guide de Flora (navigateur) : accueil, pas à pas, menu, questions sans IA, reprise, précédent et favoris, ce qui est neuf, essais et bilan, bulle seule : bon")


def main():
    s = servir()
    try:
        asyncio.run(essai(s.server_address[1]))
    finally:
        s.shutdown()


if __name__ == "__main__":
    main()
