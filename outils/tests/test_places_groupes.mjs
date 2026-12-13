// La place des groupes en X (places-groupes.js) : node outils/tests/test_places_groupes.mjs
import assert from 'node:assert/strict';
import { placerGroupes, couloirsReserves, deplacer, demandeDePlace, ECART_GROUPES } from '../../docs/app/places-groupes.js';

// trois groupes inventés : le jardin (cartes vers 100), la cuisine (vers 104, tout près), les vélos (vers 300)
const cartes = [];
let i = 0;
for (const [g, x, n] of [['j', 100, 5], ['c', 104, 4], ['v', 300, 3], ['libre', 200, 6]])
  for (let k = 0; k < n; k++) cartes.push({ i: i++, cle: `${g}${k}`, lien: `l-${g}${k}`, couloir: x + (k % 3) - 1 });
const groupes = [
  { id: 1, nom: 'le jardin', cles: ['j0', 'j1', 'j2', 'j3', 'j4', 'c0'], liens: [] },   // c0 est aussi de la cuisine
  { id: 2, nom: 'la cuisine', cles: ['c1', 'c2', 'c3'], liens: ['l-c0'] },
  { id: 3, nom: 'vélos', cles: [], liens: ['l-v0', 'l-v1', 'l-v2'] },
  { id: 4, nom: 'vide', cles: ['personne'], liens: [] },
];

// 1. la proposition : l'ordre des médianes, un vide d'au moins ECART_GROUPES, les libres sans groupe
{
  const r = placerGroupes(cartes, groupes);
  assert.deepEqual(r.ordre, [1, 2, 3], 'ordre des médianes ; un groupe sans carte n\'a pas de place');
  const [a, b, c] = r.ordre.map(id => r.couloirs.get(id));
  assert.ok(b - a >= ECART_GROUPES, `vide entre jardin et cuisine (${a}, ${b})`);
  assert.ok(Math.abs(c - 300) <= ECART_GROUPES, `les vélos restent près de leurs cartes (${c})`);
  assert.ok(Math.abs((a + b) / 2 - 102) <= 2, 'deux groupes trop proches s\'écartent des deux côtés');
  for (const x of cartes.filter(x => x.cle.startsWith('libre'))) assert.ok(!r.de.has(x.i), 'les libres ne sont d\'aucun groupe');
  assert.equal(r.de.get(cartes.find(x => x.cle === 'j0').i), 1);
  assert.equal(r.de.get(cartes.find(x => x.cle === 'v1').i), 3, 'reconnue par son lien');
  // 5a : c0 est des deux ; elle va au plus proche de sa place par le sens (104 - 1 = 103)
  const c0 = cartes.find(x => x.cle === 'c0');
  const attendu = Math.abs(r.couloirs.get(1) - c0.couloir) < Math.abs(r.couloirs.get(2) - c0.couloir) ? 1 : 2;
  assert.equal(r.de.get(c0.i), attendu, 'une carte de deux groupes va au plus proche');
}
// 2. l'ordre gardé est suivi ; un nouveau s'y insère à sa médiane
{
  const r = placerGroupes(cartes, groupes, [3, 1]);
  assert.deepEqual(r.ordre, [3, 1, 2], 'les vélos à gauche, comme gardé ; la cuisine à côté du jardin, à sa droite');
  const p = r.ordre.map(id => r.couloirs.get(id));
  for (let k = 1; k < p.length; k++) assert.ok(p[k] - p[k - 1] >= ECART_GROUPES, 'dans l\'ordre, avec le vide');
}
// 3. les couloirs réservés, les bornes
{
  const r = couloirsReserves(new Map([[1, 10]]), 20, 3);
  assert.deepEqual([...r].map((x, k) => x ? k : -1).filter(k => k >= 0), [7, 8, 9, 10, 11, 12, 13]);
  const b = placerGroupes([{ i: 0, cle: 'a', couloir: 0 }], [{ id: 1, nom: 'a', cles: ['a'], liens: [] }], [], { min: 2, max: 50 });
  assert.equal(b.couloirs.get(1), 2, 'tenu dans les couloirs');
}
// 3b. un groupe posé à la main reste où on l'a mis ; ses voisins s'écartent des deux côtés
{
  const gs = groupes.map(g => g.id === 3 ? { ...g, placeX: 110 } : g);
  const r = placerGroupes(cartes, gs, [1, 3, 2]);
  assert.deepEqual(r.ordre, [1, 3, 2]);
  assert.equal(r.couloirs.get(3), 110, 'les vélos où on les a lâchés');
  assert.ok(110 - r.couloirs.get(1) >= ECART_GROUPES && r.couloirs.get(2) - 110 >= ECART_GROUPES, [...r.couloirs]);
}
// 4. déplacer dans l'ordre
assert.deepEqual(deplacer([1, 2, 3], 3, 0), [3, 1, 2]);
assert.deepEqual(deplacer([1, 2, 3], 1, 3), [2, 3, 1]);
assert.deepEqual(deplacer([1, 2, 3], 1, 2), [2, 1, 3]);
// 5. en mots
{
  const g = [{ id: 1, nom: 'le jardin' }, { id: 2, nom: 'Cuisine' }, { id: 3, nom: "l'astrologie" }];
  assert.deepEqual(demandeDePlace('mets le jardin à droite de la cuisine', g), { id: 1, cote: 'droite', de: 2 });
  assert.deepEqual(demandeDePlace('Place cuisine tout à gauche du jardin.', g), { id: 2, cote: 'gauche', de: 1 });
  assert.deepEqual(demandeDePlace("l'astrologie à droite de cuisine", g), { id: 3, cote: 'droite', de: 2 });
  assert.equal(demandeDePlace('mets la musique à droite du jardin', g), null, 'un nom qui n\'est pas un groupe');
  assert.equal(demandeDePlace('le jardin', g), null);
}
console.log('places des groupes : ok');
