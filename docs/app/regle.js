// La règle du temps (13 déc. 2026). Perig : « avec tous ces déplacements on peut parfois se
// sentir perdu. Je pense que l'on devrait avoir la possibilité d'aller à un temps précis » ;
// Flora poussée dans le coin en bas à gauche ; choix 3c (la règle, et Flora qui demande « où
// veux-tu aller ? ») et 4c (le calendrier d'abord, les périodes nommées plus tard).
// Le bord gauche devient une règle : le plus ancien en haut, le plus récent en bas, comme
// l'espace (le passé en haut). Flora remontée le long de la règle, la vue suit ; lâchée, on y
// reste ; ramenée vers le milieu, c'est annulé. La règle suit le temps de l'espace (resserré
// ou non) : une même longueur de règle, une même longueur d'espace.
// Ici, la géométrie seule (essayée par test_regle.mjs) ; les gestes et la vue sont dans
// florilege.js (« La règle du temps »).

export const REGLE = {
  coin: 80,        // pixels : la tête dans ce carré, en bas à gauche, ouvre la règle
  haut: 64,        // pixels : le haut de la règle (le plus ancien)
  basMarge: 112,   // pixels : le bas de la règle, au-dessus du coin (le plus récent)
  x: 37,           // pixels : la ligne de la règle, sous la tête poussée au bord
  annuler: 150,    // pixels : la tête plus loin du bord gauche, c'est annulé
  fenetre: 90,     // pixels de règle autour de la tête : ce que montre l'écran
};

const borne = (v, a, b) => Math.min(b, Math.max(a, v));

// la règle sur un écran de hauteur Hs, pour l'espace qui va de yRecent (en bas) à yAncien (en haut)
export function regle(Hs, yRecent, yAncien) {
  return { haut: REGLE.haut, bas: Math.max(REGLE.haut + 40, Hs - REGLE.basMarge), yRecent, yAncien };
}

// la tête dans le coin en bas à gauche
export const dansLeCoin = (px, py, Hs) => px < REGLE.coin && py > Hs - REGLE.coin;

// d'une hauteur de la règle (pixels) au y de l'espace, et retour ; hors de la règle, ses bouts
export function versY(py, r) {
  const u = borne((py - r.haut) / (r.bas - r.haut), 0, 1);
  return r.yAncien + (r.yRecent - r.yAncien) * u;
}
export function versPy(y, r) {
  const u = (y - r.yAncien) / (r.yRecent - r.yAncien);
  return r.haut + (r.bas - r.haut) * borne(Number.isFinite(u) ? u : 1, 0, 1);
}

// la hauteur d'espace que montre l'écran pendant qu'on suit la règle : la fenêtre autour de la
// tête (au moins hMin, quelques cartes)
export function hauteurVue(r, hMin) {
  return Math.max(hMin, Math.abs(r.yAncien - r.yRecent) * REGLE.fenetre / (r.bas - r.haut));
}

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const nomMois = m => MOIS[m];
// « mars 2024 »
export function moisDe(t) { const d = new Date(t); return `${MOIS[d.getMonth()]} ${d.getFullYear()}`; }

// Les graduations : les années (avec leur nom si la place le permet) et les mois (un trait, si
// assez espacés), de tAncien à tRecent ; yDe : du temps au y de l'espace.
export function graduations(r, yDe, tAncien, tRecent) {
  const out = [];
  if (!(tRecent > tAncien)) return out;
  const a0 = new Date(tAncien).getFullYear(), a1 = new Date(tRecent).getFullYear();
  const pyAn = a => versPy(yDe(new Date(a, 0, 1).getTime()), r);
  // ce qu'on écrit dépend de la place autour de l'année (le temps resserré donne beaucoup de
  // place aux années pleines, presque rien aux vides) ; du plus récent au plus ancien, pour que
  // les dernières années aient toujours leur nom
  let dernier = Infinity;
  for (let a = a1 + 1; a >= a0; a--) {
    const t = new Date(a, 0, 1).getTime();
    if (t < tAncien || t > tRecent) continue;
    const py = pyAn(a);
    const pas = Math.max(Math.abs(pyAn(a + 1) - py), Math.abs(py - pyAn(a - 1)));
    const tous = pas >= 16 ? 1 : pas >= 7 ? 2 : pas >= 3 ? 5 : 10;
    const ecrit = a % tous === 0 && Math.abs(py - dernier) >= 14;
    if (ecrit) dernier = py;
    out.push({ py, an: a, mois: 0, ecrit });
  }
  out.reverse();
  for (let a = a0; a <= a1; a++) for (let m = 1; m < 12; m++) {
    const t = new Date(a, m, 1).getTime();
    if (t < tAncien || t > tRecent) continue;
    const py = versPy(yDe(t), r), pyAvant = versPy(yDe(new Date(a, m - 1, 1).getTime()), r);
    if (Math.abs(py - pyAvant) >= 4) out.push({ py, an: a, mois: m, ecrit: false });
  }
  return out;
}

// Les années où il y a des cartes, la plus récente d'abord, avec leur nombre ; et les mois d'une
// année. ts : les dates des cartes, croissantes.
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
