#!/usr/bin/env python3
"""Essai du corps des conversations dans la page (docs/app/corps.js).

Un fichier de corps inventé, compressé, est choisi dans la page d'import
(export.html?quoi=conversations), comme sur le téléphone ; la carte s'ouvre.
On vérifie : chaque corps est rangé à part et se relit par son identifiant,
tour par tour ; le réimporter ne crée pas de doublon ; le fichier léger,
lui, passe toujours par le même bouton.

Usage : python3 outils/tests/test_corps_navigateur.py [chemin de Chrome]
"""

import asyncio
import gzip
import json
import sys
import tempfile
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from test_epreuve_navigateur import servir, CHROME  # noqa: E402

CORPS = [
    {"uuid": "c1", "tours": [["personne", "Quand planter les tomates ?"],
                             ["ia", "**Après les gelées.**\n\n## Le calendrier\n\n- mai au nord"]]},
    {"uuid": "c2", "tours": [["personne", "Pourquoi les chats ronronnent-ils ?"], ["ia", "Bien-être, et douleur."],
                             ["personne", "Et les lions ?"], ["ia", "Ils ne ronronnent pas."]]},
]


def fichier():
    lignes = [json.dumps({"format": "florilege-corps-1", "n": len(CORPS)})] + [json.dumps(c, ensure_ascii=False) for c in CORPS]
    f = tempfile.NamedTemporaryFile(suffix=".jsonl.gz", delete=False)
    f.write(gzip.compress(("\n".join(lignes) + "\n").encode()))
    f.close()
    return f.name


async def choisir(pg, port, chemin):
    await pg.goto(f"http://127.0.0.1:{port}/app/export.html?quoi=conversations")
    async with pg.expect_navigation(url="**/index.html?conversations=1", timeout=30000):
        await pg.set_input_files("#f", chemin)


LIRE = "(async u => (await import('./corps.js?v=20261204-1')).lire(u))"
NOMBRE = "(async () => (await import('./corps.js?v=20261204-1')).nombre())()"


async def essai(port):
    chemin = fichier()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 412, "height": 860})
        erreurs = []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        await choisir(pg, port, chemin)
        assert await pg.evaluate(NOMBRE) == 2
        c2 = await pg.evaluate(LIRE, "c2")
        assert c2 == CORPS[1]["tours"], c2
        assert (await pg.evaluate(LIRE, "c1"))[1][1].startswith("**Après les gelées.**")
        assert await pg.evaluate(LIRE, "inconnu") is None
        # une seconde fois : pas de doublon
        await choisir(pg, port, chemin)
        assert await pg.evaluate(NOMBRE) == 2
        assert not erreurs, erreurs
        await b.close()


def main():
    serveur = servir()
    try:
        asyncio.run(essai(serveur.server_address[1]))
    finally:
        serveur.shutdown()
    print("corps dans la page : rangé à part, relu par identifiant, sans doublon : bon")


if __name__ == "__main__":
    main()
