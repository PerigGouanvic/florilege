// Ranger avec Flora (Perig, 17 déc. 2026 ; notes du 17 déc., séance 1 des floriliens).
//
// « Flora devrait m'aider » : on lui demande ce qu'on a posé de telle sorte, sur tel sujet,
// depuis tant de temps ; elle répartit ces cartes en amas et les montre un à un ; on lance
// les intrus ; accepté, un amas se resserre en X et ses cartes se lient à leurs voisines
// directes (des floriliens de contiguïté). Aucun nom, nulle part (Perig : « florilège capte
// la mouvance et le flux, il faut cesser de s'accrocher à des idées ; les liens font le
// travail ») : seuls les liens sont gardés, et un groupe n'est que des cartes reliées entre
// elles, à un moment (un maillage, une composante des liens).
//
// L'accroche, par le sens (le seul endroit où le sens compte une fois l'amas trouvé) :
//   prolongement : l'amas ressemble de près à un maillage ; il se pose contre lui, et ses
//                  cartes se lient aux voisines directes, celles du maillage comprises ;
//   branche      : il lui ressemble, de moins près ; un ou deux liens vers ses cartes les
//                  plus proches par le sens ;
//   union        : il ressemble à deux maillages ; un ou deux liens vers chacun ;
//   nouveau      : il ne ressemble à rien de maillé.
// Flora la propose ; on l'accepte avec l'amas, ou on accepte l'amas sans elle.
//
// Ce fichier ne touche ni l'espace ni le téléphone : il calcule. florilege.js montre,
// place et garde.

import { lireAmas } from './amas.js?v=20261212-2330';

const scal = (a, b) => { let s = 0; const n = Math.min(a.length, b.length); for (let i = 0; i < n; i++) s += a[i] * b[i]; return s; };
const plier = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Les deux actions de Flora (flora-contrat.js, ACTIONS ; ajoutées par le cerveau)
export const ACTIONS_RANGER = {
  ranger:     'ranger des cartes avec elle : Florilège choisit celles de la sorte, de la période et du sujet demandés (au moins un des trois), les répartit en amas, les lui montre un à un ; elle lance les intrus, puis accepte : l\'amas se resserre et ses cartes se lient à leurs voisines { sorte?, debut?, fin?, sujet? }  sorte : "vidéo TikTok", "conversation", "note", "photo", "agenda", "partage"… ; sujet : quelques mots de ce qui compte',
  selectionner: 'entourer tout ce qui est relié à une carte (ses liens, de proche en proche), pour qu\'elle le déplace d\'un bloc en glissant l\'une de ces cartes { id }',
};

// ── La demande ──────────────────────────────────────────────────────────────
// Les sortes, telles que flora-scene.js les dit à l'IA (sorteDe), et les mots qui y mènent.
export const SORTES = {
  'conversation': /conv|session d'?ia|chat/,
  'vidéo TikTok': /tik ?tok|video tiktok|^(?:mes |les )?videos?$/,
  'vidéo partagée': /video partagee|youtube/,
  'note': /^notes?$|ecrit/,
  'partage': /partage|lien/,
  'photo': /photo/,
  'agenda': /agenda|evenement|rendez/,
  'image reçue': /image/,
  'session ailleurs': /ailleurs/,
};
// un mot de l'IA (« tiktok », « vidéos TikTok », « notes ») → la sorte, ou null
export function sorteDuMot(mot) {
  const m = plier(mot).trim();
  if (!m) return null;
  for (const [s, re] of Object.entries(SORTES)) if (plier(s) === m || re.test(m)) return s;
  return null;
}

export const SUJET_PLANCHER = 0.2, SUJET_RELATIF = 0.6, SUJET_MAX = 150;
export const CARTES_MAX = 400;   // au-delà, les plus récentes

// Choisir les cartes : elements, ceux de florilege.js (elementsRecents, sans la sorte) :
// { cle, v, cartes: [{ i, lien, t, genre }] }. Un élément entre si l'une de ses cartes est
// de la sorte et de la période demandées ; avec un sujet (q : son vecteur, projeté comme les
// cartes), seulement s'il en a le sens (assez proche dans l'absolu et pas trop loin du
// meilleur, comme les sœurs). exclure : les liens des cartes déjà maillées (on ne range pas
// deux fois ; elles servent à l'accroche).
export function choisir(elements, { sortes = [], debut = null, fin = null, q = null, exclure = new Set() } = {}) {
  const avecSorte = new Set(sortes);
  const bonne = c => (!avecSorte.size || avecSorte.has(c.genre)) && (debut == null || c.t >= debut) && (fin == null || c.t <= fin) && !exclure.has(c.lien);
  let r = elements.filter(e => e.v && e.cartes.some(bonne)).map(e => ({ ...e, cartes: e.cartes.filter(bonne) }));
  if (q) {
    const notes = r.map(e => ({ e, s: scal(e.v, q) })).sort((a, b) => b.s - a.s);
    const seuil = notes.length ? Math.max(SUJET_PLANCHER, notes[0].s * SUJET_RELATIF) : 1;
    r = notes.filter(x => x.s >= seuil).slice(0, SUJET_MAX).map(x => x.e);
  }
  if (r.length > CARTES_MAX) r = [...r].sort((a, b) => b.cartes[0].t - a.cartes[0].t).slice(0, CARTES_MAX);
  return r;
}

// Les amas de la sélection (amas.js) : des listes d'éléments, du plus gros au plus petit.
// Peu de cartes (moins de six) : un seul amas. Les isolées ne sont pas proposées.
export const UN_SEUL_SOUS = 6;
export function amasDe(elements) {
  if (elements.length < 2) return { amas: [], isolees: elements.length, seules: [...elements] };
  if (elements.length < UN_SEUL_SOUS) return { amas: [elements], isolees: 0, seules: [] };
  const r = lireAmas(elements);
  if (!r || !r.amas.length) return { amas: [elements], isolees: 0, seules: [] };
  const parLien = new Map(elements.flatMap(e => e.cartes.map(c => [c.lien, e])));
  const amas = r.amas.map(a => [...new Set(a.cartes.map(c => parLien.get(c.lien)).filter(Boolean))]).filter(l => l.length >= 2);
  const dedans = new Set(amas.flat());
  const seules = elements.filter(e => !dedans.has(e));
  return { amas, isolees: seules.length, seules };
}

// ── Dire le compte ──────────────────────────────────────────────────────────
// (Perig, 29 déc. : « il m'en a fourni seulement 4 alors qu'il y en a des dizaines ».) Ce qui répond à la
// demande, et ce que chaque carte devient : rien n'est écarté sans le dire. t : { total, amas, nAmas, seules,
// sansSens, reliees, trop } (des cartes).
export function direLeTri(t, quoi = 'cartes répondent à ta demande') {
  const n = (k, un, des) => `${k.toLocaleString('fr-CA')} ${k > 1 ? des : un}`;
  return [`**${n(t.total, quoi.replace(/^cartes répondent/, 'carte répond'), quoi)}.**`,
    t.nAmas ? `- ${n(t.amas, 'va', 'vont')} ensemble, en ${n(t.nAmas, 'amas', 'amas')} ;` : '- je n\'y vois aucun amas ;',
    t.seules && `- ${n(t.seules, 'ne ressemble', 'ne ressemblent')} pas assez aux autres ;`,
    t.minces && `- ${n(t.minces, 'n\'a que quelques mots', 'n\'ont que quelques mots')} : trop peu pour comparer ;`,
    t.sansSens && `- ${n(t.sansSens, 'n\'a pas de sens que je lise', 'n\'ont pas de sens que je lise')} (une photo, un lien seul, une carte pas encore vectorisée) ;`,
    t.reliees && `- ${n(t.reliees, 'est déjà reliée', 'sont déjà reliées')} : je n'y touche pas ;`,
    t.trop && `- ${n(t.trop, 'plus ancienne attend', 'plus anciennes attendent')} : j'en prends ${CARTES_MAX} à la fois ;`,
  ].filter(Boolean).join('\n').replace(/ ;$/, '.');
}

// ── Les maillages ───────────────────────────────────────────────────────────
// liens : [{ a, b }] (liens.js). Rend { de: Map lien → numéro, membres: [[liens]] }.
export function maillages(liens) {
  const pere = new Map();
  const trouver = x => { while (pere.get(x) !== x) { pere.set(x, pere.get(pere.get(x))); x = pere.get(x); } return x; };
  const unir = (a, b) => { if (!pere.has(a)) pere.set(a, a); if (!pere.has(b)) pere.set(b, b); const ra = trouver(a), rb = trouver(b); if (ra !== rb) pere.set(ra, rb); };
  for (const l of liens) if (l && l.a && l.b) unir(l.a, l.b);
  const par = new Map();
  for (const x of pere.keys()) { const r = trouver(x); if (!par.has(r)) par.set(r, []); par.get(r).push(x); }
  const membres = [...par.values()], de = new Map();
  membres.forEach((m, k) => { for (const x of m) de.set(x, k); });
  return { de, membres };
}
// tout ce qui est relié à une carte (elle comprise)
export function relieesA(lien, liens) {
  const { de, membres } = maillages(liens);
  return de.has(lien) ? membres[de.get(lien)] : [lien];
}

// ── Les voisines directes ───────────────────────────────────────────────────
// points : [{ k, x, y }] dans une même unité (florilege.js : couloirs et hauteurs de carte).
// Deux points sont voisins directs si aucun autre n'est dans le cercle dont ils sont le
// diamètre (le graphe de Gabriel) : dans un quadrillage 3 × 3, chacun se lie à ceux de sa
// rangée et de sa colonne qui le touchent, pas en diagonale, et la première rangée ne se lie à
// la troisième que par la deuxième (Perig, 15 déc. : « un quadrillage élastique »).
// Pour aller vite, on ne regarde que les VOISINS_MAX plus proches de chacun.
// seulement(k) : ne garder que les liens qui touchent un point pour lequel c'est vrai.
export const VOISINS_MAX = 10;
export function voisinesDirectes(points, { seulement = null } = {}) {
  const n = points.length, paires = new Set(), r = [];
  const d2 = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  for (let i = 0; i < n; i++) {
    if (seulement && !seulement(points[i].k)) continue;
    const proches = points.map((q, j) => [j, d2(points[i], q)]).filter(([j]) => j !== i).sort((a, b) => a[1] - b[1]).slice(0, VOISINS_MAX);
    for (const [j] of proches) {
      const a = Math.min(i, j), b = Math.max(i, j), cle = a + ':' + b;
      if (paires.has(cle)) continue;
      paires.add(cle);
      const p = points[a], q = points[b], mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2, rr = d2(p, q) / 4;
      let libre = true;
      for (let m = 0; m < n && libre; m++) {
        if (m === a || m === b) continue;
        if ((points[m].x - mx) ** 2 + (points[m].y - my) ** 2 <= rr * (1 + 1e-9)) libre = false;   // (sur le cercle aussi : pas de diagonale dans un quadrillage)
      }
      if (libre) r.push([p.k, q.k]);
    }
  }
  return r;
}

// ── L'accroche ──────────────────────────────────────────────────────────────
// Pour chaque maillage, q : ce que l'amas lui ressemble, rapporté à ce que l'amas se
// ressemble à lui-même. Pour chaque carte de l'amas, sa plus proche dans le maillage, puis la
// moyenne ; divisé par la même chose à l'intérieur de l'amas (sa plus proche parmi les autres).
// q ≥ PROLONGE : prolongement ; q ≥ BRANCHE : branche ; deux maillages ≥ BRANCHE : union.
// Des estimations, à régler à l'essai (l'analyse copiée les dit).
export const PROLONGE = 0.92, BRANCHE = 0.75, LIENS_ACCROCHE = 2;
const moyenne = l => l.reduce((a, b) => a + b, 0) / (l.length || 1);
// amas : [{ lien, v }] ; mailles : [[{ lien, v }]] (les cartes de chaque maillage qui ont un vecteur)
export function accroche(amas, mailles) {
  if (amas.length < 1 || !mailles.length) return { sorte: 'nouveau', avec: [], liens: [], q: [] };
  const interne = amas.length > 1 ? moyenne(amas.map(a => Math.max(...amas.filter(b => b !== a).map(b => scal(a.v, b.v))))) : 1;
  const notes = mailles.map((m, k) => {
    if (!m.length) return { k, q: 0, paires: [] };
    const paires = amas.map(a => { let best = null; for (const b of m) { const s = scal(a.v, b.v); if (!best || s > best.s) best = { a: a.lien, b: b.lien, s }; } return best; });
    return { k, q: moyenne(paires.map(p => p.s)) / (interne || 1), paires: paires.sort((x, y) => y.s - x.s) };
  }).sort((x, y) => y.q - x.q);
  const q = notes.map(n => ({ maillage: n.k, q: Math.round(n.q * 100) / 100 }));
  const liensVers = n => { const vus = new Set(), r = []; for (const p of n.paires) { if (r.length >= LIENS_ACCROCHE) break; if (vus.has(p.a)) continue; vus.add(p.a); r.push([p.a, p.b]); } return r; };
  const [n1, n2] = notes;
  if (n1.q >= PROLONGE && !(n2 && n2.q >= BRANCHE)) return { sorte: 'prolongement', avec: [n1.k], liens: [], q };
  if (n1.q >= BRANCHE && n2 && n2.q >= BRANCHE) return { sorte: 'union', avec: [n1.k, n2.k], liens: [...liensVers(n1), ...liensVers(n2)], q };
  if (n1.q >= BRANCHE) return { sorte: 'branche', avec: [n1.k], liens: liensVers(n1), q };
  return { sorte: 'nouveau', avec: [], liens: [], q };
}

// Le couloir où l'amas se resserre. couloirs : ceux de ses cartes aujourd'hui ; mailles :
// pour chaque maillage, les couloirs de ses cartes. Prolongement : au milieu du maillage (ses
// cartes s'y glissent, autour des siennes) ; branche : à côté, du côté où sont ses cartes,
// à deux couloirs du bord ; union : entre les deux ; nouveau : là où sont ses cartes (la
// médiane), en attendant qu'on le place (Perig : « il faut qu'on puisse déplacer le groupe
// selon notre compréhension de notre propre psychisme »).
export const ECART_BRANCHE = 2;
const mediane = l => { const s = [...l].sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : 0; };
export function couloirCible(a, couloirs, mailles) {
  const ici = Math.round(mediane(couloirs));
  if (a.sorte === 'prolongement') return Math.round(mediane(mailles[a.avec[0]]));
  if (a.sorte === 'union') return Math.round((mediane(mailles[a.avec[0]]) + mediane(mailles[a.avec[1]])) / 2);
  if (a.sorte === 'branche') {
    const m = mailles[a.avec[0]], lo = Math.min(...m), hi = Math.max(...m), c = mediane(m);
    return ici <= c ? lo - ECART_BRANCHE - 1 : hi + ECART_BRANCHE + 1;
  }
  return ici;
}

export const DIRE_ACCROCHE = {
  prolongement: 'il prolonge',
  branche: 'il part en branche de',
  union: 'il unit',
  nouveau: 'il ne ressemble à rien de déjà relié',
};
