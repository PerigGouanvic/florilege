#!/usr/bin/env python3
"""Essai de la sauvegarde (docs/app/sauvegarde.js), avec une fausse application.

Le faux pont garde le fichier de sauvegarde en mémoire de la page d'essai.
On pose un écrit et un faux export, on désigne le dossier (la sauvegarde
s'écrit), on efface tout, on redésigne le dossier : tout doit revenir.

Usage : python3 outils/tests/test_sauvegarde.py [chemin de Chrome]
"""

import asyncio
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

PONT = """
window.Florilege = {
  capturees: () => '[]', demander() {}, prioriser() {}, etat: () => '{}', cadence() {},
  version: () => 'essai', partages: () => '[]',
  dossierChoisi: () => sessionStorage.getItem('dossier') === '1',
  choisirDossier() { sessionStorage.setItem('dossier', '1'); setTimeout(() => window.florilegeDossier(0), 10); },
  ecrireSauvegarde(j) { sessionStorage.setItem('sauvegarde', j); },
  lireSauvegarde: () => sessionStorage.getItem('sauvegarde'),
};
"""


async def essai(port):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width": 412, "height": 860})
        await ctx.add_init_script(PONT)
        pg = await ctx.new_page()
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}/app/?jeu=petit")
        await pg.wait_for_timeout(2000)
        # un écrit et un faux export
        await pg.evaluate("""async () => {
          localStorage.setItem('florilege-ecrits-v1', JSON.stringify([{ t: 1, recu: 1, texte: 'Une pensée inventée' }]));
          const { garder } = await import('./garde-export.js?v=11');
          await garder('export', { nom: 'faux.zip', octets: new Uint8Array([1, 2, 3, 250]).buffer, quand: 1 });
        }""")
        await pg.evaluate("Florilege.choisirDossier()")
        await pg.wait_for_timeout(800)
        sauv = await pg.evaluate("sessionStorage.getItem('sauvegarde')")
        assert sauv and "Une pensée inventée" in sauv, sauv
        # tout effacer (comme une désinstallation), garder le « dossier »
        await pg.evaluate("""async () => {
          for (const k of Object.keys(localStorage)) localStorage.removeItem(k);
          await new Promise(ok => { const r = indexedDB.deleteDatabase('florilege-epreuve'); r.onsuccess = r.onerror = r.onblocked = ok; });
          sessionStorage.setItem('dossier', '0');
        }""")
        await pg.reload()
        await pg.wait_for_timeout(1500)
        fil = await pg.eval_on_selector_all(".flora-bulle-fil li", "l => l.map(x => x.textContent)")
        assert any("Sauvegarde" in f for f in fil), fil
        await pg.evaluate("Florilege.choisirDossier()")
        await pg.wait_for_timeout(2500)   # reprise, puis rechargement
        ecrits = await pg.evaluate("localStorage.getItem('florilege-ecrits-v1')")
        assert ecrits and "Une pensée inventée" in ecrits, ecrits
        octets = await pg.evaluate("""async () => {
          const { reprendre } = await import('./garde-export.js?v=11');
          const v = await reprendre('export');
          return v && Array.from(new Uint8Array(v.octets));
        }""")
        assert octets == [1, 2, 3, 250], octets
        assert not erreurs, erreurs
        await b.close()
        print("sauvegarde : écrite, effacée, retrouvée : bon")


if __name__ == "__main__":
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
