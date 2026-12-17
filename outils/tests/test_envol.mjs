// node outils/tests/test_envol.mjs
// Le vol de Flora : hauteur, place de la carte plongée, arc, bords, voisines (envol.js).
import assert from 'node:assert/strict';
import { VOL, partBornee, distancePour, placeVerticale, vueSur, arc, dureeArc, vueRetour, vitesseHorsZone, placeHorsBande, bordSous, voisine, partApresPincement } from '../../docs/app/envol.js';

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
for (const f of [0.1, 0.65, 0.85]) {   // 0,85 : la plus grande (VOL.partMax, la porte)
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
v = placeVerticale(700, Hs, 1.2);   // bornée à la plus grande (0,85, la porte) : elle reste dans l'écran
assert.ok(v - 0.85 / 2 >= -0.03 && v + 0.85 / 2 <= 1.03, `la plus grande reste dans l'écran : ${v}`);

// la vue : la carte au milieu en X, à la hauteur v
const c = { x: 3, y: 100, z: 1.5, h: H };
const b = vueSur(c, 0.65, 0.375, TAN, 0);
assert.equal(b.x, 3); assert.equal(b.z, 1.5); assert.equal(b.incl, 0);
assert.ok(pres(b.dist, distancePour(H, 0.65, TAN)));
// la carte paraît à 0,375 de la hauteur depuis le haut : y au-dessus du point regardé
const vEcran = 0.5 - (c.y - b.y) / (2 * b.dist * TAN);
assert.ok(pres(vEcran, 0.375, 1e-12), `${vEcran}`);
assert.equal(vueSur(c, 0.65, 0.375, TAN, Math.PI).tour, Math.PI, 'de dos, on reste de dos');
// inclinée : l'inclinaison reste, la distance aussi ; la carte est bien à la part v de l'écran
for (const incl of [0.6, 1.25]) {
  for (const vv of [0.3, 0.5, 0.7]) {
    const bi = vueSur(c, 0.65, vv, TAN, 0, incl);
    assert.equal(bi.incl, incl);
    assert.ok(pres(bi.dist, b.dist), 'la distance de face');
    const dl = c.y - bi.y, Y = dl * Math.cos(incl) / ((dl * Math.sin(incl) + bi.dist) * TAN);
    assert.ok(pres(0.5 - Y / 2, vv, 1e-12), `inclinée ${incl}, à ${vv} : ${0.5 - Y / 2}`);
  }
}
// inclinée, l'image descend (la contre-plongée) : la carte reste à la part v de l'écran
{
  const incl = 0.6, o = 0.28, bi = vueSur(c, 0.65, 0.3, TAN, 0, incl, o);
  const dl = c.y - bi.y, Y = dl * Math.cos(incl) / ((dl * Math.sin(incl) + bi.dist) * TAN);
  assert.ok(pres(0.5 - Y / 2 + o, 0.3, 1e-12), 'avec le décalage');
}
// de face, la même chose qu'avant
assert.ok(pres(vueSur(c, 0.65, 0.375, TAN, 0, 0).y, b.y));

// le chemin : part de a, arrive en b, d'un seul mouvement
const a = { x: 0, y: 0, z: 0, dist: 400, incl: 0.6, tour: 0 };
const o = { tan: TAN, ex: 1 };
const debut = arc(a, b, 0, c), fin = arc(a, b, 1, c);
for (const k of ['x', 'y', 'z', 'incl', 'tour', 'dist']) { assert.ok(pres(debut[k], a[k], 1e-9), k); assert.ok(pres(fin[k], b[k], 1e-9), k); }
// pas de recul : la caméra ne fait que descendre, sans à-coup à l'arrivée
let dAvant = a.dist;
for (let k = 1; k <= 40; k++) {
  const m = arc(a, b, k / 40, c);
  assert.ok(m.dist <= dAvant + 1e-12, `descend toujours (${k})`);
  dAvant = m.dist;
}
// la carte glisse en ligne droite à l'écran, de là où elle est jusqu'à sa place
const surEcran = v => [(c.x - v.x) / v.dist, (c.y - v.y) / v.dist];
const [x0, y0] = surEcran(a), [x1, y1] = surEcran(b);
for (const u of [0.2, 0.5, 0.9]) {
  const [xu, yu] = surEcran(arc(a, b, u, c));
  assert.ok(pres((xu - x0) * (y1 - y0) - (yu - y0) * (x1 - x0), 0, 1e-12), `en ligne droite à ${u}`);
}
// le retour : au-dessus de l'arrivée, à la hauteur de départ ; droit vers le haut
const r = vueRetour(a, b);
assert.equal(r.x, b.x); assert.equal(r.y, b.y); assert.equal(r.dist, a.dist); assert.equal(r.z, a.z); assert.equal(r.incl, a.incl);
for (const u of [0.1, 0.5, 0.9]) {
  const m = arc(b, r, u);
  assert.ok(pres(m.x, b.x) && pres(m.y, b.y), 'droit au-dessus');
  assert.ok(m.dist > b.dist && m.dist < a.dist);
}
// les durées
const d1 = dureeArc(a, b, o, c), d2 = dureeArc(b, { ...b, x: b.x + 0.5 }, { ...o, saut: true }, { x: b.x + 0.5, y: c.y });
assert.ok(d1 >= 0.9 && d1 <= 3, `plonger ${d1}`);
assert.ok(d2 >= 0.6 && d2 < d1, `sauter ${d2}`);
assert.ok(dureeArc(b, r, o) > 0.9, 'remonter');

// portée : la zone du milieu, où la vue ne bouge pas ; au-delà, de plus en plus vite
assert.equal(vitesseHorsZone(W / 2, W), 0);
assert.equal(vitesseHorsZone(W / 2 + VOL.zone * W - 1, W), 0, 'dans la zone');
assert.equal(vitesseHorsZone(W / 2 - VOL.zone * W + 1, W), 0, 'dans la zone, à gauche');
const v1 = vitesseHorsZone(W / 2 + VOL.zone * W + 10, W), v2 = vitesseHorsZone(W - VOL.teteBord, W);
assert.ok(v1 > 0 && v1 < 0.05, `doucement d'abord : ${v1}`);
assert.ok(pres(v2, VOL.vitesseZone), 'au plus près du bord : la plus grande vitesse');
assert.ok(pres(vitesseHorsZone(VOL.teteBord, W), -VOL.vitesseZone), 'vers la gauche');
assert.equal(vitesseHorsZone(W + 50, W), VOL.vitesseZone, 'bornée');
// la carte portée se montre hors de la bande de Flora et de son image
let pl = placeHorsBande(520, 740, Hs, 0.65);
assert.ok(pl.v < 0.5 && pl.f <= 0.65, `au-dessus : ${JSON.stringify(pl)}`);
assert.ok((pl.v + pl.f / 2) * Hs <= 520 && (pl.v - pl.f / 2) * Hs >= 0, 'elle tient au-dessus de la bande');
pl = placeHorsBande(520, 740, Hs, 0.2);
assert.ok(pres(pl.f, 0.2), 'petite : sa hauteur du vol');
pl = placeHorsBande(60, 300, Hs, 0.65);
assert.ok(pl.v > 0.5 && (pl.v - pl.f / 2) * Hs >= 300 && (pl.v + pl.f / 2) * Hs <= Hs, `en dessous : ${JSON.stringify(pl)}`);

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
assert.ok(partApresPincement(0.4, 100, 200) === 0.8);
assert.ok(pres(partApresPincement(0.5, 200, 100), 0.25));
assert.equal(partApresPincement(0.5, 0, 100), 0.5);
assert.equal(partApresPincement(1, 100, 400), VOL.partMax, 'borné');

console.log('envol : hauteur, place, chemin sans recul, retour au-dessus de l\'arrivée, bords, voisines, manche à balai : bon');
