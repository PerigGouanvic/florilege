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
export const ECARTS = 3;
export function centreEtSeuil(vs) {
  const ws = vs.filter(v => v && v.length).map(v => tronquer(v, DIM_CENTRE));
  if (!ws.length) return null;
  const c = new Float32Array(ws[0].length);
  for (const w of ws) for (let j = 0; j < c.length; j++) c[j] += w[j];
  const centre = tronquer(c, c.length);
  if (ws.length < 3) return { centre, seuil: Math.min(...ws.map(w => scal(w, centre))) - 0.1 };
  const rs = ws.map(w => { const a = c.map((x, j) => x - w[j]); return scal(w, a) / (Math.sqrt(scal(a, a)) || 1); });
  const med = quantile(rs, 0.5), mad = quantile(rs.map(r => Math.abs(r - med)), 0.5);
  return { centre, seuil: med - ECARTS * Math.max(mad * 1.4826, 0.02) - MARGE };
}
const arrondir = v => Array.from(v, x => Math.round(x * 1e4) / 1e4);
const estDe = (g, e) => g.cles.includes(e.cle) || e.cartes.some(c => g.liens.includes(c.lien));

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
export function sansLaSorte(elements, { min = SORTE_MIN } = {}) {
  const ws = elements.map(e => tronquer(e.v, DIM_CENTRE));
  if (ws.length < 2) return elements.map((e, k) => ({ ...e, v: ws[k], v0: ws[k] }));
  const d = ws[0].length;
  const parSorte = new Map(), tout = new Float32Array(d);
  elements.forEach((e, k) => {
    const s = e.cartes?.[0]?.genre || '';
    if (!parSorte.has(s)) parSorte.set(s, { n: 0, m: new Float32Array(d) });
    const x = parSorte.get(s);
    x.n++;
    for (let j = 0; j < d; j++) { x.m[j] += ws[k][j]; tout[j] += ws[k][j]; }
  });
  // une base des directions communes (Gram-Schmidt)
  const base = [];
  // les sortes assez nombreuses ; sinon (toutes petites), la direction de toutes ensemble
  // (pas les deux : celle de toutes, moins celles des grandes, serait celle des petites)
  const grandes = [...parSorte.values()].filter(x => x.n >= min).map(x => x.m);
  for (const m of grandes.length ? grandes : [tout]) {
    const u = Float32Array.from(m);
    for (const b of base) { const p = scal(u, b); for (let j = 0; j < d; j++) u[j] -= p * b[j]; }
    const n = Math.sqrt(scal(u, u));
    if (n > 1e-6 * Math.sqrt(scal(m, m))) base.push(u.map(x => x / n));
  }
  return elements.map((e, k) => {
    const r = Float32Array.from(ws[k]);
    for (const b of base) { const p = scal(r, b); for (let j = 0; j < d; j++) r[j] -= p * b[j]; }
    return { ...e, v: scal(r, r) > 1e-6 ? tronquer(r, d) : ws[k], v0: ws[k] };
  });
}

// Partager la lecture : pour chaque groupe gardé, ses membres présents et ses candidats (les
// libres assez proches de son centre, du plus proche au moins proche ; un candidat ne va
// qu'au groupe dont il est le plus proche, jamais à celui qui l'a renvoyé) ; le reste,
// libre, cherchera de nouveaux amas. Rend { groupes: [{ groupe, membres (du plus central),
// rMembres (leur ressemblance), candidats: [{ e, ressemblance }], cherche }], libres }.
// Un groupe qui a assez de cartes dans la lecture est jugé par elles (son centre et son
// seuil refaits, dans l'espace de cette lecture) ; sinon par son centre gardé. Un centre
// d'intérêt sans seuil encore (cherche) : ses PROPOSEES libres les plus proches.
export function partager(elements, g, { proposees = PROPOSEES } = {}) {
  const parGroupe = g.groupes.map(groupe => ({ groupe, membres: [], candidats: [], centre: groupe.centre?.length ? Float32Array.from(groupe.centre) : null, seuil: groupe.seuil }));
  const restants = [];
  for (const e of elements) {
    const de = parGroupe.find(x => estDe(x.groupe, e));
    if (de) de.membres.push(e); else restants.push(e);
  }
  for (const x of parGroupe) {
    if (x.membres.length >= MEMBRES_SEUIL) { const cs = centreEtSeuil(x.membres.map(e => e.v)); if (cs) { x.centre = cs.centre; x.seuil = cs.seuil; } }
    else if (x.groupe.requete && x.membres.length) x.centre = centreAvecRequete(x.groupe.requete, x.membres.map(e => e.v));
    x.cherche = x.seuil == null;
  }
  const ws = new Map(restants.map(e => [e, tronquer(e.v, DIM_CENTRE)]));
  let libres = [];
  for (const e of restants) {
    let meilleur = null, r0 = -Infinity;
    for (const x of parGroupe) {
      if (!x.centre || x.cherche || x.groupe.exclues.includes(e.cle)) continue;
      const r = scal(ws.get(e), x.centre);
      if (r >= x.seuil && r > r0) { meilleur = x; r0 = r; }
    }
    if (meilleur) meilleur.candidats.push({ e, ressemblance: Math.round(r0 * 100) / 100 });
    else libres.push(e);
  }
  // Un centre d'intérêt cherche parmi toutes les cartes qui ne sont d'aucun groupe, même
  // celles qu'un autre groupe pourrait prendre : ce ne sont que des propositions (Perig,
  // 12 déc. : « astrologie » ne trouvait que neuf cartes sans rapport, aucune des dizaines
  // d'astrologie ; un groupe trop large, 1 622 candidates, les lui cachait). Celles qu'il
  // prend ne sont plus proposées ailleurs.
  const prisCentres = new Set();
  for (const x of parGroupe) {
    if (!x.cherche || !x.centre) continue;
    const t = restants.filter(e => !prisCentres.has(e) && !x.groupe.exclues.includes(e.cle)).map(e => ({ e, r: scal(ws.get(e), x.centre) }))
      .sort((a, b) => b.r - a.r).slice(0, proposees);
    for (const y of t) prisCentres.add(y.e);
    x.candidats = t.map(y => ({ e: y.e, ressemblance: Math.round(y.r * 100) / 100 }));
  }
  if (prisCentres.size) {
    for (const x of parGroupe) if (!x.cherche) x.candidats = x.candidats.filter(c => !prisCentres.has(c.e));
    libres = libres.filter(e => !prisCentres.has(e));
  }
  for (const x of parGroupe) {
    x.candidats.sort((a, b) => b.ressemblance - a.ressemblance);
    // les membres aussi, du plus central au moins central (le plus central accueille la revue ;
    // rMembres, leur ressemblance au centre, pour nettoyer le groupe : les moins proches d'abord)
    const t = x.centre ? x.membres.map(e => [e, scal(tronquer(e.v, DIM_CENTRE), x.centre)]).sort((a, b) => b[1] - a[1]) : x.membres.map(e => [e, 0]);
    x.membres = t.map(([e]) => e);
    x.rMembres = t.map(([, r]) => Math.round(r * 100) / 100);
  }
  return { groupes: parGroupe.map(({ centre, seuil, ...x }) => x), libres };
}

// L'ordre de la revue : la plus centrale reste dans la première case (on sait de quoi il
// s'agit), les autres viennent par pages, les plus proches d'abord (on garde page par page,
// et l'on s'arrête quand elles n'en sont plus : Perig, 12 déc.) ; pour nettoyer un groupe
// (douteuses), les moins proches d'abord (les intrus sont là).
// cartes : [{ ressemblance, … }] ; rend { centrale, suite }.
export function ordreDeRevue(cartes, { douteuses = false } = {}) {
  const t = [...cartes].sort((a, b) => (b.ressemblance ?? 0) - (a.ressemblance ?? 0));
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
