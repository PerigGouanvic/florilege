// Le placement des conversations en X par le sens (Perig, 9 déc. 2026).
//
// Ce qui est voulu : pas de colonnes rangées, des associations libres, « le
// chaos qui s'organise ». Les grands groupes de l'entrevue ne sont que des
// repères lointains, dans l'ordre choisi par la personne (fondement à gauche,
// ouverture ou clôture à droite). Deux conversations qui se ressemblent
// finissent voisines, quel que soit leur groupe. Aucun étalement artificiel :
// les amas restent des amas (ils montrent les obsessions), une conversation
// isolée reste seule, et la largeur n'a pas de limite (de nouveaux thèmes
// peuvent aller plus loin à gauche ou à droite).
//
// Comment :
//  1. chaque place (un groupe, ou des groupes réunis) a un centre : la moyenne
//     des vecteurs de ses conversations ;
//  2. les places se suivent dans l'ordre de la personne, et l'écart entre deux
//     places voisines est leur différence de sens (1 − cosinus de leurs
//     centres) : deux groupes presque pareils se touchent, un groupe très
//     différent part loin ;
//  3. chaque conversation est tirée vers toutes les places à la fois, d'autant
//     plus qu'elle leur ressemble (poids exp(ressemblance / douceur)) ; la
//     douceur se règle sur les vecteurs eux-mêmes (la moitié de l'écart médian
//     entre la place la plus ressemblante et la suivante), car chaque modèle a
//     son échelle de ressemblances.
// Le résultat est en unités de sens ; florilege.js le traduit en couloirs.

const scal = (a, b, d) => { let s = 0; for (let i = 0; i < d; i++) s += a[i] * b[i]; return s; };
function unitaire(v) {
  let s = 0; for (let i = 0; i < v.length; i++) s += v[i] * v[i];
  s = Math.sqrt(s) || 1;
  for (let i = 0; i < v.length; i++) v[i] /= s;
  return v;
}
const mediane = l => { if (!l.length) return 0; const t = Float64Array.from(l).sort(); return t[Math.floor((t.length - 1) / 2)]; };

// vecteurs : Map uuid → vecteur (longueur 1) ; membres : { uuid: [g1, g2, s1, s2] } ;
// ordre : de gauche à droite, chaque place un numéro de groupe ou une liste de numéros ;
// autres (facultatif) : Map clé → vecteur d'autres éléments (vidéos…), placés par les
// mêmes places sans les changer (les groupes restent ceux des conversations).
// Rend { x: Map uuid ou clé → position, places: [{ groupes, position, taille }], ecarts,
// douceur, douceurAutres, loin, familles } ou null si rien n'est placé ; loin : les autres
// éléments qui ne ressemblent à aucun groupe, comparés à reference (des vecteurs de
// passages de conversations ; sans eux, loin est null) ; familles : par genre
// (tiktok, agenda…), { n, douceur, loin }.
export function sensDesConversations({ vecteurs, membres, ordre, autres = null, reference = null }) {
  if (!ordre || !membres || !vecteurs || !vecteurs.size) return null;
  // les places, dans l'ordre ; un groupe n'est compté qu'une fois
  const placeDuGroupe = new Map(), lesPlaces = [];
  for (const x of ordre) {
    const l = (Array.isArray(x) ? x : [x]).map(Number).filter(g => Number.isInteger(g) && g > 0 && !placeDuGroupe.has(g));
    if (!l.length) continue;
    for (const g of l) placeDuGroupe.set(g, lesPlaces.length);
    lesPlaces.push({ groupes: l, somme: null, taille: 0 });
  }
  if (!lesPlaces.length) return null;
  let d = Infinity;
  for (const v of vecteurs.values()) { d = Math.min(d, v.length); }
  // 1. les centres
  for (const [u, m] of Object.entries(membres)) {
    const p = placeDuGroupe.get(m && m[0]), v = vecteurs.get(u);
    if (p === undefined || !v) continue;
    const pl = lesPlaces[p];
    if (!pl.somme) pl.somme = new Float64Array(d);
    for (let i = 0; i < d; i++) pl.somme[i] += v[i];
    pl.taille++;
  }
  const places = lesPlaces.filter(p => p.taille > 0);
  if (!places.length) return null;
  const centres = places.map(p => unitaire(Float32Array.from(p.somme)));
  // 2. les écarts entre places voisines
  const ecarts = [], positions = [0];
  for (let i = 1; i < places.length; i++) {
    const e = Math.max(0, 1 - scal(centres[i - 1], centres[i], d));
    ecarts.push(e); positions.push(positions[i - 1] + e);
  }
  // 3. chaque conversation tirée vers toutes les places ; les autres éléments
  // (vidéos…) de même, avec leur propre douceur (un texte court ne ressemble
  // pas aux groupes comme une conversation entière)
  const conv = tirer([...vecteurs], centres, positions, d);
  const x = conv.x;
  // chaque genre d'éléments (le mot avant « : » dans la clé : tiktok, agenda) a sa douceur
  const familles = {};
  let douceurAutres = null, loin = 0;
  if (autres && autres.size) {
    const parGenre = new Map();
    for (const [k, v] of autres) {
      const i = String(k).indexOf(':'), g = i < 0 ? '' : String(k).slice(0, i);
      if (!parGenre.has(g)) parGenre.set(g, []);
      parGenre.get(g).push([k, v]);
    }
    // loin de tous les groupes : moins ressemblante à sa place la plus proche que 95 % des
    // passages de conversations (des textes de même longueur, pas des conversations
    // entières, qui ressemblent plus) à la leur
    const seuil = reference && reference.length
      ? quantile(tirer(reference.map((v, i) => [i, v]), centres, positions, d).meilleures, 0.05) : null;
    for (const [g, liste] of parGenre) {
      const a = tirer(liste, centres, positions, d);
      for (const [k, v] of a.x) x.set(k, v);
      let n = 0;
      if (seuil !== null) for (const m of a.meilleures) if (m < seuil) n++;
      familles[g] = { n: liste.length, douceur: a.douceur, loin: seuil === null ? null : n };
      if (douceurAutres === null || g === 'tiktok') douceurAutres = a.douceur;
      loin = seuil === null ? null : loin + n;
    }
  }
  return { x, places: places.map((p, i) => ({ groupes: p.groupes, position: positions[i], taille: p.taille })), ecarts,
    douceur: conv.douceur, douceurAutres, loin, familles };
}

// Des éléments [[clé, vecteur]] tirés vers les places : poids exp(ressemblance / douceur),
// la douceur étant la moitié de l'écart médian entre la place la plus ressemblante et la suivante.
function tirer(liste, centres, positions, d) {
  const P = centres.length, ress = new Float32Array(liste.length * P), marges = [], meilleures = new Float32Array(liste.length);
  liste.forEach(([, v], k) => {
    let a = -Infinity, b = -Infinity;
    for (let p = 0; p < P; p++) {
      const s = scal(v, centres[p], d);
      ress[k * P + p] = s;
      if (s > a) { b = a; a = s; } else if (s > b) b = s;
    }
    meilleures[k] = a;
    if (P > 1) marges.push(a - b);
  });
  const douceur = Math.max(1e-4, mediane(marges) / 2);
  const x = new Map();
  liste.forEach(([u], k) => {
    const m = meilleures[k];
    let somme = 0, pos = 0;
    for (let p = 0; p < P; p++) { const w = Math.exp((ress[k * P + p] - m) / douceur); somme += w; pos += w * positions[p]; }
    x.set(u, pos / somme);
  });
  return { x, douceur, meilleures };
}
const quantile = (l, q) => { if (!l.length) return -Infinity; const t = Float64Array.from(l).sort(); return t[Math.floor(q * (t.length - 1))]; };

// La largeur de ce qui est posé : entre le 5e et le 95e centile (les égarés ne comptent pas).
export function etendue(valeurs) {
  if (!valeurs.length) return 0;
  const t = Float64Array.from(valeurs).sort();
  return t[Math.floor(0.95 * (t.length - 1))] - t[Math.floor(0.05 * (t.length - 1))];
}

// La densité de départ : celle des vidéos TikTok sur la carte le 9 déc., environ
// 45 cartes par couloir (Perig : « une bonne densité »). Les couloirs par unité de sens
// se calculent une fois, sur la vie d'alors, puis restent fixes : un nouveau
// thème élargit l'espace au lieu de tout resserrer.
export const CARTES_PAR_COULOIR = 45;
export function couloirsParSens(n, largeurSens) {
  if (!(largeurSens > 0)) return 200;
  return Math.max(40, Math.min(4000, n / CARTES_PAR_COULOIR / largeurSens));
}

// Une conversation sans vecteur (arrivée après la vectorisation) se pose près
// de ce qui l'entoure dans le temps : la médiane des positions des (au plus)
// six conversations placées les plus proches dans le temps.
// connues : [{ t, x }] triées par t ; rend x ou null.
export function parLeTemps(connues, t, voisins = 6) {
  if (!connues.length) return null;
  let lo = 0, hi = connues.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (connues[m].t < t) lo = m + 1; else hi = m; }
  let g = lo - 1, dr = lo;
  const pris = [];
  while (pris.length < voisins && (g >= 0 || dr < connues.length)) {
    if (dr >= connues.length || (g >= 0 && t - connues[g].t <= connues[dr].t - t)) pris.push(connues[g--].x);
    else pris.push(connues[dr++].x);
  }
  return mediane(pris);
}
