// Le débroussaillage : les grands groupes d'une vie, trouvés dans les vecteurs
// des conversations, pour l'entrevue d'accueil.
//
// À quoi ça sert : Flora dit « ta vie semble s'organiser en N grands
// groupes » et demande à la personne comment elle les organise. Les groupes
// ne disent que ce qui se ressemble ; c'est la personne qui les place en X,
// fondement à gauche, ouverture ou clôture à droite (ETAT.md, concept 9).
//
// Comment : les vecteurs sont ramenés à leurs 256 premières dimensions (les
// modèles « Matriochka », comme Qwen3 Embedding, le permettent), puis k-moyennes
// sur la sphère. Le nombre de groupes : voir nombreDeDepart. Tout se fait
// dans le téléphone, sans IA.

export const DIM = 256;

// Un hasard qu'on peut rejouer (les essais redonnent les mêmes groupes).
export function hasard(graine = 1) {
  let a = graine >>> 0 || 1;
  return () => { a ^= a << 13; a >>>= 0; a ^= a >>> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; };
}

export function tronquer(v, d = DIM) {
  const n = Math.min(d, v.length), r = new Float32Array(n);
  let s = 0;
  for (let i = 0; i < n; i++) { r[i] = v[i]; s += v[i] * v[i]; }
  s = Math.sqrt(s) || 1;
  for (let i = 0; i < n; i++) r[i] /= s;
  return r;
}

const scal = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };

// k-moyennes sphériques (k-means++ pour commencer). Rend { centres, groupe: Int32Array }.
export function kmoyennes(X, k, { tours = 25, alea = hasard(7) } = {}) {
  const n = X.length, d = X[0].length;
  k = Math.min(k, n);
  const centres = [X[Math.floor(alea() * n)]];
  const proche = new Float64Array(n).fill(Infinity);
  while (centres.length < k) {
    const c = centres[centres.length - 1];
    let total = 0;
    for (let i = 0; i < n; i++) { const dd = Math.max(0, 1 - scal(X[i], c)); if (dd < proche[i]) proche[i] = dd; total += proche[i] * proche[i]; }
    let r = alea() * total, j = 0;
    for (; j < n - 1; j++) { r -= proche[j] * proche[j]; if (r <= 0) break; }
    centres.push(X[j]);
  }
  const groupe = new Int32Array(n).fill(-1);
  let C = centres.map(c => Float32Array.from(c));
  for (let t = 0; t < tours; t++) {
    let change = 0;
    for (let i = 0; i < n; i++) {
      let m = -Infinity, g = 0;
      for (let j = 0; j < k; j++) { const s = scal(X[i], C[j]); if (s > m) { m = s; g = j; } }
      if (groupe[i] !== g) { groupe[i] = g; change++; }
    }
    const somme = Array.from({ length: k }, () => new Float64Array(d)), compte = new Int32Array(k);
    for (let i = 0; i < n; i++) { const s = somme[groupe[i]]; const x = X[i]; for (let q = 0; q < d; q++) s[q] += x[q]; compte[groupe[i]]++; }
    C = somme.map((s, j) => compte[j] ? tronquer(s, d) : X[Math.floor(alea() * n)]);
    if (!change) break;
  }
  return { centres: C, groupe };
}

// Le nombre de groupes au départ. Sur des vecteurs de texte, aucun nombre
// « naturel » ne se dégage (essai du 5 déc. : silhouettes toutes faibles et
// presque égales de 5 à 25) ; on part d'un nombre qui se lit d'un coup d'œil,
// selon la quantité, et la personne en demande plus ou moins à Flora.
export const nombreDeDepart = n => Math.max(5, Math.min(20, Math.round(Math.sqrt(n / 50))));

const pause = () => new Promise(r => setTimeout(r, 0));

// elements : [{ uuid, v (vecteur), titre, t }] → { k, groupes, membres }
//   groupes : [{ n, taille, titres (les plus typiques), debut, fin }]
//   membres : { uuid: [groupe, second groupe, similarité au premier, au second] }
export async function debroussailler(elements, { k = null, titres = 12, alea = hasard(11), progres = () => {} } = {}) {
  const X = elements.map(e => tronquer(e.v));
  const n = X.length;
  if (n < 20) throw new Error(`trop peu de conversations (${n}) pour trouver des groupes`);
  const kBon = Math.max(2, Math.min(k || nombreDeDepart(n), 40, Math.floor(n / 4)));
  progres({ etape: 'groupes', k: kBon });
  await pause();
  // trois départs, on garde celui dont les membres sont le plus près de leur centre
  let meilleur = null;
  for (let essai = 0; essai < 3; essai++) {
    const r = kmoyennes(X, kBon, { tours: 30, alea });
    let q = 0; for (let i = 0; i < n; i++) q += scal(X[i], r.centres[r.groupe[i]]);
    if (!meilleur || q > meilleur.q) meilleur = { ...r, q };
    await pause();
  }
  const { centres, groupe } = meilleur;
  const membres = {}, par = Array.from({ length: kBon }, () => []);
  for (let i = 0; i < n; i++) {
    let g1 = -1, g2 = -1, s1 = -Infinity, s2 = -Infinity;
    for (let j = 0; j < kBon; j++) {
      const s = scal(X[i], centres[j]);
      if (s > s1) { g2 = g1; s2 = s1; g1 = j; s1 = s; } else if (s > s2) { g2 = j; s2 = s; }
    }
    g1 = groupe[i];
    if (g1 === g2) { g2 = -1; s2 = -1; }
    membres[elements[i].uuid] = [g1, g2, Math.round(s1 * 1000) / 1000, Math.round(s2 * 1000) / 1000];
    par[g1].push([s1, i]);
  }
  // numérotés du plus gros au plus petit, à partir de 1
  const ordre = par.map((l, j) => [l.length, j]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  const num = new Map(ordre.map((j, r) => [j, r + 1]));
  for (const u in membres) { const x = membres[u]; x[0] = num.get(x[0]); x[1] = x[1] < 0 ? 0 : num.get(x[1]); }
  const groupes = ordre.map(j => {
    const l = par[j].sort((a, b) => b[0] - a[0]);
    const ts = l.map(([, i]) => elements[i].t).filter(Number.isFinite).sort((a, b) => a - b);
    return { n: num.get(j), taille: l.length, titres: l.slice(0, titres).map(([, i]) => String(elements[i].titre || '').slice(0, 120)),
      debut: ts[0] ?? null, fin: ts[ts.length - 1] ?? null };
  });
  return { k: kBon, groupes, membres };
}

// ─── L'ordre choisi par la personne ─────────────────────────────────────
// ordre : liste de gauche à droite ; chaque place est un numéro de groupe, ou
// une liste de numéros (des groupes réunis, qui partagent la même place).
// Rend Map numéro → place (0 = tout à gauche), et le nombre de places.
export function places(ordre) {
  const p = new Map();
  let r = 0;
  for (const x of ordre || []) {
    const l = (Array.isArray(x) ? x : [x]).map(Number).filter(g => Number.isInteger(g) && g > 0 && !p.has(g));
    if (!l.length) continue;
    for (const g of l) p.set(g, r);
    r++;
  }
  return { place: p, n: r };
}

// La place d'une conversation en X, entre 0 et n−1 (ou null si son groupe n'est
// pas placé). À cheval entre deux groupes placés (similarités proches), elle
// va vers le second, jusqu'à mi-chemin.
export function placeDe(m, pl) {
  if (!m) return null;
  const [g1, g2, s1, s2] = m;
  const a = pl.place.get(g1);
  if (a === undefined) return null;
  const b = g2 ? pl.place.get(g2) : undefined;
  if (b === undefined || b === a) return a;
  const w = Math.max(0, Math.min(0.5, 0.5 - (s1 - s2) * 5));   // écart ≥ 0,1 : chez soi ; égalité : à mi-chemin
  return a + (b - a) * w;
}

// Vérifier l'ordre proposé par Flora : { ordre, noms } ou { erreur }.
export function verifierOrdre(args, groupes) {
  const connus = new Set(groupes.map(g => g.n));
  const brut = args?.ordre;
  if (!Array.isArray(brut) || !brut.length) return { erreur: 'ordonnerGroupes : il faut "ordre", une liste de numéros de groupes, de gauche à droite' };
  const vus = new Set(), ordre = [];
  for (const x of brut) {
    const l = (Array.isArray(x) ? x : [x]).map(v => Number(String(v).replace(/[^\d]/g, ''))).filter(g => connus.has(g) && !vus.has(g));
    if (!l.length) continue;
    l.forEach(g => vus.add(g));
    ordre.push(l.length === 1 ? l[0] : l);
  }
  if (!ordre.length) return { erreur: `ordonnerGroupes : aucun de ces numéros n'est un groupe (les groupes vont de 1 à ${groupes.length})` };
  const noms = {};
  if (args.noms && typeof args.noms === 'object') for (const [k, v] of Object.entries(args.noms)) {
    const g = Number(k); if (connus.has(g) && String(v).trim()) noms[g] = String(v).trim().slice(0, 60);
  }
  return { ordre, noms };
}
