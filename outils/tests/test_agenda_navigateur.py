#!/usr/bin/env python3
"""Essai de l'agenda du téléphone dans la page (docs/app/agenda.js).

L'application est imitée par un faux pont (window.Florilege) qui sert un
agenda inventé. On touche Flora › Ouvrir › Agenda : la permission est donnée,
les événements se posent à leur heure, passés et à venir. Puis un événement
à venir apparaît dans l'agenda : Flora en accuse réception, et « Non »
l'écarte de l'espace. Un événement supprimé de l'agenda disparaît.

Usage : python3 outils/tests/test_agenda_navigateur.py [chemin de Chrome]
"""

import asyncio
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

# Un faux pont : seulement ce que la page demande, et un agenda qu'on change à la main.
PONT = """
(() => {
  const H = 3600e3, J = 24 * H, m = Date.now();
  window.__agenda = [
    { id: '1-a', titre: 'Atelier de reliure', debut: m - 3 * J, fin: m - 3 * J + 2 * H, lieu: 'Atelier du Vieux-Port', invites: ['Alex'], agenda: 'Perso', agendaId: 4 },
    { id: '2-a', titre: 'Cours de chant', debut: m + 2 * J, fin: m + 2 * J + H, agenda: 'Perso', agendaId: 4 },
    { id: '5-a', titre: 'Fête nationale', debut: m + 9 * J, fin: m + 10 * J, journee: true, agenda: 'Jours fériés', agendaId: 7 },
  ];
  window.__agendas = [{ id: 4, nom: 'Perso', compte: 'quelquun@exemple.org', couleur: '#33AA55' },
                      { id: 7, nom: 'Jours fériés', compte: 'quelquun@exemple.org', couleur: '#AA3333' }];
  window.__choisis = null;
  window.__permis = false;
  window.Florilege = {
    agendaPermis: () => window.__permis,
    agendaDemander: () => { window.__permis = true; setTimeout(() => window.florilegeAgenda && window.florilegeAgenda(), 50); },
    agendaLire: (d, f) => JSON.stringify(window.__agenda.filter(e => e.fin >= d && e.debut <= f && (window.__choisis || []).includes(e.agendaId))),
    agendaListe: () => JSON.stringify(window.__agendas.map(a => ({ ...a, choisi: (window.__choisis || []).includes(a.id) }))),
    agendaChoisir: j => { window.__choisis = JSON.parse(j); },
    agendaAjouter: () => {},
    capturees: () => '[]', demander: () => {}, prioriser: () => {}, etat: () => '{}', cadence: () => {},
    version: () => 'essai', pastille: () => '', pastilleActive: () => false, partages: () => '[]',
    dossierChoisi: () => false, choisirDossier: () => {}, ecrireSauvegarde: () => {}, lireSauvegarde: () => '',
    resoudre: () => {}, iaEtat: () => '{}',
  };
})();
"""


async def essai(port):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860}, device_scale_factor=1, has_touch=True)
        await ctx.add_init_script(PONT)
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/index.html?jeu=petit")
        await pg.wait_for_timeout(4000)

        cartes = "__essai.agenda()"
        assert await pg.evaluate(cartes) == [], "rien avant la permission"
        await pg.evaluate("document.getElementById('agenda').click()")
        await pg.wait_for_timeout(1000)
        # la permission donnée : d'abord choisir ses agendas ; rien n'entre avant
        assert await pg.locator("#choix-agendas.visible").count() == 1
        assert await pg.evaluate(cartes) == []
        assert await pg.locator("#choix-agendas input").count() == 2
        await pg.screenshot(path="/tmp/florilege-agenda-choix.png")
        await pg.locator("#choix-agendas label", has_text="Perso").click()
        await pg.click("#choix-agendas .garder")
        await pg.wait_for_timeout(1500)
        assert await pg.evaluate("window.__choisis") == [4], "le choix passe à l'application (pour la pastille)"
        c = await pg.evaluate(cartes)
        assert sorted(x["titre"] for x in c) == ["Atelier de reliure", "Cours de chant"], c
        avenir = next(x for x in c if x["titre"] == "Cours de chant")
        passe = next(x for x in c if x["titre"] == "Atelier de reliure")
        assert avenir["y"] < passe["y"], "l'avenir sous le passé (le temps descend : Y plus petit)"
        assert "Atelier du Vieux-Port" in passe["texte"] and "Avec Alex" in passe["texte"]

        # un événement à venir arrive dans l'agenda : Flora en accuse réception
        await pg.evaluate("window.__agenda.push({ id: '3-a', titre: 'Dentiste', debut: Date.now() + 5 * 864e5, fin: Date.now() + 5 * 864e5 + 3600e3, agendaId: 4 }); window.florilegeAgenda()")
        await pg.wait_for_timeout(1500)
        assert "Dentiste" in [x["titre"] for x in await pg.evaluate(cartes)]
        await pg.click("#flora")
        await pg.wait_for_timeout(800)
        # personne ne l'a demandé : une nouvelle, pas une carte dans le fil, tant qu'on ne la touche pas
        assert await pg.locator(".flora-bulle-fil li", has_text="Dentiste").count() == 0
        assert await pg.text_content(".flora-nouvelles") == "1 nouvelle ›"
        await pg.click(".flora-nouvelles")
        await pg.wait_for_timeout(300)
        prop = pg.locator(".flora-bulle-fil li", has_text="Dentiste").last
        texte = await prop.text_content()
        assert "Planté" in texte and "Le garder dans l'espace" in texte, texte
        await pg.screenshot(path="/tmp/florilege-agenda-flora.png")
        await prop.locator('button[data-choix="refuse"]').click()
        await pg.wait_for_timeout(1200)
        assert "Dentiste" not in [x["titre"] for x in await pg.evaluate(cartes)], "écarté de l'espace"
        assert "reste dans l'agenda" in (await prop.text_content())

        # supprimé de l'agenda : la carte disparaît ; rien d'annoncé
        n_fil = await pg.locator(".flora-bulle-fil li").count()
        await pg.evaluate("window.__agenda = window.__agenda.filter(e => e.id !== '1-a'); window.florilegeAgenda()")
        await pg.wait_for_timeout(1500)
        assert [x["titre"] for x in await pg.evaluate(cartes)] == ["Cours de chant"]
        assert await pg.locator(".flora-bulle-fil li").count() == n_fil

        # gardé d'une ouverture à l'autre
        await pg.goto(f"http://127.0.0.1:{port}/app/index.html?jeu=petit")
        await pg.wait_for_timeout(4000)
        assert [x["titre"] for x in await pg.evaluate(cartes)] == ["Cours de chant"]

        # changer d'avis : les jours fériés entrent, sans rien annoncer ; le choix est coché d'avance
        await pg.evaluate("window.__permis = true; window.__choisis = [4]")   # l'application les garde, elle
        n_fil = await pg.locator(".flora-bulle-fil li").count()
        await pg.evaluate("document.getElementById('agenda').click()")
        await pg.wait_for_timeout(800)
        assert await pg.locator("#choix-agendas label", has_text="Perso").locator("input").is_checked()
        await pg.locator("#choix-agendas label", has_text="Jours fériés").click()
        await pg.click("#choix-agendas .garder")
        await pg.wait_for_timeout(1500)
        t = sorted(x["titre"] for x in await pg.evaluate(cartes)); assert t == ["Atelier de reliure", "Cours de chant", "Fête nationale"], t   # le faux agenda, rechargé, a retrouvé l'atelier
        assert await pg.locator(".flora-bulle-fil li").count() == n_fil, "rien d'annoncé"

        assert not erreurs, erreurs
        await b.close()
        print("agenda dans la page : permission, cartes à leur heure, arrivée (une nouvelle) et accusé, écarter, suivre l'agenda : bon")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
