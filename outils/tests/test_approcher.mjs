// node outils/tests/test_approcher.mjs
// « Approche-moi toutes les cartes qui parlent de X » : la phrase, son sujet, les pages.
import assert from 'node:assert/strict';
import { demande, page, placer, sujets, reunir } from '../../docs/app/approcher.js';

for (const [t, sujet, sorte = null] of [
  ['Approche-moi toutes les cartes qui parlent de jardin', 'jardin'],
  ['approche moi à toutes les cartes qui parlent de vélo', 'vélo'],
  ['Approche moi toutes les cartes qui parlent de tomates, de semis et de compost', 'tomates, de semis et de compost'],
  ['Flora, rapproche les cartes qui parlent de la mémoire !', 'mémoire'],
  ['Peux-tu m\'amener mes notes sur l\'été dernier ?', 'été dernier', 'note'],
  ['Fais venir mes conversations à propos du sommeil', 'sommeil', 'conv'],
  ['Rassemble tout ce qui parle d\'échecs s\'il te plaît', 'échecs'],
  ['Rassemble ce qui parle du jardin', 'jardin'],
  ['approche-moi ce qui parle de la mémoire', 'mémoire'],
  ['Fais venir près de moi tout ce que j\'ai sur le violoncelle', 'violoncelle'],
  ['Amène-moi les vidéos qui concernent la guitare', 'guitare', 'video'],
  ['Je voudrais que tu me rapproches toutes les cartes où il est question de Félix', 'Félix'],
]) {
  assert.deepEqual(demande(t), { sujet, sorte }, t);
}
for (const t of ['Fais venir mes conversations de jardin', 'Rassemble-les', 'Approche-toi', 'Cherche les cartes qui parlent de jardin', 'Comment rapprocher les cartes ?',
  'Je ne veux pas que tu rapproches les cartes', 'Hier tu as rapproché les cartes qui parlent de jardin', 'Rapproche la première et la dernière', ''])
  assert.equal(demande(t), null, t);

assert.deepEqual(sujets('tomates, de semis et de compost'), ['tomates', 'semis', 'compost']);
assert.deepEqual(sujets('guerre et paix'), ['guerre et paix']);
assert.deepEqual(sujets('l\'amour, la mort'), ['amour', 'mort']);
assert.deepEqual(reunir([[{ i: 1, score: 0.5 }, { i: 2, score: 0.45 }], [{ i: 2, score: 0.42 }, { i: 3, score: 0.3 }]]).map(x => x.i), [2, 1, 3], 'celle qui parle des deux d\'abord');

const l = Array.from({ length: 14 }, (_, i) => i);
assert.deepEqual(page(l, 0, 6), { ici: [0, 1, 2, 3, 4, 5], k: 0, de: 1, a: 6, total: 14, suite: true });
assert.deepEqual(page(l, 2, 6).ici, [12, 13]);
assert.equal(page(l, 3, 6).k, 0, 'après la dernière, la première');
assert.equal(page([1, 2], 0, 6).suite, false);
// les places : toutes à l'écran, aucune ne recouvre une autre, assez grandes pour un doigt
for (const [w, h] of [[412, 860], [360, 640], [860, 412], [1280, 800]]) for (let n = 1; n <= 6; n++) {
  { // une visite : deux cartes de même taille, entières, l'une au-dessus de l'autre (ou à côté)
    const { milieu: m, places: [p] } = placer(1, { w, h, bas: 120, rapport: 0.57, egales: true });
    assert.equal(p.h, m.h); assert.ok(p.y < m.y || p.x < m.x); assert.ok(p.y - p.h / 2 >= 0 && m.y + m.h / 2 <= h - 120 && p.x - p.h * 0.57 / 2 >= 0 && m.x + m.h * 0.57 / 2 <= w); assert.ok(m.y - p.y >= m.h || m.x - p.x >= m.h * 0.57);
  }
  const o = { w, h, bas: 120, rapport: 0.57 }, { milieu, places } = placer(n, o), tout = [milieu, ...places];
  assert.equal(places.length, n);
  const r = tout.map(q => ({ g: q.x - q.h * 0.57 / 2, d: q.x + q.h * 0.57 / 2, a: q.y - q.h / 2, b: q.y + q.h / 2 }));
  r.forEach((a, i) => {
    assert.ok(a.g >= 0 && a.d <= w && a.a >= 0 && a.b <= h - 120, `${w}×${h}, ${n} : à l'écran ${JSON.stringify(a)}`);
    assert.ok(a.d - a.g >= 44, `${w}×${h}, ${n} : assez large (${a.d - a.g})`);
    for (const b of r.slice(i + 1)) assert.ok(a.d <= b.g + 1e-6 || b.d <= a.g + 1e-6 || a.b <= b.a + 1e-6 || b.b <= a.a + 1e-6, `${w}×${h}, ${n} : pas de recouvrement`);
  });
}
console.log('approcher : ok');
