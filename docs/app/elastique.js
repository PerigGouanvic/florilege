// Les liens élastiques (Perig, 20-21 déc. 2026) : « Les lignes doivent servir à ranger.
// […] une certaine rigidité, mais tout en étant quelque peu élastiques. » Chaque lien est un
// ressort. On tire une carte en X à la main : ses voisines directes suivent presque autant,
// celles d'après un peu moins, de proche en proche, dans tout le maillage ; Y (le temps) ne
// bouge jamais. La raideur est gardée sur le lien lui-même (« c'est le florilien qui va
// contenir des données d'élasticité et de rigidité ») : l.raideur, de 0 (ne tire rien) à 1
// (suit tout) ; absente, RAIDEUR.
// Logique seule, sans la page : essai outils/tests/test_elastique.mjs.

export const RAIDEUR = 0.7;   // la part du chemin que fait une voisine directe
export const SEUIL = 0.05;    // en dessous, la carte ne bouge plus
export const MAX = 400;       // au plus tant de cartes entraînées

export const raideurDe = l => {
  const r = l && typeof l.raideur === 'number' && Number.isFinite(l.raideur) ? l.raideur : RAIDEUR;
  return Math.max(0, Math.min(1, r));
};

// Les liens du groupe de ces cartes : tout le maillage, de proche en proche, chaque paire une
// seule fois. Les autres groupes n'y sont pas.
export function liensDuGroupe(departs, liste) {
  const voisins = new Map();
  for (const l of liste || []) {
    if (!l || !l.a || !l.b || l.a === l.b) continue;
    for (const [x, y] of [[l.a, l.b], [l.b, l.a]]) {
      if (!voisins.has(x)) voisins.set(x, new Set());
      voisins.get(x).add(y);
    }
  }
  const vus = new Set(departs), file = [...vus], faites = new Set(), paires = [];
  while (file.length) {
    const x = file.pop();
    for (const y of voisins.get(x) || []) {
      if (!faites.has(y)) paires.push({ a: x, b: y });   // y déjà faite : la paire y est
      if (!vus.has(y)) { vus.add(y); file.push(y); }
    }
    faites.add(x);
  }
  return paires;
}

// Ce que suit chaque carte du maillage quand on tire `depart` : Map cle → poids (0 à 1),
// sans `depart`. Par plusieurs chemins, le plus fort l'emporte (produit des raideurs).
export function poids(depart, liste) {
  const voisins = new Map();
  for (const l of liste || []) {
    if (!l || !l.a || !l.b || l.a === l.b) continue;
    const r = raideurDe(l);
    if (r <= 0) continue;
    for (const [x, y] of [[l.a, l.b], [l.b, l.a]]) {
      if (!voisins.has(x)) voisins.set(x, []);
      voisins.get(x).push([y, r]);
    }
  }
  const meilleur = new Map([[depart, 1]]), fait = new Set();
  // le plus fort d'abord (les poids ne font que baisser le long d'un chemin)
  for (;;) {
    let k = null, w = 0;
    for (const [c, p] of meilleur) if (!fait.has(c) && p > w) { k = c; w = p; }
    if (k === null || fait.size > MAX) break;
    fait.add(k);
    for (const [y, r] of voisins.get(k) || []) {
      const p = w * r;
      if (p >= SEUIL && p > (meilleur.get(y) || 0)) meilleur.set(y, p);
    }
  }
  meilleur.delete(depart);
  return meilleur;
}

// Le ressort, un peu sous-amorti (Perig : « élastique, petit rebond ») : elle suit avec un
// léger retard, dépasse un peu sa place et s'y pose en une seconde environ.
export const FREQ = 1.6;      // oscillations par seconde
export const AMORTI = 0.42;   // 1 : sans rebond
export function pas(e, cible, dt) {   // e = { x, v } ; rend e, avancé de dt secondes
  const w = 2 * Math.PI * FREQ;
  const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
  for (let k = 0; k < n; k++) {
    e.v += (-w * w * (e.x - cible) - 2 * AMORTI * w * e.v) * h;
    e.x += e.v * h;
  }
  return e;
}
export const repos = (e, cible, echelle) => Math.abs(e.x - cible) < 0.002 * echelle && Math.abs(e.v) < 0.02 * echelle;
