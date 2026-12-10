# florilege

Dépôt public de Florilège. Le texte d'ouverture (`ouverture.fr.md`, `ouverture.en.md`) décrit le logiciel achevé et fait autorité sur les concepts ; les sources sont dans `notes.fr.md` et `notes.en.md`. Le code vit dans `docs/` (Florilège : `docs/app/` ; `docs/epreuve/` renvoie vers lui) et les outils dans `outils/`.

L'état du projet, les décisions et les notes de passation vivent dans le dépôt privé de travail `florilege-lab` : le lire d'abord.

## Règle absolue

Rien de privé n'entre ici : ni données personnelles (exports, photos, liens de vidéos, historiques), ni secrets, ni chemins de machine, ni notes de travail. Les tests utilisent des données inventées.

## Travail

- Développement et essais sur téléphone : pas de console, retour visible dans la page.
- Code petit, avec des tests qu'on lance soi-même (`outils/tests/`).
- Le manuel (`docs/app/manuel.md`) liste chaque fonction, ses instructions et sa couleur (🟢 essayé, ça marche ; 🟡 en partie ; 🟠 fait, pas encore essayé ; 🔴 en pause ou en panne). Tout changement de fonction le met à jour dans le même commit ; `outils/tests/test_manuel.mjs` vérifie sa forme.
- Le guide de Flora (`docs/app/guide.md`) dit chaque fonction du manuel dans la voix de Flora, à qui la découvre (« tu », quelques phrases, sans le journal du développement) : mêmes groupes, mêmes titres, même ordre. Une fonction ajoutée ou changée au manuel l'est aussi au guide, dans le même commit ; `outils/tests/test_guide.mjs` vérifie que rien ne manque.
- Pousser après chaque changement validé.
