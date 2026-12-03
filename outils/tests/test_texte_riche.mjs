// Le texte riche : le texte sans ses marques, pour les cartes vues de loin.
import assert from 'node:assert/strict';
import { brut } from '../../docs/app/texte-riche.js';
assert.equal(brut('# Titre\n- **un** _deux_ [lien](https://a.b) ![chat](https://x/y.png) ~~z~~ `c`'), 'Titre\n• un deux lien [chat] z c');
assert.equal(brut('nom_de_fichier reste'), 'nom_de_fichier reste');
console.log('texte riche : bon');
