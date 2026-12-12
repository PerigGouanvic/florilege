// Les amas du passé récent (Perig, 12 déc. 2026 : « tout ça commence par une
// analyse du passé relativement immédiat pour voir comment les choses se sont
// agglomérées et voir comment moi je les vois »).
//
// Ce que la carte en X ne montre pas : une carte y est posée à la moyenne de ses
// ressemblances aux grands groupes des conversations (sens-x.js), et une moyenne
// étale tout ; deux sujets différents qui ressemblent aux mêmes groupes tombent
// au même endroit, un rendez-vous qui ne ressemble à rien tombe au milieu. Ici,
// on cherche les amas directement entre les cartes elles-mêmes, toutes sortes
// ensemble, sans passer par les groupes : ce qui se ressemble s'agglomère, ce qui
// ne ressemble à rien reste isolé. Rien n'est déplacé : on lit, la personne
// regarde, puis elle dit comment elle les voit.
//
// Comment : regroupement hiérarchique par la ressemblance moyenne (cosinus, les
// vecteurs ramenés à 256 dimensions), par la chaîne des plus proches voisins
// (exact, en n² : quelques centaines de millisecondes pour deux mille cartes).
// On coupe l'arbre à un seuil de ressemblance : par défaut, au plus grand saut
// entre deux fusions qui laisse entre 2 et 15 amas ; « plus fin » et « plus
// large » le déplacent. Un amas a au moins trois vecteurs ; le reste est isolé.
// Tout se fait dans le téléphone, sans IA ; l'IA ne fait que nommer, si elle est là.

import { tronquer } from './groupes.js?v=20261205-1800';

export const DEPUIS_DEFAUT = new Date(2026, 11, 1).getTime();   // Perig, 12 déc. : « 4b », depuis le 1er déc.
export const TAILLE_MIN = 3;          // vecteurs, pour qu'un regroupement soit un amas
export const PAS_SEUIL = 0.03;        // plus fin, plus large
export const VECTEURS_MAX = 2000;     // au-delà, les plus récents (la matrice : 16 Mo)
const AMAS_MIN = 2, AMAS_MAX = 15;

const scal = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };

// L'arbre : vs, des vecteurs de longueur 1, de même dimension. Rend les n − 1 fusions
// { g, d, id, s } (deux nœuds réunis en un nouveau, à la ressemblance moyenne s) ;
// les feuilles sont les nœuds 0 … n − 1. La ressemblance moyenne est « réductible » :
// la chaîne des plus proches voisins donne exactement l'arbre de l'algorithme naïf,
// et une fusion ne se fait jamais à une ressemblance plus haute que celles d'en dessous.
export function arbre(vs) {
  const n = vs.length, fusions = [];
  if (n < 2) return fusions;
  const M = new Float32Array(n * n);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const s = scal(vs[i], vs[j]); M[i * n + j] = s; M[j * n + i] = s; }
  const taille = new Int32Array(n).fill(1), actif = new Uint8Array(n).fill(1), noeud = Int32Array.from({ length: n }, (_, i) => i);
  const chaine = [];
  let restants = n, prochain = n, premier = 0;
  while (restants > 1) {
    if (!chaine.length) { while (!actif[premier]) premier++; chaine.push(premier); }
    const a = chaine[chaine.length - 1], prec = chaine.length > 1 ? chaine[chaine.length - 2] : -1;
    let b = -1, meilleur = -Infinity;
    for (let x = 0; x < n; x++) {
      if (!actif[x] || x === a) continue;
      const s = M[a * n + x];
      if (s > meilleur || (s === meilleur && x === prec)) { meilleur = s; b = x; }
    }
    if (b !== prec) { chaine.push(b); continue; }
    chaine.length -= 2;
    // a et b deviennent un seul (gardé à la ligne de a) ; ressemblance moyenne aux autres
    const ta = taille[a], tb = taille[b], t = ta + tb;
    for (let x = 0; x < n; x++) {
      if (!actif[x] || x === a || x === b) continue;
      const s = (ta * M[a * n + x] + tb * M[b * n + x]) / t;
      M[a * n + x] = s; M[x * n + a] = s;
    }
    fusions.push({ g: noeud[a], d: noeud[b], id: prochain, s: meilleur });
    noeud[a] = prochain++; taille[a] = t; actif[b] = 0; restants--;
  }
  return fusions;
}

// Les feuilles réunies quand on garde les fusions de ressemblance ≥ seuil : rend, pour
// chaque feuille, le numéro de son regroupement (0, 1, … dans l'ordre des feuilles).
export function couper(n, fusions, seuil) {
  const parent = new Int32Array(n + fusions.length).fill(-1);
  for (const f of fusions) if (f.s >= seuil) { parent[f.g] = f.id; parent[f.d] = f.id; }
  const racine = x => { while (parent[x] >= 0) x = parent[x]; return x; };
  const num = new Map(), groupe = new Int32Array(n);
  for (let i = 0; i < n; i++) { const r = racine(i); if (!num.has(r)) num.set(r, num.size); groupe[i] = num.get(r); }
  return groupe;
}

// Le seuil par défaut : le plus grand saut entre deux fusions successives (de la plus
// ressemblante à la moins), parmi les coupes qui laissent entre 2 et 15 amas d'au moins
// TAILLE_MIN. Sans coupe possible (trop peu de cartes) : la ressemblance médiane des fusions.
export function seuilParDefaut(n, fusions) {
  if (!fusions.length) return 1;
  // les enfants avant leur parent, même à égalité (un parent est toujours créé après ses enfants)
  const tri = [...fusions].sort((a, b) => b.s - a.s || a.id - b.id);
  const taille = new Int32Array(n + fusions.length);
  for (let i = 0; i < n; i++) taille[i] = 1;
  let amas = 0, meilleur = null;
  for (let m = 0; m < tri.length; m++) {
    const f = tri[m];
    // (dans l'ordre décroissant, les deux nœuds réunis sont déjà formés)
    const tg = taille[f.g], td = taille[f.d], t = tg + td;
    amas -= (tg >= TAILLE_MIN) + (td >= TAILLE_MIN);
    amas += t >= TAILLE_MIN;
    taille[f.id] = t;
    const suivante = tri[m + 1];
    if (!suivante) break;
    const saut = f.s - suivante.s;
    if (amas >= AMAS_MIN && amas <= AMAS_MAX && (!meilleur || saut > meilleur.saut)) meilleur = { saut, seuil: (f.s + suivante.s) / 2 };
  }
  if (meilleur) return meilleur.seuil;
  return tri[Math.floor(tri.length / 2)].s;
}

// Les mots d'un titre qui disent quelque chose (pour nommer un amas sans l'IA)
const VIDES = new Set(('aussi alors apres autre autres avant avoir avait cela celle celles celui ceux cette chaque chez comme comment '
  + 'contre dans depuis donc encore entre etait etre faire fait faut leurs lorsque mais meme moins notre nous parce pendant peut '
  + 'peuvent plus pour pourquoi quand quelque sans selon seulement sont sous tous tout toute toutes tres vers votre vous deja '
  + 'about after also because been before being could from have just more most only other over really should some such than '
  + 'that their them then there these they this those very what when where which while with would your '
  + 'fleur session sessions note notes claude chatgpt perplexity gemini kagi deepseek mistral grok copilot chat '
  + 'https http www com html titre').split(' '));
const plier = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// (les mots gardent leurs accents : ils servent de nom)
const motsDe = t => new Set(String(t || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w.length >= 4 && !VIDES.has(plier(w)) && !/^\d+$/.test(w)));

// Un nom sans l'IA : les deux ou trois mots les plus propres à l'amas (présents dans
// plusieurs de ses titres, rares ailleurs). textes : ceux de l'amas ; df : Map mot → nombre
// de textes de toute la période qui l'ont ; total : ce nombre de textes.
export function nomParLesMots(textes, df, total) {
  const tf = new Map();
  for (const t of textes) for (const w of motsDe(t)) tf.set(w, (tf.get(w) || 0) + 1);
  const min = textes.length >= 4 ? 2 : 1;
  const l = [...tf].filter(([, k]) => k >= min)
    .map(([w, k]) => [w, (k / textes.length) * Math.log((total + 1) / (df.get(w) || 1))])
    .filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([w]) => w);
  return l.join(' · ');
}
export function frequences(textes) {
  const df = new Map();
  for (const t of textes) for (const w of motsDe(t)) df.set(w, (df.get(w) || 0) + 1);
  return df;
}

const quantile = (l, q) => { const t = Float64Array.from(l).sort(); return t[Math.floor(q * (t.length - 1))]; };

// La lecture. elements : [{ cle, v (vecteur), cartes: [{ i, t, genre, titre, x }] }] (une
// carte par moment : un événement qui se répète a plusieurs cartes et un seul vecteur) ;
// x : le couloir où la carte est aujourd'hui (0 au milieu, négatif à gauche).
// seuil : facultatif (sinon celui par défaut). Rend { seuil, seuilDefaut, amas, isolees,
// vecteurs, cartes } ; chaque amas : { n, nom, cartes (de la plus ancienne), genres
// { genre: nombre }, titres (les plus centraux), x { min, max, bas, haut, mediane,
// etendue }, meles (combien d'autres amas occupent les mêmes couloirs) } ; du plus gros
// au plus petit. null s'il y a moins de quatre vecteurs.
export function lireAmas(elements, { seuil = null, fusions = null } = {}) {
  let els = elements.filter(e => e && e.v && e.v.length && e.cartes?.length);
  if (els.length > VECTEURS_MAX) els = [...els].sort((a, b) => Math.max(...b.cartes.map(c => c.t)) - Math.max(...a.cartes.map(c => c.t))).slice(0, VECTEURS_MAX);
  if (els.length < 4) return null;
  for (const e of els) for (const c of e.cartes) delete c.ressemblance;   // d'une lecture précédente
  let d = Infinity;
  for (const e of els) d = Math.min(d, e.v.length);
  const vs = els.map(e => tronquer(e.v, Math.min(256, d)));
  const fs = fusions || arbre(vs);
  const seuilDefaut = seuilParDefaut(vs.length, fs);
  const s = seuil ?? seuilDefaut;
  const groupe = couper(vs.length, fs, s);
  const membres = new Map();
  groupe.forEach((g, k) => { if (!membres.has(g)) membres.set(g, []); membres.get(g).push(k); });
  const toutes = els.flatMap(e => e.cartes);
  const df = frequences(toutes.map(c => c.titre)), total = toutes.length;
  const amas = [], isolees = [];
  for (const ks of membres.values()) {
    const cartes = ks.flatMap(k => els[k].cartes).sort((a, b) => a.t - b.t);
    if (ks.length < TAILLE_MIN) { isolees.push(...cartes); continue; }
    // le centre, et la ressemblance de chaque vecteur au centre (les titres les plus centraux)
    const c = new Float32Array(vs[0].length);
    for (const k of ks) for (let j = 0; j < c.length; j++) c[j] += vs[k][j];
    const nc = Math.sqrt(scal(c, c)) || 1;
    const proche = new Map(ks.map(k => [els[k], scal(vs[k], c) / nc]));
    for (const k of ks) for (const x of els[k].cartes) x.ressemblance = Math.round(proche.get(els[k]) * 100) / 100;
    const genres = {};
    for (const x of cartes) genres[x.genre] = (genres[x.genre] || 0) + 1;
    const xs = cartes.map(x => x.x);
    const titres = [...ks].sort((a, b) => proche.get(els[b]) - proche.get(els[a])).map(k => els[k].cartes.at(-1).titre)
      .filter((t, j, l) => t && l.indexOf(t) === j).slice(0, 5);
    amas.push({ cartes, genres, titres, nom: nomParLesMots(cartes.map(x => x.titre), df, total),
      x: { min: Math.min(...xs), max: Math.max(...xs), bas: quantile(xs, 0.05), haut: quantile(xs, 0.95), mediane: quantile(xs, 0.5),
        etendue: quantile(xs, 0.95) - quantile(xs, 0.05) } });
  }
  amas.sort((a, b) => b.cartes.length - a.cartes.length);
  amas.forEach((a, k) => {
    a.n = k + 1;
    a.meles = amas.filter(b => b !== a && b.x.bas <= a.x.haut && a.x.bas <= b.x.haut).length;
  });
  isolees.sort((a, b) => a.t - b.t);
  return { seuil: s, seuilDefaut, amas, isolees, vecteurs: vs.length, cartes: total, fusions: fs };
}

// Le texte à copier, pour la séance de développement : de quoi voir les amas, leur
// éparpillement en X, et régler la lecture. sans : Map genre → cartes sans vecteur.
const deux = x => String(x).padStart(2, '0');
const date = t => { const d = new Date(t); return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())} ${deux(d.getHours())}:${deux(d.getMinutes())}`; };
const virgule = (x, k = 2) => x.toFixed(k).replace('.', ',');
const signe = x => (x > 0 ? '+' : '') + x;
const compte = o => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([g, k]) => `${g} ${k}`).join(', ');
export function texteAnalyse(r, { depuis, maintenant = Date.now(), sans = new Map(), noms = null } = {}) {
  const l = [];
  const nom = a => (noms && noms[a.n]) || a.nom || `amas ${a.n}`;
  l.push(`Florilège · le passé récent, lu par Flora · depuis le ${date(depuis).slice(0, 10)} · lu le ${date(maintenant)}`);
  const parGenre = {};
  for (const a of r.amas) for (const x of a.cartes) parGenre[x.genre] = (parGenre[x.genre] || 0) + 1;
  for (const x of r.isolees) parGenre[x.genre] = (parGenre[x.genre] || 0) + 1;
  l.push(`Cartes avec un sens lisible : ${r.cartes} (${compte(parGenre)}) ; vecteurs distincts : ${r.vecteurs}`);
  if (sans.size) l.push(`Sans vecteur : ${[...sans].reduce((s, [, k]) => s + k, 0)} (${compte(Object.fromEntries(sans))})`);
  l.push(`Seuil de ressemblance : ${virgule(r.seuil)} (par défaut ${virgule(r.seuilDefaut)}) · ${r.amas.length} amas · ${r.isolees.length} isolées`);
  const xs = [...r.amas.flatMap(a => a.cartes), ...r.isolees].map(x => x.x);
  if (xs.length) l.push(`X d'aujourd'hui, en couloirs (0 au milieu, négatif à gauche) : de ${signe(Math.min(...xs))} à ${signe(Math.max(...xs))}, médiane ${signe(quantile(xs, 0.5))}`);
  const ligne = x => `  ${date(x.t)} · ${x.genre} · ${x.titre || '(sans titre)'} · X ${signe(x.x)}` + (x.ressemblance != null ? ` · ${virgule(x.ressemblance)}` : '');
  for (const a of r.amas) {
    l.push('');
    l.push(`Amas ${a.n} · ${nom(a)} · ${a.cartes.length} cartes (${compte(a.genres)}) · X de ${signe(a.x.min)} à ${signe(a.x.max)}, `
      + `90 % entre ${signe(a.x.bas)} et ${signe(a.x.haut)} (${a.x.etendue} couloirs), médiane ${signe(a.x.mediane)} · mêlé à ${a.meles} autre${a.meles > 1 ? 's' : ''} amas`);
    for (const x of a.cartes) l.push(ligne(x));
  }
  if (r.isolees.length) {
    l.push('');
    l.push(`Isolées · ${r.isolees.length}`);
    for (const x of r.isolees) l.push(ligne(x));
  }
  return l.join('\n');
}
