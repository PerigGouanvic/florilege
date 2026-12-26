// Le texte riche : le texte sans ses marques, pour les cartes vues de loin.
import assert from 'node:assert/strict';
import { brut, lireBlocs } from '../../docs/app/texte-riche.js';
assert.equal(brut('# Titre\n- **un** _deux_ [lien](https://a.b) ![chat](https://x/y.png) ~~z~~ `c`'), 'Titre\n• un deux lien [chat] z c');
assert.equal(brut('nom_de_fichier reste'), 'nom_de_fichier reste');
// la lecture commune à la page vivante et à la carte peinte
assert.deepEqual(lireBlocs('# Titre\nun **deux**\ntrois\n\n- a\n  suite\n- b\n1. c\n> d\n---'), [
  { t: 'titre', n: 1, lignes: [['Titre']] },
  { t: 'para', lignes: [['un ', { k: 'strong', e: ['deux'] }], ['trois']] },
  { t: 'liste', ordonnee: false, debut: 1, lignes: [['a', ' ', 'suite'], ['b']] },
  { t: 'liste', ordonnee: true, debut: 1, lignes: [['c']] },
  { t: 'citation', lignes: [['d']] },
  { t: 'trait', lignes: [] }]);
assert.deepEqual(lireBlocs('[x](javascript:mal)')[0].lignes, [['x']], 'seulement http(s)');
// une marque écrite avec sa barre oblique (agenda.js, sessions.js) est une lettre
assert.deepEqual(lireBlocs('**Salle \\[B\\]** du\\_parc \\*x\\*')[0].lignes, [[{ k: 'strong', e: ['Salle [B]'] }, ' du_parc *x*']]);
assert.equal(brut('**Salle \\[B\\]** \\_du\\_ parc'), 'Salle [B] _du_ parc');
assert.deepEqual(lireBlocs('`a\\_b`')[0].lignes, [[{ k: 'code', e: ['a\\_b'] }]], 'dans du code, la barre reste');
console.log('texte riche : bon');
