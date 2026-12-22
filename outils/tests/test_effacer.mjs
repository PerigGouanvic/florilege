// node outils/tests/test_effacer.mjs
// Supprimer une carte en le disant (docs/app/effacer.js) : la carte regardée, la carte décrite,
// ce qui revient à l'IA, et ce qui n'est pas une demande. Phrases inventées.
import assert from 'node:assert/strict';
import { demande, mots } from '../../docs/app/effacer.js';
import { demande as ramener } from '../../docs/app/corbeille.js';

for (const t of ['Supprime cette carte', 'supprime la carte.', 'Flora, efface cette note stp', 'Efface celle-ci', 'Peux-tu supprimer cette carte ?', 'Je voudrais supprimer cette vidéo',
  'Mets cette carte à la corbeille', 'Jette cette photo à la poubelle', 'Supprime la carte que je regarde', 'Tu peux effacer cette carte-là, s’il te plaît ?', 'Supprime cette carte de l\'espace', 'Efface l\'image'])
  assert.deepEqual(demande(t), { quoi: 'cette' }, t);
for (const t of ['Supprime-la', 'efface-la !', 'Supprime ça', 'Jette-la', 'Mets-la à la corbeille', 'Tu peux la supprimer ?', 'Je veux l\'effacer'])
  assert.deepEqual(demande(t), { quoi: 'pronom' }, t);
for (const [t, sujet, sorte] of [
  ['Supprime la carte qui parle de courges', 'courges', null], ['Efface la note sur le potager', 'le potager', 'note'],
  ['Supprime la conversation « Semis de tomates »', 'Semis de tomates', 'conv'], ['Mets la vidéo des échecs à la corbeille', 'échecs', 'video'],
  ['Jette la photo du chat, merci', 'chat', 'photo'], ['Peux-tu effacer la fleur intitulée Été indien ?', 'Été indien', 'fleur'], ['Supprime la carte de l\'avion', 'avion', null]])
  assert.deepEqual(demande(t), { quoi: 'decrite', sujet, sorte }, t);
// à l'IA, ou à personne
for (const t of ['Supprime la note d\'hier', 'Supprime toutes mes notes sur les courges', 'Efface la note que j\'ai écrite ce matin', 'Efface la conversation du 3 mars', 'Supprime les cartes',
  'Ne supprime pas cette carte', 'Comment supprimer une carte ?', 'Est-ce que je peux supprimer une carte ?', 'Enlève ça', 'Retire la fleur du bouquet', 'Supprime la fleur du bouquet',
  'Retire le guide', 'Efface les liens', 'Supprime le lien', 'Pourquoi tu as supprimé cette carte ?', 'Supprime cette carte et écris une note', 'J\'ai supprimé cette carte', 'La carte', ''])
  assert.equal(demande(t), null, t);
// la corbeille garde ses phrases
for (const t of ['Ramène ce que j\'ai effacé', 'La corbeille', 'Remets la carte que j\'ai supprimée']) { assert.ok(ramener(t), t); assert.equal(demande(t), null, t); }

assert.equal(mots('Semis de tomates'), 'semis tomates');
assert.equal(mots('l\'avion à l\'été'), 'avion ete');
assert.equal(mots('de la'), '');
console.log('ok');
