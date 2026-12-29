// node outils/tests/test_etat_espace.mjs — l'état de l'espace, sur des cartes inventées
process.env.TZ = 'America/Toronto';
import assert from 'node:assert/strict';
const E = await import('../../docs/app/etat-espace.js');
const ICI = new Date(2026, 11, 10, 14, 20).getTime(), J = 86400000;
const c = (j, sorte, x = {}) => ({ t: ICI - j * J, sorte, ...x });
const cartes = [c(0, 'note', { reliee: true, vecteur: true }), c(1, 'note', { vecteur: true }), c(3, 'vidéo TikTok', { vecteur: true }), c(2, 'vidéo TikTok', { texte: true }),
  c(1, 'photo'), c(10, 'photo', { reliee: true }), c(100, 'conversation', { vecteur: true }), c(900, 'photo'), c(900, 'photo'), c(-5, 'agenda', { vecteur: true })];
const b = E.bilan(cartes, ICI);
assert.deepEqual(b.tout, { total: 9, reliee: 2, prete: 3, attente: 1, muette: 3 });
assert.equal(b.tout.reliee + b.tout.prete + b.tout.attente + b.tout.muette, b.tout.total, 'chaque carte une fois');
assert.deepEqual(b.temps.map(p => p.total), [5, 1, 1, 2]);
const t = E.dire(b, { avant: { quand: ICI - 2 * J, total: 8, reliee: 0 } });
assert.match(t, /^\*\*9 cartes dans ton espace\.\*\*/);
assert.match(t, /\*\*2 reliées\*\* à d'autres \(22 %\)/);
assert.match(t, /1 que je n'ai pas encore lue\*\* : 1 vidéo TikTok ;/);
assert.match(t, /3 sans rien à lire\*\* : 3 photos\./);
assert.match(t, /\*\*Depuis trois jours\*\* : 5, dont 1 reliée, 2 à ranger, 1 à lire, 1 sans rien à lire\./);
assert.match(t, /Depuis le 8 décembre : \+2 reliées, \+1 carte\.$/);
assert.deepEqual(E.suites(b).map(x => x[0]), ['ranger:0', 'lire']);
assert.equal(E.dire(E.bilan([], ICI)), 'Ton espace est vide.');
assert.equal(E.part(3, 9000), 'moins de 1 %'); assert.equal(E.part(8999, 9000), '99 %');
let g = E.garder(null, b, ICI - J); assert.equal(g.avant, null);
g = E.garder(g.liste, b, ICI); assert.equal(g.avant.quand, ICI - J); assert.equal(g.liste.length, 2);
assert.equal(E.garder(g.liste, b, ICI + 1000).avant.quand, ICI - J, 'le même jour ne se compare pas à lui-même');
for (const p of ['où en est mon espace ?', 'Flora, montre-moi l\'état de mon espace', 'mon espace est un vrai bordel', 'état des lieux', 'où j\'en suis dans mon espace']) assert.ok(E.demande(p), p);
for (const p of ['ma chambre est un bordel', 'où en est ma sauvegarde', 'le bilan de la semaine', 'emmène-moi dans l\'espace', 'mon état de santé']) assert.ok(!E.demande(p), p);
console.log('l\'état de l\'espace : tout passe');
