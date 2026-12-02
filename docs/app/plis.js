// Le pli à la main : le tissu du temps se replie par le fond.
//
// À quoi ça sert : rapprocher deux moments éloignés sans rien cacher de ce qui
// les sépare. Entre les deux lèvres, l'étoffe plonge en arrière en deux pans
// (un pli en V, à longueur réelle) ; ce qui est plus ancien que le pli glisse
// vers le présent d'autant que l'écart s'est refermé. L'ordre du temps ne
// change jamais : sur chaque colonne, Y reste croissant avec l'ancienneté.
//
// Le pli est local en X : entier au centre, il s'atténue sur les côtés et
// disparaît au-delà de sa demi-largeur (continu : les domaines voisins sont
// un peu pliés eux aussi).
//
// Un pli : { ya, yb, xc, w, angle }, en Y « droit » (avant tout pli, ya < yb,
// ya du côté du présent), angle de 0 (à plat) à près de π/2 (lèvres jointes).
// Les plis ne se chevauchent pas ; ils sont triés par ya croissant.

export const ANGLE_MAX = 1.54;   // environ 88° : les deux pans ne se confondent pas tout à fait

// part du pli à l'abscisse x : entière sur le tiers central de la largeur,
// puis décroissante sans à-coup jusqu'à zéro à la demi-largeur
export const PLEIN = 0.35;
export function part(p, x) {
  const d = Math.abs(x - p.xc) / p.w;
  if (d <= PLEIN) return 1;
  if (d >= 1) return 0;
  return 0.5 + 0.5 * Math.cos(Math.PI * (d - PLEIN) / (1 - PLEIN));
}

// Où se pose un point (x, y droit) une fois tout plié.
// Renvoie { y, dz, incl } : Y affiché, recul en Z, inclinaison autour de X.
const sortie = { y: 0, dz: 0, incl: 0 };
export function plier(plis, x, y, res = sortie) {
  let retrait = 0;
  for (const p of plis) {
    if (y < p.ya) break;
    const a = p.angle * part(p, x);
    const L = p.yb - p.ya, c = Math.cos(a), s = Math.sin(a);
    if (y <= p.yb) {
      const u = y - p.ya;
      res.y = p.ya - retrait + u * c;
      if (u <= L / 2) { res.dz = -u * s; res.incl = -a; }   // premier pan : il plonge
      else { res.dz = -(L - u) * s; res.incl = a; }        // second pan : il remonte
      return res;
    }
    retrait += L * (1 - c);
  }
  res.y = y - retrait; res.dz = 0; res.incl = 0;
  return res;
}

// Inverse sur le plan (dz ignoré) : le Y droit d'un point affiché à (x, y).
// À x fixé, Y affiché croît avec Y droit : une dichotomie suffit.
export function deplier(plis, x, yAffiche) {
  if (!plis.length) return yAffiche;
  let a = yAffiche - 1, b = yAffiche + 1;
  const r = { y: 0, dz: 0, incl: 0 };
  while (plier(plis, x, a, r).y > yAffiche) a -= (b - a) * 2;
  while (plier(plis, x, b, r).y < yAffiche) b += (b - a) * 2;
  for (let k = 0; k < 64; k++) {
    const m = (a + b) / 2;
    if (plier(plis, x, m, r).y < yAffiche) a = m; else b = m;
  }
  return (a + b) / 2;
}

// Ajoute un pli, en retirant ceux qu'il chevauche ; garde l'ordre.
export function ajouter(plis, p) {
  const reste = plis.filter(q => q.yb <= p.ya || q.ya >= p.yb);
  reste.push(p);
  reste.sort((u, v) => u.ya - v.ya);
  return reste;
}

// Le pli dont les lèvres sont toutes deux entre ya et yb (pour le reprendre).
export function plisEntre(plis, ya, yb) {
  return plis.filter(q => q.ya >= ya && q.yb <= yb);
}
