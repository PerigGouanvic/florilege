// node outils/tests/test_plis.mjs
import assert from 'node:assert/strict';
import { plier, deplier, ajouter, part, ANGLE_MAX } from '../../docs/app/plis.js';

const proche = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);
const r = () => ({ y: 0, dz: 0, incl: 0 });

// Sans pli : rien ne bouge.
{ const o = plier([], 0, 42, r()); proche(o.y, 42); proche(o.dz, 0); proche(o.incl, 0); }

// Un pli à plat (angle 0) : rien ne bouge non plus.
{
  const plis = [{ ya: 10, yb: 30, xc: 0, w: 5, angle: 0 }];
  for (const y of [0, 10, 15, 20, 30, 50]) { const o = plier(plis, 0, y, r()); proche(o.y, y); proche(o.dz, 0); }
}

// Un pli presque fermé, au centre : les lèvres se rejoignent, l'aval glisse de presque toute la longueur.
{
  const a = ANGLE_MAX, plis = [{ ya: 10, yb: 30, xc: 0, w: 5, angle: a }];
  const c = Math.cos(a);
  proche(plier(plis, 0, 5, r()).y, 5);                    // avant le pli : immobile
  proche(plier(plis, 0, 10, r()).y, 10);                  // lèvre du présent
  proche(plier(plis, 0, 30, r()).y, 10 + 20 * c);         // lèvre du passé, ramenée tout contre
  proche(plier(plis, 0, 50, r()).y, 50 - 20 * (1 - c));   // après le pli : glisse d'autant
  // le fond du pli, au milieu, est le plus profond : la moitié de la longueur
  proche(plier(plis, 0, 20, r()).dz, -10 * Math.sin(a));
  // pans inclinés en sens contraires
  assert.ok(plier(plis, 0, 15, r()).incl < 0 && plier(plis, 0, 25, r()).incl > 0);
}

// Local en X : entier au centre, atténué à côté, nul au-delà de la demi-largeur.
{
  const plis = [{ ya: 10, yb: 30, xc: 0, w: 5, angle: 1.2 }];
  proche(part(plis[0], 0), 1); proche(part(plis[0], 5), 0); proche(part(plis[0], 9), 0);
  const centre = plier(plis, 0, 50, r()).y, cote = plier(plis, 2.5, 50, r()).y, loin = plier(plis, 8, 50, r()).y;
  assert.ok(centre < cote && cote < loin); proche(loin, 50);
}

// L'ordre du temps ne change jamais, sur aucune colonne.
{
  let plis = ajouter([], { ya: 10, yb: 30, xc: 0, w: 5, angle: 1.4 });
  plis = ajouter(plis, { ya: 60, yb: 200, xc: 2, w: 8, angle: 1.0 });
  for (const x of [-6, -2, 0, 1, 3, 7, 12]) {
    let avant = -Infinity;
    for (let y = 0; y < 260; y += 0.5) { const o = plier(plis, x, y, r()).y; assert.ok(o >= avant - 1e-9); avant = o; }
  }
  // et l'inverse retrouve le Y droit, hors du fond des plis
  for (const x of [-3, 0, 2]) for (const y of [5, 12, 45, 70, 150, 250]) proche(deplier(plis, x, plier(plis, x, y, r()).y), y, 1e-4);
}

// Un nouveau pli remplace ceux qu'il chevauche.
{
  let plis = ajouter([], { ya: 10, yb: 30, xc: 0, w: 5, angle: 1 });
  plis = ajouter(plis, { ya: 40, yb: 50, xc: 0, w: 5, angle: 1 });
  plis = ajouter(plis, { ya: 25, yb: 45, xc: 0, w: 5, angle: 1 });
  assert.deepEqual(plis.map(p => p.ya), [25]);
}

console.log('plis : tout passe');
