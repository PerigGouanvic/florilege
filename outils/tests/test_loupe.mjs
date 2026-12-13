// node outils/tests/test_loupe.mjs
// La loupe de Flora : place, taille, grossissement (loupe.js).
import assert from 'node:assert/strict';
import { LOUPE, diametre, grossissementVoulu, adoucir, placer, source, dansLaLentille, touche } from '../../docs/app/loupe.js';

const W = 384, H = 832;   // un téléphone en portrait (S23 Ultra, pixels CSS)
const D = diametre(W, H);
assert.ok(D >= 150 && D <= 170, `diamètre ${D}`);
assert.equal(diametre(2000, 1200), LOUPE.max, 'borné sur un grand écran');
assert.equal(diametre(200, 200), LOUPE.min, 'borné sur un petit');

// le grossissement : la carte sous Flora paraît haute d'à peu près la moitié de la lentille
assert.ok(Math.abs(grossissementVoulu(8, D) * 8 - D * LOUPE.carte) < 1e-9, 'une carte de 8 px');
assert.equal(grossissementVoulu(0.1, D), LOUPE.zMax, 'minuscule : plafonné');
assert.equal(grossissementVoulu(400, D), LOUPE.zMin, 'déjà grande : pas de réduction');
assert.equal(grossissementVoulu(0, D), null, 'sans carte : rien de neuf');
assert.equal(grossissementVoulu(NaN, D), null);

// en douceur, sans dépasser, et dans le même temps de ×2 à ×4 que de ×8 à ×16
let z = 2;
for (let k = 0; k < 10; k++) { const z2 = adoucir(z, 4, 1 / 60); assert.ok(z2 > z && z2 < 4); z = z2; }
const a = Math.log(adoucir(2, 4, 0.05) / 2), b = Math.log(adoucir(8, 16, 0.05) / 8);
assert.ok(Math.abs(a - b) < 1e-12, 'en logarithme');
assert.equal(adoucir(3, null, 0.1), 3, 'sans voulu : inchangé');
assert.equal(adoucir(undefined, 5, 0.1), 5, 'la première fois : tout de suite');
assert.ok(Math.abs(adoucir(2, 4, 10) - 4) < 1e-6, 'au bout du compte : arrivé');

// au-dessus de la tête, hors du doigt
const R = D / 2;
let p = placer(200, 600, D, W, H);
assert.equal(p.cote, 'dessus');
assert.equal(p.cx, 200);
assert.ok(p.cy + R <= 600 - LOUPE.tete, 'la lentille ne couvre pas la tête');
// près du bord gauche : elle reste dans l'écran
p = placer(10, 600, D, W, H);
assert.ok(p.cx - R >= LOUPE.marge - 1e-9, `dans l'écran ${p.cx}`);
// près du haut : sur le côté où il y a de la place, toujours dans l'écran
p = placer(80, 120, D, W, H);
assert.equal(p.cote, 'droite');
assert.ok(p.cx - R >= 80 + LOUPE.tete - 1e-9, 'à droite de la tête');
p = placer(330, 60, D, W, H);
assert.equal(p.cote, 'gauche');
assert.ok(p.cx + R <= 330 - LOUPE.tete + 1e-9, 'à gauche de la tête');
for (const [x, y] of [[0, 0], [W, 0], [0, H], [W, H], [W / 2, H / 2]]) {
  const q = placer(x, y, D, W, H);
  assert.ok(q.cx - R >= LOUPE.marge - 1e-9 && q.cx + R <= W - LOUPE.marge + 1e-9, `x dans l'écran (${x}, ${y})`);
  assert.ok(q.cy - R >= LOUPE.marge - 1e-9 && q.cy + R <= H - LOUPE.marge + 1e-9, `y dans l'écran (${x}, ${y})`);
}

// ce que montre la lentille : un carré de côté D / z centré sur la tête
const s = source(100, 200, D, 4);
assert.ok(Math.abs(s.c - D / 4) < 1e-12 && Math.abs(s.x + s.c / 2 - 100) < 1e-12 && Math.abs(s.y + s.c / 2 - 200) < 1e-12);

// une carte sous la tête : au milieu de la lentille, grossie z fois
const carte = { x: 98, y: 196, w: 4.5, h: 8 };
const zz = grossissementVoulu(carte.h, D);
const l = dansLaLentille(carte, 100.25, 200, D, zz, 300, 400);
assert.ok(Math.abs(l.h - D * LOUPE.carte) < 1e-9, 'hauteur dans la lentille');
assert.ok(Math.abs(l.x + l.w / 2 - 300) < 1e-9 && Math.abs(l.y + l.h / 2 - 400) < 1e-9, 'au milieu');
assert.ok(l.u0 > 0 && l.u1 < 1 && l.v0 > 0 && l.v1 < 1 && l.u0 < l.u1 && l.v0 < l.v1, 'UV dans la lentille');
assert.ok(Math.abs((l.v0 + l.v1) / 2 - 0.5) < 1e-9, 'v vers le haut, centré');
// plus haute à l'écran = plus haute dans la lentille (v grandit vers le haut)
const haut = dansLaLentille({ ...carte, y: carte.y - 2 }, 100.25, 200, D, zz, 300, 400);
assert.ok(haut.v1 > l.v1);

// touche : dedans, au bord, dehors
assert.ok(touche(carte, 100, 200, D, zz));
assert.ok(touche({ x: s.x + s.c - 0.1, y: 200, w: 5, h: 5 }, 100, 200, D, 4));
assert.ok(!touche({ x: s.x + s.c + 0.1, y: 200, w: 5, h: 5 }, 100, 200, D, 4));
assert.ok(!touche({ x: 100, y: s.y - 6, w: 5, h: 5 }, 100, 200, D, 4));

console.log('loupe : ok');
