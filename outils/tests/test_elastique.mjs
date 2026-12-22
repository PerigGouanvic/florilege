// node outils/tests/test_elastique.mjs
// Les liens élastiques : ce que suit chaque carte du maillage, et le ressort qui la pose.
import assert from 'node:assert/strict';
import { poids, pas, repos, raideurDe, RAIDEUR, SEUIL, liensDuGroupe } from '../../docs/app/elastique.js';

// une chaîne A–B–C–D : chaque cran un peu moins
const chaine = [{ a: 'A', b: 'B' }, { a: 'C', b: 'B' }, { a: 'C', b: 'D' }];
const w = poids('A', chaine);
assert.ok(!w.has('A'), 'pas elle-même');
assert.ok(Math.abs(w.get('B') - RAIDEUR) < 1e-9);
assert.ok(Math.abs(w.get('C') - RAIDEUR ** 2) < 1e-9);
assert.ok(Math.abs(w.get('D') - RAIDEUR ** 3) < 1e-9, 'tout le maillage, de moins en moins');

// plusieurs chemins : le plus fort l'emporte
const carre = [{ a: 'A', b: 'B' }, { a: 'B', b: 'D' }, { a: 'A', b: 'C', raideur: 1 }, { a: 'C', b: 'D', raideur: 1 }];
assert.equal(poids('A', carre).get('D'), 1);

// la raideur est sur le lien : 0 ne tire rien
assert.equal(raideurDe({}), RAIDEUR);
assert.equal(raideurDe({ raideur: 3 }), 1);
assert.ok(!poids('A', [{ a: 'A', b: 'B', raideur: 0 }]).has('B'));

// très loin : en dessous du seuil, plus rien ne bouge
const longue = Array.from({ length: 30 }, (_, k) => ({ a: 'n' + k, b: 'n' + (k + 1) }));
const wl = poids('n0', longue);
assert.ok([...wl.values()].every(p => p >= SEUIL));
assert.ok(!wl.has('n29'));

// une carte sans lien : rien
assert.equal(poids('seule', chaine).size, 0);

// le ressort : dépasse un peu sa place (le petit rebond), puis s'y pose en une seconde et demie au plus
const e = { x: 0, v: 0 };
let max = 0, t = 0;
while (t < 1.5 && !(t > 0.2 && repos(e, 1, 1))) { pas(e, 1, 1 / 60); max = Math.max(max, e.x); t += 1 / 60; }
assert.ok(max > 1.03 && max < 1.4, 'un petit rebond : ' + max);
assert.ok(repos(e, 1, 1), 'posée après ' + t.toFixed(2) + ' s');
// les lignes d'un groupe : tout son maillage (une boucle, un lien écrit dans les deux sens), une fois
// chaque paire, et rien de l'autre groupe
const deux = [{ a: 'a', b: 'b' }, { a: 'b', b: 'c' }, { a: 'c', b: 'a' }, { a: 'b', b: 'a' }, { a: 'c', b: 'd' }, { a: 'x', b: 'y' }];
const noms = l => l.map(p => [p.a, p.b].sort().join('')).sort();
assert.deepEqual(noms(liensDuGroupe(['d'], deux)), ['ab', 'ac', 'bc', 'cd']);
assert.deepEqual(noms(liensDuGroupe(['a', 'b'], deux)), ['ab', 'ac', 'bc', 'cd']);
assert.deepEqual(noms(liensDuGroupe(['y', 'd'], deux)), ['ab', 'ac', 'bc', 'cd', 'xy']);
assert.deepEqual(liensDuGroupe(['seule'], deux), []);
console.log('liens élastiques : ok');
