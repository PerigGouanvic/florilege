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
// Un plancher (Perig, 12 déc. : « 4c ») : un groupe aux cartes mêlées (des intrus gardés par
// mégarde) avait un seuil effondré, et 1 622 cartes « pouvaient y entrer ». Sans ce que les
// cartes d'une même sorte ont en commun (sansLaSorte), deux cartes sans rapport sont vers 0 ;
// SEUIL_MIN est une estimation, à régler sur les ressemblances de l'analyse copiée.
export const ECARTS = 3, SEUIL_MIN = 0.2;
export function centreEtSeuil(vs) {
  const ws = vs.filter(v => v && v.length).map(v => tronquer(v, DIM_CENTRE));
  if (!ws.length) return null;
  const c = new Float32Array(ws[0].length);
  for (const w of ws) for (let j = 0; j < c.length; j++) c[j] += w[j];
  const centre = tronquer(c, c.length);
  if (ws.length < 3) return { centre, seuil: Math.max(SEUIL_MIN, Math.min(...ws.map(w => scal(w, centre))) - 0.1) };
  const rs = ws.map(w => { const a = c.map((x, j) => x - w[j]); return scal(w, a) / (Math.sqrt(scal(a, a)) || 1); });
  const med = quantile(rs, 0.5), mad = quantile(rs.map(r => Math.abs(r - med)), 0.5);
  return { centre, seuil: Math.max(SEUIL_MIN, med - ECARTS * Math.max(mad * 1.4826, 0.02) - MARGE) };
}
const arrondir = v => Array.from(v, x => Math.round(x * 1e4) / 1e4);
export const estDe = (g, e) => g.cles.includes(e.cle) || e.cartes.some(c => g.liens.includes(c.lien));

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
// Un centre d'intérêt (Perig, 12 déc., après le troisième essai : les amas trouvés par
// Flora seule sont « très disparates » ; on renverse) : la personne le nomme, et le vecteur
// de son nom (requete) sert de centre tant que le groupe a moins de MEMBRES_SEUIL cartes.
// Sans seuil : ses candidates sont les PROPOSEES libres les plus proches.
export const MEMBRES_SEUIL = 3, PROPOSEES = 30;
export function nouveauCentre(g, { nom, vecteur, maintenant = Date.now() }) {
  const q = arrondir(tronquer(vecteur, DIM_CENTRE));
  const id = Math.max(0, ...g.groupes.map(x => x.id)) + 1;
  const groupe = { id, nom: String(nom || `centre ${id}`).trim(), cles: [], liens: [], exclues: [], centre: q, seuil: null, requete: q, quand: maintenant };
  g.groupes.push(groupe);
  return groupe;
}
// Le centre d'un centre d'intérêt qui a peu de cartes : son nom et elles, ensemble.
function centreAvecRequete(requete, vs) {
  const c = Float32Array.from(requete);
  for (const v of vs) { const w = tronquer(v, DIM_CENTRE); for (let j = 0; j < c.length; j++) c[j] += w[j]; }
  return tronquer(c, c.length);
}
// Le centre (et le seuil) d'un groupe d'après ses cartes, comme le garde le téléphone : un
// centre d'intérêt qui a moins de MEMBRES_SEUIL cartes, son nom et elles ensemble, sans seuil
// (il cherche) ; sinon, ses cartes seules. Rend { centre, seuil (null : il cherche) } ou null.
export function centreDe(requete, vs) {
  vs = vs.filter(v => v && v.length);
  if (requete && requete.length && vs.length < MEMBRES_SEUIL) return { centre: centreAvecRequete(requete, vs), seuil: null };
  return centreEtSeuil(vs);
}

// Ressortir du fond (Perig, 12 déc., après le sixième essai : « physique fondamentale — 11
// cartes · 974 pourraient y entrer », « soccer — 131 cartes · 1 065 », « toujours
// impraticable ») : dans tout l'espace, des milliers de cartes, un seuil absolu laisse passer
// un millier de cartes à peine plus proches que les autres. Une carte n'est proposée que si
// elle ressort du fond : sa ressemblance au centre comparée à celles de toutes les cartes de
// sa sorte (médiane et écart robuste ; une conversation, jugée par son meilleur passage, est
// comparée aux autres conversations, jugées de même ; une vidéo aux vidéos). ecart : de
// combien d'écarts elle dépasse la médiane de sa sorte. Un groupe propose ce qui dépasse
// FOND_ECARTS ; un centre d'intérêt qui cherche, ses PROPOSEES meilleures au-delà de
// FOND_CHERCHE. Les candidates viennent par écart décroissant.
export const FOND_ECARTS = 4, FOND_CHERCHE = 2;
const FOND_NEUTRE = { m: 0, s: 0.1 };
const statFond = l => { const m = quantile(l, 0.5); return { m, s: Math.max(1.4826 * quantile(l.map(r => Math.abs(r - m)), 0.5), 0.01) }; };
export function noter(pool, centre, w) {
  const rs = pool.map(e => scal(w(e), centre));
  const parSorte = new Map();
  pool.forEach((e, k) => { const s = e.cartes?.[0]?.genre || ''; if (!parSorte.has(s)) parSorte.set(s, []); parSorte.get(s).push(rs[k]); });
  // trop peu de cartes pour mesurer un fond (les essais, un espace qui commence) : un fond neutre,
  // des cartes sans rapport vers 0, à un dixième près
  const tout = rs.length >= SORTE_MIN ? statFond(rs) : FOND_NEUTRE;
  const fond = new Map([...parSorte].map(([s, l]) => [s, l.length >= SORTE_MIN ? statFond(l) : tout]));
  return pool.map((e, k) => { const f = fond.get(e.cartes?.[0]?.genre || ''); return { e, r: rs[k], ecart: (rs[k] - f.m) / f.s }; });
}
const arrondi2 = x => Math.round(x * 100) / 100;
// Les lots (Perig, 12 déc., septième essai : « il faut traiter ce qui est relativement
// récent » ; « On devrait faire une batch récente, puis la précédente, etc. De proche en proche
// on arrivera aux pplx et on les groupera pragmatiquement ») : les sens de l'espace, du plus
// récent au plus ancien, par lots de 2 000 (e.lot : 0 le plus récent). Un groupe propose
// d'abord ce qui est du lot qu'on traite, puis, si l'on continue, des lots d'avant ; jamais
// des lots plus récents (déjà traités).
const lotDe = x => x.e?.lot ?? x.lot ?? 0;
const parLotPuisEcart = (a, b) => lotDe(a) - lotDe(b) || b.ecart - a.ecart;
// les candidates d'un groupe parmi les notes : celles qui ressortent (et passent son seuil),
// ou, s'il cherche, ses proposees meilleures ; du lot qu'on traite d'abord, puis par écart
export function choisir(notes, { seuil = null, proposees = PROPOSEES, lot = 0 } = {}) {
  const t = notes.filter(n => lotDe(n) >= lot && (seuil == null ? n.ecart >= FOND_CHERCHE : n.ecart >= FOND_ECARTS && n.r >= seuil)).sort(parLotPuisEcart);
  return (seuil == null ? t.slice(0, proposees) : t).map(n => ({ e: n.e, ressemblance: arrondi2(n.r), ecart: Math.round(n.ecart * 10) / 10, lot: lotDe(n) }));
}

// Affiner pendant la revue (Perig, 12 déc. : « Je pense que ça permet d'affiner la recherche à
// chaque itération », puis « 3a ») : après chaque page gardée, le centre se refait avec elle
// (le nom d'un centre d'intérêt et ses cartes ; dès MEMBRES_SEUIL, ses cartes seules, et leur
// seuil), et ce qui reste à voir se reclasse. cartes : celles du groupe et celles gardées ;
// pool : les cartes d'aucun groupe ; w : le vecteur d'une carte pour ce groupe ; vues : les
// clés déjà vues, renvoyées, ou que le groupe a renvoyées ; proposees : ce qu'un centre qui
// cherche peut encore montrer dans cette passe. Rend { centre, seuil, suite } ou null.
export function affiner({ requete = null, cartes = [], pool = [], w, vues = new Set(), proposees = PROPOSEES, lot = 0 }) {
  const cs = centreDe(requete, cartes.map(w));
  if (!cs) return null;
  return { ...cs, suite: choisir(noter(pool.filter(e => !vues.has(e.cle)), cs.centre, w), { seuil: cs.seuil, proposees, lot }) };
}

// Ce qui entre dans un groupe après sa revue (ses candidats gardés) et ce qui en a été renvoyé.
// membres : les vecteurs de ceux qui en sont déjà (dans la lecture), pour refaire le centre.
export function ajouterAuGroupe(g, id, { elements = [], exclues = [], membres = [] }) {
  const groupe = g.groupes.find(x => x.id === id);
  if (!groupe) return null;
  groupe.cles = [...new Set([...groupe.cles, ...elements.map(e => e.cle)])];
  groupe.liens = [...new Set([...groupe.liens, ...elements.flatMap(e => e.cartes.map(c => c.lien))])];
  groupe.exclues = [...new Set([...groupe.exclues, ...exclues])];
  const vs = [...membres, ...elements].map(e => e.v).filter(v => v && v.length);
  if (groupe.requete && vs.length < MEMBRES_SEUIL) groupe.centre = arrondir(centreAvecRequete(groupe.requete, vs));
  else {
    const cs = centreEtSeuil(vs);
    if (cs) { groupe.centre = arrondir(cs.centre); groupe.seuil = Math.round(cs.seuil * 1e4) / 1e4; }
  }
  groupe.quand = Date.now();
  return groupe;
}

// Ce que les cartes d'une même sorte ont toutes en commun, retiré (Perig, 12 déc., troisième
// essai : un amas de 1 426 cartes sur 2 062, où les conversations se ressemblaient d'être
// des questions à une IA, et les vidéos d'être décrites « This video… ») : la direction
// moyenne de chaque sorte de SORTE_MIN cartes au moins (sinon celle de toutes), ôtée de
// chaque vecteur, qui est renormé. Une projection plutôt qu'une soustraction de la moyenne : une
// carte qui ne ressemble à rien n'y gagne pas de ressemblance avec les autres qui ne
// ressemblent à rien. Rend des éléments neufs ({ ...e, v, v0 : le vecteur d'avant, pour
// chercher le passage d'une conversation) ; la sorte, celle de leur première carte (genre).
export const SORTE_MIN = 30;
// La base des directions communes (Gram-Schmidt) : les sortes assez nombreuses ; sinon (toutes
// petites), la direction de toutes ensemble (pas les deux : celle de toutes, moins celles des
// grandes, serait celle des petites).
export function baseSansSorte(elements, { min = SORTE_MIN } = {}) {
  if (elements.length < 2) return [];
  const ws = elements.map(e => tronquer(e.v, DIM_CENTRE)), d = ws[0].length;
  const parSorte = new Map(), tout = new Float32Array(d);
  elements.forEach((e, k) => {
    const s = e.cartes?.[0]?.genre || '';
    if (!parSorte.has(s)) parSorte.set(s, { n: 0, m: new Float32Array(d) });
    const x = parSorte.get(s);
    x.n++;
    for (let j = 0; j < d; j++) { x.m[j] += ws[k][j]; tout[j] += ws[k][j]; }
  });
  const base = [];
  const grandes = [...parSorte.values()].filter(x => x.n >= min).map(x => x.m);
  for (const m of grandes.length ? grandes : [tout]) {
    const u = Float32Array.from(m);
    for (const b of base) { const p = scal(u, b); for (let j = 0; j < d; j++) u[j] -= p * b[j]; }
    const n = Math.sqrt(scal(u, u));
    if (n > 1e-6 * Math.sqrt(scal(m, m))) base.push(u.map(x => x / n));
  }
  return base;
}
// un vecteur sans les directions de la base, renormé (tel quel s'il n'en reste presque rien)
export function projeter(v, base) {
  const w = tronquer(v, DIM_CENTRE), r = Float32Array.from(w), d = r.length;
  for (const b of base) { if (b.length !== d) continue; const p = scal(r, b); for (let j = 0; j < d; j++) r[j] -= p * b[j]; }
  return scal(r, r) > 1e-6 ? tronquer(r, d) : w;
}
export function sansLaSorte(elements, { min = SORTE_MIN } = {}) {
  const base = baseSansSorte(elements, { min });
  return elements.map(e => ({ ...e, v: projeter(e.v, base), v0: tronquer(e.v, DIM_CENTRE) }));
}

// Partager la lecture : pour chaque groupe gardé, ses membres présents et ses candidats (les
// cartes d'aucun groupe assez proches de son centre, du plus proche au moins proche ; un
// candidat ne va qu'au groupe dont il est le plus proche, jamais à celui qui l'a renvoyé).
// Rend { groupes: [{ groupe, membres (du plus central), rMembres (leur ressemblance),
// candidats: [{ e, ressemblance }], cherche }], libres }. libres : les cartes d'aucun groupe,
// candidates comprises (Perig, 12 déc. : « 4c » ; ce ne sont que des propositions, et les
// amas, avant, n'avaient plus que 21 cartes où chercher).
// Un groupe qui a assez de cartes dans la lecture est jugé par elles (son centre et son
// seuil refaits, dans l'espace de cette lecture) ; sinon par son centre gardé. Un centre
// d'intérêt sans seuil encore (cherche) : ses PROPOSEES plus proches.
// vecteurs : Map id de groupe → Map clé → vecteur, ce qui représente une carte pour ce groupe
// (une conversation : son passage le plus proche du groupe, plutôt que la moyenne des siens ;
// Perig, 12 déc. : « 4a »).
// lot : celui qu'on traite (les candidates de ce lot d'abord, puis des lots d'avant).
export function partager(elements, g, { proposees = PROPOSEES, vecteurs = null, lot = 0 } = {}) {
  const parGroupe = g.groupes.map(groupe => {
    const vs = vecteurs && vecteurs.get(groupe.id);
    return { groupe, membres: [], candidats: [], centre: groupe.centre?.length ? Float32Array.from(groupe.centre) : null, seuil: groupe.seuil,
      ws: vs && vs.size ? new Map([...vs].map(([k, v]) => [k, tronquer(v, DIM_CENTRE)])) : null };
  });
  const restants = [];
  for (const e of elements) {
    const de = parGroupe.find(x => estDe(x.groupe, e));
    if (de) de.membres.push(e); else restants.push(e);
  }
  const ws = new Map(elements.map(e => [e, tronquer(e.v, DIM_CENTRE)]));
  const wDe = (x, e) => (x.ws && x.ws.get(e.cle)) || ws.get(e);
  for (const x of parGroupe) {
    if (x.membres.length >= MEMBRES_SEUIL) { const cs = centreEtSeuil(x.membres.map(e => wDe(x, e))); if (cs) { x.centre = cs.centre; x.seuil = cs.seuil; } }
    else if (x.groupe.requete && x.membres.length) x.centre = centreAvecRequete(x.groupe.requete, x.membres.map(e => wDe(x, e)));
    x.cherche = x.seuil == null;
    if (!x.cherche && x.seuil != null) x.seuil = Math.max(SEUIL_MIN, x.seuil);   // (aussi un seuil gardé avant le plancher)
  }
  // chaque groupe note toutes les cartes d'aucun groupe (sauf celles qu'il a renvoyées), par
  // rapport au fond de leur sorte
  for (const x of parGroupe) {
    if (!x.centre) continue;
    const exclues = new Set(x.groupe.exclues);
    x.w = e => wDe(x, e);
    x.notes = noter(restants.filter(e => !exclues.has(e.cle)), x.centre, x.w);
  }
  // un groupe à seuil : ce qui ressort de son fond ; une carte ne va qu'au groupe d'où elle
  // ressort le plus
  const meilleur = new Map();   // carte → { x, ecart }
  for (const x of parGroupe) {
    if (!x.notes || x.cherche) continue;
    for (const c of choisir(x.notes, { seuil: x.seuil, lot })) {
      const m = meilleur.get(c.e);
      if (!m || c.ecart > m.c.ecart) meilleur.set(c.e, { x, c });
    }
  }
  for (const { x, c } of meilleur.values()) x.candidats.push(c);
  // Un centre d'intérêt cherche parmi toutes les cartes qui ne sont d'aucun groupe, même
  // celles qu'un autre groupe pourrait prendre : ce ne sont que des propositions (Perig,
  // 12 déc. : un nouveau centre ne trouvait que neuf cartes sans rapport, aucune des dizaines
  // qui en ont le sens ; un groupe trop large, 1 622 candidates, les lui cachait). Celles qu'il
  // prend ne sont plus proposées aux autres groupes.
  const prisCentres = new Set();
  for (const x of parGroupe) {
    if (!x.cherche || !x.notes) continue;
    x.candidats = choisir(x.notes.filter(n => !prisCentres.has(n.e)), { proposees, lot });
    for (const c of x.candidats) prisCentres.add(c.e);
  }
  if (prisCentres.size) for (const x of parGroupe) if (!x.cherche) x.candidats = x.candidats.filter(c => !prisCentres.has(c.e));
  for (const x of parGroupe) {
    x.candidats.sort(parLotPuisEcart);
    // les membres aussi, du plus central au moins central (le plus central accueille la revue ;
    // rMembres, leur ressemblance au centre, pour nettoyer le groupe : les moins proches d'abord)
    const t = x.centre ? x.membres.map(e => [e, scal(wDe(x, e), x.centre)]).sort((a, b) => b[1] - a[1]) : x.membres.map(e => [e, 0]);
    x.membres = t.map(([e]) => e);
    x.rMembres = t.map(([, r]) => Math.round(r * 100) / 100);
  }
  // (w : le vecteur d'une carte pour ce groupe ; centre, seuil : pour affiner pendant la revue)
  return { groupes: parGroupe.map(({ ws: _, notes: __, ...x }) => ({ ...x, w: x.w || (e => wDe(x, e)) })), libres: restants };
}

// L'ordre de la revue : la plus centrale reste dans la première case (on sait de quoi il
// s'agit), les autres viennent par pages, les plus proches d'abord (on garde page par page,
// et l'on s'arrête quand elles n'en sont plus : Perig, 12 déc.) ; pour nettoyer un groupe
// (douteuses), les moins proches d'abord (les intrus sont là).
// cartes : [{ ressemblance, … }] ; rend { centrale, suite }.
export function ordreDeRevue(cartes, { douteuses = false } = {}) {
  // (le lot qu'on traite d'abord, sauf pour nettoyer)
  const cle = c => c.ecart ?? c.ressemblance ?? 0;
  const t = [...cartes].sort((a, b) => (douteuses ? 0 : lotDe(a) - lotDe(b)) || cle(b) - cle(a));
  return { centrale: t[0] || null, suite: douteuses ? t.slice(1).reverse() : t.slice(1) };
}

// Nettoyer un groupe : ses cartes lancées pendant la revue en sortent (et ne lui sont plus
// proposées) ; restantes : les vecteurs de celles qui y restent (dans la lecture), pour
// refaire le centre et le seuil.
export function retirerDuGroupe(g, id, { elements = [], restantes = [] }) {
  const groupe = g.groupes.find(x => x.id === id);
  if (!groupe) return null;
  const cles = new Set(elements.map(e => e.cle)), liens = new Set(elements.flatMap(e => e.cartes.map(c => c.lien)));
  groupe.cles = groupe.cles.filter(k => !cles.has(k));
  groupe.liens = groupe.liens.filter(l => !liens.has(l));
  groupe.exclues = [...new Set([...groupe.exclues, ...cles])];
  const vs = restantes.filter(e => !cles.has(e.cle)).map(e => e.v).filter(v => v && v.length);
  if (groupe.requete && vs.length < MEMBRES_SEUIL) { groupe.centre = arrondir(centreAvecRequete(groupe.requete, vs)); groupe.seuil = null; }
  else {
    const cs = centreEtSeuil(vs);
    if (cs) { groupe.centre = arrondir(cs.centre); groupe.seuil = Math.round(cs.seuil * 1e4) / 1e4; }
  }
  groupe.quand = Date.now();
  return groupe;
}
// Effacer un groupe : ses cartes redeviennent libres.
export function effacerGroupe(g, id) {
  const k = g.groupes.findIndex(x => x.id === id);
  if (k < 0) return false;
  g.groupes.splice(k, 1);
  return true;
}

// La revue demandée en mots (Perig, 12 déc. : « Il faut une méthode simple pour demander à
// Flora de passer en revue les groupes. La plupart du temps elle ne comprend pas mes demandes
// et cherche ses mots dans la carte ») : « revue », « passe en revue mes groupes », « revois
// le jardin », « nettoie le groupe jardin », « ajoute au jardin ». Rend null si ce
// n'en est pas une, sinon { id (le groupe nommé, ou null), quoi : 'lecture' (sans nom),
// 'menu', 'nettoyer' ou 'ajouter' }. Un nom de groupe seul n'en est pas une (on le cherche).
const sansAccents = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’']/g, ' ');
const R_REVOIR = /\b(?:revue|revoi\w*|revis\w*|repass\w*)\b/;
const R_NETTOYER = /\b(?:nettoi\w*|nettoy\w*|trie[rsz]?|trions)\b/;
const R_AJOUTER = /\b(?:ajout\w*|complet\w*|complete\w*|agrandi\w*|candidat\w*)\b/;
const R_GROUPES = /\b(?:groupes?|groupements?|amas|centres? d interets?)\b/;
export function demandeDeRevue(texte, groupes = []) {
  const t = sansAccents(texte).replace(/\s+/g, ' ').trim();
  if (!t || /^(?:un |nouveau |mon )?centre d interets?\s*[:,]/.test(t)) return null;   // un centre à nommer
  const echapper = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let groupe = null;
  for (const g of groupes) {
    const n = sansAccents(g.nom).replace(/\s+/g, ' ').trim();
    if (n.length >= 2 && new RegExp(`(?:^|[^\\p{L}\\p{N}])${echapper(n)}(?:$|[^\\p{L}\\p{N}])`, 'u').test(t) && (!groupe || n.length > sansAccents(groupe.nom).length)) groupe = g;
  }
  const revoir = R_REVOIR.test(t), nettoyer = R_NETTOYER.test(t), ajouter = R_AJOUTER.test(t), mot = R_GROUPES.test(t);
  if (groupe) {
    if (!revoir && !nettoyer && !ajouter && !mot) return null;
    return { id: groupe.id, quoi: nettoyer ? 'nettoyer' : ajouter ? 'ajouter' : 'menu' };
  }
  // sans nom : la lecture, où sont les groupes (pas « refais les groupes en 8 » : l'IA)
  if (/\b(?:refai\w*|regroup\w*|ordonn\w*|entrevue)\b/.test(t)) return null;
  if ((revoir || nettoyer) && mot) return { id: null, quoi: 'lecture' };
  if (/^(?:la |une |en |passe en |passer en |fais la |faire la |on fait la )?revue\b.{0,20}$/.test(t)) return { id: null, quoi: 'lecture' };
  if (/\b(?:mes|tes|nos) (?:groupes|groupements|centres d interets?)\b/.test(t)) return { id: null, quoi: 'lecture' };
  return null;
}
