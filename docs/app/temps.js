// Le temps resserré (Perig, 8 déc. 2026) : les vides entre deux moments
// (la nuit, le travail, une absence) ne gardent qu'une hauteur qui croît
// comme le logarithme de leur durée. Un vide court (moins de TAU) reste
// intact ; une nuit tient en deux cartes environ, une semaine en deux et
// demie, un an en trois et demie. L'ordre ne change jamais : chaque vide
// garde une hauteur positive, plus longue s'il dure plus. Les vides se
// mesurent sur tout ce qui est chargé, toutes sources confondues : un vide
// n'est vide que si rien n'y tombe.

export const HEURE = 3600e3;
export const JOUR = 24 * HEURE;
export const TAU = 15 * 60e3;          // en deçà, un vide reste intact
export const NUIT = 8 * HEURE;         // la nuit de référence du curseur

// la hauteur d'un vide de durée g (ms), r : unités par ms en temps droit,
// b : unités par facteur e au-delà de TAU (plus b est petit, plus c'est serré)
export function hauteurVide(g, r, b) {
  if (g <= TAU) return g * r;
  return Math.min(g * r, TAU * r + b * Math.log(1 + (g - TAU) / TAU));
}
// b qui donne à une nuit la hauteur voulue (en unités)
export const bPourNuit = (hNuit, r) => Math.max(0, hNuit - TAU * r) / Math.log(1 + (NUIT - TAU) / TAU);

// ts : dates de tout ce qui est posé (ms) ; maintenant : la ligne du présent (y = 0) ;
// y grandit vers le passé. Rend yDe(t), et les longs vides (plus d'un jour).
export function construireTemps(ts, maintenant, r, b) {
  const pts = Array.from(new Set(ts.filter(t => t < maintenant))).sort((u, v) => u - v);
  pts.push(maintenant);
  const n = pts.length;
  const P = Float64Array.from(pts), Y = new Float64Array(n);
  for (let i = n - 2; i >= 0; i--) Y[i] = Y[i + 1] + hauteurVide(P[i + 1] - P[i], r, b);
  const grandsVides = [];
  for (let i = 0; i + 1 < n; i++) if (P[i + 1] - P[i] > JOUR) grandsVides.push({ a: P[i], b: P[i + 1] });
  function yDe(t) {
    if (t >= maintenant) return (maintenant - t) * r;   // l'avenir reste droit
    if (t <= P[0]) return Y[0] + hauteurVide(P[0] - t, r, b);
    let lo = 0, hi = n - 1;                              // P[lo] ≤ t < P[hi]
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m] <= t) lo = m; else hi = m; }
    const g = P[hi] - P[lo];
    return Y[hi] + (Y[lo] - Y[hi]) * (P[hi] - t) / g;
  }
  return { yDe, grandsVides };
}

// « 3 j », « 2 sem. », « 5 mois », « 2 ans »
export function dureeCourte(ms) {
  const j = ms / JOUR;
  if (j < 14) return `${Math.round(j)} j`;
  if (j < 61) return `${Math.round(j / 7)} sem.`;
  if (j < 730) return `${Math.round(j / 30.44)} mois`;
  return `${Math.round(j / 365.25)} ans`;
}
