// Le fil de calcul des résonances (Web Worker de module) : il charge une fois
// les passages vectorisés du téléphone (environ 51 Mo), les garde en mémoire,
// et répond sans figer la page.
//   { id, type: 'charger' }                         → { conversations, passages }
//   { id, type: 'chercher', q, max, exclure, dans } → [{ uuid, score, tour, part }]
//   { id, type: 'parents', uuid, tour, max }        → [{ uuid, score, tour }] | null (pas de passages)
//   { id, type: 'passages', q, dans }              → { uuids, scores, tours, parts, v } (le meilleur passage de chacune)
//   { id, type: 'vecteur', uuid, tour }             → Float32Array(DIM) | null (le vecteur d'un tour rangé)
//   { id, type: 'oublier' }                         → true (les vecteurs ont changé)

import { indexer, chercher, vecteurDe, meilleursPassages } from './resonance-calcul.js?v=20261212-1654';
import { magasinTelephone } from './vecteurs.js?v=20261205-2000';

let index = null, chargement = null;
const pret = () => index ? Promise.resolve(index)
  : (chargement ??= magasinTelephone().passages().then(p => (index = indexer(p))).finally(() => { chargement = null; }));

onmessage = async ({ data: m }) => {
  try {
    let r;
    if (m.type === 'oublier') { index = null; r = true; }
    else {
      const ix = await pret();
      if (m.type === 'charger') r = { conversations: ix.uuids.length, passages: ix.total };
      else if (m.type === 'chercher') r = chercher(ix, m.q, { max: m.max, exclure: m.exclure, dans: m.dans });
      else if (m.type === 'vecteur') r = vecteurDe(ix, m.uuid, m.tour);
      else if (m.type === 'passages') r = meilleursPassages(ix, m.q, { dans: m.dans });
      else if (m.type === 'parents') {
        const q = vecteurDe(ix, m.uuid, m.tour);
        r = q ? chercher(ix, q, { max: m.max, exclure: m.uuid }) : null;
      } else throw new Error('demande inconnue : ' + m.type);
    }
    postMessage({ id: m.id, r });
  } catch (e) {
    postMessage({ id: m.id, erreur: String(e && e.message || e) });
  }
};
