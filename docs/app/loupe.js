// La loupe de Flora (13 déc. 2026 ; brief « Flora transporte », étape 1).
// Perig regarde l'espace de loin et promène Flora, tenue au doigt : au-dessus du doigt,
// une lentille ronde montre en grand ce qu'il y a sous la tête de Flora, les voisines
// comprises. C'est une vraie loupe (un second rendu de l'espace, agrandi) : aucune carte
// ne change de taille sur place (principe du 6 déc. : seule la distance fait la taille).
// Le grossissement s'ajuste tout seul (choix 6a de Perig) : la carte sous Flora paraît
// dans la lentille à peu près comme une carte vue de près, assez pour se repérer.
// Ici, la géométrie seule (place, taille, grossissement), essayée par test_loupe.mjs ;
// le rendu est dans florilege.js (dessinerLoupe).

export const LOUPE = {
  part: 0.42,        // diamètre : part du petit côté de l'écran…
  min: 120, max: 220, // …borné, en pixels CSS
  carte: 0.55,       // la carte sous Flora paraît haute de cette part du diamètre
  zMin: 1, zMax: 24, // grossissement (×24 : une carte d'un tiers de pixel devient lisible)
  visible: 1.25,     // en deçà, la carte est déjà assez grande : la lentille s'efface
  tete: 32,          // demi-taille de la tête emportée (58 px, agrandie de 10 %)
  ecart: 14,         // entre la tête et la lentille
  marge: 6,          // la lentille reste dans l'écran
};

const borne = (v, a, b) => Math.min(b, Math.max(a, v));

export function diametre(W, H) {
  return Math.round(borne(LOUPE.part * Math.min(W, H), LOUPE.min, LOUPE.max));
}

// Le grossissement voulu pour qu'une carte haute de h pixels à l'écran paraisse haute
// de LOUPE.carte × D dans la lentille. Sans carte (h nul ou inconnu) : null, on garde
// le grossissement d'avant.
export function grossissementVoulu(h, D) {
  if (!(h > 0) || !(D > 0)) return null;
  return borne(D * LOUPE.carte / h, LOUPE.zMin, LOUPE.zMax);
}

// Vers le grossissement voulu, en douceur (en logarithme : de ×2 à ×4 prend le même
// temps que de ×8 à ×16) ; tau en secondes.
export function adoucir(z, voulu, dt, tau = 0.18) {
  if (!(voulu > 0)) return z;
  if (!(z > 0)) return voulu;
  const k = 1 - Math.exp(-Math.max(0, dt) / tau);
  return Math.exp(Math.log(z) + (Math.log(voulu) - Math.log(z)) * k);
}

// Où poser la lentille : au-dessus de la tête (le doigt est dessous et cache) ; près du
// haut de l'écran, sur le côté, du côté où il y a le plus de place ; toujours dans l'écran.
export function placer(px, py, D, W, H) {
  const R = D / 2, m = LOUPE.marge, loin = LOUPE.tete + LOUPE.ecart + R;
  let cx = px, cy = py - loin, cote = 'dessus';
  if (cy - R < m) {
    cote = px > W / 2 ? 'gauche' : 'droite';
    cx = cote === 'gauche' ? px - loin : px + loin;
    cy = py;
  }
  cx = borne(cx, R + m, W - R - m);
  cy = borne(cy, R + m, H - R - m);
  return { cx, cy, cote };
}

// Ce que montre la lentille : le carré de l'écran autour de la tête, de côté D / z.
export function source(px, py, D, z) {
  const c = D / z;
  return { x: px - c / 2, y: py - c / 2, c };
}

// Un rectangle de l'écran (pixels CSS) vu dans la lentille centrée en (cx, cy) :
// coordonnées de l'écran, et UV de la lentille (0 à 1, v vers le haut, comme WebGL).
export function dansLaLentille(r, px, py, D, z, cx, cy) {
  const s = source(px, py, D, z);
  const x = cx - D / 2 + (r.x - s.x) * z, y = cy - D / 2 + (r.y - s.y) * z;
  const w = r.w * z, h = r.h * z;
  return { x, y, w, h, u0: (x - (cx - D / 2)) / D, u1: (x + w - (cx - D / 2)) / D,
    v0: 1 - (y + h - (cy - D / 2)) / D, v1: 1 - (y - (cy - D / 2)) / D };
}

// Une carte (rectangle de l'écran) touche-t-elle ce que montre la lentille ?
export function touche(r, px, py, D, z) {
  const s = source(px, py, D, z);
  return r.x < s.x + s.c && r.x + r.w > s.x && r.y < s.y + s.c && r.y + r.h > s.y;
}
