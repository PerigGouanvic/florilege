// La résonance : quel passage de ta vie répond à un passage choisi hors de
// Florilège (le lasso de la pastille) ?
//
// Le passage choisi est vectorisé par le même modèle que les conversations
// rangées (vecteurs.js, meta.modele), ramené aux mêmes DIM dimensions, puis
// comparé à tous les passages serrés : la meilleure conversation, et le tour
// où elle répond. Les vecteurs ne disent que le voisinage.

import { vectoriserPaquet, normaliserA, magasinTelephone, DIM, ErreurVecteurs } from './vecteurs.js?v=20261205-2000';
import { indexer, chercher, vecteurDe, meilleursPassages } from './resonance-calcul.js?v=20261212-1654';

// Le chercheur : un fil de calcul qui garde les passages en mémoire
// (resonance-travail.js) ; à défaut, le même calcul dans la page.
//   chercheur().charger()                       → { conversations, passages }
//   chercheur().chercher(q, { max, exclure, dans }) → [{ uuid, score, tour, part }]
//   chercheur().parents(uuid, tour, { max })     → [{ uuid, score, tour, part }] | null
//   chercheur().passages(q, { dans })            → { uuids, scores, tours, parts, v } (le meilleur passage de chacune)
//   chercheur().vecteur(uuid, tour)              → Float32Array(DIM) | null
let unique = null;
export function chercheur({ magasin = magasinTelephone() } = {}) {
  if (unique) return unique;
  let travail = null;
  try {
    // l'espace inventé : pas de fil de calcul (le sien lirait les vrais vecteurs, hors de visite-isolement.js)
    if (typeof Worker === 'function' && !globalThis.florilegeVisite)
      travail = new Worker(new URL('./resonance-travail.js?v=20261212-1654', import.meta.url), { type: 'module' });
  } catch (_) { travail = null; }
  if (travail) {
    let n = 0;
    const attente = new Map();
    travail.onmessage = ({ data }) => {
      const a = attente.get(data.id); if (!a) return;
      attente.delete(data.id);
      if (data.erreur) a.ko(new Error(data.erreur)); else a.ok(data.r);
    };
    travail.onerror = e => { for (const a of attente.values()) a.ko(new Error(e.message || 'fil de calcul')); attente.clear(); };
    const demander = m => new Promise((ok, ko) => { const id = ++n; attente.set(id, { ok, ko }); travail.postMessage({ ...m, id }); });
    unique = {
      charger: () => demander({ type: 'charger' }),
      chercher: (q, { max = 3, exclure = null, dans = null } = {}) => demander({ type: 'chercher', q, max, exclure, dans: dans && [...dans] }),
      parents: (uuid, tour, { max = 10 } = {}) => demander({ type: 'parents', uuid, tour, max }),
      passages: (q, { dans = null } = {}) => demander({ type: 'passages', q, dans: dans && [...dans] }),
      vecteur: (uuid, tour) => demander({ type: 'vecteur', uuid, tour }),
      oublier: () => demander({ type: 'oublier' }),
    };
  } else {
    let index = null;
    const pret = async () => index || (index = indexer(await magasin.passages()));
    unique = {
      charger: async () => { const ix = await pret(); return { conversations: ix.uuids.length, passages: ix.total }; },
      chercher: async (q, o = {}) => chercher(await pret(), q, o),
      parents: async (uuid, tour, { max = 10 } = {}) => { const ix = await pret(); const q = vecteurDe(ix, uuid, tour); return q ? chercher(ix, q, { max, exclure: uuid }) : null; },
      passages: async (q, o = {}) => meilleursPassages(await pret(), q, o),
      vecteur: async (uuid, tour) => vecteurDe(await pret(), uuid, tour),
      oublier: async () => { index = null; return true; },
    };
  }
  return unique;
}

// Pour les essais : le calcul seul, sans fil (passages : Map uuid → serrés).
export const meilleurs = (q, passages, max = 3) => chercher(indexer(passages), q, { max });

// Un texte → son vecteur (même modèle que les passages rangés, DIM dimensions, longueur 1).
export async function vecteurDuTexte(texte, { cle, fetch: f = globalThis.fetch?.bind(globalThis), magasin = magasinTelephone() } = {}) {
  if (!cle) throw new ErreurVecteurs("Il me faut la clé OpenRouter pour chercher ce qui résonne : ⋯ › Outils.");
  const meta = await magasin.meta().catch(() => null);
  if (!meta || !meta.modele) throw new ErreurVecteurs("Tes conversations ne sont pas encore vectorisées : dans Florilège, ⋯ › Outils › Vectoriser les conversations.");
  chercheur({ magasin }).charger().catch(() => null);   // le chargement des passages part pendant que la question voyage
  const { vecteurs } = await vectoriserPaquet({ cle, modele: meta.modele, textes: [String(texte).slice(0, 2400)], fetch: f });
  return normaliserA(vecteurs[0], DIM);
}

export async function resonances(texte, { cle, fetch: f = globalThis.fetch?.bind(globalThis), magasin = magasinTelephone(), max = 3 } = {}) {
  const q = await vecteurDuTexte(texte, { cle, fetch: f, magasin });
  const ch = chercheur({ magasin });
  const r = await ch.chercher(q, { max });
  if (!r.length) throw new ErreurVecteurs("Je ne trouve aucun passage vectorisé dans le téléphone.");
  r.q = q;   // ce qu'on cherchait, pour le relief (relief.js)
  return r;
}
