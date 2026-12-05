// La résonance : quel passage de ta vie répond à un passage choisi hors de
// Florilège (le lasso de la pastille) ?
//
// Le passage choisi est vectorisé par le même modèle que les conversations
// rangées (vecteurs.js, meta.modele), ramené aux mêmes DIM dimensions, puis
// comparé à tous les passages serrés : la meilleure conversation, et le tour
// où elle répond. Les vecteurs ne disent que le voisinage.

import { vectoriserPaquet, normaliserA, magasinTelephone, DIM, ErreurVecteurs } from './vecteurs.js?v=20261205-2000';

// q : Float32Array(DIM) de longueur 1 ; passages : Map uuid → { n, q, e, tours } (serrés)
// → [{ uuid, score, tour }] les max meilleures conversations, chacune par son meilleur passage
export function meilleurs(q, passages, max = 3) {
  const res = [];
  for (const [uuid, p] of passages) {
    if (!p || !p.n) continue;
    let best = -2, bi = 0;
    for (let i = 0; i < p.n; i++) {
      let s = 0;
      const o = i * DIM;
      for (let j = 0; j < DIM; j++) s += q[j] * p.q[o + j];
      s *= p.e[i];
      if (s > best) { best = s; bi = i; }
    }
    res.push({ uuid, score: best, tour: p.tours ? p.tours[bi] : -1 });
  }
  res.sort((a, b) => b.score - a.score);
  return res.slice(0, max);
}

export async function resonances(texte, { cle, fetch: f = globalThis.fetch?.bind(globalThis), magasin = magasinTelephone(), max = 3 } = {}) {
  if (!cle) throw new ErreurVecteurs("Il me faut la clé OpenRouter pour chercher ce qui résonne : ⋯ › Outils.");
  const meta = await magasin.meta().catch(() => null);
  if (!meta || !meta.modele) throw new ErreurVecteurs("Tes conversations ne sont pas encore vectorisées : dans Florilège, ⋯ › Outils › Vectoriser les conversations.");
  const passages = await magasin.passages();
  if (!passages.size) throw new ErreurVecteurs("Je ne trouve aucun passage vectorisé dans le téléphone.");
  const { vecteurs } = await vectoriserPaquet({ cle, modele: meta.modele, textes: [String(texte).slice(0, 2400)], fetch: f });
  return meilleurs(normaliserA(vecteurs[0], DIM), passages, max);
}
