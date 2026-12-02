// node outils/tests/test_plis.mjs
import assert from 'node:assert/strict';
import { plier, deplier, ajouter, part, ecart, angleDeLEcart, ANGLE_MAX } from '../../docs/app/plis.js';

const proche = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);
const r = () => ({ y: 0, dz: 0, incl: 0 });

// La forme : à plat, l'écart est toute la longueur ; il décroît avec l'angle
// (fonction de Bessel J0) jusqu'à presque rien.
proche(ecart(0), 1, 1e-6);
assert.ok(ecart(0.3) > ecart(0.6) && ecart(0.6) > ecart(0.9));
assert.ok(ecart(ANGLE_MAX) < 0.12);
for (const g of [0.9, 0.5, 0.1]) proche(ecart(angleDeLEcart(g)), g, 1e-4);

// Sans pli : rien ne bouge.
{ const o = plier([], 0, 42, r()); proche(o.y, 42); proche(o.dz, 0); proche(o.incl, 0); }

// Un pli à plat : rien ne bouge non plus.
{
  const plis = [{ ya: 10, yb: 30, xc: 0, w: 5, angle: 0 }];
  for (const y of [0, 10, 15, 20, 30, 50]) { const o = plier(plis, 0, y, r()); proche(o.y, y, 1e-4); proche(o.dz, 0); }
}

// Un pli presque fermé, au centre : les lèvres se rejoignent, l'aval glisse
// de presque toute la longueur, le milieu de la boucle est au fond.
{
  const A = ANGLE_MAX, plis = [{ ya: 10, yb: 30, xc: 0, w: 5, angle: A }];
  // un seul pli, sans retour sur lui-même : Y croît partout le long du tissu
  { let av = -1; for (let y = 10; y <= 30; y += 0.05) { const o = plier(plis, 0, y, r()).y; assert.ok(o >= av - 1e-6); av = o; } }
  const g = ecart(A);
  proche(plier(plis, 0, 5, r()).y, 5);
  proche(plier(plis, 0, 10, r()).y, 10);
  proche(plier(plis, 0, 30, r()).y, 10 + 20 * g, 1e-4);
  proche(plier(plis, 0, 50, r()).y, 50 - 20 * (1 - g), 1e-4);
  const fond = plier(plis, 0, 20, r()).dz;
  for (const y of [11, 14, 17, 23, 26, 29]) assert.ok(plier(plis, 0, y, r()).dz > fond);
  proche(plier(plis, 0, 30, r()).dz, 0, 1e-3);   // on ressort à plat
  // sans angle vif : la direction du tissu varie doucement
  let avant = plier(plis, 0, 10, r()).incl;
  for (let y = 10.1; y <= 30; y += 0.1) { const i = plier(plis, 0, y, r()).incl; assert.ok(Math.abs(i - avant) < 0.7); avant = i; }
}

// Local en X : entier au centre, atténué à côté, nul au-delà de la demi-largeur.
{
  const plis = [{ ya: 10, yb: 30, xc: 0, w: 5, angle: 0.8 }];
  proche(part(plis[0], 0), 1); proche(part(plis[0], 5), 0); proche(part(plis[0], 9), 0);
  const centre = plier(plis, 0, 50, r()).y, cote = plier(plis, 3, 50, r()).y, loin = plier(plis, 8, 50, r()).y;
  assert.ok(centre < cote && cote < loin); proche(loin, 50);
}

// Hors des plis, l'ordre du temps est intact sur chaque colonne, et l'inverse retrouve le Y droit.
{
  let plis = ajouter([], { ya: 10, yb: 30, xc: 0, w: 5, angle: 0.95 });
  plis = ajouter(plis, { ya: 60, yb: 200, xc: 2, w: 8, angle: 0.5 });
  const dehors = y => !((y > 10 && y < 30) || (y > 60 && y < 200));
  for (const x of [-6, -2, 0, 1, 3, 7, 12]) {
    let avant = -Infinity;
    for (let y = 0; y < 260; y += 0.5) if (dehors(y)) { const o = plier(plis, x, y, r()).y; assert.ok(o >= avant - 1e-9); avant = o; }
    for (const y of [5, 45, 250]) proche(deplier(plis, x, plier(plis, x, y, r()).y), y, 1e-4);
  }
}

// Un nouveau pli remplace ceux qu'il chevauche.
{
  let plis = ajouter([], { ya: 10, yb: 30, xc: 0, w: 5, angle: 1 });
  plis = ajouter(plis, { ya: 40, yb: 50, xc: 0, w: 5, angle: 1 });
  plis = ajouter(plis, { ya: 25, yb: 45, xc: 0, w: 5, angle: 1 });
  assert.deepEqual(plis.map(p => p.ya), [25]);
}

// Deux plis du même intervalle, à des endroits éloignés : ils coexistent, chacun chez soi.
{
  let plis = ajouter([], { ya: 10, yb: 30, xc: 0, w: 5, angle: 0.9 });
  plis = ajouter(plis, { ya: 15, yb: 40, xc: 20, w: 5, angle: 0.9 });
  assert.equal(plis.length, 2);
  proche(plier(plis, 0, 50, r()).y, 50 - 20 * (1 - ecart(0.9)), 1e-4);
  proche(plier(plis, 20, 50, r()).y, 50 - 25 * (1 - ecart(0.9)), 1e-4);
  proche(plier(plis, 10, 50, r()).y, 50);
}

// L'étirement : la région s'élargit à plat, l'aval s'éloigne d'autant.
{
  const plis = [{ ya: 10, yb: 30, xc: 0, w: 5, angle: 0, etire: 2 }];
  proche(plier(plis, 0, 20, r()).y, 30); proche(plier(plis, 0, 20, r()).dz, 0);
  proche(plier(plis, 0, 50, r()).y, 70); proche(plier(plis, 9, 50, r()).y, 50);
  proche(deplier(plis, 0, 70), 50, 1e-6); proche(deplier(plis, 0, 30), 20, 1e-6);
}

console.log('plis : tout passe');
