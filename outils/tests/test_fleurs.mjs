// node outils/tests/test_fleurs.mjs
// Les fleurs écrites ailleurs, attrapées à l'écran : des textes d'écran inventés.
import assert from 'node:assert/strict';
import { fleursDans, nouvelles, heure, debut } from '../../docs/app/fleurs.js';

const t = (j, h, m = 0) => new Date(2026, 11, j, h, m).getTime();

// ─── trouver les fleurs ──────────────────────────────────────────────────
// comme la Liseuse les rend : des lignes, un repère devant, une fin sur la même ligne
const ecran = [
  'Menu  Une conversation',
  '1 Avant les fleurs, un paragraphe.',
  '2 🌸 Fleur · 2026-12-03 16:04',
  'Recadrage : le jardin se lit dans le carnet.',
  'Bourgeon : décider ce qu\'on lit.  🌸',
  '3 🌸 Fleur · 2026-12-03 16:08 — Décision : seulement le titre. 🌸',
  '4 🌸 **Fleur · 2026-12-03 9h30**',
  'Une fleur du matin, écrite en gras par une autre IA.',
  '🌸',
  '5 🌸 Fleur · 2026-12-03 18:46',
  'Coupée par le bas de l\'écran…',
].join('\n');
const { fleurs, coupees } = fleursDans(ecran);
assert.equal(fleurs.length, 3);
assert.equal(coupees, 1, 'la dernière n\'a pas sa fin');
assert.deepEqual(fleurs[0], { t: t(3, 16, 4), texte: '🌸 Fleur · 2026-12-03 16:04\nRecadrage : le jardin se lit dans le carnet.\nBourgeon : décider ce qu\'on lit.' });
assert.deepEqual(fleurs[1], { t: t(3, 16, 8), texte: '🌸 Fleur · 2026-12-03 16:08\nDécision : seulement le titre.' });
assert.equal(fleurs[2].t, t(3, 9, 30));
assert.equal(fleurs[2].texte, '🌸 Fleur · 2026-12-03 09:30\nUne fleur du matin, écrite en gras par une autre IA.');

// tout sur une ligne (un paragraphe rendu d'un bloc) : le bourgeon garde la sienne
assert.equal(fleursDans('**4** 🌸 Fleur · 2026-12-03 17:27 Deux comptes. Bourgeon : lire l\'appli (à moi). 🌸').fleurs[0].texte,
  '🌸 Fleur · 2026-12-03 17:27\nDeux comptes.\nBourgeon : lire l\'appli (à moi).');

// deux têtes de suite : la première n'a pas sa fin
assert.deepEqual(fleursDans('🌸 Fleur · 2026-12-03 10:00 sans fin 🌸 Fleur · 2026-12-03 11:00 fin. 🌸').fleurs.map(f => f.t), [t(3, 11)]);
// rien, une fleur vide, une date impossible
assert.deepEqual(fleursDans('Un écran sans fleur 🌸 juste un emoji'), { fleurs: [], coupees: 0 });
assert.deepEqual(fleursDans('🌸 Fleur · 2026-12-03 10:00 🌸').fleurs, []);
assert.deepEqual(fleursDans('🌸 Fleur · 2026-02-31 10:00 Trop tard. 🌸').fleurs, []);
assert.deepEqual(fleursDans('🌸 Fleur · 2026-12-03 25:00 Trop tard. 🌸').fleurs, []);
assert.deepEqual(fleursDans(''), { fleurs: [], coupees: 0 });

// ─── déjà plantées ───────────────────────────────────────────────────────
// la même fleur, lue avec d'autres blancs, ne revient pas ; ni deux fois dans le même regard
const ecrits = [{ t: t(3, 16, 4), recu: 1, texte: '🌸 Fleur · 2026-12-03 16:04\nRecadrage : le jardin se lit  dans le carnet.\nBourgeon : décider ce qu\'on lit.' }];
assert.deepEqual(nouvelles(fleurs, ecrits).map(f => f.t), [t(3, 16, 8), t(3, 9, 30)]);
assert.deepEqual(nouvelles([...fleurs, fleurs[1]], []).length, 3);
assert.deepEqual(nouvelles(fleurs, null).length, 3);

// ─── les nommer ──────────────────────────────────────────────────────────
assert.equal(heure(t(3, 16, 4), t(3, 20)), '16 h 04');
assert.equal(heure(t(3, 9, 30), t(4, 8)), '3 déc., 9 h 30');
assert.equal(debut(fleurs[1]), 'Décision : seulement le titre.');
assert.equal(debut({ texte: 'tête\n' + 'mot '.repeat(40) }, 20).endsWith('…'), true);

console.log('test_fleurs : ok');
