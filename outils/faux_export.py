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


# ─── Une vie riche : un présent dense, aux intérêts nombreux ──────────────
# Trente intérêts (les THEMES de docs/epreuve/vignettes.js), chacun avec sa
# manière d'occuper le présent : quotidien, par rafales, endormi puis
# réveillé, ou tout neuf. Sur les quatre derniers mois, une quinzaine de
# milliers de ❤️ ; derrière, une vie clairsemée. Le thème d'une spica est tiré
# du hachage de son lien : on choisit donc les identifiants dont le hachage
# tombe sur l'intérêt voulu (même hachage que vignettes.js).

N_THEMES = 30


def hacher(texte):
    h = 2166136261
    for c in texte:
        h ^= ord(c)
        h = (h * 16777619) & 0xFFFFFFFF
    h ^= h >> 16; h = (h * 0x85EBCA6B) & 0xFFFFFFFF
    h ^= h >> 13; h = (h * 0xC2B2AE35) & 0xFFFFFFFF
    h ^= h >> 16
    return h


def lien(i):
    return f"https://www.tiktokv.com/share/video/{i}/"


def fabriquer_riche(graine=7):
    r = random.Random(graine)
    jours = 120
    debut = MAINTENANT - timedelta(days=jours)
    par_theme = [[] for _ in range(N_THEMES)]
    for th in range(N_THEMES):
        sorte = r.choices(["quotidien", "rafales", "reveil", "neuf"], weights=[10, 10, 6, 4])[0]
        base = r.uniform(0.5, 6) * (2 if th < 6 else 1)   # quelques grands intérêts
        for j in range(jours):
            jour = debut + timedelta(days=j)
            if sorte == "quotidien":
                n = r.random() < 0.8 and round(r.expovariate(1 / base))
            elif sorte == "rafales":
                n = round(r.expovariate(1 / (base * 12))) if r.random() < 0.08 else (r.random() < 0.15)
            elif sorte == "reveil":
                n = round(r.expovariate(1 / base)) if j > jours * r.uniform(0.6, 0.9) or j < 15 else 0
            else:
                n = round(r.expovariate(1 / (base * 1.5))) if j > jours - 30 else 0
            if n:
                par_theme[th] += dans_intervalle(r, jour, min(jour + timedelta(days=1), MAINTENANT), int(n))
    # la dernière journée : une centaine d'éléments, de 7 h à minuit, répartis
    # sur une vingtaine d'intérêts, pour voir ce que donne un jour chargé
    veille = MAINTENANT - timedelta(days=1)
    actifs = r.sample(range(N_THEMES), 22)
    for _ in range(100):
        th = r.choice(actifs)
        par_theme[th].append(veille + timedelta(seconds=r.random() * 86400))
    # derrière le présent, une vie clairsemée, d'intérêts quelconques
    for t in vie_clairsemee(r, 2500):
        par_theme[r.randrange(N_THEMES)].append(t)
    for t in dans_intervalle(r, MAINTENANT - timedelta(days=3 * 365), debut, 2500):
        par_theme[r.randrange(N_THEMES)].append(t)

    # des identifiants dont le hachage tombe sur le bon intérêt
    besoin = [len(d) for d in par_theme]
    ids = [[] for _ in range(N_THEMES)]
    i = PREMIER_ID + 500_000_000
    while any(len(ids[k]) < besoin[k] for k in range(N_THEMES)):
        k = hacher(lien(i)) % N_THEMES
        if len(ids[k]) < besoin[k]:
            ids[k].append(i)
        i += 1
    paires = [(d, ids[k][n]) for k in range(N_THEMES) for n, d in enumerate(par_theme[k])]
    paires.sort(reverse=True)
    liste = [{"date": d.strftime("%Y-%m-%d %H:%M:%S"), "link": lien(i)} for d, i in paires]
    export = {"Activity": {"Like List": {"ItemFavoriteList": liste}}}
    chemin = SORTIE / "user_data_tiktok_riche.json"
    chemin.write_text(json.dumps(export, ensure_ascii=False, separators=(",", ":")))
    recents = sum(1 for d, _ in paires if d >= debut)
    print(f"{chemin.relative_to(RACINE)} : {len(liste)} ❤️ dont {recents} sur les {jours} derniers jours, "
          f"{chemin.stat().st_size / 1e6:.1f} Mo")


if __name__ == "__main__":
    import sys
    if sys.argv[1:] == ["riche"]:
        fabriquer_riche()
    else:
        for i, (nom, cible) in enumerate(JEUX.items()):
            fabriquer(nom, cible, graine=2026 + i)
        fabriquer_riche()
