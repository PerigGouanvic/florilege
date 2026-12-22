// node outils/tests/test_apprendre_liens.mjs
// Flora apprend des liens : le rang de l'autre bout, le journal, l'ancre du florilien.
import assert from 'node:assert/strict';
import * as a from '../../docs/app/apprendre-liens.js';
import { relier, ancrer, lire } from '../../docs/app/liens.js';

const stock = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const tous = new Map();
for (let i = 0; i < 100; i++) tous.set('x' + i, [Math.cos(i), Math.sin(i), 0.1 * (i % 7)]);
tous.set('A', [1, 0, 0]); tous.set('B', [0.99, 0.05, 0]); tous.set('C', [-1, 0.2, 0.3]);
const proche = a.mesurer('A', tous.get('A'), 'B', tous.get('B'), tous);
assert.ok(proche.rang <= 5 && !proche.faible, proche);
const loin = a.mesurer('A', tous.get('A'), 'C', tous.get('C'), tous);
assert.ok(loin.faible && loin.rang > 50, loin);
assert.match(a.direMesure(loin), /plus proche sur 10\d/);
assert.equal(a.mesurer('A', [1, 0], 'C', tous.get('C'), tous), null, 'dimensions différentes : pas de mesure');

const s = stock();
a.noter({ quand: 1, a: 'A', b: 'B', mesure: proche, texteA: 'un', texteB: 'deux' }, s);
a.noter({ quand: 2, a: 'A', b: 'C', mesure: loin, texteA: 'un', texteB: 'trois' }, s);
a.changer(2, { mot: 'la même lumière' }, s);
const t = a.enTexte(a.lireJournal(s));
assert.ok(t.indexOf('« la même lumière »') < t.indexOf('deux'), 'les liens faibles d\'abord');
assert.match(t, /: 2, dont 1 que le sens ne voit pas/);

// un lien défait sort du journal
const sortis = a.oublier('C', 'A', s);
assert.equal(sortis.length, 1); assert.equal(sortis[0].mot, 'la même lumière');
assert.deepEqual(a.lireJournal(s).map(e => e.quand), [1]);
assert.deepEqual(a.oublier('C', 'A', s), []);

// le florilien reste un lien pur : une ancre sur le verso d'un bout, jamais du texte
const sl = stock();
relier('A', 'C', 5, sl);
const l = ancrer('A', 'C', 'C', { face: 'verso', debut: 4, fin: 19 }, sl);
assert.deepEqual(l.vers, { face: 'verso', debut: 4, fin: 19 });
assert.equal(lire(sl)[0].de, '');
assert.equal(ancrer('A', 'C', 'Z', {}, sl), null, 'pas un bout du lien');
console.log('apprendre des liens : ok');
