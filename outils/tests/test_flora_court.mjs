// node outils/tests/test_flora_court.mjs
// La voie courte (flora-court.js) et la bonne carte (flora-trouver.js) : données inventées, fausse IA.
process.env.TZ = 'America/Toronto';
import assert from 'node:assert/strict';
const V = await import('../../docs/app/flora-court.js'), T = await import('../../docs/app/flora-trouver.js');
const { periodeDans, periodeDe } = await import('../../docs/app/flora-periodes.js');
const t = s => new Date(s).getTime(), ICI = t('2026-12-10T14:20');

// ── deux ordres dans une phrase ──
assert.deepEqual(V.morceaux('Avance la note du figuier puis recule la photo du port'), ['Avance la note du figuier', 'recule la photo du port']);
assert.equal(V.morceaux('mets la grande en avant pis la petite en arrière').length, 2);
assert.equal(V.morceaux('Range mes notes sur le pain et le fromage'), null, '« le fromage » n\'est pas un ordre');
assert.equal(V.morceaux('Avance la note du figuier'), null);
assert.ok(V.parleDesMemes('attache-les ensemble')); assert.ok(V.parleDesMemes('mets-les dans mon bouquet')); assert.ok(!V.parleDesMemes('recule la photo du port'));

// ── retenir, avec ses mots ──
assert.equal(V.memoire('Oublie pas que ma voisine Paule est sourde d\'une oreille'), 'Ma voisine Paule est sourde d\'une oreille.');
assert.equal(V.memoire('Rappelle-toi que le mardi je travaille tard'), 'Le mardi je travaille tard.');
assert.equal(V.memoire('Tu retiens que quoi, au juste ?'), null); assert.equal(V.memoire('J\'ai oublié mon parapluie'), null);

// ── la deuxième, la dernière ──
assert.equal(V.rang('Emmène-moi à la deuxième', 3), 1); assert.equal(V.rang('la dernière', 3), 2); assert.equal(V.rang('la quatrième', 3), -1);
assert.equal(V.rang('la première fois que j\'ai nagé', 3), -1); assert.equal(V.rang('la deuxième', 0), -1);

// ── une question n'est pas un ordre ──
for (const q of ['C\'était quand, le port ?', 'quel jour on y est allés', 'ça donnait quoi, le figuier', 'combien de fois']) assert.ok(V.estQuestion(q), q);
for (const q of ['Emmène-moi au port', 'Avance la note du figuier']) assert.ok(!V.estQuestion(q), q);

// ── le geste, d'après la page et les cartes ──
const c = [{ id: 'a', titre: 'Le figuier', t: t('2024-05-03T10:00') }, { id: 'b', titre: 'Le port', t: t('2023-01-01T10:00') }];
const g = (gestes, dit, cartes = c, plus = {}) => V.geste({ gestes, lectures: [] }, { dit, cartes, ...plus });
assert.deepEqual(g(['relier', 'delier'], 'Attache-les').slice(1), ['relier', { ids: ['a', 'b'] }]);
assert.equal(g(['relier', 'delier'], 'Défais le lien'), null); assert.equal(g(['relier'], 'Relie ça', [c[0]]), null, 'il en faut deux');
assert.deepEqual(g(['avancer', 'reculer'], 'tasse ça dans le fond', [c[0]]).slice(1), ['reculer', { ids: ['a'] }]);
assert.deepEqual(g(['avancer', 'reculer'], 'je veux la voir de plus près', [c[0]]).slice(1), ['avancer', { ids: ['a'] }]);
assert.equal(g(['effacer'], 'jette ça'), null, 'jamais deux d\'un coup'); assert.equal(g(['effacer'], 'jette ça', [c[0]])[1], 'effacer');
assert.match(g(['voler'], 'le figuier', [c[0]])[0], /« Le figuier » \(3 mai 2024\)\. Je t'y emmène \?/);
assert.equal(g(['plier'], 'plie')[1], 'plier'); assert.equal(g(['rassembler'], 'rassemble', [c[1]])[1], 'voler');
assert.deepEqual(g(['bouquet'], 'mets-les dans mon bouquet').slice(1), ['bouquet', { geste: 'mettre', ids: ['a', 'b'] }]);
assert.equal(g(['bouquet'], 'vide le bouquet', [])[2].geste, 'vider'); assert.equal(g(['mission'], 'fais un dossier'), null);
assert.deepEqual(g(['cadrer'], 'va en mai 2024', [], { per: { debut: t('2024-05-01T00:00'), fin: t('2024-05-31T23:00') } })[2], { debut: '2024-05-01', fin: '2024-05-31' });

// ── les fêtes, les années en deux chiffres ──
const jours = q => { const p = periodeDans(q, ICI); return p && [p.debut, p.fin].map(x => new Date(x).toLocaleDateString('fr-CA')); };
assert.deepEqual(jours('on en parlait en janvier 98'), ['1998-01-01', '1998-01-31']); assert.deepEqual(jours('en juin 24'), ['2024-06-01', '2024-06-30']);
assert.deepEqual(jours('amène-moi aux fêtes de l\'année passée'), ['2025-12-15', '2026-01-06']); assert.deepEqual(jours('à Noël 2023'), ['2023-12-23', '2023-12-26']);
assert.deepEqual([periodeDe('pâques 2024', ICI)].map(p => new Date(p[1]).toLocaleDateString('fr-CA')), ['2024-04-01']);

// ── trouver : d'autres mots, puis un chiffre ──
const L = [
  { id: 'k1', type: 'conversation', t: t('2025-02-01T10:00'), titre: 'Présent pour Lucie', extrait: 'Une écharpe ou un livre.' },
  { id: 'k2', type: 'note', t: t('2025-03-01T10:00'), titre: 'Lucie arrive mardi' }, { id: 'k3', type: 'photo', t: t('2025-04-01T10:00'), titre: 'port.jpg' }];
const pl = x => String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const scene = { chercher: q => L.filter(x => pl(q).split(/\s+/).every(w => pl(x.titre + ' ' + (x.extrait || '')).includes(w))) };
const faux = (...r) => { const vus = []; return { vus, envoyer: async q => { vus.push(q); return r.shift() ?? ''; } }; };
let x = faux('présent, écharpe, livre, note', '1'), r = await T.trouver({ dit: 'mon idée pour gâter ma chum', mots: 'gater chum', scene, envoyer: x.envoyer });
assert.equal(r.comment, 'autrement'); assert.deepEqual(r.choisies, ['k1']); assert.equal(x.vus.length, 2); assert.deepEqual(r.autres, ['present', 'echarpe', 'livre']);
x = faux(); r = await T.trouver({ dit: 'le port', mots: 'port', scene, envoyer: x.envoyer });
assert.equal(x.vus.length, 0, 'une seule carte, ses mots exacts : rien à demander'); assert.deepEqual(r.choisies, ['k3']);
x = faux('2'); r = await T.trouver({ dit: 'quand Lucie arrivait', mots: 'lucie', scene, envoyer: x.envoyer });
assert.equal(x.vus.length, 1, 'ses mots suffisent : seulement le chiffre'); assert.equal(r.cartes[0].id, r.choisies[0]); assert.equal(r.cartes.length, 2);
x = faux('présent, écharpe', '0'); r = await T.trouver({ dit: 'ma recette de tarte', mots: 'recette tarte', scene, envoyer: x.envoyer });
assert.equal(r.comment, 'rien'); assert.deepEqual(r.cartes, []);
x = faux('0'); r = await T.trouver({ dit: 'Lucie', mots: 'lucie', scene, envoyer: x.envoyer });
assert.equal(r.cartes.length, 2, 'ses mots exacts y sont : « aucune » n\'est pas cru'); assert.equal(r.choisies, null);
r = await T.trouver({ dit: 'gâter ma chum', mots: 'gater chum', scene, envoyer: async () => { throw new Error('coupé'); } });
assert.equal(r.comment, 'rien', 'l\'IA coupée : les mots seuls');
assert.deepEqual(T.lireChoix('2, 3 et 9', 3, { plusieurs: true }), [1, 2]); assert.equal(T.lireChoix('je ne sais pas', 3), null); assert.deepEqual(T.lireChoix('0', 3), []);
// ── le sens d'abord, puis les mots (28 déc.) ──
{
  const { parLeSens, sensPuisMots } = await import('../../docs/app/flora-trouver.js');
  const c = (id, plus = {}) => ({ id, titre: id, type: 'note', t: 1, ...plus });
  // les échos arrivent du plus ancien au plus récent : ici, la plus proche d'abord
  const l = await parLeSens({ echos: async () => ({ parLeSens: true, echos: [c('a', { force: 0.4 }), c('b', { force: 0.9 })] }) }, 'une idée');
  assert.deepEqual(l.map(x => x.id), ['b', 'a']);
  const r = sensPuisMots(l, { cartes: [c('m'), c('a', { ou: 'titre', extrait: 'le mot' })], comment: 'exact' });
  assert.deepEqual(r.cartes.map(x => x.id), ['b', 'a', 'm']);
  assert.equal(r.comment, 'sens'); assert.equal(r.cartes[1].extrait, 'le mot');
  // sans vecteurs, en erreur ou trop lent : les mots, tels quels
  const mots = { cartes: [c('m')], comment: 'exact' };
  for (const echos of [async () => ({ parLeSens: false, echos: [c('a')] }), async () => { throw new Error('réseau'); }, () => new Promise(() => {})])
    assert.equal(sensPuisMots(await parLeSens({ echos }, 'x', { delai: 20 }), mots), mots);
}
console.log('flora-court et flora-trouver : tout passe');
