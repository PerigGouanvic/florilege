// La revue des amas (Perig, 12 déc. 2026, après le second essai du passé récent : « il
// faudrait un processus de passage en revue des résultats. […] on accueille, exactement
// comme le mode trouver les sœurs, tout ça, et on glisse vers le haut ou le bas pour
// exclure du groupe. […] il faut retenir d'une passe à l'autre les groupes qui ont été
// validés. […] à la confirmation (« oui c'est un groupe et j'ai enlevé les intrus »), on
// donne un nom (Flora suggère), et on refait une passe, en essayant de voir ce qui peut
// rentrer dans les groupes constitués. »).
//
// Calcul pur : les groupes gardés (dans le téléphone), qui en est, ce qui pourrait y
// entrer, ce qui reste libre pour chercher de nouveaux amas, et l'ordre de la revue.
// Un groupe se reconnaît à ses vecteurs (leur clé de sens) et à ses cartes (leur lien) ;
// il garde aussi son centre et son seuil, pour juger ce qui arrive même quand ses
// premières cartes sont sorties de la lecture (les 2 000 plus récentes).

import { tronquer } from './groupes.js?v=20261205-1800';

export const CLE_GROUPES_AMAS = 'florilege-groupes-amas-v1';
const DIM_CENTRE = 256;
const MARGE = 0.02;          // un candidat peut être un peu moins proche que les moins proches du groupe

const scal = (a, b) => { let s = 0; const n = Math.min(a.length, b.length); for (let i = 0; i < n; i++) s += a[i] * b[i]; return s; };
const quantile = (l, q) => { const t = Float64Array.from(l).sort(); return t[Math.floor(q * (t.length - 1))]; };

export function lireGroupesAmas(stockage = globalThis.localStorage) {
  try { const g = JSON.parse(stockage.getItem(CLE_GROUPES_AMAS)); if (g && Array.isArray(g.groupes)) return g; } catch (_) { /* rien */ }
  return { groupes: [] };
}
export function ecrireGroupesAmas(g, stockage = globalThis.localStorage) {
  try { stockage.setItem(CLE_GROUPES_AMAS, JSON.stringify(g)); return true; } catch (_) { return false; }
}

// Le centre (longueur 1, 256 dimensions) et le seuil d'un ensemble de vecteurs. Le seuil
// juge un nouveau venu comme amas.js juge les siens (detacher) : la ressemblance de chacun
// au centre des autres, et ce qui n'en serait pas détaché est admis (médiane moins
// ECARTS écarts) ; la revue renverra les intrus.
export const ECARTS = 3;
export function centreEtSeuil(vs) {
  const ws = vs.filter(v => v && v.length).map(v => tronquer(v, DIM_CENTRE));
  if (!ws.length) return null;
  const c = new Float32Array(ws[0].length);
  for (const w of ws) for (let j = 0; j < c.length; j++) c[j] += w[j];
  const centre = tronquer(c, c.length);
  if (ws.length < 3) return { centre, seuil: Math.min(...ws.map(w => scal(w, centre))) - 0.1 };
  const rs = ws.map(w => { const a = c.map((x, j) => x - w[j]); return scal(w, a) / (Math.sqrt(scal(a, a)) || 1); });
  const med = quantile(rs, 0.5), mad = quantile(rs.map(r => Math.abs(r - med)), 0.5);
  return { centre, seuil: med - ECARTS * Math.max(mad * 1.4826, 0.02) - MARGE };
}
const arrondir = v => Array.from(v, x => Math.round(x * 1e4) / 1e4);
const estDe = (g, e) => g.cles.includes(e.cle) || e.cartes.some(c => g.liens.includes(c.lien));

// Garder un groupe : elements, ceux qui en sont ({ cle, v, cartes }) ; exclues, les clés
// renvoyées pendant la revue (jamais reproposées à ce groupe).
export function nouveauGroupe(g, { nom, elements, exclues = [], maintenant = Date.now() }) {
  const cs = centreEtSeuil(elements.map(e => e.v));
  const id = Math.max(0, ...g.groupes.map(x => x.id)) + 1;
  const groupe = { id, nom: String(nom || `groupe ${id}`).trim(), cles: [...new Set(elements.map(e => e.cle))],
    liens: [...new Set(elements.flatMap(e => e.cartes.map(c => c.lien)))], exclues: [...new Set(exclues)],
    centre: cs ? arrondir(cs.centre) : [], seuil: cs ? Math.round(cs.seuil * 1e4) / 1e4 : 1, quand: maintenant };
  g.groupes.push(groupe);
  return groupe;
}
// Ce qui entre dans un groupe après sa revue (ses candidats gardés) et ce qui en a été renvoyé.
// membres : les vecteurs de ceux qui en sont déjà (dans la lecture), pour refaire le centre.
export function ajouterAuGroupe(g, id, { elements = [], exclues = [], membres = [] }) {
  const groupe = g.groupes.find(x => x.id === id);
  if (!groupe) return null;
  groupe.cles = [...new Set([...groupe.cles, ...elements.map(e => e.cle)])];
  groupe.liens = [...new Set([...groupe.liens, ...elements.flatMap(e => e.cartes.map(c => c.lien))])];
  groupe.exclues = [...new Set([...groupe.exclues, ...exclues])];
  const cs = centreEtSeuil([...membres, ...elements].map(e => e.v));
  if (cs) { groupe.centre = arrondir(cs.centre); groupe.seuil = Math.round(cs.seuil * 1e4) / 1e4; }
  groupe.quand = Date.now();
  return groupe;
}

// Partager la lecture : pour chaque groupe gardé, ses membres présents et ses candidats (les
// libres assez proches de son centre, du plus proche au moins proche ; un candidat ne va
// qu'au groupe dont il est le plus proche, jamais à celui qui l'a renvoyé) ; le reste,
// libre, cherchera de nouveaux amas. Rend { groupes: [{ groupe, membres (du plus central),
// candidats: [{ e, ressemblance }] }], libres }.
export function partager(elements, g) {
  const parGroupe = g.groupes.map(groupe => ({ groupe, membres: [], candidats: [], centre: groupe.centre?.length ? Float32Array.from(groupe.centre) : null }));
  const restants = [];
  for (const e of elements) {
    const de = parGroupe.find(x => estDe(x.groupe, e));
    if (de) de.membres.push(e); else restants.push(e);
  }
  const libres = [];
  for (const e of restants) {
    const w = tronquer(e.v, DIM_CENTRE);
    let meilleur = null, r0 = -Infinity;
    for (const x of parGroupe) {
      if (!x.centre || x.groupe.exclues.includes(e.cle)) continue;
      const r = scal(w, x.centre);
      if (r >= x.groupe.seuil && r > r0) { meilleur = x; r0 = r; }
    }
    if (meilleur) meilleur.candidats.push({ e, ressemblance: Math.round(r0 * 100) / 100 });
    else libres.push(e);
  }
  for (const x of parGroupe) {
    x.candidats.sort((a, b) => b.ressemblance - a.ressemblance);
    // les membres aussi, du plus central au moins central (le plus central accueille la revue)
    if (x.centre) x.membres = x.membres.map(e => [e, scal(tronquer(e.v, DIM_CENTRE), x.centre)]).sort((a, b) => b[1] - a[1]).map(([e]) => e);
  }
  return { groupes: parGroupe.map(({ centre, ...x }) => x), libres };
}

// L'ordre de la revue : la plus centrale reste dans la première case (on sait de quoi il
// s'agit), les autres viennent par pages, les plus douteuses d'abord (les intrus sont là).
// cartes : [{ ressemblance, … }] ; rend { centrale, suite }.
export function ordreDeRevue(cartes) {
  const t = [...cartes].sort((a, b) => (b.ressemblance ?? 0) - (a.ressemblance ?? 0));
  return { centrale: t[0] || null, suite: t.slice(1).reverse() };
}
