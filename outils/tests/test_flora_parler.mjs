// Discuter avec Flora de ce qu'elle sait faire (flora-parler.js, flora-pouvoirs.js) : comprendre qu'on
// parle d'elle, ne pas prendre pour elle une vraie demande, ne rien redire, proposer d'essayer.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const P = await import('../../docs/app/flora-parler.js');
const { POUVOIRS, TOURS, SUR_ELLE } = await import('../../docs/app/flora-pouvoirs.js');
const lire = f => readFileSync(new URL('../../docs/app/' + f, import.meta.url), 'utf8');

// ── les répliques : dans la voix de Flora, courtes, et chaque fiche citée existe au guide ──
const titres = new Set([...lire('guide.md').matchAll(/^### (.+)$/gm)].map(m => m[1].trim()));
for (const p of POUVOIRS) {
  for (const f of p.fiches) assert.ok(titres.has(f), `${p.nom} : la fiche « ${f} » n'est pas au guide`);
  for (const k of ['quoi', 'vrai', 'sert']) assert.ok(p[k].length >= 60 && p[k].length <= 420, `${p.nom}.${k} : ${p[k].length} caractères`);
  assert.ok(!/^\s*[-*•]/m.test(p.quoi + p.vrai + p.sert), `${p.nom} : pas de liste`);
  assert.equal(/\?$/.test(p.offre), !!p.essai, `${p.nom} : une offre en question a son essai, une autre n'en a pas`);
}
for (const t of TOURS) for (const d of t.dits) assert.ok(P.lePouvoir(d), d);
assert.equal(new Set(TOURS.flatMap(t => t.dits)).size, POUVOIRS.length, 'les tours font le tour de tous les pouvoirs, une fois chacun');
const toutDit = [...POUVOIRS.flatMap(p => [p.quoi, p.vrai, p.sert, p.offre]), ...TOURS.map(t => t.texte), ...Object.values(SUR_ELLE).flatMap(x => typeof x === 'string' ? [x] : Object.values(x))].join('\n');
assert.ok(!/mode essais|le guide|manuel/i.test(toutDit), 'elle ne renvoie ni au guide, ni au manuel, ni au mode essais');
assert.ok(!/perig|séance/i.test(toutDit));

// ── comprendre, à froid ──
const quoi = (d, o) => { const s = P.comprendre(d, o); return s ? s.quoi + (s.pouvoir ? ':' + s.pouvoir : '') + (s.facon ? '/' + s.facon : '') : null; };
const voulu = {
  'tour': ['Qu\'est-ce que tu sais faire ?', 'tu sais faire quoi', 'tu peux faire quoi pour moi ?', 'à quoi tu sers au juste ?', 'tu fais quoi toi ?', 'c\'est quoi tes pouvoirs', 'dis-moi ce que tu sais faire', 'comment tu peux m\'aider ?', 'Flora, que sais-tu faire ?'],
  'qui': ['t\'es qui toi', 'qui es-tu ?', 'c\'est quoi Florilège ?', 'parle-moi de toi', 'c\'est quoi cette application'],
  'perdu': ['je sais pas trop quoi te demander', 'par où je commence ?', 'je sais pas par où commencer'],
  'limites': ['qu\'est-ce que tu sais pas faire ?', 'c\'est quoi tes limites ?'],
  'erreurs': ['est-ce que tu te trompes des fois ?', 'je peux-tu te faire confiance', 'es-tu fiable ?'],
  'prive': ['qui lit mes affaires ?', 'est-ce que tu envoies mes notes quelque part ?', 'c\'est-tu privé ?', 'est-ce que ça reste entre nous ?'],
  'reseau': ['est-ce que tu marches sans internet ?'],
  'oui': ['pourquoi tu me demandes toujours oui ?', 'est-ce que tu changes des affaires sans me le dire ?'],
  'horsDePortee': ['peux-tu envoyer un courriel à ma sœur ?', 'sais-tu dessiner ?'],
  'pouvoir:filles': ['c\'est quoi tes filles ?', 'c\'est qui les filles'],
  'pouvoir:filles/sert': ['à quoi ça sert, tes filles ?'],
  'pouvoir:bouquet': ['c\'est quoi un bouquet ?'],
  'pouvoir:accueillir': ['qu\'est-ce que tu sais faire avec mes photos ?', 'est-ce que tu peux lire mes conversations ?'],
  'marche:filles': ['est-ce que ça marche, tes filles ?'],
};
for (const [v, l] of Object.entries(voulu)) for (const d of l) assert.equal(quoi(d), v, `« ${d} »`);
// de vraies demandes, et des mots qui ressemblent : pas d'elle
for (const d of ['retrouve ma note sur le levain', 'qu\'est-ce que je fais demain ?', 'peux-tu rassembler mes notes sur le pain ?', 'est-ce que tu peux retrouver ma dernière conversation ?', 'raconte-moi mes filles à la plage', 'c\'est quoi que je faisais en mars ?',
  'qu\'est-ce que tu as appris ?', 'tes filles', 'envoie la relieuse', 'et quoi d\'autre ?', 'ok vas-y', 'oui', 'merci', 'je sais pas quoi faire pour souper', 'à quoi ça sert, un levain ?', 'garde-moi ça : le fleuve était gelé', 'qui a gagné hier ?', 'montre-moi mars 2025', 'comment je faisais mon pain ?', 'mon dos me fait mal, ça marche pas fort'])
  assert.equal(P.comprendre(d), null, `« ${d} » n'est pas une question sur elle`);

// ── la suite d'une conversation sur elle ──
const suite = (d, dernier = 'filles', dits = { filles: ['quoi'] }) => quoi(d, { ouverte: true, etat: { tour: 1, dernier, dits } });
assert.equal(suite('et quoi d\'autre ?'), 'encore'); assert.equal(suite('ok, quoi d\'autre'), 'encore'); assert.equal(suite('tu sais faire autre chose ?'), 'encore');
assert.equal(suite('qu\'est-ce que tu sais faire d\'autre ?'), 'encore');
assert.equal(suite('ça me servirait à quoi ?'), 'pouvoir:filles/sert'); assert.equal(suite('donne-moi un exemple'), 'pouvoir:filles/vrai'); assert.equal(suite('je comprends pas'), 'pouvoir:filles/vrai');
assert.equal(suite('comment je te demande ça ?'), 'pouvoir:filles/demander'); assert.equal(suite('pis avec mes photos ?'), 'pouvoir:accueillir'); assert.equal(suite('ça marche tu pour vrai ?'), 'marche:filles');
assert.equal(suite('bof'), 'bof'); assert.equal(suite('retrouve ma note sur le levain'), null); assert.equal(suite('comment je fais pour relier deux cartes ?'), null, 'la fiche du guide, plus précise'); assert.equal(suite('montre-moi le chien'), null);

// ── répondre : jamais deux fois la même chose ──
let e = P.lire({ getItem: () => null }), dits = [];
const va = (sens, o = {}) => { const r = P.repliquer(sens, e, { sujet: 'levain', local: true, ...o }); e = r.etat; dits.push(r.texte); return r; };
let r = va({ quoi: 'tour' });
assert.match(r.texte, /« levain » \?$/); assert.match(r.essai, /« levain »/);
for (let k = 0; k < 4; k++) va({ quoi: 'encore' });
assert.match(va({ quoi: 'encore' }).texte, /le tour de l'essentiel/);
assert.equal(new Set(dits).size, dits.length, 'six répliques différentes');
e = P.lire({ getItem: () => null }); dits = [];
va({ quoi: 'pouvoir', pouvoir: 'filles' }); va({ quoi: 'pouvoir', pouvoir: 'filles' }); r = va({ quoi: 'pouvoir', pouvoir: 'filles', facon: 'vrai' });
va({ quoi: 'pouvoir', pouvoir: 'filles' }, { fiches: { 'Les filles de Flora': 'J\'ai des filles. '.repeat(60) } }); va({ quoi: 'pouvoir', pouvoir: 'filles' });
assert.equal(new Set(dits).size, 5, dits.join('\n')); assert.ok(dits.every(t => t.length < 650));
// après une fiche du guide, « à quoi ça sert ? » porte sur elle
{ const f = P.suivreFiche({}, 'Les filles de Flora', 'J\'ai des filles.'); assert.equal(f.dernier, 'filles'); assert.equal(f.fin, P.marque('J\'ai des filles.')); assert.equal(P.suivreFiche({}, 'Une fiche sans pouvoir', 'x'), null);
  assert.equal(quoi('à quoi ça sert ?', { ouverte: true, etat: f }), 'pouvoir:filles/sert'); }
// ce qui n'a pas de sujet dans la carte ne s'offre pas avec un trou
assert.ok(!/\{sujet\}|« »/.test(P.repliquer({ quoi: 'tour' }, {}, { sujet: '' }).texte));
assert.match(P.repliquer({ quoi: 'marche', pouvoir: 'filles' }, {}, { couleurs: { 'Les filles de Flora': 'orange' } }).texte, /neuf/);
assert.match(P.repliquer({ quoi: 'marche', pouvoir: 'garder' }, {}, { couleurs: { 'Écrire au présent': 'vert' } }).texte, /^Oui/);
// sans IA : elle parle d'elle, et dit une fois ce qui lui manque
r = P.repliquer({ quoi: 'tour' }, {}, { sansIA: true, essayer: false }); assert.match(r.texte, /pas de tête/); assert.equal(r.essai, '');
assert.doesNotMatch(P.repliquer({ quoi: 'encore' }, r.etat, { sansIA: true, essayer: false }).texte, /pas de tête/);

// ── « ok, vas-y » ──
const m = new Map(), st = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) };
P.garder({ ...e, essai: 'rassemble ce qui parle de « levain »' }, st);
assert.equal(P.accepter('ok, vas-y', st), 'rassemble ce qui parle de « levain »'); assert.equal(P.accepter('ok, vas-y', st), '', 'une seule fois');
P.garder({ ...e, essai: 'x' }, st); assert.equal(P.accepter('non merci', st), ''); assert.equal(P.accepter('oui', st), '', 'autre chose a été dit : l\'essai est tombé');

// ── un sujet de sa carte ──
const cartes = ['Levain trop liquide', 'Nourrir le levain', 'Le levain de Camille', 'Courges au four', 'Les courges', 'Souper chez Hubert', 'Hubert au quai', 'Appel Hubert'].map((titre, i) => ({ id: 'c' + i, type: 'note', titre }));
const scene = { dernieres: () => cartes };
assert.equal(P.sujetDeLaCarte(scene), 'levain'); assert.equal(P.sujetDeLaCarte(scene, { fixee: 'c3' }), 'courges', 'ce qu\'elle regarde d\'abord'); assert.equal(P.sujetDeLaCarte(null), '');
assert.match(P.pourIA({ sujet: 'levain' }), /« levain »/); assert.ok(P.pourIA().length < 6500);
console.log(`flora-parler : tout passe (${POUVOIRS.length} pouvoirs, ${TOURS.length} tours)`);
