"""Fabrique la page web du texte d'ouverture, avec les fiches qui glissent.

Le texte (ouverture.fr.md) et les fiches (_travail/fiches.fr.md) restent
propres : aucun lien n'y est écrit. Les liens vers les fiches sont posés
ici, au moment de fabriquer la page, sur la première occurrence de chaque
expression de la table ANCRES.
"""
import html, re, sys, pathlib, markdown

RACINE = pathlib.Path(__file__).resolve().parent.parent

# expression du texte -> titre de la note, par langue
ANCRES = {
  "fr": {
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
  },
  "en": {
    "Mandarin": "Vertical time",
    "Torsten Hägerstrand": "Vertical time",
    "commonplace book": "Florilegium, commonplace book, scrapbook",
    "Luc d'Achery": "Spica, spicilège",
    "Montesquieu": "Spica, spicilège",
    "Sulawesi": "The cave and the scroll",
    "Marc Azéma": "The cave and the scroll",
    "Chinese handscroll": "The cave and the scroll",
    "Tools that draw conversations as trees": "Two sessions that give birth to a third",
    "Roman goddess of flowers": "Flora",
    "Lifestreams": "Time open to the future",
    "Vannevar Bush": "Links",
    "Ted Nelson": "Links",
    "planetarium": "Constellations",
    "D'Arcy Thompson": "The skeleton and the organism",
    "Benjamin Bach": "The skeleton and the organism",
    "Giorgia Lupi": "What comes out of it",
    "as it is designed": "Origin",
  },
}
LIBELLES = {
  "fr": {"fermer": "Fermer", "autre": '<a href="../">English</a>'},
  "en": {"fermer": "Close", "autre": '<a href="fr/">Français</a>'},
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
    fs = fiches((RACINE / f"notes.{lang}.md").read_text())
    titre, _, corps = texte.partition("\n")
    corps_html = markdown.markdown(corps)
    for expr, f in ANCRES[lang].items():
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
                   .replace("{{notes}}", notes)
                   .replace("{{fermer}}", LIBELLES[lang]["fermer"])
                   .replace("{{autre}}", LIBELLES[lang]["autre"]))

if __name__ == "__main__":
    # l'anglais est publié en premier : il est à la racine du site
    for lang, chemin in (("en", "docs/index.html"), ("fr", "docs/fr/index.html")):
        dest = RACINE / chemin
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(page(lang))
        print(dest)
    (RACINE / "docs/.nojekyll").write_text("")
    # README : le texte anglais entier, le lien vers la page, puis les notes
    texte = (RACINE / "ouverture.en.md").read_text().rstrip()
    notes = (RACINE / "notes.en.md").read_text().strip()
    lien = ("*Read this text with its notes opening in place: "
            "https://periggouanvic.github.io/florilege/ "
            "(version française : https://periggouanvic.github.io/florilege/fr/).*")
    (RACINE / "README.md").write_text(texte + "\n\n" + lien + "\n\n" + notes + "\n")
    print(RACINE / "README.md")
