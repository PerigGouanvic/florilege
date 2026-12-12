// Le calcul des résonances, sans rien d'autre : partagé par le fil de calcul
// (resonance-travail.js) et par la page quand les fils de calcul manquent.
//
// Les passages serrés de chaque conversation (vecteurs.js : { n, q: Int8Array(n·DIM),
// e: Float32Array(n), tours: Int32Array(n) }) sont mis bout à bout dans un seul
// index : la recherche n'est plus qu'une boucle serrée sur 199 000 × 256 octets.

import { DIM } from './vecteurs.js?v=20261205-2000';

// passages : Map uuid → passages serrés → index
export function indexer(passages) {
  const uuids = [], tailles = [];
  let total = 0;
  for (const [uuid, p] of passages) {
    if (!p || !p.n || !p.q || !p.e) continue;
    uuids.push(uuid); tailles.push(p.n); total += p.n;
  }
  const debut = new Int32Array(uuids.length + 1);
  const q = new Int8Array(total * DIM), e = new Float32Array(total), tours = new Int32Array(total), parts = new Uint16Array(total);
  let o = 0;
  uuids.forEach((uuid, c) => {
    const p = passages.get(uuid);
    debut[c] = o;
    q.set(p.q.subarray(0, p.n * DIM), o * DIM);
    e.set(p.e.subarray(0, p.n), o);
    if (p.tours) tours.set(p.tours.subarray(0, p.n), o); else tours.fill(-1, o, o + p.n);
    if (p.parts) parts.set(p.parts.subarray(0, p.n), o);
    o += p.n;
  });
  debut[uuids.length] = o;
  const rang = new Map(uuids.map((u, c) => [u, c]));
  return { uuids, debut, q, e, tours, parts, total, rang };
}

// q : Float32Array(DIM), de longueur 1 → les max conversations les plus proches,
// chacune par son meilleur passage : [{ uuid, score, tour, part }], la meilleure d'abord
// (part : le numéro du passage dans son tour, pour le relief).
// exclure : un uuid, ou un ensemble d'uuid. dans : seulement ces conversations (une
// liste ou un ensemble d'uuid ; la revue des amas y cherche le passage qui les fait venir).
export function chercher(index, q, { max = 3, exclure = null, dans = null } = {}) {
  const exclues = exclure instanceof Set ? exclure : new Set(exclure ? [exclure] : []);
  const { uuids, debut, q: Q, e, tours, parts } = index;
  const cs = dans ? [...new Set(dans)].map(u => index.rang.get(u)).filter(c => c !== undefined) : null;
  const meilleurs = [];   // tas simple : on garde les max meilleurs (max est petit)
  let seuil = -Infinity;
  for (let k = 0, n = cs ? cs.length : uuids.length; k < n; k++) {
    const c = cs ? cs[k] : k;
    if (exclues.has(uuids[c])) continue;
    let best = -Infinity, bi = -1;
    for (let i = debut[c], fin = debut[c + 1]; i < fin; i++) {
      const o = i * DIM;
      let s = 0;
      for (let j = 0; j < DIM; j++) s += q[j] * Q[o + j];
      s *= e[i];
      if (s > best) { best = s; bi = i; }
    }
    if (bi < 0 || (meilleurs.length >= max && best <= seuil)) continue;
    meilleurs.push({ uuid: uuids[c], score: best, tour: tours[bi], part: parts ? parts[bi] : 0 });
    meilleurs.sort((a, b) => b.score - a.score);
    if (meilleurs.length > max) meilleurs.length = max;
    seuil = meilleurs[meilleurs.length - 1].score;
  }
  return meilleurs;
}

// Pour chaque conversation (toutes, ou celles de dans), son passage le plus proche de q et le
// vecteur de ce passage (desserré) : ce qui la représente pour un groupe (revue.js, partager ;
// Perig, 12 déc. : « 4a », juger une conversation par son meilleur passage plutôt que par la
// moyenne des siens). Rend { uuids, scores, tours, parts, v: Float32Array(n·DIM) }.
export function meilleursPassages(index, q, { dans = null } = {}) {
  const { uuids, debut, q: Q, e, tours, parts } = index;
  const cs = dans ? [...new Set(dans)].map(u => index.rang.get(u)).filter(c => c !== undefined) : uuids.map((_, c) => c);
  const r = { uuids: [], scores: new Float32Array(cs.length), tours: new Int32Array(cs.length), parts: new Uint16Array(cs.length), v: new Float32Array(cs.length * DIM) };
  let n = 0;
  for (const c of cs) {
    let best = -Infinity, bi = -1;
    for (let i = debut[c], fin = debut[c + 1]; i < fin; i++) {
      const o = i * DIM;
      let s = 0;
      for (let j = 0; j < DIM; j++) s += q[j] * Q[o + j];
      s *= e[i];
      if (s > best) { best = s; bi = i; }
    }
    if (bi < 0) continue;
    r.uuids.push(uuids[c]); r.scores[n] = best; r.tours[n] = tours[bi]; r.parts[n] = parts ? parts[bi] : 0;
    for (let j = 0, o = bi * DIM; j < DIM; j++) r.v[n * DIM + j] = Q[o + j] * e[bi];
    n++;
  }
  return { uuids: r.uuids, scores: r.scores.slice(0, n), tours: r.tours.slice(0, n), parts: r.parts.slice(0, n), v: r.v.slice(0, n * DIM) };
}

// Le vecteur d'un tour d'une conversation déjà rangée : la moyenne de ses
// passages (un tour long en a plusieurs). Une question courte n'est pas un
// passage (elle est attachée à la réponse qui suit) : on prend alors le tour
// rangé le plus proche après elle, sinon avant. null si la conversation n'a
// pas de passages.
export function vecteurDe(index, uuid, tour) {
  const c = index.rang.get(uuid);
  if (c === undefined) return null;
  const a = index.debut[c], b = index.debut[c + 1];
  if (b <= a) return null;
  let choisi = null, ecart = Infinity;
  for (let i = a; i < b; i++) {
    const t = index.tours[i];
    const d = t >= tour ? t - tour : (tour - t) + 0.5;   // à égalité, plutôt après
    if (d < ecart) { ecart = d; choisi = t; }
  }
  const v = new Float32Array(DIM);
  for (let i = a; i < b; i++) {
    if (index.tours[i] !== choisi) continue;
    const o = i * DIM, m = index.e[i];
    for (let j = 0; j < DIM; j++) v[j] += index.q[o + j] * m;
  }
  let s = 0;
  for (let j = 0; j < DIM; j++) s += v[j] * v[j];
  s = Math.sqrt(s) || 1;
  for (let j = 0; j < DIM; j++) v[j] /= s;
  return v;
}
