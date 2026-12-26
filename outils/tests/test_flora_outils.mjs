// node outils/tests/test_flora_outils.mjs
// Calculer, chercher mieux, deviner les mots à chercher ; et les pièces du harnais.
process.env.TZ = 'America/Toronto';
import assert from 'node:assert/strict';
const O = await import('../../docs/app/flora-outils.js');
const P = await import('../../docs/app/flora-pieces.js');
const ICI = new Date(2026, 11, 10, 14, 20).getTime();

for (const [s, v] of [['15 * 38', 570], ['15 x 38', 570], ['(2+3)^2', 25], ['1 250,50 / 2', 625.25], ['100 * 15%', 15], ['-4 + 10', 6], ['7 % 4', 3]]) assert.equal(O.operation(s), v, s);
for (const s of ['alert(1)', '2 +', '1/0', '', 'a+b', '(1']) assert.equal(O.operation(s), null, `« ${s} »`);
assert.match(O.calculer({ de: '3 mai', a: '12 juin' }, ICI), /40 jours/);
assert.match(O.calculer({ jour: '2026-12-25' }, ICI), /vendredi 25 décembre 2026, dans 15 jours/);
assert.match(O.calculer({ de: '2024-12-10' }, ICI), /730 jours.*2 ans/);
assert.match(O.calculer({ de: 'la semaine des quatre jeudis' }, ICI), /ne se lit pas/);

{ // un cran à la fois : les mots, leur racine, les mots appris, puis séparés
  const CARTES = [['a', 'Mes tomates du balcon'], ['b', 'Vendre la voiture'], ['c', 'Peindre le balcon']].map(([id, titre], k) => ({ id, titre, t: k }));
  const scene = { chercher: m => CARTES.filter(c => m.toLowerCase().split(' ').every(w => c.titre.toLowerCase().includes(w))) };
  const q = (m, autres) => { const r = O.chercherMieux(scene, m, { autres }); return [r.comment, r.cartes.map(c => c.id).join('')]; };
  assert.deepEqual(q('tomates'), ['exact', 'a']); assert.deepEqual(q('tomate balconnet')[0], 'separes');
  assert.deepEqual(q('char', ['voiture']), ['appris', 'b']); assert.deepEqual(q('zeppelin'), ['rien', '']);
}
assert.deepEqual(O.motsDAvance('Où est ma conversation sur les semis de tomates ?'), ['semis', 'tomates']);
assert.deepEqual(O.motsDAvance('Montre-moi ma dernière note'), []);

{ // les pièces : selon le modèle, et selon elle ; on revient à l'origine
  const m = new Map(), stock = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  for (const p of P.PIECES) { assert.ok(p.titre && p.quoi, p.nom); assert.equal(typeof P.allumee(p.nom, { local: true, stock }), 'boolean'); }
  assert.equal(new Set(P.PIECES.map(p => p.nom)).size, P.PIECES.length);
  assert.equal(P.allumee('elan', { stock }), true, 'la visite du jour est éveillée (Perig, 26 déc. 2026)');
  P.regler('elan', false, stock); assert.equal(P.allumee('elan', { stock }), false); P.regler('elan', null, stock); assert.equal(P.allumee('elan', { stock }), true);
  assert.equal(P.trouverPiece('réflexes').nom, 'reflexes'); assert.equal(P.trouverPiece('zeppelin'), null);
}
{ // un nom propre l'emporte sur les mots communs
  const { nomsPropres, chercherMieux } = await import('../../docs/app/flora-outils.js');
  assert.deepEqual(nomsPropres("C'était quand, l'arrivée d'Hubert à la maison ? Retrouve ça sur TikTok"), ['Hubert']);
  const l = { hubert: [{ id: 'a' }, { id: 'b' }], maison: [{ id: 'c' }], arrivee: [{ id: 'c' }, { id: 'b' }] }, scene = { chercher: q => l[q] || l[Object.keys(l).find(k => k.startsWith(q))] || [] };
  assert.deepEqual(chercherMieux(scene, 'arrivee hubert maison', { propres: ['Hubert'] }).cartes.map(c => c.id), ['b', 'a']);
  assert.equal(chercherMieux(scene, 'arrivee hubert maison').cartes[0].id, 'c');
}
console.log('flora-outils et flora-pieces : tout passe');
