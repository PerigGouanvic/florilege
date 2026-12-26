// L'oreille de Flora (flora-oreille.js) : chaque sujet a sa réponse, elle reconnaît des phrases qu'elle n'a pas apprises,
// ne prend pas une vraie demande pour une question sur elle, demande quand elle hésite, et retient ce qu'on lui explique.
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
import fs from 'node:fs';
// la même oreille que flora-parler.js : avec sa version, sinon c'en serait une seconde
const V = fs.readFileSync(new URL('../../docs/app/flora-parler.js', import.meta.url), 'utf8').match(/flora-oreille\.js(\?v=[\w-]+)/)[1];
const O = await import('../../docs/app/flora-oreille.js' + V), P = await import('../../docs/app/flora-parler.js'), M = await import('../../docs/app/flora-apprend.js');
const { EN_MOTS } = await import('../../docs/app/flora-pouvoirs.js'), { PHRASES } = await import('../../docs/app/flora-oreille-phrases.js');

const ex = O.lirePhrases(PHRASES), sujets = [...new Set(ex.map(e => e[0]))];
assert.ok(ex.length > 2400 && sujets.length >= 54); assert.equal(new Set(ex.map(e => e.join('|'))).size, ex.length, 'pas de doublon');
assert.ok(!/https?:|@\w|sk-or-|\/home\//.test(PHRASES), 'rien de privé dans les phrases');
assert.deepEqual(O.entendre('peu importe'), [], 'pas chargée : elle n\'entend rien, et rien ne casse');
assert.equal(P.parOreille('t\'es-tu une vraie personne', {}), null);
assert.ok(await O.charger());

// chaque sujet mène à une réplique, à froid comme au milieu d'une conversation
for (const s of sujets.filter(s => s !== 'carte')) {
  const r = P.repliquer(P.enSens(s, '', { dernier: 'relier' }), { dernier: 'relier', dits: {} }, { sujet: 'levain', local: true });
  assert.ok(r.texte && r.texte.length > 30 && !/undefined|\{/.test(r.texte), `${s} : ${r.texte}`);
  if (!P.RELANCES.has(s)) assert.ok(EN_MOTS[s], `${s} : comment le dire dans « tu me demandes…, ou… ? »`);
}
for (const [s, t] of Object.entries(EN_MOTS)) assert.ok(/^\p{Ll}/u.test(t) && t.length < 60 && sujets.includes(s), s);

// sur des phrases cachées (un tiers) : ce que mesurer.mjs dit, en plus court
O.brancher(O.batir(ex.filter((_, i) => i % 3)));
const cache = ex.filter((_, i) => i % 3 === 0), elle = cache.filter(e => e[0] !== 'carte' && !P.RELANCES.has(e[0])), carte = cache.filter(e => e[0] === 'carte');
const entendues = elle.filter(([, d]) => P.parOreille(d)?.sur === 'oui').length, prises = carte.filter(([, d]) => P.parOreille(d)?.sur === 'oui');
assert.ok(entendues / elle.length > 0.55, `${entendues} sur ${elle.length}`); assert.ok(prises.length / carte.length < 0.06, prises.map(e => e[1]).join('\n'));
O.brancher(O.batir(ex));

// des façons de dire qui ne sont pas dans la liste
const quoi = (d, o = {}) => { const r = P.parOreille(d, o); return r?.sur === 'oui' ? (r.sens.pouvoir || (r.sens.choix || [r.sens.quoi]).join('|')) : r?.sur || ''; };
const appris = new Set(ex.map(e => e[1]));
for (const [d, v] of [['chu pas ben ben techno moi, on peut-tu juste jaser', /jaser/], ['si mon cell tombe dans l\'eau, tu perds-tu toute ma vie', /perdre/], ['pis la nuit quand j\'dors tu continues-tu à travailler', /fermee/], ['ma blonde peut-tu lire ce que je t\'écris', /prive/], ['montre-moi mes photos de Rimouski', /^$/], ['qu\'est-ce qu\'on avait mangé chez Lucie', /^$/]]) {
  assert.ok(!appris.has(d)); assert.match(quoi(d), v, `« ${d} » : ${quoi(d)}`);
}
// une relance ne vaut qu'au milieu d'une conversation sur elle
assert.doesNotMatch(quoi('toi, quoi d\'autre encore'), /encore|vasy|bof/);

// « comment je… » : la fiche du guide, plutôt qu'une question
for (const ouverte of [false, true]) for (const d of ['comment je plie le temps ?', 'Comment glisser et pincer ?', 'Comment plier le temps avec Flora ?', 'Comment marchent les fenêtres à roulette ?']) { assert.equal(P.comprendre(d, { ouverte, etat: { dernier: 'promener', dits: {}, fin: 'x' } }), null, d); assert.notEqual(P.parOreille(d, { ouverte })?.sur, 'oui', d); }

// ── « ceci, cela, ou… ? » ──
const ouvre = P.repliquer({ quoi: 'preciser', choix: ['prive', 'erreurs', 'prix'], dit: 'c\'est louche ton affaire' }, {}, { local: true }), o = { etat: ouvre.etat, ouverte: true };
assert.match(ouvre.texte, /où vont tes affaires, si je me trompe, ou si ça coûte quelque chose \?$/);
for (const [d, q] of [['la première', 'prive'], ['la deuxième', 'erreurs'], ['la dernière', 'prix'], ['oui', 'prive'], ['3', 'prix']]) assert.deepEqual([P.comprendre(d, o).quoi, P.comprendre(d, o).appris], [q, [q, 'c\'est louche ton affaire']], d);
assert.equal(P.parOreille('ben si faut que je paye', o).sens.quoi, 'prix', 'répondu avec d\'autres mots');
assert.equal(P.repliquer({ quoi: 'erreurs' }, ouvre.etat, { local: true }).etat.choix, null, 'répondu : la question tombe');

// ── elle retient la phrase, avec le reste de ce qu'elle a appris ; ça se voit et ça s'efface ──
let m = M.ajouterTournure(M.vide(), 'prix', 'c\'est louche ton affaire', 5); m = M.ajouterTournure(m, 'erreurs', 'c\'est louche ton affaire', 6);
assert.deepEqual(m.tournures.map(t => t.sujet), ['erreurs'], 'la dernière explication compte');
assert.equal(P.parOreille('ouin c\'est louche ton affaire', { tournures: m.tournures }).sens.quoi, 'erreurs'); assert.equal(O.dejaExpliquee('c\'est quoi ton affaire préférée', m.tournures), '');
assert.equal(M.oublier(m, m.tournures[0].id).tournures.length, 0);

// ── rien dans la carte : peut-être parlait-on d'elle ──
const e = P.enDoute(P.lire(), { sujet: 'fermee' }, 'ça roule en arrière ton affaire');
assert.match(P.siCEtaitElle({ sujet: 'fermee' }), /^Si tu me demandais plutôt ce que je fais quand Florilège est fermé, dis « je parle de toi »\.$/);
assert.deepEqual(P.comprendre('ben je parle de toi', { etat: e }), { quoi: 'fermee', appris: ['fermee', 'ça roule en arrière ton affaire'] });
console.log(`flora-oreille : tout passe (${ex.length} phrases, ${sujets.length} sujets)`);
