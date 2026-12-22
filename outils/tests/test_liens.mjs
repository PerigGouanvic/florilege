// node outils/tests/test_liens.mjs
// Les liens bruts : deux cartes, leur moment, des fragments vides ; délier et remettre.
import assert from 'node:assert/strict';
import { lire, relier, de, delier, remettre, ancrer, CLE } from '../../docs/app/liens.js';

const stock = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };

const s = stock();
assert.ok(CLE.startsWith('florilege'), 'dans la sauvegarde');
const l = relier('carte-a', 'carte-z', 1000, s);
assert.deepEqual(l, { a: 'carte-a', b: 'carte-z', quand: 1000, de: '', vers: '' });
assert.equal(relier('carte-z', 'carte-a', 2000, s), null, 'déjà reliées, dans un sens ou l\'autre');
assert.equal(relier('carte-a', 'carte-a', 2000, s), null, 'pas à elle-même');
assert.equal(lire(s).length, 1);
assert.deepEqual(de('carte-z', s).map(x => x.autre), ['carte-a']);

// délier : dans un sens ou l'autre, les autres restent ; remettre rend le lien tel qu'il était
const s2 = stock();
relier('A', 'B', 1, s2); relier('B', 'C', 2, s2);
ancrer('A', 'B', 'A', { face: 'verso', debut: 0, fin: 3 }, s2);
const parti = delier('B', 'A', s2);
assert.equal(parti.quand, 1);
assert.deepEqual(lire(s2).map(x => x.a + x.b), ['BC']);
assert.equal(delier('A', 'B', s2), null, 'plus rien à délier');
assert.ok(remettre(parti, s2));
assert.equal(remettre(parti, s2), null, 'pas deux fois');
assert.deepEqual(lire(s2).find(x => x.a === 'A').de, { face: 'verso', debut: 0, fin: 3 }, 'avec son ancre');
assert.deepEqual(lire({ getItem: () => 'pas du json' }), []);
console.log('liens : ok');

// les floriliens de contiguïté (Ranger avec Flora, 17 déc.) : marqués, écrits d'un coup
import { relierTous } from '../../docs/app/liens.js';
const s3 = stock();
const neufs = relierTous([['A', 'B'], ['B', 'A'], ['B', 'C'], ['C', 'C']], 5, s3, 'contiguite');
assert.deepEqual(neufs.map(x => x.a + x.b), ['AB', 'BC'], 'ni doublon ni boucle');
assert.ok(lire(s3).every(x => x.sorte === 'contiguite'));
assert.deepEqual(relierTous([['A', 'B']], 6, s3), [], 'rien de neuf');
console.log('liens de contiguïté : ok');
