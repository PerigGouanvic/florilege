// node outils/tests/test_resonance.mjs
// La résonance : l'index des passages mis bout à bout, la recherche (meilleure
// conversation par son meilleur passage), le vecteur d'un tour (pour la parenté
// par le sens), et la vitesse à l'échelle d'une vraie vie (199 000 passages).
import assert from 'node:assert/strict';
import { serrer, DIM } from '../../docs/app/vecteurs.js';
import { indexer, chercher, vecteurDe, meilleursPassages } from '../../docs/app/resonance-calcul.js';

const axe = (k, l = 1) => { const v = new Float32Array(DIM); v[k] = l; return v; };
const unitaire = v => { let s = 0; for (const x of v) s += x * x; s = Math.sqrt(s); return v.map(x => x / s); };
const melange = (a, b, p) => unitaire(a.map((x, j) => x * (1 - p) + b[j] * p));

// trois conversations inventées ; B parle de l'axe 3 à son tour 5
const passages = new Map([
  ['A', serrer([axe(0), axe(1)], [{ tour: 1, part: 0 }, { tour: 3, part: 0 }])],
  ['B', serrer([axe(7), melange(axe(3), axe(7), 0.1), axe(3)], [{ tour: 1, part: 0 }, { tour: 5, part: 0 }, { tour: 5, part: 1 }])],
  ['C', serrer([melange(axe(3), axe(0), 0.6)], [{ tour: 2, part: 0 }])],
  ['vide', { n: 0 }],
]);
const ix = indexer(passages);
assert.equal(ix.total, 6);
assert.deepEqual(ix.uuids, ['A', 'B', 'C']);

// la meilleure conversation, et le tour où elle répond
let r = chercher(ix, axe(3), { max: 2 });
assert.equal(r[0].uuid, 'B'); assert.equal(r[0].tour, 5);
assert.equal(r[1].uuid, 'C');
assert.ok(r[0].score > 0.95 && r[0].score <= 1.01, 'score ~ 1 : ' + r[0].score);
// exclure
r = chercher(ix, axe(3), { max: 3, exclure: 'B' });
assert.equal(r[0].uuid, 'C'); assert.equal(r.length, 2);
r = chercher(ix, axe(3), { max: 3, exclure: new Set(['B', 'C']) });
assert.deepEqual(r.map(x => x.uuid), ['A']);
// dans : seulement ces conversations (la revue des amas y cherche le passage qui les fait venir)
r = chercher(ix, axe(3), { max: 5, dans: ['A', 'C', 'Z'] });
assert.deepEqual(r.map(x => x.uuid).sort(), ['A', 'C']);
r = chercher(ix, axe(3), { max: 5, dans: new Set(['B']) });
assert.equal(r[0].uuid, 'B'); assert.equal(r[0].tour, 5); assert.equal(r.length, 1);

// le meilleur passage de chaque conversation, et son vecteur (ce qui la représente pour un groupe)
const mp = meilleursPassages(ix, axe(3));
assert.deepEqual(mp.uuids, ['A', 'B', 'C']);
assert.equal(mp.tours[1], 5); assert.equal(mp.parts[1], 1);
assert.ok(mp.v[1 * DIM + 3] > 0.97 && mp.v.length === 3 * DIM, 'le vecteur du passage de B, sur l\'axe 3');
assert.ok(mp.scores[1] > mp.scores[2] && mp.scores[2] > mp.scores[0]);
assert.deepEqual(meilleursPassages(ix, axe(3), { dans: ['C', 'vide', 'Z'] }).uuids, ['C']);

// le vecteur d'un tour : moyenne de ses passages ; une question (tour 4, non rangée) prend le tour suivant
let v = vecteurDe(ix, 'B', 5);
assert.ok(v[3] > 0.9, 'tour 5 de B ≈ axe 3');
v = vecteurDe(ix, 'B', 4);
assert.ok(v[3] > 0.9, 'la question 4 prend la réponse 5');
v = vecteurDe(ix, 'B', 9);
assert.ok(v[3] > 0.9, 'au-delà du dernier : le plus proche avant');
assert.equal(vecteurDe(ix, 'inconnue', 1), null);
// la parenté par le sens : ce qui répond au tour 5 de B, sans B
r = chercher(ix, vecteurDe(ix, 'B', 5), { max: 2, exclure: 'B' });
assert.equal(r[0].uuid, 'C');

// vitesse : 199 000 passages en 8 484 conversations
const grand = new Map();
let graine = 7;
const hasard = () => ((graine = (graine * 1103515245 + 12345) % 2147483648) / 2147483648) * 2 - 1;
const N = 8484, PAR = Math.round(199000 / N);
for (let c = 0; c < N; c++) {
  const n = PAR, q = new Int8Array(n * DIM), e = new Float32Array(n).fill(1 / 127 / 8), tours = new Int32Array(n);
  for (let i = 0; i < q.length; i++) q[i] = Math.round(hasard() * 127);
  for (let i = 0; i < n; i++) tours[i] = i * 2 + 1;
  grand.set('c' + c, { n, q, e, tours });
}
let t0 = performance.now();
const gix = indexer(grand);
const tIndex = performance.now() - t0;
t0 = performance.now();
const q = unitaire(Float32Array.from({ length: DIM }, hasard));
const res = chercher(gix, q, { max: 10 });
const tCherche = performance.now() - t0;
assert.equal(res.length, 10);
assert.ok(res.every((x, k) => k === 0 || res[k - 1].score >= x.score), 'triés');
console.log(`ok : ${gix.total} passages ; index ${tIndex.toFixed(0)} ms, recherche ${tCherche.toFixed(0)} ms`);
assert.ok(tCherche < 1500, 'la recherche reste sous la seconde et demie');
