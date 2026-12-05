// node outils/tests/test_groupes.mjs
// Le débroussaillage (vecteurs inventés en trois familles nettes), l'ordre
// choisi par la personne, la place d'une conversation à cheval, et l'entrevue
// de Flora avec une fausse IA : nommer, ouvrir, proposer, accepter.
import assert from 'node:assert/strict';
import { debroussailler, hasard, places, placeDe, verifierOrdre, nombreDeDepart } from '../../docs/app/groupes.js';
import { emettre, ecouter, CLES } from '../../docs/app/flora-contrat.js';
import { demarrerCerveau } from '../../docs/app/flora-cerveau.js';

// trois familles : chacune autour d'une direction, avec un peu de bruit
const a = hasard(5);
const axes = [0, 1, 2].map(() => Array.from({ length: 1024 }, () => a() - 0.5));
const el = [];
for (let f = 0; f < 3; f++) for (let i = 0; i < 60 + f * 20; i++)
  el.push({ uuid: `f${f}-${i}`, titre: `Famille ${f}, n° ${i}`, t: Date.UTC(2025, f, 1 + (i % 28)), v: axes[f].map(x => x + (a() - 0.5) * 0.4) });
const r = await debroussailler(el, { k: 3 });
assert.equal(r.k, 3);
assert.deepEqual(r.groupes.map(g => g.taille), [100, 80, 60], 'numérotés du plus gros au plus petit');
for (const g of r.groupes) {
  const familles = new Set(el.filter(e => r.membres[e.uuid][0] === g.n).map(e => e.uuid[1]));
  assert.equal(familles.size, 1, 'une famille par groupe');
  assert.equal(g.titres.length, 12);
}
assert.ok(r.groupes[0].debut <= r.groupes[0].fin);
assert.equal(nombreDeDepart(8484), 13); assert.equal(nombreDeDepart(100), 5); assert.equal(nombreDeDepart(1e6), 20);

// l'ordre : de gauche à droite, des groupes réunis partagent une place
const pl = places([3, [1, 2]]);
assert.equal(pl.n, 2); assert.equal(pl.place.get(3), 0); assert.equal(pl.place.get(1), 1); assert.equal(pl.place.get(2), 1);
assert.equal(placeDe([3, 1, 0.8, 0.5], pl), 0, 'nettement chez soi');
assert.equal(placeDe([3, 1, 0.6, 0.6], pl), 0.5, 'à cheval : à mi-chemin');
assert.equal(placeDe([4, 1, 0.6, 0.6], pl), null, 'groupe non placé');
const G = [{ n: 1 }, { n: 2 }, { n: 3 }];
assert.deepEqual(verifierOrdre({ ordre: ['3', [1, 2], 9, 3], noms: { 3: 'Le corps', 9: 'x' } }, G), { ordre: [3, [1, 2]], noms: { 3: 'Le corps' } });
assert.match(verifierOrdre({ ordre: [] }, G).erreur, /ordre/);
assert.match(verifierOrdre({ ordre: [7] }, G).erreur, /aucun/);

// ── l'entrevue, avec une fausse IA ──
const stockage = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
const st = stockage(); st.setItem(CLES.cleIA, 'sk-or-v1-essai');
const reponses = [
  '{"1": "Santé et corps", "2": "Astrologie", "3": "Programmation"}',
  'Le corps en fondement, la programmation en ouverture. Et l\'astrologie, plutôt un point de départ ou d\'arrivée pour toi ?',
  'Je place donc :\nACTION ordonnerGroupes {"ordre": [1, 2, 3], "noms": {"1": "Le corps"}}',
];
const appels = [];
const f = async (url, init) => { appels.push(JSON.parse(init.body)); return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: reponses.shift() } }] }) }; };
let stockeGroupes = { k: 3, groupes: r.groupes.map(g => ({ ...g })), membres: r.membres, ordre: null };
const ev = [];
const arrets = ['flora:message', 'flora:proposition', 'flora:groupes', 'flora:executer'].map(t => ecouter(t, d => ev.push({ t, ...d })));
const c = demarrerCerveau({ stockage: st, fetch: f, lireGroupes: async () => stockeGroupes, ecrireGroupes: async g => { stockeGroupes = g; } });
emettre('flora:entrevue', { groupes: r.groupes, total: 240 });
await c.attendre();
assert.match(appels[0].messages[0].content, /nom court/, 'd\'abord nommer');
const ouverture = ev.filter(e => e.t === 'flora:message').at(-1).texte;
assert.match(ouverture, /240 conversations/); assert.match(ouverture, /3 grands groupes/);
assert.match(ouverture, /1\. \*\*Santé et corps\*\*/); assert.match(ouverture, /comment tu les organises/);
assert.equal(stockeGroupes.groupes[1].nom, 'Astrologie', 'les noms gardés avec les groupes');
assert.ok(c.entrevue().actif);
emettre('flora:dire', { texte: 'Le corps c\'est mon fondement, la programmation c\'est l\'ouverture' });
await c.attendre();
const sys = appels[1].messages[0].content;
assert.match(sys, /entrevue d'accueil/); assert.match(sys, /2\. Astrologie/); assert.match(sys, /moi \/ autrui/); assert.match(sys, /N'invente jamais l'ordre/);
assert.equal(ev.filter(e => e.t === 'flora:proposition').length, 0);
emettre('flora:dire', { texte: 'L\'astrologie au milieu' });
await c.attendre();
const [p] = ev.filter(e => e.t === 'flora:proposition');
assert.equal(p.action, 'ordonnerGroupes');
assert.match(p.resume, /Le corps · Astrologie · Programmation/);
emettre('flora:reponse', { id: p.id, choix: 'accepte' });
await new Promise(r => setTimeout(r, 20));
assert.deepEqual(stockeGroupes.ordre, [1, 2, 3], 'ordre gardé');
assert.equal(stockeGroupes.groupes[0].nom, 'Le corps', 'renommé');
assert.ok(ev.some(e => e.t === 'flora:groupes'), 'l\'espace est prévenu');
assert.equal(ev.filter(e => e.t === 'flora:executer').length, 0, 'pas par l\'espace');
assert.equal(c.entrevue().actif, false, 'entrevue finie');
assert.equal(c.etat(), 'repos');
c.arreter(); arrets.forEach(x => x());
console.log('groupes et entrevue : ok');
