// node outils/tests/test_liens.mjs
// Les liens bruts : deux cartes, leur moment, des fragments vides ; en chaîne.
import assert from 'node:assert/strict';
import { lire, relier, de, chaine, CLE } from '../../docs/app/liens.js';

const stock = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };

const s = stock();
assert.ok(CLE.startsWith('florilege'), 'dans la sauvegarde');
const l = relier('carte-a', 'carte-z', 1000, s);
assert.deepEqual(l, { a: 'carte-a', b: 'carte-z', quand: 1000, de: '', vers: '' });
assert.equal(relier('carte-z', 'carte-a', 2000, s), null, 'déjà reliées, dans un sens ou l\'autre');
assert.equal(relier('carte-a', 'carte-a', 2000, s), null, 'pas à elle-même');
assert.equal(lire(s).length, 1);
assert.deepEqual(de('carte-z', s).map(x => x.autre), ['carte-a']);

const c = chaine('A');
const s2 = stock();
c.toucher('B', 1, s2); c.toucher('B', 2, s2); c.toucher('C', 3, s2); c.toucher('D', 4, s2);
assert.deepEqual(lire(s2).map(x => x.a + x.b), ['AB', 'BC', 'CD'], 'chaque carte à la précédente');
assert.equal(c.dernier, 'D');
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
