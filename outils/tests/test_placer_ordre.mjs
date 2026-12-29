// node outils/tests/test_placer_ordre.mjs — des cartes et des thèmes inventés
import assert from 'node:assert/strict';
const O = await import('../../docs/app/placer-ordre.js');
let g = 7; const al = () => (g = (g * 16807) % 2147483647) / 2147483647, no = () => Math.sqrt(-2 * Math.log(al())) * Math.cos(2 * Math.PI * al());
const D = 256, vec = () => Float32Array.from({ length: D }, no), commun = { video: vec(), note: vec() }, T = ['Jardinage', 'Violon', 'Marées', 'Échecs', 'Pain'], base = T.map(vec);
const de = (k, s, f = 1.6) => { const v = vec(); for (let i = 0; i < D; i++) v[i] += 2 * commun[s][i] + (k >= 0 ? f * base[k][i] : 0); return v; };
const cartes = [], vrai = new Map();
for (let n = 0; n < 600; n++) { const k = n % 6 < 5 ? n % 6 : -1, s = n % 2 ? 'video' : 'note', id = 'c' + n; cartes.push({ id, sorte: s, v: de(k, s) }); vrai.set(id, k); }
cartes.push({ id: 'photo', sorte: 'photo' });
const themes = T.map((theme, k) => { const v = vec(); for (let i = 0; i < D; i++) v[i] = 1.2 * base[k][i] + 0.8 * v[i]; return { theme, v, l: 1, pour: [], contre: [] }; });

const j = O.juger(cartes, themes, {});
const nettes = [...j].filter(([, x]) => x.e === 'nette');
const connues = nettes.filter(([id]) => vrai.get(id) >= 0), justes = connues.filter(([id, x]) => vrai.get(id) === x.t).length;
assert.ok(connues.length > 300 && justes / connues.length > 0.97, `${justes}/${connues.length}`);
assert.ok([...j].filter(([id, x]) => vrai.get(id) === -1 && x.e === 'nette').length < 25, 'sans thème : elle s\'abstient presque toujours');
assert.equal(j.get('photo').e, 'sans');
// ses gestes l'emportent, et apprennent
const dit = O.juger(cartes, themes.map((t, k) => k === 1 ? { ...t, pour: ['c0'], contre: ['c1'] } : t), {});
assert.deepEqual([dit.get('c0').e, dit.get('c0').t], ['dite', 1]);
assert.notEqual(dit.get('c1').t, 1, 'un non ne revient pas');
const sansNom = O.juger(cartes, themes.map((t, k) => ({ ...t, v: null, pour: k ? [] : ['c0', 'c6', 'c12', 'c18'] })), {});
assert.ok([...sansNom].filter(([id, x]) => x.e === 'nette' && vrai.get(id) === 0).length > 60, 'ses cartes suffisent, sans le sens du nom');

// l'ordre est le sien : les zones de gauche à droite, à part tout au bout après un vide
const e = O.etendre(j, themes);
const moy = k => { const l = nettes.filter(([, x]) => x.t === k).map(([id]) => e.x.get(id)); return l.reduce((a, b) => a + b, 0) / l.length; };
for (let k = 1; k < 5; k++) assert.ok(moy(k) > moy(k - 1), 'dans l\'ordre de la personne');
const dehors = [...j].filter(([, x]) => !['nette', 'dite'].includes(x.e)).map(([id]) => e.x.get(id)), der = Math.max(...nettes.map(([id]) => e.x.get(id)));
assert.ok(Math.min(...dehors) > der + 5, 'à part');
assert.equal(e.x.size, cartes.length);
// l'ordre inverse : les mêmes cartes, de l'autre côté
const inv = [...themes].reverse(), ei = O.etendre(O.juger(cartes, inv, {}), inv);
assert.ok(ei.zones[0].theme === 'Pain' && ei.zones[0].g < ei.zones[4].g);
// un jardin large, et un jardin vide, gardent leur place
const v = O.etendre(j, themes.map((t, k) => k === 2 ? { ...t, l: 3 } : t));
assert.ok(v.zones[2].l > 2.5 * v.zones[1].l);

// ce qui est relié reste d'un seul tenant ; ce qui a été déplacé à la main ne bouge pas
const ou = new Map(cartes.map((c, i) => [c.id, i % 50]));
const t = O.tenir({ juges: j, zones: e.zones, couloir: id => ou.get(id), maillages: [['c0', 'c6', 'c12'], ['c1', 'c7'], ['c2', 'absente']], mains: new Set(['c1', 'c40']) });
assert.equal(t.get('c6') - t.get('c0'), 6); assert.equal(t.get('c12') - t.get('c6'), 6);
assert.ok(Math.abs(t.get('c6') - (e.zones[0].g + e.zones[0].l / 2)) <= 1);
assert.deepEqual([t.get('c1'), t.get('c7'), t.get('c40')], [1, 7, 40]);
assert.ok(!t.has('c2'));

const c = O.compter(j, { tenues: new Set(t.keys()), themes });
assert.equal(c.toi + c.flora + c.disputee + c.part + c.sans, c.total); assert.equal(c.total, 601);
assert.match(O.direCompte(c), /^\*\*601 cartes, dans ton ordre\.\*\*/);
// d'où vient l'ordre : le plus récent
const ph = { t: 5, themes: [{ theme: 'A' }, { theme: 'B' }] }, ja = { t: 9, jardins: [{ nom: 'C', l: 2 }, { nom: '', l: 1 }, { nom: 'D', l: 1 }] };
assert.equal(O.ordreDe({ phrase: ph, jardins: ja }).source, 'jardins'); assert.equal(O.ordreDe({ phrase: { ...ph, t: 10 }, jardins: ja }).source, 'phrase');
assert.equal(O.ordreDe({}), null); assert.equal(O.ordreDe({ jardins: ja }).themes[1].theme, '');
for (const s of ['place mes cartes dans mon ordre', 'Flora, range tout selon ma phrase', 'mets les cartes dans l\'ordre de mes jardins']) assert.ok(O.demande(s), s);
for (const s of ['range mes cartes', 'place cette carte ici', 'mets le violon à gauche du jardinage']) assert.ok(!O.demande(s), s);
console.log('placer dans l\'ordre de la personne : tout passe');
