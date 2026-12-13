// La place des groupes en X (Perig, 13 déc. 2026 : « 4c, 5a, 6a »).
//
// Un groupe gardé (la revue des amas, les centres d'intérêt) devient une place sur
// le X : ses cartes s'y serrent, sur trois couloirs ; celles qui ne tiennent pas
// côte à côte reculent en Z (« L'amas compact n'a pas à être large. On repousse en
// z. Si les cartes se superposent tant pis »). Un vide sépare deux groupes voisins,
// et les cartes d'aucun groupe ne viennent pas dans ce vide : c'est lui qui rend le
// tri visible.
//
// L'ordre de gauche à droite (4c) : Flora le propose (chaque groupe là où ses cartes
// tombaient par le sens, la médiane de leurs couloirs) ; la personne le corrige
// (« mets le jardin à droite de la cuisine », ou Sa place en X dans le menu du
// groupe), et l'ordre corrigé est gardé (ordreX, dans florilege-groupes-amas-v1).
// Un groupe nouveau s'insère dans l'ordre gardé à côté du groupe dont les cartes tombent
// le plus près des siennes.
// À la main (Perig, 13 déc. : « 3a mais par défaut juste la carte ») : une carte saisie, le
// bouton « Tout le groupe », et le groupe suit le doigt ; lâché, il garde ce couloir (placeX).
// Une carte de deux groupes (5a) va à celui dont la place est la plus proche de la
// sienne par le sens.

export const ECART_GROUPES = 9;   // couloirs d'un groupe au suivant, au moins
export const DEMI_LARGEUR = 1;    // un groupe tient sur 2 × 1 + 1 couloirs
export const MARGE_LIBRE = 3;     // les cartes d'aucun groupe restent à plus de 3 couloirs d'un groupe
export const RECUL_PILE = 1.2, PILE_MAX = 8;   // le recul en Z d'une carte qui ne tient pas côte à côte

const mediane = l => { const t = Float64Array.from(l).sort(); return t.length % 2 ? t[(t.length - 1) / 2] : (t[t.length / 2 - 1] + t[t.length / 2]) / 2; };

// cartes : [{ i, cle, lien, couloir }] ; groupes : ceux de florilege-groupes-amas-v1 ;
// ordre : les ids gardés, de gauche à droite (ou rien). Rend { couloirs: Map id → couloir,
// de: Map i → id, ordre: [ids] (celui qui sert, proposé ou gardé), medianes: Map id → couloir }.
export function placerGroupes(cartes, groupes = [], ordre = [], { ecart = ECART_GROUPES, min = 0, max = Infinity } = {}) {
  const parCle = new Map(), parLien = new Map();
  const noter = (m, k, id) => { if (!k) return; if (!m.has(k)) m.set(k, []); m.get(k).push(id); };
  for (const g of groupes) {
    for (const c of g.cles || []) noter(parCle, c, g.id);
    for (const l of g.liens || []) noter(parLien, l, g.id);
  }
  const ids = new Map(), xs = new Map();   // i → ids de ses groupes ; id → couloirs de ses cartes
  for (const c of cartes) {
    const l = [...new Set([...(parCle.get(c.cle) || []), ...(parLien.get(c.lien) || [])])];
    if (!l.length) continue;
    ids.set(c.i, l);
    for (const id of l) { if (!xs.has(id)) xs.set(id, []); xs.get(id).push(c.couloir); }
  }
  const medianes = new Map([...xs].map(([id, l]) => [id, mediane(l)]));
  // l'ordre : celui qui est gardé (ses groupes présents), les nouveaux insérés à leur médiane
  const presents = new Set(medianes.keys());
  const final = [...new Set((ordre || []).filter(id => presents.has(id)))];
  const nouveaux = [...presents].filter(id => !final.includes(id)).sort((a, b) => medianes.get(a) - medianes.get(b) || a - b);
  for (const id of nouveaux) {
    const m = medianes.get(id);
    if (!final.length) { final.push(id); continue; }
    // à côté du groupe déjà placé dont les cartes tombent le plus près des siennes
    const v = final.reduce((a, b) => Math.abs(medianes.get(b) - m) < Math.abs(medianes.get(a) - m) ? b : a);
    final.splice(final.indexOf(v) + (m >= medianes.get(v) ? 1 : 0), 0, id);
  }
  // les places : au plus près des médianes, dans l'ordre, au moins ecart couloirs entre deux ;
  // le décalage moyen ramené à zéro, pour ne pas tout pousser d'un côté
  // un groupe posé à la main (placeX, un couloir) y reste, sauf si l'ordre et le vide l'en
  // poussent ; les autres s'écartent de lui, des deux côtés
  const parId = new Map(groupes.map(g => [g.id, g]));
  const fixe = id => Number.isFinite(parId.get(id)?.placeX);
  const ancre = id => fixe(id) ? parId.get(id).placeX : medianes.get(id);
  const p = [];
  for (let k = 0; k < final.length; k++) p.push(Math.max(ancre(final[k]), k ? p[k - 1] + ecart : -Infinity));
  const fixes = final.some(fixe);
  if (fixes) for (let k = final.length - 2; k >= 0; k--) if (!fixe(final[k])) p[k] = Math.min(p[k], p[k + 1] - ecart);
  const d = !fixes && p.length ? p.reduce((s, x, k) => s + x - medianes.get(final[k]), 0) / p.length : 0;
  const couloirs = new Map(final.map((id, k) => [id, Math.max(min, Math.min(max, Math.round(p[k] - d)))]));
  // chaque carte à un seul groupe : le plus proche de sa place par le sens
  const de = new Map(), parI = new Map(cartes.map(c => [c.i, c]));
  for (const [i, l] of ids) {
    const x = parI.get(i).couloir;
    de.set(i, l.reduce((a, b) => Math.abs(couloirs.get(b) - x) < Math.abs(couloirs.get(a) - x) ? b : a));
  }
  return { couloirs, de, ordre: final, medianes };
}

// Les couloirs où les cartes d'aucun groupe ne viennent pas (Uint8Array de n, 1 = réservé).
export function couloirsReserves(couloirs, n, marge = MARGE_LIBRE) {
  const r = new Uint8Array(n);
  for (const c of couloirs.values()) for (let k = Math.max(0, c - marge); k <= Math.min(n - 1, c + marge); k++) r[k] = 1;
  return r;
}

// Déplacer un groupe dans l'ordre : avant l'indice rang (0 : tout à gauche ; ordre.length : tout à droite).
export function deplacer(ordre, id, rang) {
  const sans = ordre.filter(x => x !== id);
  const avant = ordre.slice(0, Math.max(0, rang)).filter(x => x !== id).length;
  sans.splice(avant, 0, id);
  return sans;
}

// « mets le jardin à droite de la cuisine », « place X à gauche de Y », « X à droite de Y » :
// { id, cote: 'droite' | 'gauche', de } ; rien si les deux noms ne sont pas des groupes.
const sansAccents = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export function demandeDePlace(texte, groupes = []) {
  const t = sansAccents(texte).replace(/['’]/g, ' ').replace(/\s+/g, ' ').trim();
  const m = t.match(/^(?:(?:mets|met|place|pose|deplace|range|bouge)(?: le groupe| le centre)? )?(.+?) (?:tout )?a (droite|gauche) (?:de |du |des |d )(.+?)[\s.!]*$/);
  if (!m) return null;
  const nu = s => sansAccents(s).replace(/['’]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^(?:le groupe |le centre |la |le |les |l )/, '').trim();
  const trouver = s => groupes.find(g => nu(g.nom) === nu(s)) || null;
  const a = trouver(m[1]), b = trouver(m[3]);
  if (!a || !b || a.id === b.id) return null;
  return { id: a.id, cote: m[2], de: b.id };
}
