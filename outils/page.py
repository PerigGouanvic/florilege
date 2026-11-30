"""Fabrique la page web du texte d'ouverture, avec les fiches qui glissent.

Le texte (ouverture.fr.md) et les fiches (_travail/fiches.fr.md) restent
propres : aucun lien n'y est écrit. Les liens vers les fiches sont posés
ici, au moment de fabriquer la page, sur la première occurrence de chaque
expression de la table ANCRES.
"""
import html, re, sys, pathlib, markdown

RACINE = pathlib.Path(__file__).resolve().parent.parent

# expression du texte -> titre de la fiche
ANCRES = {
    "Le mandarin": "Le temps vertical",
    "Torsten Hägerstrand": "Le temps vertical",
    "commonplace book": "Florilège, commonplace book, scrapbook",
    "Luc d'Achery": "Spica, spicilège",
    "Montesquieu": "Spica, spicilège",
    "Sulawesi": "La grotte et le rouleau",
    "Marc Azéma": "La grotte et le rouleau",
    "rouleau chinois": "La grotte et le rouleau",
    "Les outils qui dessinent les conversations en arbres": "Deux sessions qui en font naître une troisième",
    "déesse romaine des fleurs": "Flora",
    "Lifestreams": "Le temps ouvert vers l'avenir",
    "Vannevar Bush": "Les liens",
    "Ted Nelson": "Les liens",
    "planétarium": "Les constellations",
    "D'Arcy Thompson": "L'ossature et l'organisme",
    "Benjamin Bach": "L'ossature et l'organisme",
    "Giorgia Lupi": "Ce qu'on en sort",
    "tel qu'il est conçu": "L'origine",
}

def ident(titre):
    t = re.sub(r"[^\w]+", "-", titre.lower()).strip("-")
    return "f-" + t

def fiches(md):
    blocs = re.split(r"^## ", md, flags=re.M)[1:]
    out = {}
    for b in blocs:
        titre, _, corps = b.partition("\n")
        out[titre.strip()] = markdown.markdown(corps.strip())
    return out

def page(lang="fr"):
    texte = (RACINE / f"ouverture.{lang}.md").read_text()
    fs = fiches((RACINE / f"_travail/fiches.{lang}.md").read_text())
    titre, _, corps = texte.partition("\n")
    corps_html = markdown.markdown(corps)
    for expr, f in ANCRES.items():
        if f not in fs:
            print("fiche absente :", f, file=sys.stderr); continue
        e = html.escape(expr, quote=False).replace("'", "&#x27;")
        for cand in (expr, e, expr.replace("'", "&#39;"), expr.replace("'", "’")):
            if cand in corps_html:
                corps_html = corps_html.replace(
                    cand, f'<a class="fiche" href="#{ident(f)}">{cand}</a>', 1)
                break
        else:
            print("ancre introuvable :", expr, file=sys.stderr)
    notes = "\n".join(
        f'<section class="note" id="{ident(t)}"><h3>{html.escape(t)}</h3>{c}</section>'
        for t, c in fs.items())
    gabarit = (RACINE / "outils/gabarit.html").read_text()
    return (gabarit.replace("{{lang}}", lang)
                   .replace("{{titre}}", html.escape(titre.lstrip("# ").strip()))
                   .replace("{{corps}}", corps_html)
                   .replace("{{notes}}", notes))

if __name__ == "__main__":
    lang = sys.argv[1] if len(sys.argv) > 1 else "fr"
    dest = RACINE / ("docs/index.html" if lang == "fr" else f"docs/{lang}/index.html")
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(page(lang))
    print(dest)
