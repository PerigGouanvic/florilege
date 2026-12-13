// Les dates de l'échelle du temps, quand Flora vole de date en date (13 déc. 2026).
// Perig : « avec tous ces déplacements on peut parfois se sentir perdu […] la possibilité d'aller
// à un temps précis » ; Flora poussée dans le coin en bas à gauche. Puis, après le premier essai :
// pas de règle à part, mais l'échelle qui est déjà là (les lignes et les dates à gauche de
// l'espace) ; le coin l'allume comme lieu où choisir. Le geste est celui du vol (choix 2a) :
// Flora immobile un instant sur une date, la vue y va ; tenue en haut, plus ancien ; en bas, plus
// récent ; à la hauteur du vol (3b). Ici, ce qui se calcule sans l'écran (essayé par
// test_regle.mjs) ; les gestes et la vue sont dans florilege.js (« Les dates de l'échelle »).

export const REGLE = {
  coin: 80,          // pixels : la tête dans ce carré, en bas à gauche, allume les dates
  xDates: 74,        // pixels : les dates, à droite de la tête tenue au bord gauche
  quitter: 0.4,      // part de la largeur : la tête plus loin du bord gauche, on revient aux cartes
  proche: 40,        // pixels : la date choisie est la plus proche de la tête, à moins de ça
};

const borne = (v, a, b) => Math.min(b, Math.max(a, v));

// la tête dans le coin en bas à gauche
export const dansLeCoin = (px, py, Hs) => px < REGLE.coin && py > Hs - REGLE.coin;

// La place de la date à l'écran, à l'arrivée (part de la hauteur, depuis le haut) : en haut de la
// place qu'aurait une carte au milieu, à la hauteur du vol f ; ce qui la suit est dessous.
export const placeDate = f => borne(0.5 - f / 2, 0.12, 0.5);

// La date de l'échelle la plus proche de la tête (py), parmi celles écrites à l'écran
// ({ t, y } : y, la ligne de la date ; son nom est juste au-dessus) ; ou null.
export function plusProche(dates, py) {
  let m = null, dm = REGLE.proche;
  for (const d of dates) { const e = Math.abs(d.y - 8 - py); if (e < dm) { dm = e; m = d; } }
  return m;
}

// Les pas de l'échelle : { unite : h, j, m ou a ; n ; ms } (florilege.js, PAS_TEMPS), en heure locale.
export function arrondir(t, p) {   // premier repère après t
  const d = new Date(t);
  if (p.unite === 'h') { d.setMinutes(0, 0, 0); while (d.getTime() < t || d.getHours() % p.n) d.setHours(d.getHours() + 1); }
  else if (p.unite === 'j') { d.setHours(0, 0, 0, 0); if (d.getTime() < t) d.setDate(d.getDate() + 1); }
  else if (p.unite === 'm') { d.setHours(0, 0, 0, 0); d.setDate(1); while (d.getTime() < t || d.getMonth() % p.n) d.setMonth(d.getMonth() + 1); }
  else { d.setHours(0, 0, 0, 0); d.setMonth(0, 1); while (d.getTime() < t || d.getFullYear() % p.n) d.setFullYear(d.getFullYear() + 1); }
  return d;
}
export function suivant(d, p) {
  const e = new Date(d);
  if (p.unite === 'h') e.setHours(e.getHours() + p.n);
  else if (p.unite === 'j') e.setDate(e.getDate() + p.n);
  else if (p.unite === 'm') e.setMonth(e.getMonth() + p.n);
  else e.setFullYear(e.getFullYear() + p.n);
  return e;
}
// le dernier repère avant t (ou t lui-même)
export function plancher(t, p) {
  let d = arrondir(t - p.ms * 1.6, p);
  while (suivant(d, p).getTime() <= t) d = suivant(d, p);
  return d;
}

// La date voisine de t0 sur l'échelle de pas p, dans le sens donné (-1 : plus ancienne, +1 : plus
// récente) : le repère de la période qui a la carte la plus proche de ce côté (l'échelle ne
// nomme que les périodes où il y a quelque chose). ts : les dates des cartes, croissantes.
// Rend un temps (ms), ou null s'il n'y a plus rien de ce côté.
export function dateVoisine(t0, sens, p, ts) {
  const premier = t => { let lo = 0, hi = ts.length; while (lo < hi) { const m = (lo + hi) >> 1; if (ts[m] < t) lo = m + 1; else hi = m; } return lo; };
  if (sens < 0) {
    const k = premier(plancher(t0, p).getTime()) - 1;
    return k >= 0 ? plancher(ts[k], p).getTime() : null;
  }
  const k = premier(suivant(plancher(t0, p), p).getTime());
  return k < ts.length ? plancher(ts[k], p).getTime() : null;
}

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const nomMois = m => MOIS[m];

// Les années où il y a des cartes, la plus récente d'abord, avec leur nombre ; et les mois d'une
// année (la question de Flora). ts : les dates des cartes, croissantes.
export function annees(ts) {
  const n = new Map();
  for (const t of ts) { const a = new Date(t).getFullYear(); n.set(a, (n.get(a) || 0) + 1); }
  return [...n.entries()].sort((p, q) => q[0] - p[0]).map(([an, nombre]) => ({ an, nombre }));
}
export function moisDeLAnnee(ts, an) {
  const n = new Array(12).fill(0);
  for (const t of ts) { const d = new Date(t); if (d.getFullYear() === an) n[d.getMonth()]++; }
  return n.map((nombre, mois) => ({ mois, nombre })).filter(m => m.nombre > 0);
}
