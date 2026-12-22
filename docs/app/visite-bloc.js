// La visite de Flora dans le bloc du guide (Perig, 21 et 22 déc. 2026) : dans la vraie carte de la
// personne, Flora vole de fiche en fiche. guide.js décide de la fiche et tient la reprise et les
// favoris ; florilege.js prête la caméra, les cartes et les lignes (brancherBloc) ; ici, la
// chorégraphie :
//  - un groupe : la vue monte au-dessus de sa fleur, Flora dit son nom, puis plonge ;
//  - une fiche : la carte lisible sous le bandeau, Flora à côté, la bulle rangée ; ses liens
//    s'allument et le bandeau dit leur pourquoi (« Y aller » suit la ligne, « Revenir » en revient) ;
//  - « Les gestes », seulement si on le touche (choix 8a) : derrière la carte, en Z−, de geste en
//    geste, puis les exemples ; « Remonter » revient à la fiche ;
//  - ▶ Montre-moi : la scène se joue sur les cartes du guide, jamais sur celles de la personne ;
//  - arrêter : la vue d'où l'on est parti, les plis d'avant, Flora à sa place.
// Les cartes sont tenues par leur nom stable, jamais par leur indice (l'espace peut être reposé).

import { emettre } from './flora-contrat.js';
import { peindre, effacer, jouer, arreter as arreterScene } from './visite-scenes.js?v=3';

// Les groupes dont la visite se fait dans le bloc. Aucun : le bloc est en pause (Perig, 22 déc.),
// toute la visite se fait dans l'espace inventé. Pour réveiller ceci, nommer un groupe ici ;
// l'essai (test_visite_bloc_navigateur.py) y met « Se déplacer dans l'espace ».
export const GROUPES = new Set();
const PART = 0.62;             // la part de la hauteur de l'écran que prend une carte lue, au plus
const TETE = 58;               // la tête de Flora (pixels)

let prises = null;
export const brancherBloc = p => { prises = p; };
// 'pret' ; 'retire' (pas demandé, ou retiré) ; 'absent' (pas d'espace, espace inventé, textes illisibles)
export const etatDuBloc = () => (prises ? prises.etat() : 'absent');
export const remettreLeBloc = () => !!prises?.remettre();
export const visiteCeGroupe = titre => GROUPES.has(titre);

// ── logique seule ──
// Les cartes d'une fonction, dans l'ordre où Flora y descend : ses gestes, puis ses exemples.
export function derriere(cartes, titre) {
  const de = sorte => cartes.filter(c => c.titre === titre && c.sorte === sorte)
    .sort((a, b) => +a.lien.split('-').pop() - +b.lien.split('-').pop());
  return [...de('geste'), ...de('exemple')];
}
export const nomDerriere = l => {
  const g = l.some(c => c.sorte === 'geste'), e = l.some(c => c.sorte === 'exemple');
  return g && e ? 'Gestes et exemples' : g ? 'Les gestes' : 'Les exemples';
};
// « → Incliner la vue : parce que… » (une ligne du dos) → { vers, pourquoi }
export function lireLigne(ligne) {
  const m = /^→\s*(.+?)\s+:\s+(.+)$/s.exec(String(ligne || '').trim());
  return m ? { vers: m[1], pourquoi: m[2] } : null;
}
// Où poser la carte sous le bandeau : { v, f }, son milieu et sa hauteur en parts de l'écran.
// large : largeur d'une carte sur sa hauteur ; elle tient aussi dans la largeur de l'écran.
export function placeSousBandeau(bas, W, Hs, large) {
  const haut = bas + 12, libre = Math.max(80, Hs - haut - 16);
  const h = Math.min(libre, PART * Hs, (W - 24) / large);
  return { v: (haut + libre / 2) / Hs, f: h / Hs };
}
// La tête de Flora, au coin en bas à droite de la carte, sans sortir de l'écran ni monter sur le bandeau.
export function placeTete(r, W, Hs, bas = 0) {
  const b = (v, a, z) => Math.min(z, Math.max(a, v)), d = TETE / 2 + 4;
  return { px: b(r.x + r.w + TETE * 0.2, d, W - d), py: b(r.y + r.h - TETE * 0.3, bas + d, Hs - d) };
}

// ── la visite en cours ──
let V = null;   // { api, depart, plis, cible (lien de la carte suivie), tete (la place de Flora) }
let jeton = 0;  // chaque pas annule celui d'avant
export const enCoursDansLeBloc = () => !!V;
const attendre = ms => new Promise(ok => setTimeout(ok, ms));

// Flora reste à côté de sa carte, à chaque image, tant que la visite dure
function suivre() {
  if (!V) return;
  if (prises.etat() !== 'pret') { V.api.arreter(); return; }   // « retire le guide », en pleine visite
  const r = V.cible && prises.rect(V.cible);
  if (r) emettre('flora:suivre', { ...placeTete(r, innerWidth, innerHeight, basDuBandeau()), visible: true });
  requestAnimationFrame(suivre);
}
const basDuBandeau = () => document.getElementById('visite-consigne')?.getBoundingClientRect().bottom || 120;
// un doigt qui touche l'espace arrête le vol sans qu'il se termine : on n'attend pas plus que sa durée
async function voler(lien, o = {}) {
  V.cible = lien;
  const p = placeSousBandeau(basDuBandeau(), innerWidth, innerHeight, prises.large);
  await Promise.race([prises.voler(lien, p, o), attendre(5000)]);
}

// Flora là où elle était (qui ne l'a jamais déplacée n'a pas de place retenue : flora.js, decrocher)
function rendreFlora(tete) {
  if (tete) emettre('flora:suivre', { ...tete, visible: true });
  emettre('flora:decrocher', {});
}
function ouvrir(api) {
  if (V) return;
  const r = document.getElementById('flora')?.getBoundingClientRect();
  V = { api, depart: prises.vue(), plis: prises.plis(), cible: null, tete: r && { px: r.x + r.width / 2, py: r.y + r.height / 2 } };
  prises.passagers(true);
  api.fermer?.();
  suivre();
}
// Arrêter, d'où que ça vienne : tout ce que la visite a fait à la vue est défait.
// rester : la vue reste où elle est (on part dans l'espace inventé)
export function fermerLeBloc({ rester = false } = {}) {
  if (!V) return;
  jeton++;
  const { depart, plis, tete } = V;
  V = null;
  arreterScene(); effacer();
  prises.lignes([]);
  prises.remettrePlis(plis);
  prises.passagers(false);
  rendreFlora(tete);
  if (!rester) prises.revenir(depart);
}

// Au-dessus de la fleur du groupe, le temps de lire son nom ; toucher « Plonger » n'attend pas
export async function montrerGroupe(api, { titre, n }) {
  ouvrir(api);
  const moi = ++jeton;
  prises.lignes([]);
  const fleur = prises.cartes().find(c => c.sorte === 'groupe' && c.titre === titre);
  if (!fleur) return true;
  let plonger;
  const touche = new Promise(ok => { plonger = ok; });
  peindre(`✿ ${titre}. Ses ${n} fonctions sont juste derrière cette fleur : on y descend.`, [['Plonger ›', () => plonger()], ['Arrêter la visite', () => api.arreter()]]);
  await voler(fleur.lien, { monter: true });
  if (moi !== jeton || !V) return false;
  await Promise.race([touche, attendre(3500)]);
  return moi === jeton && !!V;
}

// Une fiche. o : { titre, rang, total, nuance, favori() → bool, basculer(), precedent?, suivant?: { mot, f },
// scene?: 'bloc' | 'invente', montrer?, detour?: { mot, f }, versFiche(titre), jouer? }
export async function montrerFiche(api, o, { parLien = false } = {}) {
  ouvrir(api);
  const moi = ++jeton;
  const carte = prises.cartes().find(c => c.sorte === 'fonction' && c.titre === o.titre);
  if (!carte) { fermerLeBloc(); return false; }
  const liens = prises.liens(o.titre).map(l => ({ ...l, ...lireLigne(l.ligne) })).filter(l => l.vers);
  const fond = derriere(prises.cartes(), o.titre);
  const peindreFiche = () => {
    const b = [];
    if (o.detour) b.push([o.detour.mot, o.detour.f]);
    else if (o.precedent) b.push(['‹ Précédent', o.precedent]);
    if (o.suivant) b.push([o.suivant.mot, o.suivant.f]);
    if (fond.length) b.push([`${nomDerriere(fond)} (${fond.length})`, () => descendre(api, o, fond, 0)]);
    if (o.scene) b.push(['▶ Montre-moi', () => (o.scene === 'bloc' ? scene(api, o) : o.inventer())]);
    for (const l of liens) b.push([liens.length > 1 ? `Y aller : ${l.vers}` : 'Y aller', () => o.versFiche(l.vers)]);
    b.push([o.favori() ? '★ En favori' : '☆ Mettre en favori', () => { o.basculer(); if (moi === jeton) peindreFiche(); }]);
    b.push(['Arrêter la visite', () => api.arreter()]);
    peindre([`${o.titre}${o.rang ? ` · ${o.rang} sur ${o.total}` : ''}`, o.nuance, ...liens.map(l => `→ ${l.vers} : ${l.pourquoi}`)].filter(Boolean).join('\n'), b);
  };
  peindreFiche();
  // la ligne qu'on suit reste allumée pendant le vol
  if (!parLien) prises.lignes(liens.map(l => [l.a, l.b]));
  await voler(carte.lien, { monter: parLien });
  if (moi !== jeton || !V) return false;
  prises.lignes(liens.map(l => [l.a, l.b]));
  if (o.jouer) return scene(api, { ...o, jouer: false });   // ▶ Montre-moi, touché au dos de la carte
  return true;
}

// Derrière la carte, en Z− : les gestes, puis les exemples
async function descendre(api, o, fond, k) {
  const moi = ++jeton, c = fond[k];
  if (!c || !V) return;
  prises.lignes([]);
  const memes = fond.filter(x => x.sorte === c.sorte);
  const b = [];
  if (k > 0) b.push(['‹ Précédent', () => descendre(api, o, fond, k - 1)]);
  if (k + 1 < fond.length) b.push([fond[k + 1].sorte !== c.sorte ? 'Plus loin : un exemple ›' : 'Suivant ›', () => descendre(api, o, fond, k + 1)]);
  b.push(['Remonter', () => montrerFiche(api, o)], ['Arrêter la visite', () => api.arreter()]);
  peindre(`${o.titre} · ${c.sorte} ${memes.indexOf(c) + 1} sur ${memes.length}`, b);
  await voler(c.lien);
  return moi === jeton;
}

// ── les scènes jouées sur les cartes du guide ──
// à la personne : Flora regagne sa place, pour ne pas être sous ses doigts
const seRanger = () => { if (V) V.cible = null; rendreFlora(V?.tete); };
const vueOuverte = () => prises.vue();
const lienDe = titre => prises.cartes().find(c => c.sorte === 'fonction' && c.titre === titre)?.lien;
export const SCENES_BLOC = {
  'Glisser et pincer': {
    async faire(o) {
      o.dire('Regarde : le temps descend, même dans mon guide. Je remonte jusqu\'à sa première carte…');
      await voler(lienDe('Installer l\'application'), { monter: true });
      await attendre(1200);
      if (!o.encore()) return;
      o.dire('… puis je redescends, et je recule pour voir plus large.');
      await voler(lienDe('Glisser et pincer'), { monter: true });
      if (!o.encore()) return;
      await attendre(600);
      await prises.reculer(6);
      if (o.encore()) seRanger();
    },
    etapes: [
      { texte: 'À toi : glisse un doigt vers le bas pour remonter dans le passé.',
        reussi: (o, d) => vueOuverte().y - d.vue.y > 0.12 * d.vue.dist },
      { texte: 'Bien. Maintenant, écarte deux doigts pour t\'approcher.',
        reussi: (o, d) => vueOuverte().dist < 0.8 * d.vue.dist },
    ],
  },
  'Plier le temps à la main': {
    async faire(o) {
      o.dire('Regarde : je plie le temps entre la première carte de mon guide et la dernière. Les deux se voient ensemble.');
      const f = prises.cartes().filter(c => c.sorte === 'fonction');
      V.cible = f[0].lien;
      prises.plier(f[0].lien, f.at(-1).lien);
      await attendre(4800);
      if (!o.encore()) return;
      o.dire('Et je le déplie.');
      prises.remettrePlis(V.plis);
      await voler(lienDe('Plier le temps à la main'), { monter: true });
      if (!o.encore()) return;
      await prises.reculer(8);
      if (o.encore()) seRanger();
    },
    etapes: [
      { texte: 'À toi : pose deux doigts ensemble sur deux cartes, une en haut, une en bas ; garde-les immobiles jusqu\'à la vibration, puis rapproche-les.',
        reussi: (o, d) => prises.plis().length > d.plis },
    ],
    fin: 'Ce pli s\'en va avec la visite. Chez toi, Flora › tout › Voir › Déplier défait les tiens.',
  },
};
async function scene(api, o) {
  const moi = ++jeton;
  prises.lignes([]);
  const r = await jouer(o.titre, { scene: SCENES_BLOC[o.titre], releve: () => ({ vue: prises.vue(), plis: prises.plis().length }) });
  if (moi !== jeton || !V || r === 'arrete') return;
  prises.remettrePlis(V.plis);
  montrerFiche(api, o);
}
