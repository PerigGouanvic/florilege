// node outils/tests/test_bouquet.mjs
// Le bouquet (bouquet.js) : le texte court d'une carte, le bouquet ouvert (mettre, retirer),
// le texte collé (ordre du temps, taille limite, consigne de fin), la garde. Données inventées.
import assert from 'node:assert/strict';
import { texteCourt, genreEcrit, fleur, vide, estVide, taille, mettre, retirer, dansLeTemps, texteCollable, lire, garder, CLE, FLEURS_MAX, CONSIGNE, ENTREE } from '../../docs/app/bouquet.js';
import { fleursDans } from '../../docs/app/fleurs.js';
import { verifier } from '../../docs/app/flora-cerveau-actions.js';
import { aspect } from '../../docs/app/bouquet-vue.js';

const T = (j, h = 9, m = 0) => new Date(2026, 11, j, h, m).getTime();

// le texte court : sommaire, fleur, lemme, verso, note — dans cet ordre
assert.equal(texteCourt({ sommaire: ' Où on en était :  le potager. ', ecrit: 'une note', verso: 'un verso' }), 'Où on en était : le potager.');
assert.equal(texteCourt({ ecrit: '🌸 Fleur · 2026-12-03 10:00\nLes tomates rougissent.\n🌸', verso: 'un verso' }), 'Les tomates rougissent.', 'la tête et le 🌸 de fin ne sont pas du texte');
assert.equal(texteCourt({ ecrit: '✿ Lemme · Un essai\nMon commentaire.', verso: 'un verso' }), '✿ Lemme · Un essai\nMon commentaire.', 'le lemme garde sa tête');
assert.equal(texteCourt({ ecrit: 'une note', verso: 'Le verso compte.' }), 'Le verso compte.', 'le verso passe avant la note');
assert.equal(texteCourt({ ecrit: 'Une note simple.' }), 'Une note simple.');
assert.equal(texteCourt({}), '', 'rien : le titre et l\'adresse parleront');
assert.equal(genreEcrit('  🌸 Fleur · x'), 'fleur');
assert.equal(genreEcrit('✿ Lemme · y'), 'lemme');
assert.equal(genreEcrit('autre'), 'note');

// une fleur sans identifiant ou sans heure n'en est pas une
assert.equal(fleur({ t: 1 }), null);
assert.equal(fleur({ id: 'n1' }), null);
assert.deepEqual(fleur({ id: ' n1 ', t: 5, source: 'note', titre: 'Un  titre', texte: 'a\n\n\n\nb' }), { id: 'n1', t: 5, source: 'note', titre: 'Un titre', texte: 'a\n\nb', adresse: '' });

// mettre : l'ordre du temps, pas de doublon, la mise à jour, l'heure de création
let b = vide();
assert.ok(estVide(b));
let r = mettre(b, [
  { id: 'n2', t: T(5), source: 'note', titre: 'Compost', texte: 'Le compost chauffe.' },
  { id: 'n1', t: T(2), source: 'conversation', titre: 'Semis', texte: 'Les semis de tomates.' },
  { id: 'x', source: 'rien' },
], 777);
assert.equal(r.mises, 2); assert.equal(r.refusees, 1);
b = r.bouquet;
assert.equal(b.cree, 777);
assert.deepEqual(dansLeTemps(b).map(f => f.id), ['n1', 'n2'], 'la plus ancienne d\'abord');
r = mettre(b, [{ id: 'n2', t: T(5), source: 'note', titre: 'Compost', texte: 'Le compost chauffe encore.' }], 999);
assert.equal(r.mises, 0); assert.equal(taille(r.bouquet), 2, 'pas de doublon');
assert.equal(r.bouquet.cree, 777, 'l\'heure de création ne bouge pas');
assert.equal(r.bouquet.fleurs.find(f => f.id === 'n2').texte, 'Le compost chauffe encore.');

// la limite de fleurs
const gros = mettre(vide(), Array.from({ length: FLEURS_MAX + 5 }, (_, k) => ({ id: 'f' + k, t: k + 1, texte: 'x' })));
assert.equal(taille(gros.bouquet), FLEURS_MAX); assert.equal(gros.refusees, 5);

// retirer, jusqu'à vider
b = retirer(b, ['n1']);
assert.deepEqual(b.fleurs.map(f => f.id), ['n2']);
b = retirer(b, 'n2');
assert.ok(estVide(b)); assert.equal(b.cree, 0);
assert.equal(texteCollable(b), '', 'un bouquet vide ne colle rien');

// le texte collé : entrée, fleurs datées dans l'ordre du temps, consigne de fin
b = mettre(vide(), [
  { id: 'n2', t: T(5, 14, 5), source: 'note', titre: 'Compost', texte: 'Le compost chauffe.' },
  { id: 'n1', t: T(2, 8, 30), source: 'conversation', titre: 'Semis', texte: 'Les semis de tomates.' },
  { id: 'v1', t: T(3, 18, 0), source: 'vidéo', titre: 'Une vidéo de jardin', texte: '', adresse: 'https://exemple.org/jardin' },
]).bouquet;
const t = texteCollable(b);
assert.ok(t.startsWith(ENTREE));
assert.ok(t.endsWith(CONSIGNE));
const i1 = t.indexOf('2026-12-02 08:30 · conversation · Semis'), i2 = t.indexOf('2026-12-03 18:00 · vidéo · Une vidéo de jardin'), i3 = t.indexOf('2026-12-05 14:05 · note · Compost');
assert.ok(i1 > 0 && i2 > i1 && i3 > i2, 'dans l\'ordre du temps');
assert.ok(t.includes('Les semis de tomates.') && t.includes('Le compost chauffe.'));
assert.ok(t.includes('Une vidéo de jardin\nhttps://exemple.org/jardin'), 'sans texte court : le titre (dans la tête) et l\'adresse');
assert.ok(!t.includes('coupé'), 'rien de coupé quand tout tient');

// la consigne de fin, suivie, donne des fleurs que « les fleurs vues à l'écran » replantent
const reponse = 'Voilà.\n🌸 Fleur · 2026-12-14 10:30\nLes semis ont quinze jours d\'avance.\n🌸\nA bientôt.';
const lues = fleursDans(reponse).fleurs;
assert.equal(lues.length, 1, 'la forme demandée est celle que fleurs.js lit');
assert.match(lues[0].texte, /quinze jours d'avance/);
assert.match(CONSIGNE, /🌸 Fleur · AAAA-MM-JJ HH:MM/);

// la taille limite : les plus longs sont coupés, les courts restent entiers, et le texte le dit
const long = Array.from({ length: 400 }, (_, k) => 'mot' + k).join(' ');
const grand = mettre(vide(), [
  { id: 'a', t: 1, source: 'note', titre: 'Court', texte: 'Un texte court de sept mots ici.' },
  { id: 'b', t: 2, source: 'note', titre: 'Long un', texte: long },
  { id: 'c', t: 3, source: 'note', titre: 'Long deux', texte: long },
]).bouquet;
const g = texteCollable(grand, { motsMax: 200 });
assert.ok(g.includes('Un texte court de sept mots ici.'), 'le court reste entier');
assert.ok(!g.includes('mot399'), 'le long est coupé');
assert.equal((g.split('(2 textes')[0].match(/\[…\]/g) || []).length, 2, 'deux marques de coupe');
assert.match(g, /2 textes trop longs ont été coupés/);
const mots = s => (s.match(/\S+/g) || []).length;
const corps = g.replace(ENTREE, '').replace(CONSIGNE, '');
assert.ok(mots(corps) < 200 + 60, `la taille tient à peu près : ${mots(corps)} mots`);
assert.equal(texteCollable(grand, { motsMax: 5000 }).includes('mot399'), true, 'sous le plafond, tout est gardé');

// la garde : dans le téléphone, vidée quand le bouquet l'est ; une garde abîmée donne un bouquet vide
const stock = (() => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m }; })();
assert.ok(estVide(lire(stock)));
assert.ok(garder(b, stock));
assert.deepEqual(lire(stock), b, 'rendu tel quel');
garder(vide(), stock);
assert.equal(stock.m.has(CLE), false, 'vide : rien n\'est gardé');
stock.setItem(CLE, '{pas du json');
assert.ok(estVide(lire(stock)));
stock.setItem(CLE, JSON.stringify({ cree: 1, fleurs: [{ id: 'z', t: 3, texte: 'ok' }, { t: 4 }, 'x'] }));
assert.deepEqual(lire(stock).fleurs.map(f => f.id), ['z'], 'les fleurs abîmées sont laissées');
assert.equal(garder(b, { setItem() { throw new Error('plein'); } }), false, 'un stockage plein ne casse rien');

// l'action de Flora : mettre (identifiants vérifiés, 20 au plus), retirer, vider
const scene = { spica: id => ({ n1: { titre: 'Semis' }, n2: { titre: 'Compost' } })[id] || null };
let v = verifier('bouquet', { geste: 'mettre', ids: ['n1', 'zzz', 'n2', 'n1'] }, scene);
assert.deepEqual(v.args, { geste: 'mettre', ids: ['n1', 'n2'] }); assert.match(v.resume, /2 éléments dans le bouquet/);
v = verifier('Bouquet', { geste: 'Ajoute', ids: 'n1' }, scene);
assert.deepEqual(v.args, { geste: 'mettre', ids: ['n1'] }); assert.match(v.resume, /« Semis »/);
assert.match(verifier('bouquet', { geste: 'mettre', ids: ['zzz'] }, scene).erreur, /aucun de ces identifiants/);
assert.deepEqual(verifier('bouquet', { geste: 'retirer', ids: ['n9'] }, scene).args, { geste: 'retirer', ids: ['n9'] }, 'retirer : une fleur du bouquet peut ne plus être dans la carte');
assert.match(verifier('bouquet', { geste: 'retirer' }, scene).erreur, /ids/);
assert.deepEqual(verifier('bouquet', { geste: 'vider' }, scene).args, { geste: 'vider' });
assert.match(verifier('bouquet', {}, scene).erreur, /geste/);
const trop = Array.from({ length: 30 }, (_, k) => 'q' + k);
assert.equal(verifier('bouquet', { geste: 'mettre', ids: trop }, { spica: id => ({ titre: id }) }).args.ids.length, 20, '20 cartes au plus');

// le signe : rien quand c'est vide, de plus en plus gros ensuite
assert.equal(aspect(0), null);
const tailles = [1, 3, 8, 20].map(n => aspect(n).taille);
assert.ok(tailles[0] < tailles[2] && tailles[2] < tailles[3], tailles.join(','));
assert.equal(new Set([1, 3, 8, 20].map(n => aspect(n).nom)).size, 4, 'un brin, quelques fleurs, un bouquet, un gros bouquet');

console.log('bouquet : ok');
