#!/usr/bin/env python3
"""Fabrique de faux exports TikTok pour l'épreuve de charge.

Le fichier produit a la forme d'un export TikTok réel (format JSON) :
user_data["Activity"]["Like List"]["ItemFavoriteList"], chaque entrée
portant une date et un lien. Il est lu par le même importeur que le vrai
export, si bien que le jour où les vraies données arrivent, elles passent
par le même chemin.

Rien de réel là-dedans : dates tirées au sort, identifiants de vidéo qui
commencent par 1 (les vraies vidéos TikTok ont des identifiants qui
commencent par 6 ou 7), aucune personne réelle.

Le jeu mêle des périodes très denses (une soirée de deux cents ❤️, une
semaine de plusieurs milliers, quelques mois chargés) et l'étendue d'une
vie de quatre-vingts ans, plus clairsemée, avec ses silences.

Usage : python3 outils/faux_export.py   (écrit docs/epreuve/donnees/)
"""

import json
import random
from datetime import datetime, timedelta, timezone
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
SORTIE = RACINE / "docs" / "epreuve" / "donnees"

# Moment de l'export fictif, fixe pour que le jeu soit toujours le même.
MAINTENANT = datetime(2026, 11, 29, 18, 0, 0, tzinfo=timezone.utc)
DEBUT_VIE = MAINTENANT - timedelta(days=round(80 * 365.25))

JEUX = {
    "petit": 5_000,
    "moyen": 20_000,
    "grand": 60_000,
    "enorme": 150_000,
}

PREMIER_ID = 1_000_000_000_000_000_000


def heure_du_soir(r):
    """Une heure de la journée, plus souvent le soir."""
    h = r.choices(range(24), weights=[2, 1, 1, 1, 1, 1, 2, 3, 3, 3, 3, 4,
                                      5, 4, 4, 4, 5, 6, 8, 10, 12, 12, 9, 5])[0]
    return timedelta(hours=h, minutes=r.random() * 60)


def dans_intervalle(r, debut, fin, n, soir=True):
    duree = (fin - debut).total_seconds()
    sortie = []
    for _ in range(n):
        if soir and duree > 2 * 86400:
            jour = debut + timedelta(days=int(r.random() * duree / 86400))
            t = jour.replace(hour=0, minute=0, second=0) + heure_du_soir(r)
            if t < debut or t > fin:
                t = debut + timedelta(seconds=r.random() * duree)
        else:
            t = debut + timedelta(seconds=r.random() * duree)
        sortie.append(t)
    return sortie


def vie_clairsemee(r, n):
    """L'étendue d'une vie : une activité qui varie de mois en mois,
    avec des silences de plusieurs mois ou années."""
    mois = []
    t = DEBUT_VIE
    activite = 1.0
    silence = 0
    while t < MAINTENANT - timedelta(days=3 * 365):
        if silence > 0:
            silence -= 1
            poids = 0.0
        else:
            if r.random() < 0.02:
                silence = r.randint(3, 40)
            activite = min(4.0, max(0.1, activite * r.uniform(0.7, 1.4)))
            poids = activite
        mois.append((t, poids))
        t += timedelta(days=30.44)
    total = sum(p for _, p in mois) or 1.0
    sortie = []
    for debut, poids in mois:
        k = round(n * poids / total)
        sortie += dans_intervalle(r, debut, debut + timedelta(days=30.44), k)
    return sortie


def fabriquer(nom, cible, graine):
    r = random.Random(graine)
    dates = []

    # Une soirée de deux cents ❤️, en trois heures.
    soiree = datetime(2025, 3, 14, 23, 0, tzinfo=timezone.utc)
    dates += dans_intervalle(r, soiree, soiree + timedelta(hours=3), 200, soir=False)

    # Une semaine de plusieurs milliers.
    semaine = datetime(2024, 7, 8, tzinfo=timezone.utc)
    dates += dans_intervalle(r, semaine, semaine + timedelta(days=7), max(1000, cible // 12))

    # Les trois dernières années, quotidiennes.
    recent = MAINTENANT - timedelta(days=3 * 365)
    dates += dans_intervalle(r, recent, MAINTENANT, round(cible * 0.45))

    # La vie entière, clairsemée.
    dates += vie_clairsemee(r, round(cible * 0.15))

    # Quelques mois chargés, à d'autres décennies.
    reste = cible - len(dates)
    for annee in (1978, 1999, 2013):
        mois = datetime(annee, r.randint(1, 11), 1, tzinfo=timezone.utc)
        dates += dans_intervalle(r, mois, mois + timedelta(days=30), max(0, reste // 3))

    dates.sort(reverse=True)  # les plus récents d'abord
    liste = [
        {
            "date": d.strftime("%Y-%m-%d %H:%M:%S"),
            "link": f"https://www.tiktokv.com/share/video/{PREMIER_ID + i}/",
        }
        for i, d in enumerate(dates)
    ]
    export = {"Activity": {"Like List": {"ItemFavoriteList": liste}}}
    SORTIE.mkdir(parents=True, exist_ok=True)
    chemin = SORTIE / f"user_data_tiktok_{nom}.json"
    chemin.write_text(json.dumps(export, ensure_ascii=False, separators=(",", ":")))
    print(f"{chemin.relative_to(RACINE)} : {len(liste)} ❤️, "
          f"{chemin.stat().st_size / 1e6:.1f} Mo")


if __name__ == "__main__":
    for i, (nom, cible) in enumerate(JEUX.items()):
        fabriquer(nom, cible, graine=2026 + i)
