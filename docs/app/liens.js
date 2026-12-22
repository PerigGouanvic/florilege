// Les liens bruts (Perig, 15 déc. 2026) : relier deux cartes, même éloignées,
// sans se demander où accrocher ni quoi écrire. Un lien brut est un florilink
// aux fragments encore vides, un bouton de fleur : { a, b, quand, de: '', vers: '' }
// (a et b : le lien de chaque carte ; quand : le moment où il naît ; de et vers :
// les fragments de départ et d'arrivée, à venir). Gardés dans le téléphone sous
// une clé « florilege… », donc dans la sauvegarde.
// Raideur (Perig, 21 déc. : « c'est le florilien qui va contenir des données d'élasticité
// et de rigidité ») : l.raideur, de 0 à 1, facultative ; absente, celle d'elastique.js.

export const CLE = 'florilege-liens-v1';

// Les liens générés (le guide dans l'espace, guide-bloc.js) : en mémoire seulement, jamais écrits
// sous CLE (ni sauvegarde ni corbeille), mais lus avec les autres pour se voir et s'étirer.
let generes = [];
export function poserGeneres(liste) { generes = Array.isArray(liste) ? liste.slice() : []; }
export const lesGeneres = () => generes;
// ceux de la personne seuls, tels qu'ils sont gardés
export function lireGardes(stock = globalThis.localStorage) {
  try { const l = JSON.parse(stock.getItem(CLE) || '[]'); return Array.isArray(l) ? l : []; } catch (_) { return []; }
}
// ceux de la personne, puis les générés (sauf ceux qu'elle a déjà faits elle-même)
export function lire(stock = globalThis.localStorage) {
  const l = lireGardes(stock);
  if (!generes.length || stock !== globalThis.localStorage) return l;
  return l.concat(generes.filter(g => !l.some(x => relies(x, g.a, g.b))));
}
function ecrire(liste, stock) {
  try { stock.setItem(CLE, JSON.stringify(liste)); return true; } catch (_) { return false; }
}
export const relies = (l, a, b) => (l.a === a && l.b === b) || (l.a === b && l.b === a);

// relie a et b ; rend le lien neuf, ou null (la même carte, ou déjà reliées, ou pas gardé).
// sorte : 'contiguite' pour les floriliens de contiguïté (Ranger avec Flora, 17 déc.) ;
// absente pour le lien brut fait à la main.
export function relier(a, b, quand = Date.now(), stock = globalThis.localStorage, sorte = null) {
  if (!a || !b || a === b) return null;
  const liste = lireGardes(stock);
  if (liste.some(l => relies(l, a, b))) return null;
  const lien = { a, b, quand, de: '', vers: '', ...(sorte ? { sorte } : {}) };
  liste.push(lien);
  return ecrire(liste, stock) ? lien : null;
}
// plusieurs paires d'un coup (une seule écriture) ; rend les liens neufs, ou null si pas gardé
export function relierTous(paires, quand = Date.now(), stock = globalThis.localStorage, sorte = null) {
  const liste = lireGardes(stock), neufs = [];
  for (const [a, b] of paires) {
    if (!a || !b || a === b || liste.some(l => relies(l, a, b))) continue;
    const lien = { a, b, quand, de: '', vers: '', ...(sorte ? { sorte } : {}) };
    liste.push(lien); neufs.push(lien);
  }
  if (!neufs.length) return [];
  return ecrire(liste, stock) ? neufs : null;
}

// les liens d'une carte, chacun avec l'autre bout
export const de = (cle, stock = globalThis.localStorage) =>
  lire(stock).filter(l => l.a === cle || l.b === cle).map(l => ({ ...l, autre: l.a === cle ? l.b : l.a }));

// Délier (Perig, 22 déc. 2026) : retire le lien entre a et b ; le rend tel qu'il était (ancres,
// raideur), pour pouvoir le remettre, ou null (pas de lien gardé, ou pas écrit).
export function delier(a, b, stock = globalThis.localStorage) {
  const liste = lireGardes(stock), l = liste.find(x => relies(x, a, b));
  return l && ecrire(liste.filter(x => x !== l), stock) ? l : null;
}
export function remettre(l, stock = globalThis.localStorage) {
  const liste = lireGardes(stock);
  if (liste.some(x => relies(x, l.a, l.b))) return null;
  liste.push(l);
  return ecrire(liste, stock) ? l : null;
}

// L'ancre d'un bout du lien (Perig, 21 déc. : le florilien reste un lien pur ; il s'accroche à un
// segment du verso d'un de ses bouts, jamais à un texte à lui) : { face: 'verso', debut, fin }.
// La carte `cote` est a ou b ; son ancre va dans `de` (a) ou `vers` (b). Rend le lien, ou null.
export function ancrer(a, b, cote, ancre, stock = globalThis.localStorage) {
  const liste = lireGardes(stock), l = liste.find(x => relies(x, a, b));
  if (!l || (cote !== l.a && cote !== l.b)) return null;
  if (cote === l.a) l.de = ancre; else l.vers = ancre;
  return ecrire(liste, stock) ? l : null;
}
