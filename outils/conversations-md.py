#!/usr/bin/env python3
"""Rendre un dossier de conversations exportées en Markdown en un fichier léger
que Florilège range dans le téléphone (Flora → Ouvrir → Conversations).

À quoi ça sert : une exportation de conversations (une IA de recherche, un
assistant…) compte souvent des milliers de fichiers et des centaines de
mégaoctets. Florilège n'en est pas l'archive, il en est la lecture : chaque
conversation devient une spica légère, posée à son heure, qui garde de quoi
la reconnaître et la retrouver (titre, première question, début de la
première réponse) et l'adresse de l'original. Le fichier rendu doit rester
petit (moins de 10 Mo) pour passer partout.

Format lu : un fichier .md par conversation, commençant par un en-tête YAML
entre deux lignes `---`, avec au moins un identifiant (`chat_uuid`, `uuid`
ou `id`) et une date (`date_created`, `created` ou `date`). Champs facultatifs :
`date_updated`, `title`, `conversation_length`, `model_used`, `chat_source`,
`direct_access_url`. Les tours de parole sont des titres `## ` : le premier
qui porte « Utilisateur », « User », « Human » ou 👤 est la question, le
suivant la réponse ; ils sont séparés par une ligne `---`.

Sans doublon : l'identité est l'identifiant de la conversation. Si deux
fichiers portent le même, on garde le plus récemment mis à jour.

Le corps (option --corps) : à côté du fichier léger, un second fichier,
compressé (gzip), garde chaque conversation entière, tour par tour, verbatim
(Markdown ; la rubrique Sources en fin de réponse est mise à part, en
références). C'est l'archive, le
corps de la session : Florilège le range dans le téléphone, une entrée par
conversation, et ne lit un corps que quand sa fenêtre s'approche. Format : des
lignes JSON ; la première est l'en-tête ({"format": "florilege-corps-1", "n"}),
puis une ligne par conversation : {"uuid", "tours": [[rôle, texte], …]}, rôle
« personne » ou « ia ». Un tour qui avait une rubrique Sources porte un
troisième élément, ses références : [[n, titre, adresse, extrait], …] (n est
le numéro des renvois [n] du texte ; extrait coupé à 160 caractères). Les
références sont des portes vers l'extérieur, pas du texte à vectoriser. Le numéro d'un tour est sa place dans la liste (les
tours vides y restent, comme chaînes vides) : c'est le même que celui des
passages vectorisés.

Usage :
    python3 conversations-md.py DOSSIER SORTIE.json [--question 300] [--verso 500] [--corps CORPS.jsonl.gz]
"""

import json
import os
import re
import sys
from datetime import datetime

try:
    import yaml   # facultatif : sans lui, une lecture simple de l'en-tête
except ImportError:   # pragma: no cover
    yaml = None

FORMAT = 'florilege-conversations-1'
FORMAT_CORPS = 'florilege-corps-1'


def lire_entete(texte):
    """Rend (entête: dict, corps: str), ou (None, texte) sans en-tête."""
    if not texte.startswith('---'):
        return None, texte
    fin = re.search(r'\n---[ \t]*\n', texte[3:])
    if not fin:
        return None, texte
    brut = texte[3:3 + fin.start()]
    corps = texte[3 + fin.end():]
    if yaml is not None:
        try:
            e = yaml.safe_load(brut)
            if isinstance(e, dict):
                return e, corps
        except Exception:
            pass
    e = {}
    for ligne in brut.split('\n'):
        m = re.match(r'^([A-Za-z_]+):\s?(.*)$', ligne)
        if m:
            v = m.group(2).strip()
            if len(v) >= 2 and v[0] == v[-1] and v[0] in '\'"':
                v = v[1:-1].replace("''", "'") if v[0] == "'" else v[1:-1]
            e[m.group(1)] = v
    return e, corps


def en_ms(v):
    """Une date (texte ISO, ou objet date de YAML) en millisecondes UTC, ou None."""
    if v is None or v == '':
        return None
    if isinstance(v, datetime):
        d = v
    else:
        s = str(v).strip().replace('Z', '+00:00')
        try:
            d = datetime.fromisoformat(s)
        except ValueError:
            return None
    if d.tzinfo is None:   # sans fuseau : on la lit en UTC
        from datetime import timezone
        d = d.replace(tzinfo=timezone.utc)
    return int(d.timestamp() * 1000)


TOUR_HUMAIN = re.compile(r'(utilisateur|user|human|humain|👤)', re.I)


def tours(corps):
    """Les tours de parole : [(titre, texte)], dans l'ordre."""
    # un tour commence par un titre `## ` placé juste après une ligne `---` (ou en
    # tête) : les titres `## ` à l'intérieur d'une réponse n'en sont pas
    morceaux = re.split(r'(?:\A|^---[ \t]*\n)\s*^## +(.*)$', corps, flags=re.M)
    if len(morceaux) < 3:
        morceaux = re.split(r'^## +(.*)$', corps, flags=re.M)
    r = []
    for k in range(1, len(morceaux) - 1, 2):
        r.append((morceaux[k].strip(), morceaux[k + 1]))
    return r


def nettoyer(md):
    """Du Markdown au texte simple : liens, renvois [n], marques, sources retirés."""
    t = re.split(r'^#{2,4} +(Sources|Citations|Références|References)\b', md, flags=re.M | re.I)[0]
    t = re.sub(r'^---[ \t]*$', '', t, flags=re.M)
    t = re.sub(r'!\[[^\]]*\]\([^)]*\)', '', t)              # images
    t = re.sub(r'\[([^\]]+)\]\((?:[^()]|\([^)]*\))*\)', r'\1', t)   # liens : leur texte
    t = re.sub(r'\[\d+(?:[,\s]*\d+)*\]', '', t)             # renvois [1][2] ou [1, 2]
    t = re.sub(r'```.*?```', ' ', t, flags=re.S)            # blocs de code
    t = re.sub(r'`([^`]*)`', r'\1', t)
    t = re.sub(r'^\s{0,3}#{1,6}\s.*$', '', t, flags=re.M)   # titres de section : retirés
    t = re.sub(r'^\s*>\s?', '', t, flags=re.M)              # citations
    t = re.sub(r'^\s*(?:[-*+]|\d+[.)])\s+', '', t, flags=re.M)   # puces
    t = re.sub(r'^\s*\|?[-:| ]+\|[-:| ]*$', '', t, flags=re.M)   # filets de tableaux
    t = t.replace('|', ' ')
    t = re.sub(r'(\*\*|__|\*|_)(?=\S)(.+?)(?<=\S)\1', r'\2', t)  # gras, italique
    t = re.sub(r'https?://\S+', '', t)
    t = re.sub(r'\s+', ' ', t).strip()
    return t


def sans_sources(md):
    """Le texte établi d'un tour : verbatim, sans la rubrique Sources finale."""
    return re.split(r'^#{2,4} +(Sources|Citations|Références|References)\b', md, flags=re.M | re.I)[0].strip()


RE_SOURCE = re.compile(r'^\s*(\d+)\.\s+\[(.*)\]\((https?://[^)\s]+)\)[ \t]*$', re.M)


def references(md):
    """La rubrique Sources d'un tour : [[n, titre, adresse, extrait]], ou []."""
    m = re.search(r'^#{2,4} +(Sources|Citations|Références|References)\b.*$', md, flags=re.M | re.I)
    if not m:
        return []
    bloc = md[m.end():]
    refs, trouvees = [], list(RE_SOURCE.finditer(bloc))
    for k, r in enumerate(trouvees):
        fin = trouvees[k + 1].start() if k + 1 < len(trouvees) else len(bloc)
        suite = bloc[r.end():fin]
        extrait = ' '.join(l.strip()[1:].strip() for l in suite.split('\n') if l.strip().startswith('>'))
        extrait = re.sub(r'\s+', ' ', extrait).strip()
        refs.append([int(r.group(1)), r.group(2).strip(), r.group(3), couper(extrait, 160)])
    return refs


def lire_corps(texte):
    """Le corps d'une conversation : {'uuid', 'tours': [[rôle, Markdown]]}, ou None."""
    e, corps = lire_entete(texte)
    if not e:
        return None
    uid = e.get('chat_uuid') or e.get('uuid') or e.get('id')
    if not uid:
        return None
    ts = []
    for titre, md in tours(corps):
        refs = references(md)
        md = sans_sources(md)
        md = re.sub(r'\n---[ \t]*$', '', md).strip()   # le filet qui sépare du tour suivant
        t = ['personne' if TOUR_HUMAIN.search(titre) else 'ia', md]
        if refs:
            t.append(refs)
        ts.append(t)
    return {'uuid': str(uid), 'tours': ts}


def couper(t, n):
    if len(t) <= n:
        return t
    c = t[:n]
    k = c.rfind(' ')
    if k > n * 0.6:
        c = c[:k]
    return c.rstrip(' ,;:.') + '…'


def lire_conversation(texte, nom='', n_question=300, n_verso=500):
    """Une conversation (dict compact), ou None si le fichier n'en est pas une."""
    e, corps = lire_entete(texte)
    if not e:
        return None
    uid = e.get('chat_uuid') or e.get('uuid') or e.get('id')
    t = en_ms(e.get('date_created') or e.get('created') or e.get('date'))
    if not uid or t is None:
        return None
    ts = tours(corps)
    question, reponse = '', ''
    for k, (titre, txt) in enumerate(ts):
        if TOUR_HUMAIN.search(titre):
            question = nettoyer(txt)
            if k + 1 < len(ts):
                reponse = nettoyer(ts[k + 1][1])
            break
    titre = str(e.get('title') or '').strip()
    if not titre:
        m = re.search(r'^# +(.+)$', corps, flags=re.M)
        titre = m.group(1).strip() if m else os.path.splitext(nom)[0]
    titre = re.sub(r'\s+', ' ', titre)
    c = {'uuid': str(uid), 't': t}
    maj = en_ms(e.get('date_updated') or e.get('updated'))
    if maj is not None and maj - t > 60_000:   # mise à jour distincte de la création
        c['maj'] = maj
    c['titre'] = couper(titre, 160)
    q = couper(question, n_question)
    if q and not titre.startswith(q.rstrip('…')) and q.rstrip('…') != titre:
        c['question'] = q          # la question n'est gardée que si le titre ne la dit pas déjà
    elif len(question) > len(titre) + 10:
        c['question'] = q
    if reponse:
        c['verso'] = couper(reponse, n_verso)
    n = e.get('conversation_length')
    try:
        n = int(n)
    except (TypeError, ValueError):
        n = sum(1 for _ in ts) or None
    if n:
        c['n'] = n
    if e.get('model_used'):
        c['modele'] = str(e['model_used'])
    if e.get('direct_access_url'):
        c['adresse'] = str(e['direct_access_url'])
    if e.get('chat_source'):
        c['source'] = str(e['chat_source'])
    return c


def lire_dossier(dossier, n_question=300, n_verso=500, corps=None):
    """Rend (conversations triées par date, compte) ; sans doublon par identifiant.
    Si `corps` est un dict, il reçoit le corps de chaque conversation gardée."""
    par_id, compte = {}, {'lues': 0, 'ignorees': 0, 'doubles': 0}
    for nom in sorted(os.listdir(dossier)):
        if not nom.lower().endswith('.md'):
            continue
        try:
            with open(os.path.join(dossier, nom), encoding='utf-8') as f:
                texte = f.read()
            c = lire_conversation(texte, nom, n_question, n_verso)
        except (OSError, UnicodeDecodeError):
            c = None
        if not c:
            compte['ignorees'] += 1
            continue
        compte['lues'] += 1
        ancien = par_id.get(c['uuid'])
        if ancien:
            compte['doubles'] += 1
            if c.get('maj', c['t']) <= ancien.get('maj', ancien['t']):
                continue
        par_id[c['uuid']] = c
        if corps is not None:
            corps[c['uuid']] = lire_corps(texte)
    return sorted(par_id.values(), key=lambda c: c['t']), compte


def compacter(convs):
    """Le fichier rendu. Les champs répétés partout (source, forme de l'adresse)
    montent dans l'en-tête, pour alléger chaque conversation."""
    sources = {c.get('source') for c in convs}
    source = sources.pop() if len(sources) == 1 else None
    modele_adresse = None
    if convs and all(c.get('adresse', '').endswith(c['uuid']) for c in convs):
        bases = {c['adresse'][:-len(c['uuid'])] for c in convs}
        if len(bases) == 1:
            modele_adresse = bases.pop() + '{uuid}'
    sortie = []
    for c in convs:
        c = dict(c)
        if source is not None:
            c.pop('source', None)
        if modele_adresse:
            c.pop('adresse', None)
        sortie.append(c)
    tete = {'format': FORMAT, 'n': len(sortie)}
    if source:
        tete['source'] = source
    if modele_adresse:
        tete['adresse'] = modele_adresse
    tete['conversations'] = sortie
    return tete


def ecrire(chemin, donnees):
    with open(chemin, 'w', encoding='utf-8') as f:
        json.dump(donnees, f, ensure_ascii=False, separators=(',', ':'))
    return os.path.getsize(chemin)


def ecrire_corps(chemin, convs, corps):
    """Le fichier des corps, compressé, dans l'ordre des conversations."""
    import gzip
    with gzip.open(chemin, 'wt', encoding='utf-8', compresslevel=9) as f:
        f.write(json.dumps({'format': FORMAT_CORPS, 'n': len(convs)}, ensure_ascii=False) + '\n')
        for c in convs:
            k = corps.get(c['uuid'])
            if k:
                f.write(json.dumps(k, ensure_ascii=False, separators=(',', ':')) + '\n')
    return os.path.getsize(chemin)


def main(argv):
    import argparse
    p = argparse.ArgumentParser(description='Conversations Markdown → fichier léger pour Florilège')
    p.add_argument('dossier')
    p.add_argument('sortie')
    p.add_argument('--question', type=int, default=300, help='caractères gardés de la première question')
    p.add_argument('--verso', type=int, default=500, help='caractères gardés du début de la réponse')
    p.add_argument('--corps', help='écrire aussi le corps entier des conversations (.jsonl.gz)')
    a = p.parse_args(argv)
    corps = {} if a.corps else None
    convs, compte = lire_dossier(a.dossier, a.question, a.verso, corps)
    taille = ecrire(a.sortie, compacter(convs))
    print(f"{compte['lues']} lues, {compte['ignorees']} ignorées, {compte['doubles']} en double ; "
          f"{len(convs)} conversations, {taille / 1e6:.1f} Mo")
    if a.corps:
        t = ecrire_corps(a.corps, convs, corps)
        n = sum(len(k['tours']) for k in corps.values() if k)
        nr = sum(len(x[2]) for k in corps.values() if k for x in k['tours'] if len(x) > 2)
        print(f"corps : {n} tours, {nr} références, {t / 1e6:.1f} Mo compressés")
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
