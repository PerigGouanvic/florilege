// node outils/tests/test_jardins.mjs
// Les jardins (jardins.js) : la vie en X, de « je » à « quelque chose ». Des noms inventés.
import assert from 'node:assert/strict';
import * as J from '../../docs/app/jardins.js';

const noms = (js) => js.map((j) => j.nom), tailles = (js) => js.map((j) => Math.round(j.l * 100) / 100);
const presque = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-9, `${m || ''} ${a} ≠ ${b}`);

// ── ce qu'on lui dit ──
for (const [t, n] of [
  ['mon travail, les enfants et le jardin', ['Mon travail', 'Les enfants', 'Le jardin']],
  ['mon travail les enfants le jardin', ['Mon travail', 'Les enfants', 'Le jardin']],   // dicté : aucune virgule
  ['la garde de la maison', ['La garde de la maison']],
  ['prendre soin de ma mère', ['Prendre soin de ma mère']],
  ['apprendre le violon', ['Apprendre le violon']],
  ['Violon et course à pied', ['Violon', 'Course à pied']],
  ['marcher, boire et manger, dormir', ['Marcher', 'Boire et manger', 'Dormir']],
  ['- violon\n- pain et levain\n\n- violon', ['Violon', 'Pain et levain']],
  ['Alors, euh, il y a mon potager.', ['Mon potager']],
  ['  ', []], ['...', []],
]) assert.deepEqual(J.lireNoms(t), n, t);

for (const t of ['mes jardins', 'Montre-moi mes jardins', 'ouvre les jardins stp', 'Flora, dessine mes jardins', 'mon horizon', 'les jardins de ma vie']) assert.ok(J.demande(t), t);
for (const t of ['mes jardins sont en fleurs', 'montre-moi le jardin', 'range mes jardins du mois', 'les jardins de Versailles', 'jardins', '']) assert.ok(!J.demande(t), t);

// ── naître ──
let js = J.naitre([], ['Sommeil', 'Violon', 'Potager', 'Chorale']);
assert.deepEqual(noms(js), ['Sommeil', 'Violon', 'Potager', 'Chorale']);
assert.equal(new Set(js.map((j) => j.id)).size, 4);
assert.deepEqual(noms(J.naitre(js, ['Pain'])), ['Sommeil', 'Violon', 'Pain', 'Potager', 'Chorale'], 'au milieu, si on ne dit pas où');
assert.deepEqual(noms(J.naitre(js, [''], 0)), ['', 'Sommeil', 'Violon', 'Potager', 'Chorale'], 'une place vide, au début');
for (let k = 1; k < 4; k++) assert.ok(Math.abs(js[k].y - js[k - 1].y) > 0.1, 'deux voisins ne sont pas à la même hauteur');
const [S, V, P, C] = js.map((j) => j.id);

// le milieu de la vie est à 0, les jardins se touchent
const pl = J.places(js);
presque(pl[0].g, -2); presque(pl[3].d, 2); for (let k = 1; k < 4; k++) presque(pl[k].g, pl[k - 1].d);
assert.deepEqual([J.rangA(js, -9), J.rangA(js, 0), J.rangA(js, 9)], [0, 2, 4]);
const six = J.naitre([], ['a', 'b', 'c', 'd', 'e', 'f']);
assert.deepEqual(six.map((j) => J.mot(six, j.id)), [0, 0, 1, 1, 2, 2]);

// ── donner de l'ampleur : la vie s'élargit, les autres gardent leur taille ──
const ample = J.agrandir(js, V, 3);
assert.deepEqual(tailles(ample), [1, 3, 1, 1]); assert.equal(J.largeur(ample), 6);
assert.deepEqual(tailles(J.agrandir(js, V, 0)), [1, J.MINI, 1, 1]);
assert.equal(J.agrandir(js, V, 99)[1].l, J.MAXI);
assert.deepEqual(tailles(js), [1, 1, 1, 1], 'la liste de départ n\'a pas changé');

// ── écraser : la vie garde sa largeur ──
assert.deepEqual(tailles(J.tirerBord(js, V, 'droite', 0.5)), [1, 1.5, 0.5, 1]);
assert.deepEqual(tailles(J.tirerBord(js, V, 'gauche', 0.5)), [0.5, 1.5, 1, 1]);
assert.deepEqual(tailles(J.tirerBord(js, V, 'droite', 1)), [1, 2, 0.25, 0.75], 'le voisin au plus petit, le suivant cède');
const tout = J.tirerBord(js, V, 'droite', 9);
assert.deepEqual(tailles(tout), [1, 2.5, 0.25, 0.25], 'jamais effacé'); presque(J.largeur(tout), 4);
assert.deepEqual(tailles(J.tirerBord(js, V, 'droite', -0.5)), [1, 0.5, 1.5, 1], 'vers dedans, il rend la place');
assert.deepEqual(tailles(J.tirerBord(js, V, 'droite', -9)), [1, 0.25, 1.75, 1]);
assert.deepEqual(tailles(J.tirerBord(js, S, 'gauche', 1)), [2, 1, 1, 1], 'au bout, personne à écraser : la vie s\'élargit');
assert.deepEqual(tailles(J.tirerBord(js, C, 'droite', -0.5)), [1, 1, 1, 0.5]);
// au hasard : seule l'extrémité change la largeur, et tout reste dans ses bornes
let g = 7; const r = () => (g = g * 16807 % 2147483647) / 2147483647;
for (let k = 0, l = js; k < 3000; k++) {
  const i = Math.floor(r() * 4), cote = r() < 0.5 ? 'gauche' : 'droite', n = J.tirerBord(l, l[i].id, cote, (r() - 0.5) * 6);
  if (!(i === 0 && cote === 'gauche') && !(i === 3 && cote === 'droite')) assert.ok(Math.abs(J.largeur(n) - J.largeur(l)) < 1e-6);
  assert.ok(n.every((j) => j.l > J.MINI - 1e-6 && j.l < J.MAXI + 1e-6), JSON.stringify(tailles(n)));
  l = n;
}

// ── migrer, renommer, retirer ──
assert.deepEqual(noms(J.deplacer(js, S, 3)), ['Violon', 'Potager', 'Chorale', 'Sommeil']);
assert.deepEqual(noms(J.deplacer(js, C, 0)), ['Chorale', 'Sommeil', 'Violon', 'Potager']);
assert.equal(J.largeur(J.deplacer(ample, V, 0)), 6);
assert.deepEqual(noms(J.changer(js, P, { nom: 'Verger' })), ['Sommeil', 'Violon', 'Verger', 'Chorale']);
assert.deepEqual(noms(J.retirer(js, P)), ['Sommeil', 'Violon', 'Chorale']);

// ── la phrase déjà donnée à Flora ──
assert.deepEqual(noms(J.depuisPhrase([{ theme: 'Marées', place: 90 }, { theme: 'Violon', place: 40 }])), ['Violon', 'Marées']);

// ── la mémoire : des versions datées ──
const MIN = 60000;
let e = J.garder(J.etatVide(), js, 0);
e = J.garder(e, ample, 10 * MIN);
assert.deepEqual([e.versions.length, e.versions[0].t, J.largeur(J.courants(e))], [1, 0, 6], 'un même moment, une seule version');
e = J.garder(e, tout, 50 * MIN);
assert.deepEqual(e.versions.map((v) => v.t), [0, 50 * MIN]); assert.equal(J.largeur(e.versions[0].jardins), 6, 'l\'ancienne reste');
assert.deepEqual(J.lire(JSON.stringify(e)), e);
for (const t of [null, '', '{', '{"format":2}']) assert.deepEqual(J.lire(t), J.etatVide());
console.log('jardins : ok');
