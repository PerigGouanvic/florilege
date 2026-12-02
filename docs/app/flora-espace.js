// Flora dans l'espace : la pastille posée dans la carte, ce qu'elle désigne,
// le rassemblement et les voyages. C'est aussi la « scène » du contrat, par
// laquelle le reste de Flora sait ce que la personne regarde.
//
// La carte (florilege.js) prête ce qu'il faut par brancher() et appelle
// image() à chaque image, juste après avoir placé la caméra.
//
// Le rassemblement est un décalage d'affichage : la place affichée d'une spica
// change (x, y, z, échelle), sa place gardée jamais. On retient sa maison et on
// l'y ramène ; rien n'est écrit dans le téléphone.
//
// Identifiant d'une spica pour Flora : son lien, stable d'une ouverture à l'autre.

import { emettre, ecouter, enregistrerScene } from './flora-contrat.js';

const params = new URLSearchParams(location.search);
const ESSAI = params.has('essai');
const DUREE_RASSEMBLER = 850, DUREE_GLISSER = 450, DUREE_MONTRER = 9000;
const LUEURS_MAX = 40;

let m = null;   // ce que la carte prête
let posee = null;            // { type: 'spica', lien } | { type: 'lieu', t, x } | null
let glisse = null;           // { px, py, debut } : la pastille glisse d'un point vers l'accroche
let derniereSuivie = null;   // dernière position émise
const ailleurs = new Map();  // spica (objet) → { maison, de, vers }  : rassemblées ou en retour
let anim = null;             // { debut, duree, fin, retour }
let montres = [], montresJusqua = 0;
let mesureAnim = null;       // images pendant le rassemblement

// ── Index des liens (le tableau change à chaque ouverture) ──────────────────
let indexPour = null, index = new Map();
function indiceDe(lien) {
  const S = m.S();
  if (indexPour !== S) { indexPour = S; index = new Map(S.map((s, i) => [s.lien, i])); }
  const i = index.get(lien);
  return i === undefined ? -1 : i;
}

// ── La scène ───────────────────────────────────────────────────────────────
const plier = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function extraitTexte(champ, question) {
  const mots = plier(question).split(/\s+/).filter(Boolean);
  let k = Infinity;
  for (const w of mots) { const j = champ.p.indexOf(w); if (j >= 0 && j < k) k = j; }
  const d = Math.max(0, (k === Infinity ? 0 : k) - 50);
  return (d ? '…' : '') + champ.t.slice(d, d + 160) + (champ.t.length > d + 160 ? '…' : '');
}

function regard() {
  const S = m.S(), v = m.visibles;
  const ks = [];
  for (let k = 0; k < v.n; k++) ks.push(k);
  ks.sort((a, b) => v.rects[b].h - v.rects[a].h);   // les plus grandes à l'écran d'abord
  const visibles = ks.slice(0, 50).map(k => m.decrire(S[v.i[k]])).sort((a, b) => a.t - b.t);
  const haut = m.pointDuPlan(innerWidth / 2, 0), bas = m.pointDuPlan(innerWidth / 2, innerHeight);
  const ts = visibles.map(x => x.t);
  const debut = haut ? m.tDe(haut.y) : Math.min(...ts, Date.now());
  const fin = bas ? m.tDe(bas.y) : Math.max(...ts, Date.now());
  return { debut: Math.min(debut, fin), fin: Math.max(debut, fin), visibles, posee: posee && { ...posee, id: posee.lien } };
}

const scene = {
  regard,
  spica: id => { const i = indiceDe(id); return i < 0 ? null : m.decrire(m.S()[i], true); },
  chercher: mots => m.chercherMots(mots).map(r => ({ ...m.decrire(m.S()[r.i]), extrait: extraitTexte(r.champ, mots) })),
  executer,
};

// ── Les actions ────────────────────────────────────────────────────────────
const indices = ids => (ids || []).map(indiceDe).filter(i => i >= 0);

async function executer(action, args = {}) {
  const S = m.S();
  switch (action) {
    case 'voler': {
      const i = indiceDe(args.id);
      if (i < 0) return { ok: false, message: 'élément introuvable' };
      accompagner(S[i].lien);
      await m.volerVers(m.cadrerSpica(i, 0.55));
      return { ok: true };
    }
    case 'cadrer': {
      if (!(args.fin > args.debut)) return { ok: false, message: 'période vide' };
      await m.volerVers(m.cadrerPeriode(args.debut, args.fin));
      return { ok: true };
    }
    case 'montrer': {
      const is = indices(args.ids);
      if (!is.length) return { ok: false, message: 'rien à montrer' };
      montres = is.map(i => S[i].lien); montresJusqua = performance.now() + DUREE_MONTRER;
      accompagner(montres[0]);   // la promenade : Flora va jusqu'à l'élément
      return { ok: true };
    }
    case 'rassembler': {
      const is = indices(args.ids);
      if (!is.length) return { ok: false, message: 'rien à rassembler' };
      await rassembler(is);
      return { ok: true, message: `${is.length} rassemblées` };
    }
    case 'disperser':
      await disperser();
      return { ok: true };
    case 'poserFleur':
      return poserFleur(args);
    case 'chercher':
      return { ok: true, resultats: scene.chercher(args.mots || '') };
    default:
      return { ok: false, message: 'action inconnue : ' + action };
  }
}

// ── Poser Flora, l'accrocher ───────────────────────────────────────────────
function lachee({ px, py }) {
  const i = m.sousLeDoigt(px, py);
  if (i >= 0) posee = { type: 'spica', lien: m.S()[i].lien };
  else {
    const p = m.pointDuPlan(px, py);
    if (!p) { posee = null; emettre('flora:decrocher'); return; }
    posee = { type: 'lieu', t: m.tDe(p.y), x: p.x };
  }
  glisse = { px, py, debut: performance.now() };
  derniereSuivie = null;
  emettre('flora:posee', { cible: posee.type === 'spica' ? { type: 'spica', id: posee.lien } : { ...posee } });
}
function levee() { posee = null; glisse = null; derniereSuivie = null; }

// Flora suit le voyage : accrochée, elle glisse jusqu'à l'élément désigné.
function accompagner(lien) {
  if (!posee) return;
  if (derniereSuivie && derniereSuivie.visible) glisse = { px: derniereSuivie.px, py: derniereSuivie.py, debut: performance.now() };
  posee = { type: 'spica', lien };
}

const MARGE_PASTILLE = 34;
function pointAccroche() {
  if (posee.type === 'spica') {
    const i = indiceDe(posee.lien);
    const r = i >= 0 ? m.rectEcran(i) : null;
    if (!r || r.x > innerWidth || r.y > innerHeight || r.x + r.w < 0 || r.y + r.h < 0) return null;
    // juste au-dessus du coin haut droit, sans quitter l'écran
    return {
      px: Math.min(Math.max(r.x + r.w, MARGE_PASTILLE), innerWidth - MARGE_PASTILLE),
      py: Math.min(Math.max(r.y - 24, MARGE_PASTILLE), innerHeight - MARGE_PASTILLE),
    };
  }
  const e = m.versEcran(posee.x, m.yDe(posee.t), 0);
  if (!e.devant || e.x < 0 || e.y < 0 || e.x > innerWidth || e.y > innerHeight) return null;
  return { px: e.x, py: e.y };
}
const adoucir = u => u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;

function suivre(maintenant) {
  if (!posee) return;
  let p = pointAccroche();
  let visible = !!p;
  if (p && glisse) {
    const u = Math.min(1, (maintenant - glisse.debut) / DUREE_GLISSER), e = adoucir(u);
    p = { px: glisse.px + (p.px - glisse.px) * e, py: glisse.py + (p.py - glisse.py) * e };
    if (u >= 1) glisse = null;
  }
  const d = derniereSuivie;
  if (d && d.visible === visible && (!visible || (Math.abs(d.px - p.px) < 0.3 && Math.abs(d.py - p.py) < 0.3))) return;
  derniereSuivie = visible ? { px: p.px, py: p.py, visible } : { px: d?.px ?? 0, py: d?.py ?? 0, visible };
  emettre('flora:suivre', derniereSuivie);
}

// ── Les lueurs : l'élément où Flora est posée, ceux qu'elle montre ─────────
let lueurs = [];
function creerLueurs() {
  const style = document.createElement('style');
  style.textContent = `
    .flora-espace-lueur { position: fixed; left: 0; top: 0; pointer-events: none; z-index: 15; border-radius: 4px;
      box-shadow: 0 0 0 1.5px rgba(255,214,120,0.75), 0 0 18px 4px rgba(255,200,100,0.45); opacity: 0; transition: opacity 0.35s; }
    .flora-espace-lueur.posee { box-shadow: 0 0 0 1px rgba(255,214,120,0.5), 0 0 12px 2px rgba(255,200,100,0.3); }
    .flora-espace-lueur.vue { opacity: 1; }`;
  document.head.append(style);
  for (let k = 0; k < LUEURS_MAX; k++) {
    const d = document.createElement('div'); d.className = 'flora-espace-lueur';
    document.body.append(d); lueurs.push(d);
  }
}
function peindreLueurs(maintenant) {
  if (montres.length && maintenant > montresJusqua) montres = [];
  const voulues = [];
  if (posee && posee.type === 'spica') voulues.push([posee.lien, 'posee']);
  for (const l of montres) if (!posee || l !== posee.lien) voulues.push([l, 'montre']);
  let k = 0;
  for (const [lien, sorte] of voulues) {
    if (k >= LUEURS_MAX) break;
    const i = indiceDe(lien), r = i >= 0 ? m.rectEcran(i) : null;
    if (!r || r.h < 4 || r.h > innerHeight * 1.3) continue;
    const d = lueurs[k++];
    d.style.transform = `translate(${r.x}px, ${r.y}px)`;
    d.style.width = r.w + 'px'; d.style.height = r.h + 'px';
    d.classList.toggle('posee', sorte === 'posee');
    d.classList.add('vue');
  }
  for (; k < LUEURS_MAX; k++) lueurs[k].classList.remove('vue');
}

// ── Le rassemblement ───────────────────────────────────────────────────────
// Une grille face à la vue, un peu devant le plan regardé, dans l'ordre du
// temps : la plus ancienne en haut à gauche, comme sur la carte où le passé
// est en haut. Aucun plafond : plus il y en a, plus elles sont petites, et
// l'on s'approche en écartant les doigts.
function grille(n) {
  const { vue, TAN, L, H } = m;
  const sens = Math.cos(vue.tour) >= 0 ? 1 : -1;
  const devant = 0.25 * vue.dist;
  const dp = vue.dist - devant;
  const hVis = 2 * dp * TAN * 0.8, lVis = 2 * dp * TAN * (innerWidth / innerHeight) * 0.9;
  let meilleur = null;
  for (let c = 1; c <= n; c++) {
    const rangs = Math.ceil(n / c);
    const e = Math.min(lVis / (c * L * 1.12), hVis / (rangs * H * 1.08), hVis * 0.55 / H);
    if (!meilleur || e > meilleur.e + 1e-9) meilleur = { c, rangs, e };
  }
  const { c, rangs, e } = meilleur;
  const pasX = L * 1.12 * e, pasY = H * 1.08 * e;
  const places = [];
  for (let k = 0; k < n; k++) {
    const rang = Math.floor(k / c), col = k % c;
    const dansRang = rang === rangs - 1 ? n - rang * c : c;   // le dernier rang est centré
    places.push({
      x: vue.x + (col - (dansRang - 1) / 2) * pasX,
      y: vue.y + ((rangs - 1) / 2 - rang) * pasY,
      z: vue.z + sens * devant,
      e,
    });
  }
  return places;
}

const etatDe = s => ({ x: s.x, y: s.y, z: s.z, e: s.echelle });
function rassembler(is) {
  const S = m.S();
  const choisies = new Set(is.map(i => S[i]));
  // celles qui étaient déjà ailleurs et ne sont plus demandées rentrent
  for (const [s, a] of ailleurs) if (!choisies.has(s)) { a.de = etatDe(s); a.vers = a.maison; }
  const ordre = [...is].sort((a, b) => S[a].t - S[b].t);
  const places = grille(ordre.length);
  ordre.forEach((i, k) => {
    const s = S[i];
    const a = ailleurs.get(s);
    if (a) { a.de = etatDe(s); a.vers = places[k]; }
    else { s.ailleurs = true; ailleurs.set(s, { maison: etatDe(s), de: etatDe(s), vers: places[k] }); }
  });
  return animer(false);
}
function disperser() {
  if (!ailleurs.size) return Promise.resolve();
  for (const [s, a] of ailleurs) { a.de = etatDe(s); a.vers = a.maison; }
  return animer(true);
}
function animer(retour) {
  if (anim && anim.fin) anim.fin();
  mesureAnim = { images: 0, pire: 0, debut: performance.now(), precedent: performance.now() };
  anim = { debut: performance.now(), duree: DUREE_RASSEMBLER, retour };
  return new Promise(r => { anim.fin = r; });
}
function avancerAnim(maintenant) {
  if (!anim) return;
  const ma = mesureAnim;
  ma.images++; ma.pire = Math.max(ma.pire, maintenant - ma.precedent); ma.precedent = maintenant;
  const u = Math.min(1, (maintenant - anim.debut) / anim.duree), e = adoucir(u);
  const S = m.S(), modifies = [];
  for (const [s, a] of ailleurs) {
    s.x = a.de.x + (a.vers.x - a.de.x) * e;
    s.y = a.de.y + (a.vers.y - a.de.y) * e;
    s.z = a.de.z + (a.vers.z - a.de.z) * e;
    s.echelle = Math.exp(Math.log(a.de.e) + (Math.log(a.vers.e) - Math.log(a.de.e)) * e);
    if (S[s.i] === s) modifies.push(s.i);
  }
  if (u >= 1) {
    // les rentrées redeviennent ordinaires
    for (const [s, a] of ailleurs) if (a.vers === a.maison) { s.ailleurs = false; ailleurs.delete(s); }
    ma.duree = maintenant - ma.debut;
    dernierRassemblement = { retour: anim.retour, n: modifies.length, iS: ma.images / (ma.duree / 1000), pire: ma.pire };
    const f = anim.fin; anim = null; f && f();
  }
  m.ecrire(modifies);
}
let dernierRassemblement = null;

// La carte se repose (autre jeu, plissement, largeur) : tout rentre sur-le-champ.
export function oublier() {
  for (const [s, a] of ailleurs) { s.x = a.maison.x; s.y = a.maison.y; s.z = a.maison.z; s.echelle = a.maison.e; s.ailleurs = false; }
  ailleurs.clear();
  if (anim && anim.fin) anim.fin();
  anim = null;
}
export const deplacees = () => ailleurs.keys();
export const rassemblees = () => ailleurs.size;

// ── Les fleurs de Flora ────────────────────────────────────────────────────
// Un écrit comme les autres, avec deux marques : flora (il vient d'elle) et
// pres (le lien de la spica butinée). Née d'un butinage, la fleur se pose juste
// au-dessus de la spica, un peu devant elle : placement relatif, jamais un Z fixe.
function poserFleur({ texte, t, pres } = {}) {
  if (!texte || !String(texte).trim()) return { ok: false, message: 'texte vide' };
  const ecrit = { texte: String(texte).trim(), recu: Date.now(), flora: true };
  if (pres) {
    const i = indiceDe(pres);
    if (i < 0) return { ok: false, message: 'élément voisin introuvable' };
    ecrit.pres = pres;
    ecrit.t = Number.isFinite(t) ? t : m.S()[i].t;   // elle parle de ce moment-là
  } else ecrit.t = Number.isFinite(t) ? t : Date.now();
  const ok = m.ajouterEcrits([ecrit]);
  return ok ? { ok: true, message: 'ecrit:' + ecrit.t } : { ok: false, message: 'pas gardée dans le téléphone' };
}

// Appelée par la carte quand elle pose (avant de trier par Y) : chaque fleur
// née d'un butinage va au-dessus de sa voisine, en pile s'il y en a plusieurs.
export function placerFleurs(S, { H, echelleDe, AVANCE }) {
  let parLien = null, piles = null;
  for (const s of S) {
    if (!s.flora || !s.pres) continue;
    if (!parLien) { parLien = new Map(S.map(x => [x.lien, x])); piles = new Map(); }
    const v = parLien.get(s.pres);
    if (!v || v === s) continue;
    const k = piles.get(v) || 0; piles.set(v, k + 1);
    const ev = echelleDe(v.prof || 0);
    s.x = v.x;
    s.y = v.y + H * (ev + 1) / 2 + 0.06 + k * H * 1.06;
    s.zBase = (v.zBase || 0) + (v.prof || 0) * AVANCE + 0.5;
  }
}

// ── Le branchement ─────────────────────────────────────────────────────────
export function brancher(carte) {
  m = carte;
  creerLueurs();
  ecouter('flora:lachee', lachee);
  ecouter('flora:levee', levee);
  ecouter('flora:executer', async ({ id, action, args }) => {
    let r;
    try { r = await executer(action, args); } catch (err) { r = { ok: false, message: err.message }; }
    emettre('flora:fait', { id, ...r });
  });
  enregistrerScene(scene);
  if (ESSAI) import('./flora-espace-essai.js').then(e => e.demarrer({ scene, etat, carte: m }));
}

// à chaque image, après la caméra : le rassemblement avance, Flora suit, les lueurs aussi
export function image(maintenant) {
  if (!m) return;
  if (anim) { avancerAnim(maintenant); m.rafraichir(); }
  if (m.N()) { suivre(maintenant); peindreLueurs(maintenant); }
}

// pour les essais
export const etat = () => ({
  posee, ailleurs: ailleurs.size, anime: !!anim, montres: montres.length, dernierRassemblement,
  suivie: derniereSuivie && { ...derniereSuivie },
});
