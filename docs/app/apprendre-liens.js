// Flora apprend des liens faits à la main (Perig, 21 déc. 2026 : un lien fait à la main « doit
// enseigner à Flora des similarités qu'elle n'a pas vues » ; c'est aussi un débogage de la
// vectorisation : « il y a encore des éléments à exclure »).
//
// Chaque lien fait à la main est mesuré : l'autre bout est-il parmi les plus proches de cette carte,
// par le sens ? Son rang parmi tous les vecteurs de l'espace (le meilleur des deux sens) : un nombre
// qui ne dépend pas d'un seuil. Faible (pas dans les 5 % les plus proches) : Flora demande ce qui les
// relie ; le mot va au verso d'un des deux bouts, et le florilien s'y accroche. Le florilien reste un
// lien pur (Perig : « aucun contenu qui lui est propre ») : il ne garde qu'une ancre, jamais le texte.
//
// Le journal (florilege-journal-liens-v1) garde chaque mesure, avec les textes comparés, pour la séance.

export const CLE_JOURNAL = 'florilege-journal-liens-v1';
export const PART_FAIBLE = 0.05;   // hors des 5 % les plus proches : un lien que le sens ne voit pas
const JOURNAL_MAX = 300;

export function cosinus(a, b) {
  if (!a || !b || a.length !== b.length) return null;
  let s = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { s += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return na && nb ? s / Math.sqrt(na * nb) : null;
}
// Le rang de b parmi les voisins de a (1 : le plus proche) dans tous (Map clé → vecteur), sans a ni b.
export function rang(cleA, va, cleB, vb, tous) {
  const c = cosinus(va, vb);
  if (c == null) return null;
  let devant = 0, n = 0;
  for (const [k, v] of tous) {
    if (k === cleA || k === cleB) continue;
    const x = cosinus(va, v);
    if (x == null) continue;
    n++;
    if (x > c) devant++;
  }
  return { cos: c, rang: devant + 1, n: n + 1 };
}
// La mesure d'un lien : le meilleur des deux sens (b vu depuis a, a vu depuis b)
export function mesurer(cleA, va, cleB, vb, tous) {
  const ab = rang(cleA, va, cleB, vb, tous), ba = rang(cleB, vb, cleA, va, tous);
  if (!ab || !ba) return null;
  const m = ab.rang <= ba.rang ? ab : ba;
  return { cos: m.cos, rang: m.rang, n: m.n, part: m.rang / m.n, faible: m.rang / m.n > PART_FAIBLE };
}
export const direMesure = m => !m ? 'pas de vecteur' : `${m.rang}ᵉ plus proche sur ${m.n} (${(100 * m.part).toFixed(m.part < 0.01 ? 1 : 0).replace('.', ',')} %), cosinus ${m.cos.toFixed(2).replace('.', ',')}`;

// ─── Le journal ──────────────────────────────────────────────────────────
export function lireJournal(stock = globalThis.localStorage) {
  try { const l = JSON.parse(stock.getItem(CLE_JOURNAL) || '[]'); return Array.isArray(l) ? l : []; } catch (_) { return []; }
}
export function noter(e, stock = globalThis.localStorage) {
  const l = [...lireJournal(stock), e].slice(-JOURNAL_MAX);
  try { stock.setItem(CLE_JOURNAL, JSON.stringify(l)); } catch (_) { /* plein */ }
  return e;
}
export function changer(quand, changement, stock = globalThis.localStorage) {
  const l = lireJournal(stock), e = l.find(x => x.quand === quand);
  if (!e) return null;
  Object.assign(e, changement);
  try { stock.setItem(CLE_JOURNAL, JSON.stringify(l)); } catch (_) { /* plein */ }
  return e;
}
// Un lien défait sort du journal (un lien involontaire n'apprend rien) ; rend ce qui en est sorti
export function oublier(a, b, stock = globalThis.localStorage) {
  const l = lireJournal(stock), de = e => (e.a === a && e.b === b) || (e.a === b && e.b === a);
  const sortis = l.filter(de);
  if (sortis.length) try { stock.setItem(CLE_JOURNAL, JSON.stringify(l.filter(e => !de(e)))); } catch (_) { /* plein */ }
  return sortis;
}
// Le journal en texte, à copier dans la séance : les liens faibles d'abord
export function enTexte(l) {
  const net = t => String(t || '').replace(/\s+/g, ' ').trim().slice(0, 240);
  const tries = [...l].sort((x, y) => (y.mesure?.part ?? 2) - (x.mesure?.part ?? 2));
  const faibles = l.filter(e => e.mesure?.faible).length;
  return [`Journal des liens faits à la main : ${l.length}, dont ${faibles} que le sens ne voit pas (hors des ${100 * PART_FAIBLE} % les plus proches).`, '',
    ...tries.map(e => [`— ${new Date(e.quand).toISOString().slice(0, 16)} · ${direMesure(e.mesure)}${e.mot ? ` · mot : « ${net(e.mot)} »` : ''}`,
      `  A ${e.nomA || e.a} : ${net(e.texteA) || '(pas de texte)'}`,
      `  B ${e.nomB || e.b} : ${net(e.texteB) || '(pas de texte)'}`].join('\n'))].join('\n');
}
