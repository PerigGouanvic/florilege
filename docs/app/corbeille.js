// La corbeille : ce qu'on a effacé de l'espace (au lasso, avec Flora ; Perig,
// 11 déc. : « On devrait avoir l'option d'effacer des choses »). Toute carte peut
// y aller, même importée : elle y est gardée par son lien, et l'espace ne la pose
// plus, une nouvelle importation non plus. « Ramène ce que j'ai effacé » la remet
// à sa place. La sauvegarde la garde avec le reste (clés florilege-…).
//
// Une entrée : { lien, titre, t, quand } (titre et t pour que Flora puisse la nommer).

export const CLE_CORBEILLE = 'florilege-corbeille-v1';

export function lire() {
  try {
    const l = JSON.parse(localStorage.getItem(CLE_CORBEILLE) || '[]');
    return Array.isArray(l) ? l.filter(e => e && typeof e.lien === 'string') : [];
  } catch (_) { return []; }
}
function ecrire(l) { localStorage.setItem(CLE_CORBEILLE, JSON.stringify(l)); }

export const liens = () => new Set(lire().map(e => e.lien));

// cartes : [{ lien, titre, t }] ; rend celles qui y sont entrées (pas deux fois la même)
export function jeter(cartes, quand = Date.now()) {
  const l = lire(), deja = new Set(l.map(e => e.lien));
  const neuves = [];
  for (const c of cartes || []) {
    if (!c || typeof c.lien !== 'string' || deja.has(c.lien)) continue;
    deja.add(c.lien);
    neuves.push({ lien: c.lien, titre: String(c.titre || ''), t: Number.isFinite(c.t) ? c.t : null, quand });
  }
  if (neuves.length) ecrire(l.concat(neuves));
  return neuves;
}

// les liens donnés (toutes, sans liens) quittent la corbeille ; rend celles qui en sont sorties
export function ramener(quels = null) {
  const l = lire();
  const voulus = quels ? new Set(quels) : null;
  const sorties = l.filter(e => !voulus || voulus.has(e.lien));
  if (sorties.length) ecrire(l.filter(e => voulus && !voulus.has(e.lien)));
  return sorties;
}

// les dernières jetées ensemble (le même geste) : pour « seulement la dernière fois »
export function dernieres() {
  const l = lire();
  if (!l.length) return [];
  const q = Math.max(...l.map(e => e.quand || 0));
  return l.filter(e => (e.quand || 0) === q);
}

// « ramène ce que j'ai effacé », « la corbeille », « annule l'effacement »…
const RAMENER = /\b(?:ram[eè]n|remet|r[ée]tabli|restaur|rends?-moi|annul)\w*\b.{0,40}\b(?:effac|jet[ée]|corbeille|supprim)/i;
const CORBEILLE = /^\s*(?:(?:montre|ouvre|vois|voir)\w*(?:-moi)?\s+)?(?:la |ma |ta )?corbeille\s*[.!?]?\s*$|qu.?est.?ce que j.?ai effac|ce que j.?ai effac[ée]/i;
export function demande(texte) {
  const t = String(texte || '');
  return RAMENER.test(t) || CORBEILLE.test(t);
}
