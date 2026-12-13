// node outils/tests/test_envol.mjs
// Le vol de Flora : hauteur, place de la carte plongée, arc, bords, voisines (envol.js).
import assert from 'node:assert/strict';
import { VOL, partBornee, distancePour, placeVerticale, vueSur, bosseEntre, arc, dureeArc, bordSous, voisine, partApresPincement } from '../../docs/app/envol.js';

const W = 384, Hs = 832;   // un téléphone en portrait (pixels CSS)
const TAN = Math.tan(25 * Math.PI / 180);   // champ de 50°
const H = 0.8;
const pres = (a, b, e = 1e-9) => Math.abs(a - b) <= e;

// la hauteur du vol, bornée ; sans valeur gardée : celle du départ
assert.equal(partBornee(NaN), VOL.part);
assert.equal(partBornee(0), VOL.part);
assert.equal(partBornee(5), VOL.partMax);
assert.equal(partBornee(0.001), VOL.partMin);
assert.equal(partBornee(0.4), 0.4);

// la carte occupe bien la part f de la hauteur de l'écran (vue de face)
for (const f of [0.1, 0.65, 1]) {
  const d = distancePour(H, f, TAN);
  assert.ok(pres(H / (2 * d * TAN), f), `part ${f}`);
}
assert.ok(distancePour(H * 2, 0.5, TAN) > distancePour(H, 0.5, TAN), 'une carte avancée (plus grande) : plus haut');

// la carte plongée va où Flora n'est pas, sans sortir de l'écran
let v = placeVerticale(700, Hs, 0.65);
assert.ok(v < 0.5 && v - 0.65 / 2 >= 0, `Flora en bas, la carte en haut : ${v}`);
assert.ok(v + 0.65 / 2 < (700 - 34) / Hs + 0.05, 'au-dessus de la tête');
v = placeVerticale(120, Hs, 0.65);
assert.ok(v > 0.5 && v + 0.65 / 2 <= 1, `Flora en haut, la carte en bas : ${v}`);
v = placeVerticale(700, Hs, 0.2);
assert.ok(v < 0.5 && v > 0.2, 'petite : au milieu de la partie libre');
v = placeVerticale(700, Hs, 1.2);
assert.equal(v, 0.5, 'plus grande que l\'écran : au milieu');

// la vue : la carte au milieu en X, à la hauteur v
const c = { x: 3, y: 100, z: 1.5, h: H };
const b = vueSur(c, 0.65, 0.375, TAN, 0);
assert.equal(b.x, 3); assert.equal(b.z, 1.5); assert.equal(b.incl, 0);
assert.ok(pres(b.dist, distancePour(H, 0.65, TAN)));
// la carte paraît à 0,375 de la hauteur depuis le haut : y au-dessus du point regardé
const vEcran = 0.5 - (c.y - b.y) / (2 * b.dist * TAN);
assert.ok(pres(vEcran, 0.375, 1e-12), `${vEcran}`);
assert.equal(vueSur(c, 0.65, 0.375, TAN, Math.PI).tour, Math.PI, 'de dos, on reste de dos');

// l'arc : part de a, arrive en b, monte toujours un peu au milieu
const a = { x: 0, y: 0, z: 0, dist: 400, incl: 0.6, tour: 0 };
const o = { tan: TAN, ex: 1 };
const debut = arc(a, b, 0, o), fin = arc(a, b, 1, o);
for (const k of ['x', 'y', 'z', 'incl', 'tour']) { assert.ok(pres(debut[k], a[k]), k); assert.ok(pres(fin[k], b[k]), k); }
assert.ok(pres(debut.dist, a.dist, 1e-6) && pres(fin.dist, b.dist, 1e-9));
// au début, la caméra monte (la distance grandit) avant de descendre
assert.ok(arc(a, b, 0.12, o).dist > a.dist, 'monte un peu d\'abord');
// elle glisse avant de descendre : au milieu, elle a fait plus de chemin de côté qu'en hauteur
const m = arc(a, b, 0.5, o);
const glisse = Math.hypot(m.x - a.x, m.y - a.y) / Math.hypot(b.x - a.x, b.y - a.y);
const descend = (Math.log(a.dist) - Math.log(m.dist)) / (Math.log(a.dist) - Math.log(b.dist));
assert.ok(glisse > descend, `glisse ${glisse}, descend ${descend}`);
// la bosse : au moins le minimum, plus si départ et arrivée sont loin l'un de l'autre
assert.ok(pres(bosseEntre(a, b, o), VOL.bosse));
const loin = { ...b, x: 5000 };
assert.ok(bosseEntre(b, loin, o) > 2, 'très loin : on monte pour voir les deux');
assert.ok(bosseEntre(b, { ...b, x: b.x + 0.5 }, { ...o, bosse: VOL.bosseSaut }) === VOL.bosseSaut, 'un saut : une petite bosse');
// revenir par le même arc : arc(a, b, 1 − u) repasse par les mêmes vues
// (au retour, à l'avancée w, la vue est celle de l'aller à 1 − w)
const retour = w => arc(a, b, 1 - w, o);
for (const u of [0.1, 0.33, 0.8]) {
  const aller = arc(a, b, u, o), r = retour(1 - u);
  for (const k of Object.keys(aller)) assert.ok(pres(aller[k], r[k], 1e-9), k);
}
assert.ok(pres(retour(0).dist, b.dist) && pres(retour(1).dist, a.dist, 1e-6), 'du plongé au départ');
assert.ok(retour(0.88).dist > a.dist, 'en arrivant au départ, il redescend un peu (la bosse, à rebours)');
// les durées
const d1 = dureeArc(a, b, o), d2 = dureeArc(b, { ...b, x: b.x + 0.5 }, { ...o, saut: true, bosse: VOL.bosseSaut });
assert.ok(d1 >= 1.1 && d1 <= 3.6, `plonger ${d1}`);
assert.ok(d2 >= 0.7 && d2 < d1, `sauter ${d2}`);

// les bords, et pas les coins
assert.equal(bordSous(20, 400, W, Hs), 'gauche');
assert.equal(bordSous(W - 20, 400, W, Hs), 'droite');
assert.equal(bordSous(200, 20, W, Hs), 'haut');
assert.equal(bordSous(200, Hs - 20, W, Hs), 'bas');
assert.equal(bordSous(200, 400, W, Hs), null);
assert.equal(bordSous(20, 20, W, Hs), null, 'coin');
assert.equal(bordSous(W - 30, Hs - 60, W, Hs), null, 'coin');

// les voisines : une grille de cartes (colonnes en X, heures en Y), plus une carte de travers
const xs = [], ys = [];
for (let col = 0; col < 5; col++) for (let lig = 0; lig < 6; lig++) { xs.push(col * 0.5); ys.push(lig * 1); }
xs.push(0.8); ys.push(2.05);   // presque à droite de (col 1, lig 2), un peu au-dessus
const n = xs.length, ordre = [...Array(n).keys()].sort((p, q) => ys[p] - ys[q]);
const cartes = { x: Float64Array.from(xs), y: Float64Array.from(ys), ordre };
const idx = (col, lig) => col * 6 + lig;
const i0 = idx(1, 2);
assert.equal(voisine(i0, 'haut', cartes), idx(1, 3), 'en haut : plus ancienne, même colonne');
assert.equal(voisine(i0, 'bas', cartes), idx(1, 1), 'en bas : plus récente');
assert.equal(voisine(i0, 'gauche', cartes), idx(0, 2));
assert.equal(voisine(i0, 'droite', cartes), n - 1, 'à droite : la plus proche, même un peu de travers');
assert.equal(voisine(i0, 'droite', cartes, j => j === n - 1), idx(2, 2), 'sans elle : la colonne suivante');
assert.equal(voisine(idx(0, 2), 'gauche', cartes), -1, 'rien à gauche');
assert.equal(voisine(idx(1, 5), 'haut', cartes), -1, 'rien de plus ancien');
assert.equal(voisine(idx(4, 0), 'droite', cartes), -1);
// loin : la fenêtre de recherche s'élargit jusqu'à la trouver
const xs2 = Float64Array.from([0, 0, 0.1]), ys2 = Float64Array.from([0, 900, -3]);
assert.equal(voisine(0, 'haut', { x: xs2, y: ys2, ordre: [2, 0, 1] }), 1, 'très loin dans le passé');
// une carte hors du cône n'est pas une voisine de côté
const xs3 = Float64Array.from([0, 0.2]), ys3 = Float64Array.from([0, 3]);
assert.equal(voisine(0, 'droite', { x: xs3, y: ys3, ordre: [0, 1] }), -1, 'au-dessus, pas à droite');

// le manche à balai : écarter les doigts agrandit la carte (on vole plus bas)
assert.ok(partApresPincement(0.5, 100, 200) === 1);
assert.ok(pres(partApresPincement(0.5, 200, 100), 0.25));
assert.equal(partApresPincement(0.5, 0, 100), 0.5);
assert.equal(partApresPincement(1, 100, 400), VOL.partMax, 'borné');

console.log('envol : hauteur, place, arc qui monte puis descend, retour par le même chemin, bords, voisines, manche à balai : bon');
