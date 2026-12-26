// node outils/tests/test_flora_recolte.mjs
// La récolte des filles : ce qu'on dit pour les envoyer, et rien qui change sans un oui.
process.env.TZ = 'America/Toronto';
import assert from 'node:assert/strict';
const magasin = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
const { emettre, ecouter, enregistrerScene } = await import('../../docs/app/flora-contrat.js');
const F = await import('../../docs/app/flora-filles.js'), { demandeFille, brancher } = await import('../../docs/app/flora-recolte.js');
const T = s => new Date(s).getTime(), ICI = T('2026-12-10T14:20'), d = t => demandeFille(t, ICI);

// ── ce qu'on dit ──
for (const t of ['tes filles', 'Où en sont tes filles ?', 'que font les filles ?', 'où en est la relieuse ?', 'Flora, montre-moi tes filles']) assert.equal(d(t)?.quoi, 'liste', t);
for (const t of ['montre la récolte', 'la récolte de la relieuse', 'qu\'est-ce qu\'elles ont rapporté ?']) assert.equal(d(t)?.quoi, 'recolte', t);
assert.deepEqual(d('rappelle tes filles'), { quoi: 'rappeler', metier: null }); assert.equal(d('rappelle la marcheuse').metier, 'marcheuse');
assert.deepEqual(d('Envoie la relieuse'), { quoi: 'envoyer', metiers: ['relieuse'] });
assert.deepEqual(d('envoie la lectrice sur le pain'), { quoi: 'envoyer', metiers: ['lectrice'], sujet: 'pain' });
assert.deepEqual(d('Peux-tu envoyer une fille lire tout sur mes étés à la mer ?')?.metiers, ['lectrice']); assert.equal(d('Peux-tu envoyer une fille lire tout sur mes étés à la mer ?').sujet, 'étés à la mer');
assert.deepEqual(d('envoie tes filles au jardin'), { quoi: 'envoyer', metiers: F.JARDIN }); assert.deepEqual(d('envoie l\'arpenteuse').metiers, ['arpenteuse']);
assert.deepEqual(d('envoie la glaneuse dans ma carte'), { quoi: 'envoyer', metiers: ['glaneuse'] });
const p = d('envoie la glaneuse en mai 2025'); assert.equal(p.debut, T('2025-05-01T00:00')); assert.equal(p.sujet, undefined);
const q = d('envoie la relieuse sur le jardin en 2025'); assert.equal(q.sujet, 'jardin'); assert.equal(q.debut, T('2025-01-01T00:00'));
assert.equal(d('envoie une fille').quoi, 'choisir');
for (const t of ['J\'ai deux filles et un garçon', 'ma fille est malade', 'envoie un message à ma fille', 'rappelle ma mère', 'où est ma fille ?', 'une belle récolte de tomates']) assert.equal(d(t), null, t);

// ── la bulle, la carte ──
const CARTES = { a: { id: 'a', titre: 'Le figuier', t: T('2024-05-03T10:00'), type: 'note' }, b: { id: 'b', titre: 'Les figues', t: T('2026-09-01T10:00'), type: 'photo' } };
const recolte = [
  { n: 1, sorte: 'lien', cle: 'lien:a|b', cartes: [CARTES.a, CARTES.b], texte: 'En mai 2024 : « Planté le figuier. »\nEn septembre 2026 : « Trois figues. »', etat: 'attend' },
  { n: 2, sorte: 'intention', cle: 'mots:tailler', cartes: [CARTES.a], texte: 'Il faudrait tailler le figuier.', etat: 'attend' },
  { n: 3, sorte: 'jeter', cle: 'double:b', cartes: [CARTES.b], garde: CARTES.a, texte: 'Le même.', etat: 'attend' }];
function monter({ seule = false, carte = true, rate = false } = {}) {
  const st = magasin(), faits = [], fil = new Map(), nouvelles = [], dits = [], fleurs = [], gestes = [];
  st.setItem(F.CLE, JSON.stringify({ refus: [], traces: [], filles: [{ id: 'f1', metier: 'relieuse', titre: 'La relieuse', etat: 'finie', vues: 3, total: 3, recolte: structuredClone(recolte) }] }));
  enregistrerScene(carte ? { executer: async (action, args) => { faits.push([action, args]); return rate ? { ok: false, message: 'plus de place' } : { ok: true }; } } : null);
  let n = 0, inter = null, heure = ICI;
  const api = brancher({ stock: st, seule, maintenant: () => ++heure, intercepter: f => { inter = f; }, dire: t => dits.push(t), planter: (texte, t) => { fleurs.push({ texte, t }); return true; }, ouvrirVue: () => faits.push(['vue']),
    direChoix: c => { const id = 'm' + ++n; if (c.nouvelle) nouvelles.push(c); else fil.set(id, c); return id; }, remplacerChoix: (id, c) => { if (!fil.has(id)) return false; Object.assign(fil.get(id), c); return true; } });
  const arret = ecouter('flora:filles-geste', g => gestes.push(g));
  const toucher = async (cle, id = [...fil.keys()].at(-1)) => { emettre('flora:choix', { id, source: 'fille', cle }); await new Promise(r => setTimeout(r, 5)); };
  return { st, faits, fil, nouvelles, dits, fleurs, gestes, api, toucher, dire: t => inter(t), derniere: () => [...fil.values()].at(-1), fille: () => F.lire(st).filles[0], arret };
}
{ // voir ne change rien ; un oui à la fois ; un non ne revient pas
  const x = monter(); x.api.montrer(x.fille());
  assert.equal(x.nouvelles.length, 1); assert.match(x.nouvelles[0].texte, /La relieuse est revenue : 1 lien, 1 chose qui attend, 1 carte à jeter/); assert.equal(x.faits.length, 0);
  await x.toucher('recolte:f1'); assert.match(x.derniere().texte, /1 sur 3 · \*\*Un lien \?/); assert.equal(x.faits.length, 0, 'montrer la récolte ne touche à rien');
  await x.toucher('voir:f1:1'); assert.deepEqual(x.faits.at(-1), ['rassembler', { ids: ['a', 'b'] }]); assert.equal(x.fille().recolte[0].etat, 'attend');
  await x.toucher('oui:f1:1'); assert.deepEqual(x.faits.at(-1), ['relier', { ids: ['a', 'b'] }]); assert.match(x.derniere().texte, /Tu voulais/);
  await x.toucher('oui:f1:2'); assert.equal(x.fleurs[0].texte, 'Il faudrait tailler le figuier.'); assert.deepEqual(x.faits.at(-1), ['relierFleur', { t: x.fleurs[0].t, ids: ['a'] }]); assert.deepEqual(F.lire(x.st).traces, [x.fleurs[0].t]);
  const avant = x.faits.length; await x.toucher('non:f1:3'); assert.equal(x.faits.length, avant, 'un non n\'efface rien'); assert.ok(F.lire(x.st).refus.includes('double:b'));
  assert.match(x.derniere().texte, /tu en as pris 2, laissé 1/); x.arret();
}
{ // tout prendre ; plus tard, puis revoir ; un échec se dit, et la trouvaille reste
  const x = monter(); await x.toucher('recolte:f1'); await x.toucher('plustard:f1:1'); await x.toucher('tout:f1');
  assert.deepEqual(x.faits.map(f => f[0]), ['relierFleur', 'effacer']); assert.match(x.derniere().texte, /remis 1 à plus tard/); await x.toucher('revoir:f1'); assert.match(x.derniere().texte, /Un lien/); x.arret();
  const y = monter({ rate: true }); await y.toucher('recolte:f1'); await y.toucher('oui:f1:1'); assert.match(y.dits.at(-1), /plus de place/); assert.equal(y.fille().recolte[0].etat, 'attend'); y.arret();
}
{ // la carte fermée : rien ne se fait, et c'est dit ; les demandes partent au cerveau
  const x = monter({ seule: true, carte: false }); await x.toucher('recolte:f1'); await x.toucher('oui:f1:1'); assert.match(x.dits.at(-1), /pas ouverte/); assert.equal(x.fille().recolte[0].etat, 'attend');
  x.dire('envoie la relieuse'); assert.match(x.dits.at(-1), /pas ouverte/); assert.equal(x.gestes.length, 0); x.arret();
  const y = monter(); y.dire('envoie la relieuse sur le figuier'); assert.deepEqual(y.gestes, [{ geste: 'envoyer', metiers: ['relieuse'], sujet: 'figuier' }]);
  y.dire('envoie la lectrice'); assert.match(y.dits.at(-1), /dis-moi sur quoi/); y.dire('envoie une fille'); assert.equal(y.derniere().choix.length, 7); assert.equal(y.dire('ma fille est malade'), false); y.arret();
}
console.log('flora-recolte : tout passe');
