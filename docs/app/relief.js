// Le relief : dans un passage trouvé par le sens (environ 600 caractères),
// quels mots résonnent vraiment ? Une seconde analyse, plus fine : le passage
// est coupé en fragments (phrases, puis propositions entre virgules et
// points-virgules), vectorisés en un seul appel par le même modèle, comparés à
// ce qu'on cherchait. Les fragments qui résonnent (proches du meilleur) sont
// gardés ; voisins, ils se rejoignent. Le relief peut tenir en quelques mots
// ou couvrir tout le passage.
//
// Deux niveaux dans la fenêtre à roulette (décidé avec Perig, 6 déc.) : le
// passage teinté, les mots qui résonnent en or.

import { groupes } from './passages.js?v=20261205-2000';
import { vectoriserPaquet, normaliserA, DIM } from './vecteurs.js?v=20261205-2000';

export const ECART = 0.05;          // un fragment est gardé s'il est à moins de ECART du meilleur
const LONGUE = 90;                  // une phrase plus longue se coupe en propositions
const MOTS_MIN = 3;                 // un fragment plus court rejoint son voisin
const FRAGMENTS_MAX = 40;

// le texte d'un passage, tel qu'il a été vectorisé (sans la question qui le précède)
export function texteDuPassage(tours, tour, part) {
  const t = tours && tours[tour];
  if (!t || !t[1]) return '';
  const g = groupes(t[1]);
  return g[part] || g[0] || '';
}

const mots = s => (s.match(/[\p{L}\p{N}]+/gu) || []).length;

// texte → [{ debut, fin }] : des morceaux contigus, dans l'ordre, qui couvrent le texte
export function fragments(texte) {
  const phrases = [];
  const re = /[^.!?…\n]+(?:[.!?…]+["»”’)\]]*|\n+|$)\s*/gu;
  let m;
  while ((m = re.exec(texte)) && m[0]) phrases.push({ debut: m.index, fin: m.index + m[0].length });
  const morceaux = [];
  for (const p of phrases) {
    const s = texte.slice(p.debut, p.fin);
    if (s.trim().length <= LONGUE) { morceaux.push(p); continue; }
    const rc = /[^,;:—–]+(?:[,;:—–]+\s*|$)/gu;
    let c;
    while ((c = rc.exec(s)) && c[0]) morceaux.push({ debut: p.debut + c.index, fin: p.debut + c.index + c[0].length });
  }
  // les trop courts rejoignent le précédent (ou le suivant, au début)
  const r = [];
  for (const f of morceaux) {
    if (!texte.slice(f.debut, f.fin).trim()) { if (r.length) r[r.length - 1].fin = f.fin; continue; }
    if (r.length && mots(texte.slice(f.debut, f.fin)) < MOTS_MIN) r[r.length - 1].fin = f.fin;
    else if (r.length && mots(texte.slice(r[r.length - 1].debut, r[r.length - 1].fin)) < MOTS_MIN) r[r.length - 1].fin = f.fin;
    else r.push({ ...f });
  }
  // au-delà du maximum : on regroupe deux à deux jusqu'à tenir
  while (r.length > FRAGMENTS_MAX) {
    for (let k = 0; k + 1 < r.length; k++) { r[k].fin = r[k + 1].fin; r.splice(k + 1, 1); }
  }
  return r;
}

// scores (un par fragment) → indices gardés : proches du meilleur
export function choisir(scores, ecart = ECART) {
  if (!scores.length) return [];
  const haut = Math.max(...scores);
  return scores.map((s, k) => s >= haut - ecart ? k : -1).filter(k => k >= 0);
}

// fragments gardés → les textes en relief, les voisins réunis
export function reunir(texte, frags, gardes) {
  const r = [];
  let cur = null;
  for (const k of gardes) {
    const f = frags[k];
    if (cur && cur.k === k - 1) { cur.fin = f.fin; cur.k = k; }
    else { if (cur) r.push(cur); cur = { debut: f.debut, fin: f.fin, k }; }
  }
  if (cur) r.push(cur);
  return r.map(x => texte.slice(x.debut, x.fin).trim()).filter(Boolean);
}

// demandes : [{ id, q: Float32Array(DIM), texte }] → Map id → { passage, mots: [textes en or] }
// Un seul appel pour tous les fragments de toutes les demandes. Sans clé ou sans
// réseau : le passage seul, sans mots en or.
export async function reliefs(demandes, { cle, modele, fetch: f = globalThis.fetch?.bind(globalThis) } = {}) {
  const res = new Map(), tous = [];
  for (const d of demandes) {
    if (!d.texte) continue;
    const frags = fragments(d.texte);
    res.set(d.id, { passage: d.texte, mots: [] });
    if (frags.length > 1) tous.push({ d, frags });
    else if (frags.length === 1) res.get(d.id).mots = [d.texte.trim()];
  }
  if (!cle || !modele || !tous.length) return res;
  const textes = tous.flatMap(x => x.frags.map(fr => x.d.texte.slice(fr.debut, fr.fin).trim()));
  try {
    const { vecteurs } = await vectoriserPaquet({ cle, modele, textes, fetch: f, delai: 30000 });
    let o = 0;
    for (const { d, frags } of tous) {
      const scores = frags.map((_, k) => {
        const v = normaliserA(vecteurs[o + k], DIM);
        let s = 0; for (let j = 0; j < DIM; j++) s += v[j] * d.q[j];
        return s;
      });
      o += frags.length;
      res.get(d.id).mots = reunir(d.texte, frags, choisir(scores));
    }
  } catch (_) { /* le passage seul */ }
  return res;
}
