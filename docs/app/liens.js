// Les liens bruts (Perig, 15 déc. 2026) : relier deux cartes, même éloignées,
// sans se demander où accrocher ni quoi écrire. Un lien brut est un florilink
// aux fragments encore vides, un bouton de fleur : { a, b, quand, de: '', vers: '' }
// (a et b : le lien de chaque carte ; quand : le moment où il naît ; de et vers :
// les fragments de départ et d'arrivée, à venir). Gardés dans le téléphone sous
// une clé « florilege… », donc dans la sauvegarde.
// Raideur (Perig, 21 déc. : « c'est le florilien qui va contenir des données d'élasticité
// et de rigidité ») : l.raideur, de 0 à 1, facultative ; absente, celle d'elastique.js.

export const CLE = 'florilege-liens-v1';

export function lire(stock = globalThis.localStorage) {
  try { const l = JSON.parse(stock.getItem(CLE) || '[]'); return Array.isArray(l) ? l : []; } catch (_) { return []; }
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
  const liste = lire(stock);
  if (liste.some(l => relies(l, a, b))) return null;
  const lien = { a, b, quand, de: '', vers: '', ...(sorte ? { sorte } : {}) };
  liste.push(lien);
  return ecrire(liste, stock) ? lien : null;
}
// plusieurs paires d'un coup (une seule écriture) ; rend les liens neufs, ou null si pas gardé
export function relierTous(paires, quand = Date.now(), stock = globalThis.localStorage, sorte = null) {
  const liste = lire(stock), neufs = [];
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

// Lier… en série (« 3a », en chaîne) : chaque carte touchée se lie à la précédente
export function chaine(depart) {
  let dernier = depart;
  return {
    get dernier() { return dernier; },
    toucher(cle, quand, stock) {
      if (cle === dernier) return null;
      const l = relier(dernier, cle, quand, stock);
      dernier = cle;
      return l;
    },
  };
}

// L'ancre d'un bout du lien (Perig, 21 déc. : le florilien reste un lien pur ; il s'accroche à un
// segment du verso d'un de ses bouts, jamais à un texte à lui) : { face: 'verso', debut, fin }.
// La carte `cote` est a ou b ; son ancre va dans `de` (a) ou `vers` (b). Rend le lien, ou null.
export function ancrer(a, b, cote, ancre, stock = globalThis.localStorage) {
  const liste = lire(stock), l = liste.find(x => relies(x, a, b));
  if (!l || (cote !== l.a && cote !== l.b)) return null;
  if (cote === l.a) l.de = ancre; else l.vers = ancre;
  return ecrire(liste, stock) ? l : null;
}
