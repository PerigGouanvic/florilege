// node outils/tests/test_ranger.mjs
// Ranger avec Flora : la demande, les amas, les maillages, les voisines directes, l'accroche.
import assert from 'node:assert/strict';
import { sorteDuMot, choisir, amasDe, maillages, relieesA, voisinesDirectes, accroche, couloirCible, PROLONGE } from '../../docs/app/ranger.js';

// la sorte dite par l'IA
assert.equal(sorteDuMot('tiktok'), 'vidéo TikTok');
assert.equal(sorteDuMot('vidéos TikTok'), 'vidéo TikTok');
assert.equal(sorteDuMot('conversations'), 'conversation');
assert.equal(sorteDuMot('note'), 'note');
assert.equal(sorteDuMot('agenda'), 'agenda');
assert.equal(sorteDuMot('n\'importe quoi'), null);

// des vecteurs inventés : deux sujets, chacun autour d'une direction
const norme = v => { const n = Math.hypot(...v); return Float32Array.from(v.map(x => x / n)); };
const bruit = (k, j) => Math.sin(k * 12.9898 + j * 78.233) * 0.08;
const autour = (axe, k) => norme(Array.from({ length: 8 }, (_, j) => (j === axe ? 1 : 0) + bruit(k, j)));
const el = (k, axe, genre, t) => ({ cle: 'e' + k, v: autour(axe, k), cartes: [{ i: k, lien: 'l' + k, t, genre }] });
const tous = [
  ...Array.from({ length: 8 }, (_, k) => el(k, 0, 'vidéo TikTok', 1000 + k)),
  ...Array.from({ length: 8 }, (_, k) => el(10 + k, 1, 'vidéo TikTok', 1000 + k)),
  el(30, 0, 'note', 1005), el(31, 0, 'vidéo TikTok', 50),
];
// sorte et période
const tik = choisir(tous, { sortes: ['vidéo TikTok'], debut: 900, fin: 2000 });
assert.equal(tik.length, 16, 'la note et la vieille vidéo restent dehors');
// déjà maillées : dehors
assert.equal(choisir(tous, { sortes: ['vidéo TikTok'], debut: 900, exclure: new Set(['l0', 'l1']) }).length, 14);
// le sujet : seulement ce qui en a le sens
const sujet = choisir(tous, { debut: 900, q: autour(1, 99) });
assert.ok(sujet.length >= 8 && sujet.every(e => e.v[1] > 0.5), 'le sens du sujet');

// deux sujets → deux amas
const { amas } = amasDe(tik);
assert.ok(amas.length >= 2, 'au moins deux amas');
for (const a of amas) assert.equal(new Set(a.map(e => e.v[0] > 0.5)).size, 1, 'un sujet par amas');
assert.equal(amasDe(tik.slice(0, 3)).amas.length, 1, 'peu de cartes : un seul amas');

// les maillages : les composantes des liens
const ls = [{ a: 'A', b: 'B' }, { a: 'B', b: 'C' }, { a: 'X', b: 'Y' }];
const m = maillages(ls);
assert.equal(m.membres.length, 2);
assert.equal(m.de.get('A'), m.de.get('C'));
assert.notEqual(m.de.get('A'), m.de.get('X'));
assert.deepEqual(relieesA('C', ls).sort(), ['A', 'B', 'C']);
assert.deepEqual(relieesA('Z', ls), ['Z'], 'une carte sans lien : elle seule');

// voisines directes : un quadrillage 3 × 3 se lie en rangées et colonnes, pas en diagonale,
// et la première rangée ne touche la troisième que par la deuxième
const grille = [];
for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) grille.push({ k: `${r}${c}`, x: c, y: r });
const vd = voisinesDirectes(grille).map(([a, b]) => [a, b].sort().join('-')).sort();
assert.equal(vd.length, 12, '6 en rangées, 6 en colonnes');
assert.ok(!vd.includes('00-11') && !vd.includes('00-20'), 'ni diagonale ni saut');
// seulement celles qui touchent l'amas (les cartes d'un maillage voisin ne se relient pas entre elles)
const sel = voisinesDirectes(grille, { seulement: k => k[0] === '0' });
assert.ok(sel.every(([a, b]) => a[0] === '0' || b[0] === '0'));

// l'accroche
const pts = (axe, ks) => ks.map(k => ({ lien: 'p' + axe + k, v: autour(axe, k) }));
const am = pts(0, [1, 2, 3, 4]);
const pres = pts(0, [5, 6, 7]), loin = pts(1, [5, 6, 7]);
assert.equal(accroche(am, []).sorte, 'nouveau');
assert.equal(accroche(am, [loin]).sorte, 'nouveau', 'rien de semblable');
const p = accroche(am, [loin, pres]);
assert.equal(p.sorte, 'prolongement'); assert.deepEqual(p.avec, [1]);
assert.ok(p.q[0].q >= PROLONGE);
// à mi-chemin des deux sujets : une branche, avec deux liens par le sens
const mi = k => norme(Array.from({ length: 8 }, (_, j) => (j === 0 ? 1 : j === 2 ? 0.55 : 0) + bruit(k, j)));
const b = accroche(am, [[0, 1, 2].map(k => ({ lien: 'm' + k, v: mi(40 + k) }))]);
assert.equal(b.sorte, 'branche', `branche (q ${b.q[0].q})`);
assert.equal(b.liens.length, 2);
assert.ok(b.liens.every(([a, x]) => a.startsWith('p0') && x.startsWith('m')));
// deux maillages semblables : l'union, des liens vers chacun
const u = accroche(am, [pts(0, [5, 6]), pts(0, [8, 9])]);
assert.equal(u.sorte, 'union');
assert.equal(new Set(u.liens.map(([, x]) => x.slice(0, 2))).size, 1);
assert.equal(u.liens.length, 4);

// le couloir où l'amas se resserre
const mailles = [[10, 11, 12], [20, 21]];
assert.equal(couloirCible({ sorte: 'nouveau' }, [3, 4, 9], mailles), 4, 'nouveau : là où sont ses cartes');
assert.equal(couloirCible({ sorte: 'prolongement', avec: [0] }, [3, 4], mailles), 11);
assert.equal(couloirCible({ sorte: 'branche', avec: [0] }, [3, 4], mailles), 7, 'à gauche, du côté de ses cartes');
assert.equal(couloirCible({ sorte: 'branche', avec: [0] }, [30], mailles), 15, 'à droite');
assert.equal(couloirCible({ sorte: 'union', avec: [0, 1] }, [3], mailles), 16);
console.log('ranger : ok');
