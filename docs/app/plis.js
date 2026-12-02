// Le pli à la main : le tissu du temps se replie par le fond.
//
// À quoi ça sert : rapprocher deux moments éloignés sans rien cacher de ce qui
// les sépare. Entre les deux lèvres, l'étoffe plonge en arrière en une boucle
// arrondie, comme un vrai tissu et non comme du papier, à longueur réelle ;
// ce qui est plus ancien que le pli glisse vers le présent d'autant que
// l'écart s'est refermé. L'ordre du temps ne change jamais le long du tissu.
//
// La forme : le long de l'étoffe (abscisse u de 0 à 1 entre les lèvres), sa
// direction tourne d'un angle φ(u) = −A · s(u), où s est une onde adoucie
// (tanh(k·sin 2πu) / tanh k) : le tissu plonge, tourne en arrondi au fond,
// remonte et repart à plat. Un seul pli, en épingle à cheveux : |φ| ne
// dépasse jamais un quart de tour, si bien que le tissu ne revient jamais
// sur lui-même (une première forme, en goutte, faisait des zigzags illisibles).
// La fermeture f va de 0 (à plat) à 1 : d'abord A monte jusqu'à π/2, puis
// les tournants se resserrent (k grandit) et les lèvres se rapprochent.
//
// Le pli est local en X : entier au centre, il s'atténue sur les côtés et
// disparaît au-delà de sa demi-largeur (continu : les domaines voisins sont
// un peu pliés eux aussi).
//
// L'inverse du pli est l'étirement : écarter les doigts élargit la région
// entre eux, à plat, sans profondeur (etire > 1 : facteur au centre). Plier
// et étirer sont des vues ; la charge (Z) est un autre geste.
//
// Un pli : { ya, yb, xc, w, angle, etire? }, en Y « droit » (avant tout pli, ya < yb,
// ya du côté du présent), angle = A, de 0 (à plat) à ANGLE_MAX (lèvres presque
// jointes). Les plis ne se chevauchent pas ; ils sont triés par ya croissant.

export const ANGLE_MAX = 1;   // la fermeture maximale (le champ « angle » d'un pli est sa fermeture)
const formeDe = f => f <= 0.5 ? { A: Math.PI / 2 * f * 2, k: 3 } : { A: Math.PI / 2, k: 3 + (f - 0.5) * 2 * 9 };
const onde = (k, u) => Math.tanh(k * Math.sin(2 * Math.PI * u)) / Math.tanh(k);

// Table de la forme, calculée une fois : pour chaque A et chaque u, la
// position (Y, Z) sur la boucle, en part de la longueur.
const NA = 96, NU = 128, FIN = 8;
const TY = new Float32Array((NA + 1) * (NU + 1)), TZ = new Float32Array((NA + 1) * (NU + 1));
for (let i = 0; i <= NA; i++) {
  const { A, k: kf } = formeDe(ANGLE_MAX * i / NA);
  let y = 0, z = 0;
  const pas = 1 / (NU * FIN);
  for (let k = 0; k < NU * FIN; k++) {
    const um = (k + 0.5) * pas, phi = -A * onde(kf, um);
    y += Math.cos(phi) * pas; z += Math.sin(phi) * pas;
    if ((k + 1) % FIN === 0) { const j = (k + 1) / FIN; TY[i * (NU + 1) + j] = y; TZ[i * (NU + 1) + j] = z; }
  }
}
function lire(table, A, u) {
  const fa = Math.min(NA, Math.max(0, A / ANGLE_MAX * NA)), fu = Math.min(NU, Math.max(0, u * NU));
  const i = Math.min(NA - 1, Math.floor(fa)), j = Math.min(NU - 1, Math.floor(fu));
  const da = fa - i, du = fu - j, r = NU + 1;
  const a = table[i * r + j] * (1 - du) + table[i * r + j + 1] * du;
  const b = table[(i + 1) * r + j] * (1 - du) + table[(i + 1) * r + j + 1] * du;
  return a * (1 - da) + b * da;
}
// l'écart entre les lèvres, en part de la longueur, pour un angle A
export const ecart = A => lire(TY, A, 1);
// et l'inverse : l'angle qui donne cet écart
export function angleDeLEcart(g) {
  if (g >= 1) return 0;
  if (g <= ecart(ANGLE_MAX)) return ANGLE_MAX;
  let a = 0, b = ANGLE_MAX;
  for (let k = 0; k < 40; k++) { const m = (a + b) / 2; if (ecart(m) > g) a = m; else b = m; }
  return (a + b) / 2;
}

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
// Renvoie { y, dz, incl } : Y affiché, recul en Z, inclinaison du tissu autour de X.
const sortie = { y: 0, dz: 0, incl: 0 };
export function plier(plis, x, y, res = sortie) {
  let retrait = 0;
  for (const p of plis) {
    if (y < p.ya) break;
    const k = part(p, x), A = p.angle * k, L = p.yb - p.ya, E = 1 + ((p.etire || 1) - 1) * k;
    if (E > 1 + 1e-6) {   // étirement : à plat
      if (y <= p.yb) { res.y = p.ya - retrait + (y - p.ya) * E; res.dz = 0; res.incl = 0; return res; }
      retrait -= L * (E - 1);
      continue;
    }
    if (A < 1e-4) continue;   // hors de sa portée, un pli n'existe pas (d'autres peuvent agir ici)
    if (y <= p.yb) {
      const u = (y - p.ya) / L;
      res.y = p.ya - retrait + L * lire(TY, A, u);
      res.dz = L * lire(TZ, A, u);
      const f = formeDe(Math.min(ANGLE_MAX, A));
      res.incl = -f.A * onde(f.k, u);
      return res;
    }
    retrait += L * (1 - ecart(A));
  }
  res.y = y - retrait; res.dz = 0; res.incl = 0;
  return res;
}

// Inverse sur le plan : le Y droit d'un point affiché à (x, y). Exact hors
// des plis ; dans l'écart d'un pli, proportionnel le long de l'écart.
export function deplier(plis, x, yAffiche) {
  let retrait = 0;
  for (const p of plis) {
    const k = part(p, x), A = p.angle * k, L = p.yb - p.ya, E = 1 + ((p.etire || 1) - 1) * k;
    const g = L * (E > 1 + 1e-6 ? E : ecart(A));
    if (A < 1e-4 && E <= 1 + 1e-6) continue;
    const debut = p.ya - retrait;
    if (yAffiche < debut) break;
    if (yAffiche <= debut + g) return g > 1e-9 ? p.ya + (yAffiche - debut) / g * L : p.ya;
    retrait += L - g;
  }
  return yAffiche + retrait;
}

// l'écart relatif d'un pli (plus grand que 1 s'il est étiré)
export const ouverture = p => (p.etire || 1) > 1 ? p.etire : ecart(p.angle);

// Ajoute un pli, en retirant ceux qu'il chevauche (même intervalle, portées
// qui se recouvrent) ; deux plis du même intervalle à des endroits éloignés
// coexistent. Garde l'ordre.
export function ajouter(plis, p) {
  const reste = plis.filter(q => q.yb <= p.ya || q.ya >= p.yb || Math.abs(q.xc - p.xc) >= Math.max(q.w, p.w));
  reste.push(p);
  reste.sort((u, v) => u.ya - v.ya);
  return reste;
}
