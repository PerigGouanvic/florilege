// Les liens bruts (Perig, 15 déc. 2026) : relier deux cartes, même éloignées,
// sans se demander où accrocher ni quoi écrire. Un lien brut est un florilink
// aux fragments encore vides, un bouton de fleur : { a, b, quand, de: '', vers: '' }
// (a et b : le lien de chaque carte ; quand : le moment où il naît ; de et vers :
// les fragments de départ et d'arrivée, à venir). Gardés dans le téléphone sous
// une clé « florilege… », donc dans la sauvegarde.

export const CLE = 'florilege-liens-v1';

export function lire(stock = globalThis.localStorage) {
  try { const l = JSON.parse(stock.getItem(CLE) || '[]'); return Array.isArray(l) ? l : []; } catch (_) { return []; }
}
function ecrire(liste, stock) {
  try { stock.setItem(CLE, JSON.stringify(liste)); return true; } catch (_) { return false; }
}
export const relies = (l, a, b) => (l.a === a && l.b === b) || (l.a === b && l.b === a);

// relie a et b ; rend le lien neuf, ou null (la même carte, ou déjà reliées, ou pas gardé)
export function relier(a, b, quand = Date.now(), stock = globalThis.localStorage) {
  if (!a || !b || a === b) return null;
  const liste = lire(stock);
  if (liste.some(l => relies(l, a, b))) return null;
  const lien = { a, b, quand, de: '', vers: '' };
  liste.push(lien);
  return ecrire(liste, stock) ? lien : null;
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
