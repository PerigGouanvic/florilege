// Épreuve de charge de Florilège.
//
// But : montrer sur un téléphone des milliers de spicae dans une même vue, et
// une vie entière de loin, avec un passage doux de loin à près.
//
// Principe d'affichage : chaque spica est un seul rectangle, à une seule place.
// Ce qui change avec la distance, c'est seulement la manière de le peindre :
//   - de loin, d'une couleur, puis d'après une petite image de lui-même prise
//     dans une grande planche commune ; tous les rectangles lointains partent
//     ensemble vers la carte graphique, en une seule liste ;
//   - en s'approchant, une image plus nette vient se poser exactement à la
//     même place et à la même taille, en fondu ;
//   - tout près, la page vivante prend la place de sa propre photo, alignée
//     au pixel près.
// Les mesures s'affichent dans l'interface, jamais dans une console.

// en premier : l'espace inventé de la visite pose son contenu avant que les modules ne lisent ce qui est gardé
import { contenuPret, photosDeLaVisite } from './visite-contenu.js?v=1';
import * as THREE from './lib/three.module.min.js';
import { importerExportTikTok, lireFichierExport, GESTES } from './importeur-tiktok.js?v=11';
import { enVideo, aResoudre, sansDoubles } from './partages.js?v=2';
import * as captures from './captures.js?v=22';
import * as serie from './serie.js?v=4';   // réparer les images en série (20 déc.)
import { imageARefaire, dejaLue } from './a-reparer.js?v=20261212-1030';
import { aApercevoir, pageALire, lireApercu, depuisMain, avecApercu } from './apercus.js?v=1';
import { lireLegendes, garderLegende, aDemander, depuisOembed, depuisPage, enVerso, adresseVideo, adresseOembed, lireVideo, LU } from './legendes.js?v=20261229-11';
import * as lectures from './lectures.js?v=20261229-11';
import { chercher as chercherPage, possible as peutChercher } from './chercher.js?v=20261211-0300';
import { reprendreExport, reprendre, garder } from './garde-export.js?v=11';
import { infos, dessiner, THEMES, hacher } from './vignettes.js?v=11';
import * as photos from './photos.js?v=12';
import * as flora from './flora.js?v=20261229-11';
import * as commandes from './flora-commandes.js?v=20261229-1';
import * as fonctions from './flora-fonctions.js?v=20261229-2';   // une fiche par fonction : où elle en est, comment la lancer
import * as fiches from './flora-fiches.js?v=20261229-8';
import * as nouvelleAppli from './nouvelle-appli.js?v=20261222-1';   // une application plus récente dans Releases
import { dateVersion } from './nouvelle-appli.js?v=20261222-1';
import './flora-cerveau.js?v=20261229-8';   // le cerveau de Flora (sans clé, il se tait)
import { brancherScene, sorteDe } from './flora-scene.js?v=20261229-2';   // l'espace prêté à Flora
import * as sauvegarde from './sauvegarde.js?v=20261226-2';
import { initPastille } from './pastille.js?v=20261212-1330';
import * as lentille from './loupe.js?v=20261213-0250';
import * as vols from './envol.js?v=20261216-2012';   // le vol de Flora (géométrie)
import * as regle from './regle.js?v=20261213-3';   // les dates de l'échelle (Flora dans le coin)
import { rendre, brut, lireBlocs, reglerImages } from './texte-riche.js?v=20261225-1803';
import * as composition from './composition.js?v=20261225-1803';
import * as images from './images.js?v=20261212-2350';
import * as conversations from './conversations.js?v=20261203-0500';
import * as agenda from './agenda.js?v=20261210-0052';
import * as sessions from './sessions.js?v=20261212-2350';
import { lireGroupes, magasinTelephone, vectoriserPaquet, DIM as PASSAGE_DIM } from './vecteurs.js?v=20261205-2000';
import { sensDesConversations, etendue, couloirsParSens, parLeTemps } from './sens-x.js?v=20261209-3';
import { magasinElements, cleVideo, cleAgenda, texteAgenda, cleEcrit, texteEcrit, texteVideo, echantillonPassages } from './vecteurs-elements.js?v=20261209-7';
import { ecouter as ecouterFlora, emettre as emettreFlora, CLES as CLES_FLORA } from './flora-contrat.js';
import { reliefs, texteDuPassage } from './relief.js?v=20261206-1000';
import * as corps from './corps.js?v=20261206-2300';
import { creerParente } from './parente.js?v=20261204-1';
import { chercheur, vecteurDuTexte } from './resonance.js?v=20261212-1654';
import { creerLasso, dedans } from './lasso-carte.js?v=20261211-0231';
import * as corbeille from './corbeille.js?v=20261211-0231';
import * as liens from './liens.js?v=20261222-1';   // les liens bruts (deux doigts) et les floriliens de contiguïté
import * as captureLiens from './capture-liens.js?v=4';
import * as apprendre from './apprendre-liens.js?v=2';   // Flora apprend des liens faits à la main   // lier dès la capture : liens et versos en attente
import * as ranger from './ranger.js?v=20261229-8';
import { periodeDans } from './flora-periodes.js?v=20261229-2';
import * as controle from './controle.js?v=20261229-11';   // au point ou non, avant de ranger
import * as etatEspace from './etat-espace.js?v=20261229-8';   // où en est l'espace, pour de vrai
import * as approcher from './approcher.js?v=20261228-1';   // « approche-moi les cartes qui parlent de… »
import * as placerOrdre from './placer-ordre.js?v=20261229-5';   // les cartes dans l'ordre de la personne
import * as airesFlora from './aires-flora.js?v=20261229-5';   // la phrase, les aires et leur flair
import * as effacer from './effacer.js?v=1';   // supprimer une carte en le disant
import * as present from './present.js?v=2';   // aller au présent
import * as elastique from './elastique.js?v=2';
import { brancherBloc } from './visite-bloc.js?v=3';   // la visite de Flora dans le bloc du guide (22 déc.)
import * as guideBloc from './guide-bloc.js?v=4';   // le guide dans l'espace (21 déc.)   // les liens élastiques (21 déc.)   // Ranger avec Flora (17 déc.)
import * as correction from './correction.js?v=20261226-2';   // la correction de ce qui est dicté
import { estLemme, peindreFleur, fleurSVG, FLEUR_DEDANS } from './lemmes-dehors.js?v=2';   // les lemmes posés dehors
import { creerBallet, placesOrganiques } from './ballet.js?v=20261207-0100';
import { creerFenetre, fournisseur, SANS, LARGEUR as L_FEN, HAUTEUR as H_FEN, TAILLE, INTERLIGNE } from './roulette.js?v=20261225-1803';
reglerImages(images.adresseLisible);   // dans l'application, les images des fleurs sont gardées
import { construireTemps, bPourNuit, dureeCourte } from './temps.js?v=1';
import { lireAmas, texteAnalyse, seuilVoisin, VECTEURS_MAX } from './amas.js?v=20261212-2330';
import { lireGroupesAmas, ecrireGroupesAmas, nouveauGroupe, nouveauCentre, ajouterAuGroupe, retirerDuGroupe, effacerGroupe, partager, ordreDeRevue, sansLaSorte, baseSansSorte, projeter, estDe, demandeDeRevue, affiner, PROPOSEES } from './revue.js?v=6';   // la revue des amas, les centres d'intérêt
import { placerGroupes, couloirsReserves, deplacer as deplacerGroupe, demandeDePlace, DEMI_LARGEUR, RECUL_PILE, PILE_MAX } from './places-groupes.js?v=2';   // la place des groupes en X
import { plier as plierPoint, deplier, ajouter, ecart, angleDeLEcart, ouverture, ANGLE_MAX } from './plis.js?v=6';
// Les images TikTok en pause (Perig, 11 déc. : « c'est des refus à répétition, je pense que
// je suis en train de me faire bannir ») : celles qui sont faites restent, on n'en demande
// plus ; réparer une image à la main reste possible.
const CAPTURES_TIKTOK = false;

// ─── Réglages ────────────────────────────────────────────────────────────
const params = new URLSearchParams(location.search);
const JEU = params.get('jeu') || 'riche';
const UNITES_PAR_HEURE = 4;          // échelle de Y : réglage de vue, l'ordre seul est inviolable
const L = 0.45, H = 0.8;             // taille d'une spica (vidéo verticale)
const NETTES_MAX = 50;               // images nettes à la fois
const HEURE = 3600e3;
const FOV = 50;

// ─── La profondeur (Z) ───────────────────────────────────────────────────
// Z ne se calcule pas : c'est la charge qu'une chose a pour soi, réglée à
// l'œil. Z+ rapproche la spica de l'œil et l'agrandit (comme dans Poietic,
// la taille croît de façon exponentielle avec Z), si bien qu'une image très
// chargée se lit même de très loin. Z− fait reculer et rapetisser ce qui
// est détail. Plus grande que l'écran, une spica se dissout : on la traverse
// comme une porte et l'on retrouve ce qu'il y a derrière.
const PROF_MIN = -4, PROF_MAX = 8;
const K_PROF = 0.45;         // taille × e^(0,45 · Z) : Z = 8 → ×37, Z = −4 → ×0,17
const AVANCE = 1.2;          // de combien un cran de Z rapproche de l'œil (unités du monde)
const echelleDe = p => Math.exp(K_PROF * p);
const CLE_PROF = 'florilege-epreuve-profondeur-v1';
function lireProfondeurs() { try { return JSON.parse(localStorage.getItem(CLE_PROF)) || {}; } catch (_) { return {}; } }
function ecrireProfondeurs(n) { try { localStorage.setItem(CLE_PROF, JSON.stringify(n)); } catch (_) { /* navigateur sans mémoire locale */ } }
let importantes = [];   // indices des spicae avancées (Z > 0), qui débordent de leur moment
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));

// La porte (Perig, 17 déc., d'après le labo du surplomb) : une carte se lit jusqu'au plein
// écran ; plus près, elle devient transparente et l'on voit ce qu'elle couvre, sans passer
// dessous. Le remplissage : la part de l'écran qu'elle prend, en hauteur ou en largeur
// (sur un téléphone, la largeur d'abord). Transparente de 1 à 1,18 (la distance × 0,85) ;
// le doigt passe à travers dès le milieu. Les cartes, leur halo, les images nettes, les
// fenêtres des conversations : tout suit la même règle.
const PORTE_DEBUT = 1, PORTE_FIN = 1.18, PORTE_TOUCHER = (PORTE_DEBUT + PORTE_FIN) / 2;
const remplissage = r => Math.max(r.h / innerHeight, r.w / innerWidth);
const ouvertureDe = k => { const t = Math.min(1, Math.max(0, (k - PORTE_DEBUT) / (PORTE_FIN - PORTE_DEBUT))); return 1 - t * t * (3 - 2 * t); };
const traversee = r => remplissage(r) > PORTE_TOUCHER;

// ─── Mesures ─────────────────────────────────────────────────────────────
const mesures = {
  chargement: {}, images: [], pire: 0, aCoups: 0,
  enEcran: 0, vignettes: 0, fines: 0, finesVoulues: 0, manquantesFines: 0, nettes: 0, page: 0, manquantes: 0, tuilesParSec: 0, tuilesCompte: 0,
  parcours: null,
};
// La version affichée vient du numéro du script dans index.html
// (florilege.js?v=AAAAMMJJ-HHMM, heure de Montréal) : on sait sur quoi on est.
const datePage = dateVersion(/[?&]v=([\d-]+)/.exec(import.meta.url)?.[1]);
const VERSION_VUE = datePage ? `v. ${datePage}` : 'version inconnue';
// Les images lentes et ce qui les a remplies (Perig, 7 déc. : des à-coups quand les sœurs
// arrivent ; on mesure avant de corriger). compter(nom, f) : le temps passé dans f, ajouté
// à l'image en cours ; une image de plus de 50 ms garde le détail. Les noms marqués
// « dans » sont comptés à l'intérieur d'un autre (ils ne s'additionnent pas au reste).
const DANS = new Set(['fenêtre créée', 'miniature', 'mise en page', 'repères']);
const chrono = new Map(), chronoTotal = new Map();
mesures.lentes = []; mesures.nLentes = 0; mesures.nImages = 0; mesures.depuis = performance.now();
function compter(nom, f) {
  const t = performance.now();
  try { return f(); } finally { const d = performance.now() - t; chrono.set(nom, (chrono.get(nom) || 0) + d); }
}
function remettreMesures() {
  mesures.lentes = []; mesures.nLentes = 0; mesures.nImages = 0; mesures.depuis = performance.now(); chronoTotal.clear(); mesures.navigateur = []; navScripts.clear();
}
function bilanImage(duree) {
  mesures.nImages++;
  for (const [k, v] of chrono) chronoTotal.set(k, (chronoTotal.get(k) || 0) + v);
  if (duree > 50) {
    mesures.nLentes++;
    let js = 0;
    for (const [k, v] of chrono) if (!DANS.has(k)) js += v;
    const parts = [...chrono].filter(([, v]) => v >= 2).sort((a, b) => b[1] - a[1]);
    mesures.lentes.push({ duree, parts, reste: Math.max(0, duree - js), appel: !!appel });
    if (mesures.lentes.length > 8) mesures.lentes.shift();
  }
  chrono.clear();
}
// le navigateur lui-même (mise en page, styles) : l'API des images longues, si la WebView l'a
mesures.navigateur = [];
const navScripts = new Map();
try {
  if (PerformanceObserver.supportedEntryTypes?.includes('long-animation-frame'))
    new PerformanceObserver(l => {
      for (const e of l.getEntries()) {
        const fin = e.startTime + e.duration;
        // les scripts de l'image longue, nommés : fonction (ou ce qui l'a lancée) et fichier
        for (const sc of e.scripts || []) {
          if (sc.duration < 5) continue;
          const fichier = String(sc.sourceURL || '').split('/').pop().split('?')[0];
          const nom = `${sc.sourceFunctionName || sc.invoker || '?'}${fichier ? ' (' + fichier + ')' : ''}`;
          const v = navScripts.get(nom) || { ms: 0, n: 0, pire: 0, force: 0 };
          v.ms += sc.duration; v.n++; v.pire = Math.max(v.pire, sc.duration); v.force += sc.forcedStyleAndLayoutDuration || 0;
          navScripts.set(nom, v);
        }
        mesures.navigateur.push({ duree: e.duration, scripts: e.renderStart ? e.renderStart - e.startTime : e.duration,
          rendu: e.renderStart ? (e.styleAndLayoutStart || fin) - e.renderStart : 0, miseEnPage: e.styleAndLayoutStart ? fin - e.styleAndLayoutStart : 0 });
        if (mesures.navigateur.length > 40) mesures.navigateur.shift();
      }
    }).observe({ type: 'long-animation-frame', buffered: false });
} catch (_) { /* pas d'API : on garde nos chronos */ }
const elMesures = document.getElementById('mesures');
elMesures.classList.add('replie');
// Les mesures sont cachées ; Outils › Mesures les montre, un second toucher les cache.
// Rien ne reste en haut de l'écran d'une ouverture à l'autre (Perig, 9 déc. : la ligne
// des images par seconde n'est plus d'actualité). Pendant le chargement (rien n'est
// encore posé), l'état reste visible.
try { localStorage.removeItem('florilege-mesures-visibles'); } catch (_) { /* rien */ }   // l'ancien choix, gardé
let mesuresVisibles = false;
function appliquerMesures() { elMesures.classList.toggle('cachees', !mesuresVisibles && N > 0); }
function montrerMesures(oui = !mesuresVisibles) {
  mesuresVisibles = oui;
  appliquerMesures();
}
const t0 = performance.now();

function etat(txt) { elMesures.textContent = txt; elMesures._ligne = null; }

// ─── Scène ───────────────────────────────────────────────────────────────
const conteneur = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
const DPR = Math.min(window.devicePixelRatio || 1, +(params.get('dpr') || 2));
renderer.setPixelRatio(DPR);
renderer.setSize(innerWidth, innerHeight);
renderer.setClearColor(0x0d0f14);
conteneur.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(FOV, innerWidth / innerHeight, 0.01, 1e7);

const vue = { x: 0, y: 0, z: 0, dist: 60, incl: 0, tour: 0 };   // point regardé, distance, inclinaison, tour autour (π : de dos)
const deDos = () => Math.cos(vue.tour) < 0;
let coteDos = false;   // le côté que montrent les tuiles et les images nettes
// L'inclinaison et les panneaux debout sont des préférences : on les retrouve
// à l'ouverture suivante. Par défaut, à plat et couchés.
const CLE_VUE = 'florilege-epreuve-vue-v1';
const prefVue = (() => { try { return JSON.parse(localStorage.getItem(CLE_VUE)) || {}; } catch (_) { return {}; } })();
let debout = !!prefVue.debout;
const versOeil = new THREE.Vector3();
function garderPrefVue() {
  try { localStorage.setItem(CLE_VUE, JSON.stringify({ incl: vue.incl, debout, largeurX, zDefaut, hNuit })); } catch (_) {}
}
let origine = 0;                                  // origine flottante en Y (précision des grands nombres)
// Écartement de X : désactivé (30 nov.). Il élargissait X avec la distance pour
// que, de loin, Florilège ne ressemble pas à un fil, mais il brisait la
// proportionnalité de l'espace et rendait la profondeur illisible. L'espace
// est désormais proportionnel : ex reste à 1.
let ex = 1;
// La largeur de tout l'espace en X, réglée par la personne (Flora → Voir) :
// seuls les écarts entre colonnes grandissent, pas les images.
let largeurX = Math.min(8, Math.max(1, +prefVue.largeurX || 1));
// Le Z par défaut, réglé par la personne (Flora → Voir ; Perig, 4 déc.) : il
// avance ou recule tout l'espace d'un coup, et c'est le Z de ce qui arrive
// sans profondeur propre. La profondeur de chaque spica (sp.prof, celle qu'on
// règle à la main) s'y ajoute : les écarts restent.
const Z_DEFAUT_MIN = -4, Z_DEFAUT_MAX = 4;
let zDefaut = Math.min(Z_DEFAUT_MAX, Math.max(Z_DEFAUT_MIN, +prefVue.zDefaut || 0));
const profVue = sp => (sp.prof || 0) + zDefaut;   // la profondeur vue : la sienne plus le Z par défaut
const distLargeur = () => (X_DROITE - X_GAUCHE + 8) / camera.aspect / (2 * TAN);

// ─── Le temps ────────────────────────────────────────────────────────────
let tMaintenant = Date.now();   // avance avec l'horloge : avancerLePresent()
// Le temps resserré (temps.js) : un vide ne garde qu'une hauteur qui croît comme
// le logarithme de sa durée. Le curseur « Resserrer le temps » règle la hauteur
// d'une nuit, de celle du temps droit (32 unités) jusqu'à un peu plus d'une carte.
const R_DROIT = UNITES_PAR_HEURE / HEURE;   // unités par ms
const NUIT_DROITE = 32, NUIT_SERREE = 1.05, NUIT_DEFAUT = 1.6;   // hauteur d'une nuit, en unités
let hNuit = Math.min(NUIT_DROITE, Math.max(NUIT_SERREE, +prefVue.hNuit || NUIT_DEFAUT));
let tempsR = { yDe: t => (tMaintenant - t) * R_DROIT, grandsVides: [] };
// Trois manières de donner sa hauteur au temps, l'ordre restant toujours le même :
//  - resserré (par défaut) : les vides, de la nuit aux années, ne gardent qu'un peu de hauteur ;
//  - droit : chaque heure a la même hauteur ;
//  - au rythme : chaque spica apporte sa part de hauteur (de quoi tenir
//    COLONNES par rangée), et le temps vide n'en garde qu'un filet. Les moments
//    chargés se déplient en mosaïque, les longues absences se resserrent.
let modeTemps = 'resserre';
const COLONNES = 6, FILET = 0.004;   // FILET : unités par heure vide
let tsTries = new Float64Array(0);   // dates de toutes les spicae, croissantes
function apresT(t) {   // nombre de spicae strictement plus récentes que t
  let lo = 0, hi = tsTries.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (tsTries[m] <= t) lo = m + 1; else hi = m; }
  return tsTries.length - lo;
}
const yDe = t => modeTemps === 'rythme'
  ? (tMaintenant - t) / HEURE * FILET + apresT(t) * H * 1.06 / COLONNES
  : modeTemps === 'resserre' ? tempsR.yDe(t)
  : (tMaintenant - t) / HEURE * UNITES_PAR_HEURE;
function tDe(y) {   // inverse, par dichotomie (rarement appelée)
  let a = tMaintenant - 200 * 365.25 * 86400e3, b = tMaintenant + 50 * 365.25 * 86400e3;
  for (let i = 0; i < 80; i++) { const m = (a + b) / 2; if (yDe(m) > y) a = m; else b = m; }
  return (a + b) / 2;
}

// ─── Données ─────────────────────────────────────────────────────────────
let N = 0;
let S = [];             // spicae : { lien, t, inf, x, y, z }
let ordreY;             // indices triés par y croissant (du présent vers le passé)
let ys;                 // Float64Array des y, dans l'ordre ordreY

async function charger() {
  etat(`Jeu fictif « ${JEU} » : téléchargement…`);
  const debut = performance.now();
  const rep = await fetch(`donnees/user_data_tiktok_${JEU}.json`);
  if (!rep.ok) throw new Error(`jeu introuvable (${rep.status})`);
  const lecteur = rep.body.getReader();
  const morceaux = []; let recu = 0, dernier = 0;
  for (;;) {
    const { done, value } = await lecteur.read();
    if (done) break;
    morceaux.push(value); recu += value.length;
    if (performance.now() - dernier > 150) {
      dernier = performance.now();
      etat(`Jeu fictif « ${JEU} » : ${(recu / 1e6).toFixed(1)} Mo reçus…`);
    }
  }
  const octets = new Uint8Array(recu); let o = 0;
  for (const m of morceaux) { octets.set(m, o); o += m.length; }
  mesures.chargement.telechargement = performance.now() - debut;
  mesures.chargement.mo = recu / 1e6;

  let t = performance.now();
  const json = JSON.parse(new TextDecoder().decode(octets));
  const { spicae, ignorees } = importerExportTikTok(json, { tPlantation: tMaintenant });
  mesures.chargement.lecture = performance.now() - t;
  mesures.ignorees = ignorees;

  return spicae;
}

// Ce qui tient lieu d'oEmbed pour une photo : son nom, et une couleur d'attente
// jusqu'à ce que sa petite image soit décodée.
// Un texte écrit dans Florilège : une carte claire, sans thème (au milieu).
function infosEcrit(s) {
  // une fleur, de loin : une étoile d'or pâle, sur la nuit
  return { h: hacher(s.lien), h2: hacher(s.lien + '#'), theme: { nom: 'écrit' }, legende: '', moyenne: s.fleur ? [1, 0.94, 0.8] : s.session ? (s.attend ? [0.95, 0.89, 0.76] : [0.91, 0.89, 0.94]) : s.agenda ? [0.89, 0.93, 0.88] : s.partage ? [0.88, 0.91, 0.93] : [0.92, 0.89, 0.8] };
}
// Une fleur (estFleur) : du texte blanc sur la nuit, sans cadre ni papier (Perig, 7 déc. :
// la maquette sur la nuit, « On y est arrivé » ; 10 déc. : sans cadre, une fleur peut être
// de toute taille et tendre vers le lemme). Sa tête (« 🌸 Fleur · … ») en petit, dorée ;
// le texte garde sa taille de lecture et prend la hauteur qu'il lui faut ; de loin, des
// traits pâles, autant que le texte a de lignes. Ce qui n'est pas peint reste transparent.
const POLICE_FLEUR = "'Cormorant Garamond', 'Liberation Serif', Georgia, serif";
function dessinerFleur(ctx, w, h, s, { papier = false } = {}) {
  ctx.clearRect(0, 0, w, h);
  if (papier) return;   // la page vivante écrit elle-même, sur la nuit
  const marge = w * 0.06;
  if (w < 60) {   // de loin : la tête dorée, puis des traits pâles
    const [tete, ...reste] = brut(s.texte).split('\n');
    const corps = (reste.length ? reste : [tete]).join(' ').replace(/\s+/g, ' ').trim();
    const ep = Math.max(1, h * 0.022);
    ctx.fillStyle = 'rgba(255,214,120,0.85)'; ctx.fillRect(marge, h * 0.05, (w - 2 * marge) * 0.5, ep);
    ctx.fillStyle = 'rgba(241,238,230,0.75)';
    const n = Math.min(9, Math.max(1, Math.ceil(corps.length / 42)));
    for (let k = 0; k < n; k++) ctx.fillRect(marge, h * (0.13 + k * 0.085), (w - 2 * marge) * (k === n - 1 && n > 1 ? 0.55 : 1), ep);
    return;
  }
  const page = pageDe(s), fs = w * page.k;   // la même mise en page que de près
  // la fleur d'un groupe du guide couvre des cartes pâles : un voile de nuit aux bords fondus derrière son
  // texte (Perig, 22 déc. : le texte n'était lisible que sur le noir) ; de près elle s'ouvre avec lui
  if (s.guide && w >= 200) {
    const m = w * 0.09;
    ctx.save();
    ctx.shadowColor = ctx.fillStyle = 'rgb(11,13,18)'; ctx.shadowBlur = w * 0.08; ctx.globalAlpha = 0.93;
    ctx.fillRect(m * 0.55, m * 0.55, w - 1.1 * m, h - 1.1 * m);
    ctx.restore();
  }
  const ombre = w >= 200;   // net (de près) : l'ombre douce de la maquette ; dans les planches, sans
  if (ombre) { ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = fs * 0.35; }
  if (s.lemme && page.tete) {   // un lemme posé dehors : sa fleur d'or au cœur rose, en indice, au début (le lien arrive)
    ctx.shadowColor = 'transparent';
    peindreFleur(ctx, marge + fs * 0.25, h * 0.02 + fs * 0.59, fs * 0.5, FLEUR_DEDANS);
    if (ombre) ctx.shadowColor = 'rgba(0,0,0,0.9)';
  }
  ctx.save();
  if (!page.tient) { ctx.beginPath(); ctx.rect(0, 0, w, h * 0.94); ctx.clip(); }
  composition.peindre(ctx, page, { x: marge, y: h * 0.02, em: fs, mesurer: mesureNuit, couleur: '#f1eee6', lien: '#ffd678', tete: 'rgba(255,214,120,0.85)' });
  ctx.restore();
  if (ombre) { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; }
}
// La mise en page d'une carte écrite (composition.js), la même pour la face peinte et pour la
// page vivante (tailleTexte) : la plus grande taille où le texte tient dans sa place, en parts
// de la carte. Les places et les bornes sont celles du CSS (#page.ecrit .legende, .nuit, .avec-photo).
const POLICE_PAPIER = 'Georgia, serif', MOTS_FACE = 9000;   // au-delà, la carte est pleine depuis longtemps
const mesurePapier = composition.creerMesure(document.createElement('canvas').getContext('2d'), POLICE_PAPIER);
const mesureNuit = composition.creerMesure(document.createElement('canvas').getContext('2d'), POLICE_FLEUR);
const pagesEcrites = new Map();
const sansPhoto = t => String(t ?? '').replace(/^!\[\]\([^)]*\)\s*/, '');   // une session : sa photo est en tête, à part
function pageDe(s, img = false) {
  const texte = String(s.texte ?? ''), cle = (s.fleur ? s.lemme ? 'l' : 'f' : img ? 'i' : 'p') + texte;
  let r = pagesEcrites.get(cle);
  if (!r) {
    r = compter('mise en page', () => composerCarte(s, texte.slice(0, MOTS_FACE), img));
    if (pagesEcrites.size > 2000) pagesEcrites.delete(pagesEcrites.keys().next().value);
    pagesEcrites.set(cle, r);
  }
  return r;
}
function composerCarte(s, texte, img) {
  const R = H / L;   // la hauteur de la carte, en largeurs
  if (s.fleur) {
    const [t, ...reste] = texte.split('\n'), corps = reste.join('\n'), avecTete = !!corps.trim();
    const tete = avecTete && { taille: 0.62, interligne: 1.9, texte: s.lemme ? brut(t).replace(/^[^\p{L}\p{N}]+/u, '').trim() : brut(t).trim(), retrait: s.lemme ? 0.625 : 0 };
    const blocs = composition.preparer(lireBlocs(avecTete ? corps : texte), mesureNuit, { interligne: 1.4, espaces: false, tete });
    return { ...composition.composer(blocs, 0.88, 0.92 * R, { max: 0.066, min: 0.03 }, mesureNuit), tete: avecTete };
  }
  // sous une image : le texte sans les adresses (l'image d'un lien dit d'où elle vient)
  if (img && !s.session) texte = texte.replace(/!\[[^\]]*\]\([^)\s]+\)/g, '').replace(/(^|\s)https?:\/\/\S+/g, '$1').trim();
  else texte = sansPhoto(texte);
  const blocs = composition.preparer(lireBlocs(texte), mesurePapier);
  return composition.composer(blocs, 0.82, (img ? 0.32 : 0.86) * R, img ? { max: 0.07, min: 0.035 } : { max: 0.085, min: 0.035 }, mesurePapier);
}
function dessinerEcrit(ctx, w, h, s, { date = '', papier = false } = {}) {
  if (s.fleur) { dessinerFleur(ctx, w, h, s, { papier }); return; }
  if (s.guide) date = '';   // le guide n'a pas d'heure à lui : il est avant tout
  // partagé : un papier un peu bleuté ; agenda : un peu vert ; une session tenue ailleurs : un peu
  // mauve, doré quand elle a répondu depuis ta dernière visite (sessions.js)
  ctx.fillStyle = s.session ? (s.attend ? '#f3e3c3' : '#e8e4ef') : s.agenda ? '#e3ece0' : s.partage ? '#e6ecef' : '#efe9da'; ctx.fillRect(0, 0, w, h);
  const marge = w * 0.09, traits = w < 60;
  const dater = () => {   // la date, au même endroit de loin et de près
    if (!date) return;
    ctx.fillStyle = 'rgba(43,42,38,0.55)'; ctx.font = `400 ${w * 0.04}px system-ui, sans-serif`; ctx.textBaseline = 'top';
    if (traits) ctx.fillRect(marge, h * 0.95, w * 0.48, 1); else ctx.fillText(date, marge, h * 0.94);
    ctx.textBaseline = 'alphabetic';
  };
  if (papier) { dater(); return; }   // la page vivante écrit le texte elle-même
  // une image dans la fleur (![…](adresse) ou adresse d'image) : peinte en tête de la carte,
  // quand l'application la garde (sinon le navigateur refuse de la peindre dans la carte)
  const adresse = images.peutPeindreDistante() ? images.premiereImage(s.texte) : null;
  const img = adresse ? images.imageFleur(adresse, () => repeindreSpica(s)) : null;
  const page = pageDe(s, !!img);
  if (img) {
    const seule = !page.lignes.length;
    photos.peindreImage(ctx, img, 0, 0, w, seule ? h : Math.round(h * 0.56), 1);
    if (seule) return;
  }
  const haut = h * (img ? 0.59 : 0.05);
  ctx.save();
  if (!page.tient) { ctx.beginPath(); ctx.rect(0, haut, w, h * 0.91 - haut); ctx.clip(); }   // il continue : de près, on le fait défiler
  composition.peindre(ctx, page, { x: marge, y: haut, em: w * page.k, mesurer: mesurePapier, couleur: '#2b2a26', lien: '#2a5d8f', traits });
  ctx.restore();
  dater();
}

// Une spica dont l'image vient d'arriver : ses cases peintes sont libérées, elle sera repeinte.
function repeindreSpica(sp) {
  const s = S && S[sp.i] && S[sp.i].lien === sp.lien ? S[sp.i] : S && S.find(x => x.lien === sp.lien);
  if (!s) return;
  for (const pl of planches) {
    const c = pl.caseDe ? pl.caseDe[s.i] : -1;
    if (c >= 0) { pl.occupant[c] = -1; pl.libres.push(c); pl.caseDe[s.i] = -1; pl.aCase.array[s.i] = -1; marquer(s.i); }
  }
  for (const nt of nettes) if (nt.i === s.i) { nt.i = -1; nt.maille.visible = false; }
}

// Une conversation importée (une IA, une recherche). De loin comme de près,
// elle a l'apparence de sa fenêtre (roulette.js) : la carte en est la
// miniature (Perig, 6 déc. : l'écart entre la carte de loin et la fenêtre de
// près était énorme). Mêmes couleurs, même en-tête, la question en bulle à
// droite, le début de la réponse ; de très loin, des traits aux mêmes places.
// La fenêtre qui s'ouvre de près se pose exactement dessus.
const hexRvb = x => [1, 3, 5].map(k => parseInt(x.slice(k, k + 2), 16) / 255);
const paletteConv = s => { const f = fournisseur(s.source); return { f, p: f[f.theme] || f.clair }; };
function infosConv(s) {
  return { h: hacher(s.lien), h2: hacher(s.lien + '#'), theme: { nom: 'conversation' }, legende: s.titre, moyenne: hexRvb(paletteConv(s).p.b) };
}
// ce que la fenêtre montre quand le corps n'est pas rangé (ouvrirFenetre)
const toursDeRepli = s => [['personne', s.question || s.titre], ['ia', s.verso ? s.verso + ' …' : '']];
const sansRenvois = t => brut(t).replace(/\s*\[\d{1,3}(?:\s*,\s*\d{1,3})*\]/g, '');
// La mise en page de la miniature, calculée une fois à la taille de la fenêtre
// (L_FEN × H_FEN pixels, mêmes mesures que le CSS de roulette.js), puis dessinée
// à toute échelle : en texte de près, en traits de loin, aux mêmes places
// (Perig, 6 déc. : les traits de très loin n'avaient pas la même mise en page,
// un saut visible).
const mesureur = document.createElement('canvas').getContext('2d');
const misesEnPage = new Map();
const RE_RENVOIS = /\[(\d{1,3}(?:\s*,\s*\d{1,3})*)\]/g;
// des blocs à la façon de texte-riche.js : paragraphes (lignes gardées), titres, listes
function blocsDe(md) {
  const blocs = [];
  let para = null, liste = false;
  for (const l of String(md || '').replace(/\r\n?/g, '\n').split('\n')) {
    let m;
    if (!l.trim()) { para = null; liste = false; continue; }
    if ((m = l.match(/^\s{0,3}#{1,3}\s+(.*)$/))) { para = null; liste = false; blocs.push({ t: 'titre', l: [m[1]] }); continue; }
    if (/^\s{0,3}(-{3,}|\*{3,}|_{3,})\s*$/.test(l)) { para = null; liste = false; continue; }
    if ((m = l.match(/^\s*([-*+]|\d+[.)])\s+(.*)$/))) { para = null; blocs.push({ t: 'item', l: [m[2]], premier: !liste, num: /\d/.test(m[1]) ? m[1] : '' }); liste = true; continue; }
    if (liste && /^\s{2,}\S/.test(l)) { blocs[blocs.length - 1].l[0] += ' ' + l.trim(); continue; }
    const t = l.replace(/^\s*>\s?/, '');
    if (!para) { liste = false; para = { t: 'para', l: [t] }; blocs.push(para); } else para.l.push(t);
  }
  return blocs;
}
// une ligne de texte → des mots et des pastilles de renvoi, coupés à `large`
function couperEnLignes(texte, large, police) {
  const jetons = [];
  for (const morceau of brut(texte).split(RE_RENVOIS).map((x, k) => [x, k % 2])) {
    if (morceau[1]) { for (const n of morceau[0].split(',')) jetons.push({ n: n.trim() }); continue; }
    for (const [k, mot] of morceau[0].split(/(\s+)/).entries()) if (k % 2 === 0 && mot) jetons.push({ t: mot, colle: k === 0 && jetons.length && !/^\s/.test(morceau[0]) });
  }
  mesureur.font = police;
  const espace = mesureur.measureText(' ').width;
  mesureur.font = `500 11px ${SANS}`;
  for (const j of jetons) if (j.n !== undefined) j.w = Math.max(16, mesureur.measureText(j.n).width + 10) + 2;
  mesureur.font = police;
  for (const j of jetons) if (j.t !== undefined) j.w = mesureur.measureText(j.t).width;
  const lignes = [];
  let cour = [], x = 0;
  for (const j of jetons) {
    const ecart = cour.length && !(j.colle || j.n !== undefined) ? espace : 0;
    if (cour.length && x + ecart + j.w > large && j.n === undefined) { lignes.push({ segs: cour, fin: x }); cour = []; x = 0; }
    else x += ecart;
    cour.push({ ...j, x }); x += j.w;
  }
  lignes.push({ segs: cour, fin: x });
  return lignes;
}
function miseEnPage(s, tours) {
  const cle0 = s.uuid + (tours ? '|c' : '|r');
  if (misesEnPage.has(cle0)) return misesEnPage.get(cle0);
  return compter('mise en page', () => miseEnPage1(s, tours));
}
function miseEnPage1(s, tours) {
  const cle = s.uuid + (tours ? '|c' : '|r');
  if (misesEnPage.has(cle)) return misesEnPage.get(cle);
  const { f } = paletteConv(s);
  const W = L_FEN, H = H_FEN, tete = 50, gauche = 16, large = W - 32, bulleMax = large * 0.84, lh = TAILLE * INTERLIGNE;
  const corpsP = `${TAILLE}px ${f.police}`, titreP = `600 17px ${f.police}`;
  const items = [];
  let y = tete + 8, marge = 0;
  for (const [role, md] of tours || toursDeRepli(s)) {
    if (y > H || !md) continue;
    if (role === 'personne') {
      const lignes = String(md).split('\n').flatMap(l => couperEnLignes(l, bulleMax - 28, corpsP));
      const lb = lignes.length > 1 ? bulleMax : Math.min(bulleMax, lignes[0].fin + 28);
      y += Math.max(marge, 16);
      const bh = lignes.length * lh + 18, x0 = gauche + large - lb;
      items.push({ k: 'bulle', x: x0, y, w: lb, h: bh });
      lignes.forEach((l, n) => items.push({ k: 'ligne', x: x0 + 14, y: y + 9 + n * lh, lh, police: corpsP, ...l }));
      y += bh; marge = 14;
      continue;
    }
    y += marge + 2;
    let bas = 0;   // la marge du bas du bloc précédent (elles fusionnent)
    blocsDe(md).forEach((b, n) => {
      if (y > H) return;
      const titre = b.t === 'titre', item = b.t === 'item';
      const haut = titre ? 17 : item && !b.premier ? 4.8 : 0;
      if (n) y += Math.max(bas, item && !b.premier ? 4.8 : haut || 12); else y += haut;
      const lhB = titre ? 22.95 : lh, xB = gauche + (item ? 20 : 0), police = titre ? titreP : corpsP;
      if (item) items.push({ k: 'puce', x: gauche + 20, y, lh, num: b.num });
      for (const l of b.l.flatMap(t => couperEnLignes(t, large - (item ? 20 : 0), police))) {
        items.push({ k: 'ligne', x: xB, y, lh: lhB, police, titre, ...l }); y += lhB;
      }
      bas = titre ? 5.95 : item ? 4.8 : 12;
    });
    y += 2; marge = 10;
  }
  const r = { items };
  misesEnPage.set(cle, r);
  if (misesEnPage.size > 600) misesEnPage.delete(misesEnPage.keys().next().value);
  return r;
}
// `tours` : le corps ([[rôle, Markdown], …]) s'il est déjà lu ; sinon ce que la
// fenêtre montre sans le corps (la question, le début de la réponse)
function dessinerMiniature(ctx, w, h, s, opts = {}) { compter('miniature', () => dessinerMiniature1(ctx, w, h, s, opts)); }
function dessinerMiniature1(ctx, w, h, s, { tours = null, coins = false } = {}) {
  const { f, p } = paletteConv(s);
  const k = w / L_FEN, tete = 50, texte = w >= 100;
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.scale(k, k);
  const W = L_FEN, H = h / k;
  ctx.fillStyle = p.b;
  if (coins && ctx.roundRect) { ctx.beginPath(); ctx.roundRect(0, 0, W, H, 16); ctx.fill(); } else ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = p.l; ctx.fillRect(0, tete - Math.max(1, 1 / k), W, Math.max(1, 1 / k));
  const rs = 11, cx = 14 + rs;
  ctx.fillStyle = p.a; ctx.beginPath(); ctx.arc(cx, tete / 2, rs, 0, 2 * Math.PI); ctx.fill();
  // un trait à la place d'un texte : sa largeur, à mi-hauteur de la ligne
  const traitDe = (x, yMilieu, l, fs, couleur, alpha) => {
    ctx.globalAlpha = alpha; ctx.fillStyle = couleur;
    ctx.fillRect(x, yMilieu - fs * 0.3, l, Math.max(fs * 0.6, 1 / k));
    ctx.globalAlpha = 1;
  };
  // l'en-tête : le fournisseur en gras, puis le titre, coupé d'un « … »
  let x = cx + rs + 9;
  const finTete = W - 14;
  ctx.textBaseline = 'middle';
  ctx.font = `600 14px ${SANS}`;
  const lNom = ctx.measureText(f.nom).width;
  ctx.font = `500 14px ${SANS}`;
  let titre = ' · ' + (s.titre || '');
  if (ctx.measureText(titre).width > finTete - x - lNom) {
    while (titre.length > 3 && ctx.measureText(titre + '…').width > finTete - x - lNom) titre = titre.slice(0, -1);
    titre += '…';
  }
  const lTitre = ctx.measureText(titre).width;
  if (texte) {
    ctx.fillStyle = p.b; ctx.textAlign = 'center'; ctx.font = `12px ${SANS}`;
    ctx.fillText(f.signe, cx, tete / 2);
    ctx.textAlign = 'start';
    ctx.font = `600 14px ${SANS}`; ctx.fillStyle = p.t; ctx.fillText(f.nom, x, tete / 2);
    ctx.font = `500 14px ${SANS}`; ctx.fillStyle = p.m; ctx.fillText(titre, x + lNom, tete / 2);
  } else {
    traitDe(x, tete / 2, lNom, 14, p.t, 0.6);
    traitDe(x + lNom + 10, tete / 2, lTitre - 10, 14, p.m, 0.35);
  }
  // le corps, coupé sous l'en-tête comme la vue de la fenêtre
  ctx.beginPath(); ctx.rect(0, tete, W, H - tete); ctx.clip();
  for (const it of miseEnPage(s, tours).items) {
    if (it.y > H) break;
    if (it.k === 'bulle') {
      ctx.fillStyle = p.u; ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(it.x, it.y, it.w, it.h, 20); else ctx.rect(it.x, it.y, it.w, it.h);
      ctx.fill();
    } else if (it.k === 'puce') {
      ctx.fillStyle = p.t;
      if (it.num) { if (texte) { ctx.font = `16px ${f.police}`; ctx.textAlign = 'end'; ctx.fillText(it.num, it.x - 6, it.y + it.lh / 2); ctx.textAlign = 'start'; } }
      else { ctx.beginPath(); ctx.arc(it.x - 13, it.y + it.lh / 2, 2.6, 0, 2 * Math.PI); ctx.fill(); }
    } else if (texte) {
      ctx.font = it.police;
      for (const g of it.segs) {
        if (g.n !== undefined) {
          ctx.fillStyle = p.u; ctx.beginPath();
          const gx = it.x + g.x + 1, gw = g.w - 2;
          if (ctx.roundRect) ctx.roundRect(gx, it.y + it.lh / 2 - 7, gw, 17, 8); else ctx.rect(gx, it.y + it.lh / 2 - 7, gw, 17);
          ctx.fill();
          ctx.fillStyle = p.m; ctx.font = `500 11px ${SANS}`; ctx.textAlign = 'center';
          ctx.fillText(g.n, gx + gw / 2, it.y + it.lh / 2 + 1.5);
          ctx.textAlign = 'start'; ctx.font = it.police;
        } else { ctx.fillStyle = p.t; ctx.fillText(g.t, it.x + g.x, it.y + it.lh / 2); }
      }
    } else if (it.fin > 0) traitDe(it.x, it.y + it.lh / 2, it.fin, it.titre ? 17 : 16, p.t, it.titre ? 0.42 : 0.26);
  }
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
}
function dessinerConv(ctx, w, h, s, { date = '', papier = false, tours = null, coins = false } = {}) {
  if (!papier) { dessinerMiniature(ctx, w, h, s, { tours, coins }); return; }
  // de dos, la page vivante (placerPage) garde son papier
  ctx.fillStyle = '#dfe9e6'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#5f8f86'; ctx.fillRect(0, 0, w, Math.max(1, h * 0.018));   // le liseré de la source
  const marge = w * 0.08;
  if (w < 60) {   // de loin : un titre épais, quelques traits
    ctx.fillStyle = 'rgba(30,52,48,0.7)';
    ctx.fillRect(marge, h * 0.1, (w - 2 * marge) * 0.8, Math.max(1, h * 0.04));
    ctx.fillStyle = 'rgba(30,52,48,0.35)';
    for (let k = 0; k < 4; k++) ctx.fillRect(marge, h * (0.24 + k * 0.09), (w - 2 * marge) * (k === 3 ? 0.5 : 1), Math.max(1, h * 0.022));
    return;
  }
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(47,95,86,0.85)';
  ctx.font = `600 ${Math.round(w * 0.045)}px system-ui, sans-serif`;
  // à gauche : le coin droit de la page est plié (on la retourne par là)
  ctx.fillText((s.n > 2 ? `${Math.round(s.n / 2)} échanges · ` : '') + conversations.nomSource(s.source) + ' ◈', marge, marge * 0.7);
  if (date) { ctx.fillStyle = 'rgba(30,52,48,0.55)'; ctx.font = `400 ${Math.round(w * (papier ? 0.035 : 0.045))}px system-ui, sans-serif`; ctx.fillText(date, marge, h * (papier ? 0.945 : 0.93)); }
  if (papier) { ctx.textBaseline = 'alphabetic'; return; }   // la page vivante écrit le texte elle-même
  const bas = h * (date ? 0.9 : 0.95);
  let y = marge * 0.7 + w * 0.09;
  const ecrire = (texte, police, fs, couleur, maxLignes) => {
    ctx.font = `${police} ${fs}px ${police.startsWith('600') ? 'Georgia, serif' : 'system-ui, sans-serif'}`;
    ctx.fillStyle = couleur;
    let l = '', n = 0;
    const mots = texte.split(/\s+/);
    for (let k = 0; k < mots.length; k++) {
      const essai = l ? l + ' ' + mots[k] : mots[k];
      if (ctx.measureText(essai).width > w - 2 * marge && l) {
        if (n + 1 >= maxLignes || y + fs * 2.3 > bas) { ctx.fillText(l + ' …', marge, y); y += fs * 1.3; return; }
        ctx.fillText(l, marge, y); y += fs * 1.3; n++; l = mots[k];
      } else l = essai;
    }
    if (l && y + fs < bas) { ctx.fillText(l, marge, y); y += fs * 1.3; }
  };
  ecrire(s.titre, '600', w * 0.075, '#1e3430', 6);
  if (s.question) { y += w * 0.03; ecrire(s.question, '400', w * 0.055, 'rgba(30,52,48,0.75)', 12); }
  ctx.textBaseline = 'alphabetic';
}

function infosPhoto(s) {
  return { h: hacher(s.lien), h2: hacher(s.lien + '#'), theme: { nom: 'photo' }, legende: s.nom, moyenne: [0.3, 0.31, 0.34] };
}
// Une vidéo de l'export réel : en attendant les vraies vignettes (oEmbed),
// le dessin reste inventé, mais la légende dit seulement ce qu'on sait,
// les gestes faits sur la vidéo.
function infosTikTok(s) {
  const inf = { ...infos(s.lien), legende: s.gestes.map(g => GESTES[g].signe + ' ' + GESTES[g].nom).join('  ') };
  if (s.reelle) inf.moyenne = [0.36, 0.37, 0.42];   // vrai export en attente : une carte sombre, pas un dessin inventé
  return inf;
}

// La carte d'attente d'une vidéo TikTok pas encore photographiée par
// l'application : rien d'inventé, seulement ce qu'on sait (le geste, la date).
function dessinerAttente(ctx, w, h, s, { date = '', texte = true } = {}) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#5a5e6c'); g.addColorStop(1, '#3a3d47');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `${Math.round(w * 0.22)}px system-ui, sans-serif`;
  ctx.fillText(s.gestes.map(x => GESTES[x].signe).join(' '), w / 2, h * 0.42);
  if (texte && w >= 120) {
    ctx.fillStyle = 'rgba(232,230,223,0.6)';
    ctx.font = `400 ${Math.round(w * 0.065)}px system-ui, sans-serif`;
    ctx.fillText('image en route', w / 2, h * 0.58);
    if (date) { ctx.fillStyle = 'rgba(232,230,223,0.75)'; ctx.fillText(date, w / 2, h * 0.92); }
  }
  ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic';
}
// seulement pour un vrai export : les jeux fictifs gardent leurs dessins
const enAttente = s => s.reelle && !s.capturee;

// Pose un jeu de spicae dans l'espace, à la place du précédent.
const photosVisite = photosDeLaVisite();
let posees = [];   // ce qui a été ouvert (export, photos, jeu), sans les écrits
function installer(spicae) {
  const t = performance.now();
  if (maille) { scene.remove(maille); geo.dispose(); maille.material.dispose(); maille = null; }
  if (halo) { scene.remove(halo); halo.geometry.dispose(); halo.material.dispose(); halo = null; }
  for (const pl of planches) {
    pl.occupant.fill(-1); pl.vueA.fill(0); pl.libres.length = 0;
    for (let c = pl.cases - 1; c >= 0; c--) pl.libres.push(c);
  }
  for (const nt of nettes) { nt.i = -1; nt.maille.visible = false; }
  elPage.classList.remove('visible'); pageI = -1;
  oublierFenetres();
  if (saisie >= 0) relacher();
  hasard = false; { const b = document.getElementById('hasard'); b.classList.remove('actif'); b.textContent = 'Z au hasard'; }
  modeTemps = 'resserre'; boutons.plisser.classList.remove('actif'); boutons.plisser.textContent = 'Temps resserré';
  posees = spicae.filter(s => !s.ecrit && !s.videoPartagee && !s.imageRecue && !s.conv && !s.agenda && !s.session);
  // l'espace inventé de la visite : ses photos dessinées, avec la vie inventée
  if (photosVisite.length) { const deja = new Set(posees.map(s => s.lien)); posees = posees.concat(photosVisite.filter(p => !deja.has(p.lien))); }
  spicae = posees.concat(lireEcrits(), conversations.spicae(), agenda.spicae(), sessions.spicae());
  spicae = spicae.concat(spicaeDuGuide(spicae));   // le guide dans l'espace, avant la plus ancienne carte
  // ce qui est dans la corbeille n'est plus posé, même réimporté (corbeille.js)
  const jetees = corbeille.liens();
  if (jetees.size) spicae = spicae.filter(s => !jetees.has(s.lien));
  S = spicae.map(s => ({ ...s, inf: s.conv ? infosConv(s) : s.ecrit ? infosEcrit(s) : s.photo ? infosPhoto(s) : s.tiktok ? infosTikTok(s) : infos(s.lien) }));
  N = S.length;
  S.forEach((s, i) => { s.i = i; });
  const gardes = lireProfondeurs();
  for (const sp of S) { sp.prof = sp.lien in gardes ? gardes[sp.lien] || 0 : sp.guide ? sp.profGuide : 0; sp.reglee = sp.lien in gardes; }
  plisMain = lirePlis();
  poser();
  appliquerProfondeurs();
  construireListe();
  const ens = vueEnsemble();
  distMax = ens.dist * 1.6;
  Object.assign(vue, lireCamera() || vueProche());
  vol = null; vitesse.x = vitesse.y = 0;
  remplirPositions();
  derniereVue = '';
  mesures.chargement.pose = performance.now() - t;
  mesures.chargement.premiereImage = undefined; premiere = true; t0Jeu = performance.now();
  clearTimeout(minuteurLargeur);
  minuteurLargeur = setTimeout(() => proposerLargeur(), 6000);   // une fois la vie posée et regardée un moment
}
let minuteurLargeur = 0;

// La caméra retrouvée : à chaque ouverture, on reprend la vue de la fois
// précédente (une par source). La hauteur est gardée en heure (avant tout pli),
// pour rester juste si la largeur, la manière de compter le temps ou les plis changent.
const CLE_CAMERA = 'florilege-camera-v1';
function lireCamera() {
  try {
    const c = (JSON.parse(localStorage.getItem(CLE_CAMERA)) || {})[sourceDe()];
    if (!c || !Number.isFinite(c.t) || !Number.isFinite(c.dist)) return null;
    const yd = yDe(c.t), y = plierPoint(plisEnY(), c.x, yd, { y: 0, dz: 0, incl: 0 }).y;
    const x = plierPoint(plisEnX(), yd, c.x, { y: 0, dz: 0, incl: 0 }).y;
    return { x, y, z: c.z || 0, dist: Math.min(c.dist, distMax), incl: c.incl || 0, tour: c.tour || 0 };
  } catch (_) { return null; }
}
let derniereCamera = '';
function garderCamera() {
  if (!N || vol) return;
  const yd = deplier(plisEnY(), vue.x, vue.y), xd = deplier(plisEnX(), yd, vue.x);
  const c = { x: xd, t: tDe(yd), z: vue.z, dist: vue.dist, incl: vue.incl, tour: vue.tour };
  const texte = JSON.stringify(c);
  if (texte === derniereCamera) return;
  derniereCamera = texte;
  try {
    const toutes = JSON.parse(localStorage.getItem(CLE_CAMERA)) || {};
    toutes[sourceDe()] = c;
    localStorage.setItem(CLE_CAMERA, JSON.stringify(toutes));
  } catch (_) { /* rien */ }
}
setInterval(garderCamera, 1000);
addEventListener('pagehide', garderCamera);
document.addEventListener('visibilitychange', () => { if (document.hidden) garderCamera(); });

function calculerTemps() {   // à chaque pose : tout ce qui est chargé compte
  const ts = S.map(s => s.t).sort((a, b) => a - b);
  tsTries = Float64Array.from(ts);
  tempsR = construireTemps(ts, tMaintenant, R_DROIT, bPourNuit(hNuit, R_DROIT));
}

// Y exact (l'heure), X par thème avec un léger écartement pour que les
// spicae d'un même moment ne se recouvrent pas, Z par famille de thèmes.
// La largeur en X (lot 6) : le nombre de couloirs. Florilège propose une
// largeur d'après la densité de ce qui est posé ; acceptée, elle reste fixée
// (une par source : l'export, les photos, chaque jeu), jusqu'à ce qu'on en
// redemande une à Flora. Sans largeur fixée : tous les couloirs.
// Les conversations se placent par le sens (sens-x.js) et n'ont pas de limite
// de largeur : de nouveaux thèmes peuvent aller plus loin que tout ce qui existe.
// Les faux thèmes TikTok et la largeur proposée (lot 6) gardent leur étendue d'avant.
const COULOIRS = 1201, MILIEU = 600, COULOIRS_THEMES = 161;
let groupesX = null;      // les grands groupes et l'ordre choisi (vecteurs.js, lireGroupes)
let sensX = null;         // leur traduction en positions par le sens (sens-x.js), quand l'ordre est choisi
let bilanX = null;        // pour les Mesures : ce que le placement en X a donné
// Les couloirs par unité de sens (calculés une fois, sens-x.js) et le curseur
// « Densité en X » (log2 du resserrement : 1 = deux fois plus serré)
const CLE_SENS_X = 'florilege-sens-x-v1';
const reglageSensX = (() => { try { return JSON.parse(localStorage.getItem(CLE_SENS_X)) || {}; } catch (_) { return {}; } })();
let densiteX = Math.min(2, Math.max(-2, +reglageSensX.densite || 0));
const garderSensX = () => { try { localStorage.setItem(CLE_SENS_X, JSON.stringify({ base: reglageSensX.base, densite: densiteX,
  avecVideos: !!reglageSensX.avecVideos, avecAgenda: !!reglageSensX.avecAgenda, avecEcrits: !!reglageSensX.avecEcrits })); } catch (_) { /* rien */ } };
const CLE_LARGEUR = 'florilege-largeur-v1';
const largeurs = (() => { try { return JSON.parse(localStorage.getItem(CLE_LARGEUR)) || {}; } catch (_) { return {}; } })();
const sourceDe = () => S.some(x => x.reelle) ? 'export' : S.some(x => x.photo) ? 'photos' : 'jeu-' + JEU;
let occupation = [];   // pour chaque spica posée, combien de couloirs étaient déjà pris à son moment
// Les cartes déplacées à la main en X (Perig, 9 déc.) : un décalage par rapport à
// leur place par le sens, en couloirs (c) et, pour une conversation, en unités de
// sens (s), pour qu'elle suive le reste quand la densité ou l'ordre change.
const CLE_X_MAIN = 'florilege-x-main-v1';
const mainsX = (() => { try { return JSON.parse(localStorage.getItem(CLE_X_MAIN)) || {}; } catch (_) { return {}; } })();
// L'ordre de la personne (placer-ordre.js), quand elle l'a accepté : { actif, quand, avant, laissees }. Une
// place faite à la main s'y garde pour de bon (a, le couloir), et non par rapport à une place qui changera.
const CLE_PLACEMENT = 'florilege-placement-v1';
let placement = (() => { try { const p = JSON.parse(localStorage.getItem(CLE_PLACEMENT)); return p && p.format === 1 ? p : null; } catch (_) { return null; } })();
let placesOrdre = null;   // ce que le calcul a donné : { cle, x: { lien: couloir }, e: { lien: 'dite'… }, part }
const dansSonOrdre = () => !!(placement?.actif && placesOrdre);
const garderMainsX = () => {
  if (dansSonOrdre()) for (const s of S) { const m = mainsX[s.lien]; if (m && m.a === undefined) m.a = s.centreX + (s.conv && m.s !== undefined && bilanX?.parUnite ? Math.round(m.s * bilanX.parUnite) : m.c || 0); }
  try { localStorage.setItem(CLE_X_MAIN, JSON.stringify(mainsX)); } catch (_) { /* rien */ }
};

// Les conversations, et les vidéos TikTok et les événements de l'agenda dès que
// certains de leur genre sont vectorisés : la position par le sens (sens-x.js) devient
// un couloir ; ceux sans vecteur se posent près de ce qui les entoure dans le temps.
// Rend Map indice → couloir de prédilection, et le bilan pour les Mesures.
// (une note : son texte et son verso, qui peut changer ; pas gardée sur la carte)
const cleSens = s => s.conv ? s.uuid : s.tiktok ? cleVideo(s.idv || captures.idDe(s.lien))
  : s.agenda ? (s.cleSens ??= cleAgenda(texteAgenda(s)))
  : s.session ? cleEcrit(texteEcrit([s.titre, s.sommaires?.at(-1)?.texte || ''].filter(Boolean).join('\n\n'), versoDe(s.lien)))   // une session ailleurs : son titre (et son sommaire), comme une note
  : s.ecrit ? cleEcrit(texteEcrit(s.texte, versoDe(s.lien))) : null;
const estNote = s => s.ecrit && !s.agenda && !s.guide;   // écrite dans Flora, partagée vers Florilège, une fleur, une session ailleurs
const GENRES_SENS = [['tiktok', s => s.tiktok, 'avecVideos'], ['agenda', s => s.agenda, 'avecAgenda'], ['ecrit', estNote, 'avecEcrits']];
function couloirsDesConversations() {
  const centres = new Map();
  if (dansSonOrdre()) {   // chacune chez le thème qui la réclame ; une carte neuve attend à part, jusqu'au prochain calcul
    const { x, part } = placesOrdre, attente = MILIEU + Math.round(part.g + part.l / 2);
    for (const s of S) if (!s.guide) centres.set(s.i, Math.max(0, Math.min(COULOIRS - 1, x[s.lien] === undefined ? attente : MILIEU + x[s.lien])));
    return { centres, bilan: null };
  }
  // un genre quitte sa place d'avant (faux thèmes, milieu) seulement quand certains des siens ont un vecteur
  const genres = sensX ? GENRES_SENS.filter(([, est]) => S.some(s => est(s) && sensX.x.has(cleSens(s)))) : [];
  const tous = S.filter(s => s.conv || genres.some(([, est]) => est(s)));
  if (!tous.length) return { centres, bilan: null };
  const parSens = sensX ? tous.filter(s => sensX.x.has(cleSens(s))) : [];
  if (!parSens.length) { for (const s of tous) centres.set(s.i, MILIEU); return { centres, bilan: { n: tous.length, parSens: 0 } }; }
  const xs = parSens.map(s => sensX.x.get(cleSens(s)));
  // les couloirs par unité de sens : calculés une fois sur la vie d'alors (environ 45 cartes
  // par couloir), puis fixes ; refaits une fois quand les vidéos entrent, une fois quand l'agenda entre
  if (!(reglageSensX.base > 0) || genres.some(([, , drapeau]) => !reglageSensX[drapeau])) {
    reglageSensX.base = couloirsParSens(tous.length, etendue(xs));
    for (const [, , drapeau] of genres) reglageSensX[drapeau] = true;
    garderSensX();
  }
  const parUnite = reglageSensX.base / Math.pow(2, densiteX);
  const milieu = (Math.min(...sensX.places.map(p => p.position)) + Math.max(...sensX.places.map(p => p.position))) / 2;
  const versCouloir = x => Math.max(0, Math.min(COULOIRS - 1, MILIEU + Math.round((x - milieu) * parUnite)));
  const connues = parSens.map((s, k) => ({ t: s.t, x: xs[k] })).sort((a, b) => a.t - b.t);
  const compte = { conv: [0, 0], tiktok: [0, 0], agenda: [0, 0], ecrit: [0, 0] };   // [par le sens, par le temps]
  for (const s of tous) {
    const g = s.conv ? 'conv' : s.tiktok ? 'tiktok' : s.agenda ? 'agenda' : 'ecrit';
    let x = sensX.x.get(cleSens(s));
    if (x === undefined) { x = parLeTemps(connues, s.t); compte[g][1]++; } else compte[g][0]++;
    centres.set(s.i, x === null ? MILIEU : versCouloir(x));
  }
  const f = sensX.familles || {};
  return { centres, bilan: { n: compte.conv[0] + compte.conv[1], parSens: compte.conv[0], parTemps: compte.conv[1], parUnite, places: sensX.places.length,
    ecarts: sensX.ecarts, douceur: sensX.douceur,
    videosSens: compte.tiktok[0], videosTemps: compte.tiktok[1], douceurVideos: f.tiktok?.douceur ?? null, loin: f.tiktok ? f.tiktok.loin : null,
    agendaSens: compte.agenda[0], agendaTemps: compte.agenda[1], douceurAgenda: f.agenda?.douceur ?? null, loinAgenda: f.agenda ? f.agenda.loin : null,
    notesSens: compte.ecrit[0], notesTemps: compte.ecrit[1], douceurNotes: f.ecrit?.douceur ?? null, loinNotes: f.ecrit ? f.ecrit.loin : null } };
}

// Ce qui n'est pas placé par le sens, par sorte, pour les Mesures (Perig, 9 déc. : « les autres
// contenus qui ne sont pas traités… je ne sais trop quoi que j'ai mis récemment ») ; les liens
// seuls (une note qui n'est qu'une adresse) comptés par site.
function pasParLeSens() {
  const n = { notes: 0, images: 0, photos: 0, videos: 0, agenda: 0, sessions: 0 }, sites = new Map();
  for (const s of S) {
    if (s.conv || (sensX && sensX.x.has(cleSens(s)))) continue;
    if (s.imageRecue) n.images++;
    else if (s.photo) n.photos++;
    else if (s.tiktok) n.videos++;
    else if (s.agenda) n.agenda++;
    else if (s.session) n.sessions++;
    else if (s.guide) continue;
    else if (s.ecrit && texteEcrit(s.texte, versoDe(s.lien))) n.notes++;
    else if (s.ecrit) {
      let h = 'sans adresse';
      try { if (s.adresse) h = new URL(s.adresse).hostname.replace(/^(www|m)\./, ''); } catch (_) { /* adresse illisible */ }
      sites.set(h, (sites.get(h) || 0) + 1);
    }
  }
  const l = [];
  if (n.notes) l.push(`${f0(n.notes)} notes avec du texte`);
  if (sites.size) l.push(`${f0([...sites.values()].reduce((a, b) => a + b, 0))} liens seuls (${[...sites].sort((a, b) => b[1] - a[1]).map(([h, k]) => `${h} ${f0(k)}`).join(', ')})`);
  if (n.images) l.push(`${f0(n.images)} images reçues`);
  if (n.photos) l.push(`${f0(n.photos)} photos`);
  if (n.videos) l.push(`${f0(n.videos)} vidéos`);
  if (n.agenda) l.push(`${f0(n.agenda)} événements`);
  if (n.sessions) l.push(`${f0(n.sessions)} sessions ailleurs`);
  return l.join(' · ');
}

// Les groupes gardés et leur place en X (places-groupes.js). sens : i → son couloir d'avant
// (par le sens, sinon par son thème). Garde dans ordreGroupesX l'ordre qui sert, pour Sa place en X.
let ordreGroupesX = [], couloirsGroupesX = new Map();
function placesDesGroupes(sens) {
  const g = lireGroupesAmas();
  if (!g.groupes.length || dansSonOrdre()) { ordreGroupesX = []; couloirsGroupesX = new Map(); return { couloirs: new Map(), de: new Map(), ordre: [] }; }
  const cartes = [];
  for (const s of S) { const c = sens(s.i); if (c !== null) cartes.push({ i: s.i, cle: cleSens(s), lien: s.lien, couloir: c }); }
  const r = placerGroupes(cartes, g.groupes, g.ordreX || [], { min: 0, max: COULOIRS - 1 });
  couloirsGroupesX = r.couloirs;
  ordreGroupesX = r.ordre.map(id => g.groupes.find(x => x.id === id)).filter(Boolean).map(x => ({ id: x.id, nom: x.nom }));
  return r;
}

function poser() {
  calculerTemps();
  const PAS = L * 1.12, ESPACE = H * 1.06;
  const K = Math.min(COULOIRS_THEMES, largeurs[sourceDe()] || COULOIRS_THEMES);
  const lo = MILIEU - Math.floor(K / 2), hi = lo + K - 1;
  // chaque thème a son couloir de prédilection ; s'il est pris, la spica
  // va au couloir libre le plus proche (les couloirs sont communs à tous)
  const centres = THEMES.map((_, i) => K >= COULOIRS_THEMES
    ? MILIEU + Math.round((i - (THEMES.length - 1) / 2) * 5)
    : lo + Math.round(i / Math.max(1, THEMES.length - 1) * (K - 1)));
  const indiceTheme = new Map(THEMES.map((th, i) => [th.nom, i]));
  // les conversations : par le sens, sans couloir à part ni limite de largeur (sens-x.js)
  const cv = couloirsDesConversations();
  const parTemps = S.map((_, i) => i).sort((a, b) => S[a].t - S[b].t);
  const bas = new Float64Array(COULOIRS).fill(Infinity);   // bas de la dernière spica posée dans chaque couloir
  // les groupes gardés, chacun à sa place en X (places-groupes.js) ; autour, un vide
  // où les cartes d'aucun groupe placées par le sens ne viennent pas
  const pg = placesDesGroupes(i => {   // sa place par le sens, sinon celle de son thème
    if (cv.centres.has(i)) return cv.centres.get(i);
    const th = indiceTheme.get(S[i].inf.theme.nom);
    return th === undefined ? MILIEU : centres[th];
  });
  const reserves = pg.couloirs.size ? couloirsReserves(pg.couloirs, COULOIRS) : null;
  const pile = new Uint16Array(COULOIRS);   // combien de cartes d'un groupe se recouvrent dans ce couloir
  // le couloir libre le plus proche du centre, à ce moment-là (interdit : les couloirs à éviter)
  const chercher = (centre, a, b, y, interdit = null) => {
    let choisi = -1, meilleur = -Infinity;
    for (let k = 0; k < COULOIRS * 2; k++) {
      const c = centre + (k % 2 ? (k + 1) / 2 : -k / 2);    // du centre vers les bords
      if (c < a || c > b || (interdit && interdit[c])) continue;
      if (y + ESPACE / 2 <= bas[c]) return c;
      if (bas[c] > meilleur) { meilleur = bas[c]; choisi = c; }
    }
    return choisi;
  };
  const parUniteX = cv.bilan && cv.bilan.parUnite;
  let xMin = Infinity, xMax = -Infinity;
  occupation = new Uint16Array(N);
  for (const i of parTemps) {
    const s = S[i];
    s.y = yDe(s.t);
    if (s.guide) {   // le bloc du guide garde ses places à lui (guide-bloc.js), avant la plus ancienne carte
      s.x = s.gx * L; s.zBase = s.z = 0; s.centreX = MILIEU; s.xMaison = s.x; s.groupeX = undefined; occupation[i] = 0;
      continue;
    }
    const th = indiceTheme.get(s.inf.theme.nom);              // les photos n'ont pas de thème : au milieu
    const parSens = cv.centres.has(i);
    const centre = parSens ? cv.centres.get(i) : th === undefined ? MILIEU : centres[th];
    const a = parSens ? 0 : lo, b = parSens ? COULOIRS - 1 : hi;   // placées par le sens : pas tenues dans la largeur des thèmes
    let pris = 0;
    for (let c = lo; c <= hi; c++) if (s.y + ESPACE / 2 > bas[c]) pris++;
    occupation[i] = pris;
    // sa place par le sens, ou celle de son groupe ; déplacée à la main, elle garde son écart à cette place
    const groupe = pg.de.get(i), m = mainsX[s.lien];
    let maison, recul = 0;
    if (groupe !== undefined) {
      // dans son groupe : un des couloirs du groupe, sinon le sien, en reculant derrière celles qui l'occupent
      const g = pg.couloirs.get(groupe);
      maison = -1;
      for (const k of [0, -1, 1, -2, 2].filter(k => Math.abs(k) <= DEMI_LARGEUR)) {
        const c = g + k;
        if (c >= 0 && c < COULOIRS && s.y + ESPACE / 2 <= bas[c]) { maison = c; break; }
      }
      if (maison < 0) { maison = g; pile[g]++; } else pile[maison] = 0;
      recul = -Math.min(pile[maison], PILE_MAX) * RECUL_PILE;
    } else {
      maison = chercher(centre, a, b, s.y, reserves);
      if (maison < 0) maison = chercher(centre, a, b, s.y);   // (tout réservé dans sa largeur)
    }
    const centreX = groupe !== undefined ? pg.couloirs.get(groupe) : centre;
    const decal = !m ? 0 : m.a !== undefined && dansSonOrdre() ? m.a - centreX : s.conv && m.s !== undefined && parUniteX ? Math.round(m.s * parUniteX) : m.c || 0;
    const choisi = decal ? chercher(Math.max(0, Math.min(COULOIRS - 1, centreX + decal)), 0, COULOIRS - 1, s.y) : maison;
    if (decal) recul = 0;
    s.centreX = centreX; s.xMaison = (maison - MILIEU) * PAS; s.groupeX = groupe;
    bas[choisi] = Math.min(bas[choisi], s.y - ESPACE / 2);
    s.x = (choisi - MILIEU) * PAS;
    s.zBase = s.z = (th === undefined || parSens || groupe !== undefined ? 0 : -(th % 3) * 1.5) + recul;   // les faux thèmes ; les cartes d'un groupe qui ne tiennent pas côte à côte
    if (s.x < xMin) xMin = s.x; if (s.x > xMax) xMax = s.x;
  }
  X_GAUCHE = Math.min(-8, xMin - 2); X_DROITE = Math.max(8, xMax + 2);
  bilanX = cv.bilan && {
    ...cv.bilan,
    largeurConv: Math.round(etendue(S.filter(s => s.conv).map(s => s.x)) / PAS) + 1,
    largeurTikTok: S.some(s => s.tiktok) ? Math.round(etendue(S.filter(s => s.tiktok).map(s => s.x)) / PAS) + 1 : null,
  };
  for (const s of S) { s.yDroit = s.y; s.xDroit = s.x; }
  ordreY = S.map((_, i) => i);
  ys = new Float64Array(N);
  plierTout();
}

// ─── Le pli ──────────────────────────────────────────────────────────────
// Flora plie le tissu du temps entre deux cartes (plierEntre, plis.js), à la demande ou
// depuis le lasso. Le geste à deux doigts est retiré (Perig, 22 déc. 2026 : « un geste ayant
// trop de conséquences » ; « on conserve la fonctionnalité mais pas le geste »). Les lèvres sont gardées en heures, si bien qu'un pli
// survit à un changement de largeur ou de manière de compter le temps. Le
// pli est une vue : les heures, X et la profondeur choisie restent intacts.
const CLE_PLIS = 'florilege-plis-v1';
// Deux sortes de plis, par le même mécanisme : en Y, le temps se plie entre
// deux moments ; en X (ceux d'avant, faits à la main : Flora ne plie que le temps), l'espace des sujets se plie entre deux colonnes (pour
// rapprocher durablement deux sujets, même s'il y en a d'autres entre eux).
let plisMain = [];   // en Y : { ta, tb, xc, w, angle } (ta, la lèvre du présent) ; en X : { axe: 'x', xa, xb, tc, w, angle }
function lirePlis() {
  try { return (JSON.parse(localStorage.getItem(CLE_PLIS)) || {})[sourceDe()] || []; } catch (_) { return []; }
}
let plisPassagers = false;   // la visite du guide plie et déplie : rien n'en est gardé (visite-bloc.js)
function garderPlis() {
  if (plisPassagers) return;
  try {
    const tous = JSON.parse(localStorage.getItem(CLE_PLIS)) || {};
    if (plisMain.length) tous[sourceDe()] = plisMain; else delete tous[sourceDe()];
    localStorage.setItem(CLE_PLIS, JSON.stringify(tous));
  } catch (_) { /* rien */ }
}
const plisEnY = () => plisMain.filter(p => p.axe !== 'x').map(p => ({ ya: yDe(p.ta), yb: yDe(p.tb), xc: p.xc, w: p.w, angle: p.angle, etire: p.etire, p }))
  .filter(q => q.yb > q.ya).sort((a, b) => a.ya - b.ya);
// un pli en X se lit avec les mêmes fonctions, X et Y échangés
const plisEnX = () => plisMain.filter(p => p.axe === 'x').map(p => ({ ya: p.xa, yb: p.xb, xc: yDe(p.tc), w: p.w, angle: p.angle, etire: p.etire, p }))
  .filter(q => q.yb > q.ya).sort((a, b) => a.ya - b.ya);
// remplace les plis d'un axe par une nouvelle liste (venue d'ajouter)
const remplacerPlis = (axe, liste) => { plisMain = plisMain.filter(p => (p.axe === 'x') !== (axe === 'x')).concat(liste.map(z => z.p)); };
function plierUne(s, plisY, plisX, o = { y: 0, dz: 0, incl: 0 }, ox = { y: 0, dz: 0, incl: 0 }) {
  if (s.xDroit === undefined) s.xDroit = s.x;
  plierPoint(plisY, s.xDroit, s.yDroit, o);
  plierPoint(plisX, s.yDroit, s.xDroit, ox);
  s.y = o.y; s.x = ox.y; s.dzPli = o.dz + ox.dz; s.incl = o.incl; s.inclX = ox.incl;
  if (s.zBase !== undefined) s.z = s.zBase + profVue(s) * AVANCE + s.dzPli;
}
function plierTout() {
  const plisY = plisEnY(), plisX = plisEnX(), o = { y: 0, dz: 0, incl: 0 }, ox = { y: 0, dz: 0, incl: 0 };
  for (const s of S) plierUne(s, plisY, plisX, o, ox);
  ordreY.sort((a, b) => S[a].y - S[b].y);
  for (let k = 0; k < N; k++) ys[k] = S[ordreY[k]].y;
}

// La largeur proposée : de quoi loger sans chevauchement 99 % des éléments
// (seuls les instants les plus chargés se chevauchent un peu) ; entre 6 et
// tous les couloirs. Aujourd'hui la largeur vient surtout de l'écart entre
// thèmes, qui pour un vrai export ne sont pas encore de vrais thèmes.
function largeurProposee() {
  if (!N) return COULOIRS_THEMES;
  const occ = Array.from(occupation).sort((a, b) => a - b);
  return Math.max(6, Math.min(COULOIRS_THEMES, occ[Math.min(occ.length - 1, Math.floor(occ.length * 0.99))] + 1));
}
const largeurFixee = () => largeurs[sourceDe()] || null;
function fixerLargeur(k) {
  if (k) largeurs[sourceDe()] = k; else delete largeurs[sourceDe()];
  try { localStorage.setItem(CLE_LARGEUR, JSON.stringify(largeurs)); } catch (_) { /* rien */ }
  const tCentre = tDe(vue.y);
  poser(); appliquerProfondeurs();
  vue.y = yDe(tCentre); vue.x = 0;
  const ens = vueEnsemble(); distMax = ens.dist * 1.6;
  remplirPositions();
  for (const nt of nettes) { nt.i = -1; nt.maille.visible = false; }
  derniereVue = '';
  oublierIndex();
}
// La proposition : un petit panneau, accepter ou garder la largeur actuelle.
function proposerLargeur(toujours = false) {
  if (!N) return;
  if (!toujours && revue) return;   // pas pendant une revue : elle couvrirait le bas de la grille (l'espace refait la reproposera)
  const el = document.getElementById('proposition');
  const fixe = largeurFixee();
  // la proposition se calcule sur toute la largeur (sinon elle se mesure elle-même)
  if (fixe) { delete largeurs[sourceDe()]; poser(); largeurs[sourceDe()] = fixe; }
  const k = largeurProposee();
  if (fixe) { poser(); appliquerProfondeurs(); remplirPositions(); }
  let utilises = 0;
  { const vus = new Set(S.filter(x => !x.conv).map(x => x.xDroit ?? x.x)); utilises = vus.size; }   // les conversations n'ont pas de largeur fixée
  if (!toujours && (fixe || k >= utilises - 2)) return;   // rien à gagner, ou déjà choisi
  if (!toujours && window.florilegeVisite) { fixerLargeur(k); return; }   // l'espace inventé : la largeur proposée, sans demander
  el.querySelector('.texte').textContent = fixe && fixe < COULOIRS_THEMES
    ? `Largeur fixée : ${fixe} couloirs. D'après la densité, Florilège proposerait ${k}.`
    : `Ta vie occupe ${utilises} couloirs côte à côte. D'après sa densité, Florilège propose ${k} : les instants les plus chargés se chevaucheront un peu, tout le reste se verra plus grand.`;
  el.querySelector('.accepter').textContent = `${k} couloirs`;
  el.querySelector('.accepter').onclick = () => { el.classList.remove('visible'); fixerLargeur(k); };
  const toute = !fixe || fixe >= COULOIRS_THEMES;
  el.querySelector('.garder').textContent = toute ? 'Garder la largeur' : 'Toute la largeur';
  el.querySelector('.garder').onclick = () => { el.classList.remove('visible'); fixerLargeur(COULOIRS_THEMES); };
  el.classList.add('visible');
}

// taille et place en Z de chaque spica selon sa profondeur
function appliquerProfondeur(sp) {
  sp.echelle = echelleDe(profVue(sp));
  sp.z = sp.zBase + profVue(sp) * AVANCE + (sp.dzPli || 0);
}
function appliquerProfondeurs() {
  importantes = [];
  for (const sp of S) { appliquerProfondeur(sp); if (sp.prof > 0) importantes.push(sp.i); }
}

function reposer() {   // après le plissement : seul Y change, X et Z restent
  for (const s of S) s.yDroit = yDe(s.t);
  plierTout();
  remplirPositions();
}

// ─── Les planches communes et la liste unique ────────────────────────────
// Deux planches : l'une de petites images (32 × 56) pour la foule vue de loin,
// l'autre d'images plus fines (64 × 112) pour l'entre-deux, là où l'on
// commence à reconnaître une vignette. Chaque spica y a au plus une case.
const TAILLE_PLANCHE = Math.min(+(params.get('planche') || 4096), renderer.capabilities.maxTextureSize);
let imageNo = 0;
let modifMin = Infinity, modifMax = -1;
function marquer(i) { if (i < modifMin) modifMin = i; if (i > modifMax) modifMax = i; }

function creerPlanche(tl, th) {
  const tex = new THREE.DataTexture(null, TAILLE_PLANCHE, TAILLE_PLANCHE);
  tex.source.dataReady = false;           // réserve la place sans envoyer de pixels
  tex.flipY = false;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  const cols = Math.floor(TAILLE_PLANCHE / tl), cases = cols * Math.floor(TAILLE_PLANCHE / th);
  const canvas = document.createElement('canvas');
  canvas.width = tl; canvas.height = th;
  const pl = {
    tex, tl, th, cols, cases,
    occupant: new Int32Array(cases).fill(-1), vueA: new Float64Array(cases), libres: [],
    caseDe: null, aCase: null, aPret: null,
    ctx: canvas.getContext('2d', { willReadFrequently: true }),
    tuile: new THREE.DataTexture(new Uint8Array(tl * th * 4), tl, th),
  };
  for (let c = cases - 1; c >= 0; c--) pl.libres.push(c);
  return pl;
}
const petite = creerPlanche(32, 56), fine = creerPlanche(64, 112);
const planches = [petite, fine];
const posCase = new THREE.Vector2();
const gl = renderer.getContext();

function liberer(pl) {
  // quand la planche est pleine, on rend les cases restées longtemps hors de vue
  const candidates = [];
  for (let c = 0; c < pl.cases; c++) if (pl.occupant[c] >= 0 && pl.vueA[c] < imageNo - 20) candidates.push(c);
  candidates.sort((a, b) => pl.vueA[a] - pl.vueA[b]);
  const n = Math.max(1, Math.floor(candidates.length * 0.25));
  for (let k = 0; k < Math.min(n, candidates.length); k++) {
    const c = candidates[k], i = pl.occupant[c];
    pl.caseDe[i] = -1; pl.aCase.array[i] = -1; marquer(i);
    pl.occupant[c] = -1; pl.libres.push(c);
  }
}

// Les cases d'une spica rendues : ses petites images seront repeintes (une capture
// arrivée, le corps d'une conversation lu).
function libererCases(i) {
  for (const pl of planches) {
    const c = pl.caseDe ? pl.caseDe[i] : -1;
    if (c >= 0) { pl.occupant[c] = -1; pl.libres.push(c); pl.caseDe[i] = -1; pl.aCase.array[i] = -1; marquer(i); }
  }
}

// Rend true si la petite image est posée, false si la planche est pleine,
// null si elle attend son décodage (photo).
function peindreTuile(pl, i, maintenant) {
  const s = S[i];
  let v = null;
  if (coteDos) {   // de dos : les tuiles portent les versos
    if (pl.libres.length === 0) liberer(pl);
    if (pl.libres.length === 0) return false;
    const c = pl.libres.pop();
    dessinerVerso(pl.ctx, pl.tl, pl.th, s);
    return poserTuile(pl, i, c, maintenant, null);
  }
  if (s.photo || s.capturee) {
    v = photos.petiteSiPrete(s);
    if (!v) { photos.demanderPetite(s); return null; }
  }
  if (pl.libres.length === 0) liberer(pl);
  if (pl.libres.length === 0) return false;
  const c = pl.libres.pop();
  if (s.photo || s.capturee) peindrePhoto(pl.ctx, pl.tl, pl.th, s, v);
  else if (s.conv) dessinerConv(pl.ctx, pl.tl, pl.th, s, { tours: corps.enMemoire(s.uuid) || null });
  else if (s.ecrit) dessinerEcrit(pl.ctx, pl.tl, pl.th, s, { date: dateFr.format(s.t) });
  else if (enAttente(s)) dessinerAttente(pl.ctx, pl.tl, pl.th, s, { texte: false });
  else dessiner(pl.ctx, 0, 0, pl.tl, pl.th, s.inf, { texte: false, fundus: s.fundus });
  return poserTuile(pl, i, c, maintenant, s);
}
function poserTuile(pl, i, c, maintenant, s) {
  const img = pl.ctx.getImageData(0, 0, pl.tl, pl.th);
  if (s && (s.photo || s.capturee) && pl === petite) poserCouleur(i, img.data);
  pl.tuile.image.data = new Uint8Array(img.data.buffer);
  posCase.set((c % pl.cols) * pl.tl, Math.floor(c / pl.cols) * pl.th);
  // three.js croit la planche déjà liée à l'unité 0 et n'y revient pas si une
  // autre unité est active : on la remet active avant l'envoi
  renderer.state.activeTexture(gl.TEXTURE0);
  renderer.copyTextureToTexture(pl.tuile, pl.tex, null, posCase);
  pl.occupant[c] = i; pl.vueA[c] = imageNo; pl.caseDe[i] = c;
  pl.aCase.array[i] = c; pl.aPret.array[i] = maintenant; marquer(i);
  return true;
}

let geo, aPos, aCouleur, aEchelle, aIncl, aInclX, maille, halo;
// Envoyer un tampon à la carte graphique : seulement par ces deux fonctions. three.js n'envoie que
// les tranches notées dès qu'il y en a une ; « tout » est donc une tranche comme les autres, et rien
// n'efface ce qui attend (three.js le fait, une fois envoyé). Avant (Perig, 22 déc. : « presque toutes
// les images étaient dupliquées »), une tranche notée après « tout » le remplaçait : les petites
// images restaient à leur ancienne place. Essai : outils/tests/test_tampons_navigateur.py.
function envoyerTout(...tampons) {
  for (const at of tampons) { at.clearUpdateRanges(); at.addUpdateRange(0, at.array.length); at.needsUpdate = true; }
}
function envoyerPart(at, debut, combien) { at.addUpdateRange(debut, combien); at.needsUpdate = true; }

// Une photo, recadrée pour remplir le rectangle ; en grand, la date en bas.
function peindrePhoto(ctx, w, h, s, v, { date = '' } = {}) {
  ctx.fillStyle = '#2a2c33';
  ctx.fillRect(0, 0, w, h);
  if (v && v.img) photos.peindreImage(ctx, v.img, 0, 0, w, h, v.orientation);
  else if (v && v.echec && w >= 120) {
    ctx.fillStyle = '#aaa'; ctx.font = `${Math.round(w * 0.06)}px system-ui, sans-serif`;
    ctx.fillText('illisible ici', w * 0.07, h * 0.45);
  }
  if (date) {
    const g = ctx.createLinearGradient(0, h * 0.8, 0, h);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.6)');
    ctx.fillStyle = g; ctx.fillRect(0, h * 0.8, w, h * 0.2);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = `400 ${Math.round(w * 0.06)}px system-ui, sans-serif`;
    ctx.textBaseline = 'top';
    ctx.fillText(date, w * 0.07, h * 0.93);
  }
}

// La couleur qu'on voit de loin : la moyenne de la petite image.
let coulMin = Infinity, coulMax = -1;
const coul = new THREE.Color();
function poserCouleur(i, data) {
  let r = 0, g = 0, b = 0, n = 0;
  for (let k = 0; k < data.length; k += 16) { r += data[k]; g += data[k + 1]; b += data[k + 2]; n++; }
  coul.setRGB(r / n / 255, g / n / 255, b / n / 255, THREE.SRGBColorSpace);
  aCouleur.array[i * 3] = coul.r; aCouleur.array[i * 3 + 1] = coul.g; aCouleur.array[i * 3 + 2] = coul.b;
  if (i < coulMin) coulMin = i; if (i > coulMax) coulMax = i;
}
const toile4 = document.createElement('canvas');
toile4.width = 8; toile4.height = 14;
const ctx4 = toile4.getContext('2d', { willReadFrequently: true });
// chaque photo décodée donne sa couleur, même si elle n'est pas (encore) à l'écran
photos.quandPrete((s, v) => {
  if (!maille || S[s.i] !== s || v.echec) return;
  photos.peindreImage(ctx4, v.img, 0, 0, 8, 14, v.orientation);
  poserCouleur(s.i, ctx4.getImageData(0, 0, 8, 14).data);
});

function construireListe() {
  geo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  geo.index = quad.index;
  geo.setAttribute('position', quad.getAttribute('position'));
  geo.setAttribute('uv', quad.getAttribute('uv'));
  aPos = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
  aCouleur = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
  aEchelle = new THREE.InstancedBufferAttribute(new Float32Array(N), 1);
  aEchelle.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aEchelle', aEchelle);
  aIncl = new THREE.InstancedBufferAttribute(new Float32Array(N), 1);   // inclinaison dans un pli en Y (autour de X)
  geo.setAttribute('aIncl', aIncl);
  aInclX = new THREE.InstancedBufferAttribute(new Float32Array(N), 1);  // et dans un pli en X (autour de Y)
  geo.setAttribute('aInclX', aInclX);
  // une fleur : sans cadre, ce que sa petite image ne peint pas laisse voir la nuit
  geo.setAttribute('aNuit', new THREE.InstancedBufferAttribute(Float32Array.from(S, s => s.fleur ? 1 : 0), 1));
  for (const [k, pl] of planches.entries()) {
    pl.caseDe = new Int32Array(N).fill(-1);
    pl.aCase = new THREE.InstancedBufferAttribute(new Float32Array(N).fill(-1), 1);
    pl.aPret = new THREE.InstancedBufferAttribute(new Float32Array(N), 1);
    pl.aCase.setUsage(THREE.DynamicDrawUsage); pl.aPret.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aCase' + k, pl.aCase); geo.setAttribute('aPret' + k, pl.aPret);
  }
  const coul = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const m = S[i].inf.moyenne;   // couleur moyenne de la vignette, ramenée à l'espace linéaire
    coul.setRGB(m[0], m[1], m[2], THREE.SRGBColorSpace);
    aCouleur.array[i * 3] = coul.r; aCouleur.array[i * 3 + 1] = coul.g; aCouleur.array[i * 3 + 2] = coul.b;
  }
  geo.setAttribute('aPos', aPos); geo.setAttribute('aCouleur', aCouleur);
  geo.instanceCount = N;

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uPlanche0: { value: petite.tex }, uPlanche1: { value: fine.tex },
      uTaille: { value: new THREE.Vector2(L, H) },
      uHautEcran: { value: innerHeight * DPR }, uMinPx: { value: 3.0 },
      uCols: { value: new THREE.Vector2(petite.cols, fine.cols) }, uCote: { value: TAILLE_PLANCHE },
      uTuile0: { value: new THREE.Vector2(petite.tl, petite.th) }, uTuile1: { value: new THREE.Vector2(fine.tl, fine.th) },
      uTemps: { value: 0 }, uEcart: { value: 1 }, uDebout: { value: debout ? 1 : 0 }, uDos: { value: 0 },
      uNette: { value: 64 * DPR },   // au-delà, l'image nette (servirNettes) peint la fleur : sa petite image s'efface
    },
    vertexShader: `
      attribute vec3 aPos; attribute vec3 aCouleur; attribute float aEchelle; attribute float aIncl; attribute float aInclX;
      attribute float aCase0; attribute float aPret0; attribute float aCase1; attribute float aPret1; attribute float aNuit;
      uniform vec2 uTaille; uniform float uHautEcran; uniform float uMinPx;
      uniform vec2 uCols; uniform float uCote; uniform vec2 uTuile0; uniform vec2 uTuile1;
      uniform float uTemps; uniform float uEcart; uniform float uDebout; uniform float uDos; uniform float uNette;
      varying vec3 vCouleur; varying vec2 vUv0; varying vec2 vUv1; varying float vM0; varying float vM1; varying float vPorte; varying float vNuit; varying float vEfface;
      vec2 caseUv(float c, float cols, vec2 tuile) {
        float col = mod(c, cols), rang = floor(c / cols);
        return (vec2(col * tuile.x, rang * tuile.y) + vec2(uv.x, 1.0 - uv.y) * tuile) / uCote;
      }
      void main() {
        vec3 a = vec3(aPos.x * uEcart, aPos.yz);
        vec4 centre = modelViewMatrix * vec4(a, 1.0);
        float pxu = projectionMatrix[1][1] * 0.5 * uHautEcran / max(-centre.z, 1e-6);
        float hpx = uTaille.y * aEchelle * pxu;      // hauteur à l'écran, en pixels réels
        float s = max(1.0, uMinPx / hpx);          // jamais plus petit qu'un point
        vec2 coin = position.xy * uTaille * aEchelle * s;
        coin.x *= 1.0 - 2.0 * uDos;   // de dos : le rectangle est retourné, son image se lit de derrière
        // dans un pli, le rectangle s'incline avec son pan (autour de X)
        vec3 p = a + vec3(coin.x * cos(aInclX), coin.y * cos(aIncl), coin.y * sin(aIncl) + coin.x * sin(aInclX));
        // une spica plus grande que l'écran se dissout : on la traverse
        // (la porte : dès le plein écran, en hauteur ou en largeur ; voir PORTE_DEBUT)
        float rempli = max(hpx / uHautEcran, uTaille.x * aEchelle * pxu / (uHautEcran * projectionMatrix[1][1] / projectionMatrix[0][0]));
        vPorte = 1.0 - smoothstep(${PORTE_DEBUT.toFixed(3)}, ${PORTE_FIN.toFixed(3)}, rempli);
        // panneaux debout : le rectangle fait face à l'œil au lieu de rester couché sur le plan
        vec4 couche = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        vec4 droit = projectionMatrix * (centre + vec4(coin, 0.0, 0.0));
        // ce qui est dans un pli reste couché sur l'étoffe, même en vue debout
        gl_Position = mix(couche, droit, uDebout * (1.0 - step(0.01, abs(aIncl) + abs(aInclX))));
        vCouleur = uDos > 0.5 ? aCouleur * 0.3 + vec3(0.10, 0.11, 0.14) : aCouleur;
        vM0 = 0.0; vM1 = 0.0; vNuit = aNuit;
        // sans cadre, deux images se verraient l'une à travers l'autre : de près, seule la nette
        vEfface = aNuit * smoothstep(uNette, uNette * 1.4, hpx);
        if (aCase0 >= 0.0) {
          vUv0 = caseUv(aCase0, uCols.x, uTuile0);
          vM0 = clamp((uTemps - aPret0) / 0.25, 0.0, 1.0) * smoothstep(2.5, 5.0, hpx);
        }
        if (aCase1 >= 0.0) {
          vUv1 = caseUv(aCase1, uCols.y, uTuile1);
          vM1 = clamp((uTemps - aPret1) / 0.25, 0.0, 1.0) * smoothstep(40.0, 70.0, hpx);
        }
      }`,
    fragmentShader: `
      uniform sampler2D uPlanche0; uniform sampler2D uPlanche1;
      varying vec3 vCouleur; varying vec2 vUv0; varying vec2 vUv1; varying float vM0; varying float vM1; varying float vPorte; varying float vNuit; varying float vEfface;
      void main() {
        vec3 c = vCouleur;
        float a = 1.0;   // une fleur : 0 là où sa petite image ne peint rien (la nuit), de loin un point plein
        if (!gl_FrontFacing && vNuit < 0.5) c = vec3(0.10, 0.11, 0.14) + 0.12 * vCouleur;   // le dos : une carte sombre, teintée
        else {
          if (vM0 > 0.0) { vec4 t0 = texture2D(uPlanche0, vUv0); c = mix(c, t0.rgb, vM0); a = mix(a, step(0.35, t0.a), vM0); }
          if (vM1 > 0.0) { vec4 t1 = texture2D(uPlanche1, vUv1); c = mix(c, t1.rgb, vM1); a = mix(a, step(0.35, t1.a), vM1); }
        }
        float garde = vPorte * mix(1.0, a, vNuit) * (1.0 - vEfface);
        if (garde < 0.004) discard;   // la trame seule laissait passer quelques points (essai sur la nuit)
        if (garde < 0.999) {   // transparence par trame : pas besoin de trier
          float bruit = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
          if (bruit >= garde) discard;
        }
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  mat.side = THREE.DoubleSide;   // on peut passer derrière
  maille = new THREE.Mesh(geo, mat);
  maille.frustumCulled = false;
  scene.add(maille);
  construireHalo(mat.uniforms);
  remplirPositions();
}

// Le halo des fundus : une lueur douce autour de l'élément, sans cadre.
// Même géométrie instanciée que la liste (positions et échelles partagées),
// dessinée en lueur additive, seulement hors du rectangle.
const HALO_MARGE = 0.14;   // largeur de la lueur, en part de la hauteur de l'élément
function construireHalo(u) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = geo.index;
  for (const nom of ['position', 'uv', 'aPos', 'aEchelle', 'aIncl', 'aInclX']) g.setAttribute(nom, geo.getAttribute(nom));
  const f = new Float32Array(N);
  for (let i = 0; i < N; i++) f[i] = S[i].fundus ? 1 : 0;
  g.setAttribute('aFundus', new THREE.InstancedBufferAttribute(f, 1));
  g.instanceCount = N;
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTaille: u.uTaille, uHautEcran: u.uHautEcran, uEcart: u.uEcart, uDebout: u.uDebout,
      uMarge: { value: HALO_MARGE } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 aPos; attribute float aEchelle; attribute float aFundus; attribute float aIncl; attribute float aInclX;
      uniform vec2 uTaille; uniform float uHautEcran; uniform float uEcart; uniform float uDebout; uniform float uMarge;
      varying vec2 vLocal; varying vec2 vDemi; varying float vForce;
      void main() {
        if (aFundus < 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vForce = 0.0; return; }
        vec3 a = vec3(aPos.x * uEcart, aPos.yz);
        vec4 centre = modelViewMatrix * vec4(a, 1.0);
        float pxu = projectionMatrix[1][1] * 0.5 * uHautEcran / max(-centre.z, 1e-6);
        float hpx = uTaille.y * aEchelle * pxu;
        // de loin, pas de halo (il noierait les points) ; de trop près, il se dissout avec l'élément
        float rempli = max(hpx / uHautEcran, uTaille.x * aEchelle * pxu / (uHautEcran * projectionMatrix[1][1] / projectionMatrix[0][0]));
        vForce = smoothstep(10.0, 30.0, hpx) * (1.0 - smoothstep(${PORTE_DEBUT.toFixed(3)}, ${PORTE_FIN.toFixed(3)}, rempli));
        vec2 demi = 0.5 * uTaille * aEchelle;
        float m = uMarge * uTaille.y * aEchelle;
        vec2 coin = position.xy * 2.0 * (demi + m);
        vLocal = coin; vDemi = demi; vLocal /= m; vDemi /= m;
        vec4 couche = projectionMatrix * modelViewMatrix * vec4(a + vec3(coin.x * cos(aInclX), coin.y * cos(aIncl), coin.y * sin(aIncl) + coin.x * sin(aInclX)), 1.0);
        vec4 droit = projectionMatrix * (centre + vec4(coin, 0.0, 0.0));
        gl_Position = mix(couche, droit, uDebout * (1.0 - step(0.01, abs(aIncl) + abs(aInclX))));
      }`,
    fragmentShader: `
      varying vec2 vLocal; varying vec2 vDemi; varying float vForce;
      void main() {
        if (vForce <= 0.0) discard;
        vec2 q = abs(vLocal) - vDemi;                    // distance au rectangle, en largeurs de lueur
        float d = length(max(q, 0.0));
        if (max(q.x, q.y) <= 0.0 || d >= 1.0) discard;   // dedans : l'élément ; au-delà : rien
        float a = (1.0 - d) * (1.0 - d) * 0.55 * vForce;
        gl_FragColor = vec4(vec3(1.0, 0.84, 0.47) * a, 1.0);
      }`,
  });
  halo = new THREE.Mesh(g, mat);
  halo.frustumCulled = false;
  halo.position.y = maille.position.y;
  scene.add(halo);
}

let zProfond = 0;   // la carte la plus reculée (sans les plis)
function remplirPositions() {
  origine = vue.y;
  maille.position.y = origine;
  if (halo) halo.position.y = origine;
  lignes.position.y = origine;
  const a = aPos.array;
  zProfond = 0;
  for (let i = 0; i < N; i++) {
    zProfond = Math.min(zProfond, S[i].z - (S[i].dzPli || 0));
    a[i * 3] = S[i].x; a[i * 3 + 1] = S[i].y - origine; a[i * 3 + 2] = S[i].z;
    aEchelle.array[i] = S[i].echelle;
    aIncl.array[i] = S[i].incl || 0;
    aInclX.array[i] = S[i].inclX || 0;
  }
  envoyerTout(aPos, aEchelle, aIncl, aInclX);
}

function envoyerModifs() {
  if (coulMax >= 0) {
    envoyerPart(aCouleur, coulMin * 3, (coulMax - coulMin + 1) * 3);
    coulMin = Infinity; coulMax = -1;
  }
  if (modifMax < 0) return;
  for (const pl of planches) for (const at of [pl.aCase, pl.aPret]) envoyerPart(at, modifMin, modifMax - modifMin + 1);
  modifMin = Infinity; modifMax = -1;
}

// ─── Les images nettes ───────────────────────────────────────────────────
const nettes = [];
const axeY = new THREE.Vector3(0, 1, 0), eulerPli = new THREE.Euler();      // { maille, tex, canvas, i, alpha, taille }
const geoNette = new THREE.PlaneGeometry(L, H);
function creerNette() {
  const canvas = document.createElement('canvas');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false });
  const m = new THREE.Mesh(geoNette, mat);
  m.renderOrder = 2; m.visible = false;
  scene.add(m);
  return { maille: m, tex, canvas, i: -1, alpha: 0, taille: 0 };
}
for (let k = 0; k < NETTES_MAX; k++) nettes.push(creerNette());

const dateFr = new Intl.DateTimeFormat('fr-CA', { dateStyle: 'long', timeStyle: 'short' });
const dateCourte = new Intl.DateTimeFormat('fr-CA', { dateStyle: 'long' });

function peindreNette(n, i, largeur, garderAlpha = false) {
  const s = S[i];
  if (n.taille !== largeur) {
    n.canvas.width = largeur; n.canvas.height = Math.round(largeur * H / L);
    n.tex.dispose();
    n.tex = new THREE.CanvasTexture(n.canvas);
    n.tex.colorSpace = THREE.SRGBColorSpace;
    n.tex.generateMipmaps = false; n.tex.minFilter = THREE.LinearFilter;
    n.maille.material.map = n.tex;
    n.taille = largeur;
  }
  const ctx = n.canvas.getContext('2d');
  const w = n.canvas.width, h = n.canvas.height;
  n.dos = coteDos;
  if (coteDos) {
    dessinerVerso(ctx, w, h, s, { grand: true });
    n.tex.needsUpdate = true;
    n.i = i; if (!garderAlpha) n.alpha = 0;
    n.maille.visible = true;
    return;
  }
  if (s.photo || s.capturee) {
    // la meilleure image déjà décodée, puis mieux quand elle arrive : la moyenne
    // (tirée de la vignette intégrée) pour les images nettes ordinaires, la
    // photo entière seulement pour celles qui occupent une bonne part de l'écran
    const source = () => {
      const g = largeur >= 512 && photos.grandeSiPrete(s, w);
      if (g) return { img: g, orientation: g.tourner || 1 };
      const m = photos.moyenneSiPrete(s);
      if (m) return { img: m, orientation: m.tourner || 1 };
      return photos.petiteSiPrete(s);
    };
    const date = dateFr.format(s.t);
    peindrePhoto(ctx, w, h, s, source(), { date });
    const repeindre = img => {
      if (!img || n.i !== i || n.taille !== largeur) return;
      peindrePhoto(ctx, w, h, s, source(), { date });
      n.tex.needsUpdate = true;
    };
    if (!photos.moyenneSiPrete(s)) photos.demanderMoyenne(s).then(repeindre);
    if (largeur >= 512 && !photos.grandeSiPrete(s, w)) photos.demanderGrande(s, w, h).then(repeindre);
  } else if (s.conv) {
    // le corps, s'il est déjà lu : le début de la réponse ; sinon on le lit, puis on repeint
    const t = corps.enMemoire(s.uuid);
    dessinerConv(ctx, w, h, s, { coins: true, tours: t === undefined ? null : t || toursDeRepli(s) });
    if (t === undefined) corps.lire(s.uuid).catch(() => null).then(lu => {
      if (lu) libererCases(i);   // de loin aussi, la mise en page du corps entier
      if (n.i === i && n.taille === largeur && corps.enMemoire(s.uuid) !== undefined) peindreNette(n, i, largeur, true);
    });
  }
  else if (s.ecrit) dessinerEcrit(ctx, w, h, s, { date: dateFr.format(s.t) });
  else if (enAttente(s)) dessinerAttente(ctx, w, h, s, { date: dateFr.format(s.t) });
  else dessiner(ctx, 0, 0, w, h, s.inf, { fundus: s.fundus, date: dateFr.format(s.t) });
  n.tex.needsUpdate = true;
  n.i = i; if (!garderAlpha) n.alpha = 0;
  n.maille.position.set(s.x, s.y, s.z + 0.002);
  n.maille.scale.setScalar(s.echelle);
  n.maille.visible = true;
}

// ─── La page vivante ─────────────────────────────────────────────────────
const elPage = document.getElementById('page');
let pageI = -1, pageDepuis = 0;
// L'image de la page est peinte par le même dessin que ses photos, à la
// résolution de l'écran ; le texte, lui, est vivant (on peut le sélectionner,
// le lien s'ouvre). Dans Florilège, ce sera la vidéo elle-même.
let pageTaille = '';
function remplirPage(i) {
  const s = S[i];
  elPage.innerHTML = `
    <canvas></canvas>
    <div class="legende"></div>
    <div class="date"></div>
    <a class="lien" target="_blank" rel="noopener">lien</a>`;
  elPage.querySelector('.legende').textContent = s.inf.legende;
  elPage.querySelector('.date').textContent = dateFr.format(s.t);
  elPage.classList.toggle('photo', !!s.photo);
  elPage.classList.toggle('fundus', !!s.fundus);
  elPage.classList.toggle('ecrit', !!s.ecrit || !!s.conv);   // une conversation se lit comme un texte
  elPage.classList.toggle('conv', !!s.conv);
  elPage.classList.toggle('voile', !!s.fleur && !!s.guide);   // (le même voile que dessinerFleur)
  elPage.classList.toggle('nuit', !!s.fleur);   // une fleur : sur la nuit, sans papier
  elPage.classList.remove('avec-photo');
  if (s.conv) {   // le titre, la question ; l'original s'ouvre par son adresse
    rendre(elPage.querySelector('.legende'), `**${s.titre.replace(/[*_\[\]]/g, '\\$&')}**` + (s.question ? '\n\n' + s.question.replace(/[*_\[\]]/g, '\\$&') : ''));
    const a = elPage.querySelector('.lien');
    if (s.adresse) { a.href = s.adresse; a.textContent = 'ouvrir la conversation'; } else a.remove();
  }
  else if (s.photo || (s.ecrit && !s.adresse && !s.session)) elPage.querySelector('.lien').remove();
  else if (s.session) {   // dans le navigateur où on l'a vue, ou dans son application (sessions.js)
    const a = elPage.querySelector('.lien');
    a.href = s.adresse || '#'; a.textContent = s.appli ? `ouvrir l'appli ${s.service}` : `rouvrir chez ${s.service}`;
    a.addEventListener('click', e => { if (sessions.rouvrir(s)) e.preventDefault(); else if (!s.adresse) e.preventDefault(); });
  }
  else if (s.ecrit) { const a = elPage.querySelector('.lien'); a.href = s.adresse; a.textContent = s.lemme ? 'ouvrir la page' : 'ouvrir le lien'; }
  if (s.fleur) {   // sa tête en petit, dorée ; puis le texte, sur la nuit
    const [tete, ...reste] = s.texte.split('\n');
    const lg = elPage.querySelector('.legende');
    if (reste.join('').trim()) {
      const d = document.createElement('div'); d.className = 'tete'; d.textContent = brut(tete).trim();
      if (s.lemme) { d.textContent = brut(tete).replace(/^[^\p{L}\p{N}]+/u, '').trim(); d.insertAdjacentHTML('afterbegin', fleurSVG(FLEUR_DEDANS, 11)); }
      const c = document.createElement('div'); rendre(c, reste.join('\n').replace(/^\s*\n/, ''));
      lg.replaceChildren(d, c);
    } else rendre(lg, s.texte);
  }
  else if (s.session && s.photoSession) {   // la photo de la page en haut, comme sur la face (choix 4b), le texte dessous
    const img = document.createElement('img');
    img.className = 'photo-session'; img.alt = ''; img.src = sessions.urlPhoto(s.photoSession);
    img.addEventListener('error', () => { img.remove(); elPage.classList.remove('avec-photo'); pageTexte = null; }, { once: true });
    elPage.querySelector('canvas').after(img);
    elPage.classList.add('avec-photo');
    rendre(elPage.querySelector('.legende'), sansPhoto(s.texte));
  }
  else if (s.ecrit) {   // un texte : vivant, lisible de près, sélectionnable, qu'on fait défiler
    rendre(elPage.querySelector('.legende'), s.texte);   // Markdown : gras, listes, liens, images
    if (s.dicte) correctionPage(s);   // dicté : les doutes de Flora en pointillés, ✎ pour corriger
  }
  else if (!s.conv) { const a = elPage.querySelector('.lien'); if (a) a.href = s.lien; }   // une photo n'a pas de lien
  // le verso : un bouton dans le coin fait passer la vue de l'autre côté
  elPage.classList.toggle('retourne', deDos());
  const b = document.createElement('button');
  // un coin plié, en haut à droite (Perig, 16 déc. : « comme quand on plie un coin de page […]
  // juste une ligne diagonale […] d'une couleur légèrement différente : très discret »)
  b.className = 'retourner'; b.setAttribute('aria-label', 'Retourner');
  b.addEventListener('click', e => { e.stopPropagation(); retourner(); });
  elPage.appendChild(b);
  elPage.appendChild(construireVerso(s));
  pageI = i; pageTaille = ''; pageTexte = null;
  // une image du texte arrive : la taille du texte se refait
  elPage.querySelector('.legende')?.addEventListener('load', () => { pageTexte = null; }, true);
}

// ─── Le verso ────────────────────────────────────────────────────────────
// Au dos de chaque élément : ce qu'on sait de lui (bref et dense), et ce que
// la personne en retient, écrit par elle. C'est là que cherchera la recherche
// (lot 5). Plus tard s'y ajouteront transcriptions, résumés et descriptions.
const CLE_VERSOS = 'florilege-versos-v1';
let versos = (() => { try { return JSON.parse(localStorage.getItem(CLE_VERSOS)) || {}; } catch (_) { return {}; } })();
function garderVerso(lien, texte) {
  oublierIndex();
  if (texte.trim()) versos[lien] = { texte, t: Date.now() }; else delete versos[lien];
  try { localStorage.setItem(CLE_VERSOS, JSON.stringify(versos)); } catch (_) { /* plein : on garde en mémoire */ }
  emettreFlora('flora:verso', { lien });   // le verso d'une vidéo compte pour son sens (vecteurs-elements.js)
  if (coteDos) {   // le dos de cette carte, dans l'espace, est repeint
    const i = S.findIndex(x => x.lien === lien);
    for (const pl of planches) {
      const c = i >= 0 && pl.caseDe ? pl.caseDe[i] : -1;
      if (c >= 0) { pl.occupant[c] = -1; pl.libres.push(c); pl.caseDe[i] = -1; pl.aCase.array[i] = -1; marquer(i); }
    }
    for (const nt of nettes) if (nt.i === i) { nt.i = -1; nt.maille.visible = false; }
  }
}
const versoDe = lien => versos[lien]?.texte || versosGuide.get(lien) || '';
let textesGuide = null;   // manuel.md, guide.md, guide-liens.md (guide-bloc.js)
let versosGuide = new Map();   // le dos des cartes du guide : fabriqué (guide-bloc.js), jamais gardé
// Les versos de machine : résumé, transcription, auteur et description de
// chaque vidéo TikTok, préparés à part (dépôt transcriptions) et rangés dans
// le téléphone (Flora → Ouvrir → Versos TikTok). Distincts de ce que la
// personne en retient elle-même.
// Sans verso de machine, la légende d'une vidéo partagée (legendes.js) en tient lieu.
let versosMachine = {}, versosMachineLus = false;
let legendes = lireLegendes();
let videosLues = lectures.lireLectures();   // lues en entier par l'application (lectures.js)
function machineDe(s) {
  if (!s.tiktok) return null;
  const id = s.idv || captures.idDe(s.lien);
  const m = id && versosMachine[id];
  return lectures.avecLecture(m && !m.erreur ? m : (id && enVerso(legendes[id])) || null, videosLues[id]);
}
reprendre('versos-tiktok').then(v => {
  versosMachine = (v && v.donnees) || {};
  versosMachineLus = true;
  oublierIndex();
  const n = Object.keys(versosMachine).length;
  if (params.get('versos') === '1') montrerMessage(n ? `Versos de ${f0(n)} vidéos rangés dans le téléphone` : 'Aucun verso dans ce fichier', 3500);
  if (n && coteDos) changerCote(true);   // de dos : repeindre avec les résumés
}).catch(() => { /* rien de rangé */ }).finally(() => { versosMachineLus = true; chercherLegendes(4000); });

const SOURCES_DATE = { exif: 'date de la prise de vue', nom: 'date lue dans le nom du fichier', jour: 'jour lu dans le nom du fichier', fichier: 'date du fichier' };
function faitsDe(s) {
  const f = [];
  if (s.guide) {
    f.push(['Le guide de Flora', s.groupeGuide]);
    if (s.sorteGuide !== 'groupe') f.push([s.sorteGuide === 'geste' ? 'Un geste de' : s.sorteGuide === 'exemple' ? 'Un exemple de' : 'Fonction', s.titreGuide]);
    return f;
  }
  const quand = dateFr.format(s.t);
  if (s.agenda) {
    f.push(['Agenda', s.nomAgenda || 'du téléphone']);
    f.push(['Quand', quand]);
    if (s.lieu) f.push(['Lieu', s.lieu]);
    if (s.invites && s.invites.length) f.push(['Avec', s.invites.join(', ')]);
  } else if (s.session) {
    f.push(['Session', `${s.service}${s.appli ? ', dans l\'appli' : s.navigateurs && s.navigateurs.length ? ', dans ' + s.navigateurs.join(', ') : ''}`]);
    f.push(['Dernière visite', quand]);
    if (s.visites.length > 1) f.push(['Visites', `${s.visites.length}, depuis le ${dateCourte.format(s.visites[0][0])}`]);
    if (s.repondu) f.push(['A répondu', dateFr.format(s.repondu) + (s.attend ? ' (pas encore revue)' : '')]);
    if (s.adresse) f.push(['Lien', s.adresse]);
    // les sommaires d'avant (le dernier est sur la face)
    for (const x of (s.sommaires || []).slice(0, -1).reverse()) f.push([`Sommaire du ${dateCourte.format(x.t)}`, x.texte.length > 400 ? x.texte.slice(0, 400) + ' …' : x.texte]);
  } else if (s.ecrit) {
    f.push([s.partage ? 'Partagé vers Florilège' : s.dicte ? 'Dicté à Flora' : 'Écrit dans Florilège', quand]);
    if (s.dicte && s.dicte !== s.note) f.push(['Entendu', s.dicte]);   // l'original, toujours gardé
    if (s.recu && Math.abs(s.recu - s.t) > 60e3) f.push(['Reçu', dateFr.format(s.recu)]);
    if (s.adresse) f.push(['Lien', s.adresse]);
  } else if (s.photo) {
    f.push(['Photo', quand]);
    if (s.sourceDate) f.push(['Date', SOURCES_DATE[s.sourceDate] || s.sourceDate]);
    f.push(['Fichier', s.chemin || s.nom]);
    if (s.largeur && s.hauteur) f.push(['Taille', `${s.largeur} × ${s.hauteur}`]);
  } else if (s.tiktok) {
    f.push([s.videoPartagee ? 'Partagée vers Florilège' : 'TikTok', quand]);
    const mv = machineDe(s);
    if (!mv && s.auteur) f.push(['Auteur', '@' + s.auteur]);
    if (mv) {
      if (mv.auteur) f.push(['Auteur', '@' + mv.auteur]);
      if (mv.date) f.push(['Publiée', mv.date + (mv.duree ? ` · ${Math.round(mv.duree)} s` : '')]);
    }
    f.push(['Gestes', s.gestes.map(g => GESTES[g].signe + ' ' + GESTES[g].nom).join(', ')]);
    if (s.reelle) f.push(['Image', s.capturee ? 'photographiée par l\'application' : 'en route']);
    f.push(['Lien', s.lien]);
  } else if (s.conv) {
    f.push([conversations.nomSource(s.source), quand]);
    if (s.maj && s.maj - s.t > 60e3) f.push(['Mise à jour', dateFr.format(s.maj)]);
    if (s.n) f.push(['Messages', String(s.n)]);
    if (s.modele) f.push(['Modèle', s.modele]);
    if (s.adresse) f.push(['Lien', s.adresse]);
  } else f.push(['Élément', quand]);
  if (s.fundus) f.push(['Arrivé', `après coup (fundus), le ${dateCourte.format(s.tPlantation || Date.now())}`]);
  if (s.prof) f.push(['Profondeur', s.prof.toFixed(1).replace('.', ',')]);
  return f;
}
function construireVerso(s) {
  const v = document.createElement('div');
  v.className = 'verso';
  const dl = document.createElement('dl');
  for (const [k, val] of faitsDe(s)) {
    const dt = document.createElement('dt'); dt.textContent = k;
    const dd = document.createElement('dd');
    if (/^https?:/.test(val)) { const a = document.createElement('a'); a.href = val; a.target = '_blank'; a.rel = 'noopener'; a.textContent = val; dd.appendChild(a); }
    else dd.textContent = val;
    dl.append(dt, dd);
  }
  if (s.conv && s.verso) { const r = document.createElement('p'); r.className = 'resume'; r.textContent = s.verso; v.append(r); }
  const mv = machineDe(s);
  if (mv) {
    if (mv.resume) { const r = document.createElement('p'); r.className = 'resume'; r.textContent = mv.resume; v.append(r); }
    if (mv.description) { const d = document.createElement('p'); d.className = 'description'; d.textContent = mv.description; v.append(d); }
    if (mv.lecture) for (const [titre, texte] of [['Les paroles', mv.lecture.paroles], ['Écrit dans l\'image', mv.lecture.ecrit]]) {
      if (!texte) continue;
      const t = document.createElement('details'); t.className = 'transcription lue'; t.open = true;
      const sm = document.createElement('summary'); sm.textContent = titre;
      const p = document.createElement('p'); p.textContent = texte; p.style.whiteSpace = 'pre-line';
      t.append(sm, p); v.append(t);
    } else if (mv.texte) {
      const t = document.createElement('details'); t.className = 'transcription';
      const sm = document.createElement('summary'); sm.textContent = `Transcription (${mv.langue || '?'})`;
      const p = document.createElement('p'); p.textContent = mv.texte;
      t.append(sm, p); v.append(t);
    }
  }
  const zone = document.createElement('textarea');
  zone.placeholder = 'Ce que tu en retiens…';
  zone.value = versoDe(s.lien);
  let minuteur = 0;
  zone.addEventListener('input', () => { clearTimeout(minuteur); minuteur = setTimeout(() => garderVerso(s.lien, zone.value), 400); });
  zone.addEventListener('blur', () => { clearTimeout(minuteur); garderVerso(s.lien, zone.value); });
  for (const ev of ['pointerdown', 'touchstart', 'touchmove', 'wheel'])
    v.addEventListener(ev, e => e.stopPropagation(), { passive: true });
  v.prepend(dl);
  if (s.guide) {   // le guide : son dos est fabriqué (les instructions du manuel, le pourquoi de ses liens)
    const p = document.createElement('div'); p.className = 'resume guide-dos';
    rendre(p, versosGuide.get(s.lien) || '');
    v.append(p);
    if (s.sorteGuide === 'fonction' && guideBloc.TITRES_SCENES.has(s.titreGuide)) {   // sa mise en scène (visite-scenes.js)
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'reparer montre-moi'; b.textContent = '▶ Montre-moi';
      b.addEventListener('click', e => { e.stopPropagation(); emettreFlora('flora:guide-montre', { titre: s.titreGuide }); });
      v.append(b);
    }
    return v;
  }
  v.append(zone);
  // une vidéo dont la capture est ratée (« Visiter TikTok… ») : la revoir dans la vraie
  // page TikTok et garder soi-même l'image (dans l'application seulement)
  const idv = s.tiktok && (s.idv || captures.idDe(s.lien));
  if (idv && captures.peutReparer()) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'reparer'; b.textContent = 'Réparer l\'image';
    b.addEventListener('click', e => { e.stopPropagation(); captures.reparer(idv, machineDe(s)?.auteur || s.auteur || ''); });
    v.append(b);
  }
  // une note avec un lien : la revoir dans la vraie page (Instagram, qui ne laisse pas lire
  // l'aperçu sans se connecter) et en garder le texte et l'image (dans l'application seulement)
  // une session tenue ailleurs : la rouvrir chez elle, ou l'écarter de l'espace (elle revient si on y retourne)
  if (s.session) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'reparer'; b.textContent = s.appli ? `Ouvrir l'appli ${s.service}` : `Rouvrir chez ${s.service}`;
    b.addEventListener('click', e => { e.stopPropagation(); if (!sessions.rouvrir(s)) ouvrirLien(s.adresse); });
    const x = document.createElement('button');
    x.type = 'button'; x.className = 'reparer revoir'; x.textContent = 'Écarter de l\'espace';
    x.addEventListener('click', e => { e.stopPropagation(); sessions.ecarter(s.cle || s.lien.slice(8)); reposerAgenda(''); montrerMessage('Écartée ; elle revient si tu y retournes.', 2500); });
    v.append(b, x);
  }
  if (s.ecrit && !s.agenda && !s.session && s.adresse && !/tiktok\.com/i.test(s.adresse) && captures.peutRevoir()) {
    if (s.apercu?.vide) { const p = document.createElement('p'); p.className = 'description'; p.textContent = 'Le site n\'a pas laissé lire l\'aperçu de ce lien.'; v.append(p); }
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'reparer revoir'; b.textContent = 'Revoir le lien';
    b.addEventListener('click', e => { e.stopPropagation(); captures.revoir(s.adresse); });
    v.append(b);
  }
  return v;
}
// La vue est passée de l'autre côté : toutes les tuiles et images nettes
// sont repeintes avec l'autre face (recto ou verso).
function changerCote(force = false) {
  if (!force && deDos() === coteDos) return;
  coteDos = deDos();
  if (maille) maille.material.uniforms.uDos.value = coteDos ? 1 : 0;
  for (const pl of planches) {
    pl.occupant.fill(-1); pl.vueA.fill(0); pl.libres.length = 0;
    for (let c = pl.cases - 1; c >= 0; c--) pl.libres.push(c);
    if (pl.caseDe) { pl.caseDe.fill(-1); pl.aCase.array.fill(-1); envoyerTout(pl.aCase); }
  }
  for (const nt of nettes) { nt.i = -1; nt.maille.visible = false; }
  derniereVue = '';
  boutons.cote.classList.toggle('actif', coteDos);
  boutons.cote.textContent = coteDos ? 'De face' : 'De dos';
}
// Le dos d'une carte, tel qu'on le voit dans l'espace : sombre, avec en haut
// la nature et la date, puis ce qu'on en retient (s'il y a quelque chose),
// sinon quelques faits. De loin, une carte qui porte un texte se reconnaît.
function signeDe(s) {
  return s.conv ? '◈' : s.agenda ? '▦' : s.session ? '◇' : s.ecrit ? (s.partage ? '↪' : '✎') : s.photo ? '◻' : s.tiktok ? s.gestes.map(g => GESTES[g].signe).join('') : '•';
}
function dessinerVerso(ctx, w, h, s, { grand = false } = {}) {
  const note = versoDe(s.lien);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
  try { dessinerDos(ctx, w, h, s, note, grand); } finally { ctx.restore(); }
}
function dessinerDos(ctx, w, h, s, note, grand) {
  const mv = machineDe(s);
  const resume = !note && (s.conv ? s.verso : mv && (mv.resume || mv.description));
  ctx.fillStyle = note ? '#262a36' : '#1c1f28'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(255,214,120,0.35)'; ctx.lineWidth = Math.max(1, w * 0.012);
  ctx.strokeRect(ctx.lineWidth / 2, ctx.lineWidth / 2, w - ctx.lineWidth, h - ctx.lineWidth);
  const m = w * 0.09;
  if (w < 60) {   // de loin : des traits clairs s'il y a un texte à soi, plus pâles pour un résumé
    ctx.fillStyle = note ? 'rgba(255,233,190,0.75)' : resume ? 'rgba(200,215,235,0.4)' : 'rgba(255,214,120,0.18)';
    const n = note ? 6 : resume ? 4 : 2;
    for (let k = 0; k < n; k++) ctx.fillRect(m, h * (0.14 + k * 0.1), (w - 2 * m) * (k === n - 1 ? 0.55 : 1), Math.max(1, h * 0.025));
    return;
  }
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#ffd678';
  ctx.font = `600 ${Math.round(w * 0.07)}px system-ui, sans-serif`;
  ctx.fillText(s.guide ? `✿  ${s.titreGuide}` : `${signeDe(s)}  ${(grand ? dateFr : dateCourte).format(s.t)}`, m, m);
  let y = m + w * 0.12;
  const lignes = note ? [note] : resume ? [s.conv ? s.titre + ' · ' + resume : (mv.auteur ? '@' + mv.auteur + ' · ' : '') + resume]
    : faitsDe(s).slice(1).filter(([k]) => k !== 'Lien' && k !== 'Fichier').map(([k, v]) => `${k} : ${v}`);
  ctx.fillStyle = note ? '#efe9da' : resume ? 'rgba(220,228,240,0.88)' : 'rgba(232,230,223,0.7)';
  const fs = w * (note ? 0.075 : resume ? 0.062 : 0.055);
  ctx.font = `400 ${fs}px ${note ? 'Georgia, serif' : 'system-ui, sans-serif'}`;
  for (const para of lignes) {
    let l = '';
    for (const mot of para.split(/\s+/)) {
      const essai = l ? l + ' ' + mot : mot;
      if (ctx.measureText(essai).width > w - 2 * m && l) { ctx.fillText(l, m, y); y += fs * 1.35; l = mot; if (y > h - m - fs) return; }
      else l = essai;
    }
    if (l) { ctx.fillText(l, m, y); y += fs * 1.35; }
    y += fs * 0.4;
    if (y > h - m - fs) return;
  }
  ctx.textBaseline = 'alphabetic';
}

// Passer de l'autre côté : la caméra fait un demi-tour autour de l'élément
// regardé, on le voit alors de dos (et tout l'espace avec lui).
function retourner(i = pageI) {
  const vers = deDos() ? 0 : Math.PI;
  // depuis la page d'un élément, on recule un peu en tournant : on se retrouve
  // derrière lui, avec ses voisins, dans l'espace vu de l'arrière
  const cible = i >= 0 ? { x: S[i].x, y: S[i].y, z: S[i].z, dist: Math.max(vue.dist, cadrerSpica(i, 0.3).dist) }
                       : { x: vue.x, y: vue.y, z: vue.z, dist: vue.dist };
  return volerVers({ ...cible, incl: 0, tour: vers }, 1600);
}
// Le texte de près, comme de loin (Perig, 16 déc. au soir : « les cartes sont super belles à
// distance moyenne », de près le texte était plus gros et débordait) : la taille trouvée par la
// mise en page de la face (pageDe), où le texte tient dans la carte. Quand la page montre autre
// chose que la face (une image dans le texte, le dos d'une conversation), elle se cherche ici,
// de la même façon ; plus petit que le plancher, il défile. Mesurée une fois par page
// (le texte suit la carte : même part de largeur, même coupe des lignes).
let pageTexte = null;   // { w, k }
function tailleTexte(lg, w, s) {
  if (pageTexte && Math.abs(pageTexte.w - w) < pageTexte.w * 0.25) return pageTexte.k;
  const avecPhoto = elPage.classList.contains('avec-photo');
  const [max, min] = s.fleur ? [0.066, 0.03] : s.conv ? [0.0465, 0.03] : avecPhoto ? [0.07, 0.035] : [0.085, 0.035];
  const tient = k => { lg.style.fontSize = w * k + 'px'; return lg.scrollHeight <= lg.clientHeight + 1; };
  const face = s.conv || lg.querySelector('img') ? null : pageDe(s, avecPhoto);
  let k = face ? face.k : max;
  if (!tient(k) && !(face && !face.tient)) {
    let bas = min, haut = k;
    for (let n = 0; n < 9; n++) { const m = (bas + haut) / 2; if (tient(m)) bas = m; else haut = m; }
    k = Math.max(min, bas * 0.95);   // un peu de marge : la carte grandit encore un peu en arrivant
  }
  tient(k);
  // il tient : le doigt n'a rien à faire défiler, tout geste va à l'espace (pincer à travers)
  lg.style.touchAction = lg.scrollHeight > lg.clientHeight + 1 ? 'pan-y' : 'none';
  pageTexte = { w, k };
  return k;
}
function placerPage(r) {   // r : rectangle à l'écran, en pixels CSS
  elPage.style.width = r.w + 'px'; elPage.style.height = r.h + 'px';
  elPage.style.transform = `translate(${r.x}px, ${r.y}px)`;
  const fs = r.w * 0.075;
  const lg = elPage.querySelector('.legende'), sp = S[pageI];
  if (sp.ecrit || sp.conv) lg.style.fontSize = r.w * tailleTexte(lg, r.w, sp) + 'px';
  else lg.style.fontSize = (sp.photo ? fs * 0.6 : fs) + 'px';
  elPage.querySelector('.date').style.fontSize = fs * 0.8 + 'px';
  const lien = elPage.querySelector('.lien');
  if (lien) lien.style.fontSize = fs * (S[pageI].ecrit || S[pageI].conv ? 0.42 : 0.7) + 'px';
  // repeindre l'image quand sa taille a nettement changé
  const l = Math.min(1400, Math.round(r.w * DPR / 64) * 64 || 64);
  if (String(l) !== pageTaille) {
    const c = elPage.querySelector('canvas');
    c.width = l; c.height = Math.round(l * H / L);
    const s = S[pageI], i = pageI;
    if (s.photo || s.capturee) {
      const ctx = c.getContext('2d'), w = c.width, h = c.height;
      const g = photos.grandeSiPrete(s, w), m = photos.moyenneSiPrete(s);
      peindrePhoto(ctx, w, h, s, g ? { img: g, orientation: g.tourner || 1 } : m ? { img: m, orientation: m.tourner || 1 } : photos.petiteSiPrete(s));
      if (!g) photos.demanderGrande(s, w, h).then(img => {
        if (img && pageI === i && c.width === w) peindrePhoto(ctx, w, h, s, { img, orientation: img.tourner || 1 });
      });
    } else if (s.conv) dessinerConv(c.getContext('2d'), c.width, c.height, s, { date: dateFr.format(s.t), papier: true });
    else if (s.ecrit) dessinerEcrit(c.getContext('2d'), c.width, c.height, s, { date: dateFr.format(s.t), papier: true });
    else if (enAttente(s)) dessinerAttente(c.getContext('2d'), c.width, c.height, s);
    else dessiner(c.getContext('2d'), 0, 0, c.width, c.height, s.inf, { texte: false, bandeau: true, fundus: s.fundus });
    pageTaille = String(l);
  }
}

// ─── Lignes du temps et repères ──────────────────────────────────────────
const MAX_SEG = 16000;
const geoLignes = new THREE.BufferGeometry();
geoLignes.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_SEG * 6), 3));
geoLignes.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MAX_SEG * 6), 3));
const lignes = new THREE.LineSegments(geoLignes, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.35 }));
lignes.frustumCulled = false;
scene.add(lignes);
const elReperes = document.getElementById('reperes');
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
let X_GAUCHE = -16, X_DROITE = 16;

const PAS_TEMPS = [
  { ms: HEURE, unite: 'h', n: 1 }, { ms: 3 * HEURE, unite: 'h', n: 3 }, { ms: 6 * HEURE, unite: 'h', n: 6 },
  { ms: 86400e3, unite: 'j', n: 1 }, { ms: 7 * 86400e3, unite: 'j', n: 7 },
  { ms: 30.44 * 86400e3, unite: 'm', n: 1 }, { ms: 91 * 86400e3, unite: 'm', n: 3 },
  { ms: 365.25 * 86400e3, unite: 'a', n: 1 }, { ms: 5 * 365.25 * 86400e3, unite: 'a', n: 5 },
  { ms: 10 * 365.25 * 86400e3, unite: 'a', n: 10 }, { ms: 20 * 365.25 * 86400e3, unite: 'a', n: 20 },
];
const { arrondir, suivant } = regle;   // les pas de l'échelle (regle.js)
function libelle(d, p) {
  if (p.unite === 'a') return String(d.getFullYear());
  if (p.unite === 'm') return `${MOIS[d.getMonth()]} ${d.getFullYear()}`;
  if (p.unite === 'j') return `${d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}`;
  return `${d.getDate()} ${MOIS[d.getMonth()]}, ${d.getHours()} h`;
}

const projete = new THREE.Vector3();
function versEcran(x, y, z) {
  projete.set(x, y, z).project(camera);
  return { x: (projete.x + 1) / 2 * innerWidth, y: (1 - projete.y) / 2 * innerHeight, devant: projete.z < 1 };
}

// La grille suit le tissu : chaque ligne d'heure et chaque colonne est tracée
// point par point à travers les plis (plis.js), si bien qu'on voit la
// courbure de l'espace-temps là où on a plié. Comme l'échelle, elle n'apparaît
// que pendant qu'on bouge, puis s'efface.
const Z_GRILLE = -6, PAS_X_GRILLE = 48;
const surTissu = { y: 0, dz: 0, incl: 0 };
function dessinerReperes(yBas, yHaut, pxu, yMilieu = vue.y) {
  const pos = geoLignes.attributes.position.array, col = geoLignes.attributes.color.array;
  let n = 0;
  const plisY = plisEnY(), plisX = plisEnX(), surTissuX = { y: 0, dz: 0, incl: 0 };
  const segment = (xa, ya, za, xb, yb, zb, c) => {
    if (n >= MAX_SEG) return;
    const k = n * 6;
    pos[k] = xa; pos[k + 1] = ya - origine; pos[k + 2] = za; pos[k + 3] = xb; pos[k + 4] = yb - origine; pos[k + 5] = zb;
    col[k] = col[k + 3] = c[0]; col[k + 1] = col[k + 4] = c[1]; col[k + 2] = col[k + 5] = c[2];
    n++;
  };
  // un point du tissu (x, Y droit), une fois plié
  const pt = (x, yd) => {
    plierPoint(plisY, x, yd, surTissu); plierPoint(plisX, yd, x, surTissuX);
    // (les dates allumées : sur le plan des cartes ; à Z_GRILLE, de près, elles ne tombaient pas en face de leurs cartes)
    return [surTissuX.y * ex, surTissu.y, (temps.actif ? vue.z - 0.02 : Z_GRILLE) + surTissu.dz + surTissuX.dz];
  };
  // une ligne d'heure : droite sans pli, suivie point par point s'il y en a
  const seg = (yd, c, x0 = X_GAUCHE, x1 = X_DROITE) => {
    const xs = [x0, x1];
    if (plisY.length || plisX.length) {
      for (let k = 1; k < PAS_X_GRILLE; k++) xs.push(x0 + (x1 - x0) * k / PAS_X_GRILLE);
      for (const q of plisX) for (let k = 0; k <= 48; k++) { const x = q.ya + (q.yb - q.ya) * k / 48; if (x > x0 && x < x1) xs.push(x); }
      xs.sort((u, v) => u - v);
    }
    let a = pt(xs[0], yd);
    for (let k = 1; k < xs.length; k++) { const b = pt(xs[k], yd); segment(...a, ...b, c); a = b; }
  };
  // une colonne : de Y droit y0 à y1, plus serrée autour des plis
  const colonne = (x, y0, y1, c) => {
    const ys = [y0, y1];
    if (plisY.length || plisX.length) {
      for (let k = 1; k < 40; k++) ys.push(y0 + (y1 - y0) * k / 40);
      for (const q of plisY) for (let k = 0; k <= 48; k++) { const y = q.ya + (q.yb - q.ya) * k / 48; if (y > y0 && y < y1) ys.push(y); }
      ys.sort((u, v) => u - v);
    }
    let a = pt(x, ys[0]);
    for (let k = 1; k < ys.length; k++) { const b = pt(x, ys[k]); segment(...a, ...b, c); a = b; }
  };
  let nEt = 0;
  // les dates de l'échelle allumées (Flora dans le coin) : en or, à droite de la tête tenue au
  // bord, celle sous la tête en plein ; retenues pour savoir laquelle est sous la tête
  const enDates = temps.actif;
  datesEcran.length = 0;
  const etiquette = (yd, texte, cls, x = X_GAUCHE, t = null) => {
    const [xx, yy, zz] = pt(x, yd);
    const e = versEcran(xx, yy, zz);
    if (!e.devant || e.y < 20 || e.y > innerHeight + 10) return false;
    const date = enDates && t != null;
    if (date) { cls += t === temps.choisie ? ' date choisie' : ' date'; datesEcran.push({ t, y: e.y }); }
    poserEtiquette(nEt++, cls, e.y, cls === 'pli' ? null : date ? regle.REGLE.xDates : Math.max(6, e.x + 4), texte);
    return e.y;
  };
  // ce que l'écran montre, en Y droit (avant les plis)
  const xs3 = [X_GAUCHE, vue.x, X_DROITE];
  const ydBas = Math.min(...xs3.map(x => deplier(plisY, x, yBas))), ydHaut = Math.max(...xs3.map(x => deplier(plisY, x, yHaut)));
  // la ligne du présent et l'axe du temps
  seg(0, [1, 0.84, 0.47], X_GAUCHE - 4, X_DROITE + 4);
  // l'axe du temps continue au-delà de la plus ancienne spica : le passé
  // existe même là où rien n'a encore été importé
  const tPasse = N ? tsTries[0] : tMaintenant;
  const yPasse = N ? Math.max(yDe(tPasse), 10) : 10;
  colonne(X_GAUCHE, 0, Math.max(yPasse, Math.min(ydHaut, yDe(tMaintenant - 150 * 365.25 * 86400e3))), [0.5, 0.52, 0.6]);
  etiquette(0, 'maintenant', 'present', X_GAUCHE, tMaintenant);
  if (N) {
    seg(yPasse, [0.36, 0.6, 1]);
    etiquette(yPasse, `la plus ancienne : ${dateCourte.format(tPasse)}`, 'pli');
  }
  // les repères de temps, au pas qui laisse de la place aux étiquettes
  const tHaut = Math.max(tDe(ydHaut), tMaintenant - 150 * 365.25 * 86400e3), tBas = tDe(Math.max(ydBas, -200));
  // le pas des repères suit l'échelle réellement affichée au milieu de l'écran
  // (en temps plissé ou au rythme, une heure n'a pas partout la même hauteur)
  const demiPas = 60 / pxu;
  const msParPx = Math.max(1, (tDe(yMilieu - demiPas) - tDe(yMilieu + demiPas)) / 120);
  // et pas plus de LIGNES_MAX périodes sur toute la tranche examinée : pendant le voyage de
  // la caméra, elle couvre des années vues en perspective, et l'heure du milieu de l'écran
  // traçait des centaines de lignes (Perig, 7 déc. : « beaucoup de lignes superflues »)
  const LIGNES_MAX = 40;
  const p = PAS_TEMPS.find(q => q.ms / msParPx >= 46 && (tBas - tHaut) / q.ms <= LIGNES_MAX) || PAS_TEMPS[PAS_TEMPS.length - 1];
  pasEchelle = p;
  let d = arrondir(tHaut, p), dernierY = -1e9, compte = 0;
  // une ligne et sa date seulement si quelque chose tombe dans la période qu'elle ouvre
  // (Perig, 7 déc. : tracées partout, même dans le vide, elles faisaient un effet massif) ;
  // toutes les spicae comptent, même hors de l'écran à gauche ou à droite
  const occupe = (a, b) => apresT(a - 0.5) > apresT(b - 0.5);
  while (d.getTime() <= tBas && compte < 400) {
    const y = yDe(d.getTime()), apres = suivant(d, p);
    if (!occupe(d.getTime(), apres.getTime())) {
      // période vide : sauter d'un coup jusqu'à la période de la spica suivante (au loin,
      // pendant le regard, des centaines de périodes vides étaient parcourues une à une)
      const reste = apresT(d.getTime() - 0.5);
      if (!reste) break;
      const tSuiv = tsTries[tsTries.length - reste];
      const saut = arrondir(tSuiv - p.ms * 1.1, p);
      d = saut.getTime() > apres.getTime() ? saut : apres; compte++; continue;
    }
    seg(y, [0.32, 0.34, 0.42]);
    const [xx, yy, zz] = pt(X_GAUCHE, y), e = versEcran(xx, yy, zz);
    if (e.y - dernierY > 28) { if (etiquette(y, libelle(d, p), '', X_GAUCHE, d.getTime()) !== false) dernierY = e.y; }
    d = suivant(d, p); compte++;
  }
  // les colonnes, à un pas rond de couloirs, sur la largeur visible
  if (plisY.length || plisX.length) {
    const PAS = L * 1.12, demi = vue.dist * TAN * camera.aspect * 1.3;
    let pasX = PAS;
    for (const m of [1, 2, 5, 10, 20, 50, 100, 200, 500]) { pasX = m * PAS; if (2 * demi / pasX <= 14) break; }
    const x0 = Math.max(X_GAUCHE, vue.x - demi), x1 = Math.min(X_DROITE, vue.x + demi);
    for (let x = Math.ceil(x0 / pasX) * pasX; x <= x1; x += pasX) colonne(x, Math.max(0, ydBas), ydHaut, [0.26, 0.3, 0.4]);
  }
  // les plis à la main : ce qu'ils escamotent
  for (const q of plisY) {
    if (q.yb < ydBas || q.ya > ydHaut || Math.abs(ouverture(q) - 1) < 0.03) continue;
    const jours = (q.p.ta - q.p.tb) / 86400e3;
    const duree = jours >= 2 ? `${Math.round(jours).toLocaleString('fr-CA')} jours` : `${Math.round(jours * 24)} h`;
    etiquette(q.ya, (q.etire || 1) > 1 ? `étiré ×${q.etire.toFixed(1)} : ${duree}` : `pli : ${duree}`, 'pli', q.xc);
  }
  for (const q of plisX) {
    if (Math.abs(ouverture(q) - 1) < 0.03) continue;
    const couloirs = Math.round((q.yb - q.ya) / (L * 1.12));
    const [xx, yy, zz] = pt(q.ya, q.xc), e = versEcran(xx, yy, zz);
    if (e.devant && e.y > 20 && e.y < innerHeight) poserEtiquette(nEt++, 'pli', e.y, Math.max(6, e.x + 4), `${(q.etire || 1) > 1 ? `étiré ×${q.etire.toFixed(1)}` : 'pli'} : ${couloirs} colonnes`);
  }
  // les longs vides du temps resserré : leur durée en marge, avec les dates, sans trait
  if (modeTemps === 'resserre' && hNuit < NUIT_DROITE - 0.01) {   // tout à fait desserré, le vide se voit
    let dernierVide = -1e9;
    for (const v of tempsR.grandsVides) {
      if (v.b < tHaut || v.a > tBas) continue;
      const y = yDe((v.a + v.b) / 2);
      const [xx, yy, zz] = pt(X_GAUCHE, y), e = versEcran(xx, yy, zz);
      if (Math.abs(e.y - dernierVide) < 16) continue;
      if (etiquette(y, dureeCourte(v.b - v.a), 'vide') !== false) dernierVide = e.y;
    }
  }
  geoLignes.setDrawRange(0, n * 2);
  mesures.segments = n; mesures.segmentsPire = Math.max(mesures.segmentsPire || 0, n);
  // n'envoyer à la carte graphique que les segments tracés, pas les 16 000 réservés
  for (const a of [geoLignes.attributes.position, geoLignes.attributes.color]) {
    a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(6, n * 6)); a.needsUpdate = true;
  }
  for (let k = nEt; k < etiquettes.length && etiquettes[k].vu; k++) { etiquettes[k].vu = false; etiquettes[k].el.style.display = 'none'; }
}
// Les étiquettes des repères sont réutilisées d'une image à l'autre (mesure de Perig,
// 7 déc. : reconstruire leur HTML à chaque image coûtait ~1 ms et une mise en page) :
// on ne touche qu'à ce qui change, et la place passe par transform.
const etiquettes = [];
function poserEtiquette(k, cls, y, x, texte) {
  let t = etiquettes[k];
  if (!t) { const el = document.createElement('div'); el.style.top = '0'; elReperes.appendChild(el); t = etiquettes[k] = { el, cls: null, texte: null, pos: null, vu: true }; }
  if (!t.vu) { t.vu = true; t.el.style.display = ''; }
  const droite = x == null;
  const c = droite ? 'repere ' + cls : 'repere ' + cls + ' gauche';
  if (t.cls !== c) { t.cls = c; t.el.className = c; }
  if (t.texte !== texte) { t.texte = texte; t.el.textContent = texte; }
  const pos = droite ? `translateY(${y.toFixed(1)}px) translateY(-100%)` : `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translateY(-100%)`;
  if (t.pos !== pos) { t.pos = pos; t.el.style.transform = pos; }
}

// ─── La caméra ───────────────────────────────────────────────────────────
// Le regard (6 déc., avec Perig) : pendant un appel, pour chaque côté d'où viennent
// des sœurs, la caméra va voir la plus parente là où elle EST (chez elle, parfois des
// années plus loin), la regarde partir, puis la suit jusqu'à son arrivée.
// Depuis près du plan, ce qui est loin dans le temps ne se voit que par la tranche
// (premier essai : des milliers de rayures) : la caméra monte donc d'abord, assez
// pour la voir à 60° au plus de la verticale, puis tourne la tête et resserre son
// champ comme des jumelles ; elle redescend à mesure que la sœur approche.
// Aucune taille ne change : seuls la place et le champ de la caméra. Tout geste
// ramène le regard.
// des durées de base (secondes) multipliées par la lenteur choisie (Flora › Voir) ;
// Perig, 6 déc. : « énormément beaucoup trop rapide » (deux fois), d'où des bases lentes
const REGARD_TOUR = 3.5, REGARD_ATTENTE = 2.2, REGARD_RETOUR = 3, PART_SUIVIE = 0.2;
const CLE_LENTEUR = 'florilege-lenteur-venues';
let lenteur = (() => { const v = +localStorage.getItem(CLE_LENTEUR); return v >= 0.25 && v <= 4 ? v : 1; })();
const COT_REGARD = 1 / Math.tan(THREE.MathUtils.degToRad(60));   // monter jusqu'à voir à 60° de la verticale
const regard = { suivi: null, retour: null, q: new THREE.Quaternion(), fov: FOV, actif: false, R: 0, h: 0 };
const _f0 = new THREE.Vector3(), _d = new THREE.Vector3(), _qR = new THREE.Quaternion();
const _qBase = new THREE.Quaternion(), _qP = new THREE.Quaternion(), _qC = new THREE.Quaternion(), _qO = new THREE.Quaternion(), _qT = new THREE.Quaternion();
const lisseR = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
const entreLog = (a, b, e) => Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * e);
// l'orientation qui regarde S[i] depuis la caméra (la plus petite rotation depuis
// l'orientation de base), et le champ qui le montre sur PART_SUIVIE de l'écran
// Ce que vise le regard pendant la phase p : le milieu entre la sœur et l'appelante,
// toujours toutes deux dans le cadre (Perig, 6 déc. : regarder une chose de près sans
// son contexte spatial est illisible ; il faut une vue d'ensemble pour situer). m : 1.
const _pv = { x: 0, y: 0, z: 0, m: 0 };
function pointVise(p, t) {
  const a = S[p.i], c = appel ? S[appel.i] : null;
  const m = c ? 1 : 0;
  const w = 0.5 * m;
  _pv.x = a.x + ((c ? c.x : a.x) - a.x) * w; _pv.y = a.y + ((c ? c.y : a.y) - a.y) * w; _pv.z = a.z + ((c ? c.z : a.z) - a.z) * w; _pv.m = m;
  return _pv;
}
const _dS = new THREE.Vector3(), _dC = new THREE.Vector3();
// l'orientation qui regarde ce point depuis la caméra (la plus petite rotation depuis
// l'orientation de base), et le champ : la sœur sur PART_SUIVIE de l'écran, et, une
// fois partie, assez large pour garder aussi l'appelante
function visee(p, t, qBase, out) {
  const v = pointVise(p, t), a = S[p.i];
  _d.set(v.x * ex, v.y, v.z).sub(camera.position);
  regard.R = Math.max(regard.R, _d.length());
  _d.normalize();
  _f0.set(0, 0, -1).applyQuaternion(qBase);
  _qR.setFromUnitVectors(_f0, _d);
  out.copy(qBase).premultiply(_qR);
  _dS.set(a.x * ex, a.y, a.z).sub(camera.position);
  const RS = _dS.length();
  let fov = THREE.MathUtils.radToDeg(2 * Math.atan(H * a.echelle / (2 * RS * PART_SUIVIE)));
  if (v.m > 0) {
    const c = S[appel.i];
    _dC.set(c.x * ex, c.y, c.z).sub(camera.position);
    const theta = THREE.MathUtils.radToDeg(_dS.angleTo(_dC));
    const lateral = Math.abs((a.x - c.x) * ex) > Math.abs(a.y - c.y);   // côte à côte : l'écran est étroit
    fov = Math.max(fov, theta * MARGE_ENSEMBLE / (lateral ? Math.min(1, camera.aspect) : 1) * v.m);
  }
  return Math.min(FOV, Math.max(0.002, fov));
}
// de combien monter pour voir ensemble la sœur et l'appelante (avec de la marge),
// et jamais par la tranche
const MARGE_ENSEMBLE = 1.6;
function hauteurPour(p, t) {
  const v = pointVise(p, t), a = S[p.i], c = appel ? S[appel.i] : a;
  const Lv = Math.hypot((v.x - vue.x) * ex, v.y - vue.y);
  const demiY = Math.abs(a.y - c.y) / 2 + H * a.echelle, demiX = Math.abs((a.x - c.x) * ex) / 2 + L * a.echelle;
  const loin = Math.max(demiY / TAN, demiX / (TAN * Math.min(1, camera.aspect))) * MARGE_ENSEMBLE;
  return Math.max(0, Lv * COT_REGARD - vue.dist, loin - vue.dist);
}
const entreH = (a, b, e) => entreLog(vue.dist + a, vue.dist + b, e) - vue.dist;
// la hauteur de la caméra au-dessus de sa place, au même rythme que la tête
function hauteurRegard(t) {
  let h = 0;
  const s = regard.suivi;
  if (s && t < s.fin) {
    const k = s.phases.findIndex(p => t < p.tFin);
    if (k < 0) { const p = s.phases[s.phases.length - 1]; h = entreH(hauteurPour(p, t), 0, lisseR((t - p.tFin) / s.retour)); }
    else {
      const p = s.phases[k];
      const hP = k > 0 ? hauteurPour(s.phases[k - 1], t) : 0;
      h = t < p.tIn ? hP : t < p.tIn + s.tour ? entreH(hP, hauteurPour(p, t), lisseR((t - p.tIn) / s.tour)) : hauteurPour(p, t);
    }
  }
  if (regard.retour) { const r = regard.retour; h = entreH(r.h, h, lisseR((t - r.t) / 0.6)); }
  regard.h = h;
  return h;
}
function appliquerRegard(t) {
  if (!regard.suivi && !regard.retour) { regard.actif = false; camera.fov = FOV; return; }
  regard.R = 0;
  const qBase = _qBase.copy(camera.quaternion);
  let q = null, fov = FOV;
  const s = regard.suivi;
  if (s && t >= s.fin) regard.suivi = null;
  else if (s) {
    const k = s.phases.findIndex(p => t < p.tFin);
    if (k < 0) {   // la dernière est arrivée : le regard revient droit devant
      const p = s.phases[s.phases.length - 1], fC = visee(p, t, qBase, _qC), e = lisseR((t - p.tFin) / s.retour);
      q = _qO.copy(_qC).slerp(qBase, e); fov = entreLog(fC, FOV, e);
    } else {
      const p = s.phases[k];
      if (t >= p.tIn) {
        const fC = visee(p, t, qBase, _qC);
        if (t < p.tIn + s.tour) {   // la tête tourne : de devant (ou de la précédente) vers celle-ci, chez elle
          const e = lisseR((t - p.tIn) / s.tour);
          let fP = FOV;
          if (k > 0) fP = visee(s.phases[k - 1], t, qBase, _qP); else _qP.copy(qBase);
          q = _qO.copy(_qP).slerp(_qC, e); fov = entreLog(fP, fC, e);
        } else { q = _qC; fov = fC; }   // elle attend chez elle, puis part : on la suit
      }
    }
  }
  if (regard.retour) {   // un geste : retour droit devant, de là où l'on regardait
    const r = regard.retour, e = lisseR((t - r.t) / 0.6);
    if (e >= 1) regard.retour = null;
    else { q = _qT.copy(r.q).slerp(q || qBase, e); fov = entreLog(r.fov, fov, e); }
  }
  if (q) camera.quaternion.copy(q);
  camera.fov = fov;
  regard.q.copy(camera.quaternion); regard.fov = fov;
  regard.actif = !!(regard.suivi || regard.retour);
}
function regarderDevant(t) {
  if (!regard.actif) return;
  regard.retour = { t, q: regard.q.clone(), fov: regard.fov, h: regard.h };
  regard.suivi = null;
}
// Contre-plongée : inclinée, l'image descend de cette part de la hauteur de l'écran
const decalageVue = a => 0.28 * Math.min(1, a / 0.6);
function placerCamera() {
  const a = vue.incl;
  camera.aspect = innerWidth / innerHeight;
  ex = largeurX;   // la largeur choisie (1 : l'espace proportionnel)
  if (maille) maille.material.uniforms.uEcart.value = ex;
  // tour : la caméra tourne autour du point regardé ; à un demi-tour, on voit
  // l'espace de derrière, le verso de chaque élément
  const d = vue.dist + ((regard.suivi || regard.retour) ? hauteurRegard(performance.now() / 1000) : (regard.h = 0));   // le regard monte la caméra
  const r = d * Math.cos(a);
  camera.position.set(vue.x * ex + r * Math.sin(vue.tour), vue.y - d * Math.sin(a), vue.z + r * Math.cos(vue.tour));
  camera.up.set(0, 1, 0);
  camera.lookAt(vue.x * ex, vue.y, vue.z);
  appliquerRegard(performance.now() / 1000);
  camera.near = Math.max(0.005, vue.dist * 0.01, regard.h * 0.004);
  // Inclinée, la caméra voit le passé filer jusqu'à l'horizon : le lointain
  // n'est plus coupé, il doit aller au moins jusqu'à la plus ancienne spica.
  const yLoin = N ? S[ordreY[N - 1]].y : 0;
  camera.far = a > 0.01 ? Math.max(vue.dist * 80, (yLoin - camera.position.y) * 1.5 + vue.dist * 4)
                        : vue.dist * 3 + 50;
  if (regard.actif) camera.far = Math.max(camera.far, regard.R * 2 + (vue.dist + regard.h) * 3);   // jusqu'à celle qu'on regarde, au loin
  camera.aspect = innerWidth / innerHeight;
  // Contre-plongée : le point regardé descend vers le bas de l'écran à mesure
  // qu'on incline, pour laisser au-dessus toute la place au passé qui s'éloigne.
  const decalage = innerHeight * decalageVue(a);
  if (decalage > 0.5) camera.setViewOffset(innerWidth, innerHeight, 0, -decalage, innerWidth, innerHeight);
  else camera.clearViewOffset();
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

const rayon = new THREE.Raycaster(), plan = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), ndc = new THREE.Vector2();
// le point de l'écran posé sur le plan z (ou null si le rayon le manque)
function pointA(px, py, z) {
  ndc.set(px / innerWidth * 2 - 1, -(py / innerHeight) * 2 + 1);
  plan.constant = -z;
  rayon.setFromCamera(ndc, camera);
  const p = new THREE.Vector3();
  return rayon.ray.intersectPlane(plan, p) ? p : null;
}
function pointDuPlan(px, py) {
  ndc.set(px / innerWidth * 2 - 1, -(py / innerHeight) * 2 + 1);
  plan.constant = -vue.z;
  rayon.setFromCamera(ndc, camera);
  const p = new THREE.Vector3();
  return rayon.ray.intersectPlane(plan, p) ? p : null;
}

// ─── Le doigt tient la carte qu'il touche (25 déc. 2026) ─────────────────
// Glisser et pincer se mesurent sur un plan, celui de vue.z. Il restait à la profondeur de la
// dernière carte visitée : une carte avancée filait plus vite que le doigt et grossissait bien
// plus que l'écart des doigts ; une carte reculée traînait. Au toucher, le plan passe maintenant
// à la profondeur de la carte touchée. La caméra ne bouge pas : seul change l'endroit de son
// axe qu'on appelle « le point regardé ».
let ancre = -1;   // la carte tenue (-1 : aucune, le plan reste où il est)
let prendreAussitot = false;   // touchée pendant que la tête tournait encore : prise dès que c'est possible
// de l'œil au plan z, le long de l'axe de la vue (négatif : le plan est derrière l'œil)
function distAuPlan(z) {
  const c = Math.cos(vue.incl) * Math.cos(vue.tour);
  return Math.abs(c) < 0.1 ? NaN : vue.dist + (vue.z - z) / c;
}
function ancrerA(z) {
  if (regard.actif) return false;   // la tête est tournée : l'axe de la vue n'est pas celui de l'œil
  const d = distAuPlan(z), k = d - vue.dist;
  if (!(d > 0.02)) return false;
  vue.x -= k * Math.cos(vue.incl) * Math.sin(vue.tour) / ex; vue.y += k * Math.sin(vue.incl);
  vue.z = z; vue.dist = d;
  placerCamera();
  return true;
}
// La carte à tenir pour ce point : celle qui est dessous, ou, dans le vide, la plus proche à
// l'écran. auDela : seulement plus loin de l'œil que ce plan (on vient de passer celui-là).
function carteATenir(px, py, dansLeVide = true, auDela = null) {
  const f = auDela === null && fenetreSous(px, py);
  if (f) return f.i;
  let meilleur = -1, taille = 0, voisine = -1, pres = Infinity;
  for (let k = 0; k < visibles.n; k++) {
    const i = visibles.i[k], r = rectEcran(i);
    if (!r || traversee(r)) continue;
    if (auDela !== null && !(distAuPlan(S[i].z) > distAuPlan(auDela) + 0.01)) continue;
    const d = Math.hypot(Math.max(r.x - px, 0, px - r.x - r.w), Math.max(r.y - py, 0, py - r.y - r.h));
    if (d === 0) { if (r.h > taille) { taille = r.h; meilleur = i; } }
    else if (d < pres) { pres = d; voisine = i; }
  }
  return meilleur >= 0 || !dansLeVide ? meilleur : voisine;
}
function tenir(i) {
  prendreAussitot = i >= 0 && regard.actif;
  ancre = i >= 0 && ancrerA(S[i].z) ? i : -1;
  return ancre >= 0;
}
function prendreEnfin(px, py) { if (prendreAussitot && !regard.actif) tenir(carteATenir(px, py)); }
// Avant chaque pas d'un pincement (ou de la molette) : la carte tenue est traversée, ou sortie de
// l'écran : on tient la suivante, plus loin. S'il n'y en a pas, le plan des cartes ordinaires :
// sans cela, on buterait sur la hauteur de la carte qu'on vient de passer.
function garderPrise(px, py) {
  if (regard.actif) return;
  prendreEnfin(px, py);
  if (ancre >= 0 && S[ancre]) {
    const r = rectEcran(ancre);
    if (r && !traversee(r) && r.x < innerWidth && r.x + r.w > 0 && r.y < innerHeight && r.y + r.h > 0) return;
  }
  const suivante = carteATenir(px, py, true, vue.z);
  if (suivante >= 0) { tenir(suivante); return; }
  const base = zDefaut * AVANCE;
  if (distAuPlan(base) > vue.dist && ancrerA(base)) ancre = -1;
}
// Les deux doigts de part et d'autre d'une carte trop petite pour eux : c'est elle qu'on tient
function tenirEntre(p, q) {
  for (const c of [p, { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, q]) {
    const i = carteATenir(c.x, c.y, false);
    if (i >= 0) { if (i !== ancre) tenir(i); return; }
  }
}

let distMax = 1e6;
function vueEnsemble() {
  if (!N) return { x: 0, y: 0, z: 0, dist: 60 };
  const yPasse = S[ordreY[N - 1]].y, yRecent = S[ordreY[0]].y;
  const hauteur = (yPasse - Math.min(0, yRecent)) * 1.12 + 10;
  const largeur = (X_DROITE - X_GAUCHE + 10) / camera.aspect;
  return { x: 0, z: 0, y: (yPasse + Math.min(0, yRecent)) / 2 - hauteur * 0.07, dist: Math.max(hauteur, largeur) / (2 * TAN) };
}

// Vue d'ouverture : les dernières vingt-quatre heures, en entier, à
// l'inclinaison retrouvée de la dernière fois.
function vueProche() {
  if (!N) return { x: 0, y: 0, z: 0, dist: 60, incl: 0 };
  const recente = S[ordreY[0]].t;
  const v = cadrerPeriode(recente - 24 * HEURE, recente + 0.5 * HEURE);
  v.incl = Math.min(INCL_MAX, Math.max(0, +prefVue.incl || 0));
  return v;
}

// Vol d'un point de vue à un autre : on s'éloigne assez pour voir le départ
// et l'arrivée ensemble, puis on s'approche.
let vol = null;
function volerVers(cible, duree) {
  const d0 = vue.dist, d1 = cible.dist;
  const ecart = Math.hypot(cible.x - vue.x, cible.y - vue.y);
  const dVoir = ecart / (2 * TAN) * 1.1;
  const bosse = Math.max(0, Math.log(dVoir) - Math.max(Math.log(d0), Math.log(d1)));
  if (!duree) duree = Math.min(4500, 900 + 380 * (Math.abs(Math.log(d1 / d0)) + 2 * bosse));
  if (vol && vol.fin) vol.fin();   // le vol remplacé se termine là
  vol = { de: { ...vue }, vers: { incl: vue.incl, z: vue.z, tour: vue.tour, ...cible }, bosse, debut: performance.now(), duree };
  vitesse.x = vitesse.y = 0;
  return new Promise(r => { vol.fin = r; });
}
function avancerVol(t) {
  if (!vol) return;
  let u = Math.min(1, (t - vol.debut) / vol.duree);
  if (vol.chemin) {   // un arc du vol de Flora (envol.js) : il donne la vue entière
    Object.assign(vue, vol.chemin(u));
    if (u >= 1) { const v = vol, f = vol.fin; v.fini = true; vol = null; f && f(); }
    return;
  }
  const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
  const a = vol.de, b = vol.vers;
  vue.x = a.x + (b.x - a.x) * e;
  vue.y = a.y + (b.y - a.y) * e;
  vue.incl = a.incl + (b.incl - a.incl) * e;
  vue.z = a.z + (b.z - a.z) * e;
  vue.tour = a.tour + (b.tour - a.tour) * e;
  vue.dist = Math.exp(Math.log(a.dist) + (Math.log(b.dist) - Math.log(a.dist)) * e + vol.bosse * Math.sin(Math.PI * e));
  if (u >= 1) { const f = vol.fin; vol = null; f && f(); }
}

// ─── Les gestes ──────────────────────────────────────────────────────────
const doigts = new Map();
let deux = null;             // geste à deux doigts : incliner ou pincer
const INCL_MAX = 1.45;       // environ 83° : on regarde presque à ras du plan
const vitesse = { x: 0, y: 0 };
let geste = null;
const el = renderer.domElement;

function borner(avant = vue.dist) {   // avant : la distance d'avant ce geste ; la borne arrête, elle ne ramène pas
  // au plus loin : la hauteur de l'œil, quel que soit le plan tenu (sinon la vue sauterait en
  // changeant de carte) ; au plus près : une petite carte reculée se laisse approcher et traverser
  const loin = distMax + (vue.dist - distAuPlan(0) || 0);
  const pres = 0.35 * (ancre >= 0 && S[ancre] ? Math.min(1, S[ancre].echelle) : 1);
  vue.dist = Math.min(Math.max(vue.dist, Math.min(pres, avant)), Math.max(loin, avant));
}
let molette = null;   // où et quand elle a tourné : au même endroit, d'affilée, on garde sa prise
function zoomerAutour(px, py, facteur) {
  const t = performance.now();
  if (!molette || t - molette.t > 400 || Math.hypot(px - molette.x, py - molette.y) > 6) { molette = { x: px, y: py }; tenir(carteATenir(px, py)); }
  molette.t = t;
  garderPrise(px, py);
  const avant = pointDuPlan(px, py), ex0 = ex;
  const d0 = vue.dist;
  vue.dist *= facteur; borner(d0); placerCamera();
  const apres = pointDuPlan(px, py);
  if (avant && apres) { vue.x += avant.x / ex0 - apres.x / ex; vue.y += avant.y - apres.y; }
  placerCamera();
}

// ─── Saisir une spica pour régler sa profondeur ──────────────────────────
// Un appui long la saisit. Tant qu'elle est saisie, écarter deux doigts la
// fait avancer (Z+), les rapprocher la fait reculer (Z−) : le même geste que
// pour approcher la caméra, mais c'est l'objet qui se déplace en profondeur.
// Glissée de côté puis lâchée, elle est relâchée aussitôt (Perig, 22 déc. 2026 : « elle reste en
// mode sélectionnée alors je ne peux pas faire plusieurs déplacements de plusieurs cartes ») ;
// lâchée sans avoir glissé, elle reste saisie (la profondeur, le bouton des modes) : toucher
// l'écran la relâche, et un appui long sur une autre carte prend celle-là à sa place.
const GLISSE_VRAI = 12;   // px : en deçà, le doigt n'a fait que trembler
let saisie = -1, appuiLong = null;
const elSaisie = document.getElementById('saisie');
const elConsigne = document.getElementById('consigne');
const CONSIGNE_SAISIE = 'Glisse de côté pour la déplacer, puis lâche (son heure ne bouge pas). Pose un second doigt : sa distance fixe le cercle des voisines. Écarte pour avancer, rapproche pour reculer. Touche l\'écran pour relâcher.';
function saisir(i) {
  saisie = i;
  modesDe(i);
  if (navigator.vibrate) navigator.vibrate(18);
  elConsigne.textContent = CONSIGNE_SAISIE;
  elConsigne.style.display = 'block';
  peindreModeGroupe();
  elEffacerSaisie.style.display = S[i].guide ? 'none' : 'block';
}
// Une carte d'un groupe, saisie (Perig, 13 déc. : « 3a mais par défaut juste la carte ») : un
// bouton sous la consigne, à toucher d'un autre doigt, choisit ce qui glisse de côté : cette
// carte seule (au départ) ou tout son groupe, qui garde alors le couloir où on le lâche.
// Une carte reliée (Perig, 21 déc., les liens élastiques) : Avec ses liens (au départ : le
// maillage suit, de moins en moins loin d'elle), Seule, ou Tout d'un bloc (une translation).
let modeDeplace = 'seule', modesSaisie = ['seule'], tirees = null;   // tirees : Map indice → poids
function modesDe(i) {
  tirees = new Map();
  const w = elastique.poids(S[i].lien, liens.lire());
  if (w.size) { const ici = new Map(S.map(s => [s.lien, s.i])); for (const [k, p] of w) { const m = ici.get(k); if (m !== undefined && m !== i) tirees.set(m, p); } }
  modesSaisie = tirees.size ? ['liens', 'seule', 'bloc'] : ['seule'];
  if (S[i].groupeX !== undefined) modesSaisie.push('groupe');
  modeDeplace = modesSaisie[0];
}
const elModeGroupe = document.createElement('button');
elModeGroupe.id = 'mode-groupe';
elModeGroupe.style.cssText = 'position:fixed;left:12px;top:calc(150px + env(safe-area-inset-top));z-index:30;display:none;white-space:nowrap;'
  + 'padding:10px 14px;border-radius:22px;border:1px solid rgba(255,255,255,.5);background:rgba(20,20,28,.88);color:#eee;font:14px system-ui,sans-serif;max-width:calc(100vw - 120px);overflow:hidden;text-overflow:ellipsis';
document.body.appendChild(elModeGroupe);
// Tenue, une carte peut aussi aller à la corbeille (Perig, 22 déc. : « soit j'appuie longuement
// pour sélectionner ») : le bouton ne fait que demander, Flora nomme la carte et attend un oui.
const elEffacerSaisie = document.createElement('button');
elEffacerSaisie.id = 'effacer-saisie';
elEffacerSaisie.textContent = '🗑 Effacer';
elEffacerSaisie.style.cssText = 'position:fixed;left:12px;top:calc(202px + env(safe-area-inset-top));z-index:30;display:none;white-space:nowrap;'
  + 'padding:10px 14px;border-radius:22px;border:1px solid rgba(255,255,255,.5);background:rgba(20,20,28,.88);color:#eee;font:14px system-ui,sans-serif';
document.body.appendChild(elEffacerSaisie);
elEffacerSaisie.addEventListener('pointerdown', e => e.stopPropagation());
elEffacerSaisie.addEventListener('click', () => {
  const i = saisie;
  if (i < 0) return;
  // un doigt tient encore la carte : le glissement en cours est défait, elle reste où elle était
  if (geste && geste.glisseX) { remettreGlisseX(geste.glisseX); geste = null; }
  relacher();
  proposerEffacer([i], 'C\'est bien cette carte que j\'efface ?');
});
elModeGroupe.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); basculerModeGroupe(); });
function peindreModeGroupe() {
  if (saisie < 0 || modesSaisie.length < 2) { elModeGroupe.style.display = 'none'; return; }
  const id = S[saisie].groupeX;
  const nom = ordreGroupesX.find(x => x.id === id)?.nom || 'son groupe';
  const noms = { liens: 'Avec ses liens', seule: tirees && tirees.size ? 'Seule' : 'Cette carte', bloc: 'Tout d\'un bloc', groupe: `Tout « ${nom} »` };
  const part = (t, actif) => { const e = document.createElement(actif ? 'b' : 'span'); e.textContent = t; e.style.cssText = actif ? 'color:#f5d27a' : 'opacity:.55'; return e; };
  const morceaux = [];
  modesSaisie.forEach((m, k) => { if (k) morceaux.push(' · '); morceaux.push(part(noms[m], m === modeDeplace)); });
  elModeGroupe.replaceChildren(...morceaux);
  elModeGroupe.style.display = 'block';
}
function basculerModeGroupe() {
  if (saisie < 0 || modesSaisie.length < 2) return;
  const g = geste && geste.glisseX;
  if (g) remettreGlisseX(g);
  modeDeplace = modesSaisie[(modesSaisie.indexOf(modeDeplace) + 1) % modesSaisie.length];
  if (navigator.vibrate) navigator.vibrate(12);
  if (g) {   // pendant le glissement : la même distance, pour l'autre
    const n = debutGlisseX(g.i);
    n.aff = g.aff; n.brut = g.brut; n.attachee = false;
    geste.glisseX = n;
    appliquerGlisseX(n);
  }
  peindreModeGroupe();
}

// ─── Lier : toucher deux cartes de deux doigts (Perig, 22 déc. 2026) ──────
// « Il faut que ce soit un geste qui ne puisse pas se confondre ni entrer en conflit […]
// toucher les deux cartes avec les deux doigts. » Un doigt sur chaque carte, un toucher bref,
// sans glisser : elles sont liées. Rien à allumer, rien à finir. Remplace le bouton Lier… et
// Flora lâchée d'une carte à l'autre (trop de liens involontaires). Deux cartes éloignées ne se
// lient pas : Flora les rapproche d'abord (les sœurs, le rangement, le pli), et on voit ce qu'on fait.
// Refait sur deux cartes déjà liées, le geste propose de les délier.
// De vrais doigts (Perig, 22 déc. : « le deux doigts ne marche pas ») : ils se posent l'un après
// l'autre, tremblent, restent. Donc ni durée ni immobilité parfaite : tant qu'aucun des deux n'a
// glissé de PAIRE_BOUGE, la vue ne bouge pas et les deux cartes sont cerclées d'or ; levés, elles
// sont liées ; un doigt glisse, le cercle s'éteint et c'est un pincement. Une carte restée saisie
// (appui long) n'empêche plus rien. Un toucher qui rate dit pourquoi.
const PAIRE_BOUGE = 24, PAIRE_BORD = 20, PAIRE_HAUTEUR = 32, PAIRE_CERCLE = 120, PAIRE_BREF = 900;   // px : le jeu d'un doigt, le débord permis, la plus petite carte ; ms : avant le cercle, un toucher bref
let premierDoigt = null;   // { id, x, y } : où s'est posé le premier des doigts
let paire = null;   // { i, j, t0, bouge, rate } entre les deux doigts posés et le dernier levé
// la carte vraiment sous le doigt (jamais la plus proche, comme le fait sousLeDoigt)
function carteTouchee(px, py) {
  const f = fenetreSous(px, py);
  if (f) return f.i;
  let meilleur = -1, taille = 0, pres = PAIRE_BORD, voisine = -1;
  for (let k = 0; k < visibles.n; k++) {
    const r = visibles.rects[k];
    if (traversee(r)) continue;
    const d = Math.hypot(Math.max(r.x - px, 0, px - r.x - r.w), Math.max(r.y - py, 0, py - r.y - r.h));
    if (d === 0) { if (r.h > taille) { taille = r.h; meilleur = visibles.i[k]; } }
    else if (d < pres) { pres = d; voisine = visibles.i[k]; }
  }
  return meilleur >= 0 ? meilleur : voisine;
}
function commencerPaire() {
  const poses = new Map([...doigts].map(([id, d]) => [id, { x: d.x, y: d.y }]));
  const [i, j] = [...poses.values()].map(d => carteTouchee(d.x, d.y));
  if (i < 0 && j < 0) return;
  const rate = i < 0 || j < 0 ? 'Un des deux doigts n\'était sur aucune carte.' : i === j ? 'Les deux doigts étaient sur la même carte.' : '';
  const p = paire = { i, j, rate, t0: performance.now(),
    bouge: e => { const q = poses.get(e.pointerId); return !q || Math.hypot(e.clientX - q.x, e.clientY - q.y) > PAIRE_BOUGE; } };
  if (!rate) setTimeout(() => { if (paire === p) cerclerPaire(p); }, PAIRE_CERCLE);
}
const cerclesPaire = [0, 1].map(() => {
  const d = document.createElement('div');
  d.className = 'cercle-paire';
  d.style.cssText = 'position:fixed;left:0;top:0;display:none;z-index:28;pointer-events:none;border-radius:8px;border:2px solid #f5d27a;box-shadow:0 0 18px 4px rgba(245,210,122,.6)';
  document.body.appendChild(d);
  return d;
});
function cerclerPaire({ i, j }) {
  [i, j].forEach((k, n) => {
    const r = rectEcran(k), d = cerclesPaire[n];
    if (!r || r.h < PAIRE_HAUTEUR) return;
    d.style.transform = `translate(${r.x - 5}px, ${r.y - 5}px)`;
    d.style.width = r.w + 6 + 'px'; d.style.height = r.h + 6 + 'px';
    d.style.display = 'block';
  });
}
function oublierPaire() { paire = null; for (const d of cerclesPaire) d.style.display = 'none'; }
// les deux doigts sont levés sans avoir glissé
function finirPaire(p) {
  oublierPaire();
  deux = null; geste = null; vitesse.x = vitesse.y = 0;
  if (p.rate) { if (performance.now() - p.t0 < PAIRE_BREF) montrerMessage(p.rate + ' Pour lier : un doigt sur chacune.', 2500); return; }
  if (saisie >= 0) relacher();
  lierPaire(p);
}
function lierPaire({ i, j }) {
  if (!S[i] || !S[j]) return;
  const ri = rectEcran(i), rj = rectEcran(j);
  if (!ri || !rj) return;
  if (Math.min(ri.h, rj.h) < PAIRE_HAUTEUR) { montrerMessage('Trop loin pour lier : approche-toi des deux cartes.', 2200); return; }
  const a = S[i].lien, b = S[j].lien;
  finirBarreLien();
  if (liens.lire().some(l => liens.relies(l, a, b))) {
    tracer(a, b);
    if (liens.lireGardes().some(l => liens.relies(l, a, b))) montrerBarreLien('Déjà liées.', 'Délier', () => delierPaire(a, b));
    else montrerMessage('Déjà liées, par le guide.', 1800);
    return;
  }
  const l = liens.relier(a, b);
  if (!l) { montrerMessage('Le lien n\'a pas pu être gardé (plus de place ?).', 3000); return; }
  carteLiens = null;
  tracer(a, b);
  eclat(i); eclat(j);
  navigator.vibrate?.(15);
  // Flora mesure le lien une fois passé le temps de le défaire
  montrerBarreLien('Liées.', 'Défaire', () => delierPaire(a, b, true), () => apprendreDuLien(a, b));
}
function delierPaire(a, b, neuf = false) {   // neuf : défait avant que Flora l'ait mesuré
  const l = liens.delier(a, b);
  if (!l) return;
  const notes = apprendre.oublier(a, b);
  const effacer = () => { for (let k = tracees.length - 1; k >= 0; k--) if (liens.relies(tracees[k], a, b)) tracees.splice(k, 1); };
  carteLiens = null; effacer();
  montrerBarreLien('Déliées.', 'Remettre', () => {
    if (!liens.remettre(l)) return;
    for (const e of notes) apprendre.noter(e);
    if (neuf) apprendreDuLien(a, b);
    carteLiens = null; tracer(a, b);
    montrerMessage('Remises ensemble.', 1500);
  });
}
// Un mot et un bouton, quelques secondes : Défaire, Délier, Remettre. `apres` : ce qui se
// fait si on n'a pas touché le bouton.
const BARRE_DUREE = 6000;
const elBarreLien = document.createElement('div');
elBarreLien.id = 'barre-lien';
elBarreLien.style.cssText = 'position:fixed;left:50%;top:calc(60px + env(safe-area-inset-top));transform:translateX(-50%);z-index:31;display:none;align-items:center;gap:12px;'
  + 'padding:6px 6px 6px 16px;border-radius:24px;border:1px solid rgba(245,210,122,.6);background:rgba(20,20,28,.92);color:#eee;font:15px system-ui,sans-serif;white-space:nowrap;touch-action:none';
elBarreLien.innerHTML = '<span></span><button style="min-height:40px;padding:0 16px;border-radius:20px;border:1px solid #f5d27a;background:transparent;color:#f5d27a;font:inherit"></button>';
document.body.appendChild(elBarreLien);
let barreLien = null;   // { faire, apres, minuterie }
function montrerBarreLien(mot, bouton, faire, apres = null) {
  finirBarreLien();
  elBarreLien.firstChild.textContent = mot; elBarreLien.lastChild.textContent = bouton;
  // des cartes approchées occupent l'écran : la barre prend la place du mot, pour n'en couvrir aucune
  const dedans = document.body.classList.contains('approche');
  if (dedans) document.querySelector('#approche').prepend(elBarreLien); else document.body.appendChild(elBarreLien);
  Object.assign(elBarreLien.style, dedans ? { position: 'static', transform: 'none', padding: '0', border: '0', background: 'none' }
    : { position: 'fixed', transform: 'translateX(-50%)', padding: '6px 6px 6px 16px', border: '1px solid rgba(245,210,122,.6)', background: 'rgba(20,20,28,.92)' });
  elBarreLien.style.display = 'flex';
  document.body.classList.toggle('barre-dedans', dedans);
  barreLien = { faire, apres, minuterie: setTimeout(finirBarreLien, BARRE_DUREE) };
}
function finirBarreLien(defait = false) {
  const b = barreLien;
  if (!b) return;
  clearTimeout(b.minuterie); barreLien = null;
  elBarreLien.style.display = 'none';
  document.body.classList.remove('barre-dedans');
  if (defait !== true && b.apres) b.apres();
}
elBarreLien.lastChild.addEventListener('click', () => { const b = barreLien; if (!b) return; finirBarreLien(true); b.faire(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) finirBarreLien(); });
function eclat(i) {
  const r = rectEcran(i);
  if (!r) return;
  const d = document.createElement('div');
  d.style.cssText = `position:fixed;left:${r.x - 6}px;top:${r.y - 6}px;width:${r.w + 12}px;height:${r.h + 12}px;z-index:29;pointer-events:none;`
    + 'border-radius:8px;border:2px solid #f5d27a;box-shadow:0 0 24px 6px rgba(245,210,122,.7);transition:opacity .9s ease-out, transform .9s ease-out';
  document.body.appendChild(d);
  requestAnimationFrame(() => requestAnimationFrame(() => { d.style.opacity = '0'; d.style.transform = 'scale(1.15)'; }));
  setTimeout(() => d.remove(), 1000);
}
// Voir les liens (Perig, 15 déc. : « la priorité maintenant c'est que nous soyons capables
// de voir les liens ») : sur chaque carte assez grande à l'écran, un point doré par lien
// (la fleur qui montre ses pétales, pas son cœur rose : une étoile), en haut à droite.
// Le toucher : on vole vers l'autre bout, qui s'éclaire.
let carteLiens = null;   // lien d'une carte → les autres bouts { lien, i } (refait quand un lien naît)
const points = [];
const POINTS_MAX = 6;
// Un bouton de fleur (Perig, 15 déc.) : pas une fleur, un bouton, un petit objet rond et
// luisant, dont la taille suit celle de la carte à l'écran, strictement : très loin en z,
// il n'est pas plus important que la carte. Plus petit que 3 px, il n'existe plus.
// Perig, 15 déc. au soir : le bouton a la taille de la fleur qu'il deviendra, plus petite qu'un
// caractère (la fleur d'un lemme fait la moitié du texte : 7,5 px dans une fenêtre de 640) ; de
// loin on ne le voit pas, et c'est normal : les lignes montreront les liens de loin. Dès qu'on le
// voit, un rond invisible de 26 px autour permet de le toucher.
const BOUTON_DIAM = 0.5 * TAILLE / H_FEN, BOUTON_VU = 1.5, BOUTON_TOUCHE = 3, BOUTON_PRISE = 26;   // la bille est une part de la carte, sans plafond : elle grandit et rapetisse avec elle
function indexDe(b) {
  if (!(S[b.i] && S[b.i].lien === b.lien)) b.i = S.findIndex(x => x.lien === b.lien);
  return b.i;
}
// le point du bord d'un rectangle (agrandi de m) dans la direction (dx, dy) depuis son centre
function bord(r, dx, dy, m) {
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2, hw = r.w / 2 + m, hh = r.h / 2 + m;
  const n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n;
  const t = Math.min(Math.abs(ux) > 1e-6 ? hw / Math.abs(ux) : Infinity, Math.abs(uy) > 1e-6 ? hh / Math.abs(uy) : Infinity);
  return { x: cx + ux * t, y: cy + uy * t };
}
// Les lignes de constellation (Perig, 15 déc.) : on touche un bouton, on vole vers l'autre
// bout, et la ligne reste. On en trace une après l'autre en allant de lien en lien.
// Elles s'effacent d'un double toucher dans le vide.
const elConst = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
elConst.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:24;pointer-events:none';
document.body.appendChild(elConst);
const tracees = [];   // [{ a, b }] : les liens (S[i].lien) dont la ligne est tracée
const lignesConst = [];    // les <line>, une par trace
function tracer(a, b) {
  const t = tracees.find(t => (t.a === a && t.b === b) || (t.a === b && t.b === a));
  if (t) { delete t.survol; return; }   // tracée le temps d'un survol de Flora : elle reste, maintenant
  tracees.push({ a, b });
}
function effacerConstellation() { tracees.length = 0; lignesGroupe = null; }
// Bouger une carte liée montre les lignes de son groupe, et de lui seul (Perig, 22 déc. :
// « forcément quand on bouge un membre d'un groupe […] juste les lignes de ce groupe ») ; tout
// posé, elles restent un instant puis s'estompent, ou s'en vont dès qu'on touche ailleurs. À part
// des lignes tracées, qui ne changent pas.
let lignesGroupe = null;   // { g, paires: [{ a, b }], t: dernier mouvement, vite: touché ailleurs à }
const LIGNES_RESTENT = 1200, LIGNES_ESTOMPE = 1500, LIGNES_VITE = 250;   // millisecondes
function montrerGroupe(g) {   // g : ce qu'on déplace (debutGlisseX)
  const t = performance.now();
  if (lignesGroupe && lignesGroupe.g === g) { lignesGroupe.t = t; return; }
  const paires = elastique.liensDuGroupe([g.i, ...(g.orig ? g.orig.keys() : [])].map(i => S[i].lien), liens.lire());
  lignesGroupe = paires.length ? { g, paires, t, vite: 0 } : null;
}
function estomperGroupe() { if (lignesGroupe && !lignesGroupe.vite) lignesGroupe.vite = performance.now(); }
function forceGroupe() {   // de 1 (pleines) à 0 (parties)
  const l = lignesGroupe;
  if (!l) return 0;
  const t = performance.now();
  // tant qu'on tient la carte, ou que les autres finissent de se poser
  if ((geste && geste.glisseX === l.g) || prise.g === l.g || detente || glisse) l.t = t;
  let f = Math.min(1, 1 - (t - l.t - LIGNES_RESTENT) / LIGNES_ESTOMPE);
  if (l.vite) f = Math.min(f, 1 - (t - l.vite) / LIGNES_VITE);
  if (f <= 0) { lignesGroupe = null; return 0; }
  return f;
}
// Flora passe sur une carte (Perig, 20 déc. : « les liens, et les liens des liens, d'une carte
// apparaissent quand Flora passe sur une carte ») : leurs lignes, le temps qu'elle y reste ;
// celles tracées pour de bon restent.
let survolLiens = -1;
function survolerLiens(i) {
  if (i === survolLiens) return;
  survolLiens = i;
  for (let k = tracees.length - 1; k >= 0; k--) if (tracees[k].survol) tracees.splice(k, 1);
  if (i < 0 || !S[i]) return;
  const tous = liens.lire(), voisins = new Map();
  for (const l of tous) for (const [x, y] of [[l.a, l.b], [l.b, l.a]]) { if (!voisins.has(x)) voisins.set(x, []); voisins.get(x).push(y); }
  const depart = S[i].lien, vus = new Set([depart]);
  let bord = [depart];
  for (let pas = 0; pas < 2; pas++) {   // les liens, et les liens des liens
    const suivant = [];
    for (const x of bord) for (const y of voisins.get(x) || []) {
      if (!tracees.some(t => (t.a === x && t.b === y) || (t.a === y && t.b === x))) tracees.push({ a: x, b: y, survol: true });
      if (!vus.has(y)) { vus.add(y); suivant.push(y); }
    }
    bord = suivant;
  }
}
// lien d'une carte → son indice, refait quand l'espace change (toutes les lignes à chaque image :
// « montre-moi tous les liens » peut en tracer des centaines)
let indiceLiens = null, indicesLiensPour = null, indicesLiensN = -1;
function indiceDuLien(lien) {
  if (indicesLiensPour !== S || indicesLiensN !== S.length) { indiceLiens = new Map(S.map((s, i) => [s.lien, i])); indicesLiensPour = S; indicesLiensN = S.length; }
  const i = indiceLiens.get(lien);
  return i === undefined ? -1 : i;
}
function peindreConstellation() {
  const force = forceGroupe();
  let aPeindre = tracees;
  if (force) {   // sans repasser sur une ligne déjà tracée
    const deja = new Set(tracees.flatMap(t => [t.a + '\n' + t.b, t.b + '\n' + t.a]));
    aPeindre = tracees.concat(lignesGroupe.paires.filter(p => !deja.has(p.a + '\n' + p.b)));
  }
  while (lignesConst.length < aPeindre.length) {
    const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    l.setAttribute('stroke', '#f5d27a'); l.setAttribute('stroke-width', '1.5'); l.setAttribute('stroke-linecap', 'round');
    l.style.filter = 'drop-shadow(0 0 3px rgba(245,210,122,.9))';
    elConst.appendChild(l); lignesConst.push(l);
  }
  lignesConst.forEach((l, k) => {
    const t = aPeindre[k];
    let ok = false;
    if (t) {
      const ia = indiceDuLien(t.a), ib = indiceDuLien(t.b);
      const ra = ia >= 0 ? rectEcran(ia) : null, rb = ib >= 0 ? rectEcran(ib) : null;
      if (ra && rb) {
        const dx = rb.x + rb.w / 2 - (ra.x + ra.w / 2), dy = rb.y + rb.h / 2 - (ra.y + ra.h / 2);
        const p = bord(ra, dx, dy, 3), q = bord(rb, -dx, -dy, 3);
        // si les cartes se touchent ou se recouvrent, pas de ligne à tracer
        if ((q.x - p.x) * dx + (q.y - p.y) * dy > 0) {
          l.setAttribute('x1', p.x); l.setAttribute('y1', p.y); l.setAttribute('x2', q.x); l.setAttribute('y2', q.y); ok = true;
        }
      }
    }
    styler(l, 'opacity', k < tracees.length ? '1' : force.toFixed(2));
    styler(l, 'display', ok ? '' : 'none');
  });
}
function suivreLiens() {
  if (!carteLiens) {
    carteLiens = new Map();
    for (const l of liens.lire()) for (const [x, y] of [[l.a, l.b], [l.b, l.a]]) {
      if (!carteLiens.has(x)) carteLiens.set(x, []);
      carteLiens.get(x).push({ lien: y, i: -1 });
    }
  }
  let k = 0;
  if (carteLiens.size) for (let v = 0; v < visibles.n; v++) {
    const autres = carteLiens.get(S[visibles.i[v]].lien);
    if (!autres) continue;
    // mesurée à chaque image, comme on la dessine (Perig, 15 déc. : la bille changeait de taille
    // par paliers) : le balayage, lui, garde ses rectangles tant que la vue semble immobile
    const r = rectEcran(visibles.i[v]);
    if (!r || traversee(r)) continue;
    const diam = r.h * BOUTON_DIAM;
    if (diam < BOUTON_VU) continue;
    const touche = diam >= BOUTON_TOUCHE, prise = touche ? Math.max(diam, BOUTON_PRISE) : diam;
    for (let j = 0; j < Math.min(autres.length, POINTS_MAX); j++, k++) {
      if (!points[k]) {
        const d = document.createElement('div');
        d.style.cssText = 'position:fixed;left:0;top:0;display:none;align-items:center;justify-content:center;z-index:25;touch-action:none;user-select:none';
        d._display = 'none';
        d.innerHTML = '<div style="border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff8d8 0,#f5d27a 45%,#c9972e 100%);'
          + 'box-shadow:0 0 6px rgba(245,210,122,.85),0 0 1px #000"></div>';
        d._bille = d.firstChild;
        // posée sur sa carte : si un autre doigt touche une autre carte, celui-ci compte pour la carte
        d.addEventListener('pointerdown', e => {
          e.preventDefault(); e.stopPropagation();
          if (doigts.size) { poserDoigt(e); return; }
          surTexte.set(e.pointerId, { e, x: e.clientX, y: e.clientY });
          if (surTexte.size > 1) confierDoigts();
        });
        d.addEventListener('pointercancel', e => surTexte.delete(e.pointerId));
        d.addEventListener('pointerup', e => {
          e.preventDefault(); e.stopPropagation();
          if (!surTexte.delete(e.pointerId)) return;
          const i = indexDe(d._vers);
          if (i < 0) { montrerMessage('L\'autre bout n\'est pas dans la carte.', 2000); return; }
          if (navigator.vibrate) navigator.vibrate(12);
          tracer(d._de, d._vers.lien);
          volerVers(cadrerSpica(i)).then(() => eclat(i));
        });
        document.body.appendChild(d); points.push(d);
      }
      const d = points[k], b = autres[j];
      d._vers = b; d._de = S[visibles.i[v]].lien;
      styler(d, 'display', 'flex');
      styler(d, 'pointerEvents', touche ? 'auto' : 'none');
      styler(d, 'width', prise.toFixed(1) + 'px'); styler(d, 'height', prise.toFixed(1) + 'px');
      styler(d._bille, 'width', diam.toFixed(1) + 'px'); styler(d._bille, 'height', diam.toFixed(1) + 'px');
      // la boussole : posé sur le bord de la carte, dans la direction de l'autre bout
      const ro = indexDe(b) >= 0 ? rectEcran(b.i) : null;
      let dx = 0, dy = -1;
      if (ro) { dx = ro.x + ro.w / 2 - (r.x + r.w / 2); dy = ro.y + ro.h / 2 - (r.y + r.h / 2); }
      const { x: cx, y: cy } = bord(r, dx, dy, diam * 0.6);
      styler(d, 'transform', `translate(${(cx - prise / 2).toFixed(1)}px,${(cy - prise / 2).toFixed(1)}px)`);
    }
  }
  for (; k < points.length; k++) styler(points[k], 'display', 'none');
  peindreConstellation();
}
// Double toucher dans le vide : les lignes de constellation s'effacent.
let dernierToucher = null;
function doubleToucherVide(px, py) {
  const maintenant = performance.now();
  const double = dernierToucher && maintenant - dernierToucher.t < 450 && Math.hypot(px - dernierToucher.x, py - dernierToucher.y) < 40;
  dernierToucher = double ? null : { t: maintenant, x: px, y: py };
  if (!double || !tracees.length) return;
  for (let k = 0; k < visibles.n; k++) {
    const r = visibles.rects[k];
    if (!traversee(r) && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return;
  }
  effacerConstellation();
}

// ─── Déplacer une carte en X, à la main (Perig, 9 déc.) ──────────────────
// Saisie (appui long), elle suit le doigt de côté, exactement ; son heure ne bouge pas.
// Lâchée, elle reste où on la lâche (gardée dans le téléphone, en écart à sa place, pour
// qu'elle suive le reste) ; lâchée dans le couloir de sa place par le sens, elle y
// reprend sa place et redevient placée par le sens. Il y avait un aimant (retenue près
// de sa place, puis détachée) ; Perig, 13 déc. : « c'était juste une mauvaise idée ».
const chezElle = g => Math.abs(g.brut - g.maison) < L * 1.12 / 2;   // dans le couloir de sa place
let dernierGlisseX = null;   // pour les essais
function debutGlisseX(i) {
  const s = S[i], libre = !(s.lien in mainsX);
  const g = { i, maison: libre ? s.xDroit : s.xMaison, x0: s.xDroit, brut: s.xDroit, aff: s.x, attachee: libre };
  if (selection && selection.has(i)) {   // tout ce qui est relié et entouré : une simple translation (Perig, 17 déc.)
    g.selection = true; g.attachee = false;
    g.orig = new Map([...selection].map(m => [m, S[m].xDroit]));
    return g;
  }
  if (modeDeplace === 'bloc' && tirees && tirees.size) {   // tout le maillage d'un bloc : une translation, comme la sélection
    g.selection = true; g.bloc = true; g.attachee = false;
    g.orig = new Map([[i, s.xDroit], ...[...tirees.keys()].map(m => [m, S[m].xDroit])]);
    return g;
  }
  if (modeDeplace === 'liens' && tirees && tirees.size) {   // avec ses liens : chacune suit sa part, au bout d'un ressort
    g.elast = new Map([...tirees].map(([m, p]) => [m, { p, x0: S[m].xDroit }]));
    arreterDetente();
    detente = { cartes: new Map([...g.elast].map(([m, e]) => [m, { x: e.x0, v: 0, cible: e.x0 }])), g, debut: performance.now() };
  }
  if (modeDeplace === 'groupe' && s.groupeX !== undefined) {   // tout le groupe : chacune garde son écart à celle qu'on tient
    g.groupe = s.groupeX; g.attachee = false;
    g.orig = new Map(S.filter(x => x.groupeX === s.groupeX).map(x => [x.i, x.xDroit]));
  }
  return g;
}
function appliquerGlisseX(g) {
  montrerGroupe(g);
  if (g.groupe !== undefined || g.selection) { const dx = g.brut - g.x0; for (const [m, x] of g.orig) placerX(m, x + dx); }
  else placerX(g.i, g.brut);
  if (g.elast && detente && detente.g === g) { const dx = g.brut - g.x0; for (const [m, e] of g.elast) detente.cartes.get(m).cible = e.x0 + e.p * dx; }
}
function remettreGlisseX(g) {   // ce qui a glissé revient d'où il est parti
  if (g.groupe !== undefined || g.selection) for (const [m, x] of g.orig) placerX(m, x);
  else placerX(g.i, g.x0);
  if (g.elast) { if (detente && detente.g === g) detente = null; for (const [m, e] of g.elast) placerX(m, e.x0); }
}
// Le maillage au bout de ses ressorts (les liens élastiques, 21 déc.) : pendant qu'on tire,
// chaque carte reliée court vers sa part du chemin ; lâchée, vers sa nouvelle place, en
// dépassant un peu (le petit rebond), puis s'y pose. Y ne bouge jamais (placerX).
let detente = null;   // { cartes: Map indice → { x, v, cible }, g, debut }
let derniereDetente = null;   // pour les essais
function avancerDetente(dt) {
  if (!detente) return;
  const ech = L * 1.12;
  let calme = !detente.g || detente.g.lache;
  for (const [m, e] of detente.cartes) {
    elastique.pas(e, e.cible, Math.min(dt, 0.05));
    if (!elastique.repos(e, e.cible, ech)) calme = false;
    placerX(m, e.x);
  }
  if (calme || (detente.g && detente.g.lache && performance.now() - detente.debut > 4000)) arreterDetente();
}
function arreterDetente() {   // chacune exactement à sa place
  if (!detente) return;
  const d = detente;
  detente = null;
  for (const [m, e] of d.cartes) placerX(m, e.cible);
}
function placerX(i, xd) {   // la carte à cet x (avant les plis), sur son heure
  const s = S[i];
  s.xDroit = xd;
  plierUne(s, plisEnY(), plisEnX());
  poserMobile(i, s.x, s.y, s.z, s.echelle);
  X_GAUCHE = Math.min(X_GAUCHE, s.x - 2); X_DROITE = Math.max(X_DROITE, s.x + 2);
  aIncl.array[i] = s.incl || 0; aInclX.array[i] = s.inclX || 0;
  envoyerPart(aIncl, i, 1); envoyerPart(aInclX, i, 1);
  derniereVue = '';
}
function suivreGlisseX(g, dxp, dyp) {
  const s = S[g.i], w = ecranVersEspace(g.i, dxp, dyp);
  if (!w) return;
  g.aff += w.x;   // le doigt, à l'écran (après les plis) ; seul X compte
  g.brut = deplier(plisEnX(), s.yDroit, g.aff);
  appliquerGlisseX(g);
}
// Le doigt tenu au bord de l'écran : la vue défile et la carte avec elle, pour
// l'emmener plus loin que l'écran (de près, un couloir peut faire tout l'écran).
const BORD_GLISSE = 56;   // pixels
function defilerBord(dt) {
  if (!geste || !geste.glisseX || doigts.size !== 1) return;
  const d = doigts.values().next().value;
  const k = d.x < BORD_GLISSE ? -(BORD_GLISSE - d.x) / BORD_GLISSE : d.x > innerWidth - BORD_GLISSE ? (d.x - innerWidth + BORD_GLISSE) / BORD_GLISSE : 0;
  if (!k) return;
  const g = geste.glisseX, avant = S[g.i].x, r = rectEcran(g.i);
  // au plus vite : 600 pixels ou deux couloirs et demi par seconde (de près, un couloir est grand)
  const vite = Math.max(600, r ? 2.5 * r.w * 1.12 * ex : 0);
  suivreGlisseX(g, Math.max(-1, Math.min(1, k)) * vite * dt, 0);
  vue.x += S[g.i].x - avant;   // la carte reste sous le doigt
  vitesse.x = vitesse.y = 0;
}
function finirGlisseX(g) {
  const s = S[g.i], PAS = L * 1.12, avant = mainsX[s.lien];
  if (g.brut === g.x0) { if (g.elast) remettreGlisseX(g); return; }   // elle n'a pas bougé
  if (g.selection) { finirGlisseSelection(g); return; }
  if (g.elast) { finirGlisseElastique(g); return; }
  if (g.groupe !== undefined) { finirGlisseGroupe(g); return; }
  g.attachee = chezElle(g);
  dernierGlisseX = { i: g.i, attachee: g.attachee, couloirs: (g.brut - g.maison) / PAS };
  if (g.attachee) {
    if (!avant) { placerX(g.i, g.maison); return; }   // revenue à sa place : rien d'autre ne change
    delete mainsX[s.lien];
    montrerMessage(s.conv ? 'Revenue à sa place : placée de nouveau par le sens.' : 'Revenue à sa place.', 2200);
  } else {
    const decal = Math.round(s.xDroit / PAS) + MILIEU - s.centreX;
    const m = { c: decal };
    if (s.conv && bilanX && bilanX.parUnite) m.s = +(decal / bilanX.parUnite).toFixed(4);
    mainsX[s.lien] = m;
  }
  garderMainsX();
  reposerX();   // posée comme elle le sera à la prochaine ouverture ; ses voisines s'écartent s'il le faut
}
// le maillage lâché : la carte tenue reste où on la lâche ; chaque carte reliée garde sa part du
// chemin, arrondie au couloir (à la main, comme une carte déplacée seule) ; puis tout se pose,
// les reliées au bout de leurs ressorts
function finirGlisseElastique(g) {
  const PAS = L * 1.12, dx = g.brut - g.x0;
  const ecrire = (s, xd) => {
    const decal = Math.round(xd / PAS) + MILIEU - s.centreX, m = { c: decal };
    if (s.conv && bilanX && bilanX.parUnite) m.s = +(decal / bilanX.parUnite).toFixed(4);
    mainsX[s.lien] = m;
  };
  const sa = S[g.i];
  g.attachee = chezElle(g);
  if (g.attachee) delete mainsX[sa.lien]; else ecrire(sa, g.brut);
  let n = 0;
  for (const [m, e] of g.elast) {
    const s = S[m], d = Math.round(e.p * dx / PAS);
    if (!d) continue;   // moins d'un demi-couloir : elle reste
    ecrire(s, e.x0 + e.p * dx); n++;
  }
  dernierGlisseX = { i: g.i, attachee: g.attachee, couloirs: dx / PAS, elastique: n };
  garderMainsX();
  // où chacune en est (pendant qu'on tirait), avant que tout se repose
  const ou = new Map(detente && detente.g === g ? [...detente.cartes].map(([m, e]) => [m, { x: e.x, v: e.v }]) : []);
  detente = null;
  reposerX();
  const cartes = new Map();
  for (const [m] of g.elast) {
    const o = ou.get(m) || { x: S[m].xDroit, v: 0 }, cible = S[m].xDroit;
    cartes.set(m, { x: o.x, v: o.v, cible });
    placerX(m, o.x);
  }
  g.lache = true;
  detente = { cartes, g, debut: performance.now() };
  derniereDetente = { cartes: g.elast.size, deplacees: n };
  if (n) montrerMessage(`${f0(n)} carte${n > 1 ? 's' : ''} reliée${n > 1 ? 's' : ''} ${n > 1 ? 'ont' : 'a'} suivi.`, 1800);
}
// le groupe lâché : il garde ce couloir (placeX) ; l'ordre suit les places ; les autres s'écartent en glissant
function finirGlisseGroupe(g) {
  const PAS = L * 1.12, dl = Math.round((g.brut - g.x0) / PAS);
  const G = lireGroupesAmas(), gr = G.groupes.find(x => x.id === g.groupe), avant = couloirsGroupesX.get(g.groupe);
  dernierGlisseX = { i: g.i, groupe: g.groupe, couloirs: dl };
  if (!dl || !gr || avant === undefined) { remettreGlisseX(g); return; }
  const places = new Map(couloirsGroupesX);
  places.set(g.groupe, avant + dl);
  gr.placeX = avant + dl;
  G.ordreX = [...places.keys()].sort((a, b) => places.get(a) - places.get(b) || (a === g.groupe ? -1 : 1));
  if (!ecrireGroupesAmas(G)) { remettreGlisseX(g); montrerMessage('Je n\'ai pas pu le garder dans le téléphone.', 2500); return; }
  glisserVersPlaces();
  montrerMessage(`« ${gr.nom} » posé ici.`, 2200);
}
function relacher() {
  saisie = -1;
  modeDeplace = 'seule'; modesSaisie = ['seule']; tirees = null; elModeGroupe.style.display = 'none'; elEffacerSaisie.style.display = 'none';
  elSaisie.style.display = 'none';
  elConsigne.style.display = 'none';
  if (selection) { elConsigne.textContent = CONSIGNE_SELECTION; elConsigne.style.display = 'block'; }   // la sélection continue
  garderProfondeurs();
}
function rectEcran(i) {   // rectangle d'une spica à l'écran, en pixels CSS
  const sp = S[i];
  projete.set(sp.x * ex, sp.y, sp.z).applyMatrix4(camera.matrixWorldInverse);
  if (projete.z >= 0) return null;
  const hpx = H * sp.echelle * camera.projectionMatrix.elements[5] * 0.5 * innerHeight / -projete.z;
  const e = versEcran(sp.x * ex, sp.y, sp.z);
  return { x: e.x - hpx * L / H / 2, y: e.y - hpx / 2, w: hpx * L / H, h: hpx };
}
// Pendant le regard, vues de loin, l'appelante et les sœurs ne sont que des points :
// un anneau doré sur chacune, pour les suivre des yeux (l'appelante, plein ; les sœurs, fin).
const anneaux = [];
// on n'écrit dans le style que ce qui change (mesure de Perig, 7 déc. : écrire chaque
// image coûtait ~0,25 ms, même quand rien ne bougeait)
function styler(d, cle, val) { if (d['_' + cle] !== val) { d['_' + cle] = val; d.style[cle] = val; } }
function suivreAnneaux() {
  const liste = regard.actif && appel ? [appel.i, ...[...ballet.indices()].filter(i => i !== appel.i)] : [];
  if (!liste.length && !anneaux.vus) return;
  while (anneaux.length < liste.length) {
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;border-radius:50%;z-index:4;display:none;box-shadow:0 0 14px rgba(255,200,100,0.55)';
    d._display = 'none';
    document.body.appendChild(d); anneaux.push(d);
  }
  anneaux.vus = 0;
  anneaux.forEach((d, k) => {
    const r = k < liste.length ? rectEcran(liste[k]) : null;
    if (!r || r.h > 90) { styler(d, 'display', 'none'); return; }   // assez grande pour se voir seule
    anneaux.vus++;
    const diam = Math.round(Math.max(22, Math.hypot(r.w, r.h) * 1.15));
    styler(d, 'display', 'block');
    styler(d, 'border', (k ? '1.5px' : '2.5px') + ' solid rgba(255,214,120,' + (k ? 0.8 : 0.95) + ')');
    styler(d, 'width', diam + 'px'); styler(d, 'height', diam + 'px');
    styler(d, 'transform', `translate(${(r.x + r.w / 2 - diam / 2).toFixed(1)}px,${(r.y + r.h / 2 - diam / 2).toFixed(1)}px)`);
  });
}
function suivreSaisie() {
  if (saisie < 0) return;
  const r = rectEcran(saisie);
  if (!r) { elSaisie.style.display = 'none'; return; }
  elSaisie.style.display = 'block';
  elSaisie.style.transform = `translate(${r.x - 4}px, ${r.y - 4}px)`;
  elSaisie.style.width = r.w + 8 + 'px'; elSaisie.style.height = r.h + 8 + 'px';
}
function sousLeDoigt(px, py, rayon = 44) {
  let meilleur = -1, taille = 0;
  for (let k = 0; k < visibles.n; k++) {
    const r = visibles.rects[k];
    if (traversee(r)) continue;
    if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h && r.h > taille) { taille = r.h; meilleur = visibles.i[k]; }
  }
  return meilleur >= 0 ? meilleur : plusProche(px, py, rayon);
}

// Les doigts posés sur le texte d'une page vivante (Perig, 16 déc. au soir : « il faudrait que le
// zoom in fonctionne quand on a les doigts sur une carte si on veut passer derrière elle ») :
// le texte les garde le temps de voir ce qu'ils font. Un toucher, un appui long (choisir
// le texte), un lien : au texte. Un second doigt, ou un glissé que le texte ne fait pas
// défiler : tout le geste passe à l'espace, comme si la carte n'était pas là.
const surTexte = new Map();   // pointerId → { e, x, y }
function confierDoigts() { const l = [...surTexte.values()]; surTexte.clear(); for (const t of l) poserDoigt(t.e); }
elPage.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' || !e.target.closest?.('.legende')) return;
  if (doigts.size) { poserDoigt(e); return; }   // un doigt est déjà sur l'espace : celui-ci le rejoint
  surTexte.set(e.pointerId, { e, x: e.clientX, y: e.clientY });
  if (surTexte.size > 1) confierDoigts();
});
elPage.addEventListener('pointermove', e => {
  const t = surTexte.get(e.pointerId);
  if (!t) return;
  const dx = e.clientX - t.x, dy = e.clientY - t.y;
  if (Math.hypot(dx, dy) < 10) return;
  // un texte trop long pour la carte garde le glissé vertical : il défile
  const lg = e.target.closest?.('.legende');
  if (lg && lg.style.touchAction === 'pan-y' && Math.abs(dy) > Math.abs(dx)) { surTexte.delete(e.pointerId); return; }
  confierDoigts();
});
const lacher = e => surTexte.delete(e.pointerId);
// Une fenêtre en lecture prend ses doigts : posé là sans glisser, un doigt attend aussi ; un
// second posé ailleurs les amène tous les deux à l'espace (deux cartes à lier).
function ecouterLecture(f) {
  f.el.addEventListener('pointerdown', e => { if (!surTexte.size && !doigts.size) surTexte.set(e.pointerId, { e, x: e.clientX, y: e.clientY }); });
  f.el.addEventListener('pointermove', e => { const t = surTexte.get(e.pointerId); if (t && Math.hypot(e.clientX - t.x, e.clientY - t.y) > PAIRE_BOUGE) surTexte.delete(e.pointerId); });
  f.el.addEventListener('pointerup', lacher); f.el.addEventListener('pointercancel', lacher);
}
elPage.addEventListener('pointerup', lacher); elPage.addEventListener('pointercancel', lacher);

el.addEventListener('pointerdown', e => poserDoigt(e));
function poserDoigt(e) {
  if (surTexte.size) confierDoigts();   // un doigt attendait sur le texte : les deux vont à l'espace
  try { el.setPointerCapture(e.pointerId); } catch (_) { /* le navigateur a déjà pris ce doigt */ }
  doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  // pendant le vol de Flora, les doigts de l'autre main règlent la hauteur du vol (le manche
  // à balai) : rien d'autre (ni arrêter l'arc, ni saisir, ni plier, ni toucher)
  if (mancheABalai()) { clearTimeout(appuiLong); oublierPaire(); deux = null; geste = null; return; }
  arreterParcours();
  regarderDevant(performance.now() / 1000);
  if (vol && vol.fin) vol.fin();
  vol = null; vitesse.x = vitesse.y = 0;
  clearTimeout(appuiLong);
  // un doigt posé hors d'une fenêtre en lecture (elle prend les siens) : on en sort
  for (const f of fenetres.values()) if (f.enLecture()) f.lire(false);
  // le premier doigt est-il encore où il s'est posé (à vol d'oiseau : il tremble) ? Même s'il a
  // attendu assez pour saisir sa carte ou ouvrir la lecture : c'est qu'il attendait l'autre.
  if (doigts.size === 1) premierDoigt = { id: e.pointerId, x: e.clientX, y: e.clientY };
  const q1 = doigts.size === 2 && premierDoigt && doigts.get(premierDoigt.id);
  const pose = !!q1 && !(geste && geste.deplacee) && Math.hypot(q1.x - premierDoigt.x, q1.y - premierDoigt.y) < PAIRE_BOUGE;
  if (doigts.size === 1) {
    geste = { debut: performance.now(), x: e.clientX, y: e.clientY, bouge: 0, dernier: performance.now() };
    tenir(carteATenir(e.clientX, e.clientY));
    // un doigt posé sur une fenêtre à roulette : il la fait défiler
    const f = fenetreSous(e.clientX, e.clientY);
    // une sœur venue, tenue par son en-tête : on la déplace (Perig, 7 déc. : c'est à la
    // personne de placer les choses), ou on la lance vers chez elle pour la renvoyer
    const tire = f && appel && f.i !== appel.i && ballet.bouge(f.i) && f.teteSous(e.clientX, e.clientY);
    // pendant la revue des amas, une carte venue (pas une fenêtre) se tient n'importe où
    const iRevue = !f && appel && appel.revue ? sousLeDoigt(e.clientX, e.clientY) : -1;
    const tireCarte = iRevue >= 0 && iRevue !== appel.i && ballet.bouge(iRevue);
    if (tire) { geste.tire = { i: f.i, vx: 0, vy: 0 }; ballet.tenir(f.i, S[f.i].x, S[f.i].y, performance.now() / 1000); }
    else if (tireCarte) { geste.tire = { i: iRevue, vx: 0, vy: 0 }; ballet.tenir(iRevue, S[iRevue].x, S[iRevue].y, performance.now() / 1000); }
    else if (f) { geste.fenetre = f; f.debutGlisse(e.clientY); }
    // un appui long sur une fenêtre : la lecture (elle prend les doigts, le texte se sélectionne)
    if (f && !tire) appuiLong = setTimeout(() => {
      if (!geste || geste.bouge > 10 || doigts.size !== 1 || geste.fenetre !== f) return;
      // par son en-tête, comme une sœur en visite (pratique de l'éphémère) : chez elle,
      // on la saisit pour la déplacer en X (son heure ne bouge pas)
      if (saisie !== f.i && !ballet.bouge(f.i) && f.teteSous(geste.x, geste.y)) {
        f.finGlisse(); geste.fenetre = null;
        if (saisie >= 0) relacher();
        saisir(f.i); geste.glisseX = debutGlisseX(f.i);
        return;
      }
      f.finGlisse(); f.lire(true); geste = null;
      montrerMessage('Lecture : appui long sur le texte pour le sélectionner. Toucher hors de la fenêtre pour revenir.', 3500);
    }, 450);
    if (N && !f && !tireCarte) appuiLong = setTimeout(() => {
      if (!geste || geste.bouge > 10 || doigts.size !== 1) return;
      const i = sousLeDoigt(geste.x, geste.y);
      if (i >= 0 && i !== saisie) { if (saisie >= 0) relacher(); saisir(i); geste.glisseX = debutGlisseX(i); }   // sans lever le doigt : glisser de côté
    }, 450);
    // la carte déjà saisie, reprise sous le doigt : elle glisse de nouveau
    if (saisie >= 0 && (f ? f.i === saisie && f.teteSous(e.clientX, e.clientY) : sousLeDoigt(e.clientX, e.clientY) === saisie)) {
      if (f) { f.finGlisse(); geste.fenetre = null; }
      geste.glisseX = debutGlisseX(saisie);
    }
  } else {
    if (geste && geste.fenetre) geste.fenetre.finGlisse();
    if (geste && geste.glisseX) { finirGlisseX(geste.glisseX); elConsigne.textContent = CONSIGNE_SAISIE; }
    geste = null;
    if (doigts.size === 2) tenirEntre(...doigts.values());   // (le premier doigt d'abord)
  }
  // deux doigts : peut-être un toucher de deux cartes, pour les lier
  oublierPaire();
  if (pose && !fiche) commencerPaire();
  cacherAide();
}

// Le cercle de la charge : le second doigt posé fixe le rayon du voisinage.
let charge = null;
const elRayon = document.createElement('div');
elRayon.style.cssText = 'position:fixed;pointer-events:none;border:1.5px solid rgba(255,214,120,0.75);border-radius:50%;box-shadow:0 0 18px rgba(255,200,100,0.35);display:none;z-index:5';
document.body.appendChild(elRayon);
function commencerCharge(p, q) {
  const r0 = rectEcran(saisie);
  if (!r0) return;
  const cx = r0.x + r0.w / 2, cy = r0.y + r0.h / 2;
  // le doigt qui n'est pas sur l'élément donne le rayon
  const dp = Math.hypot(p.x - cx, p.y - cy), dq = Math.hypot(q.x - cx, q.y - cy);
  const rayon = Math.max(30, Math.max(dp, dq));
  const voisins = new Map([[saisie, { prof0: S[saisie].prof, poids: 1 }]]);
  for (let k = 0; k < visibles.n; k++) {
    const i = visibles.i[k], r = visibles.rects[k];
    const dist = Math.hypot(r.x + r.w / 2 - cx, r.y + r.h / 2 - cy);
    if (i !== saisie && dist < rayon) voisins.set(i, { prof0: S[i].prof, poids: 0.5 + 0.5 * Math.cos(Math.PI * dist / rayon) });
  }
  charge = { l0: Math.hypot(p.x - q.x, p.y - q.y), voisins };
  elRayon.style.left = (cx - rayon) + 'px'; elRayon.style.top = (cy - rayon) + 'px';
  elRayon.style.width = elRayon.style.height = 2 * rayon + 'px';
  elRayon.style.display = 'block';
}
function finirCharge() { charge = null; elRayon.style.display = 'none'; }
el.addEventListener('pointermove', e => {
  const d = doigts.get(e.pointerId);
  if (!d) return;
  if (paire && paire.rate) { if (paire.bouge(e) || (deux && deux.mode)) oublierPaire(); }   // (pas deux cartes : tout va comme d'habitude)
  else if (paire) {   // la vue attend : ou bien elle bouge, ou bien on lie, jamais les deux
    if (!paire.bouge(e)) return;
    oublierPaire(); deux = null;   // un doigt a glissé : c'est un pincement, qui part d'ici
    d.x = e.clientX; d.y = e.clientY;
    return;
  }
  if (mancheABalai()) {   // deux doigts : la hauteur du vol ; un seul ne fait rien
    if (doigts.size === 2) {
      const [p, q] = [...doigts.values()];
      const l0 = Math.hypot(p.x - q.x, p.y - q.y);
      d.x = e.clientX; d.y = e.clientY;
      pincerHauteur(l0, Math.hypot(p.x - q.x, p.y - q.y));
    } else { d.x = e.clientX; d.y = e.clientY; }
    return;
  }
  const maintenant = performance.now();
  if (doigts.size === 1 && geste && geste.tire) {
    const t = geste.tire, dxp = e.clientX - d.x, dyp = e.clientY - d.y, sp = S[t.i];
    const w = ecranVersEspace(t.i, dxp, dyp);
    if (w) { ballet.tenir(t.i, sp.x + w.x, sp.y + w.y, maintenant / 1000); poserMobile(t.i, sp.x + w.x, sp.y + w.y, sp.z, sp.echelle); derniereVue = ''; }
    const dt = Math.max(1, maintenant - geste.dernier) / 1000;
    t.vx = t.vx * 0.5 + dxp / dt * 0.5; t.vy = t.vy * 0.5 + dyp / dt * 0.5;
    geste.bouge += Math.hypot(dxp, dyp); geste.dernier = maintenant;
    d.x = e.clientX; d.y = e.clientY;
    return;
  }
  if (doigts.size === 1 && geste && geste.glisseX) {
    suivreGlisseX(geste.glisseX, e.clientX - d.x, e.clientY - d.y);
    if (Math.abs(e.clientX - geste.x) > GLISSE_VRAI) geste.deplacee = true;
    geste.bouge += Math.hypot(e.clientX - d.x, e.clientY - d.y); geste.dernier = maintenant;
    d.x = e.clientX; d.y = e.clientY;
    return;
  }
  if (doigts.size === 1 && geste && geste.fenetre) {
    geste.fenetre.glisse(e.clientY);
    geste.bouge += Math.hypot(e.clientX - d.x, e.clientY - d.y); geste.dernier = maintenant;
    d.x = e.clientX; d.y = e.clientY;
  } else if (doigts.size === 1) {
    prendreEnfin(d.x, d.y);
    const avant = pointDuPlan(d.x, d.y), apres = pointDuPlan(e.clientX, e.clientY);
    if (avant && apres) {
      const dx = (avant.x - apres.x) / ex, dy = avant.y - apres.y;
      vue.x += dx; vue.y += dy;
      const dt = Math.max(1, maintenant - (geste ? geste.dernier : maintenant - 16)) / 1000;
      vitesse.x = vitesse.x * 0.6 + dx / dt * 0.4; vitesse.y = vitesse.y * 0.6 + dy / dt * 0.4;
    }
    if (geste) { geste.bouge += Math.hypot(e.clientX - d.x, e.clientY - d.y); geste.dernier = maintenant; }
    d.x = e.clientX; d.y = e.clientY;
    placerCamera();
  } else if (doigts.size === 2 && saisie >= 0) {
    // La charge : la spica saisie avance ou recule, et ses voisines dans le
    // cercle la suivent en proportion de leur proximité. Seul Z change, tout
    // fait face ; la caméra accompagne l'élément pour qu'il ne passe pas derrière elle.
    const [p, q] = [...doigts.values()];
    if (!charge) commencerCharge(p, q);
    d.x = e.clientX; d.y = e.clientY;
    const l1 = Math.hypot(p.x - q.x, p.y - q.y);
    // l'image suit les doigts : doigts deux fois plus écartés, image deux fois plus grande
    if (charge && charge.l0 > 0 && l1 > 0) {
      const delta = Math.log(l1 / charge.l0) / K_PROF, zAvant = S[saisie].z;
      for (const [i, v] of charge.voisins) reglerProfondeur(i, v.prof0 + delta * v.poids);
      vue.z += S[saisie].z - zAvant;
      placerCamera(); remplirPositions();
    }
  } else if (doigts.size === 2) {
    const [p, q] = [...doigts.values()];
    const m0 = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, l0 = Math.hypot(p.x - q.x, p.y - q.y);
    d.x = e.clientX; d.y = e.clientY;
    const m1 = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, l1 = Math.hypot(p.x - q.x, p.y - q.y);
    // Deux doigts côte à côte qui glissent ensemble vers le haut ou le bas
    // inclinent la vue (comme dans les cartes) ; sinon c'est un pincement.
    if (!deux) deux = { mode: null, m: 0, l: 0 };
    if (!deux.mode) {
      deux.m += m1.y - m0.y; deux.l += l1 - l0;
      if (Math.abs(deux.m) + Math.abs(deux.l) < 14) return;
      const cote = Math.abs(p.y - q.y) < Math.abs(p.x - q.x);
      deux.mode = cote && Math.abs(deux.m) > 2 * Math.abs(deux.l) ? 'incliner' : 'pincer';
    }
    if (deux.mode === 'incliner') {
      vue.incl = Math.min(INCL_MAX, Math.max(0, vue.incl - (m1.y - m0.y) * 0.004));
      boutons.incliner.classList.toggle('actif', vue.incl > 0.01);
      elConsigne.textContent = `Inclinaison : ${Math.round(vue.incl * 180 / Math.PI)}°`;
      elConsigne.style.display = 'block';
      placerCamera();
      return;
    }
    garderPrise(m0.x, m0.y);
    const a = pointDuPlan(m0.x, m0.y), ex0 = ex, dAvant = vue.dist;
    if (l1 > 0 && l0 > 0) vue.dist *= l0 / l1;
    borner(dAvant); placerCamera();
    const b = pointDuPlan(m1.x, m1.y);
    if (a && b) { vue.x += a.x / ex0 - b.x / ex; vue.y += a.y - b.y; }
    placerCamera();
  }
});
function finDoigt(e) {
  if (!doigts.has(e.pointerId)) return;
  doigts.delete(e.pointerId);
  if (envol.fChange) garderHauteurVol();
  if (paire && (e.type === 'pointercancel' || (paire.rate && deux && deux.mode))) oublierPaire();
  if (paire) { if (doigts.size === 0) finirPaire(paire); return; }
  if (charge && doigts.size < 2) finirCharge();
  if (deux && deux.mode === 'incliner') { garderPrefVue(); if (saisie < 0) elConsigne.style.display = 'none'; }
  deux = null;
  clearTimeout(appuiLong);
  if (geste && geste.tire) {
    const t = geste.tire, g = geste;
    geste = null; vitesse.x = vitesse.y = 0;
    if (doigts.size === 0) {
      if (g.bouge < 10 && performance.now() - g.debut < 350) { if (!toucherFenetre(g.x, g.y)) toucher(g.x, g.y); }
      else { if (performance.now() - g.dernier > 120) t.vx = t.vy = 0; lacherSoeur(t); }
    }
    return;
  }
  if (geste && geste.glisseX) {
    const g = geste;
    geste = null; vitesse.x = vitesse.y = 0;
    finirGlisseX(g.glisseX);
    // un toucher bref sur la carte saisie la relâche, comme ailleurs
    if (g.bouge < 10 && performance.now() - g.debut < 350) { relacher(); return; }
    if (g.deplacee) { relacher(); return; }   // déplacée : c'est fini, on peut en prendre une autre
    elConsigne.textContent = CONSIGNE_SAISIE;
    if (doigts.size === 0 && saisie >= 0) garderProfondeurs();
    return;
  }
  if (geste && geste.fenetre) geste.fenetre.finGlisse();
  if (geste && doigts.size === 0) {
    const duree = performance.now() - geste.debut;
    if (geste.bouge < 10 && duree < 350) { estomperGroupe(); if (saisie >= 0) relacher(); else if (!toucherSelection(geste.x, geste.y) && !toucherFenetre(geste.x, geste.y)) { doubleToucherVide(geste.x, geste.y); toucher(geste.x, geste.y); } }
    if (geste.fenetre) { vitesse.x = vitesse.y = 0; geste = null; return; }
    if (performance.now() - geste.dernier > 80) vitesse.x = vitesse.y = 0;
  }
  if (doigts.size > 0) { vitesse.x = vitesse.y = 0; geste = null; }
  if (doigts.size === 1) {   // un des deux doigts est levé : l'autre glisse avec la carte qu'il touche
    const [q] = doigts.values(), i = carteATenir(q.x, q.y, false);
    if (i >= 0) tenir(i);
  }
  if (doigts.size === 0 && saisie >= 0) garderProfondeurs();
}
el.addEventListener('pointerup', finDoigt);
el.addEventListener('pointercancel', finDoigt);
el.addEventListener('wheel', e => {
  e.preventDefault(); vol = null;
  zoomerAutour(e.clientX, e.clientY, Math.exp(e.deltaY * 0.0015));
}, { passive: false });

function cadrerSpica(i, part = 0.8) {
  const s = S[i];
  return { x: s.x, y: s.y, z: s.z, dist: (H * s.echelle / part) / (2 * TAN), incl: 0 };
}

// Régler la profondeur d'une spica : elle avance ou recule sur place, à vue.
function reglerProfondeur(i, prof, garder = true) {
  const sp = S[i];
  sp.prof = Math.min(PROF_MAX - zDefaut, Math.max(PROF_MIN - zDefaut, prof));   // la profondeur vue reste dans ses bornes
  appliquerProfondeur(sp);
  const estImportante = importantes.includes(i);
  if (sp.prof > 0 && !estImportante) importantes.push(i);
  if (sp.prof <= 0 && estImportante) importantes = importantes.filter(k => k !== i);
  aEchelle.array[i] = sp.echelle;
  envoyerPart(aEchelle, i, 1);
  aPos.array[i * 3 + 2] = sp.z;
  zProfond = Math.min(zProfond, sp.z - (sp.dzPli || 0));
  envoyerPart(aPos, i * 3, 3);
  if (garder) { sp.reglee = true; aGarder = true; }
  derniereVue = '';
}
let aGarder = false;
function garderProfondeurs() {
  if (!aGarder) return;
  aGarder = false;
  const gardes = lireProfondeurs();
  for (const sp of S) if (sp.reglee) { if (sp.prof) gardes[sp.lien] = +sp.prof.toFixed(3); else delete gardes[sp.lien]; }
  ecrireProfondeurs(gardes);
}

// Pour l'essai : des profondeurs tirées au hasard, sur une plage continue.
// Environ une spica sur cinq avancée (quelques-unes très en avant), une sur
// six repoussée, les autres à zéro. Celles qu'on a réglées soi-même restent.
function profondeursAuHasard(actif) {
  for (const sp of S) {
    if (sp.reglee) continue;
    const r = Math.random(), u = Math.random();
    sp.prof = !actif ? 0 : r < 0.2 ? 6 * u * u : r < 0.36 ? PROF_MIN * u : 0;   // au plus ×15 au hasard
  }
  appliquerProfondeurs();
  remplirPositions();
  for (const nt of nettes) { nt.i = -1; nt.maille.visible = false; }
  derniereVue = '';
}

function toucher(px, py) {
  // la spica sous le doigt, la plus proche de l'œil si plusieurs
  let meilleur = -1, taille = 0;
  for (let k = 0; k < visibles.n; k++) {
    const r = visibles.rects[k];
    if (traversee(r)) continue;   // en train de se dissoudre : on touche à travers
    if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h && r.h > taille) { taille = r.h; meilleur = visibles.i[k]; }
  }
  if (meilleur >= 0 && taille > 6) { volerVers(cadrerSpica(meilleur)); return; }
  // rien sous le doigt : la spica la plus proche à l'écran, si elle est à
  // moins d'un pouce ; sinon on s'approche de l'endroit touché
  const proche = plusProche(px, py, 44);
  if (proche >= 0) { volerVers(cadrerSpica(proche)); return; }
  const p = pointDuPlan(px, py);
  if (p) volerVers({ x: p.x / ex, y: p.y, dist: vue.dist / 3.5 }, 700);
}
function plusProche(px, py, rayonPx) {
  if (!N) return -1;
  // la tranche de temps sous le doigt, du plan des cartes ordinaires au plus reculé
  const a = pointA(px, py, 0), b = pointA(px, py, zProfond);
  if (!a && !b) return -1;
  const y0 = Math.min(...[a, b].filter(Boolean).map(p => p.y)), y1 = Math.max(...[a, b].filter(Boolean).map(p => p.y));
  const marge = rayonPx * 2 * TAN * Math.max(vue.dist, distAuPlan(zProfond) || 0) / innerHeight + H;
  let meilleur = -1, d2 = rayonPx * rayonPx;
  const essayer = i => {
    const e = versEcran(S[i].x * ex, S[i].y, S[i].z);
    if (!e.devant) return;
    const d = (e.x - px) ** 2 + (e.y - py) ** 2;
    if (d < d2) { d2 = d; meilleur = i; }
  };
  for (const i of importantes) essayer(i);
  const k0 = chercher(y0 - marge), k1 = Math.min(chercher(y1 + marge), k0 + 4000);
  for (let k = k0; k < k1; k++) essayer(ordreY[k]);
  return meilleur;
}

// ─── Ce qui est à l'écran ────────────────────────────────────────────────
const visibles = { n: 0, i: new Int32Array(0), rects: [] };
const mat4 = new THREE.Matrix4();
// La loupe de Flora (loupe.js, dessinerLoupe) : où est la tête, la carte dessous, le
// grossissement voulu et celui de maintenant, la lentille (centre, diamètre, opacité),
// les cartes qu'elle montre { i, h } (h : hauteur dans la lentille), les plus grandes d'abord.
const loupe = { active: false, px: 0, py: 0, sx: 0, sy: 0, i: -1, voulu: null, z: undefined, D: 0, cx: 0, cy: 0, cote: 'dessus', opacite: 0, cartes: [] };
// Flora prend une carte en s'y attardant (choix 3a de Perig, 13 déc.) : la carte en vue (i),
// depuis quand et d'où la tête est immobile, la part de l'anneau remplie (p) ; puis la carte
// portée (g : le glissement en X de « Déplacer une carte à la main »), d'où elle vient (aff0).
const prise = { i: -1, t0: 0, x: 0, y: 0, p: 0, g: null, dx: 0, dy: 0 };
let derniereVue = '';
function balayer(maintenant) {
  const cle = `${vue.x},${vue.y},${vue.z},${vue.dist},${vue.incl},${regard.actif},${regard.fov},${modeTemps},${innerWidth},${innerHeight},${N}`;
  if (cle === derniereVue && imageNo % 15) return;   // vue immobile : on garde le dernier balayage
  derniereVue = cle;
  // De quelle tranche de temps l'écran a-t-il besoin ? Pour les cartes : celle du plan le plus
  // reculé, où le champ est le plus large. Pour les dates : celle du plan des cartes ordinaires
  // (allumées, elles sont sur le plan de la vue). Ni l'une ni l'autre ne dépend de la carte
  // tenue : la toucher ne fait rien apparaître ni disparaître.
  const dRep = temps.actif ? vue.dist : Math.max(0.35, distAuPlan(0) || vue.dist);
  const yRep = vue.y + (dRep - vue.dist) * Math.sin(vue.incl);
  const pxu = innerHeight / 2 / (dRep * TAN);
  const demiA = d => d * TAN * 1.15 + H;
  let yBas, yHaut, yBasRep, yHautRep;
  if (vue.incl < 0.01) {
    const demi = demiA(Math.max(vue.dist, distAuPlan(zProfond) || 0));
    yBas = vue.y - demi; yHaut = vue.y + demi;
    yBasRep = vue.y - demiA(dRep); yHautRep = vue.y + demiA(dRep);
    // la tête tournée vers une sœur au loin : ce que montrent les quatre coins de l'écran,
    // posés sur le plan le plus profond (là où le champ est le plus large) ; avant, tout le
    // temps était examiné à chaque image (mesures de Perig, 7 déc. : 5 ms par image)
    if (regard.actif) {
      let lo = Infinity, hi = -Infinity;
      for (const [px, py] of [[0, 0], [innerWidth, 0], [0, innerHeight], [innerWidth, innerHeight]]) {
        const q = pointA(px, py, PROF_MIN * AVANCE - 1);
        if (!q) { lo = -Infinity; hi = Infinity; break; }
        lo = Math.min(lo, q.y); hi = Math.max(hi, q.y);
      }
      yBas = yBasRep = lo - 2 * H; yHaut = yHautRep = hi + 2 * H;
    }
  } else {
    const tranche = z => {
      const h = pointA(innerWidth / 2, 0, z), b = pointA(innerWidth / 2, innerHeight, z);
      return [b ? b.y - 5 : yRep - dRep, h ? Math.max(h.y, yRep) + 5 : Infinity];   // l'horizon est visible : tout le passé
    };
    [yBasRep, yHautRep] = tranche(temps.actif ? vue.z : 0);
    const [b, h] = tranche(zProfond);
    yBas = Math.min(yBasRep, b); yHaut = Math.max(yHautRep, h);
  }
  // préchargement dans la direction du mouvement
  const vy = vol ? 0 : vitesse.y * 0.5;
  if (vy > 0) { yHaut += vy; yHautRep += vy; } else { yBas += vy; yBasRep += vy; }
  compter('repères', () => dessinerReperes(yBasRep, yHautRep, pxu, yRep));

  visibles.n = 0;
  mesures.enEcran = 0; mesures.manquantes = 0;
  if (!N) return;
  mat4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const m = mat4.elements, p5 = camera.projectionMatrix.elements[5];
  const W = innerWidth, Hh = innerHeight;
  let n = 0;
  const examiner = i => {
    const s = S[i];
    const x = s.x * ex, y = s.y, z = s.z;
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (w <= 0) return;   // derrière l'œil : déjà traversée
    const sx = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w + 1) / 2 * W;
    const sy = (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w) / 2 * Hh;
    const hpx = H * s.echelle * p5 * 0.5 * Hh / w, lpx = hpx * L / H;
    if (sx + lpx / 2 < 0 || sx - lpx / 2 > W || sy + hpx / 2 < 0 || sy - hpx / 2 > Hh) return;
    mesures.enEcran++;
    if (hpx < 1.0 || hpx > 3 * Hh) return;
    if (visibles.i.length <= n) { const t = new Int32Array(n * 2 + 1024); t.set(visibles.i); visibles.i = t; }
    visibles.i[n] = i;
    if (!visibles.rects[n]) visibles.rects[n] = { x: 0, y: 0, w: 0, h: 0 };
    const r = visibles.rects[n];
    r.x = sx - lpx / 2; r.y = sy - hpx / 2; r.w = lpx; r.h = hpx;
    n++;
  };
  for (const i of importantes) if (!ballet.bouge(i)) examiner(i);
  for (const i of ballet.indices()) examiner(i);   // celles qui ont quitté leur place
  // la plus petite spica qu'on prendra la peine de peindre d'après son image
  if (!(H * pxu * 3 < 1.2 && vue.incl < 0.01)) {
    const k0 = chercher(yBas), k1 = chercher(yHaut);
    for (let k = k0; k < k1; k++) { const i = ordreY[k]; if (!(S[i].prof > 0) && !ballet.bouge(i)) examiner(i); }
  } else mesures.enEcran += compterEntre(yBas, yHaut);
  visibles.n = n;
}
function chercher(y) {
  let lo = 0, hi = N;
  while (lo < hi) { const m = (lo + hi) >> 1; if (ys[m] < y) lo = m + 1; else hi = m; }
  return lo;
}
function compterEntre(a, b) { return chercher(b) - chercher(a); }

// File des vignettes : les plus grandes à l'écran d'abord, la planche fine
// pour celles qui dépassent une vingtaine de pixels, la petite pour toutes.
const BUDGET_MS = 5;
const SEUIL_FINE = 22;   // pixels CSS de haut
function servirVignettes(maintenant) {
  const n = visibles.n;
  const attentePetite = [], attenteFine = [];
  let avecPetite = 0, avecFine = 0, voulues = 0;
  for (let k = 0; k < n; k++) {
    const i = visibles.i[k];
    const c0 = petite.caseDe[i];
    if (c0 >= 0) { petite.vueA[c0] = imageNo; avecPetite++; } else attentePetite.push(k);
    if (visibles.rects[k].h >= SEUIL_FINE) {
      voulues++;
      const c1 = fine.caseDe[i];
      if (c1 >= 0) { fine.vueA[c1] = imageNo; avecFine++; } else attenteFine.push(k);
    }
  }
  const parTaille = (a, b) => visibles.rects[b].h - visibles.rects[a].h;
  attenteFine.sort(parTaille); attentePetite.sort(parTaille);
  const debut = performance.now();
  let faitesFine = 0, faitesPetite = 0;
  for (const k of attenteFine) {
    if (performance.now() - debut > BUDGET_MS * 0.6) break;
    const r = peindreTuile(fine, visibles.i[k], maintenant);
    if (r === false) break;
    if (r) faitesFine++;
  }
  for (const k of attentePetite) {
    if (performance.now() - debut > BUDGET_MS) break;
    const r = peindreTuile(petite, visibles.i[k], maintenant);
    if (r === false) break;
    if (r) faitesPetite++;
  }
  mesures.vignettes = avecPetite + faitesPetite;
  mesures.fines = avecFine + faitesFine;
  mesures.finesVoulues = voulues;
  mesures.manquantes = attentePetite.length - faitesPetite;
  mesures.manquantesFines = attenteFine.length - faitesFine;
  mesures.tuilesCompte += faitesPetite + faitesFine;
  if (loupe.cartes.length) servirVignettesLoupe(maintenant);
  envoyerModifs();
}
// Dans la lentille, une carte minuscule à l'écran paraît grande : elle a sa petite image
// (même sous un pixel, où l'écran ne la demande pas) et, assez grande, sa fine.
function servirVignettesLoupe(maintenant) {
  const debut = performance.now();
  for (let k = 0; k < Math.min(loupe.cartes.length, 600); k++) {
    if (performance.now() - debut > 2) break;
    const { i, h } = loupe.cartes[k];
    const c0 = petite.caseDe[i];
    if (c0 >= 0) petite.vueA[c0] = imageNo;
    else if (peindreTuile(petite, i, maintenant) === false) break;
    if (h < SEUIL_FINE) continue;
    const c1 = fine.caseDe[i];
    if (c1 >= 0) fine.vueA[c1] = imageNo;
    else if (peindreTuile(fine, i, maintenant) === false) break;
  }
}

function servirNettes(maintenant, dt) {
  // les plus grandes à l'écran, au-delà de 80 pixels
  const choix = [];
  for (let k = 0; k < visibles.n; k++) if (visibles.rects[k].h > 64 && !(Math.abs(S[visibles.i[k]].incl || 0) + Math.abs(S[visibles.i[k]].inclX || 0) > 0.35)) choix.push(k);
  choix.sort((a, b) => visibles.rects[b].h - visibles.rects[a].h);
  const voulues = new Map();
  // la lentille de Flora d'abord : les plus grandes qu'elle montre (loupe.cartes est trié)
  for (const { i, h } of loupe.cartes) {
    if (voulues.size >= 8 || h <= 64) break;
    if (!(Math.abs(S[i].incl || 0) + Math.abs(S[i].inclX || 0) > 0.35)) voulues.set(i, h);
  }
  for (const k of choix) {
    if (voulues.size >= NETTES_MAX) break;
    if (!voulues.has(visibles.i[k])) voulues.set(visibles.i[k], visibles.rects[k].h);
  }
  const hauteurs = voulues;
  for (const nt of nettes) if (nt.i >= 0 && !voulues.has(nt.i)) { nt.i = -1; nt.maille.visible = false; }
  let peintes = 0;
  for (const [i, h] of voulues) {
    let nt = nettes.find(q => q.i === i);
    // un texte presque de près : plus fin, pour que ses voisins ne soient pas flous à côté de la page
    // vivante (Perig, 25 déc.) ; une image à la fois, jamais en plein vol ; il rapetisse en reculant
    const largeur = h * DPR > 1000 && nt && S[i].ecrit && !vol && !coteDos ? 768 : h * DPR > 700 ? 512 : 256;
    if (nt && (nt.taille < largeur || nt.taille > largeur * 2) && peintes < 1) { peindreNette(nt, i, largeur); nt.alpha = 1; peintes++; }
    if (!nt && peintes < 3) {
      nt = nettes.find(q => q.i < 0);
      if (!nt) break;
      peindreNette(nt, i, largeur); peintes++;
    }
  }
  let compte = 0;
  for (const nt of nettes) {
    if (nt.i < 0) continue;
    // une photo restée sur sa petite image (demande abandonnée) : on redemande
    const sp = S[nt.i];
    if (!nt.dos && (sp.photo || sp.capturee) && !photos.moyenneSiPrete(sp) && !photos.moyenneDemandee(sp)) {
      const i = nt.i, taille = nt.taille;
      photos.demanderMoyenne(sp).then(img => { if (img && nt.i === i && nt.taille === taille) peindreNette(nt, i, taille, true); });
    }
    nt.alpha = Math.min(1, nt.alpha + dt / 0.22);
    const hd = (hauteurs.get(nt.i) || 0) * DPR, he = innerHeight * DPR;
    const porte = ouvertureDe(Math.max(hd / he, hd * L / H / (innerWidth * DPR)));
    nt.maille.material.opacity = nt.alpha * porte;
    if (S[nt.i].fleur && nt.i === pageI && elPage.classList.contains('visible')) nt.maille.material.opacity = 0;
    // de dos, l'image nette se pose derrière l'élément et regarde vers l'arrière
    nt.maille.position.set(S[nt.i].x * ex, S[nt.i].y, S[nt.i].z + (nt.dos ? -0.002 : 0.002) * S[nt.i].echelle);
    if (nt.dos) nt.maille.quaternion.setFromAxisAngle(axeY, Math.PI);
    else if (S[nt.i].incl || S[nt.i].inclX) nt.maille.quaternion.setFromEuler(eulerPli.set(S[nt.i].incl || 0, -(S[nt.i].inclX || 0), 0));
    else if (debout) {
      nt.maille.quaternion.copy(camera.quaternion);
      nt.maille.position.addScaledVector(camera.getWorldDirection(versOeil), -0.002 * S[nt.i].echelle);
    } else nt.maille.quaternion.identity();
    nt.maille.scale.setScalar(S[nt.i].echelle);
    compte++;
  }
  mesures.nettes = compte;
}

function servirPage(maintenant) {
  // on écrit au verso : la carte reste où elle est (le clavier change la taille de l'écran)
  if (pageI >= 0 && elPage.classList.contains('retourne') && document.activeElement?.closest?.('#page .verso')) return;
  let meilleur = -1, r = null;
  if (vue.incl < 0.01 && !vol) {
    for (let k = 0; k < visibles.n; k++) {
      const q = visibles.rects[k];
      const ecart = Math.hypot(q.x + q.w / 2 - innerWidth / 2, q.y + q.h / 2 - innerHeight / 2);
      if (Math.abs(S[visibles.i[k]].incl || 0) + Math.abs(S[visibles.i[k]].inclX || 0) > 0.2) continue;   // dans un pli : pas de page vivante
      if (S[visibles.i[k]].conv && !deDos()) continue;   // une conversation, de face : sa fenêtre à roulette
      if (q.h > innerHeight * 0.5 && q.h < innerHeight * 1.25 && (!r || ecart < r.ecart)) { r = q; r.ecart = ecart; meilleur = visibles.i[k]; }
    }
  }
  if (meilleur >= 0 && (meilleur === pageI || r.h > innerHeight * 0.55)) {
    if (meilleur !== pageI) { remplirPage(meilleur); pageDepuis = maintenant; elPage.classList.remove('visible'); }
    placerPage(r);
    elPage.classList.toggle('retourne', deDos());
    const nt = nettes.find(q => q.i === meilleur);
    if (maintenant - pageDepuis > 0.12 && nt && nt.alpha >= 1) elPage.classList.add('visible');
    mesures.page = 1;
  } else if (pageI >= 0) {
    elPage.classList.remove('visible');
    pageI = -1; mesures.page = 0;
  }
}


// ─── Les fenêtres à roulette ─────────────────────────────────────────────
// De près, une conversation devient une vraie fenêtre (roulette.js), posée
// sur sa carte et qui la suit ; de loin, elle reste une carte. La distance
// règle le détail : au-delà d'une certaine taille à l'écran, la fenêtre.
// Toucher un passage fait un appel : les conversations qui en parlent
// viennent l'une après l'autre (ballet.js), la plus parente d'abord, les plus
// parentes près, les autres plus loin et plus petites ; leur roulette tourne
// jusqu'au passage qui répond. Toucher ailleurs : chacune reprend sa place.
const FENETRE_MIN = 0.16;     // part de la hauteur de l'écran au-delà de laquelle la carte devient fenêtre
const FENETRES_MAX = 6;
const PART_APPEL = 0.42;      // la part de l'écran qu'occupe l'appelante pendant l'appel
const fenetres = new Map();   // indice de la spica → fenêtre
const ballet = creerBallet();
let appel = null;             // { i, uuid, tour, reponses: Map(uuid → tour) }
let revue = null, elRevue = null;   // la revue des amas, son appel et sa barre (plus bas)
let convsParUuid = null;
const parente = creerParente({
  conversations: () => S.filter(s => s.conv),
  lireCorps: uuid => corps.lire(uuid).catch(() => null),
});
const indiceConv = uuid => {
  if (!convsParUuid || convsParUuid.n !== N) { convsParUuid = new Map(S.filter(s => s.conv).map(s => [s.uuid, s.i])); convsParUuid.n = N; }
  return convsParUuid.get(uuid);
};

let aViser = null;   // { i, tour, jusqua } : une fenêtre qui s'ouvrira sur ce passage (lasso, la première fois)
function ouvrirFenetre(i) {
  const s = S[i];
  const f = compter('fenêtre créée', () => creerFenetre({ adresse: s.adresse, titre: s.titre, source: s.source, toucher: toucherFenetre,
    sousTitre: `${dateCourte.format(s.t)} · ${conversations.nomSource(s.source)}${s.n > 2 ? ` · ${Math.round(s.n / 2)} échanges` : ''}` }));
  f.i = i;
  // le corps n'est lu que maintenant, quand la fenêtre s'approche
  corps.lire(s.uuid).catch(() => null).then(tours => {
    if (fenetres.get(i) !== f) return;
    compter('texte mis en forme', () => {
      if (tours) f.remplir(tours);
      else f.remplir(toursDeRepli(s),
        'Le corps entier de cette conversation n\'est pas encore rangé dans le téléphone (Flora › Ouvrir › Perplexity, le fichier …-corps.jsonl.gz).');
    });
    compter('surlignage', () => {
      if (appel && appel.i === i) { f.marquerAppel(appel.tour); f.viser(appel.tour, { elan: false }); }
      else if (aViser && aViser.i === i && performance.now() < aViser.jusqua) f.viser(aViser.tour, { elan: false });
      const rel = appel && appel.reliefs && appel.reliefs.get(s.uuid);
      if (rel) f.marquerRelief(rel.tour, rel.r);
    });
  });
  return f;
}
function servirFenetres(maintenant, dt) {
  const voulues = [];
  // les fenêtres sont dessinées de face : seulement quand la caméra regarde le plan presque
  // de face (pas pendant que le regard est monté voir une sœur au loin)
  const deFace = !regard.actif || camera.getWorldDirection(versOeil).z < -0.85;
  if (!deDos() && vue.incl < 0.01 && deFace) {
    for (let k = 0; k < visibles.n; k++) {
      const i = visibles.i[k], r = visibles.rects[k];
      if (appel && i !== appel.i && !appel.reponses.has(S[i].uuid)) continue;   // pendant un appel : l'appelante et les sœurs
      if (!S[i].conv || Math.abs(S[i].incl || 0) + Math.abs(S[i].inclX || 0) > 0.2) continue;
      if (r.h < innerHeight * FENETRE_MIN || remplissage(r) >= PORTE_FIN) continue;
      voulues.push([i, r]);
    }
    voulues.sort((a, b) => b[1].h - a[1].h);
    voulues.length = Math.min(voulues.length, FENETRES_MAX);
  }
  const gardees = new Set(voulues.map(v => v[0]));
  for (const [i, f] of fenetres) if (!gardees.has(i)) { if (fiche && fiche.f === f) fermerFiche(); f.detruire(); fenetres.delete(i); }
  for (const [i, r] of voulues) {
    let f = fenetres.get(i);
    if (!f) { f = ouvrirFenetre(i); fenetres.set(i, f); ecouterLecture(f); }
    f.placer(r, maintenant);
    const o = ouvertureDe(remplissage(r)), os = o > 0.999 ? '' : o.toFixed(3);   // la porte, comme la carte
    if (f.el.style.opacity !== os) { f.el.style.opacity = os; f.el.style.pointerEvents = traversee(r) ? 'none' : ''; }
    // une conversation qui répond : sa roulette tourne quand elle est presque arrivée
    // (hors d'un appel, rien : un null passait ici et effaçait toute visée, à chaque image)
    const tour = appel ? appel.reponses.get(S[i].uuid) : undefined;
    if (Number.isInteger(tour) && tour >= 0 && f.tours() && f.visee() !== tour && ballet.progres(i, maintenant) > 0.75) f.viser(tour);
    f.pas(dt);
    if (fiche && fiche.f === f) placerFiche(r);
  }
  // la plus proche (la plus grande) par-dessus, comme dans l'espace ; c'est aussi elle que
  // le doigt prend (fenetreSous) : l'ordre des fenêtres dans la page suit, s'il a changé
  const ordre = voulues.map(([i]) => fenetres.get(i).el).reverse();
  const dansLaPage = [...document.querySelectorAll('body > .fenetre')];
  if (ordre.some((e, k) => dansLaPage.filter(x => ordre.includes(x))[k] !== e)) for (const e of ordre) document.body.append(e);
}
// ouvrir l'original comme le fait un lien de la page (l'application le confie à Android)
function ouvrirLien(u) {
  if (!u) return;
  const a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener';
  document.body.append(a); a.click(); a.remove();
}
function fenetreSous(px, py) {
  let meilleure = null, h = 0;
  for (const f of fenetres.values()) if (f.contient(px, py)) { const r = f.el.getBoundingClientRect(); if (r.height > h) { h = r.height; meilleure = f; } }
  return meilleure;
}
// Un toucher bref : sur le passage d'une fenêtre, un appel ; ailleurs pendant
// un appel, le retour. Rend vrai si le toucher est pris.
function toucherFenetre(px, py) {
  if (fiche) {
    const q = fiche.el.getBoundingClientRect();
    if (px >= q.left && px <= q.right && py >= q.top && py <= q.bottom) {
      const o = fiche.el.querySelector('.ouvrir').getBoundingClientRect();
      if (py >= o.top - 10 && fiche.ref.url) ouvrirLien(fiche.ref.url);
      return true;
    }
  }
  const f = fenetreSous(px, py);
  if (f) {
    const b = f.boutonSous(px, py);
    if (b === 'retourner') { retourner(f.i); return true; }
    if (b === 'ouvrir') { ouvrirLien(f.adresse); return true; }
    const porte = f.porteSous(px, py);
    if (porte) { ouvrirFiche(f, porte); return true; }
    if (fiche) { fermerFiche(); return true; }
    // un toucher simple n'appelle plus (Perig, 7 déc.) : on va à la fenêtre, comme à une carte ;
    // appeler les sœurs passe par le lasso et Flora
    return false;
  }
  if (fiche) { fermerFiche(); return true; }
  // pendant la revue des amas, rien ne la finit par mégarde : ses boutons sont en haut ;
  // une carte touchée s'ouvre (une vidéo) ou dit ce que Flora en lit
  if (appel && appel.revue) {
    const i = revue ? sousLeDoigt(px, py) : -1;
    if (i >= 0 && (i === revue.i0 || revue.page.some(p => p.i === i && !revue.exclues.has(p.e.cle)))) { toucherCarteRevue(i); return true; }
    montrerMessage('Lance une carte vers le haut ou le bas pour la sortir du groupe ; touche une vidéo pour la voir. En haut : ✓ Garder ces…, puis Fin.', 2600);
    return true;
  }
  // les renvoyer chez elles demande un geste voulu (6 déc., Perig) : toucher deux fois le vide
  if (appel) {
    const t = performance.now();
    if (t - videTouche < 380) { videTouche = -1e9; finirAppel(); }
    else { videTouche = t; montrerMessage('Touche deux fois le vide pour les renvoyer chez elles.', 1800); }
    return true;
  }
  return false;
}
let videTouche = -1e9;

// ─── Les références : des spicae dormantes ───────────────────────────────
// Chaque renvoi [n] et chaque lien d'une conversation est une spica qui dort
// (décidé avec Perig le 4 déc. : une par citation, à son heure, près de sa
// fenêtre ; une porte vers l'extérieur, pas du texte à vectoriser). Toucher la
// porte la réveille : sa fiche se pose à côté de la fenêtre, à la hauteur du
// renvoi, et l'on s'y déplace. Toucher ailleurs : elle se rendort, sans trace.
// À venir : l'aperçu de la page (photographiée par l'appli), les satellites
// pâles vus en approchant, les sœurs qui viennent, retenir.
const FICHE_L = 300, FICHE_ECART = 26;   // en pixels de fenêtre
let fiche = null;   // { f, ref, hauteur, el }
const domaine = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
function referenceDe(f, porte) {
  if (porte.url) return { titre: porte.texte || domaine(porte.url), url: porte.url, extrait: '' };
  const t = f.tours() && f.tours()[porte.k];
  const r = t && Array.isArray(t[2]) && t[2].find(x => x[0] === porte.n);
  if (r) return { n: r[0], titre: r[1], url: r[2], extrait: r[3] || '' };
  return { n: porte.n, titre: `Référence ${porte.n}`, url: '', extrait: 'Le corps rangé dans le téléphone ne garde pas encore les références : rechoisir le nouveau fichier du corps (Flora › Ouvrir › Perplexity).' };
}
function ouvrirFiche(f, porte) {
  fermerFiche();
  const ref = referenceDe(f, porte);
  const el = document.createElement('div');
  el.className = 'fiche-ref';
  el.innerHTML = '<div class="site"><span class="pastille"></span><span class="dom"></span><span class="num"></span></div><div class="titre"></div><div class="extrait"></div><div class="ouvrir">↗ Ouvrir la page</div>';
  const dom = domaine(ref.url);
  el.querySelector('.pastille').textContent = (dom[0] || '?').toUpperCase();
  el.querySelector('.dom').textContent = dom || 'adresse inconnue';
  el.querySelector('.num').textContent = ref.n ? String(ref.n) : '';
  el.querySelector('.titre').textContent = ref.titre;
  el.querySelector('.extrait').textContent = ref.extrait;
  if (!ref.extrait) el.querySelector('.extrait').remove();
  if (!ref.url) el.querySelector('.ouvrir').remove();
  document.body.append(el);
  fiche = { f, ref, hauteur: f.hauteurDe(porte), el };
  f.marquerPorte(porte);
  // s'y déplacer : la fiche au milieu de l'écran, la fenêtre à côté
  const s = S[f.i], u = H * s.echelle / H_FEN;   // une unité de fenêtre, dans l'espace
  const c = cadrerSpica(f.i, 0.8);
  volerVers({ ...c, x: s.x + (L_FEN / 2 + FICHE_ECART + FICHE_L / 2) * u / ex, y: s.y - (fiche.hauteur - H_FEN / 2) * u }, 700);
}
function placerFiche(r) {
  const e = r.h / H_FEN, h = fiche.el.offsetHeight;
  const x = r.x + r.w + FICHE_ECART * e, y = r.y + (fiche.hauteur - h / 2) * e;
  fiche.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${e.toFixed(4)})`;
  fiche.el.classList.add('visible');
}
function fermerFiche() {
  if (!fiche) return;
  fiche.f.marquerPorte(null);
  fiche.el.remove(); fiche = null;
}
{
  const st = document.createElement('style');
  st.textContent = `
.fiche-ref { position: fixed; left: 0; top: 0; z-index: 2; width: ${FICHE_L}px; box-sizing: border-box; transform-origin: 0 0; pointer-events: none;
  background: #ffffff; color: #1d2326; border-radius: 14px; padding: 14px 16px; font: 15px/1.45 system-ui, sans-serif; opacity: 0; transition: opacity 0.25s;
  box-shadow: 0 0 0 1px rgba(255,214,120,0.7), 0 0 24px 5px rgba(255,214,120,0.3); }
.fiche-ref.visible { opacity: 1; }
.fiche-ref .site { display: flex; align-items: center; gap: 8px; font-size: 13px; color: #6a6f72; margin-bottom: 8px; }
.fiche-ref .pastille { width: 20px; height: 20px; border-radius: 50%; background: #e7e9ea; color: #3c4448; font: 600 11px/20px system-ui, sans-serif; text-align: center; flex: none; }
.fiche-ref .dom { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fiche-ref .num { min-width: 18px; padding: 0 5px; border-radius: 8px; background: #ffd678; color: #3a2e0c; font: 600 11px/18px system-ui, sans-serif; text-align: center; }
.fiche-ref .num:empty { display: none; }
.fiche-ref .titre { font-weight: 600; font-size: 16px; line-height: 1.35; margin-bottom: 6px; overflow-wrap: anywhere; }
.fiche-ref .extrait { color: #4a5256; font-size: 14px; margin-bottom: 4px; }
.fiche-ref .ouvrir { margin-top: 10px; padding-top: 10px; border-top: 1px solid #ececea; color: #20808d; font-weight: 600; font-size: 14px; }`;
  document.head.append(st);
}

// choix : { texte } quand l'appel vient d'un lasso sur quelques mots du tour k
// (l'appel ne cherche alors que ce qui répond à ces mots-là)
async function lancerAppel(i0, k, choix = null) {
  remettreMesures(); mesures.parAppel = true;   // les mesures disent ce que coûte cet appel
  const s0 = S[i0], f0 = fenetres.get(i0);
  const texte = choix ? choix.texte : f0 && f0.tours() && f0.tours()[k] ? f0.tours()[k][1] : `${s0.titre} ${s0.question || ''} ${s0.verso || ''}`;
  appel = { i: i0, uuid: s0.uuid, tour: k, reponses: new Map(), reliefs: new Map() };
  for (const f of fenetres.values()) { f.marquerAppel(-1); f.effacerReliefs(); if (f !== f0) f.viser(-1); }
  if (choix) {   // les mots entourés, en or dans leur fenêtre (et gardés si elle se rouvre)
    const r = { passage: choix.texte, mots: [choix.texte] };
    appel.reliefs.set(s0.uuid, { tour: k, r });
    if (f0) f0.marquerRelief(k, r);
  }
  if (f0) { f0.marquerAppel(k); f0.viser(k, { elan: false }); }
  volerVers(cadrerSpica(i0, PART_APPEL), 900);
  // par le sens d'abord (les vecteurs des passages, si le téléphone les a), sinon par les mots partagés
  let ceux = null, parSens = false, q = null;
  try {
    if (choix) q = await vecteurDuTexte(choix.texte, { cle: localStorage.getItem(CLES_FLORA.cleIA) });
  } catch (e) { montrerMessage(e.message + ' Je cherche par les mots.', 3500); }
  try {
    const r = choix ? (q ? await chercheur().chercher(q, { max: 10, exclure: s0.uuid }) : null)
      : await chercheur().parents(s0.uuid, k, { max: 10 });
    if (r && r.length) {
      // seules les vraies parentes : assez proches dans l'absolu, et pas trop loin de la meilleure
      const haut = r[0].score || 1, seuil = Math.max(0.2, haut * 0.6);
      ceux = r.filter(x => x.score >= seuil).map(x => ({ ...x, score: x.score / haut })); parSens = true;
    }
  } catch (_) { /* pas de vecteurs : les mots */ }
  if (!ceux) ceux = await parente.parents(texte, { exclure: s0.uuid, max: 10 });
  if (!appel || appel.i !== i0 || appel.tour !== k) return;   // un autre appel, ou le retour, entre-temps
  const presents = ceux.map(p => ({ ...p, i: indiceConv(p.uuid) })).filter(p => p.i !== undefined && p.i !== i0);
  if (!presents.length) {
    montrerMessage(`Aucune conversation ne répond à ce passage (${parSens ? 'par le sens' : 'parenté par mots partagés'}).`, 3000);
    if (choix) direFlora('Rien dans tes autres conversations ne répond vraiment à ces mots.');
    return;
  }
  if (choix) {
    const noms = presents.slice(0, 5).map(p => `« ${S[p.i].titre} » (${dateCourte.format(S[p.i].t)})`);
    direFlora(`${presents.length > 1 ? `${presents.length} conversations répondent` : 'Une conversation répond'}${parSens ? '' : ' (par les mots)'} : ${noms.join(', ')}${presents.length > 5 ? '…' : ''}. ${presents.length > 1 ? 'Leurs mots qui résonnent sont en or. Tire une sœur par son en-tête pour la placer ; lance-la vers chez elle pour la renvoyer ; touche deux fois le vide pour toutes les renvoyer.' : 'Ses mots qui résonnent sont en or. Tire-la par son en-tête pour la placer ; lance-la vers chez elle, ou touche deux fois le vide, pour la renvoyer.'}`);
  }
  for (const p of presents) appel.reponses.set(p.uuid, p.tour);
  // le relief : dans chaque passage qui répond, les mots qui résonnent avec le tour touché
  if (parSens) {
    const a = appel;
    (q ? Promise.resolve(q) : chercheur().vecteur(s0.uuid, k)).then(v => v && calculerReliefs(a, v, presents)).catch(() => null);
  }
  const cotes = compter('accourir', () => accourir(i0, presents.map(p => ({ ...p, score: parSens ? (p.score - 0.6) / 0.4 : p.score }))));   // par le sens : 0,6 à 1 de la meilleure
  montrerMessage(`${presents.length} conversation${presents.length > 1 ? 's répondent' : ' répond'} ${parSens ? '(par le sens)' : '(parenté par mots, en attendant les vecteurs)'}${cotes ? ` · le regard va les chercher (${cotes} côté${cotes > 1 ? 's' : ''})` : ''}`, 3500);
}
// Les sœurs accourent (6 déc., avec Perig) : chacune garde le côté d'où elle vient,
// sa ressemblance se dit par la profondeur (aucune taille ne change), et la caméra
// tourne la tête vers chaque côté d'où elles arrivent, l'un après l'autre : celles
// qui viennent du même côté arrivent ensemble, le côté le plus parent d'abord.
const DUREE_MIN = 7, DUREE_MAX = 12, DUREE_DIRECTE = 2.6;
// direct : elles viennent tout de suite à nous, sans que le regard aille les chercher une à une
// (« approche-moi les cartes qui parlent de… » : on les veut ici, pour les lier). direct est alors
// { dist, places: [{ x, y, a }] } : la distance de l'œil, et pour chacune sa place sur l'écran
// depuis l'appelante (en hauteurs de l'appelante, y vers le haut ; axeY : où passe l'axe de
// l'œil) et sa taille apparente (1 : comme l'appelante). direct.regard : ces places-là, mais le
// regard va la chercher chez elle et la suit (une visite, qui traverse le temps).
function accourir(i0, presents, { direct = null } = {}) {
  const vite = direct && !direct.regard;
  const s0 = S[i0], hauteur = H * s0.echelle;
  const dCam = direct ? direct.dist : hauteur / PART_APPEL / (2 * TAN);
  const chez = i => ballet.bouge(i) ? null : { x: S[i].x, y: S[i].y, z: S[i].z, echelle: S[i].echelle };
  const origines = presents.map(p => { const c = chez(p.i) || { x: S[p.i].x, y: S[p.i].y, z: S[p.i].z, echelle: S[p.i].echelle }; return { ...p, c, dx: (c.x - s0.x) * ex, dy: c.y - s0.y }; });
  // l'espace se distord en Z (ETAT, concept 10) : une sœur qui recule prend la taille
  // de tout ce qui est à ce Z (× e^(−K_PROF · d / AVANCE)) en plus de la perspective
  const distorsion = d => Math.exp(-K_PROF * d / AVANCE);
  const recul = a => {   // d tel que distorsion(d) · dCam / (dCam + d) = a
    let lo = 0, hi = dCam * (1 / a);
    for (let k = 0; k < 50; k++) { const m = (lo + hi) / 2; if (distorsion(m) * dCam / (dCam + m) > a) lo = m; else hi = m; }
    return (lo + hi) / 2;
  };
  const places = direct ? direct.places.map(q => {
    const d = recul(q.a), k = (dCam + d) / dCam;   // plus loin, l'écart à l'axe grandit d'autant
    return { dx: q.x * hauteur * k, dy: (direct.axeY + (q.y - direct.axeY) * k) * hauteur, dz: -d, a: q.a };
  }) : placesOrganiques(origines.map(o => ({ dx: o.dx, dy: o.dy, score: o.score })),
    { hauteur, dCam, aspect: camera.aspect, part: PART_APPEL, rapport: L / H, recul });
  // les côtés : directions d'origine voisines (moins de 50°) regroupées
  const angle = o => Math.atan2(o.dy, o.dx);
  const ordre = origines.map((o, r) => r).sort((a, b) => angle(origines[a]) - angle(origines[b]));
  const groupes = [];
  for (const r of ordre) {
    const g = groupes[groupes.length - 1], a = angle(origines[r]);
    if (g && a - g.a0 < 0.87) g.m.push(r); else groupes.push({ a0: a, m: [r] });
  }
  if (groupes.length > 1) {   // le cercle se referme : le dernier côté peut rejoindre le premier
    const f = groupes[groupes.length - 1], d = groupes[0];
    if (angle(origines[d.m[d.m.length - 1]]) + 2 * Math.PI - f.a0 < 0.87) { d.m.push(...f.m); groupes.pop(); }
  }
  const meilleur = g => Math.max(...g.m.map(r => origines[r].score ?? 0));
  groupes.sort((a, b) => meilleur(b) - meilleur(a));
  // le regard : un côté après l'autre, il va chercher la plus parente chez elle et la suit
  const maintenant = performance.now() / 1000;
  let T = Math.max(maintenant, vol ? (vol.debut + vol.duree) / 1000 : maintenant);
  const venues = [], phases = [];
  for (const g of groupes) {
    const membres = g.m.slice().sort((a, b) => (origines[b].score ?? 0) - (origines[a].score ?? 0));
    const depart = vite ? maintenant : T + (REGARD_TOUR + REGARD_ATTENTE) * lenteur;
    let dureeTete = 0;
    membres.forEach((r, k) => {
      const o = origines[r], pl = places[r];
      const L0 = Math.hypot(o.dx, o.dy);
      const duree = (vite ? DUREE_DIRECTE : Math.min(DUREE_MAX, Math.max(DUREE_MIN, DUREE_MIN + 1.1 * Math.log10(1 + L0 / hauteur)))) * lenteur;
      if (!k) dureeTete = duree;
      venues.push({
        i: o.i, chez: o.c,
        vers: { x: s0.x + pl.dx / ex, y: s0.y + pl.dy, z: s0.z + pl.dz - 0.01 * venues.length, echelle: s0.echelle * distorsion(-pl.dz) },
        delai: vite ? venues.length * 0.15 * lenteur : depart - maintenant + k * 0.6 * lenteur, duree,
        courbe: (venues.length % 2 ? 1 : -1) * (0.25 + 0.05 * k), rvis: dCam * 1.2,
      });
    });
    if (!vite) phases.push({ i: origines[membres[0]].i, tIn: T, tDepart: depart, tFin: depart + dureeTete });
    T = depart + dureeTete;   // la tête arrivée, le regard passe au côté suivant
  }
  regard.retour = null;
  regard.suivi = phases.length ? { phases, fin: T + REGARD_RETOUR * lenteur, tour: REGARD_TOUR * lenteur, retour: REGARD_RETOUR * lenteur } : null;
  regard.actif = !!regard.suivi;
  // l'appelante était elle-même venue répondre : elle reste où elle est
  if (ballet.bouge(i0)) venues.unshift({ i: i0, chez: null, vers: { x: s0.x, y: s0.y, z: s0.z, echelle: s0.echelle }, delai: 0, duree: 0.6, courbe: 0, rvis: 1 });
  ballet.accourir(venues, maintenant);
  return groupes.length;
}
// Un mot de Flora dans son fil (comme ceux de la pastille par-dessus l'écran)
// nouvelle : ce que personne n'a demandé attend derrière « N nouvelles › » (flora.js), sous cette clé
const direFlora = (texte, nouvelle = '') => emettreFlora('flora:message', { id: 'appel-' + Date.now() + Math.random().toString(36).slice(2, 5), de: 'flora', texte, quand: Date.now(), systeme: true, ...(nouvelle ? { nouvelle } : {}) });

// Le relief (relief.js) de conversations appelées : liste [{ uuid, tour, part }],
// q le vecteur de ce qu'on cherche ; gardé dans l'appel, posé sur les fenêtres.
async function calculerReliefs(a, q, liste) {
  if (!a || !liste || !liste.length) return;
  let cle = null;
  try { cle = localStorage.getItem(CLES_FLORA.cleIA); } catch (_) { /* rien */ }
  const meta = await magasinTelephone().meta().catch(() => null);
  const demandes = [], ou = new Map();
  for (const p of liste) {
    if (!(p.tour >= 0)) continue;
    const tours = await corps.lire(p.uuid).catch(() => null);
    const texte = texteDuPassage(tours, p.tour, p.part || 0);
    if (texte) { demandes.push({ id: p.uuid, q, texte }); ou.set(p.uuid, p.tour); }
  }
  const res = await reliefs(demandes, { cle, modele: meta && meta.modele });
  if (appel !== a) return;   // un autre appel entre-temps
  for (const [uuid, r] of res) {
    const tour = ou.get(uuid);
    a.reliefs.set(uuid, { tour, r });
    const i = indiceConv(uuid), f = i === undefined ? null : fenetres.get(i);
    if (f && f.tours()) f.marquerRelief(tour, r);
  }
}

// Un déplacement à l'écran (pixels) → le même en x, y de l'espace, à la profondeur de S[i]
// (la projection, linéarisée autour de la spica).
function ecranVersEspace(i, dxp, dyp) {
  const sp = S[i], eps = H * sp.echelle * 0.05;
  const o = versEcran(sp.x * ex, sp.y, sp.z), a = versEcran((sp.x + eps) * ex, sp.y, sp.z), b = versEcran(sp.x * ex, sp.y + eps, sp.z);
  if (!o.devant) return null;
  const ax = (a.x - o.x) / eps, ay = (a.y - o.y) / eps, bx = (b.x - o.x) / eps, by = (b.y - o.y) / eps;
  const det = ax * by - ay * bx;
  if (Math.abs(det) < 1e-9) return null;
  return { x: (dxp * by - dyp * bx) / det, y: (ax * dyp - ay * dxp) / det };
}
// La sœur lâchée : un geste vif vers le haut ou le bas, du côté d'où elle vient (son
// heure), la renvoie chez elle ; dans l'autre sens, elle glisse un peu plus loin.
const VIF = 500;   // pixels par seconde
let dernierLacher = null;   // pour les essais
function lacherSoeur(t) {
  const sp = S[t.i], ch = ballet.chez(t.i), maintenant = performance.now() / 1000;
  if (!ch) return;
  // pendant la revue des amas : vers le haut ou vers le bas, elle sort du groupe et rentre
  if (appel && appel.revue && Math.abs(t.vy) > VIF && Math.abs(t.vy) > Math.abs(t.vx)) {
    dernierLacher = { vx: t.vx, vy: t.vy, revue: true };
    exclureDeRevue(t.i);
    renvoyerSoeur(t.i, maintenant);
    return;
  }
  if (Math.abs(t.vy) > VIF && Math.abs(t.vy) > Math.abs(t.vx)) {
    // vers chez elle, à l'écran : la projection du trajet de retour
    const eps = H * sp.echelle * 0.05;
    const o = versEcran(sp.x * ex, sp.y, sp.z), b = versEcran(sp.x * ex, sp.y + eps, sp.z), a = versEcran((sp.x + eps) * ex, sp.y, sp.z);
    const versChez = ((b.y - o.y) * (ch.y - sp.y) + (a.y - o.y) * (ch.x - sp.x)) / eps;
    dernierLacher = { vx: t.vx, vy: t.vy, versChez };
    if (Math.sign(versChez) === Math.sign(t.vy)) { renvoyerSoeur(t.i, maintenant); return; }
  }
  if (Math.hypot(t.vx, t.vy) > 250) {
    const w = ecranVersEspace(t.i, t.vx * 0.15, t.vy * 0.15);
    if (w) ballet.tenir(t.i, sp.x + w.x, sp.y + w.y, maintenant, { glisser: true });
  }
}
function renvoyerSoeur(i, maintenant) {
  ballet.renvoyer(i, maintenant);
  // la dernière rentre : l'appel est fini (la revue, elle, attend ✓ Garder ou Fin)
  if (ballet.rentre() && !(appel && appel.revue)) finirAppel();
}
function finirAppel() {
  const etaitRevue = !!(appel && appel.revue);
  appel = null;
  for (const f of fenetres.values()) { f.marquerAppel(-1); f.effacerReliefs(); f.viser(-1); }
  ballet.retour(performance.now() / 1000);
  if (etaitRevue && revue) { revue = null; peindreRevue(); }   // la revue s'arrête avec son appel
}
// Une mobile posée là où le ballet la mène : seules ses cases du tampon changent.
function poserMobile(i, x, y, z, e) {
  const sp = S[i];
  sp.x = x; sp.y = y; sp.z = z; sp.echelle = e;
  if (!aPos) return;
  aPos.array[i * 3] = x; aPos.array[i * 3 + 1] = y - origine; aPos.array[i * 3 + 2] = z;
  aEchelle.array[i] = e;
  envoyerPart(aPos, i * 3, 3); envoyerPart(aEchelle, i, 1);
}
function oublierFenetres() {
  fermerFiche();
  for (const f of fenetres.values()) f.detruire();
  fenetres.clear();
  appel = null;
  // l'espace se refait (une note arrive, des vecteurs…) : la revue en cours s'arrête
  if (revue) {
    const amas = revue.sorte === 'amas' || revue.sorte === 'ranger';
    if (revue.sorte === 'ranger') rangement = null;
    revue = null; peindreRevue();
    montrerMessage(`L'espace s'est refait : la revue s'arrête${amas ? ', rien n\'est gardé' : ' ; les pages gardées le sont'}. Revoir la reprend.`, 4000);
  }
  ballet.vider();
  convsParUuid = null;
  parente.oublier();
}

// ─── Parcours : de la masse vue de loin jusqu'à une vignette ─────────────
function fenetreLaPlusDense(duree) {
  const ts = S.map(s => s.t).sort((a, b) => a - b);
  let best = 0, bi = 0, j = 0;
  for (let i = 0; i < ts.length; i++) {
    while (ts[i] - ts[j] > duree) j++;
    if (i - j + 1 > best) { best = i - j + 1; bi = j; }
  }
  return { debut: ts[bi], fin: ts[bi] + duree, n: best };
}
function cadrerPeriode(a, b) {
  const y1 = yDe(a), y0 = yDe(b);
  let x0 = Infinity, x1 = -Infinity;
  for (let k = chercher(y0); k < chercher(y1); k++) { const x = S[ordreY[k]].x; if (x < x0) x0 = x; if (x > x1) x1 = x; }
  if (!(x1 > x0)) { x0 = -4; x1 = 4; }
  return { x: (x0 + x1) / 2, z: 0, y: (y0 + y1) / 2 - (y1 - y0) * 0.05,
    dist: Math.max((y1 - y0) * 1.3, (x1 - x0 + 2 * L) * 1.08 / camera.aspect) / (2 * TAN), incl: 0 };
}
const attendre = ms => new Promise(r => setTimeout(r, ms));
let enParcours = false;
// une étape du parcours ; rend false si le parcours a été interrompu
async function etape(promesse) { await promesse; return enParcours; }
function arreterParcours() {
  if (!enParcours) return;
  enParcours = false;
  boutons.parcours.classList.remove('actif');
  if (mesures.parcours) { mesures.parcours.stats.duree = performance.now() - mesures.parcours.stats.debut; mesures.parcours.fini = true; mesures.parcours.interrompu = true; }
}
async function parcours() {
  if (enParcours || !N) return;
  enParcours = true;
  cacherAide();
  boutons.parcours.classList.add('actif');
  const stats = { debut: performance.now(), images: 0, aCoups25: 0, aCoups50: 0, pire: 0, manquantesMax: 0, manquantesFinesMax: 0 };
  mesures.parcours = { stats, fini: false };
  if (!await etape(volerVers({ ...vueEnsemble(), incl: 0 }))) return;
  if (!await etape(attendre(1500))) return;
  const semaine = fenetreLaPlusDense(7 * 86400e3);
  if (!await etape(volerVers(cadrerPeriode(semaine.debut, semaine.fin)))) return;
  if (!await etape(attendre(1500))) return;
  const soiree = fenetreLaPlusDense(3 * HEURE);
  if (!await etape(volerVers(cadrerPeriode(soiree.debut, soiree.fin)))) return;
  if (!await etape(attendre(1500))) return;
  const milieu = (soiree.debut + soiree.fin) / 2;
  let proche = 0, ecart = Infinity;
  for (let i = 0; i < N; i++) { const e = Math.abs(S[i].t - milieu); if (e < ecart) { ecart = e; proche = i; } }
  if (!await etape(volerVers(cadrerSpica(proche), 3000))) return;
  if (!await etape(attendre(2500))) return;
  if (!await etape(volerVers({ ...vueEnsemble(), incl: 0 }, 4000))) return;
  stats.duree = performance.now() - stats.debut;
  mesures.parcours.fini = true;
  enParcours = false;
  boutons.parcours.classList.remove('actif');
}

// ─── La boucle ───────────────────────────────────────────────────────────
let t0Jeu = t0, precedent = performance.now(), premiere = true, dernierAffichage = 0, dernierCompteTuiles = 0;
// L'échelle du temps (lignes et dates) apparaît quand on bouge, puis s'estompe.
let vueEchelle = '', bougeA = -1e9, echelleVis = 1, secEchelle = 0;
function estomperEchelle(sec) {
  const dt = Math.min(0.1, Math.max(0, sec - secEchelle)); secEchelle = sec;
  const cle = `${vue.x},${vue.y},${vue.z},${vue.dist},${vue.incl},${regard.actif},${regard.fov},${modeTemps}`;
  if (cle !== vueEchelle || doigts.size || vol || temps.actif) { vueEchelle = cle; bougeA = sec; }   // (les dates allumées restent)
  const cible = sec - bougeA < 1.2 ? 1 : 0;
  const pas = dt / (cible ? 0.15 : 0.9);   // apparaît vite, s'efface doucement (secondes)
  echelleVis = cible ? Math.min(1, echelleVis + pas) : Math.max(0, echelleVis - pas);
  lignes.material.opacity = 0.35 * echelleVis;
  lignes.visible = echelleVis > 0;
  styler(elReperes, 'opacity', echelleVis.toFixed(3));
}

// Le labo du surplomb (labo-surplomb.js), dans l'espace inventé seulement
const laboVoulu = params.get('labo') === 'surplomb' && !!window.florilegeVisite;
let labo = null, laboEnChargement = false;
function chargerLabo() {
  if (laboEnChargement) return;
  laboEnChargement = true;
  import('./labo-surplomb.js?v=3').then(m => {
    labo = m.ouvrir({ THREE, scene, camera, S: () => S, vue, ex: () => ex, N: () => N, TAN, H, L, AVANCE, K_PROF, volerVers, rafraichir: () => { derniereVue = ''; } });
  }).catch(e => montrerMessage('Le labo du surplomb n\'a pas pu s\'ouvrir : ' + e.message, 6000));
}
function boucle(maintenant) {
  requestAnimationFrame(boucle);
  const dt = Math.min(0.1, (maintenant - precedent) / 1000);
  const duree = maintenant - precedent;
  precedent = maintenant;
  imageNo++;
  // mesure des images
  bilanImage(duree);
  mesures.images.push(duree);
  if (mesures.images.length > 120) mesures.images.shift();
  if (mesures.parcours && !mesures.parcours.fini) {
    const st = mesures.parcours.stats;
    st.images++;
    if (duree > 25) st.aCoups25++;
    if (duree > 50) st.aCoups50++;
    if (duree > st.pire) st.pire = duree;
  }
  // mouvement
  compter('vol', () => avancerVol(maintenant));
  if (ballet.actif()) { compter('ballet', () => ballet.pas(dt, maintenant / 1000, poserMobile)); derniereVue = ''; }
  if (glisse) avancerGlisse(maintenant / 1000);
  defilerBord(dt);
  avancerDetente(dt);
  porterAuBord(dt);
  attendrePrise(maintenant);
  avancerEnvol(maintenant, dt);
  avancerTemps();
  if (!vol && doigts.size === 0 && (vitesse.x || vitesse.y)) {
    vue.x += vitesse.x * dt; vue.y += vitesse.y * dt;
    const f = Math.exp(-dt * 4.5);
    vitesse.x *= f; vitesse.y *= f;
    if (Math.hypot(vitesse.x, vitesse.y) < vue.dist * 0.01) vitesse.x = vitesse.y = 0;
  }
  if (N && !vol) {
    // ne pas se perdre dans le vide : on reste à portée de ce qui est posé (mesuré au plan des
    // cartes ordinaires, pas à celui de la carte tenue : sinon la vue sauterait en la prenant)
    const d0 = distAuPlan(0) || vue.dist, k = d0 - vue.dist, demi = Math.max(0.35, d0) * TAN;
    const cx = k * Math.cos(vue.incl) * Math.sin(vue.tour) / ex, cy = k * Math.sin(vue.incl);   // du point regardé à ce plan
    const yPasse = S[ordreY[N - 1]].y, yRecent = Math.min(0, S[ordreY[0]].y);
    const y = Math.min(Math.max(vue.y + cy, yRecent - demi), yPasse + demi) - cy;
    if (Math.abs(y - vue.y) > 1e-9) { vue.y = y; vitesse.y = 0; }
    const x = Math.min(Math.max(vue.x - cx, X_GAUCHE - demi / ex), X_DROITE + demi / ex) + cx;
    if (Math.abs(x - vue.x) > 1e-9) { vue.x = x; vitesse.x = 0; }
  }
  if (N && Math.abs(vue.y - origine) > 2e4) remplirPositions();
  if (regard.actif) derniereVue = '';
  compter('caméra', () => placerCamera());

  const secondes = maintenant / 1000;
  if (N && deDos() !== coteDos) changerCote();
  compter('balayer', () => balayer(secondes));
  if (N) {
    compter('vignettes', () => servirVignettes(secondes));
    compter('nettes', () => servirNettes(secondes, dt));
    compter('page', () => servirPage(secondes));
    compter('fenêtres', () => servirFenetres(secondes, dt));
    if (mesures.parcours && !mesures.parcours.fini) {
      const st = mesures.parcours.stats;
      st.manquantesMax = Math.max(st.manquantesMax, mesures.manquantes);
      st.manquantesFinesMax = Math.max(st.manquantesFinesMax, mesures.manquantesFines);
    }
  }
  if (maille) maille.material.uniforms.uTemps.value = secondes;
  compter('anneaux, échelle', () => { estomperEchelle(secondes); suivreSaisie(); suivreAnneaux(); suivreLiens(); suivreTextesLus(); sceneFlora.image(maintenant); });
  if (laboVoulu && !labo && N && performance.now() - t0Jeu > 6000) chargerLabo();
  if (labo) labo.image();
  compter('rendu 3D', () => renderer.render(scene, camera));
  compter('loupe', () => dessinerLoupe(dt));

  if (premiere && N) { premiere = false; mesures.chargement.premiereImage = performance.now() - t0Jeu; }
  if (maintenant - dernierAffichage > 500) {
    mesures.tuilesParSec = (mesures.tuilesCompte - dernierCompteTuiles) / ((maintenant - dernierAffichage) / 1000);
    dernierCompteTuiles = mesures.tuilesCompte;
    dernierAffichage = maintenant;
    if (N) compter('mesures', () => afficherMesures());
  }
}

const f0 = n => Math.round(n).toLocaleString('fr-CA');
const f1 = n => n.toLocaleString('fr-CA', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
function afficherMesures() {
  const im = mesures.images;
  const moy = im.reduce((a, b) => a + b, 0) / im.length;
  const pire = Math.max(...im);
  const ch = mesures.chargement;
  const memJs = performance.memory ? f0(performance.memory.usedJSHeapSize / 1e6) + ' Mo' : 'non mesurée';
  const octetsNettes = nettes.reduce((a, n) => a + (n.i >= 0 ? n.canvas.width * n.canvas.height * 4 : 0), 0);
  const gpu = (2 * TAILLE_PLANCHE * TAILLE_PLANCHE * 4 + N * 10 * 4 + octetsNettes) / 1e6;
  const info = renderer.info.render;
  let txt = `${VERSION_VUE}   ${f0(1000 / moy)} i/s  (pire ${f0(pire)} ms)   ${f0(N)} spicae   à-coups ${f0(mesures.nLentes)}\n`;
  // détail fermé (ou mesures cachées) : la première ligne seulement ; tout recalculer et
  // réécrire toutes les demi-secondes coûtait un à-coup (essai, 7 déc.)
  if (elMesures.classList.contains('replie') || (!mesuresVisibles && N > 0)) {
    const l = txt.trimEnd();
    if (elMesures._ligne !== l) { elMesures._ligne = l; elMesures.textContent = l; }
    appliquerMesures();
    window.__mesures = { ...mesures, moy, pire, images: undefined, vue: { ...vue }, ex };
    return;
  }
  elMesures._ligne = null;
  txt += `<span class="detail">`;
  txt += `à l'écran ${f0(mesures.enEcran)} · vignettes ${f0(mesures.vignettes)} · nettes ${mesures.nettes} · page ${mesures.page}\n`;
  txt += `manquantes ${f0(mesures.manquantes)} · fines ${f0(mesures.fines)}/${f0(mesures.finesVoulues)} · peintes ${f0(mesures.tuilesParSec)}/s\n` +
    `planches ${f0(petite.cases - petite.libres.length)}/${f0(petite.cases)} et ${f0(fine.cases - fine.libres.length)}/${f0(fine.cases)}\n`;
  txt += `appels de dessin ${info.calls} · triangles ${f0(info.triangles)}\n`;
  txt += `mémoire JS ${memJs} · carte graphique ≈ ${f0(gpu)} Mo\n`;
  if (mesures.tiktok) {
    const tk = mesures.tiktok, c = tk.compte;
    txt += `mon export : ${f0(tk.n)} vidéos (❤️ ${f0(c.aimee)} · ⭐ ${f0(c.favori)} · 🔁 ${f0(c.repost)}) · ${f1(tk.mo)} Mo lus en ${f1(tk.lecture / 1000)} s · ignorées ${f0(tk.ignorees)}\n`;
    const ec = captures.etat();
    if (!captures.dansLAppli) txt += `captures : seulement dans l'application Florilège\n`;
    else if (ec) txt += `captures : ${f0(ec.faites)} faites (${f0(ec.seance)} cette fois)${ec.aRefaire ? ' · ' + f0(ec.aRefaire) + ' anciennes à refaire en grand' : ''} · en attente ${f0(ec.attente)} · vides ${f0(ec.vides)} · échecs ${f0(ec.echecs)} · une toutes les ${f0(ec.cadence / 1000)} s${ec.bloque ? ' · ARRÊTÉ : ' + ec.bloque : ''}${CAPTURES_TIKTOK ? '' : ' · EN PAUSE'}${ec.enCours ? ' · en cours' : ''}\n`;
    txt += `vidéos montrées en image : ${f0(S.filter(x => x.capturee).length)}\n`;
    txt += `pose ${f1(ch.pose / 1000)} s · première image ${f1((ch.premiereImage || 0) / 1000)} s\n`;
  } else if (mesures.photos) {
    const ph = mesures.photos, st = photos.stats;
    txt += `photos ${f0(ph.n)} lues en ${f1(ph.lecture / 1000)} s · (${ph.choix} choix) · dates : EXIF ${f0(ph.sources.exif)}, nom ${f0(ph.sources.nom)}, jour ${f0(ph.sources.jour)}, fichier ${f0(ph.sources.fichier)}\n`;
    txt += `décodées : petites ${f0(st.petites)} (intégrées ${f0(st.intégrées)}, ${f1(st.petites ? st.msPetites / st.petites : 0)} ms) · moyennes ${f0(st.moyennes)} (${f0(st.moyennes ? st.msMoyennes / st.moyennes : 0)} ms) · grandes ${f0(st.grandes)} (${f0(st.grandes ? st.msGrandes / st.grandes : 0)} ms) · échecs ${f0(st.echecs)} · en attente ${f0(photos.enAttente())} + ${f0(photos.decodagesLourds())} lourds\n`;
    txt += `pose ${f1(ch.pose / 1000)} s · première image ${f1((ch.premiereImage || 0) / 1000)} s\n`;
  } else
  txt += `chargement : ${f1(ch.mo)} Mo en ${f1(ch.telechargement / 1000)} s · lecture ${f1(ch.lecture / 1000)} s · pose ${f1(ch.pose / 1000)} s · première image ${f1((ch.premiereImage || 0) / 1000)} s\n`;
  if (bilanX) {
    const b = bilanX, f3 = v => v.toLocaleString('fr-CA', { maximumFractionDigits: 3 });
    txt += b.parSens
      ? `X par le sens : ${b.places} places · écarts ${b.ecarts.length ? f3(Math.min(...b.ecarts)) + ' à ' + f3(Math.max(...b.ecarts)) : '—'} · douceur ${f3(b.douceur)} · ${f0(b.parUnite)} couloirs par unité (densité ×${f1(Math.pow(2, densiteX))}) · conversations : ${f0(b.parSens)} par le sens, ${f0(b.parTemps)} par le temps, sur ${f0(b.largeurConv)} couloirs${b.largeurTikTok ? ` (TikTok ${f0(b.largeurTikTok)})` : ''}`
        + (b.videosSens || b.videosTemps ? ` · vidéos : ${f0(b.videosSens)} par le sens (douceur ${f3(b.douceurVideos || 0)}), ${f0(b.videosTemps)} par le temps${b.loin != null ? `, ${f0(b.loin)} loin de tous les groupes` : ''}` : '')
        + (b.agendaSens || b.agendaTemps ? ` · agenda : ${f0(b.agendaSens)} par le sens (douceur ${f3(b.douceurAgenda || 0)}), ${f0(b.agendaTemps)} par le temps${b.loinAgenda != null ? `, ${f0(b.loinAgenda)} vecteurs loin de tous les groupes` : ''}` : '')
        + (b.notesSens || b.notesTemps ? ` · notes : ${f0(b.notesSens)} par le sens (douceur ${f3(b.douceurNotes || 0)}), ${f0(b.notesTemps)} par le temps${b.loinNotes != null ? `, ${f0(b.loinNotes)} vecteurs loin de tous les groupes` : ''}` : '') + '\n'
      : `X : ${f0(b.n)} conversations, pas encore d'ordre de groupes (entrevue de Flora)\n`;
  }
  { const n = S.filter(s => s.lien in mainsX).length; if (n) txt += `X à la main : ${f0(n)} carte${n > 1 ? 's' : ''} déplacée${n > 1 ? 's' : ''}\n`; }
  { const p = pasParLeSens(); if (p) txt += `pas encore par le sens : ${p}\n`; }
  {   // les sessions tenues ailleurs (sessions.js) : l'épreuve des onglets et des notifications
    const b = sessions.bilan(), e = sessions.etat();
    if (b.sessions || b.notifs.size || b.sansId || sessions.possible()) {
      const liste = m => [...m].sort((x, y) => y[1] - x[1]).map(([nom, k]) => `${nom} ${f0(k)}`).join(', ');
      txt += `sessions ailleurs : ${f0(b.sessions)}${b.par.size ? ' (' + liste(b.par) + ')' : ''}${b.appli ? `, dont ${f0(b.appli)} dans une appli` : ''} · onglets ${e.onglets ? 'notés' : 'non notés'} · notifications ${e.notifications ? 'écoutées' : 'non permises'}`
        + (b.notifs.size ? ` : ${liste(b.notifs)}, dernière ${dateFr.format(b.derniereNotif.t)} (${b.derniereNotif.app})` : '')
        + (b.sansId ? ` · ${f0(b.sansId)} adresses d'IA sans conversation (dernière : ${b.dernierSansId.url.slice(0, 60)})` : '')
        + (b.dernierAppli ? ` · dernier titre lu dans l'appli ${b.dernierAppli.service} : « ${b.dernierAppli.titre} »${b.dernierAppli.retenu ? '' : ' (pas pris pour une conversation)'}` : '') + '\n';
    }
  }
  txt += `écran ${innerWidth}×${innerHeight} × ${DPR} · planches ${TAILLE_PLANCHE} px · ${modeTemps === 'resserre' ? 'temps resserré (nuit ' + (hNuit / H).toFixed(1) + ' cartes, ' + tempsR.grandsVides.length + ' vides de plus d’un jour)' : modeTemps === 'rythme' ? 'temps au rythme' : 'temps droit'}\n`;
  if (mesures.parcours) {
    const st = mesures.parcours.stats;
    const d = (mesures.parcours.fini ? st.duree : performance.now() - st.debut) / 1000;
    txt += `parcours ${mesures.parcours.interrompu ? 'interrompu' : mesures.parcours.fini ? 'fini' : 'en cours'} : ${f0(st.images / d)} i/s en moyenne, ${st.aCoups25} images > 25 ms, ${st.aCoups50} > 50 ms, pire ${f0(st.pire)} ms, manquantes au plus ${f0(st.manquantesMax)} (fines ${f0(st.manquantesFinesMax)})\n`;
  }
  // les à-coups : depuis le dernier appel (ou le chargement)
  {
    const ms = v => `${f0(v)} ms`;
    const depuis = (performance.now() - mesures.depuis) / 1000;
    txt += `à-coups depuis ${mesures.parAppel ? "le dernier appel" : "le chargement"} (${f0(depuis)} s) : ${f0(mesures.nLentes)} images > 50 ms sur ${f0(mesures.nImages)}\n`;
    const lourds = [...chronoTotal].sort((a, b) => b[1] - a[1]).slice(0, 6);
    if (lourds.length) txt += `le plus lourd en tout : ${lourds.map(([k, v]) => `${k}${DANS.has(k) ? ' (dans)' : ''} ${ms(v)}`).join(' · ')}\n`;
    for (const l of mesures.lentes.slice(-4).reverse())
      txt += `  ${ms(l.duree)} = ${l.parts.slice(0, 4).map(([k, v]) => `${k} ${f0(v)}`).join(' · ')}${l.parts.length ? ' · ' : ''}reste ${f0(l.reste)}\n`;
    const nav = mesures.navigateur;
    if (nav.length) {
      const pireMEP = Math.max(...nav.map(e => e.miseEnPage)), moyMEP = nav.reduce((a, e) => a + e.miseEnPage, 0) / nav.length;
      txt += `navigateur : ${nav.length} images longues · mise en page moyenne ${ms(moyMEP)}, pire ${ms(pireMEP)} · scripts pire ${ms(Math.max(...nav.map(e => e.scripts)))}\n`;
      const sc = [...navScripts].sort((a, b) => b[1].ms - a[1].ms).slice(0, 6);
      for (const [nom, v] of sc) txt += `  script ${nom} : ${ms(v.ms)} en ${v.n} fois, pire ${ms(v.pire)}${v.force > 1 ? `, dont mise en page forcée ${ms(v.force)}` : ''}\n`;
    }
  }
  const t = flora.touches();
  const tt = Object.entries(t).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(' · ');
  if (tt) txt += `touché dans Flora : ${tt}\n`;
  txt += `</span>`;
  elMesures.innerHTML = txt.trimEnd();
  appliquerMesures();
  window.__mesures = { ...mesures, moy, pire, images: undefined, vue: { ...vue }, ex };   // pour les tests automatiques
}

// ─── Boutons ─────────────────────────────────────────────────────────────
const boutons = {
  tout: document.getElementById('tout'), plisser: document.getElementById('plisser'),
  incliner: document.getElementById('incliner'), debout: document.getElementById('debout'), parcours: document.getElementById('parcours'),
  detail: document.getElementById('detail'), jeu: document.getElementById('jeu'), cote: document.getElementById('cote'),
  deplier: document.getElementById('deplier'),
};
{
  const curseur = document.getElementById('largeurX'), val = document.getElementById('largeurXval');
  curseur.value = largeurX; val.textContent = '×' + largeurX.toFixed(1);
  curseur.addEventListener('input', () => {
    largeurX = +curseur.value; val.textContent = '×' + largeurX.toFixed(1);
    placerCamera(); derniereVue = '';
    for (const nt of nettes) { nt.i = -1; nt.maille.visible = false; }
  });
  curseur.addEventListener('change', garderPrefVue);
}
{
  // la densité en X des conversations (sens-x.js) : ×2, deux fois plus serrées
  const c = document.getElementById('densiteX'), v = document.getElementById('densiteXval');
  const dire = () => { v.textContent = '×' + Math.pow(2, densiteX).toFixed(2).replace('.', ',').replace(/,?0+$/, ''); };
  c.value = densiteX; dire();
  let attente = 0;
  c.addEventListener('input', () => {
    densiteX = +c.value; dire();
    if (attente || !N) return;
    attente = requestAnimationFrame(() => { attente = 0; reposerX(); });
  });
  c.addEventListener('change', garderSensX);
}
{
  // la lenteur des venues de l'appel (×1 : les durées de base)
  const cL = document.getElementById('lenteur'), vL = document.getElementById('lenteurVal');
  const direL = () => { vL.textContent = '×' + lenteur.toFixed(2).replace('.', ',').replace(/,?0+$/, ''); };
  cL.value = lenteur; direL();
  cL.addEventListener('input', () => { lenteur = +cL.value; direL(); });
  cL.addEventListener('change', () => { try { localStorage.setItem(CLE_LENTEUR, String(lenteur)); } catch (_) { /* rien */ } });
  // les liens proposés dans TikTok (capture-liens.js) : à gauche prudente, à droite généreuse ;
  // on lit combien une vidéo doit ressortir des autres pour être proposée
  const cG = document.getElementById('generosite'), vG = document.getElementById('generositeVal');
  if (cG) {
    const direG = () => { const e = captureLiens.reglages(+cG.value).ecarts; vG.textContent = e.toFixed(e % 1 ? 1 : 0).replace('.', ',') + ' écart' + (e > 1 ? 's' : ''); };
    cG.value = captureLiens.lireGenerosite(); direG();
    cG.addEventListener('input', direG);
    cG.addEventListener('change', () => captureLiens.ecrireGenerosite(+cG.value));
  }
  const curseur = document.getElementById('zDefaut'), val = document.getElementById('zDefautVal');
  const dire = () => { val.textContent = (zDefaut > 0 ? '+' : '') + zDefaut.toFixed(1).replace('.', ','); };
  curseur.value = zDefaut; dire();
  curseur.addEventListener('input', () => {
    zDefaut = +curseur.value; dire();
    appliquerProfondeurs(); remplirPositions(); derniereVue = '';
    for (const nt of nettes) { nt.i = -1; nt.maille.visible = false; }
  });
  curseur.addEventListener('change', garderPrefVue);
}
{
  // resserrer le temps : la hauteur d'une nuit, du temps droit à un peu plus d'une carte
  const c = document.getElementById('resserrer'), v = document.getElementById('resserrerVal');
  const versNuit = p => NUIT_DROITE * Math.pow(NUIT_SERREE / NUIT_DROITE, p / 100);
  const dire = () => {
    const k = hNuit / H;
    v.textContent = hNuit >= NUIT_DROITE - 0.01 ? 'temps droit' : `nuit : ${k < 10 ? k.toFixed(1).replace('.', ',') : Math.round(k)} cartes`;
  };
  c.value = Math.round(100 * Math.log(hNuit / NUIT_DROITE) / Math.log(NUIT_SERREE / NUIT_DROITE)); dire();
  let attente = 0;
  c.addEventListener('input', () => {
    hNuit = versNuit(+c.value); dire();
    if (attente) return;
    attente = requestAnimationFrame(() => {
      attente = 0;
      ancrerA(0);
      const tCentre = tDe(vue.y), echelleAvant = vueEnsemble().dist;
      if (modeTemps !== 'resserre') {
        modeTemps = 'resserre'; boutons.plisser.textContent = 'Temps resserré'; boutons.plisser.classList.remove('actif');
      }
      reposerLeTemps(tCentre, echelleAvant);
    });
  });
  c.addEventListener('change', garderPrefVue);
}
boutons.deplier.addEventListener('click', () => {
  if (!plisMain.length) { montrerMessage('Aucun pli. Pour plier : dis à Flora entre quoi et quoi, ou entoure un passage puis « Plier jusqu\'à… ».', 6000); return; }
  plisMain = []; garderPlis();
  plierTout(); remplirPositions(); derniereVue = '';
  for (const nt of nettes) { nt.i = -1; nt.maille.visible = false; }
});
boutons.jeu.value = JEU;
boutons.jeu.addEventListener('change', () => {
  params.delete('export');   // choisir un jeu, c'est quitter l'export (sinon ?export=1 l'emporte)
  params.set('jeu', boutons.jeu.value); location.search = params.toString();
});
boutons.tout.addEventListener('click', () => volerVers({ ...vueEnsemble(), incl: vue.incl }));
const MODES = { resserre: ['droit'], droit: ['rythme'], rythme: ['resserre'] };   // le bouton passe de l'un à l'autre
boutons.plisser.addEventListener('click', () => {
  ancrerA(0);
  const tCentre = tDe(vue.y), echelleAvant = vueEnsemble().dist;
  modeTemps = MODES[modeTemps][0];
  boutons.plisser.textContent = { droit: 'Temps droit', resserre: 'Temps resserré', rythme: 'Temps au rythme' }[modeTemps];
  boutons.plisser.classList.toggle('actif', modeTemps !== 'resserre');
  reposerLeTemps(tCentre, echelleAvant);
});
// Y change, et avec lui l'arrangement en couloirs : on repose tout
function reposerLeTemps(tCentre, echelleAvant) {
  poser(); appliquerProfondeurs();
  vue.y = yDe(tCentre);
  const ens = vueEnsemble();
  distMax = ens.dist * 1.6;
  vue.dist *= ens.dist / echelleAvant;
  remplirPositions();
  for (const nt of nettes) { nt.i = -1; nt.maille.visible = false; }
  derniereVue = '';
}
// La ligne du maintenant suit l'horloge (Perig, 16 déc. : « elle est toujours en retard ») :
// le présent était l'heure du chargement de la page, et l'appli reste ouverte des jours.
// Toutes les minutes, et au retour dans l'appli, le présent avance et le temps est reposé
// (le temps écoulé depuis est resserré comme le reste). La vue garde le moment qu'elle
// regardait ; si elle regardait le présent, elle le suit. Jamais pendant un geste, un vol
// ou un ballet : on attend la minute suivante.
function avancerLePresent() {
  if (Date.now() - tMaintenant < 60e3 || doigts.size || vol || ballet.actif()) return;
  ancrerA(0);   // l'œil ne bouge pas : « au présent » se mesure au plan des cartes ordinaires
  const yAvant = vue.y, auPresent = Math.abs(vue.y) < vue.dist * TAN;
  const tCentre = tDe(vue.y), echelleAvant = vueEnsemble().dist;
  tMaintenant = Date.now();
  reposerLeTemps(tCentre, echelleAvant);
  if (auPresent) { vue.y = yAvant; remplirPositions(); derniereVue = ''; }
}
setInterval(avancerLePresent, 60e3);
document.addEventListener('visibilitychange', () => { if (!document.hidden) avancerLePresent(); });
const INCLINAISONS = [0, 0.6, 1.25];
boutons.incliner.addEventListener('click', () => {
  const k = (INCLINAISONS.findIndex(a => Math.abs(a - vue.incl) < 0.05) + 1) % INCLINAISONS.length;
  boutons.incliner.classList.toggle('actif', k > 0);
  volerVers({ x: vue.x, y: vue.y, dist: vue.dist, incl: INCLINAISONS[k] }, 900).then(garderPrefVue);
});
boutons.debout.classList.toggle('actif', debout);
boutons.incliner.classList.toggle('actif', (+prefVue.incl || 0) > 0.01);
boutons.debout.addEventListener('click', () => {
  debout = !debout;
  boutons.debout.classList.toggle('actif', debout);
boutons.incliner.classList.toggle('actif', (+prefVue.incl || 0) > 0.01);
  if (maille) maille.material.uniforms.uDebout.value = debout ? 1 : 0;
  garderPrefVue();
});
boutons.parcours.addEventListener('click', parcours);
// Vue normale : revenir à la vue habituelle d'un seul geste, d'où qu'on soit :
// de face, à plat, panneaux couchés, temps resserré, Z à zéro. Les plis faits à la
// main et la largeur choisie restent (ce sont des choix, pas des égarements).
document.getElementById('vue-normale').addEventListener('click', () => {
  while (modeTemps !== 'resserre') boutons.plisser.click();
  if (debout) boutons.debout.click();
  if (hasard) document.getElementById('hasard').click();
  boutons.incliner.classList.remove('actif');
  volerVers({ x: vue.x, y: vue.y, z: vue.z, dist: vue.dist, incl: 0, tour: 0 }, 1100).then(garderPrefVue);
});
boutons.cote.addEventListener('click', () => retourner(-1));
document.getElementById('largeur').addEventListener('click', () => proposerLargeur(true));
let hasard = false;
document.getElementById('hasard').addEventListener('click', e => {
  hasard = !hasard;
  profondeursAuHasard(hasard);
  e.currentTarget.classList.toggle('actif', hasard);
  e.currentTarget.textContent = hasard ? 'Z à zéro' : 'Z au hasard';
});

// ─── L'agenda du téléphone (agenda.js) ───────────────────────────────────
// Flora › Ouvrir › Agenda : la permission demandée une fois, puis chaque
// événement, passé ou à venir, posé à son heure. Ensuite l'application
// prévient à chaque changement de l'agenda (window.florilegeAgenda) : les
// cartes suivent l'agenda, et pour un événement à venir qui vient d'arriver,
// Flora accuse réception ; « Non » l'écarte de l'espace (il reste dans l'agenda).
function reposerAgenda(versLien) {
  if (!N) return;
  const incl = vue.incl;
  installer(posees);
  if (S.some(x => x.reelle)) brancherCaptures();
  vue.incl = incl;
  const i = versLien ? S.findIndex(x => x.lien === versLien) : -1;
  if (i >= 0) volerVers(cadrerSpica(i), 900);
}
const arrivesAgenda = new Map();   // id de la proposition → ids des événements
function relireAgenda({ annoncer = true } = {}) {
  const r = agenda.relire();
  if (r.change) { reposerAgenda(r.arrives.length === 1 ? 'agenda:' + r.arrives[0].id : ''); emettreFlora('flora:agenda', {}); }
  if (annoncer && r.arrives.length) {
    const id = 'agenda-' + Date.now().toString(36);
    arrivesAgenda.set(id, r.arrives.map(e => e.id));
    emettreFlora('flora:proposition', { id, nouvelle: true, resume: agenda.phraseArrivee(r.arrives) + (r.arrives.length > 1 ? ' Les garder dans l\'espace ?' : ' Le garder dans l\'espace ?') });
  }
  return r;
}
ecouterFlora('flora:reponse', ({ id, choix } = {}) => {
  const ids = arrivesAgenda.get(id);
  if (!ids) return;
  arrivesAgenda.delete(id);
  if (choix === 'accepte') { emettreFlora('flora:fait', { id, ok: true, message: 'Gardé, à son heure.' }); return; }
  for (const x of ids) agenda.ecarter(x);
  reposerAgenda('');
  emettreFlora('flora:fait', { id, ok: true, message: 'Écarté de l\'espace ; il reste dans l\'agenda.' });
});
// Choisir ses agendas : la liste de ceux du téléphone, cochés ou non.
const elAgendas = document.getElementById('choix-agendas');
function choisirAgendas() {
  const liste = agenda.agendas();
  const ul = elAgendas.querySelector('ul');
  ul.replaceChildren();
  if (!liste.length) { montrerMessage('Aucun agenda sur ce téléphone.'); return; }
  const deja = agenda.choisi();
  for (const a of liste) {
    const li = document.createElement('li'), l = document.createElement('label');
    const c = document.createElement('input'); c.type = 'checkbox'; c.value = a.id; c.checked = deja && a.choisi;
    const p = document.createElement('span'); p.className = 'pastille-agenda'; p.style.background = a.couleur;
    const t = document.createElement('span'); t.textContent = a.nom;
    if (a.compte && a.compte !== a.nom) { const k = document.createElement('span'); k.className = 'compte'; k.textContent = a.compte; t.append(k); }
    l.append(c, p, t); li.append(l); ul.append(li);
  }
  elAgendas.classList.add('visible');
}
elAgendas.querySelector('.annuler').addEventListener('click', () => elAgendas.classList.remove('visible'));
elAgendas.querySelector('.garder').addEventListener('click', () => {
  const ids = [...elAgendas.querySelectorAll('input:checked')].map(c => c.value);
  elAgendas.classList.remove('visible');
  agenda.choisir(ids);
  relireAgenda({ annoncer: false });
  montrerMessage(ids.length ? `${f0(agenda.spicae().length)} événements de ${ids.length > 1 ? ids.length + ' agendas' : '1 agenda'} dans l'espace, d'il y a un an à dans un an.` : 'Aucun agenda dans l\'espace.', 3500);
});
window.florilegeAgenda = () => {
  if (!agenda.permis()) return;
  if (!agenda.choisi()) { choisirAgendas(); return; }   // la première fois (ou avant le choix) : choisir d'abord
  const premiere = !agenda.actif();
  relireAgenda({ annoncer: !premiere });
  if (premiere) montrerMessage(`${f0(agenda.nombre())} événements de l'agenda dans l'espace, d'il y a un an à dans un an.`, 3500);
};
document.getElementById('agenda').addEventListener('click', () => {
  if (!agenda.possible()) { montrerMessage('L\'agenda du téléphone se lit dans l\'application Florilège (APK), pas dans le navigateur.'); return; }
  if (!agenda.permis()) { agenda.demander(); return; }   // la réponse revient par window.florilegeAgenda
  choisirAgendas();
});

// ─── Les sessions tenues ailleurs (sessions.js) ──────────────────────────
// Claude, ChatGPT, Kagi… ouverts dans un navigateur : l'application note l'adresse
// et le titre de l'onglet d'IA où l'on passe (Liseuse.java, par l'accessibilité) et
// écoute les notifications des applications d'IA (Veilleur.java). À chaque retour
// dans Florilège (window.florilegeSessions), la page prend ce qui a été noté : une
// carte par session, à l'heure de la dernière visite ; dorée quand elle a répondu
// depuis. Florilège ne lit rien des conversations (Perig, 10 déc., choix 5a).
function relireSessions() {
  const r = sessions.relire();
  if (r.change) { reposerAgenda(''); emettreFlora('flora:sessions', {}); }
  const attendent = sessions.toutes().filter(x => x.visites?.length && sessions.attend(x) && r.reconnues.some(y => y.cle === x.cle));
  if (attendent.length && !document.hidden)
    direFlora((attendent.length > 1 ? 'Ont répondu pendant ton absence : ' : 'A répondu pendant ton absence : ')
      + attendent.slice(0, 4).map(x => `${x.service} « ${x.titre} »`).join(', ') + '. Leur carte est dorée jusqu\'à ta prochaine visite.', 'sessions-reponses');
  return r;
}
window.florilegeSessions = (...a) => { verifierMisesAJour(); return relireSessions(...a); };   // (au retour dans l'application : et la version)
// un sommaire posé dans Flora (flora.js) : la carte le montre, et revient si elle était effacée
ecouterFlora('flora:sommaire', () => { corbeilleVue = corbeille.lire().length; relireSessions(); });
setTimeout(relireSessions, 1500);   // à l'ouverture (l'application appelle aussi à chaque retour)
// Flora › tout › Ouvrir › Sessions : où on en est, de quoi permettre ce qui manque, et la liste
// (Perig, 11 déc. : « une prolifération de fenêtres de session… lister toutes les fenêtres et
// les supprimer en bloc avec un X dans la conversation » ; puis : choisir la période et la
// provenance, sinon « ça risque de devenir impossible à gérer », et copier pour déboguer).
// Une ligne par carte : toucher y va, ✕ l'efface (corbeille : elle ne revient pas, même si on y
// retourne). Les filtres repeignent la même carte.
const PERIODES = [['2j', '2 jours', 2 * 864e5], ['1m', '1 mois', 30 * 864e5], ['tout', 'Tout', Infinity]];
const filtresSessions = new Map();   // carte de Flora → { periode, prov }
const provenance = s => s.service + (s.appli ? ' appli' : '');
function carteSessions({ periode = '2j', prov = '' } = {}) {
  const e = sessions.etat();
  const toutes = lignesSessions();
  const duree = (PERIODES.find(p => p[0] === periode) || PERIODES[0])[2];
  const dansPeriode = toutes.filter(s => Date.now() - s.t <= duree);
  const lignes = dansPeriode.filter(s => !prov || provenance(s) === prov);
  const l = [toutes.length ? `**Tes sessions ailleurs** : ${toutes.length} dans l'espace.` : '**Tes sessions ailleurs** : aucune encore.'];
  if (!e.onglets) l.push('Onglets d\'IA : pas encore. Il me faut « Flora (lasso) » dans Réglages › Accessibilité › Applications installées (si c\'est grisé : Réglages › Applications › Florilège › ⋮ › Autoriser les paramètres restreints).');
  if (!e.notifications) l.push('Notifications des IA : pas encore permises. Avec elles, la carte d\'une session s\'allume quand elle a répondu.');
  if (!sessions.LIRE_APPLIS_IA) l.push('Dans les applications d\'IA, je ne note plus rien : j\'y prenais pour des sessions ce qui passait en haut de l\'écran. Les onglets du navigateur continuent.');
  const choix = [];
  if (toutes.length) {
    const nomP = (PERIODES.find(p => p[0] === periode) || PERIODES[0])[1].toLowerCase();
    l.push(`${lignes.length ? lignes.length : 'Aucune'} ${prov ? `de ${prov} ` : ''}vue${lignes.length > 1 ? 's' : ''} ${periode === 'tout' ? 'en tout' : 'ces ' + nomP}. Touche une session pour y aller, ✕ pour l'effacer (corbeille : elle ne revient pas si tu y retournes).`);
    for (const [k, mot] of PERIODES) if (k !== periode) choix.push(['periode:' + k, mot]);
    const provs = new Map();
    for (const s of dansPeriode) provs.set(provenance(s), (provs.get(provenance(s)) || 0) + 1);
    if (provs.size > 1 || prov) {
      if (prov) choix.push(['prov:', 'Toutes provenances']);
      for (const [p, n] of [...provs].sort((a, b) => b[1] - a[1])) if (p !== prov) choix.push(['prov:' + p, `${p} (${n})`]);
    }
    for (const s of lignes.slice(0, 200)) choix.push(['aller:' + s.cle, nomSession(s)], ['x:' + s.cle, '✕']);
    if (lignes.length > 1) choix.push(['tout', `Effacer ces ${lignes.length}`]);
    const une = lignes.filter(s => (s.visites?.length || 1) === 1).length;
    if (une && une < lignes.length) choix.push(['une-visite', `Effacer celles vues une seule fois (${une})`]);
    if (lignes.length) choix.push(['copier', 'Copier la liste']);
  }
  if (!e.onglets) choix.push(['accessibilite', 'Ouvrir l\'accessibilité']);
  if (!e.notifications) choix.push(['notifications', 'Permettre les notifications']);
  return { texte: l.join('\n\n'), choix, lignes };
}
function direSessions() {
  if (!sessions.possible()) { montrerMessage('Les sessions ailleurs se notent dans l\'application Florilège (APK), pas dans le navigateur.'); return; }
  relireSessions();
  const f = { periode: '2j', prov: '' }, c = carteSessions(f);
  flora.fermerCommandes();
  const id = flora.direChoix({ texte: c.texte, choix: c.choix, source: 'sessions', liste: c.lignes.length > 0 });
  filtresSessions.set(id, f);
  flora.ouvrir(true);
}
// les cartes de session de l'espace, par service (le plus récent d'abord), puis de la plus récente
function lignesSessions() {
  const l = S.filter(x => x.session && x.cle);
  const recent = new Map();
  for (const s of l) recent.set(provenance(s), Math.max(recent.get(provenance(s)) || 0, s.t));
  return l.sort((a, b) => provenance(a) === provenance(b) ? b.t - a.t : recent.get(provenance(b)) - recent.get(provenance(a)));
}
const jourCourt = new Intl.DateTimeFormat('fr-CA', { day: 'numeric', month: 'short' });
function nomSession(s) {
  const n = s.visites?.length || 1;
  return `${s.service}${s.appli ? ' (appli)' : ''} · ${courtTitre(s.titre || '(titre pas encore lu)', 70)} — ${jourCourt.format(s.t)}${n > 1 ? `, ${n} visites` : ''}`;
}
async function copierTexte(texte) {
  try { await navigator.clipboard.writeText(texte); return true; }
  catch (_) {
    const z = document.createElement('textarea');
    z.value = texte; document.body.appendChild(z); z.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (_) { /* rien */ }
    z.remove(); return ok;
  }
}
function effacerSessions(liste) {
  const jetees = corbeille.jeter(liste.map(s => ({ lien: 'session:' + s.cle, titre: 'session, ' + nomSession(s), t: s.t })));
  if (jetees.length) reposerCorbeille();
  return jetees;
}
function choixSessions({ id, cle } = {}) {
  const c = String(cle || ''), f = filtresSessions.get(id) || { periode: '2j', prov: '' };
  const repeindre = () => { const k = carteSessions(f); filtresSessions.set(id, f); flora.remplacerChoix(id, { texte: k.texte, choix: k.choix, liste: k.lignes.length > 0 }); };
  if (c === 'accessibilite') sessions.ouvrirAccessibilite();
  else if (c === 'notifications') sessions.permettreNotifications();
  else if (c.startsWith('periode:')) { f.periode = c.slice(8); repeindre(); }
  else if (c.startsWith('prov:')) { f.prov = c.slice(5); repeindre(); }
  else if (c.startsWith('aller:')) {
    const k = S.findIndex(x => x.session && x.cle === c.slice(6));
    if (k >= 0) { flora.ouvrir(false); volerVers(cadrerSpica(k), 900); sceneFlora.montrerIndices([k], 4000); }
    else direFlora('Elle n\'est plus dans l\'espace.');
  } else if (c.startsWith('x:')) {
    effacerSessions(S.filter(x => x.session && x.cle === c.slice(2)));
  } else if (c === 'copier') {
    const { lignes } = carteSessions(f);
    copierTexte(sessions.pourCopier(lignes)).then(ok => direFlora(ok ? `Copiée : ${lignes.length > 1 ? lignes.length + ' sessions' : 'une session'}, avec leurs visites. Colle-la où tu veux.` : 'Je n\'ai pas pu copier.'));
    repeindre();
  } else if (c === 'tout' || c === 'une-visite') {
    const { lignes } = carteSessions(f);
    const jetees = effacerSessions(lignes.filter(s => c === 'tout' || (s.visites?.length || 1) === 1));
    if (!jetees.length) { direFlora('Il n\'y en avait plus.'); return; }
    flora.direChoix({
      texte: `Effacées : ${jetees.length > 1 ? jetees.length + ' sessions' : 'une session'}, dans la corbeille. « Ramène ce que j'ai effacé » les remet.`,
      choix: [['ramener:' + jetees[0].quand, 'Ramener']], source: 'corbeille',
    });
  }
}
ecouterFlora('flora:choix', m => { if (m?.source === 'sessions') choixSessions(m); });
// un choix fait dans la bulle par-dessus l'écran (sans l'espace) : elle l'a laissé ici, et a
// ouvert Florilège (flora.js)
function choixEnAttente() {
  let a = null;
  try { a = JSON.parse(localStorage.getItem('florilege-choix-en-attente') || 'null'); localStorage.removeItem('florilege-choix-en-attente'); } catch (_) { /* rien */ }
  if (!a || Date.now() - (a.quand || 0) > 5 * 60e3) return;
  if (a.source === 'version' && a.cle === 'recharger') { recharger(); return; }
  if (a.source === 'sessions') { if (!filtresSessions.has(a.id)) filtresSessions.set(a.id, a.filtres || { periode: '2j', prov: '' }); choixSessions(a); }
}
// la corbeille a pu changer dans la bulle : l'espace reposé au retour
let corbeilleVue = corbeille.lire().length;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  const n = corbeille.lire().length;
  if (n !== corbeilleVue) { corbeilleVue = n; reposerCorbeille(); }
  setTimeout(choixEnAttente, 300);
});
setTimeout(choixEnAttente, 2500);
// ─── Réparer les images en série (Perig, 20 déc. : « ça ne peut pas se faire un par un ») ───
// « répare les images de la semaine », Outils › Réparer en série : Flora compte les vidéos de
// la période sans image ou à l'écran de refus (jamais une bonne image), annonce, et
// l'application les fait une à la fois (Serie.java), l'image choisie seule. À la fin, une
// planche : toucher une image la refait à la main. Au premier refus de TikTok, arrêt net.
const aLancer = new Map();   // carte de Flora → { liste, nom }
let serieEnCours = null;      // { liste, nom, faites }
async function preparerSerie(texte = '', periode = null) {
  if (!captures.peutSerie() && !captures.peutSerieTikTok()) {
    if (captures.dansLAppli) flora.direChoix({ source: 'appli', choix: [['telecharger', 'Télécharger'], ['plus-tard', 'Plus tard']],
      texte: 'Cette version de l\'application ne sait pas encore réparer en série : il faut la nouvelle. Ouvre-la une fois téléchargée : elle s\'installe par-dessus l\'ancienne, rien n\'est perdu. Puis redemande-le-moi.' });
    else direFlora('Réparer les images, je ne le sais que dans l\'application (le téléphone).');
    return;
  }
  if (serieEnCours) { direFlora('Une série est déjà en cours.'); return; }
  const etat = serie.lireEtat();
  let p = texte ? serie.periodeDe(texte) : null;
  if (texte && serie.estReprise(texte) && etat.periode && !/\bpass[ée]s? r[ée]cents?\b|semaine|mois|jours?|hier|aujourd|janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|d[ée]cembre/i.test(texte)) p = etat.periode;
  if (periode) p = periode;   // celle du contrôle
  if (!p) p = serie.periodeDe('');
  if (p.recent) {   // le passé récent : les 2 000 cartes les plus récentes (comme Lire le passé récent)
    const ts = S.map(s => s.t).filter(Number.isFinite).sort((a, b) => b - a);
    p = { debut: ts[Math.min(1999, ts.length - 1)] ?? 0, fin: Date.now(), nom: 'le passé récent' };
  }
  const cartes = [];
  for (const s of S) {
    if (!s.tiktok || !(s.t >= p.debut && s.t <= p.fin)) continue;
    const idv = s.idv || captures.idDe(s.lien);
    if (!idv) continue;
    let refus = false;
    if (s.capturee) refus = !!(await imageARefaire(s.urlPetite || s.url))?.refus;
    cartes.push({ idv, t: s.t, auteur: machineDe(s)?.auteur || s.auteur || '', capturee: !!s.capturee, refus });
  }
  const liste = serie.aReparer(cartes, p, etat.echecs);
  serie.ecrireEtat({ ...etat, periode: { debut: p.debut, fin: p.fin, nom: p.nom } });
  if (!liste.length) { direFlora(serie.annonce(liste, p.nom)); return; }
  // la série guidée dans l'application TikTok, quand l'application la connaît (le lecteur à
  // intégrer est refusé depuis le 20 déc.)
  const guidee = captures.peutSerieTikTok();
  const lot = guidee ? serie.LOT_TIKTOK : serie.LOT;
  const id = flora.direChoix({ source: 'serie', texte: guidee ? serie.annonceTikTok(liste, p.nom) : serie.annonce(liste, p.nom),
    choix: [['lancer', `${guidee ? 'Ouvrir TikTok' : 'Lancer'} (${Math.min(lot, liste.length)})`], ['non', 'Plus tard']] });
  aLancer.set(id, { liste, nom: p.nom, guidee, lot });
  flora.ouvrir(true);
}
ecouterFlora('flora:choix', ({ id, source, cle } = {}) => {
  if (source !== 'serie' || !aLancer.has(id)) return;
  const d = aLancer.get(id);
  aLancer.delete(id);
  if (cle !== 'lancer') { direFlora('D\'accord. « Répare les images de la semaine » quand tu voudras.'); return; }
  const lot = d.liste.slice(0, d.lot || serie.LOT);
  serieEnCours = { liste: lot, nom: d.nom, faites: [], rates: new Map(), reste: d.liste.length - lot.length, guidee: !!d.guidee };
  if (!d.guidee) { flora.ouvrir(false); captures.reparerSerie(lot); return; }
  const r = captures.serieTikTok(lot);
  if (r === 'ok') { flora.ouvrir(false); return; }
  serieEnCours = null;
  direFlora({
    pastille: 'Il me faut ma pastille par-dessus l\'écran : Outils › Pastille, puis redemande-le-moi.',
    liseuse: 'Pour photographier TikTok, active « Flora (lasso) » dans Réglages › Accessibilité, puis redemande-le-moi.',
    tiktok: 'Je ne trouve pas l\'application TikTok sur le téléphone.',
  }[r] || 'Je n\'ai pas pu ouvrir TikTok (' + (r || 'sans réponse') + ').');
});
captures.quandSerie(e => {
  if (!e || !serieEnCours) return;
  if (e.quoi === 'faite') serieEnCours.faites.push(String(e.id));
  if (e.quoi === 'echec') serieEnCours.rates.set(String(e.id), { vue: e.vue || '', raison: e.raison || '', refus: !!e.refus });
  if (e.quoi !== 'fin') return;
  const sc = serieEnCours;
  serieEnCours = null;
  const etat = serie.lireEtat();
  const faites = (e.faites || []).map(String);
  serie.ecrireEtat({ ...etat, echecs: [...(etat.echecs || []).filter(x => !faites.includes(x)), ...(e.echecs || []).map(String)], dernier: { t: Date.now(), refus: !!e.refus, faites: faites.length, rates: (e.echecs || []).length, nom: sc.nom } });
  const restantes = (e.restantes || 0) + sc.reste;
  direFlora(serie.bilan(e, restantes, { guidee: sc.guidee }));
  flora.ouvrir(true);
  const rates = sc.liste.filter(v => sc.rates.has(String(v.id))).map(v => ({ ...v, ...sc.rates.get(String(v.id)) }));
  if (faites.length || rates.length) ouvrirPlanche(sc.liste.filter(v => faites.includes(String(v.id))), restantes > 0 && !e.refus, rates);
});
// Ce qu'on dit à Flora : avant « passé récent » (la lecture) et « répare son image » (une carte)
flora.intercepter(texte => {
  if (!serie.estDemande(texte)) return false;
  preparerSerie(texte).catch(e => direFlora('Je n\'ai pas pu compter les vidéos : ' + (e?.message || e)));
  return true;
}, { nom: 'images' });
document.getElementById('reparer-serie')?.addEventListener('click', () => preparerSerie('').catch(e => direFlora('Je n\'ai pas pu compter les vidéos : ' + (e?.message || e))));
// La réparation d'une vidéo retombée sur l'ancienne (lecteur à intégrer) : Flora dit pourquoi
window.florilegeRepli = r => direFlora({
  pastille: 'Je n\'ai pas pu ouvrir TikTok avec ma pastille par-dessus : il faut la permission « par-dessus les autres applis » (Outils › Pastille). En attendant, voici l\'ancienne réparation.',
  liseuse: 'Pour réparer dans TikTok, active « Flora (lasso) » dans Réglages › Accessibilité. En attendant, voici l\'ancienne réparation.',
  tiktok: 'Je ne trouve pas l\'application TikTok : voici l\'ancienne réparation.',
}[r] || 'Je n\'ai pas pu ouvrir TikTok (' + r + ') : voici l\'ancienne réparation.');
// La planche de révision : les images choisies, en grille ; toucher une image la refait à la
// main (la réparation d'une carte : la vidéo joue, on touche la bonne image).
let elPlanche = null;
function ouvrirPlanche(videos, suite, rates = []) {
  fermerPlanche();
  elPlanche = document.createElement('div');
  elPlanche.className = 'planche-serie';
  elPlanche.style.cssText = 'position:fixed;inset:0;z-index:60;background:#0b0b10;color:#e8e6df;display:flex;flex-direction:column;font:14px system-ui,sans-serif';
  const tete = document.createElement('div');
  tete.style.cssText = 'padding:12px 16px 6px';
  tete.textContent = (videos.length ? `Les ${videos.length} image${videos.length > 1 ? 's' : ''} choisie${videos.length > 1 ? 's' : ''}. ` : '')
    + (rates.length ? `Bordées de rouge : ce que j'ai vu là où j'ai échoué. ` : '')
    + 'Touche une image : la vidéo s\'ouvre, tu choisis toi-même.';
  const grille = document.createElement('div');
  grille.style.cssText = 'flex:1;overflow-y:auto;display:grid;grid-template-columns:repeat(4,1fr);gap:6px;padding:6px 16px';
  for (const v of videos) {
    const img = document.createElement('img');
    img.dataset.id = v.id;
    img.src = captures.urlCapture(v.id, true, Date.now());
    img.style.cssText = 'width:100%;aspect-ratio:9/16;object-fit:cover;border-radius:6px;background:#1c1c26';
    img.addEventListener('click', () => captures.reparer(v.id, v.auteur));
    grille.append(img);
  }
  for (const v of rates) {   // un échec : la dernière photo vue (l'écran de refus, souvent)
    const fig = document.createElement('div');
    fig.style.cssText = 'display:flex;flex-direction:column;gap:2px';
    const img = document.createElement('img');
    img.dataset.id = v.id;
    if (v.vue) img.src = v.vue;
    img.style.cssText = 'width:100%;aspect-ratio:9/16;object-fit:cover;border-radius:6px;background:#1c1c26;outline:2px solid #e0445a;outline-offset:-2px';
    img.addEventListener('click', () => captures.reparer(v.id, v.auteur));
    const mot = document.createElement('small');
    mot.textContent = v.refus ? 'écran de refus' : (v.raison || 'échec');
    mot.style.cssText = 'font-size:11px;color:#e0a0a8';
    fig.append(img, mot);
    grille.append(fig);
  }
  const pied = document.createElement('div');
  pied.style.cssText = 'display:flex;gap:8px;padding:8px 16px 16px';
  const bouton = (t, f) => { const b = document.createElement('button'); b.textContent = t; b.style.cssText = 'flex:1;padding:12px;border-radius:10px;border:1px solid #555;background:#1c1c26;color:#e8e6df;font:600 14px system-ui,sans-serif'; b.addEventListener('click', f); pied.append(b); };
  if (suite) bouton('Lot suivant', () => { fermerPlanche(); preparerSerie('reprends la réparation').catch(() => {}); });
  bouton('Fini', fermerPlanche);
  elPlanche.append(tete, grille, pied);
  document.body.append(elPlanche);
}
function fermerPlanche() { elPlanche?.remove(); elPlanche = null; }
function repeindrePlanche(id) {
  const img = elPlanche?.querySelector(`img[data-id="${CSS.escape(id)}"]`);
  if (img) img.src = captures.urlCapture(id, true, Date.now());
}

// « mes sessions », « liste des sessions », « efface les sessions » : la liste, sans l'IA
flora.intercepter(texte => {
  if (!/\b(?:mes|les|liste\w*|toutes? les|efface\w*(?: les)?)\s+(?:sessions?|fen[eê]tres? de sessions?)\b/i.test(texte) || !sessions.possible()) return false;
  direSessions();
  return true;
}, { nom: 'sessions' });
document.getElementById('sessions').addEventListener('click', direSessions);

// ─── Le passé récent, lu par Flora (Perig, 12 déc. : « 4b ») ─────────────
// Perig : « pour vraiment avoir des amas et les repousser en Z, il faut d'abord analyser
// l'espace, qui est extrêmement homogène présentement ». Flora › tout › Voir › Passé récent,
// ou « lis le passé récent » : les amas de ce qui s'est déposé depuis le 1er déc., trouvés
// entre les cartes elles-mêmes (amas.js), toutes sortes ensemble, sans les grands groupes ni
// rien déplacer. Toucher un amas : la vue le cadre et ses cartes s'entourent d'or, pour voir
// où il est éparpillé aujourd'hui. Plus fin, plus large ; Copier l'analyse, pour la séance.
const CLE_LECTURE = 'florilege-lecture-recente-v1';   // { id de la carte de Flora, seuil }
let lecture = null;   // { id, elements (tout l'espace, par lots), lots, lot (celui qu'on traite), depuis, sans, sansVecteur, base, fusions, r, noms, tour, part }
const jourDuMois = new Intl.DateTimeFormat('fr-CA', { day: 'numeric', month: 'long' });
const jourEtAnnee = new Intl.DateTimeFormat('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' });
// Les cartes dont on lit le sens, des plus récentes aux plus anciennes, par lots de
// VECTEURS_MAX sens distincts (Perig, 12 déc. : « 5b » ; puis « On devrait faire une batch
// récente, puis la précédente, etc. ») : e.lot, 0 le plus récent. Les amas se cherchent dans
// le lot qu'on traite ; les groupes et les centres d'intérêt proposent de ce lot d'abord, puis
// des lots d'avant (« le récent d'abord »). Rend { elements, lots: [{ depuis, jusqua }],
// sansVecteur: [[t, sorte]] }.
const TAILLE_LOT = +new URLSearchParams(location.search).get('lot-essai') || VECTEURS_MAX;   // (les essais : de petits lots)
async function elementsRecents() {
  const fin = Date.now();
  const conv = await magasinTelephone().tous().catch(() => new Map());
  const autres = await magasinElements().tous().catch(() => new Map());
  const parCle = new Map(), sansVecteur = [], lots = [];
  for (const s of S.filter(x => x.t <= fin).sort((a, b) => b.t - a.t)) {   // l'agenda à venir n'est pas du passé
    const genre = sorteDe(s)[0], k = cleSens(s);
    const v = k ? (s.conv ? conv.get(k) : autres.get(k)) : null;
    if (!v) { sansVecteur.push([s.t, genre]); continue; }
    if (!parCle.has(k)) {
      const lot = Math.floor(parCle.size / TAILLE_LOT);
      parCle.set(k, { cle: k, v, cartes: [], lot });
      if (!lots[lot]) lots[lot] = { depuis: s.t, jusqua: s.t };
    }
    const e = parCle.get(k);
    e.cartes.push(carteLue(s, genre));
    if (e.lot === lots.length - 1 && s.t < lots[e.lot].depuis) lots[e.lot].depuis = s.t;   // (une carte d'un sens déjà vu, plus bas, n'étire pas son lot)
  }
  return { elements: [...parCle.values()], lots, sansVecteur };
}
// les cartes sans vecteur d'une période : sorte → nombre
function sansDe(sansVecteur, { depuis, jusqua }) {
  const sans = new Map();
  for (const [t, g] of sansVecteur) if (t >= depuis && t <= jusqua) sans.set(g, (sans.get(g) || 0) + 1);
  return sans;
}
// une carte lue : son titre et son extrait ne se décrivent que si on les demande (tout
// l'espace se lit ; l'analyse copiée et les noms n'en montrent que quelques-unes)
function carteLue(s, genre) {
  let d = null;
  const decrite = () => d || (d = sceneFlora.decrire(s.i, true));
  return { i: s.i, lien: s.lien, t: s.t, genre, x: Math.round(s.x / (L * 1.12)),
    get titre() { return courtTitre(decrite().titre || '', 90); },
    get extrait() { return courtTitre(String(decrite().texte || decrite().titre || '').replace(/\s+/g, ' '), 160); } };
}
const nomAmas = (a, noms) => (noms && noms[a.n]) || a.nom || `amas ${a.n}`;
// ce qu'un groupe propose dans le lot qu'on lit ; les lots d'avant viendront à leur tour
// (Perig, 12 déc. : « Je ne veux pas faire des actions groupées de toute façon sur les vieilles
// choses » ; puis Revoir montrait « les anciens (perplexity) »)
const candidatsIci = (x, lot) => x.candidats.filter(c => (c.lot ?? 0) === lot);
const candidatsAvant = (x, lot) => x.candidats.filter(c => (c.lot ?? 0) > lot);
const etenduePhrase = a => a.x.etendue + 1 > 1 ? `sur ${f0(a.x.etendue + 1)} couloirs` : 'dans un seul couloir';
function carteLecture(lu) {
  const { r, sans, depuis, part } = lu;
  const nSans = [...sans.values()].reduce((a, b) => a + b, 0);
  const pasLus = nSans ? ` ; je ne lis pas ${f0(nSans)} autres (${[...sans].sort((a, b) => b[1] - a[1]).map(([g, k]) => `${g} ${f0(k)}`).join(', ')})` : '';
  const jour = (new Date(depuis).getFullYear() === new Date().getFullYear() ? jourDuMois : jourEtAnnee).format(depuis);
  const leJour = t => { const j = (new Date(t).getFullYear() === new Date().getFullYear() ? jourDuMois : jourEtAnnee).format(t); return new Date(t).getDate() === 1 ? j.replace(/^1 /, '1er ') : j; };
  const debut = lu.lot ? `**La période d'avant** (lot ${lu.lot + 1} sur ${lu.lots.length}), du ${leJour(depuis)} au ${leJour(lu.lots[lu.lot].jusqua)}`
    : `**Le passé récent**, depuis le ${leJour(depuis)}`;
  const groupes = (part ? part.groupes : []).filter(x => x.membres.length || x.candidats.length);
  if (!r && !groupes.length) return { texte: `**Le passé récent** : trop peu de cartes dont je lis le sens pour y voir des amas${pasLus}. Il me faut leurs vecteurs : Outils › Vectoriser les notes, l'agenda, les vidéos.`, choix: [] };
  const ici = lu.elements.filter(e => e.lot === lu.lot), total = ici.reduce((k, e) => k + e.cartes.length, 0);
  const l = [`${debut} : ${f0(total)} cartes dont je lis le sens${lu.lots.length > 1 ? ` (${f0(ici.length)} sens ; ${lu.lot + 1 < lu.lots.length ? `avant, ${lu.lots.length - lu.lot - 1 > 1 ? `${f0(lu.lots.length - lu.lot - 1)} autres lots` : 'un autre lot'} : la période d'avant les lit` : 'le plus ancien'})` : ''}${pasLus}.`];
  const lg = bilanLegendes();
  if (lg.total) l.push(`Vidéos partagées : ${f0(lg.lues)} sur ${f0(lg.total)} ont leur légende${lg.attente ? `, ${f0(lg.attente)} l'attendent` : ''}${lg.vides ? `, ${f0(lg.vides)} sans rien de lisible` : ''} ; une légende compte une fois vectorisée avec les vidéos.`);
  const choix = [];
  // les groupes gardés (la revue, les centres d'intérêt) : les leurs, et ce qui pourrait y entrer
  if (groupes.length) {
    const nCand = groupes.reduce((k, x) => k + candidatsIci(x, lu.lot).length, 0);
    l.push(`Tes groupes : ${f0(groupes.length)}${nCand ? ` ; ${f0(nCand)} cartes pourraient y entrer : **Revoir** les fait venir` : ''}. Touche un groupe pour le voir, le nettoyer ou l'effacer.`);
    for (const x of groupes) {
      const n = x.membres.reduce((k, e) => k + e.cartes.length, 0);
      const ici = candidatsIci(x, lu.lot), c = ici.reduce((k, y) => k + y.e.cartes.length, 0), plus = candidatsAvant(x, lu.lot).reduce((k, y) => k + y.e.cartes.length, 0);
      choix.push(['aller:g' + x.groupe.id, `✓ ${x.groupe.nom} — ${f0(n)} cartes${c ? ` · ${f0(c)} ${x.cherche ? 'proches' : 'pourraient y entrer'}` : ''}${plus ? ` · ${f0(plus)} dans les périodes d'avant` : ''}`]);
      if (ici.length) choix.push(['revoir:g' + x.groupe.id, 'Revoir']);
    }
  }
  l.push('**Un centre d\'intérêt** : tu le nommes, je fais venir les cartes qui en ont le sens, les plus proches d\'abord, et tu lances celles qui n\'en sont pas.');
  choix.push(['centre', 'Nommer un centre d\'intérêt']);
  if (r) {
    const xs = [...r.amas.flatMap(a => a.cartes), ...r.isolees].map(x => x.x);
    const signe = x => (x > 0 ? '+' : '') + f0(x);
    const x0 = Math.min(...xs), x1 = Math.max(...xs);
    l.push(`${groupes.length ? 'Dans le reste, j\'y vois' : 'J\'y vois'} **${r.amas.length} amas**${r.isolees.length ? ` et ${f0(r.isolees.length)} cartes isolées` : ''}, trouvés seule : des suggestions. Aujourd'hui, tout ça tient ${x0 === x1 ? `dans le couloir ${signe(x0)}` : `entre les couloirs ${signe(x0)} et ${signe(x1)}`} (0 est le milieu de l'espace).`);
    const epars = [...r.amas].sort((a, b) => b.x.etendue - a.x.etendue)[0];
    if (epars && epars.x.etendue > 2) l.push(`Le plus éparpillé, « ${nomAmas(epars, lu.noms)} », s'étend ${etenduePhrase(epars)}${epars.meles ? ` et se mêle à ${epars.meles} autre${epars.meles > 1 ? 's' : ''}` : ''}.`);
    l.push('Touche un amas : je le cadre et j\'entoure ses cartes d\'or. **Revoir** : ses cartes viennent à toi, page par page, et tu lances vers le haut ou le bas celles qui n\'en sont pas ; tu gardes les autres, puis tu le nommes.');
    for (const a of r.amas) choix.push(['aller:' + a.n, `${a.n} · ${nomAmas(a, lu.noms)} — ${f0(a.cartes.length)} cartes, ${etenduePhrase(a)}`], ['revoir:' + a.n, 'Revoir']);
    if (r.isolees.length) choix.push(['isolees', `Les isolées (${f0(r.isolees.length)})`]);
    // un amas de plus, ou de moins, s'il y en a
    if (seuilVoisin(r.vecteurs, r.fusions, r.seuil, +1) != null) choix.push(['fin', 'Plus fin']);
    if (seuilVoisin(r.vecteurs, r.fusions, r.seuil, -1) != null) choix.push(['large', 'Plus large']);
    choix.push(['copier', 'Copier l\'analyse']);
  }
  // le lot d'avant, celui d'après (Perig : « une batch récente, puis la précédente »)
  if (lu.lot + 1 < lu.lots.length) choix.push(['avant', 'La période d\'avant']);
  if (lu.lot > 0) choix.push(['apres', lu.lot === 1 ? 'Le passé récent' : 'La période d\'après']);
  return { texte: l.join('\n\n'), choix };
}
// lire : les groupes gardés prennent les leurs et ce qui pourrait y entrer (dans tout
// l'espace) ; les amas se cherchent parmi les cartes récentes d'aucun groupe
async function lireLecture(lu) {
  const g = lireGroupesAmas();
  lu.part = partager(lu.elements, g, { vecteurs: await vecteursDesGroupes(lu, g), lot: lu.lot });
  lu.parLien = new Map(lu.elements.flatMap(e => e.cartes.map(c => [c.lien, e])));
  couperLecture(lu);
}
// (re)couper les amas, à un autre seuil : l'arbre est gardé
function couperLecture(lu, seuil = null) {
  lu.r = lireAmas(lu.part.libres.filter(e => e.lot === lu.lot), { seuil, fusions: lu.fusions });
  if (lu.r) lu.fusions = lu.r.fusions;
  lu.noms = null;
  lu.tour = (lu.tour || 0) + 1;   // les noms d'une lecture précédente (plus fin, plus large) arrivent parfois après
}
// Ce qui représente une conversation pour un groupe (Perig, 12 déc. : « 4a ») : son passage le
// plus proche du centre du groupe, sans ce que sa sorte a en commun, plutôt que la moyenne de
// ses passages (vague : une conversation longue parle de beaucoup de choses). Un parcours des
// passages par groupe, dans le fil de calcul ; gardé tant que le groupe ne change pas. Sans
// passages (ou en panne) : la moyenne, comme avant.
const passagesParGroupe = new Map();   // signature du groupe → Map uuid → vecteur (avant la projection)
async function vecteursDesGroupes(lu, g) {
  const res = new Map();
  if (!lu.elements.some(e => e.cartes[0]?.genre === 'conversation')) return res;
  const ici = new Set(lu.elements.map(e => e.cle));
  for (const groupe of g.groupes) {
    const membres = lu.elements.filter(e => estDe(groupe, e));
    const q = centreBrut(membres, groupe.requete);
    if (!q) continue;
    const signe = `${groupe.id}|${groupe.cles.length}|${groupe.liens.length}|${groupe.requete ? 1 : 0}`;
    let vs = passagesParGroupe.get(signe);
    if (!vs) {
      try {
        const r = await chercheur().passages(q);
        vs = new Map(r.uuids.map((u, k) => [u, r.v.subarray(k * PASSAGE_DIM, (k + 1) * PASSAGE_DIM)]));
      } catch (_) { vs = null; }
      if (!vs) continue;
      passagesParGroupe.set(signe, vs);
    }
    res.set(groupe.id, new Map([...vs].filter(([u]) => ici.has(u)).map(([u, v]) => [u, projeter(v, lu.base)])));
  }
  return res;
}
function apresLecture(lu) {
  try { localStorage.setItem(CLE_LECTURE, JSON.stringify({ id: lu.id, seuil: lu.r ? lu.r.seuil : null, lot: lu.lot })); } catch (_) { /* rien */ }
  if (lu.r && lu.r.amas.length) emettreFlora('flora:nommer-amas', { id: lu.id, tour: lu.tour, amas: lu.r.amas.map(a => ({ n: a.n, taille: a.cartes.length, titres: a.extraits })) });
}
function allerAuLot(lu, lot) {
  lu.lot = lot;
  const p = lu.lots[lot] || { depuis: Date.now(), jusqua: Date.now() };
  lu.depuis = p.depuis;
  lu.sans = sansDe(lu.sansVecteur, lot ? p : { depuis: p.depuis, jusqua: Infinity });
  lu.fusions = null;
}
async function direLecture() {
  flora.fermerCommandes();
  // la lecture d'avant garde son texte, pas ses boutons : touchés, ils relisaient au lieu d'agir
  // (Perig, 12 déc. : « Si je clique Revoir, il se passe rien. Si je clique à nouveau… »)
  if (lecture) flora.remplacerChoix(lecture.id, { choix: [] });
  // jusqu'à deux mille cartes : quelques secondes sur le téléphone ; la carte le dit d'abord
  const id = flora.direChoix({ texte: '**Le passé récent** : je lis…', choix: [], source: 'lecture' });
  flora.ouvrir(true);
  await new Promise(ok => setTimeout(ok, 60));
  const { elements, lots, sansVecteur } = await elementsRecents();
  // le lot qu'on traitait (gardé d'une lecture à l'autre : la revue relit)
  let lot = 0;
  try { lot = Math.max(0, Math.min(lots.length - 1, JSON.parse(localStorage.getItem(CLE_LECTURE) || '{}').lot | 0)); } catch (_) { /* rien */ }
  // chaque carte comparée sans ce que toutes celles de sa sorte ont en commun (revue.js)
  const lu = { id, elements: sansLaSorte(elements), lots, sansVecteur, base: baseSansSorte(elements), fusions: null, r: null, noms: null };
  allerAuLot(lu, lot);
  await lireLecture(lu);
  lecture = lu;
  repeindreLecture();
  apresLecture(lu);
}
function repeindreLecture() {
  if (!lecture) return;
  const c = carteLecture(lecture);
  flora.remplacerChoix(lecture.id, { texte: c.texte, choix: c.choix, liste: c.choix.length > 0, garde: ['aller:', 'revoir:', 'centre', 'isolees', 'fin', 'large', 'copier', 'avant', 'apres'] });
}
// cadrer des cartes : toute leur étendue, en X et dans le temps
function cadrerCartes(is) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const i of is) { const s = S[i], y = yDe(s.t); x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { x: (x0 + x1) / 2, z: 0, y: (y0 + y1) / 2, incl: 0,
    dist: Math.max((y1 - y0 + H) * 1.25, (x1 - x0 + 2 * L) * 1.08 / camera.aspect, H * 6) / (2 * TAN) };
}
function montrerLecture(cartes, titre) {
  const ici = new Map(S.map(s => [s.lien, s.i]));
  const is = cartes.map(x => ici.get(x.lien)).filter(i => i !== undefined);
  if (!is.length) { direFlora('Ces cartes ne sont plus dans l\'espace.'); return; }
  flora.ouvrir(false);
  volerVers(cadrerCartes(is), 900);
  sceneFlora.montrerIndices(is, 20000, 400);
  montrerMessage(titre, 4500);
}
async function choixLecture({ id, cle } = {}) {
  const c = String(cle || '');
  if (!lecture || lecture.id !== id) {   // une carte d'avant (rechargée, ou une lecture plus ancienne)
    flora.remplacerChoix(id, { choix: [] });
    // un groupe garde son numéro d'une lecture à l'autre : le choix se fait dans celle d'aujourd'hui
    const duGroupe = /^(?:revoir|aller):g\d+$|^centre$/.test(c);
    if (!lecture || !duGroupe) await direLecture();
    if (duGroupe && lecture) await choixLecture({ id: lecture.id, cle: c });
    return;
  }
  const r = lecture.r;
  if (c.startsWith('aller:g')) menuGroupe(+c.slice(7));
  else if (c.startsWith('revoir:g')) { if (!revoirCandidats(+c.slice(8))) direFlora(rienDeNouveau(+c.slice(8))); }
  else if (c === 'centre') demanderCentre();
  else if (c.startsWith('revoir:')) revoirAmas(+c.slice(7));
  else if (c.startsWith('aller:')) {
    const a = r && r.amas.find(x => x.n === +c.slice(6));
    if (a) montrerLecture(a.cartes, `${nomAmas(a, lecture.noms)} · ${f0(a.cartes.length)} cartes · ${etenduePhrase(a)}`);
  } else if (c === 'isolees') {
    if (r) montrerLecture(r.isolees, `Les isolées · ${f0(r.isolees.length)} cartes`);
    repeindreLecture();
  } else if (c === 'avant' || c === 'apres') {
    const lot = lecture.lot + (c === 'avant' ? 1 : -1);
    if (lot < 0 || lot >= lecture.lots.length) { repeindreLecture(); return; }
    allerAuLot(lecture, lot);
    flora.remplacerChoix(lecture.id, { texte: lot ? '**La période d\'avant** : je lis…' : '**Le passé récent** : je lis…', choix: [] });
    await lireLecture(lecture);
    repeindreLecture();
    apresLecture(lecture);
  } else if (c === 'fin' || c === 'large') {
    const seuil = r && seuilVoisin(r.vecteurs, r.fusions, r.seuil, c === 'fin' ? +1 : -1);
    if (seuil != null) { couperLecture(lecture, seuil); apresLecture(lecture); }
    repeindreLecture();
  } else if (c === 'copier') {
    const groupes = (lecture.part ? lecture.part.groupes : []).map(x => ({ nom: x.groupe.nom, membres: x.membres.flatMap(e => e.cartes),
      candidats: x.candidats.flatMap(y => y.e.cartes.map(c => ({ ...c, ressemblance: y.ressemblance, ecart: y.ecart }))) }));
    const ok = r && await copierTexte(texteAnalyse(r, { depuis: lecture.depuis, sans: lecture.sans, noms: lecture.noms, groupes, sansSorte: true }));
    direFlora(ok ? `Copiée : la lecture du passé récent (${r.amas.length} amas, ${f0(r.cartes)} cartes, avec leur place en X). Colle-la dans la séance.` : 'Je n\'ai pas pu copier.');
    repeindreLecture();
  }
}
ecouterFlora('flora:choix', m => { if (m?.source === 'lecture') choixLecture(m).catch(e => direFlora('Je n\'ai pas pu le faire : ' + (e?.message || e))); });
// les noms donnés par l'IA (flora-cerveau.js), s'ils arrivent pour cette lecture
ecouterFlora('flora:amas-nommes', ({ id, tour, noms } = {}) => {
  if (!lecture || lecture.id !== id || (tour != null && tour !== lecture.tour) || !noms || typeof noms !== 'object') return;
  lecture.noms = Object.fromEntries(Object.entries(noms).map(([k, v]) => [k, courtTitre(String(v || ''), 50)]).filter(([, v]) => v));
  repeindreLecture();
});
flora.intercepter(texte => {
  if (!commandes.demandePasseRecent(texte)) return false;
  direLecture().catch(e => direFlora('Je n\'ai pas pu lire le passé récent : ' + (e?.message || e)));
  return true;
}, { nom: 'lecture' });
document.getElementById('passe-recent').addEventListener('click', () => direLecture().catch(e => direFlora('Je n\'ai pas pu lire le passé récent : ' + (e?.message || e))));

// ─── Le contrôle avant le rangement (controle.js ; Perig, 29 déc. : « ça prend un contrôle en premier ») ───
const texteAuPoint = s => controle.etatTexte({ conv: s.conv, texte: s.conv ? '' : texteLu(s.i),
  mien: [versoDe(s.lien), s.ecrit && !s.partage && !s.adresse && !s.imageRecue && !s.videoPartagee ? String(s.note ?? s.texte ?? '') : '', s.agenda ? s.titre : ''].filter(Boolean).join(' ') });
async function controlerPeriode(p) {
  const conv = await magasinTelephone().tous().catch(() => new Map()), autres = await magasinElements().tous().catch(() => new Map());
  const l = S.filter(s => !s.guide && s.t >= p.debut && s.t <= Math.min(p.fin ?? Infinity, Date.now())).sort((a, b) => b.t - a.t), cartes = [];
  for (const s of l) {
    const source = controle.sourceImage(s), k = cleSens(s);
    let image = null;
    if (source === 'TikTok') image = !s.capturee ? 'absente' : (await imageARefaire(s.urlPetite || s.url))?.refus ? 'refus' : 'bonne';
    else if (source) image = s.apercu?.image || s.imageRecue ? 'bonne' : 'absente';
    cartes.push({ id: s.lien, source, image, texte: texteAuPoint(s), vecteur: !!k && (s.conv ? conv : autres).has(k) });
  }
  return controle.controler(cartes);
}
const controles = new Map();   // carte de Flora → { p, r }
// Avant de rien signaler, Flora va chercher elle-même ce qui manque : la page de chaque vidéo TikTok (texte, paroles,
// image) et celle des liens sans aperçu. Lentement, les plus récentes d'abord ; trois refus de suite : elle s'arrête.
const RECOLTE_MAX = 150;
let recolteEnCours = null;
async function recolter(p, avance) {
  const l = S.filter(s => !s.guide && s.t >= p.debut && s.t <= Math.min(p.fin ?? Infinity, Date.now())).sort((a, b) => b.t - a.t);
  const vus = new Set(), aLire = [];
  for (const s of l) {
    if (s.tiktok && s.idv && peutChercher() && !vus.has(s.idv)) {
      vus.add(s.idv);
      const refus = !!s.capturee && !legendes[s.idv]?.couvre && !!(await imageARefaire(s.urlPetite || s.url))?.refus, m = versosMachine[s.idv], connu = legendes[s.idv];
      const manque = !s.capturee || refus || !(m && !m.erreur) && !(connu?.lu >= LU);
      if (manque && !(connu?.lu >= LU && (connu.vide || !connu.image))) aLire.push({ s, refus });
    } else if (!s.tiktok && s.ecrit && controle.sourceImage(s) && (!s.apercu || s.apercu.vide) && captures.peutApercu() && !relusControle.has(s.adresse)) aLire.push({ s, lien: true });
  }
  const total = Math.min(aLire.length, RECOLTE_MAX), b = { total, trouvees: 0, reste: aLire.length - total, sources: {} };
  const note = (nom, trouve, raison) => {
    const x = b.sources[nom] ||= { total: 0, trouvees: 0, raisons: {} };
    x.total++;
    if (trouve) { x.trouvees++; b.trouvees++; } else if (raison) x.raisons[raison] = (x.raisons[raison] || 0) + 1;
  };
  let refusSuite = 0;
  for (let k = 0; k < total; k++) {
    const { s, refus, lien } = aLire[k];
    if (lien) { avance(k, total); await relireLien(s); note(controle.sourceImage(s), s.apercu && !s.apercu.vide, 'rien de lisible sur la page'); continue; }
    if (refusSuite >= 3) { b.sources.TikTok.arret = (b.sources.TikTok.arret || 0) + 1; b.reste++; continue; }   // TikTok refuse : on le laisse, les autres continuent
    avance(k, total);
    const r = await lireUneVideo(s.idv, s.auteur || machineDe(s)?.auteur || '', { refus }).catch(e => ({ statut: 0, raison: 'panne chez moi : ' + (e?.message || e) }));
    refusSuite = r.l ? 0 : refusSuite + 1;
    note('TikTok', r.l && !r.l.vide, r.raison || 'page sans texte');
    await attendsControle(1200);
  }
  if (b.trouvees) emettreFlora('flora:legendes', {});
  return b;
}
async function direControle(p) {
  const h = p ? controle.horsBornes(p) : 'sans';
  if (h) {
    flora.direChoix({ source: 'controle-periode', texte: controle.refusDe(h, p), choix: [['3', 'Les trois derniers jours'], ['7', 'La dernière semaine'], ['30', 'Les trente derniers jours']] });
    flora.ouvrir(true); return;
  }
  if (recolteEnCours) { direFlora('Un contrôle est déjà en cours.'); return; }
  const periode = controle.direPeriode(p), id = flora.direChoix({ source: 'controle', texte: `Je regarde ${periode}…`, choix: [] });
  flora.ouvrir(true);
  let b = null;
  try {
    b = await (recolteEnCours = recolter(p, (k, n) => flora.remplacerChoix(id, { texte: `**Je vais chercher ce qui manque : ${f0(k + 1)} sur ${f0(n)}.** Le texte, les paroles et l'image, sur la page de chaque vidéo. Tu peux faire autre chose dans Florilège.`, choix: [] }, { discret: true })));
  } finally { recolteEnCours = null; }
  const r = await controlerPeriode(p), choix = [...(b.reste ? [['encore', `Continuer (${f0(b.reste)})`]] : []), ...controle.suites(r)];
  flora.remplacerChoix(id, { texte: controle.direRecolte(b) + controle.dire(r, periode), choix, garde: choix.map(c => c[0]) });
  controles.set(id, { p, r });
}
const rateControle = e => direFlora('Je n\'ai pas pu faire le contrôle : ' + (e?.message || e));
const derniersJours = n => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return { debut: +d, fin: Date.now() }; };
flora.intercepter(texte => {
  const p = periodeDans(texte);
  if (!controle.demande(texte, !!p)) return false;
  direControle(p && { debut: p.debut, fin: p.fin }).catch(rateControle);
  return true;
}, { nom: 'controle' });
document.getElementById('controle').addEventListener('click', () => direControle(null).catch(rateControle));
fonctions.declarer({ nom: 'controle', etat: async () => { const r = await controlerPeriode(derniersJours(3)); return `Depuis trois jours : ${f0(r.total)} cartes, dont ${f0(r.pret.length)} prêtes à ranger et ${f0(r.mince.length + r.rien.length)} au texte à compléter ; ${f0(Object.values(r.images).flat().length)} images à prendre.`; } });
ecouterFlora('flora:choix', ({ id, source, cle, mot } = {}) => {
  if (source === 'controle-periode') { direControle(derniersJours(+cle)).catch(rateControle); return; }
  if (source === 'controle-carte') { suivreControle(id, cle, mot); return; }
  if (source !== 'controle') return;
  const c = controles.get(id);
  if (!c) { direFlora('Ce contrôle date d\'avant le dernier chargement : redemande-le-moi.'); return; }
  if (cle === 'encore') { direControle(c.p).catch(rateControle); return; }
  if (cle === 'images') preparerSerie('', { ...c.p, nom: `la période ${controle.direPeriode(c.p)}` }).catch(rateControle);
  else if (cle === 'textes') uneParUneControle('textes', [...c.r.mince, ...c.r.rien], c.p);
  else if (cle === 'liens') uneParUneControle('liens', [...c.r.images.Instagram, ...c.r.images.Facebook], c.p);
  else if (cle === 'lire') emettreFlora('flora:vectoriser', {});
  else if (cle === 'ranger') rangerAvecFlora(c.p).then(r => { if (r.message) direFlora(r.message); }).catch(rateControle);
});
// une carte à la fois : ce que j'en ai, et ce qu'il faut pour la compléter
const enSerie = new Map();   // carte de Flora → { quoi, l, k, p, faites }
function uneParUneControle(quoi, l, p) { montrerControle({ quoi, l, k: 0, p, faites: 0 }); }
// Un lien sans texte : Flora relit d'abord la page elle-même, une fois, avant de rien demander (Perig, 29 déc. :
// « il y a rien, je peux juste aller sur la vidéo »)
const relusControle = new Set();
const surTikTok = s => !!s.tiktok || /tiktok\.com/i.test(s.adresse || '');
// Partie voir la vidéo, la personne revient : la même carte l'attend, la case ouverte (Perig, 29 déc. : « ça m'a
// envoyé sur TikTok et c'est tout, rien d'autre après »). Gardé dans le téléphone : pendant qu'on regarde TikTok,
// Android peut fermer la page de Florilège.
const CLE_SUITE = 'florilege-controle-suite-v1';
const garderSuite = c => { try { if (c) localStorage.setItem(CLE_SUITE, JSON.stringify({ quoi: c.quoi, l: c.l, k: c.k, p: c.p, faites: c.faites, parti: Date.now() })); else localStorage.removeItem(CLE_SUITE); } catch (_) { /* rien */ } };
function reprendreControle() {
  let c = null;
  try { c = JSON.parse(localStorage.getItem(CLE_SUITE)); } catch (_) { /* rien */ }
  if (!c || !Array.isArray(c.l)) return;
  garderSuite(null);
  if (Date.now() - c.parti > 2 * 3600e3) return;
  enSerie.clear();
  montrerControle({ ...c, retour: true }).then(() => flora.ouvrir(true)).catch(rateControle);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(reprendreControle, 500); });
setTimeout(() => depart.then(() => { if (!document.hidden) reprendreControle(); }), 3500);
const attendsControle = ms => new Promise(ok => setTimeout(ok, ms));
async function relireLien(s) {
  if (s.tiktok) {   // la légende d'une vidéo, redemandée une fois à TikTok
    const id = s.idv || captures.idDe(s.lien);
    if (!id || machineDe(s) || !s.videoPartagee || relusControle.has(id)) return;
    relusControle.add(id);
    legendes = { ...legendes }; delete legendes[id]; legendesEssayees.delete(id);
    chercherLegendes(0);
    for (let k = 0; k < 25 && !legendes[id]; k++) await attendsControle(400);
    return;
  }
  if (surTikTok(s)) return;   // un lien court dont le numéro n'est pas encore connu : la page ne dirait rien
  if (!s.ecrit || !s.adresse || (s.apercu && !s.apercu.vide) || !captures.peutApercu() || relusControle.has(s.adresse)) return;
  relusControle.add(s.adresse);
  const avant = s.apercu;
  captures.apercu(s.adresse, pageALire(s.adresse));
  for (let k = 0; k < 20 && s.apercu === avant; k++) await attendsControle(400);   // sa réponse, même vide
}
// la légende vient d'arriver (relue, ou gardée depuis la vraie page) : la carte de Flora suit
function controleRelu(adresse) {
  for (const [id, c] of enSerie) {
    const i = indiceDuLien(c.l[c.k]);
    if (c.quoi !== 'textes' || i < 0 || S[i].adresse !== adresse) continue;
    enSerie.delete(id);
    if (texteAuPoint(S[i]) === 'bon') { direFlora(`J'ai sa légende : « ${courtTitre(texteLu(i).replace(/\s+/g, ' '), 200)} ». Rien à écrire.`); c.faites++; c.k++; }
    montrerControle(c);
    return;
  }
}
async function montrerControle(c) {
  while (c.k < c.l.length && indiceDuLien(c.l[c.k]) < 0) c.k++;
  if (c.k >= c.l.length) { finControle(c); return; }
  const s = S[indiceDuLien(c.l[c.k])];
  if (c.quoi === 'textes') {
    await relireLien(s);
    if (texteAuPoint(s) === 'bon') { c.faites++; c.k++; await montrerControle(c); return; }   // relue : assez de texte, rien à demander
  }
  const lien = c.quoi === 'textes' && s.ecrit && s.adresse && !surTikTok(s) && captures.peutRevoir(), tt = c.quoi === 'textes' && surTikTok(s);
  const retour = c.retour; c.retour = false;
  const resume = c.quoi === 'textes' && s.tiktok ? machineDe(s)?.resume || '' : '', src = controle.sourceImage(s);
  const base = { nom: nomCarte(s.i), k: c.k + 1, n: c.l.length, source: '' };
  const texte = c.quoi === 'textes' ? controle.direCarte({ ...base, source: src || '', texte: texteLu(s.i), resume, lien, tiktok: tt, retour })
    : `**${base.k} sur ${base.n}** · ${base.nom} · ${src}\n\n` + (captures.peutRevoir() ? `**Ouvrir la page**, fais venir l'image dans le milieu clair, puis **Garder le texte et l'image**. Si ${src} le demande, connecte-toi une fois : la connexion reste là.` : 'La page ne s\'ouvre avec sa photo que dans l\'application, sur le téléphone.');
  const id = flora.direChoix({ source: 'controle-carte', texte, champ: c.quoi === 'textes' ? 'De quoi ça parle…' : '', annonce: false,
    choix: [...(lien ? [['ouvrir', 'Prendre sa légende sur la page']] : []), ...(tt ? [['voir', retour ? 'Revoir la vidéo' : 'Voir la vidéo dans TikTok']] : []), ...(c.quoi === 'textes' ? [['garder', 'Garder au dos'], ...(resume ? [['resume', 'Le résumé est juste']] : [])] : captures.peutRevoir() ? [['ouvrir', 'Ouvrir la page']] : []),
      ...(tt ? [] : [['aller', 'Regarder la carte']]), ['passer', c.quoi === 'liens' ? 'La suivante' : 'Passer'], ['fin', 'Arrêter']], garde: ['aller', 'ouvrir', 'voir'] });
  enSerie.set(id, c);
}
function suivreControle(id, cle, mot = '') {
  const c = enSerie.get(id), i = c ? indiceDuLien(c.l[c.k]) : -1;
  if (!c || i < 0) { direFlora('Cette carte date d\'avant le dernier chargement : refais le contrôle.'); return; }
  const s = S[i];
  if (cle === 'voir') { garderSuite(c); ouvrirLien(s.tiktok ? s.lien : s.adresse); return; }
  if (cle === 'aller') { garderSuite(c); flora.ouvrir(false); volerVers(cadrerSpica(i, 0.55)).then(() => sceneFlora.montrerIndices([i], 6000)); return; }
  if (cle === 'ouvrir') { captures.revoir(s.adresse); return; }
  enSerie.delete(id); garderSuite(null);
  if (cle === 'fin') { finControle(c); return; }
  const ajout = cle === 'garder' ? String(mot).trim() : cle === 'resume' ? machineDe(s)?.resume || '' : '';
  if (cle === 'garder' && !ajout) { direFlora('Écris ou dicte d\'abord quelques mots dans la case.'); montrerControle(c); return; }
  if (ajout) { garderVerso(s.lien, [versoDe(s.lien), ajout].filter(Boolean).join('\n')); c.faites++; }
  c.k++;
  montrerControle(c);
}
function finControle(c) {
  if (c.quoi === 'textes' && c.faites) direFlora(`${c.faites > 1 ? `${f0(c.faites)} cartes complétées` : 'Une carte complétée'}, au dos.`);
  direControle(c.p).catch(rateControle);
}

// ─── Où en est l'espace, pour de vrai (etat-espace.js ; Perig, 29 déc.) ───
const CLE_BILANS = 'florilege-etat-espace-v1';
async function bilanEspace() {
  const conv = await magasinTelephone().tous().catch(() => new Map()), autres = await magasinElements().tous().catch(() => new Map());
  const relies = new Set(liens.lireGardes().flatMap(l => [l.a, l.b]));
  return etatEspace.bilan(S.filter(s => !s.guide).map(s => {
    const k = cleSens(s), vecteur = !!k && (s.conv ? conv : autres).has(k);
    // une photo n'a pas de clé : ce qui est écrit au dos n'est pas encore lu pour son sens
    return { t: s.t, sorte: sorteDe(s)[0], reliee: relies.has(s.lien), vecteur, texte: !vecteur && !!k && (s.conv || !!texteLu(s.i).trim()) };
  }));
}
async function direEspace() {
  if (placement?.actif) { const j = await jugerCartes(); if (j) { conversationAires.etat(j); flora.ouvrir(true); return; } }
  const b = await bilanEspace();
  let gardes = null;
  try { gardes = JSON.parse(localStorage.getItem(CLE_BILANS)); } catch (_) { /* aucun */ }
  const { avant, liste } = etatEspace.garder(gardes, b);
  try { localStorage.setItem(CLE_BILANS, JSON.stringify(liste)); } catch (_) { /* rien */ }
  flora.direChoix({ source: 'etat-espace', texte: etatEspace.dire(b, { avant }), choix: etatEspace.suites(b), plie: false, garde: ['ranger:', 'lire'] });
  flora.ouvrir(true);
}
const lancerEtatEspace = () => direEspace().catch(e => direFlora('Je n\'ai pas pu compter ton espace : ' + (e?.message || e)));
flora.intercepter(texte => { if (!etatEspace.demande(texte)) return false; lancerEtatEspace(); return true; }, { nom: 'espace' });
document.getElementById('etat-espace').addEventListener('click', lancerEtatEspace);
fonctions.declarer({ nom: 'espace', etat: async () => { const t = (await bilanEspace()).tout; return `${f0(t.total)} cartes : ${f0(t.reliee)} reliées, ${f0(t.prete)} prêtes à ranger, ${f0(t.attente)} pas encore lues, ${f0(t.muette)} sans rien à lire.`; } });
ecouterFlora('flora:choix', async ({ source, cle } = {}) => {
  if (source !== 'etat-espace') return;
  if (cle === 'lire') { emettreFlora('flora:vectoriser', {}); return; }
  const k = +String(cle).split(':')[1], temps = etatEspace.bilan([]).temps;
  if (!temps[k]) return;
  const r = await rangerAvecFlora({ debut: Number.isFinite(temps[k].debut) ? temps[k].debut : null, fin: k ? temps[k - 1].debut - 1 : null }).catch(e => ({ message: e?.message || String(e) }));
  if (r.message) direFlora(r.message);
});

// ─── La revue des amas (Perig, 12 déc. : « on recycle le même processus ! ») ───
// Revoir un amas : sa carte la plus centrale vient dans la première case, les autres
// accourent autour comme des sœurs (accourir), par pages, les plus proches d'abord. Lancer
// une carte vers le haut ou le bas : elle rentre chez elle, hors du groupe. On garde page par
// page (Perig, 12 déc., quatrième essai : « C'est un groupe » se lisait « garder ce qui
// reste » et voulait dire « j'ai fini » ; « Les suivantes » se lisait « je ne trie pas ») :
// « ✓ Garder ces N, la suite » garde celles de la page qu'on n'a pas lancées et fait venir
// les suivantes ; « Fin » arrête, et ce qui a été gardé l'est. Un amas reçoit alors son nom
// (Flora propose) ; gardé dans le téléphone (revue.js), il reste d'une lecture à l'autre, et
// la lecture suivante propose ce qui pourrait y entrer. Un groupe gardé se nettoie de même :
// ses cartes viennent, les moins proches d'abord, et celles qu'on lance en sortent.
// Pourquoi une carte vient (même essai) : une conversation s'ouvre au passage le plus proche
// du groupe, ses mots en or (comme les sœurs) ; les autres cartes montrent le texte que Flora
// en lit ; une vidéo touchée s'ouvre (dans l'application, on en choisit l'image au passage).
// (revue et elRevue sont déclarées près de l'appel : l'espace qui se refait les oublie)
const aNommer = new Map();   // carte de Flora → le groupe à garder, en attente de son nom
function barreRevue() {
  if (elRevue) return elRevue;
  const st = document.createElement('style');
  st.textContent = `#revue { position: fixed; left: 50%; top: calc(8px + env(safe-area-inset-top)); transform: translateX(-50%); z-index: 19;
    width: max-content; max-width: 96%; box-sizing: border-box; background: rgba(26,26,46,0.94); border: 1px solid #ffd678; border-radius: 12px;
    padding: 7px 9px; font: 13px system-ui, sans-serif; color: #e8e6df; display: none; }
  #revue .texte { text-align: center; }
  #revue .geste { text-align: center; font-size: 12px; color: rgba(232,230,223,0.7); margin: 2px 0 6px; }
  #revue .choix { display: flex; gap: 6px; justify-content: center; flex-wrap: wrap; }
  #revue button { font: 600 13px system-ui, sans-serif; color: #e8e6df; background: #232733; border: 1px solid #3a4050; border-radius: 8px; padding: 8px 10px; }
  #revue button[data-quoi=garder] { background: #4a3f1f; border-color: #ffd678; }
  .texte-lu { position: fixed; left: 0; top: 0; z-index: 3; pointer-events: none; overflow: hidden; box-sizing: border-box; padding: 3px 5px;
    background: rgba(18,20,28,0.86); color: #e8e6df; font: 10px/1.28 system-ui, sans-serif; white-space: pre-line; overflow-wrap: anywhere;
    border-top: 1px solid rgba(255,214,120,0.6); border-radius: 0 0 4px 4px; }`;
  document.head.append(st);
  elRevue = document.createElement('div');
  elRevue.id = 'revue';
  elRevue.innerHTML = '<div class="texte"></div><div class="geste"></div><div class="choix"><button type="button" data-quoi="garder"></button><button type="button" data-quoi="fin"></button></div>';
  elRevue.addEventListener('click', e => { const q = e.target.closest('button')?.dataset.quoi; if (q) choixRevue(q); });
  document.body.append(elRevue);
  return elRevue;
}
// celles de la page qu'on garderait : celles qu'on n'a pas lancées, et, à la première page,
// la centrale quand elle est à garder (celle d'un amas ; la meilleure candidate d'un groupe
// qui n'a plus de carte dans la lecture)
function aGarderRevue(r = revue) {
  const l = r.page.filter(p => !r.exclues.has(p.e.cle));
  if (r.pages === 1 && r.centraleAGarder && !r.exclues.has(r.centrale.e.cle)) l.unshift(r.centrale);
  return l;
}
const cartesDe = l => l.reduce((k, x) => k + x.e.cartes.length, 0);
function peindreRevue() {
  peindreTextesLus();
  if (!revue) { if (elRevue) elRevue.style.display = 'none'; return; }
  const b = barreRevue();
  b.style.display = 'block';
  const nettoyer = revue.sorte === 'nettoyer';
  const total = 1 + revue.suite.length, reste = revue.suite.length - revue.vu, ex = revue.exclues.size, g = revue.gardees.length;
  b.querySelector('.texte').textContent = `${nettoyer ? 'Nettoyer ' : revue.sorte === 'groupe' ? 'Pour ' : ''}${revue.sorte === 'ranger' ? revue.nom : `« ${revue.nom} »`} · ${f0(Math.min(total, 1 + revue.vu))} vues sur ${f0(total)}`
    + (ex ? ` · ${f0(ex)} ${nettoyer ? 'sortie' : 'renvoyée'}${ex > 1 ? 's' : ''}` : '');
  b.querySelector('.geste').textContent = nettoyer ? 'Lance vers le haut ou le bas celles qui n\'en sont pas : elles en sortent.'
    : 'Lance vers le haut ou le bas celles qui n\'en sont pas, puis garde les autres.';
  const n = aGarderRevue().length;
  b.querySelector('[data-quoi=garder]').textContent = `✓ ${nettoyer ? 'Ces' : 'Garder ces'} ${f0(n)}${nettoyer ? ' restent' : ''}, ${reste > 0 ? 'la suite' : 'fin'}`;
  b.querySelector('[data-quoi=fin]').textContent = nettoyer ? 'Fin' : `Fin · ${f0(g)} gardée${g > 1 ? 's' : ''}`;
}
const itemRevue = (e, ressemblance, ecart) => ({ e, lien: e.cartes[0].lien, lot: e.lot ?? 0, ressemblance: ressemblance ?? e.cartes[0].ressemblance ?? 0, ...(ecart != null ? { ecart } : {}) });
// Le centre d'un groupe là où sont les passages des conversations (sans retirer la sorte) :
// le nom d'un centre d'intérêt et ses cartes telles qu'elles sont lues (v0), ensemble.
function centreBrut(es, requete) {
  const vs = [...(requete && requete.length ? [requete] : []), ...es.map(e => e.v0 || e.v)].filter(v => v && v.length >= PASSAGE_DIM);
  if (!vs.length) return null;
  const c = new Float32Array(PASSAGE_DIM);
  for (const v of vs) for (let j = 0; j < c.length; j++) c[j] += v[j];
  const n = Math.hypot(...c) || 1;
  return c.map(x => x / n);
}
const groupeLu = id => lecture && lecture.part && lecture.part.groupes.find(y => y.groupe.id === id);
function revoirAmas(n) {
  const a = lecture && lecture.r && lecture.r.amas.find(x => x.n === n);
  if (!a) return;
  const parCle = new Map();
  for (const c of a.cartes) { const e = lecture.parLien.get(c.lien); if (e && !parCle.has(e.cle)) parCle.set(e.cle, itemRevue(e, c.ressemblance)); }
  const items = [...parCle.values()], { centrale, suite } = ordreDeRevue(items);
  commencerRevue({ sorte: 'amas', n, nom: nomAmas(a, lecture.noms), centrale, suite, centraleAGarder: true, q: centreBrut(items.map(x => x.e)) });
}
// ce qui pourrait entrer dans un groupe gardé, dans le lot qu'on lit : les plus proches
// d'abord ; la plus centrale du groupe dans ce lot accueille (s'il n'y en a aucune, la
// meilleure candidate). Perig, 12 déc. : la plus centrale de tout le groupe pouvait être une
// vieille conversation, et la grille allait la chercher dans le passé.
function revoirCandidats(id) {
  const x = groupeLu(id), lot = lecture.lot;
  const ici = x ? candidatsIci(x, lot) : [];
  if (!ici.length) return false;
  const o = ordreDeRevue(ici.map(c => itemRevue(c.e, c.ressemblance, c.ecart)));
  const k = x.membres.findIndex(e => (e.lot ?? 0) === lot);
  const membre = k >= 0 ? itemRevue(x.membres[k], x.rMembres?.[k] ?? 1) : null;
  const exclues = new Set(x.groupe.exclues);
  commencerRevue({ sorte: 'groupe', id, nom: x.groupe.nom, centrale: membre || o.centrale, suite: membre ? [o.centrale, ...o.suite] : o.suite,
    centraleAGarder: !membre, q: centreBrut(x.membres.length ? x.membres : ici.slice(0, 10).map(c => c.e), x.groupe.requete),
    // de quoi affiner page par page (« 3a ») : ses cartes, et toutes celles d'aucun groupe
    affiner: x.w && { requete: x.groupe.requete, membres: x.membres, w: x.w, pool: lecture.part.libres.filter(e => !exclues.has(e.cle) && (e.lot ?? 0) === lot), cherche: x.cherche, lot } });
  return true;
}
// rien à revoir dans ce lot : le dire, et ce qu'en ont les lots d'avant
function rienDeNouveau(id) {
  const x = groupeLu(id);
  if (!x) return 'Ce groupe n\'est pas dans la lecture.';
  const plus = candidatsAvant(x, lecture.lot).reduce((k, y) => k + y.e.cartes.length, 0);
  return `« ${x.groupe.nom} » : rien de nouveau ne s'en approche ${lecture.lot ? 'dans cette période' : 'dans le passé récent'}${plus ? ` ; ${f0(plus)} carte${plus > 1 ? 's' : ''} dans les périodes d'avant (« La période d'avant », au bas de la lecture)` : ''}.`;
}
// Après une page gardée (Perig, 12 déc. : « 3a ») : le centre se refait avec elle, et ce qui
// reste à voir se reclasse (revue.js, affiner) ; le passage en or suit le nouveau centre.
function affinerRevue(r) {
  const a = r.affiner;
  if (!a) return;
  const vues = new Set([r.centrale, ...r.suite.slice(0, r.vu)].map(x => x.e.cle));
  for (const k of r.exclues) vues.add(k);
  const cartes = [...a.membres, ...r.gardees.map(x => x.e)];
  const vuesPasse = r.vu + (r.centraleAGarder ? 1 : 0);
  const f = affiner({ requete: a.requete, cartes, pool: a.pool, w: a.w, vues, proposees: Math.max(0, PROPOSEES - vuesPasse), lot: a.lot });
  if (!f) return;
  r.suite = [...r.suite.slice(0, r.vu), ...f.suite.map(c => itemRevue(c.e, c.ressemblance, c.ecart))];
  r.q = centreBrut(cartes, a.requete) || r.q;
  r.affinee = (r.affinee || 0) + 1;
}
// nettoyer un groupe gardé : ses cartes, les moins proches d'abord (les intrus sont là)
function nettoyerGroupe(id) {
  const x = groupeLu(id);
  if (!x) return false;
  if (x.membres.length < 2) { direFlora(`« ${x.groupe.nom} » n'a ${x.membres.length ? 'qu\'une carte' : 'aucune carte'} : rien à nettoyer.`); return false; }
  const { centrale, suite } = ordreDeRevue(x.membres.map((e, k) => itemRevue(e, x.rMembres?.[k])), { douteuses: true });
  commencerRevue({ sorte: 'nettoyer', id, nom: x.groupe.nom, centrale, suite, centraleAGarder: false, q: centreBrut(x.membres, x.groupe.requete) });
  return true;
}
function commencerRevue(r) {
  const i0 = r.centrale && S.findIndex(s => s.lien === r.centrale.lien);
  if (!(i0 >= 0)) { direFlora('Ces cartes ne sont plus dans l\'espace.'); return; }
  if (appel) finirAppel();
  revue = { ...r, i0, vu: 0, page: [], pages: 0, exclues: new Set(), lancees: new Map(), gardees: [] };
  flora.ouvrir(false);   // (la barre, en haut, dit le geste : un mot de Flora couvrirait le bas de la grille)
  document.getElementById('proposition').classList.remove('visible');   // (la proposition de largeur aussi)
  pageRevue();
}
// La grille de la revue (pour lire chaque carte) : la plus centrale dans la première case,
// les autres à côté, toutes à la taille de la centrale, trois rangées sous la barre ; autant
// de colonnes que l'écran en tient (deux sur le téléphone, debout). La grille vient devant
// tout ce qui pourrait la cacher (Perig, 12 déc. : les cartes de l'espace passaient au
// premier plan devant celles qu'on trie).
const RANGEES_REVUE = 3, BARRE_REVUE = 118;   // pixels pris en haut par la barre
function grilleRevue(i0) {
  const s0 = S[i0], h = H * s0.echelle, w = L * s0.echelle, ch = h * 1.08;
  const haut = BARRE_REVUE / innerHeight;
  const V = ch * RANGEES_REVUE / (1 - haut - 0.02), W = V * camera.aspect;
  const cols = Math.max(2, Math.floor(W / (w * 1.12))), cw = W / cols;
  const y0 = V / 2 - haut * V;   // le haut de la grille, depuis le milieu de l'écran
  const cellule = k => ({ dx: -W / 2 + cw * (k % cols + 0.5), dy: y0 - ch * (Math.floor(k / cols) + 0.5) });
  const c0 = cellule(0);
  return { cases: cols * RANGEES_REVUE, cellule, centre: { x: s0.x - c0.dx / ex, y: s0.y - c0.dy }, dist: V / (2 * TAN), largeur: W, hauteur: V };
}
// Le Z de la grille : le sien (celui de la centrale), sauf si une carte de l'espace, sous
// l'empreinte de la grille, se tient entre elle et l'œil ; alors juste devant cette carte.
function zDevantRevue(gr, z0, dans) {
  const proches = [];
  for (const s of S) {
    if (dans.has(s.i)) continue;
    const e = s.echelle || 1;
    if (Math.abs(s.x - gr.centre.x) < gr.largeur / 2 + L * e / 2 && Math.abs(s.y - gr.centre.y) < gr.hauteur / 2 + H * e / 2) proches.push(s.z);
  }
  proches.sort((a, b) => a - b);
  let z = z0;
  for (const zs of proches) if (zs > z - 0.05 && zs < z + gr.dist) z = zs + 0.05;
  return z;
}
function pageRevue() {
  const gr = grilleRevue(revue.i0), s0 = S[revue.i0];
  const ici = new Map(S.map(s => [s.lien, s.i])), page = [];
  while (page.length < gr.cases - 1 && revue.vu < revue.suite.length) {
    const it = revue.suite[revue.vu++], i = ici.get(it.lien);
    if (revue.exclues.has(it.e.cle) || i === undefined || i === revue.i0) continue;
    page.push({ ...it, i });
  }
  revue.page = page;
  revue.pages++;
  // la centrale, chez elle (elle a pu venir devant à la page d'avant)
  const chez0 = ballet.bouge(revue.i0) && ballet.chez(revue.i0) || { x: s0.x, y: s0.y, z: s0.z, echelle: s0.echelle };
  // (les cartes de la revue comptent aussi, chez elles : celles qu'on renvoie y retournent)
  const zg = revue.z ?? (revue.z = zDevantRevue(gr, chez0.z, new Set([revue.i0])));
  revue.grille = { x: gr.centre.x, y: gr.centre.y, largeur: gr.largeur, hauteur: gr.hauteur };
  // un appel, comme celui des sœurs : les conversations venues s'ouvrent en fenêtre
  appel = { i: revue.i0, uuid: s0.uuid, tour: -1, flora: true, revue: true, reliefs: new Map(),
    reponses: new Map(page.filter(p => S[p.i].conv).map(p => [S[p.i].uuid, -1])) };
  passagesRevue(appel, [revue.i0, ...page.map(p => p.i)]);
  volerVers({ x: gr.centre.x, y: gr.centre.y, z: zg, dist: gr.dist, incl: 0 }, 900);
  // elles accourent comme les sœurs (ballet.js), plus vite, sans que le regard aille les chercher
  regard.suivi = null; regard.retour = null; regard.actif = false;
  const maintenant = performance.now() / 1000;
  const venues = page.map((p, k) => {
    const c = ballet.bouge(p.i) && ballet.chez(p.i) || { x: S[p.i].x, y: S[p.i].y, z: S[p.i].z, echelle: S[p.i].echelle };
    const q = gr.cellule(k + 1), L0 = Math.hypot((c.x - chez0.x) * ex, c.y - chez0.y);
    return { i: p.i, chez: c, vers: { x: gr.centre.x + q.dx / ex, y: gr.centre.y + q.dy, z: zg - 0.002 * (k + 1), echelle: chez0.echelle },
      delai: (0.3 + k * 0.2) * lenteur, duree: Math.min(4.5, 2.2 + 0.8 * Math.log10(1 + L0 / (H * chez0.echelle))) * lenteur,
      courbe: (k % 2 ? 1 : -1) * (0.2 + 0.04 * k), rvis: gr.dist * 1.2 };
  });
  // la centrale avance avec elles, si la grille vient devant
  if (zg > chez0.z + 1e-6) venues.unshift({ i: revue.i0, chez: chez0, vers: { x: chez0.x, y: chez0.y, z: zg, echelle: chez0.echelle },
    delai: 0, duree: 0.9 * lenteur, courbe: 0, rvis: gr.dist * 1.2 });
  ballet.accourir(venues, maintenant);
  peindreRevue();
}
// Pourquoi une conversation vient (Perig, 12 déc. : « contrairement à la méthode des sœurs,
// nous n'avons aucun surlignage ») : son passage le plus proche du centre du groupe, où sa
// fenêtre s'ouvre, et ses mots qui résonnent, en or.
function passagesRevue(a, is) {
  const q = revue && revue.q, uuids = is.filter(i => S[i].conv).map(i => S[i].uuid);
  if (!q || !uuids.length) return;
  chercheur().chercher(q, { max: uuids.length, dans: uuids }).then(r => {
    if (appel !== a || !r || !r.length) return null;
    for (const p of r) if (p.tour >= 0) a.reponses.set(p.uuid, p.tour);
    return calculerReliefs(a, q, r);
  }).catch(() => null);
}
// Ce que Flora lit d'une carte (le texte qui a fait son vecteur) : d'une vidéo, ce qu'on a
// écrit au dos puis sa description et ses paroles ; d'une note, son texte ; de l'agenda,
// l'événement. Montré sur les cartes de la revue (Perig, 12 déc. : « je n'ai pas accès à la
// raison pour laquelle ils sont venus […] ce texte n'est pas visible pendant l'action »).
function texteLu(i) {
  const s = S[i];
  if (!s || s.conv) return '';
  if (s.tiktok) return texteVideo(machineDe(s), versoDe(s.lien));
  if (s.agenda) return texteAgenda(s);
  if (s.session) return [s.titre, s.sommaires?.at(-1)?.texte || ''].filter(Boolean).join('\n\n');
  if (s.ecrit) return texteEcrit(s.texte, versoDe(s.lien));
  return String(sceneFlora.decrire(i, true).texte || '');
}
// seulement là où la carte ne le montre pas déjà : une vidéo, une image ; une note ou un
// événement avec, au dos, des mots à soi (lus aussi, mais cachés)
const texteCache = s => !!s && !s.conv && (s.tiktok || s.capturee || !!versoDe(s.lien) || (!s.ecrit && !s.agenda && !s.session));
const textesLus = new Map();   // carte de la revue → son texte lu, par-dessus
function peindreTextesLus() {
  const voulues = new Set();
  if (revue) for (const i of [revue.i0, ...revue.page.filter(p => !revue.exclues.has(p.e.cle)).map(p => p.i)]) if (texteCache(S[i])) voulues.add(i);
  for (const [i, el] of textesLus) if (!voulues.has(i)) { el.remove(); textesLus.delete(i); }
  for (const i of voulues) {
    if (textesLus.has(i)) continue;
    const el = document.createElement('div');
    el.className = 'texte-lu'; el.hidden = true;
    el.textContent = texteLu(i).trim() || '(rien que je lise)';
    document.body.append(el);
    textesLus.set(i, el);
  }
}
// à chaque image : sur la moitié basse de sa carte, une fois arrivée
function suivreTextesLus() {
  if (!textesLus.size) return;
  const maintenant = performance.now() / 1000;
  for (const [i, el] of textesLus) {
    const r = ballet.progres(i, maintenant) > 0.92 ? rectEcran(i) : null;
    if (!r || r.h < 70 || r.y > innerHeight || r.y + r.h < 0) { el.hidden = true; continue; }
    const h = r.h * 0.5;
    el.hidden = false;
    el.style.transform = `translate(${r.x}px, ${r.y + r.h - h}px)`;
    el.style.width = r.w + 'px'; el.style.height = h + 'px';
  }
}
// Toucher une carte de la revue : une vidéo s'ouvre (dans l'application, on en choisit
// l'image pendant qu'elle joue : Perig, 12 déc., « une pierre deux coups ») ; une autre carte
// dit tout ce que Flora en lit.
function toucherCarteRevue(i) {
  const s = S[i], idv = s.tiktok && (s.idv || captures.idDe(s.lien));
  if (idv && captures.peutReparer()) {
    montrerMessage('La vidéo s\'ouvre : pendant qu\'elle joue, ses images arrivent en bas ; touche la bonne, elle devient celle de la carte.', 3500);
    captures.reparer(idv, machineDe(s)?.auteur || s.auteur || '');
    return;
  }
  if (s.tiktok && /^https?:/.test(s.adresse || s.lien || '')) { ouvrirLien(s.adresse || s.lien); return; }
  const t = texteLu(i).replace(/\s+/g, ' ').trim();
  montrerMessage(t ? courtTitre(t, 420) : 'Je ne lis rien de cette carte.', 6000);
}
// une carte lancée pendant la revue : hors du groupe
function exclureDeRevue(i) {
  const p = revue && revue.page.find(x => x.i === i);
  if (!p) return false;
  revue.exclues.add(p.e.cle);
  revue.lancees.set(p.e.cle, p.e);
  montrerMessage(revue.sorte === 'nettoyer' ? 'Elle sort du groupe et rentre chez elle.' : 'Hors du groupe : elle rentre chez elle.', 1500);
  peindreRevue();
  return true;
}
function choixRevue(q) {
  if (!revue) return;
  if (q === 'garder') {
    const r = revue;
    r.gardees.push(...aGarderRevue(r));
    // un groupe gardé l'est à chaque page (l'espace peut se refaire pendant la revue)
    if (r.sorte !== 'amas' && r.sorte !== 'ranger' && !sauverRevue(r)) return;
    affinerRevue(r);
    if (r.vu >= r.suite.length) terminerRevue(); else pageRevue();
  } else if (q === 'fin') terminerRevue();
}
// ce que la revue d'un groupe gardé change, dans le téléphone
function sauverRevue(r) {
  const g = lireGroupesAmas(), x = groupeLu(r.id);
  const ok = r.sorte === 'nettoyer'
    ? retirerDuGroupe(g, r.id, { elements: [...r.lancees.values()], restantes: x ? x.membres : [] })
    : ajouterAuGroupe(g, r.id, { elements: r.gardees.map(y => y.e), exclues: [...r.exclues], membres: x ? x.membres : [] });
  if (ok && ecrireGroupesAmas(g)) { glisserVersPlaces(); return true; }
  direFlora('Je n\'ai pas pu le garder dans le téléphone.');
  return false;
}
function terminerRevue() {
  const r = revue;
  if (!r) return;
  finirAppel();   // (et la revue avec lui)
  const ex = r.exclues.size;
  if (r.sorte === 'ranger') { proposerAmas(r); return; }
  if (r.sorte === 'amas') {
    if (!r.gardees.length) { direFlora(`« ${r.nom} » : rien n'est gardé.`); return; }
    const id = flora.direChoix({ source: 'revue', champ: r.nom, choix: [['garder', 'Garder'], ['annuler', 'Ne pas le garder']],
      texte: `**${r.nom}** : ${f0(cartesDe(r.gardees))} cartes gardées${ex ? `, ${f0(ex)} renvoyées` : ''}. Quel nom lui donner ? Je propose « ${r.nom} » : écris-en un autre, ou touche Garder.` });
    aNommer.set(id, { elements: r.gardees.map(x => x.e), exclues: [...r.exclues], nom: r.nom });
    flora.ouvrir(true);
    return;
  }
  if (!sauverRevue(r)) return;
  if (r.sorte === 'nettoyer') {
    if (!ex) { direFlora(`« ${r.nom} » : rien n'en sort.`); return; }
    direFlora(`« ${r.nom} » : ${f0(cartesDe([...r.lancees.values()].map(e => ({ e }))))} cartes en sortent ; je ne les lui proposerai plus. Je relis le passé récent.`);
  } else {
    if (!r.gardees.length && !ex) { direFlora(`« ${r.nom} » : rien de changé.`); return; }
    direFlora(`« ${r.nom} » : ${f0(cartesDe(r.gardees))} cartes de plus${ex ? ` ; ${f0(ex)} renvoyées, que je ne lui proposerai plus` : ''}. Je relis le passé récent.`);
  }
  direLecture().catch(e => direFlora('Je n\'ai pas pu relire le passé récent : ' + (e?.message || e)));
}
ecouterFlora('flora:choix', ({ id, source, cle, mot } = {}) => {
  if (source !== 'revue' || !aNommer.has(id)) return;
  const d = aNommer.get(id);
  aNommer.delete(id);
  if (cle !== 'garder') { direFlora('Pas gardé.'); return; }
  const g = lireGroupesAmas();
  const groupe = nouveauGroupe(g, { nom: String(mot || '').trim() || d.nom, elements: d.elements, exclues: d.exclues });
  if (!ecrireGroupesAmas(g)) { direFlora('Je n\'ai pas pu le garder dans le téléphone.'); return; }
  glisserVersPlaces();
  direFlora(`Gardé : « ${groupe.nom} ». Je relis le passé récent sans lui : je te dirai ce qui pourrait y entrer, et les amas du reste.`);
  direLecture().catch(e => direFlora('Je n\'ai pas pu relire le passé récent : ' + (e?.message || e)));
});
// Un groupe gardé, touché dans la lecture : le voir, le nettoyer, en ajouter, l'effacer.
const menusGroupe = new Map();   // carte de Flora → { id, effacer? }
function menuGroupe(id) {
  const x = groupeLu(id);
  if (!x) return;
  const n = cartesDe(x.membres.map(e => ({ e }))), c = candidatsIci(x, lecture.lot).length;
  const choix = [['voir', 'Voir ses cartes'], ...(x.membres.length > 1 ? [['nettoyer', 'Nettoyer']] : []),
    ...(c ? [['ajouter', `En ajouter (${f0(c)})`]] : []), ...(ordreGroupesX.length > 1 ? [['place', 'Sa place en X']] : []), ['effacer', 'Effacer ce groupe']];
  const idc = flora.direChoix({ source: 'groupe', choix,
    texte: `**${x.groupe.nom}** : ${f0(n)} cartes.${x.membres.length > 1 ? ' **Nettoyer** : elles viennent, les moins proches d\'abord, et tu lances celles qui n\'en sont pas.' : ''}${c ? ' **En ajouter** : celles qui pourraient y entrer, les plus proches d\'abord.' : ''}` });
  menusGroupe.set(idc, { id });
  flora.ouvrir(true);
}
ecouterFlora('flora:choix', ({ id, source, cle } = {}) => {
  if (source !== 'groupe' || !menusGroupe.has(id)) return;
  const m = menusGroupe.get(id);
  menusGroupe.delete(id);
  const x = groupeLu(m.id);
  if (!x) { direFlora('Ce groupe n\'est plus dans la lecture : relis le passé récent.'); return; }
  if (cle === 'voir') montrerLecture(x.membres.flatMap(e => e.cartes), `✓ ${x.groupe.nom} · ${f0(cartesDe(x.membres.map(e => ({ e }))))} cartes`);
  else if (cle === 'nettoyer') nettoyerGroupe(m.id);
  else if (cle === 'ajouter') { if (!revoirCandidats(m.id)) direFlora(rienDeNouveau(m.id)); }
  else if (cle === 'place') demanderPlaceGroupe(m.id);
  else if (cle === 'effacer' && !m.effacer) {
    const idc = flora.direChoix({ source: 'groupe', choix: [['effacer', 'Effacer'], ['garder', 'Le garder']],
      texte: `Effacer « ${x.groupe.nom} » ? Ses cartes redeviennent libres, et celles qu'il avait renvoyées aussi.` });
    menusGroupe.set(idc, { id: m.id, effacer: true });
  } else if (cle === 'effacer') {
    const g = lireGroupesAmas();
    if (!effacerGroupe(g, m.id) || !ecrireGroupesAmas(g)) { direFlora('Je n\'ai pas pu l\'effacer dans le téléphone.'); return; }
    glisserVersPlaces();
    direFlora(`« ${x.groupe.nom} » est effacé. Je relis le passé récent.`);
    direLecture().catch(e => direFlora('Je n\'ai pas pu relire le passé récent : ' + (e?.message || e)));
  }
});

// ─── Les centres d'intérêt (Perig, 12 déc., troisième essai : « 5a ») ───
// Les amas que Flora trouve seule sont « très disparates » : on renverse. La personne nomme
// un centre d'intérêt (« physique fondamentale ») ; Flora fait venir, par la revue, les
// cartes les plus proches du sens de ce nom, les plus proches d'abord ; celles qu'on garde
// le précisent, et la passe suivante va plus loin (revue.js, nouveauCentre).
function demanderCentre() {
  flora.direChoix({ source: 'centre', champ: 'physique fondamentale, théorie de l\'IA…', choix: [['chercher', 'Chercher'], ['annuler', 'Annuler']],
    texte: '**Un centre d\'intérêt** : comment l\'appelles-tu ? Tu peux ajouter, après deux-points, quelques mots qui le décrivent. Je fais venir les cartes qui en ont le sens, les plus proches d\'abord.' });
  flora.ouvrir(true);
}
ecouterFlora('flora:choix', ({ source, cle, mot } = {}) => {
  if (source !== 'centre') return;
  if (cle !== 'chercher') return;
  if (!String(mot || '').trim()) { demanderCentre(); return; }
  chercherCentre(mot).catch(e => direFlora('Je n\'ai pas pu chercher ce centre d\'intérêt : ' + (e?.message || e)));
});
flora.intercepter(texte => {
  const m = /^\s*(?:un |nouveau |mon )?centre d['’]int[ée]r[êe]ts?\s*[:,]?\s*(.*)$/i.exec(texte);
  if (!m) return false;
  if (m[1].trim()) chercherCentre(m[1]).catch(e => direFlora('Je n\'ai pas pu chercher ce centre d\'intérêt : ' + (e?.message || e)));
  else demanderCentre();
  return true;
}, { nom: 'centre' });
// Sa place en X (Perig, 13 déc. : « 4c ») : Flora propose l'ordre (là où les cartes de
// chaque groupe tombaient par le sens) ; on le corrige en touchant, ou en mots (« mets le
// jardin à droite de la cuisine »). L'ordre corrigé est gardé (ordreX), et les cartes glissent.
const placesGroupe = new Map();   // carte de Flora → id du groupe
function demanderPlaceGroupe(id) {
  const ordre = ordreGroupesX, k = ordre.findIndex(x => x.id === id);
  if (k < 0 || ordre.length < 2) { direFlora('Ce groupe n\'a pas encore de place en X : aucune de ses cartes n\'est posée par le sens.'); return; }
  const nom = ordre[k].nom, autres = ordre.filter(x => x.id !== id);
  const choix = [];
  for (let r = 0; r <= autres.length; r++) {
    if (r === k) continue;   // sa place d'aujourd'hui
    const lib = r === 0 ? `Tout à gauche, avant « ${autres[0].nom} »` : r === autres.length ? `Tout à droite, après « ${autres.at(-1).nom} »`
      : `Entre « ${autres[r - 1].nom} » et « ${autres[r].nom} »`;
    choix.push([`rang:${r}`, lib]);
  }
  const idc = flora.direChoix({ source: 'place-groupe', choix,
    texte: `**${nom}** : où le poser en X ? De gauche à droite aujourd'hui : ${ordre.map(x => x.id === id ? `**${x.nom}**` : x.nom).join(' · ')}.` });
  placesGroupe.set(idc, id);
  flora.ouvrir(true);
}
function placerGroupe(id, rang) {
  const g = lireGroupesAmas(), autres = ordreGroupesX.map(x => x.id).filter(x => x !== id);
  g.ordreX = deplacerGroupe(autres, id, rang);
  const gr = g.groupes.find(x => x.id === id);
  if (gr) delete gr.placeX;   // posé par l'ordre, plus à la main
  if (!ecrireGroupesAmas(g)) { direFlora('Je n\'ai pas pu le garder dans le téléphone.'); return; }
  glisserVersPlaces();
  direFlora(`De gauche à droite : ${ordreGroupesX.map(x => x.id === id ? `**${x.nom}**` : x.nom).join(' · ')}.`);
}
ecouterFlora('flora:choix', ({ id, source, cle } = {}) => {
  if (source !== 'place-groupe' || !placesGroupe.has(id)) return;
  const g = placesGroupe.get(id);
  placesGroupe.delete(id);
  const m = /^rang:(\d+)$/.exec(cle || '');
  if (m) placerGroupe(g, +m[1]);
});
flora.intercepter(texte => {
  const d = demandeDePlace(texte, lireGroupesAmas().groupes);
  if (!d) return false;
  const autres = ordreGroupesX.map(x => x.id).filter(x => x !== d.id), k = autres.indexOf(d.de);
  if (k < 0 || !ordreGroupesX.some(x => x.id === d.id)) { direFlora('Ces deux groupes n\'ont pas encore leur place en X : aucune de leurs cartes n\'est posée par le sens.'); return true; }
  placerGroupe(d.id, d.cote === 'droite' ? k + 1 : k);
  return true;
}, { nom: 'place-groupe' });

// La revue demandée en mots, sans passer par ⋯ ni par l'IA (revue.js, demandeDeRevue) :
// « revue », « passe en revue mes groupes » → la lecture, ses groupes en tête, chacun à
// toucher ; « revois le jardin » → le menu du groupe ; « nettoie le jardin », « ajoute au
// jardin » → la revue commence.
flora.intercepter(texte => {
  const d = demandeDeRevue(texte, lireGroupesAmas().groupes);
  if (!d) return false;
  faireRevue(d).catch(e => direFlora('Je n\'ai pas pu commencer la revue : ' + (e?.message || e)));
  return true;
}, { nom: 'revue' });
async function faireRevue({ id, quoi }) {
  if (!id || !groupeLu(id)) await direLecture();
  if (!id) return;
  const x = groupeLu(id);
  if (!x) { direFlora('Ce groupe n\'est pas dans la lecture.'); return; }
  if (quoi === 'nettoyer') { if (nettoyerGroupe(id)) return; }
  else if (quoi === 'ajouter') { if (revoirCandidats(id)) return; direFlora(rienDeNouveau(id)); }
  menuGroupe(id);
}
// Le vecteur d'un texte, du même modèle que les cartes (les conversations, sinon les autres)
async function vecteurDuNom(texte) {
  const cle = localStorage.getItem(CLES_FLORA.cleIA);
  if (!cle) throw new Error('il me faut la clé OpenRouter (⋯ › Outils)');
  let modele = null;
  for (const m of [magasinTelephone(), magasinElements('tiktok'), magasinElements('ecrit'), magasinElements('agenda')]) {
    const meta = await m.meta().catch(() => null);
    if (meta && meta.modele) { modele = meta.modele; break; }
  }
  if (!modele) throw new Error('aucune carte n\'a encore de vecteur (⋯ › Outils › Vectoriser)');
  const { vecteurs } = await vectoriserPaquet({ cle, modele, textes: [String(texte).slice(0, 2400)], fetch: globalThis.fetch.bind(globalThis) });
  return vecteurs[0];
}
async function chercherCentre(texte) {
  const t = String(texte || '').trim();
  const nom = courtTitre(t.split(/\s*[:—–]\s*/)[0] || t, 60);
  const g = lireGroupesAmas();
  // un centre du même nom : on le revoit
  let groupe = g.groupes.find(x => x.nom.toLowerCase() === nom.toLowerCase());
  if (!groupe) {
    direFlora(`Je cherche ce qui a le sens de « ${nom} »…`);
    const v = await vecteurDuNom(t);
    groupe = nouveauCentre(g, { nom, vecteur: v });
    if (!ecrireGroupesAmas(g)) { direFlora('Je n\'ai pas pu le garder dans le téléphone.'); return; }
  }
  if (lecture) { await lireLecture(lecture); repeindreLecture(); apresLecture(lecture); }
  else await direLecture();
  if (!revoirCandidats(groupe.id)) direFlora(rienDeNouveau(groupe.id));
}

// ─── Ranger avec Flora (Perig, 17 déc. ; ranger.js) ─────────────────────
// « range ce que j'ai posé de TikTok cette semaine » : Flora propose l'action ranger ;
// acceptée, Florilège choisit les cartes (sorte, période, sujet), les répartit en amas et
// les montre un à un dans la grille de la revue : on lance les intrus vers le haut ou le bas,
// on garde les autres. Puis Flora dit l'accroche par le sens (prolongement, branche, union,
// ou rien) ; accepté, l'amas se resserre en X près de ce à quoi il s'accroche (sinon là où
// sont ses cartes, en attendant qu'on le place), et chaque carte se lie à ses voisines
// directes (floriliens de contiguïté). Aucun nom : seuls les liens sont gardés.
let rangement = null;   // { amas: [[éléments]], k, vecParLien, isolees }
const PAS_X = L * 1.12;
const couloirDe = i => Math.round(S[i].xDroit / PAS_X) + MILIEU;
async function rangerAvecFlora(args = {}) {
  if (revue) return { ok: false, message: 'une revue est en cours : finis-la d\'abord' };
  { const h = controle.horsBornes(args); if (h) return { ok: false, message: controle.refusDe(h, args) }; }   // jamais tout l'espace
  const { elements } = await elementsRecents();
  if (!elements.length && args.sujet) return { ok: false, message: 'aucune carte n\'a encore de vecteur (⋯ › Outils › Vectoriser) : je ne peux pas chercher un sujet' };
  const base = baseSansSorte(elements), els = sansLaSorte(elements);
  let q = null;
  if (args.sujet) q = projeter(await vecteurDuNom(args.sujet), base);
  const tousLiens = liens.lireGardes();   // ranger : les liens de la personne, pas ceux du guide
  const mailles = new Set(tousLiens.flatMap(l => [l.a, l.b]));
  const choisis = ranger.choisir(els, { sortes: args.sortes || [], debut: args.debut ?? null, fin: args.fin ?? null, q, exclure: mailles });
  // tout ce qui répond à la demande, y compris ce dont Florilège ne lit pas le sens : rien ne disparaît sans le dire
  const nb = es => es.reduce((k, e) => k + e.cartes.length, 0), nCartes = nb(choisis), sortesVoulues = new Set(args.sortes || []);
  const demandee = s => !s.guide && s.t <= Date.now() && (args.debut == null || s.t >= args.debut) && (args.fin == null || s.t <= args.fin) && (!sortesVoulues.size || sortesVoulues.has(sorteDe(s)[0]));
  // un texte trop mince ressemble à n'importe quoi : la carte n'est comparée à rien (controle.js)
  const minces = choisis.filter(e => !e.cartes.some(c => texteAuPoint(S[c.i]) === 'bon')), pasAuPoint = new Set(minces);
  const bons = choisis.filter(e => !pasAuPoint.has(e));
  const toutes = S.filter(demandee), lues = new Set(els.flatMap(e => e.cartes.map(c => c.lien)));
  // avec un sujet, une carte sans sens ne peut pas être jugée : elle n'est pas dans la demande
  const muettes = args.sujet ? [] : toutes.filter(s => !lues.has(s.lien) && !mailles.has(s.lien)).map(s => ({ cle: 'sans:' + s.lien, v: null, cartes: [carteLue(s, sorteDe(s)[0])] }));
  const reliees = args.sujet ? 0 : toutes.filter(s => mailles.has(s.lien)).length;
  const trop = args.sujet ? 0 : Math.max(0, toutes.length - muettes.length - reliees - nCartes);   // au-delà de CARTES_MAX
  if (nCartes + muettes.length < 2) return { ok: false, message: `${nCartes + muettes.length ? 'une seule carte répond à la demande' : 'aucune carte ne répond à la demande'}${reliees ? `, à part ${f0(reliees)} déjà reliée${reliees > 1 ? 's' : ''}` : ''}` };
  const { amas, isolees, seules } = ranger.amasDe(bons);
  const restes = [...seules, ...minces, ...muettes];
  rangement = { amas, k: 0, vecParLien: new Map(els.flatMap(e => e.cartes.map(c => [c.lien, e.v]))), isolees, restes, demande: args };
  dernierRangement = { cartes: nCartes, amas: amas.map(nb), isolees, sansSens: muettes.length, reliees, accroches: [] };
  if (!restes.length && !reliees && !trop) {
    setTimeout(montrerAmasSuivant, 400);
    return { ok: true, message: `${f0(nCartes)} cartes, en ${amas.length} amas. Je te les montre un à un : lance vers le haut ou le bas celles qui n'en sont pas, puis garde les autres.` };
  }
  // la bulle se ferme dès que la grille s'ouvre : le compte se lit avant, et c'est elle qui choisit
  const tri = { total: nCartes + muettes.length + reliees + trop, trop, amas: nb(amas.flat()), nAmas: amas.length, seules: nb(seules), minces: nb(minces), sansSens: muettes.length, reliees }, libres = nCartes + muettes.length;
  const id = flora.direChoix({ source: 'ranger-tri', texte: ranger.direLeTri(tri, args.sujet ? 'cartes parlent de ce sujet' : undefined),
    choix: [...(amas.length ? [['amas', amas.length > 1 ? `Les amas, un à un (${f0(amas.length)})` : 'L\'amas']] : []), ...(restes.length ? [['toutes', `Toutes ensemble (${f0(libres)})`]] : []), ['non', 'Rien pour l\'instant']] });
  rangement.tri = id;
  setTimeout(() => flora.ouvrir(true), 300);
  return { ok: true, message: '' };
}
ecouterFlora('flora:choix', ({ id, source, cle } = {}) => {
  if (source !== 'ranger-tri' || !rangement || rangement.tri !== id) return;
  rangement.tri = null;
  if (cle === 'non') { rangement = null; return; }
  if (cle === 'toutes') { rangement.amas = [[...rangement.amas.flat(), ...rangement.restes]]; rangement.k = 0; rangement.restes = []; rangement.toutes = true; }
  if (cle === 'restes') { rangement.amas = [rangement.restes]; rangement.k = 0; rangement.restes = []; rangement.toutes = true; }
  montrerAmasSuivant();
});
let dernierRangement = null;   // pour les essais et l'analyse
function montrerAmasSuivant() {
  const r = rangement;
  if (!r) return;
  if (r.k >= r.amas.length && r.restes?.length > 1) {   // les amas sont vus : il reste des cartes, et elle le dit
    const n = r.restes.reduce((k, e) => k + e.cartes.length, 0);
    r.tri = flora.direChoix({ source: 'ranger-tri', texte: `Les amas sont vus. Il reste ${f0(n)} cartes qui n'étaient dans aucun.`, choix: [['restes', `Les voir (${f0(n)})`], ['non', 'Fini']] });
    flora.ouvrir(true);
    return;
  }
  if (r.k >= r.amas.length) { rangement = null; direFlora('Le rangement est fini. Pour déplacer ce qui est relié, demande-moi de sélectionner tout ce qui est relié à une carte.'); return; }
  const a = r.amas[r.k], c = new Float32Array((a.find(e => e.v)?.v || [0]).length);
  for (const e of a) if (e.v) for (let j = 0; j < c.length; j++) c[j] += e.v[j];
  const nc = Math.hypot(...c) || 1, ress = e => { if (!e.v) return -1; let d = 0; for (let j = 0; j < c.length; j++) d += e.v[j] * c[j]; return d / nc; };
  const { centrale, suite } = ordreDeRevue(a.map(e => itemRevue(e, ress(e))));
  commencerRevue({ sorte: 'ranger', nom: r.toutes ? 'Cartes' : r.amas.length > 1 ? `Amas ${r.k + 1} sur ${r.amas.length}` : 'Amas', centrale, suite, centraleAGarder: true, q: centreBrut(a) });
}
// après la revue d'un amas : l'accroche, à accepter ou non
const aRanger = new Map();   // carte de Flora → { liens de l'amas, accroche, membres des maillages }
function proposerAmas(r) {
  const rg = rangement;
  if (!rg) return;
  const gardes = r.gardees.map(x => x.e);
  const lesLiens = [...new Set(gardes.flatMap(e => e.cartes.map(c => c.lien)))];
  rg.k++;
  if (lesLiens.length < 2) { direFlora(`${r.nom} : il reste moins de deux cartes, rien à relier.`); montrerAmasSuivant(); return; }
  const { membres } = ranger.maillages(liens.lireGardes());
  const mailles = membres.map(m => m.map(l => ({ lien: l, v: rg.vecParLien.get(l) })).filter(x => x.v));
  const a = ranger.accroche(lesLiens.map(l => ({ lien: l, v: rg.vecParLien.get(l) })).filter(x => x.v), mailles);
  dernierRangement?.accroches.push({ sorte: a.sorte, q: a.q.slice(0, 3) });
  const ici = new Map(S.map(s => [s.lien, s.i]));
  const titreDe = l => { const i = ici.get(l); return i === undefined ? '?' : courtTitre(sceneFlora.decrire(i, true).titre || '', 50); };
  const exemples = k => membres[k].slice(0, 2).map(l => `« ${titreDe(l)} »`).join(', ');
  const ex = r.exclues.size;
  let texte = `**${r.nom}** : ${f0(lesLiens.length)} cartes${ex ? ` (${f0(ex)} renvoyées)` : ''} ; `;
  if (a.sorte === 'nouveau') texte += `${ranger.DIRE_ACCROCHE.nouveau}. Je le resserre là où sont ses cartes, et je relie chacune à ses voisines ; tu le placeras ensuite.`;
  else texte += `${ranger.DIRE_ACCROCHE[a.sorte]} ${a.avec.map(k => `ce qui est relié autour de ${exemples(k)}`).join(' et ')}. ` + (a.sorte === 'prolongement'
    ? 'Avec l\'accroche, je le pose contre, et ses cartes se lient à leurs voisines, celles de là-bas comprises.'
    : `Avec l'accroche, je le pose ${a.sorte === 'union' ? 'entre les deux' : 'à côté'}, avec ${a.liens.length} lien${a.liens.length > 1 ? 's' : ''} vers les cartes les plus proches par le sens.`);
  const choix = a.sorte === 'nouveau' ? [['sans', 'Accepter'], ['non', 'Écarter']] : [['avec', 'Accepter, avec l\'accroche'], ['sans', 'Accepter sans l\'accroche'], ['non', 'Écarter']];
  const id = flora.direChoix({ source: 'ranger', texte, choix });
  aRanger.set(id, { lesLiens, a, membres });
  flora.ouvrir(true);
}
ecouterFlora('flora:choix', ({ id, source, cle } = {}) => {
  if (source !== 'ranger' || !aRanger.has(id)) return;
  const d = aRanger.get(id);
  aRanger.delete(id);
  if (cle === 'avec' || cle === 'sans') accepterAmas(d, cle === 'avec');
  else direFlora('Écarté : rien n\'est relié.');
  montrerAmasSuivant();
});
function accepterAmas({ lesLiens, a: proposee, membres }, avecAccroche) {
  const a = avecAccroche ? proposee : { sorte: 'nouveau', avec: [], liens: [] };
  const ici = new Map(S.map(s => [s.lien, s.i]));
  const is = lesLiens.map(l => ici.get(l)).filter(i => i !== undefined);
  if (is.length < 2) { direFlora('Ces cartes ne sont plus dans l\'espace.'); return; }
  const couloirsMailles = membres.map(m => m.map(l => ici.get(l)).filter(i => i !== undefined).map(couloirDe));
  const cible = ranger.couloirCible(a, is.map(couloirDe), couloirsMailles);
  // resserrer : toutes visent le même couloir ; la pose (poser) les range au plus près, dans l'ordre du temps
  for (const i of is) {
    const s = S[i], m = { c: cible - s.centreX };
    if (s.conv && bilanX && bilanX.parUnite) m.s = +(m.c / bilanX.parUnite).toFixed(4);
    mainsX[s.lien] = m;
  }
  garderMainsX();
  ballet.vider();   // (celles de la grille rentraient peut-être encore chez elles)
  reposerX();
  // les voisines directes, une fois posées (celles du maillage prolongé comprises)
  const dans = new Set(lesLiens);
  const autour = a.sorte === 'prolongement' ? membres[a.avec[0]].map(l => ici.get(l)).filter(i => i !== undefined) : [];
  const pts = [...is, ...autour].map(i => ({ k: S[i].lien, x: S[i].xDroit * ex, y: S[i].yDroit }));
  const paires = [...ranger.voisinesDirectes(pts, { seulement: k => dans.has(k) }), ...a.liens];
  const neufs = liens.relierTous(paires, Date.now(), undefined, 'contiguite');
  if (neufs === null) { direFlora('Je n\'ai pas pu garder les liens dans le téléphone.'); return; }
  carteLiens = null;
  volerVers(cadrerCartes(is), 900);
  setTimeout(() => { for (const i of is.slice(0, 60)) eclat(i); }, 950);
  if (navigator.vibrate) navigator.vibrate(20);
  direFlora(`Relié : ${f0(neufs.length)} lien${neufs.length > 1 ? 's' : ''} entre ${f0(is.length)} cartes${a.sorte !== 'nouveau' ? `, ${a.sorte === 'prolongement' ? 'en prolongement' : a.sorte === 'union' ? 'en union' : 'en branche'}` : ''}.`);
}

// ─── Sélectionner tout ce qui est relié, pour le déplacer d'un bloc (Perig, 17 déc.) ─
// Demandé à Flora (selectionner) : tout ce qui est relié à la carte, de proche en proche,
// s'entoure d'or ; un appui long sur l'une de ces cartes, puis glisser de côté : tout suit,
// une simple translation, sans rien déformer ; lâché, chacune garde sa nouvelle place (à la
// main, comme une carte déplacée seule). Toucher le vide finit la sélection.
let selection = null;   // Set d'indices
const CONSIGNE_SELECTION = 'Tout ce qui est relié est entouré : appuie longuement sur l\'une de ces cartes, puis glisse de côté, tout suit. Touche le vide pour finir.';
function selectionnerRelie(i) {
  const tout = ranger.relieesA(S[i].lien, liens.lireGardes());
  if (tout.length < 2) return { ok: false, message: 'cette carte n\'est reliée à rien' };
  const ici = new Map(S.map(s => [s.lien, s.i]));
  selection = new Set(tout.map(l => ici.get(l)).filter(x => x !== undefined));
  peindreSelection();
  volerVers(cadrerCartes([...selection]), 900);
  elConsigne.textContent = CONSIGNE_SELECTION;
  elConsigne.style.display = 'block';
  return { ok: true, message: `${f0(selection.size)} cartes entourées. Appuie longuement sur l'une d'elles, puis glisse : tout suit.` };
}
const peindreSelection = () => sceneFlora.montrerIndices(selection ? [...selection] : [], selection ? 36e5 : 0, 600);
function finirSelection() {
  selection = null;
  peindreSelection();
  elConsigne.style.display = 'none';
}
function toucherSelection(px, py) {
  if (!selection) return false;
  const f = fenetreSous(px, py), i = f ? f.i : sousLeDoigt(px, py);
  if (i >= 0) return false;
  finirSelection();
  montrerMessage('Sélection finie.', 1500);
  return true;
}
function finirGlisseSelection(g) {
  const dl = Math.round((g.brut - g.x0) / PAS_X);
  dernierGlisseX = { i: g.i, selection: g.orig.size, couloirs: dl };
  if (!dl) { remettreGlisseX(g); return; }
  for (const [m, x] of g.orig) {
    const s = S[m], decal = Math.round(x / PAS_X) + dl + MILIEU - s.centreX, r = { c: decal };
    if (s.conv && bilanX && bilanX.parUnite) r.s = +(decal / bilanX.parUnite).toFixed(4);
    mainsX[s.lien] = r;
  }
  garderMainsX();
  reposerX();
  if (selection) {
    peindreSelection();
    elConsigne.textContent = CONSIGNE_SELECTION;
    elConsigne.style.display = 'block';
  }
  montrerMessage(`Déplacé : ${f0(g.orig.size)} cartes, ${Math.abs(dl)} couloir${Math.abs(dl) > 1 ? 's' : ''} ${dl < 0 ? 'à gauche' : 'à droite'}.`, 2200);
}

// ─── Mes photos : lues sur place, rien n'est envoyé ──────────────────────
const elChoix = document.getElementById('choix-photos');
document.getElementById('photos').addEventListener('click', () => elChoix.classList.toggle('visible'));
document.getElementById('fermer-choix').addEventListener('click', () => elChoix.classList.remove('visible'));
for (const id of ['f-dossier', 'f-photos']) {
  const entree = document.getElementById(id);
  document.getElementById('b-' + id.slice(2)).addEventListener('click', () => entree.click());
  entree.addEventListener('change', async () => {
    const fichiers = [...entree.files];
    entree.value = '';
    elChoix.classList.remove('visible');
    if (!fichiers.length) return;
    const debut = performance.now();
    // un deuxième choix s'ajoute au premier (Camera, puis WhatsApp Images…)
    const avant = mesures.photos ? S.filter(s => s.photo).map(({ inf, x, y, z, i, ...s }) => s) : [];
    const sourcesAvant = mesures.photos ? mesures.photos.sources : { exif: 0, nom: 0, jour: 0, fichier: 0 };
    const lectureAvant = mesures.photos ? mesures.photos.lecture : 0;
    if (!avant.length) photos.viderFiles();
    mesures.tiktok = null;   // des photos remplacent l'export TikTok
    mesures.photos = mesures.photos || { n: 0, lecture: 0, sources: sourcesAvant };
    const { spicae: nouvelles, sources } = await photos.importerPhotos(fichiers, {
      dejaLa: new Set(avant.map(s => s.lien)),
      tPlantation: Date.now(),
      progres: (lues, total) => { elImport.textContent = `Lecture des photos : ${f0(lues)} / ${f0(total)}`; elImport.style.display = 'block'; },
    });
    elImport.style.display = 'none';
    const spicae = avant.concat(nouvelles);
    for (const k in sources) sources[k] += sourcesAvant[k] || 0;
    if (!nouvelles.length) { elImport.textContent = avant.length ? 'Aucune nouvelle image dans ce choix.' : 'Aucune image dans ce choix.'; elImport.style.display = 'block'; setTimeout(() => { elImport.style.display = 'none'; }, 3000); return; }
    mesures.photos = { n: spicae.length, lecture: lectureAvant + performance.now() - debut, sources, choix: (mesures.photos.choix || 0) + 1 };
    installer(spicae);
    boutons.jeu.value = '';
    // les couleurs de loin : toutes les petites images, en tâche de fond, les plus récentes d'abord
    for (const k of [...ordreY]) photos.demanderPetite(S[k], false);
  });
}
const elImport = document.getElementById('import');

// ─── Mon export TikTok : lu sur place, rien n'est envoyé ─────────────────
// Le fichier est choisi dans la page légère export.html (sur le téléphone,
// cette page-ci ne recevait pas le fichier choisi), gardé dans le téléphone,
// puis lu ici à l'ouverture avec ?export=1.
const VERSION_EXPORT = 8;
async function lireExport(fichier) {
  const debut = performance.now();
  elImport.textContent = `Fichier reçu : ${fichier.name}, ${f1(fichier.size / 1e6)} Mo. Lecture…`; elImport.style.display = 'block';
  let r;
  try {
    r = importerExportTikTok(await lireFichierExport(fichier), { tPlantation: Date.now() });
  } catch (e) {
    elImport.textContent = 'Export illisible : ' + e.message;
    setTimeout(() => { elImport.style.display = 'none'; }, 5000);
    return;
  }
  if (!r.spicae.length) {
    elImport.textContent = 'Aucune vidéo trouvée dans ce fichier.';
    setTimeout(() => { elImport.style.display = 'none'; }, 4000);
    return;
  }
  elImport.style.display = 'none';
  photos.viderFiles();
  mesures.photos = null;
  mesures.tiktok = { n: r.spicae.length, compte: r.compte, ignorees: r.ignorees, mo: fichier.size / 1e6, lecture: performance.now() - debut, oembed: null };
  for (const s of r.spicae) s.reelle = true;
  installer(r.spicae);
  boutons.jeu.value = '';
  brancherCaptures();
  recevoirPartages();
}

// ─── Les captures de l'application ───────────────────────────────────────
// Une vidéo photographiée par l'application se peint comme une photo : sa
// petite image vient de l'adresse locale où l'application la sert.
const parId = new Map();   // identifiant de vidéo → indices des spicae (une vidéo de l'export peut aussi avoir été partagée)
function marquerCapturee(s, version = 0) {
  if (version) photos.oublier(s);   // refaite en plus grand : on repeint
  s.capturee = true; s.url = captures.urlCapture(s.idv, false, version);
  s.urlPetite = captures.urlCapture(s.idv, true, version);
  s.orientation = 1; s.vignette = null; s.largeur = 540; s.hauteur = 960;
  libererCases(s.i);   // ses cases peintes avec le dessin d'attente : elle sera repeinte
  for (const nt of nettes) if (nt.i === s.i) { nt.i = -1; nt.maille.visible = false; }
  if (pageI === s.i) remplirPage(s.i);   // la page ouverte se repeint avec la vraie image
  photos.demanderPetite(s, false);   // sa couleur de loin
}
// L'image que TikTok donne avec la page de la vidéo (legendes.js), gardée dans le téléphone : pour celles qui n'ont
// pas été photographiées, ou dont la photo est l'écran de refus (couvre)
function poserCouverture(s, force = false) {
  const l = legendes[s.idv];
  if (!l?.image || (s.capturee && !force && !l.couvre)) return false;
  marquerCapturee(s, 1);
  s.url = s.urlPetite = images.urlImage(l.image);
  photos.oublier(s); libererCases(s.i); photos.demanderPetite(s, false);
  if (pageI === s.i) remplirPage(s.i);
  return true;
}
let minuteurPriorite = 0, minuteurArrivees = 0;
// Pour tout le monde, pas pour le débogage : combien de vidéos ont déjà leur
// image, et ce qui se passe quand rien n'avance.
const elArrivees = document.getElementById('arrivees');
function montrerArrivees() {
  let total = 0, enImage = 0;
  for (const s of S) if (s.tiktok && s.idv) { total++; if (s.capturee) enImage++; }
  const e = captures.etat() || {};
  let texte = '', part = 0, pause = false;
  if (!total) texte = '';
  else if (e.bloque) {
    pause = true;
    texte = `${f0(enImage)} vidéos sur ${f0(total)} ont leur image. TikTok ne répond plus pour l'instant : reprise à la prochaine ouverture.`;
    part = enImage / total;
  } else if (enImage < total) {
    texte = `Tes vidéos arrivent en image : ${f0(enImage)} sur ${f0(total)}<br><small>une à la fois, d'abord celles que tu regardes</small>`;
    part = enImage / total;
  } else if (e.aRefaire > 0) {
    texte = `Tes vidéos deviennent plus nettes : encore ${f0(e.aRefaire)}`;
    part = 1 - e.aRefaire / total;
  }
  elArrivees.classList.toggle('pause', pause);
  elArrivees.style.display = texte ? 'block' : 'none';
  if (texte) {
    elArrivees.querySelector('.texte').innerHTML = texte;
    elArrivees.querySelector('.jauge div').style.width = (100 * Math.max(0.01, part)).toFixed(1) + '%';
  }
}
function brancherCaptures() {
  parId.clear();
  clearInterval(minuteurPriorite); clearInterval(minuteurArrivees);
  elArrivees.style.display = 'none';
  if (!captures.dansLAppli) return;
  const deja = captures.capturees();
  const attente = [];
  for (const k of ordreY) {   // du présent vers le passé
    const s = S[k];
    if (!s.tiktok) continue;
    s.idv = captures.idDe(s.lien);
    if (!s.idv) continue;
    if (!parId.has(s.idv)) parId.set(s.idv, []);
    parId.get(s.idv).push(k);
    if (deja.has(s.idv)) marquerCapturee(s); else attente.push(s.idv);
    poserCouverture(s);
  }
  captures.quandCapturee(id => {   // aussi une image réparée à la main, ou en série
    for (const k of parId.get(String(id)) || []) marquerCapturee(S[k], S[k].capturee ? Date.now() : 0);
    repeindrePlanche(String(id));
  });
  if (!CAPTURES_TIKTOK) { captures.suspendre(); return; }
  // les vidéos partagées sur le moment passent en tête de file
  const partagees = attente.filter(id => parId.get(id).some(k => S[k].videoPartagee));
  if (partagees.length) captures.prioriser(partagees);
  captures.demander(attente);
  // ce qui est à l'écran passe devant : les vidéos qui ont une case peinte
  minuteurPriorite = setInterval(() => {
    // les jamais capturées d'abord ; puis les déjà capturées, que l'application
    // refait si elles datent d'avant les grandes captures
    const neuves = [], faites = [];
    for (let i = 0; i < N && neuves.length < 40; i++)
      if (S[i].tiktok && S[i].idv && petite.caseDe && petite.caseDe[i] >= 0) (S[i].capturee ? faites : neuves).push(S[i].idv);
    captures.prioriser(neuves.concat(faites).slice(0, 40));
  }, 3000);
  montrerArrivees();
  minuteurArrivees = setInterval(montrerArrivees, 2000);
}
document.getElementById('copier').addEventListener('click', async () => {
  const texte = elMesures.innerText;
  const b = document.getElementById('copier');
  try { await navigator.clipboard.writeText(texte); }
  catch (_) {   // navigateur sans presse-papiers moderne
    const z = document.createElement('textarea');
    z.value = texte; document.body.appendChild(z); z.select(); document.execCommand('copy'); z.remove();
  }
  b.textContent = 'Copié'; setTimeout(() => { b.textContent = 'Copier'; }, 1500);
});
boutons.detail.addEventListener('click', () => {
  const ouvrir = !mesuresVisibles || elMesures.classList.contains('replie');
  elMesures.classList.toggle('replie', !ouvrir);
  montrerMesures(ouvrir);
  boutons.detail.classList.toggle('actif', ouvrir);
  if (N) afficherMesures();
});

// ─── Écrire, partager : un texte posé au présent ─────────────────────────
// Gardé dans le téléphone (en attendant le .flor), ajouté à ce qui est ouvert.
// Un texte partagé depuis une autre application (Keep, Chrome, YouTube, une
// IA…) arrive de la même façon ; s'il contient un lien, la carte l'ouvre.
// Une fleur du développement porte son heure en première ligne
// (« 🌸 Fleur · 2026-12-01 13:40 ») : elle se pose à cette heure-là.
// ─── Le guide dans l'espace (guide-bloc.js ; Perig, 21 déc.) ─────────────────
// Fabriqué depuis manuel.md, guide.md et guide-liens.md, posé avant la plus ancienne carte,
// hors de la sauvegarde et de la corbeille, seulement si on l'a demandé (en pause, 22 déc.) :
// « remets le guide », « retire le guide ».
// Pas dans l'espace inventé de la visite.
function spicaeDuGuide(autres) {
  versosGuide = new Map();
  if (!textesGuide || window.florilegeVisite || guideBloc.retire()) { liens.poserGeneres([]); return []; }
  let t0 = Infinity;
  for (const s of autres) if (Number.isFinite(s.t) && s.t < t0) t0 = s.t;
  if (!Number.isFinite(t0)) t0 = tMaintenant;
  const b = guideBloc.fabriquer({ ...textesGuide, tFin: t0 - guideBloc.MARGE });
  versosGuide = b.versos;
  liens.poserGeneres(b.liens);
  carteLiens = null;
  return b.spicae.map(sp => ({ ...sp, profGuide: sp.prof }));
}
function reposerGuide() {
  if (!S.length && !posees.length) return;
  garderCamera();
  const incl = vue.incl;
  installer(posees);
  if (S.some(x => x.reelle)) brancherCaptures();
  vue.incl = incl;
}
guideBloc.charger().then(t => {
  if (!t || !t.manuel) return;
  textesGuide = t;
  if (N && !window.florilegeVisite && !guideBloc.retire()) reposerGuide();
}).catch(() => { /* sans textes : pas de guide dans l'espace */ });
function premiereCarteDuGuide() {
  let k = -1;
  for (const s of S) if (s.guide && s.sorteGuide === 'groupe' && (k < 0 || s.t < S[k].t)) k = s.i;
  return k;
}
flora.intercepter(texte => {
  const d = guideBloc.demande(texte);
  if (!d) return false;
  flora.fermerCommandes();
  if (window.florilegeVisite) { direFlora('Ici, c\'est l\'espace inventé de la visite : le guide est dans ton espace à toi.'); flora.ouvrir(true); return true; }
  if (d === 'retirer') {
    if (guideBloc.retire()) direFlora('Le guide n\'est pas dans ton espace. « Remets le guide » l\'y pose.');
    else { guideBloc.retirer(true); reposerGuide(); direFlora('J\'ai retiré le guide de ton espace. Il ne reviendra pas de lui-même ; dis-moi « remets le guide » quand tu voudras.'); }
  } else {
    if (!guideBloc.retire() && S.some(s => s.guide)) direFlora('Le guide est déjà là, juste avant ta plus ancienne carte.');
    else if (!textesGuide) { guideBloc.retirer(false); direFlora('Je n\'arrive pas à lire le guide pour l\'instant ; il reviendra à la prochaine ouverture.'); }
    else {
      guideBloc.retirer(false); reposerGuide();
      const k = premiereCarteDuGuide();
      direFlora('Le guide est revenu, juste avant ta plus ancienne carte.');
      if (k >= 0) volerVers(cadrerSpica(k), 1200);
    }
  }
  flora.ouvrir(true);
  return true;
}, { nom: 'guide-bloc' });

// La visite de Flora dans ce bloc (visite-bloc.js) : ce que l'espace lui prête. Les cartes par leur
// nom stable ; les plis de la visite ne sont jamais gardés dans le téléphone.
const poserPlis = plis => {
  if (JSON.stringify(plis) === JSON.stringify(plisMain)) return;
  plisMain = plis.map(p => ({ ...p })); garderPlis();
  plierTout(); remplirPositions(); derniereVue = '';
  for (const nt of nettes) { nt.i = -1; nt.maille.visible = false; }
};
brancherBloc({
  large: L / H,
  etat: () => window.florilegeVisite || !textesGuide || !S.length ? 'absent' : guideBloc.retire() ? 'retire' : S.some(s => s.guide) ? 'pret' : 'absent',
  remettre: () => { guideBloc.retirer(false); reposerGuide(); return S.some(s => s.guide); },
  cartes: () => S.filter(s => s.guide).map(s => ({ lien: s.lien, sorte: s.sorteGuide, titre: s.titreGuide, groupe: s.groupeGuide })),
  // les liens qui partent d'une fonction, avec leur ligne au dos (« → Vers : pourquoi »)
  liens: titre => {
    const a = guideBloc.PREFIXE + guideBloc.nom(titre);
    return liens.lesGeneres().filter(l => l.a === a && l.de).map(l => ({ a, b: l.b, ligne: (versosGuide.get(a) || '').slice(l.de.debut, l.de.fin) }));
  },
  rect: lien => { const i = indiceDuLien(lien); return i >= 0 ? rectEcran(i) : null; },
  vue: () => ({ ...vue }),
  // monter : on s'éloigne assez pour voir le départ et l'arrivée ; sinon, l'arc du vol de Flora
  voler: (lien, { v, f }, { monter = false } = {}) => {
    const i = indiceDuLien(lien);
    if (i < 0) return Promise.resolve(false);
    const c = carteVol(i), b = vols.vueSur(c, f, v, TAN);
    return monter ? volerVers(b) : volerEnArc(b, { autour: c });
  },
  reculer: fois => volerVers({ ...vue, dist: vue.dist * fois }, 1200 * lenteur),
  revenir: v => volerVers(v),
  // les lignes de la visite ; celles que la personne a tracées restent
  lignes: paires => {
    for (let k = tracees.length - 1; k >= 0; k--) if (tracees[k].visite) tracees.splice(k, 1);
    for (const [a, b] of paires) if (!tracees.some(t => (t.a === a && t.b === b) || (t.a === b && t.b === a))) tracees.push({ a, b, visite: true });
  },
  plis: () => plisMain.map(p => ({ ...p })),
  remettrePlis: poserPlis,
  passagers: oui => { plisPassagers = oui; },
  plier: (a, b) => plierEntre(indiceDuLien(a), indiceDuLien(b)),
});

const CLE_ECRITS = 'florilege-ecrits-v1';
// le premier lien qui n'est pas une image montrée dans la fleur (![…](…) ou adresse d'image)
const premierLien = texte => {
  const sans = String(texte || '').replace(/!\[[^\]]*\]\([^)\s]+\)/g, ' ').replace(/https?:\/\/[^\s<>"]+\.(?:jpe?g|png|gif|webp|avif)(?:\?[^\s<>"]*)?/gi, ' ');
  return (/https?:\/\/[^\s<>")\]]+/.exec(sans) || [])[0];
};
// Une fleur : un texte qui se dit fleur en tête (« 🌸 Fleur · AAAA-MM-JJ HH:MM », « ✿ Fleur : … »),
// écrit par une IA et attrapé par Flora, partagé, ou posé à la main. Elle s'écrit sur la nuit.
function estFleur(texte) {
  const l = String(texte || '').split('\n')[0];
  return heureEnTete(String(texte || '')) !== null || /^[^\p{L}\p{N}]*fleur\s*(?:[·:—–-]|$)/iu.test(l);
}
function heureEnTete(texte) {
  const l = texte.split('\n')[0];
  const m = /fleur\b.*?(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2})[:h](\d{2})/i.exec(l);
  if (!m) return null;
  const t = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime();   // heure du téléphone
  return Number.isFinite(t) ? t : null;
}
function lireEcrits() {
  try {
    return sansDoubles((JSON.parse(localStorage.getItem(CLE_ECRITS)) || []).map(e => ({
      ...e, ecrit: true, lien: 'ecrit:' + e.t + (e.n ? '-' + e.n : ''), tPlantation: e.recu || e.t, fundus: false,
      adresse: premierLien(e.texte), texte: avecApercu(e, images.urlImage), note: e.texte,   // avec l'aperçu de son lien (apercus.js)
    })).map(enVideo)).map(images.enImage)   // une vidéo TikTok partagée : une carte vidéo ; une image reçue : une photo
      .map(s => s.ecrit && !s.videoPartagee && !s.imageRecue && (estFleur(s.note) || estLemme(s.note)) ? { ...s, fleur: true, lemme: estLemme(s.note) } : s);
  } catch (_) { return []; }
}
// nouveaux : [{ texte, t, recu? }] ; rend vrai si tout est gardé
function ajouterEcrits(nouveaux) {
  if (!nouveaux.length) return true;
  let liste = [];
  try { liste = JSON.parse(localStorage.getItem(CLE_ECRITS)) || []; } catch (_) { /* rien */ }
  for (const e of nouveaux) {
    if (e.image ? liste.some(x => x.image === e.image) : liste.some(x => x.t === e.t && x.texte === e.texte)) continue;   // déjà reçu
    e.n = liste.filter(x => x.t === e.t).length;                         // deux à la même milliseconde
    if (!e.n) delete e.n;
    liste.push(e);
  }
  try { localStorage.setItem(CLE_ECRITS, JSON.stringify(liste)); }
  catch (err) { montrerMessage('Impossible de le garder dans le téléphone : ' + err.message); return false; }
  ecritsVus = localStorage.getItem(CLE_ECRITS);
  emettreFlora('flora:ecrits', {});   // une note nouvelle se place par le sens (flora.js)
  apercevoirLiens();   // et son lien, s'il y en a un, a son aperçu
  chercherLegendes();   // une vidéo TikTok partagée : sa légende
  const dernier = nouveaux[nouveaux.length - 1];
  const incl = vue.incl;
  installer(posees);
  if (S.some(x => x.reelle)) brancherCaptures();
  let i = dernier.image ? S.findIndex(x => x.lien === 'image:' + dernier.image)
    : S.findIndex(x => (x.ecrit || x.videoPartagee) && x.t === dernier.t && (x.note ?? x.texte) === dernier.texte);
  if (i < 0 && dernier.idv) i = S.findIndex(x => x.videoPartagee && x.idv === dernier.idv);   // déjà là : on va à sa carte
  vue.incl = incl;
  if (i >= 0) volerVers(cadrerSpica(i), 900);
  return true;
}
// ce qu'on a posé depuis la bulle seule (bulle.html) pendant qu'on était
// ailleurs : la carte le prend en revenant
let ecritsVus = null;
function relireEcrits() {
  const s = localStorage.getItem(CLE_ECRITS);
  if (ecritsVus === null || s === ecritsVus) { ecritsVus = s; return; }
  ecritsVus = s;
  emettreFlora('flora:ecrits', {});
  apercevoirLiens();
  if (!N) return;
  const incl = vue.incl;
  installer(posees);
  if (S.some(x => x.reelle)) brancherCaptures();
  vue.incl = incl;
}
setTimeout(relireEcrits, 0);
document.addEventListener('visibilitychange', () => { if (!document.hidden) relireEcrits(); });
addEventListener('storage', e => { if (e.key === CLE_ECRITS) relireEcrits(); });
addEventListener('florilege-ecrits', e => {
  relireEcrits();
  // une fleur plantée depuis le fil de Flora (flora.js, planter) : la vue y va
  if (!e.detail?.voler || !N) return;
  let liste = [];
  try { liste = JSON.parse(localStorage.getItem(CLE_ECRITS)) || []; } catch (_) { return; }
  const d = liste[liste.length - 1];
  const i = d ? S.findIndex(x => x.ecrit && x.t === d.t && (x.note ?? x.texte) === d.texte) : -1;
  if (i >= 0) volerVers(cadrerSpica(i), 900);
});
// ─── La correction de ce qui est dicté (correction.js) ───────────────────
// Une note dictée change (relue par Flora, un doute gardé ou remis, corrigée à la main) : sa carte
// et sa page se repeignent sur place, sans reposer l'espace (la page ouverte resterait sinon).
addEventListener('florilege-ecrit-change', e => noteChangee(e.detail?.lien));
function noteChangee(lien) {
  let liste = [];
  try { liste = JSON.parse(localStorage.getItem(CLE_ECRITS)) || []; } catch (_) { return; }
  ecritsVus = localStorage.getItem(CLE_ECRITS);
  const e = liste.find(x => 'ecrit:' + x.t + (x.n ? '-' + x.n : '') === lien);
  const s = e && S && S.find(x => x.lien === lien);
  if (!s) return;
  Object.assign(s, { retouches: e.retouches, relu: e.relu, note: e.texte, texte: avecApercu(e, images.urlImage), adresse: premierLien(e.texte) });
  if (!e.retouches) delete s.retouches;
  repeindreSpica(s);
  if (pageI === s.i) remplirPage(s.i);
  emettreFlora('flora:ecrits', {});   // son texte nouveau se place par le sens
}
// La page d'une note dictée : les doutes soulignés (toucher : ce qui avait été entendu, Garder,
// Remettre) ; ✎ pour la corriger à la main (Flora propose alors de retenir le mot).
function correctionPage(s) {
  const lg = elPage.querySelector('.legende');
  const fermerChoix = () => elPage.querySelector('.doute-choix')?.remove();
  correction.souligner(lg, { texte: s.note, retouches: s.retouches }, { quandToucher: r => {
    fermerChoix();
    const d = document.createElement('div'); d.className = 'doute-choix';
    const p = document.createElement('div');
    p.textContent = r.avant ? `On avait entendu « ${r.avant} ».` : 'Flora a ajouté ce mot.';
    d.append(p);
    for (const [quoi, mot] of [['garder', 'Garder'], ['remettre', 'Remettre'], ['fermer', '✕']]) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = mot;
      b.addEventListener('click', ev => {
        ev.stopPropagation(); fermerChoix();
        if (quoi === 'garder') correction.garder(s.lien, r.k);
        if (quoi === 'remettre') correction.remettre(s.lien, r.k);
      });
      d.append(b);
    }
    elPage.append(d);
  } });
  const b = document.createElement('button');
  b.className = 'corriger'; b.textContent = '✎'; b.setAttribute('aria-label', 'Corriger la note');
  b.addEventListener('click', ev => {
    ev.stopPropagation(); fermerChoix();
    if (elPage.querySelector('.corriger-zone')) return;
    const z = document.createElement('div'); z.className = 'corriger-zone';
    const t = document.createElement('textarea'); t.value = s.note;
    const rang = document.createElement('div');
    const bouton = (mot, f) => { const x = document.createElement('button'); x.type = 'button'; x.textContent = mot; x.addEventListener('click', e2 => { e2.stopPropagation(); f(); }); rang.append(x); };
    bouton('Garder', () => {
      const apprendre = correction.corrigerALaMain(s.lien, t.value);
      z.remove();
      if (apprendre?.length) { correction.proposerDeRetenir(apprendre); flora.ouvrir(true); }
    });
    bouton('Ce qui avait été entendu', () => { t.value = s.dicte; t.focus(); });
    bouton('Annuler', () => z.remove());
    z.append(t, rang);
    elPage.append(z);
    t.focus();
  });
  elPage.append(b);
}
function montrerMessage(texte, ms = 4000) {
  elImport.textContent = texte; elImport.style.display = 'block';
  setTimeout(() => { elImport.style.display = 'none'; }, ms);
}
document.getElementById('poser').addEventListener('click', () => {
  const zone = document.getElementById('texte');
  const texte = zone.value.trim();
  if (!texte) { zone.focus(); return; }
  if (!ajouterEcrits([{ t: heureEnTete(texte) || Date.now(), recu: Date.now(), texte }])) return;
  zone.value = '';
  flora.ouvrir(false);
});
// les partages en attente : à l'ouverture (une fois la vie posée) et quand
// l'application en annonce un
function recevoirPartages() {
  if (!N) return;   // rien n'est encore posé : on les prendra après
  poserCapturesEnAttente();   // ce qui attendait des cartes déjà là
  apercevoirLiens(3000);   // l'aperçu des liens notés, une fois la vie posée
  const tous = captures.partages();
  if (!tous.length) { resoudrePartages(); return; }   // les partages d'avant, s'il en reste à suivre
  // les images : décrites (date de prise de vue) avant d'être posées
  const imgs = tous.filter(p => p.image);
  if (imgs.length) Promise.all(imgs.map(p => images.entree({ image: p.image, nomFichier: p.nomFichier, texte: p.texte, recu: p.t })))
    .then(es => { ajouterEcrits(es); montrerMessage(es.length > 1 ? `${es.length} images reçues` : 'Image reçue', 2500); });
  // une vidéo gardée depuis la pastille dans TikTok (GardeTikTok.java) : déjà dans l'espace,
  // seule son image change (la capture est rangée) ; sinon, un partage avec son numéro
  let repeintes = 0;
  let dois = 0;
  const recus = tous.filter(p => {
    if (!p.image && p.texte && !p.pastille && flora.recevoirDois(p.texte)) { dois++; return false; }   // une liste de DOI : dans la réserve de Flora
    if (!p.image && p.texte && p.pastille && p.idv && S.some(s => s.tiktok && (s.idv || captures.idDe(s.lien)) === String(p.idv))) { repeintes++; return false; }
    return !p.image && p.texte;
  });
  if (repeintes) { montrerMessage(repeintes > 1 ? `${repeintes} images réparées` : 'Image réparée', 2500); }
  if (dois) montrerMessage('DOI gardés par Flora', 2500);
  if (!recus.length) { resoudrePartages(); return; }
  ajouterEcrits(recus.map(p => {
    const texte = (p.sujet && !p.texte.includes(p.sujet) ? p.sujet + '\n' : '') + p.texte;
    const e = { t: heureEnTete(texte) || p.t, recu: p.t, texte, partage: true };
    if (p.idv) { e.idv = String(p.idv); if (p.auteur) e.auteur = p.auteur; }
    if (p.pastille) e.pastille = true;
    return e;
  }));
  montrerMessage(recus.length > 1 ? `${recus.length} partages reçus` : 'Partage reçu', 2500);
  poserCapturesEnAttente();   // et pour les vidéos qui viennent d'entrer
  resoudrePartages();
}
captures.quandPartage(recevoirPartages);
// ce que l'application a lu dans les vidéos gardées (lectures.js) : au dos des cartes, et Flora le dit
function recevoirLectures() {
  if (!N) return;
  const r = lectures.recevoir(captures.lectures());
  videosLues = r.lues;
  if (r.nouvelles.length) {
    oublierIndex();
    emettreFlora('flora:legendes', {});
    if (pageI >= 0 && r.nouvelles.includes(S[pageI]?.idv)) remplirPage(pageI);
  }
  for (const l of r.aDire) direFlora(lectures.dire(l));
}
captures.quandLecture(recevoirLectures);
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(recevoirLectures, 800); });

// Lier dès la capture (capture-liens.js) : dans TikTok, la bulle de Flora a lié deux vidéos
// gardées par la pastille, ou gardé un mot pour un verso, avant que leurs cartes existent.
// Les voici posés, sur les cartes de ces vidéos (liens de contiguïté, comme Ranger avec Flora).
function poserCapturesEnAttente() {
  const parId = new Map();
  for (const s of S) { const id = s.idv || (s.tiktok && captures.idDe(s.lien)); if (id && !parId.has(String(id))) parId.set(String(id), s.lien); }
  const r = captureLiens.resoudre({
    lienDe: id => parId.get(String(id)) || null,
    relier: (paires, quand) => liens.relierTous(paires, quand, localStorage, 'contiguite'),
    verso: (lien, t) => { const avant = versoDe(lien); if (!avant.includes(t)) garderVerso(lien, [avant, t].filter(Boolean).join('\n')); },
  });
  if (r.liens) { carteLiens = null; montrerMessage(r.liens > 1 ? `${r.liens} liens posés depuis TikTok` : 'Un lien posé depuis TikTok', 2500); }
}

// « Flora, montre-moi tous les liens » (Perig, 20 déc. : « une fonction pour voir tous les liens
// sous forme de ligne que l'on peut voir sur une vue ») : chaque lien devient une ligne de
// constellation, et la vue recule jusqu'à les voir toutes. Sans l'IA. Un double toucher dans le
// vide les efface, comme les lignes tracées une à une.
flora.intercepter(texte => {
  if (!commandes.demandeTousLesLiens(texte)) return false;
  montrerTousLesLiens();
  return true;
}, { nom: 'liens' });
function montrerTousLesLiens() {
  const tous = liens.lire();
  const l = tous.filter(x => indiceDuLien(x.a) >= 0 && indiceDuLien(x.b) >= 0);
  if (!l.length) {
    const attente = captureLiens.lireLiensAttente().length;
    direFlora(tous.length ? `Tes ${tous.length} liens relient des cartes qui ne sont pas dans l'espace.`
      : 'Il n\'y a encore aucun lien dans l\'espace.' + (attente ? ` ${attente} lien${attente > 1 ? 's attendent' : ' attend'} que ses vidéos y entrent (celles gardées dans TikTok).` : ''));
    return;
  }
  effacerConstellation();
  for (const x of l) tracer(x.a, x.b);
  carteLiens = null;
  const is = [...new Set(l.flatMap(x => [indiceDuLien(x.a), indiceDuLien(x.b)]))];
  // tous tracés, mais la vue va aux tiens : ceux du guide sont loin, avant tout (guide-bloc.js)
  const lesTiens = l.filter(x => !x.guide), cadre = lesTiens.length ? lesTiens : l;
  flora.ouvrir(false);
  volerVers(cadrerCartes([...new Set(cadre.flatMap(x => [indiceDuLien(x.a), indiceDuLien(x.b)]))]), 900);
  montrerMessage(`${l.length} lien${l.length > 1 ? 's' : ''} entre ${is.length} cartes. Double toucher dans le vide pour les effacer.`, 5000);
}

// Une vidéo TikTok partagée n'arrive qu'avec un lien court : l'application le
// suit jusqu'au numéro, qu'on garde avec le partage ; il devient alors une
// carte vidéo, à la même heure. Les partages anciens (reçus avant que
// l'application sache le faire) sont repris de la même façon.
const enResolution = new Set();
function resoudrePartages() {
  if (!captures.peutResoudre()) return;
  let liste = [];
  try { liste = JSON.parse(localStorage.getItem(CLE_ECRITS)) || []; } catch (_) { return; }
  for (const e of liste) {
    const lien = aResoudre(e);
    if (!lien || enResolution.has(lien) || e.sansVideo) continue;
    enResolution.add(lien);
    captures.resoudre(lien);
  }
}
let minuteurResolus = 0, dernierResolu = null;
captures.quandResolu((lien, id, auteur) => {
  enResolution.delete(lien);
  let liste = [];
  try { liste = JSON.parse(localStorage.getItem(CLE_ECRITS)) || []; } catch (_) { return; }
  let change = false;
  for (const e of liste) {
    if (aResoudre(e) !== lien) continue;
    if (id) { e.idv = String(id); if (auteur) e.auteur = auteur; dernierResolu = e; }
    else e.sansVideo = true;   // le lien ne mène à aucune vidéo : il reste un texte, on ne redemande pas
    change = true;
  }
  if (!change) return;
  try { localStorage.setItem(CLE_ECRITS, JSON.stringify(liste)); } catch (_) { return; }
  if (id) chercherLegendes();   // sa légende, ensuite
  // plusieurs réponses coup sur coup : on ne repose l'espace qu'une fois
  clearTimeout(minuteurResolus);
  minuteurResolus = setTimeout(() => {
    if (!N) return;
    const incl = vue.incl, cible = dernierResolu;
    const camera = { ...vue };
    installer(posees);
    if (S.some(x => x.reelle)) brancherCaptures();
    Object.assign(vue, camera); vue.incl = incl;
    const i = cible ? S.findIndex(x => x.videoPartagee && x.t === cible.t && x.idv === cible.idv) : -1;
    if (i >= 0 && Date.now() - (cible.recu || cible.t) < 10 * 60e3) volerVers(cadrerSpica(i), 900);   // un partage récent : on y va
  }, 400);
});

// ─── L'aperçu des liens notés (apercus.js, Apercu.java) ──────────────────
// Comme une messagerie : l'application lit la page d'un lien noté ou partagé, un à
// la fois, les plus récents d'abord ; la note y gagne un titre, une description et
// une image, sur sa carte et pour son sens. Pas de réponse (hors ligne) : on
// réessaiera à la prochaine ouverture. Une page qui ne dit rien (Instagram sans
// connexion) se revoit à la main, au dos de la carte (« Revoir le lien »).
const apercusEssayes = new Set(), apercusImages = new Map();
let apercuEnCours = null, minuteurApercus = 0, minuteurApercuPerdu = 0;
function apercevoirLiens(delai = 1500) {
  if (!captures.peutApercu()) return;
  clearTimeout(minuteurApercus);
  minuteurApercus = setTimeout(apercuSuivant, delai);
}
function apercuSuivant() {
  if (apercuEnCours) return;
  let liste = [];
  try { liste = JSON.parse(localStorage.getItem(CLE_ECRITS)) || []; } catch (_) { return; }
  for (let k = liste.length - 1; k >= 0; k--) {
    const e = liste[k], adresse = premierLien(e.texte);
    if (!aApercevoir(e, adresse) || apercusEssayes.has(adresse)) continue;
    apercusEssayes.add(adresse);
    apercuEnCours = adresse;
    clearTimeout(minuteurApercuPerdu);   // une réponse perdue ne bloque pas la file
    minuteurApercuPerdu = setTimeout(() => { if (apercuEnCours === adresse) { apercuEnCours = null; apercevoirLiens(); } }, 90e3);
    captures.apercu(adresse, pageALire(adresse));
    return;
  }
}
function apercuFini(adresse) {
  if (apercuEnCours !== adresse) return;
  apercuEnCours = null;
  apercevoirLiens(1200);
}
// Garder l'aperçu avec chaque note de ce lien, et repeindre leurs cartes. À la main,
// il remplace celui d'avant ; sinon il ne vient que là où il n'y en a pas.
function garderApercu(adresse, a, main = false) {
  let liste = [];
  try { liste = JSON.parse(localStorage.getItem(CLE_ECRITS)) || []; } catch (_) { return; }
  const touchees = [];
  for (const e of liste) {
    if (e.image || e.idv || premierLien(e.texte) !== adresse) continue;
    if (e.apercu && !e.apercu.vide && !main) continue;   // un aperçu vide se relit (le contrôle)
    if (a.vide && e.apercu && !e.apercu.vide) continue;   // jamais un aperçu vide à la place d'un plein
    e.apercu = { ...a, quand: Date.now() };
    touchees.push(e);
  }
  if (!touchees.length) return;
  try { localStorage.setItem(CLE_ECRITS, JSON.stringify(liste)); } catch (_) { return; }
  ecritsVus = localStorage.getItem(CLE_ECRITS);
  for (const e of touchees) {
    const lien = 'ecrit:' + e.t + (e.n ? '-' + e.n : '');
    const s = S && S.find(x => x.lien === lien);
    if (!s) continue;
    s.apercu = e.apercu; s.texte = avecApercu(e, images.urlImage);
    repeindreSpica(s);
    if (pageI === s.i) remplirPage(s.i);   // la page ouverte se repeint avec l'aperçu
  }
  if (!a.vide) emettreFlora('flora:ecrits', {});   // son texte nouveau se place par le sens (flora.js)
  if (!a.vide) controleRelu(adresse);
}
captures.quandApercu(
  (adresse, rep) => {
    if (legendeLue(adresse, rep)) return;   // la page d'une vidéo partagée, lue pour sa légende (plus bas)
    if (!rep || !rep.statut) { apercuFini(adresse); return; }   // hors ligne : à la prochaine ouverture
    const a = lireApercu(rep, adresse);
    if (a.imageAdresse) { apercusImages.set(adresse, a); captures.apercuImage(adresse, a.imageAdresse); return; }
    garderApercu(adresse, a);
    apercuFini(adresse);
  },
  (adresse, nom) => {
    if (attendsImage.has(adresse)) { attendsImage.get(adresse)(nom); attendsImage.delete(adresse); return; }
    const a = apercusImages.get(adresse);
    if (!a) return;
    apercusImages.delete(adresse);
    delete a.imageAdresse;
    if (nom) a.image = nom;
    garderApercu(adresse, a);
    apercuFini(adresse);
  },
  (adresse, info) => garderApercu(adresse, depuisMain(info, adresse), true),
);

// ─── Les légendes des vidéos TikTok partagées (legendes.js) ──────────────
// Une vidéo partagée n'a que son lien : sans texte, elle n'a pas de sens (Perig, 12 déc. :
// « Ces TikToks sont-ils pris en compte ? »). On demande sa légende et son auteur, une
// vidéo à la fois, les plus récentes d'abord, lentement : d'abord à oEmbed (la porte
// publique de TikTok, que la page lit elle-même), sinon l'application lit la page de la
// vidéo. Gardée dans le téléphone ; elle devient son verso de machine (machineDe), et
// Flora la vectorise avec les vidéos (flora.js).
const legendesEssayees = new Set(), legendesParAdresse = new Map();
let legendeEnCours = null, minuteurLegendes = 0, minuteurLegendePerdue = 0, minuteurLegendesLues = 0;
const PAS_LEGENDES = 2500;   // entre deux vidéos
function videosPartagees() {
  let liste = [];
  try { liste = JSON.parse(localStorage.getItem(CLE_ECRITS)) || []; } catch (_) { return []; }
  const vus = new Set(), res = [];
  for (let k = liste.length - 1; k >= 0; k--) {
    const e = liste[k], v = e && e.partage && !e.sansVideo ? enVideo(e) : null;
    if (!v || !v.videoPartagee || vus.has(v.idv)) continue;
    vus.add(v.idv);
    res.push({ id: v.idv, auteur: v.auteur || '' });
  }
  return res;
}
// Le bilan, pour la lecture du passé récent : { total, lues, vides, attente }.
function bilanLegendes() {
  const b = { total: 0, lues: 0, vides: 0, attente: 0 };
  for (const v of videosPartagees()) {
    const m = versosMachine[v.id];
    if (m && !m.erreur) continue;   // elle a son verso de machine
    b.total++;
    const l = legendes[v.id];
    if (l && !l.vide) b.lues++; else if (l) b.vides++; else b.attente++;
  }
  return b;
}
function chercherLegendes(delai = PAS_LEGENDES) {
  if (window.florilegeVisite || !versosMachineLus) return;   // l'espace inventé ne demande rien à TikTok
  clearTimeout(minuteurLegendes);
  minuteurLegendes = setTimeout(legendeSuivante, delai);
}
// La page d'une vidéo, lue par l'application : légende, auteur, paroles, image (Perig, 29 déc. : « ne pas les jeter »)
const attendsImage = new Map();
const garderImageDistante = url => new Promise(ok => {
  if (!captures.peutApercu()) { ok(''); return; }
  const cle = 'video:' + url, fin = setTimeout(() => { attendsImage.delete(cle); ok(''); }, 30e3);
  attendsImage.set(cle, nom => { clearTimeout(fin); ok(nom || ''); });
  captures.apercuImage(cle, url);
});
async function lireUneVideo(id, auteur, { refus = false } = {}) {
  const r = await lireVideo(id, auteur, { chercher: chercherPage, garderImage: garderImageDistante });
  if (!r.l) return r;
  const avant = legendes[id];
  garderLegende(id, { ...(r.l.vide && avant && !avant.vide ? { ...avant, lu: LU } : r.l), ...(refus && r.l.image ? { couvre: true } : {}) });
  legendes = lireLegendes();
  for (const s of S) if (s.idv === id) poserCouverture(s, refus);
  oublierIndex();
  return r;
}
async function legendeSuivante() {
  if (legendeEnCours) return;
  if (peutChercher()) {   // l'application lit la page telle quelle
    const v = videosPartagees().find(x => !legendesEssayees.has(x.id) && aDemander(legendes[x.id], Date.now(), LU) && !(versosMachine[x.id] && !versosMachine[x.id].erreur));
    if (!v) return;
    legendesEssayees.add(v.id); legendeEnCours = v.id;
    const r = await lireUneVideo(v.id, v.auteur).catch(() => ({ statut: 0 }));
    legendeEnCours = null;
    if (r.l && !r.l.vide) {
      clearTimeout(minuteurLegendesLues);
      minuteurLegendesLues = setTimeout(() => { emettreFlora('flora:legendes', {}); if (coteDos) changerCote(true); }, 3000);
    }
    chercherLegendes(r.l ? PAS_LEGENDES : 60e3);
    return;
  }
  const maintenant = Date.now();
  const v = videosPartagees().find(x => !legendesEssayees.has(x.id) && !(versosMachine[x.id] && !versosMachine[x.id].erreur)
    && aDemander(legendes[x.id], maintenant));
  if (!v) return;
  legendesEssayees.add(v.id);
  legendeEnCours = v.id;
  let statut = 0;
  // 1. oEmbed, avec l'auteur s'il est connu, sinon sans (TikTok trouve la vidéo par son numéro)
  try {
    const arret = new AbortController(), minuteur = setTimeout(() => arret.abort(), 15e3);
    const r = await fetch(adresseOembed(v.id, v.auteur), { signal: arret.signal, credentials: 'omit' });
    clearTimeout(minuteur);
    statut = r.status;
    const l = r.ok ? depuisOembed(await r.json()) : null;
    if (l) { finirLegende(v.id, { ...l, source: 'oembed' }); return; }
  } catch (_) { /* hors ligne, refusé */ }
  // 2. la page de la vidéo, lue par l'application (comme l'aperçu d'un lien)
  if (captures.peutApercu()) {
    const adresse = adresseVideo(v.id, v.auteur);
    legendesParAdresse.set(adresse, v.id);
    clearTimeout(minuteurLegendePerdue);   // une réponse perdue ne bloque pas la file
    minuteurLegendePerdue = setTimeout(() => {
      if (legendesParAdresse.delete(adresse)) finirLegende(v.id, null, 0);
    }, 60e3);
    captures.apercu(adresse, adresse);
    return;
  }
  finirLegende(v.id, null, statut);
}
// La réponse de l'application pour une page de vidéo : rend vrai si c'en était une.
function legendeLue(adresse, rep) {
  const id = legendesParAdresse.get(adresse);
  if (id == null) return false;
  legendesParAdresse.delete(adresse);
  clearTimeout(minuteurLegendePerdue);
  const l = depuisPage(rep);
  finirLegende(id, l && { ...l, source: 'page' }, rep && rep.statut || 0);
  return true;
}
function finirLegende(id, l, statut = 0) {
  if (legendeEnCours !== id) return;
  legendeEnCours = null;
  // hors ligne (rien n'a répondu) : on ne garde rien, on réessaiera à la prochaine ouverture
  if (l || statut) {
    garderLegende(id, l || { vide: true, statut });
    legendes = lireLegendes();
  }
  if (l) {
    oublierIndex();
    clearTimeout(minuteurLegendesLues);   // plusieurs légendes coup sur coup : Flora et le dos de cartes, une fois
    minuteurLegendesLues = setTimeout(() => {
      emettreFlora('flora:legendes', {});   // leur texte se vectorise avec les vidéos (flora.js)
      if (coteDos) changerCote(true);
    }, 3000);
  }
  chercherLegendes(l || statut ? PAS_LEGENDES : 30e3);
}

// ─── Chercher (lot 5) ────────────────────────────────────────────────────
// Dans Flora : quelques mots, cherchés dans tout ce qu'on sait des éléments
// (versos à soi, résumés, descriptions, auteurs, transcriptions, écrits,
// noms de fichiers, légendes). Tous les mots doivent y être, accents et
// majuscules ignorés. On touche un résultat : la vue vole jusqu'à lui.
const plier = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// les champs, du plus parlant au moins parlant (le poids sert à classer)
function champsDe(s) {
  const mv = machineDe(s);
  return [
    [versoDe(s.lien), 5, 'ton verso'],
    [s.ecrit || s.videoPartagee ? s.texte : '', 5, s.partage ? 'partagé' : 'écrit'],
    [s.conv ? s.titre : '', 5, 'titre'],
    [s.conv ? s.question : '', 4, 'question'],
    [s.conv ? s.verso : '', 2, 'réponse'],
    [mv && mv.resume, 4, 'résumé'],
    [mv && mv.description, 3, 'description'],
    [mv && mv.auteur ? '@' + mv.auteur : s.auteur ? '@' + s.auteur : '', 3, 'auteur'],
    [s.photo ? (s.chemin || s.nom) : '', 2, 'fichier'],
    [mv && mv.texte, 1, 'transcription'],
    [!s.photo && !s.ecrit && !s.reelle && !s.conv ? s.inf.legende : '', 1, 'légende'],
  ].filter(c => c[0]);
}
let indexRecherche = null, indexPour = null;
function indexer() {
  if (indexRecherche && indexPour === S) return indexRecherche;
  indexPour = S;
  indexRecherche = S.map(s => champsDe(s).map(([t, poids, nom]) => ({ t, p: plier(t), poids, nom })));
  return indexRecherche;
}
const oublierIndex = () => { indexRecherche = null; };
function chercherMots(question) {
  const mots = plier(question).split(/\s+/).filter(m => m.length > 1 || /\d/.test(m));
  if (!mots.length) return [];
  const idx = indexer(), r = [];
  for (let i = 0; i < idx.length; i++) {
    const champs = idx[i];
    if (!champs.length) continue;
    let score = 0, meilleur = null, tous = true;
    for (const m of mots) {
      let vu = false;
      for (const c of champs) if (c.p.includes(m)) { vu = true; score += c.poids; if (!meilleur || c.poids > meilleur.poids) meilleur = c; }
      if (!vu) { tous = false; break; }
    }
    if (tous) r.push({ i, score: score + S[i].t / 1e13, champ: meilleur });   // à score égal, le plus récent d'abord
  }
  return r.sort((a, b) => b.score - a.score).slice(0, 60);
}
// un extrait autour du premier mot trouvé, mots surlignés
function extrait(champ, mots) {
  const t = champ.t, p = champ.p;
  let k = Infinity;
  for (const m of mots) { const j = p.indexOf(m); if (j >= 0 && j < k) k = j; }
  const debut = Math.max(0, (k === Infinity ? 0 : k) - 50);
  let morceau = (debut ? '…' : '') + t.slice(debut, debut + 160) + (t.length > debut + 160 ? '…' : '');
  const frag = document.createDocumentFragment();
  const pm = plier(morceau);
  let pos = 0;
  const marques = [];
  for (const m of mots) { let j = pm.indexOf(m); while (j >= 0) { marques.push([j, j + m.length]); j = pm.indexOf(m, j + m.length); } }
  marques.sort((a, b) => a[0] - b[0]);
  for (const [a, b] of marques) {
    if (a < pos) continue;
    frag.append(morceau.slice(pos, a));
    const mk = document.createElement('mark'); mk.textContent = morceau.slice(a, b); frag.append(mk);
    pos = b;
  }
  frag.append(morceau.slice(pos));
  return frag;
}
const elCherche = document.getElementById('cherche'), elTrouves = document.getElementById('trouves');
let minuteurCherche = 0;
function montrerResultats() {
  const q = elCherche.value.trim();
  elTrouves.innerHTML = '';
  if (!q) return;
  const res = chercherMots(q);
  const mots = plier(q).split(/\s+/).filter(m => m.length > 1 || /\d/.test(m));
  if (!res.length) {
    const li = document.createElement('li'); li.className = 'rien';
    li.textContent = N ? 'Rien trouvé.' : 'Rien n\'est encore ouvert.';
    elTrouves.append(li); return;
  }
  for (const { i, champ } of res) {
    const s = S[i];
    const li = document.createElement('li');
    const tete = document.createElement('div'); tete.className = 'tete';
    tete.textContent = `${signeDe(s)}  ${dateCourte.format(s.t)} · ${champ.nom}`;
    const corps = document.createElement('div'); corps.append(extrait(champ, mots));
    li.append(tete, corps);
    li.addEventListener('click', () => {
      flora.ouvrir(false);
      elCherche.blur();
      volerVers(cadrerSpica(i), undefined);
    });
    elTrouves.append(li);
  }
}
elCherche.addEventListener('input', () => { clearTimeout(minuteurCherche); minuteurCherche = setTimeout(montrerResultats, 250); });
elCherche.addEventListener('keydown', e => { if (e.key === 'Enter') { clearTimeout(minuteurCherche); montrerResultats(); elCherche.blur(); } });

// Recharger : la dernière version publiée, sans passer par la mémoire du
// navigateur (le paramètre r change l'adresse, donc rien n'est resservi).
// le manuel (manuel.js, manuel.md) : ce que Florilège sait faire, où en est chaque chose
document.getElementById('manuel').addEventListener('click', () => { import('./manuel.js?v=3').then(m => m.ouvrir()).catch(err => montrerMessage('Le manuel n\'a pas pu s\'ouvrir : ' + err.message)); });
function recharger() {
  const p = new URLSearchParams(location.search);
  p.set('r', Date.now().toString(36));
  location.replace(location.pathname + '?' + p.toString());
}
document.getElementById('recharger').addEventListener('click', recharger);
// Une nouvelle version publiée pendant que la page reste ouverte (Perig, 13 déc. : ses essais
// d'une soirée tournaient sur le code d'avant ; l'application garde la page en mémoire) : au
// retour dans l'application, en ouvrant Flora, et de temps en temps, la page relit index.html
// (sans cache) et compare le numéro de florilege.js au sien. Plus récent : Flora le dit, avec
// Recharger ; elle ne recharge pas seule (une revue en cours serait coupée).
const VERSION_ICI = /[?&]v=([\d-]+)/.exec(import.meta.url)?.[1] || null;
flora.retirerNouvelles('version', 'appli');   // la page vient de (re)charger : s'il y a du neuf, le contrôle le redira
let versionVerifiee = -Infinity, versionAnnoncee = null;
async function versionPubliee() {
  try {
    const r = await fetch(new URL('index.html?verifier=' + Date.now().toString(36), location.href), { cache: 'no-store' });
    return r.ok ? /florilege\.js\?v=([\d-]+)/.exec(await r.text())?.[1] || null : null;
  } catch (_) { return null; }   // hors ligne : on verra plus tard
}
async function verifierVersion({ toujours = false } = {}) {
  if (!VERSION_ICI || (!toujours && performance.now() - versionVerifiee < 60000)) return null;
  if (!toujours) versionVerifiee = performance.now();
  const v = await versionPubliee();
  if (!v || v <= VERSION_ICI || v === versionAnnoncee) return v;
  versionAnnoncee = v;
  flora.direChoix({ source: 'version', nouvelle: 'version', choix: [['recharger', 'Recharger'], ['plus-tard', 'Plus tard']],
    texte: `**Une nouvelle version de Florilège** est là (page du ${dateVersion(v)} ; tu as celle du ${datePage}). **Recharger** la prend : l'espace se refait, et ce qui est en cours s'arrête.` });
  return v;
}
ecouterFlora('flora:choix', ({ source, cle } = {}) => { if (source === 'version' && cle === 'recharger') recharger(); });
// L'application elle-même (Perig, 13 déc. : « On peut avoir pour "une nouvelle version dans
// Releases veux-tu télécharger" ? ») : la pré-version « apk » du dépôt public porte un fichier
// florilege-appli-AAAA-MM-JJ-HHhMM.apk, à la même heure (du Québec) que Version.DATE de
// l'application. Plus récente : Flora le dit, avec Télécharger (le navigateur la prend ;
// l'ouvrir l'installe par-dessus). Au plus une question au service toutes les trois minutes :
// c'était une demi-heure, et Flora se taisait quand une application venait de paraître (Perig,
// 22 déc. : « il ne me dit pas de télécharger ») ; une question sans réponse ne compte pas.
const FREIN_APPLI = 3 * 60000, FREIN_REFUS = 10 * 60000;   // (GitHub : soixante questions par heure, par adresse)
nouvelleAppli.retenir(captures.dansLAppli ? captures.versionAppli() : null);
let appliProchaine = -Infinity, appliAnnoncee = null;
const CHOIX_APPLI = [['telecharger', 'Télécharger'], ['plus-tard', 'Plus tard']];
const texteAppli = (v, ici) => `**Une nouvelle version de l'application** est dans Releases (du ${dateVersion(v)} ; tu as celle du ${dateVersion(ici) || '?'}). Veux-tu la télécharger ? Ouvre-la une fois téléchargée : elle s'installe par-dessus l'ancienne, rien n'est perdu.`;
async function verifierAppli({ toujours = false } = {}) {
  const ici = captures.dansLAppli ? captures.versionAppli() : null;   // (« dev » : construite à la main)
  if (!/^\d{8}-\d{4}$/.test(ici || '') || (!toujours && performance.now() < appliProchaine)) return null;
  if (!toujours) appliProchaine = performance.now() + FREIN_APPLI;
  const { v, refus } = await nouvelleAppli.lireRelease();
  if (!v && !toujours) appliProchaine = refus ? performance.now() + FREIN_REFUS : -Infinity;
  if (!v || v <= ici || v === appliAnnoncee) return v;
  appliAnnoncee = v;
  flora.direChoix({ source: 'appli', nouvelle: 'appli', choix: CHOIX_APPLI, texte: texteAppli(v, ici) });
  return v;
}
// Demandé (Outils › Nouvelle application, ou « y a-t-il une nouvelle version ? ») : tout de suite,
// sans frein, et la réponse dans le fil, quelle qu'elle soit ; sans réponse, Télécharger quand même.
async function chercherAppli() {
  const ici = captures.dansLAppli ? captures.versionAppli() : null;
  const { v, raison } = await nouvelleAppli.lireRelease();
  flora.retirerNouvelles('appli');   // dite ici : pas une seconde fois dans les nouvelles
  if (v) appliAnnoncee = v;
  // « à jour », c'est aussi la page : une plus récente se dit dans la même réponse, avec Recharger
  const page = await versionPubliee(), neuve = page && page > VERSION_ICI;
  if (v && ici && v <= ici) {
    if (neuve) { versionAnnoncee = page; flora.retirerNouvelles('version'); }
    flora.direChoix({ source: neuve ? 'version' : 'appli', choix: neuve ? [['recharger', 'Recharger'], ['plus-tard', 'Plus tard']] : [],
      texte: `Tu as la dernière application (celle du ${dateVersion(ici)}).` + (neuve ? ` La page, elle, a une version plus récente (du ${dateVersion(page)} ; tu as celle du ${datePage}) : **Recharger** la prend.` : page ? ` La page aussi est la dernière (${datePage}).` : '') });
    return v;
  }
  flora.direChoix({ source: 'appli', choix: CHOIX_APPLI, texte: v ? (ici ? texteAppli(v, ici) : `La dernière application est celle du ${dateVersion(v)}. Veux-tu la télécharger ?`)
    : `Je n'ai pas pu savoir s'il y en a une plus récente (${raison}). Tu as celle du ${dateVersion(ici) || '?'}. Veux-tu télécharger la dernière quand même ?` });
  return v;
}
flora.intercepter(texte => { if (!nouvelleAppli.demande(texte)) return false; chercherAppli(); return true; }, { nom: 'version' });
document.getElementById('nouvelle-appli').addEventListener('click', () => { flora.fermerCommandes(); chercherAppli(); });
ecouterFlora('flora:choix', ({ source, cle } = {}) => {
  if (source !== 'appli' || cle !== 'telecharger') return;
  const a = document.createElement('a');   // (l'application confie le lien au navigateur)
  a.href = nouvelleAppli.APK; a.target = '_blank'; a.rel = 'noopener';
  document.body.append(a); a.click(); a.remove();
});
function verifierMisesAJour() { verifierVersion(); verifierAppli(); }
document.addEventListener('visibilitychange', () => { if (!document.hidden) verifierMisesAJour(); });
document.getElementById('flora').addEventListener('click', verifierMisesAJour);
setTimeout(verifierMisesAJour, 20000);   // (une page servie par le cache, à l'ouverture)
setInterval(() => { if (!document.hidden) verifierMisesAJour(); }, 15 * 60000);

// pied de la bulle : la date de la page, et celle de l'application quand on y est
// (deux choses distinctes : la page se recharge, l'application se réinstalle)
const piedFlora = !captures.dansLAppli ? `page ${datePage || '?'}`
  : `page ${datePage || '?'} · appli ${dateVersion(captures.versionAppli()) || "d'avant le 1er déc. 13 h 30"}`;
// l'appui long sur Flora : le lasso (comme la pastille par-dessus l'écran) ; les Mesures sont dans Outils
const lassoCarte = creerLasso({
  fenetres: () => [...fenetres.values()],
  choisi: lassoChoisi,
  rien: () => montrerMessage('Entoure une carte, ou quelques mots dans une fenêtre de conversation : promène Flora autour.', 3500),
  cartes: cartesDans, entoure: proposerEffacer,
});
flora.intercepter(texte => { if (!corbeille.demande(texte)) return false; direCorbeille(); return true; }, { nom: 'corbeille' });
// Où en sont les fonctions que seule la carte ouverte voit (flora-fiches.js). Flora le dit quand on le
// demande, comme on veut ; ce qu'elle a vu ici est gardé pour sa bulle, qui s'ouvre sans la carte.
const { nb, pl, jour: leJour } = fiches;
const lesVideos = () => S.filter(s => s.tiktok && !s.guide);
fonctions.declarer({ nom: 'images', etat: () => {
  const l = lesVideos(), sans = l.filter(s => !s.capturee).length, d = serie.lireEtat().dernier;
  if (!l.length) return 'Il n\'y a aucune vidéo TikTok dans ta carte.';
  return (serieEnCours ? `Une série est en cours : ${serieEnCours.faites.length} sur ${serieEnCours.liste.length} faites. ` : '')
    + (sans ? `${nb(sans)} de tes ${pl(l.length, 'vidéo')} ${sans > 1 ? 'n\'ont' : 'n\'a'} pas encore d'image.` : `${l.length > 1 ? `Tes ${nb(l.length)} vidéos ont toutes` : 'Ta vidéo a'} une image.`)
    + (d ? ` La dernière réparation, le ${leJour(d.t)}${d.nom ? `, pour ${d.nom}` : ''}${d.faites != null ? ` : ${pl(d.faites, 'image réparée', 'images réparées')}${d.rates ? `, ${nb(d.rates)} sans succès` : ''}` : ''}.` : '');
} });
fonctions.declarer({ nom: 'tiktok', etat: () => {
  const l = lesVideos();
  if (!l.length) return 'Aucune vidéo TikTok n\'est entrée. L\'export s\'ouvre par ⋯ › tout › Ouvrir.';
  const der = Math.max(...l.map(s => s.t));
  return `${pl(l.length, 'vidéo')} TikTok dans ta carte. La plus récente est du ${leJour(der)}.`;
} });
fonctions.declarer({ nom: 'photos', etat: () => {
  const l = S.filter(s => (s.photo || s.imageRecue) && !s.guide);
  return l.length ? `${pl(l.length, 'photo')} dans ta carte. La plus récente est du ${leJour(Math.max(...l.map(s => s.t)))}.` : 'Aucune photo n\'est entrée dans ta carte.';
} });
fonctions.declarer({ nom: 'sessions', etat: () => {
  if (!sessions.possible()) return 'Les sessions ailleurs se notent dans l\'application Florilège, pas dans le navigateur.';
  const l = sessions.toutes().filter(s => s.visites?.length), a = l.filter(sessions.attend), t = a.slice(0, 5).map(s => `« ${courtTitre(s.titre || s.service, 60)} »`).join(', ');
  if (!l.length) return 'Je n\'ai encore noté aucune session ailleurs.';
  const n = `${pl(l.length, 'session')} ailleurs. `;
  return { dit: n + (a.length ? `${a.length > 1 ? `${nb(a.length)} ont répondu` : 'Une a répondu'} depuis ta dernière visite : ${t}.` : 'Aucune n\'a répondu depuis ta dernière visite.'),
    ia: n + (a.length ? `${nb(a.length)} ont répondu depuis sa dernière visite.` : 'Aucune n\'a répondu depuis sa dernière visite.') };
} });
fonctions.declarer({ nom: 'agenda', etat: () => {
  if (!agenda.possible()) return 'L\'agenda du téléphone se lit dans l\'application Florilège, pas dans le navigateur.';
  if (!agenda.permis()) return 'Je n\'ai pas la permission de lire ton agenda. Elle se donne dans ⋯ › tout › Ouvrir › Agenda.';
  return agenda.actif() ? `Ton agenda est branché : ${pl(agenda.nombre(), 'rendez-vous', 'rendez-vous')} dans ta carte.` : 'J\'ai la permission, mais je n\'ai pas encore lu ton agenda.';
} });
fonctions.declarer({ nom: 'version', etat: () => {
  const ici = captures.dansLAppli ? captures.versionAppli() : null;
  return `Ta page est celle du ${datePage || 'jour'}${ici ? `, ton application celle du ${dateVersion(ici)}` : ''}. `
    + (versionAnnoncee || appliAnnoncee ? `Il y a plus récent : ${[versionAnnoncee && 'la page', appliAnnoncee && 'l\'application'].filter(Boolean).join(' et ')}.` : 'Je n\'ai rien vu de plus récent ; je peux vérifier.');
} });
if (!window.florilegeVisite) {
  setTimeout(() => fonctions.noterEtats(), 30000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) fonctions.noterEtats(); });
}
flora.initFlora({ lasso: lassoCarte, pied: piedFlora });
// l'espace prêté à Flora (flora-scene.js) : ce que la personne regarde, lire et chercher
// dans la carte, et les actions qu'elle accepte (voler, cadrer, montrer, rassembler, disperser)
const sceneFlora = brancherScene({
  S: () => S, N: () => N, visibles: () => visibles, incl: () => vue.incl,
  pointDuPlan, tDe, rectEcran, volerVers, cadrerSpica, cadrerPeriode, chercherMots, versoDe, machineDe,
  lireConversation: uuid => corps.lire(uuid),
  parLeSens: elementsParLeSens, echosParLeSens, passeParLeSens, visite: faireVenir, nomSource: conversations.nomSource,
  avancer: (is, sens) => is.filter(i => avancerCarte(i, sens)).length,
  plier: (i, j) => plierEntre(i, j),
  deplier: () => { if (!plisMain.length) return false; boutons.deplier.click(); return true; },
  // des cartes viennent près d'une autre, comme les sœurs (accourir) ; deux touchers dans le vide les renvoient
  // (Perig, 22 déc., 7a : posées comme les cartes d'un sujet, entières, six à la fois)
  rassembler: (i0, venues) => {
    if (appel) finirAppel();
    approche = { sujet: '', i0, liste: venues.map(i => ({ i, score: 1 })), page: 0, parLeSens: true, appel: null };
    approcherPage(0);
  },
  disperser: () => finirAppel(),
  allerAuPresent: () => allerAuPresent(),
  effacer: is => effacerAvecFlora(is),
  ranger: args => rangerAvecFlora(args),
  selectionner: i => selectionnerRelie(i),
  // relier, délier, comme avec deux doigts (lierPaire) : le même lien, tracé, mesuré, défaisable
  liens: () => liens.lire(),
  relier: paires => {
    const neufs = liens.relierTous(paires.filter(([i, j]) => S[i] && S[j]).map(([i, j]) => [S[i].lien, S[j].lien]));
    if (!neufs) return null;
    carteLiens = null;
    for (const l of neufs) { tracer(l.a, l.b); apprendreDuLien(l.a, l.b); }
    if (neufs.length) montrerBarreLien(neufs.length > 1 ? `${neufs.length} liens.` : 'Liées.', 'Défaire', () => { for (const l of neufs) delierPaire(l.a, l.b); });
    return neufs.length;
  },
  relierLiens: paires => { const n = liens.relierTous(paires); carteLiens = null; return !!n; },
  delier: (i, j) => { const a = S[i].lien, b = S[j].lien; if (!liens.lireGardes().some(l => liens.relies(l, a, b))) return false; delierPaire(a, b); return true; },
  ouvrir: i => { const u = S[i].adresse || S[i].lien; if (!/^https?:/.test(u || '')) return false; ouvrirLien(u); return true; },
  laVue: () => ({ x: vue.x, y: vue.y, dist: vue.dist, incl: vue.incl, z: vue.z, tour: vue.tour }),
});
// « Descends dans le présent » (Perig, 22 déc. ; choix 6b) : la vue va à la ligne du maintenant,
// tout en bas, à la même hauteur, sans l'IA et sans demander. Rend ce que la scène attend.
async function allerAuPresent() {
  avancerLePresent();
  ancrerA(0);
  const y = present.yPresent(vue.dist * TAN);
  flora.ouvrir(false);
  if (!vol && Math.abs(vue.y - y) < vue.dist * TAN * 0.05) { montrerMessage('Tu es déjà au présent.', 2500); return { ok: true, message: 'Tu y étais déjà.' }; }
  const v = { x: vue.x, y, dist: vue.dist };
  await volerVers(v);
  if (Math.abs(vue.y - y) > 1e-6) return { ok: true };   // un doigt a repris la vue en chemin
  placerCamera();
  const vide = !S.some(s => { const r = Math.abs(s.y - y) < vue.dist * 4 && rectEcran(s.i); return r && r.x < innerWidth && r.x + r.w > 0 && r.y < innerHeight && r.y + r.h > 0; });
  montrerMessage(vide ? 'Te voici au présent. Rien n\'est posé juste ici : rapproche deux doigts pour voir plus large.' : 'Te voici au présent.', vide ? 5000 : 2000);
  return { ok: true };
}
flora.intercepter(texte => {
  if (!present.demande(texte)) return false;
  allerAuPresent().catch(e => direFlora('Je n\'ai pas pu aller au présent : ' + (e?.message || e)));
  return true;
}, { nom: 'present' });
// « Approche-moi toutes les cartes qui parlent de X » (Perig, 22 déc. 2026 ; approcher.js) : pour
// lier ce qui est loin, Flora le rapproche d'abord. Sans l'IA qui converse et sans « Oui » : on
// l'a demandé en toutes lettres, et rien n'est déplacé pour de bon. Elles viennent autour de la
// carte qu'on regarde, si l'on en regarde une ; sinon autour de la plus proche du sujet. Par
// pages ; Les suivantes, Renvoyer. Deux doigts sur deux d'entre elles les lient, comme partout.
let approche = null;   // { sujet, i0, liste: [{ i, score }], page, appel }
const elApproche = document.createElement('div');
elApproche.id = 'approche';
elApproche.style.cssText = 'position:fixed;left:10px;bottom:calc(14px + env(safe-area-inset-bottom));max-width:calc(100vw - 96px);box-sizing:border-box;z-index:30;display:none;'
  + 'flex-direction:column;gap:8px;padding:10px 12px;border-radius:16px;border:1px solid rgba(245,210,122,.5);background:rgba(20,20,28,.92);color:#eee;font:14px/1.35 system-ui,sans-serif;touch-action:none';
elApproche.innerHTML = '<div class="mot"></div><div style="display:flex;gap:8px"><button data-quoi="suite">Les suivantes ›</button><button data-quoi="oui">Garder</button><button data-quoi="non">Non</button><button data-quoi="fin">Renvoyer</button></div>';
for (const b of elApproche.querySelectorAll('button')) b.style.cssText = 'min-height:40px;padding:0 14px;border-radius:20px;border:1px solid #f5d27a;background:transparent;color:#f5d27a;font:inherit';
document.body.appendChild(elApproche);
function peindreApproche() {
  if (approche && appel !== approche.appel) approche = null;   // renvoyées, ou un autre appel
  elApproche.style.display = approche ? 'flex' : 'none';
  document.body.classList.toggle('approche', !!approche);   // l'encart des couloirs attend (style de la page)
  if (!approche) return;
  const p = approcher.page(approche.liste, approche.page), n = approche.liste.length;
  elApproche.querySelector('.mot').textContent = approche.visite ? `Une visite du ${dateCourte.format(S[p.ici[0].i].t)}` : `${approche.sujet ? `« ${approche.sujet} » : ` : ''}${p.suite ? `${p.de} à ${p.a} sur ${n}` : n > 1 ? `${n} cartes` : 'une carte'} autour${approche.parLeSens ? '' : ' (par les mots)'}. Deux doigts sur deux cartes les lient.`;
  elApproche.querySelector('[data-quoi=suite]').style.display = p.suite ? '' : 'none';
  for (const q of ['oui', 'non']) elApproche.querySelector(`[data-quoi=${q}]`).style.display = approche.visite?.cle ? '' : 'none';   // garder ou refuser une visite, sans rouvrir Flora
}
function approcherPage(k) {
  const a = approche, p = approcher.page(a.liste, k);
  a.page = p.k;
  appel = a.appel = { i: a.i0, uuid: S[a.i0].uuid, tour: -1, flora: true, reliefs: new Map(),
    reponses: new Map(p.ici.filter(x => S[x.i].conv).map(x => [S[x.i].uuid, x.tour ?? -1])) };
  peindreApproche();   // (d'abord : sa hauteur est prise sur l'écran)
  // toutes entières à l'écran, sans se recouvrir, de la plus ancienne à la plus récente
  const ici = p.ici.slice().sort((x, y) => S[x.i].t - S[y.i].t);
  const { milieu, places } = approcher.placer(ici.length, { w: innerWidth, h: innerHeight, bas: elApproche.offsetHeight + 20, haut: 8, rapport: L / H, egales: !!a.visite });
  const v = cadrerSpica(a.i0, milieu.h / innerHeight), axeY = (milieu.y - innerHeight / 2) / milieu.h;
  volerVers({ ...v, y: v.y + axeY * H * S[a.i0].echelle }, 900);
  accourir(a.i0, ici.map(x => ({ i: x.i, score: x.score })), { direct: { dist: v.dist, axeY, regard: !!a.visite,
    places: places.map(q => ({ x: (q.x - milieu.x) / milieu.h, y: (milieu.y - q.y) / milieu.h, a: q.h / milieu.h })) } });
}
elApproche.addEventListener('click', e => {
  const quoi = e.target.closest('button')?.dataset.quoi;
  if (!quoi || !approche) return;
  if (quoi === 'oui' || quoi === 'non') { const { cle } = approche.visite; approche.visite = {}; peindreApproche(); emettreFlora('flora:visite-geste', { cle, quoi }); if (quoi === 'oui') return; }
  if (quoi !== 'suite') { finirAppel(); peindreApproche(); } else approcherPage(approche.page + 1);
});
ecouterFlora('flora:visite-dite', ({ texte } = {}) => { if (texte) montrerMessage(texte, 4500); });
setInterval(() => { if (approche && appel !== approche.appel) peindreApproche(); }, 300);
const DE_SORTE = { note: estNote, conv: s => !!s.conv, video: s => !!s.tiktok, photo: s => !!s.photo };
async function approcherLesCartes({ sujet, sorte }) {
  const r0 = sceneFlora.regard(), fixe = r0.fixee != null ? sceneFlora.indiceDe(r0.fixee) : -1;
  const lien0 = fixe >= 0 ? S[fixe].lien : null;
  const listes = [];
  let parLeSens = true;
  for (const un of approcher.sujets(sujet)) {
    const r = await sceneFlora.echosDe(un, { exclure: fixe });
    parLeSens = parLeSens && r.parLeSens;
    // sans le sens et sans mot assez long : la recherche ordinaire
    listes.push(r.parLeSens || r.echos.length ? r.echos : chercherMots(un).slice(0, 30).map((x, k) => ({ i: x.i, score: 1 / (1 + k) })));
  }
  const echos = approcher.reunir(listes);
  // l'espace a pu se refaire pendant la recherche : la carte regardée se retrouve par son lien
  let i0 = lien0 ? indiceDuLien(lien0) : -1;
  let liste = echos.filter(e => S[e.i] && e.i !== i0 && !S[e.i].guide && (!sorte || DE_SORTE[sorte](S[e.i])));
  if (!liste.length) {
    direFlora(`Je ne trouve ${sorte ? 'rien de cette sorte' : 'aucune carte'} qui parle de « ${sujet} »${parLeSens ? '' : ' (j\'ai cherché par les mots : le sens demande la clé et les cartes vectorisées)'}.`);
    flora.ouvrir(true);
    return;
  }
  const n = liste.length;
  if (i0 < 0) { i0 = liste[0].i; liste = liste.slice(1); }
  direFlora(`${n > 1 ? `${n} cartes parlent` : 'Une carte parle'} de « ${sujet} »${parLeSens ? '' : ' (par les mots)'}${lien0 ? `. Je ${n > 1 ? 'les' : 'l\''} approche de « ${courtTitre(nomCarte(i0), 50)} »` : ''}.`);
  flora.ouvrir(false);
  if (appel) finirAppel();
  if (!liste.length) { volerVers(cadrerSpica(i0, 0.55)).then(() => eclat(i0)); return; }
  approche = { sujet: courtTitre(sujet, 40), i0, liste, page: 0, parLeSens, appel: null };
  approcherPage(0);
}
flora.intercepter(texte => {
  const d = approcher.demande(texte);
  if (!d) return false;
  montrerMessage(`Je cherche « ${courtTitre(d.sujet, 40)} »…`, 2500);
  approcherLesCartes(d).catch(e => direFlora('Je n\'ai pas pu les approcher : ' + (e?.message || e)));
  return true;
}, { nom: 'approcher' });
// Hors des conversations, par le sens d'un texte : les vecteurs des vidéos, de l'agenda et
// des notes (vecteurs-elements.js), comparés au vecteur du texte (même modèle) ; une
// carte par vecteur (un événement qui se répète : la fois la plus proche de t).
// null si le téléphone n'a pas de quoi (clé, conversations ou éléments vectorisés).
async function elementsParLeSens(texte, { t = Date.now(), max = 8, plancher = 0.2, relatif = 0.6 } = {}) {
  const cle = localStorage.getItem(CLES_FLORA.cleIA);
  if (!cle) return null;
  const tous = await magasinElements().tous().catch(() => new Map());
  if (!tous.size) return null;
  const q = await vecteurPour(texte);
  const parCle = new Map();
  for (const s of S) {
    if (s.conv) continue;
    const k = cleSens(s);
    if (!k || !tous.has(k)) continue;
    const d = parCle.get(k);
    if (d === undefined || Math.abs(s.t - t) < Math.abs(S[d].t - t)) parCle.set(k, s.i);
  }
  const r = [];
  for (const [k, i] of parCle) {
    const v = tous.get(k); let d = 0;
    for (let j = 0; j < q.length; j++) d += v[j] * q[j];
    r.push({ i, score: d });
  }
  r.sort((a, b) => b.score - a.score);
  if (!r.length) return [];
  // comme les sœurs : assez proches dans l'absolu, et pas trop loin du meilleur
  const seuil = Math.max(plancher, r[0].score * relatif);
  return r.filter(x => x.score >= seuil).slice(0, max);
}
// Le vecteur d'un texte (resonance.js), gardé pour la recherche suivante du même texte
// (les conversations puis les autres cartes : une seule question au service).
let dernierVecteur = null;
function vecteurPour(texte) {
  if (dernierVecteur && dernierVecteur.texte === texte) return dernierVecteur.p;
  const p = vecteurDuTexte(texte, { cle: localStorage.getItem(CLES_FLORA.cleIA) });
  dernierVecteur = { texte, p };
  p.catch(() => { if (dernierVecteur && dernierVecteur.p === p) dernierVecteur = null; });
  return p;
}
// Les échos d'une idée, par le sens (lasso 4 et 5, et Flora) : les conversations par leur
// passage le plus proche, puis les autres cartes ; un même seuil, plus strict que pour les
// sœurs (c'est la même idée qu'on cherche, pas une parente). null sans de quoi.
const ECHO_PLANCHER = 0.3, ECHO_RELATIF = 0.75;
async function echosParLeSens(texte, { exclure = null, t = Date.now() } = {}) {
  const cle = localStorage.getItem(CLES_FLORA.cleIA);
  const meta = cle ? await magasinTelephone().meta().catch(() => null) : null;
  if (!meta || !meta.modele) return null;
  const q = await vecteurPour(texte);
  const convs = (await chercheur().chercher(q, { max: 40, exclure }))
    .map(x => ({ i: indiceConv(x.uuid), score: x.score, tour: x.tour, part: x.part })).filter(x => x.i !== undefined);
  const autres = await elementsParLeSens(texte, { t, max: 40, plancher: 0, relatif: 0 }).catch(() => null) || [];
  const r = [...convs, ...autres].sort((a, b) => b.score - a.score);
  if (!r.length) return [];
  const seuil = Math.max(ECHO_PLANCHER, r[0].score * ECHO_RELATIF);
  return r.filter(x => x.score >= seuil);
}
// Le passé qui répond à un texte (la visiteuse ; flora-scene.js, passe) : par le sens seulement, ce qui
// est d'avant une date, dans les conversations et les notes. Un passage très général est proche de
// tout, donc il reviendrait toujours : on lui retire ce qu'il a de commun avec des passages pris au
// hasard. null sans clé ni vecteurs. → [{ i, score, tour?, part? }], le plus proche d'abord
let temoins = null;
async function passeParLeSens(texte, { exclure = -1, avant = Infinity, max = 24 } = {}) {
  const cle = localStorage.getItem(CLES_FLORA.cleIA), meta = cle ? await magasinTelephone().meta().catch(() => null) : null;
  const notes = cle ? await elementsParLeSens(texte, { t: Math.min(avant, Date.now()), max: 60, plancher: ECHO_PLANCHER, relatif: 0 }).catch(() => null) : null;
  if (!meta?.modele && !notes) return null;
  let convs = [];
  if (meta?.modele) {
    const q = await vecteurPour(texte), dans = S.filter(s => s.conv && !s.guide && s.t <= avant && s.i !== exclure).map(s => s.uuid);
    convs = dans.length ? (await chercheur().chercher(q, { max, dans })).filter(x => x.score >= ECHO_PLANCHER) : [];
    const T = await (temoins ??= echantillonPassages(60, 300).catch(() => []));
    if (T.length >= 50) for (const x of convs) {
      const v = await chercheur().vecteur(x.uuid, x.tour);
      let s = 0;
      if (v) for (const t of T) for (let j = 0; j < v.length; j++) s += v[j] * t[j];
      x.commun = s / T.length;
    }
  }
  const l = convs.filter(x => x.commun !== undefined), moyen = l.length ? l.map(x => x.commun).sort((a, b) => a - b)[l.length >> 1] : 0;
  const r = [...convs.map(x => ({ i: indiceConv(x.uuid), score: x.score - Math.max(0, (x.commun ?? moyen) - moyen), tour: x.tour, part: x.part })),
    ...(notes || []).filter(x => S[x.i].ecrit && S[x.i].t <= avant && x.i !== exclure)].filter(x => S[x.i]).sort((a, b) => b.score - a.score);
  return r.filter(x => x.score >= r[0].score * ECHO_RELATIF).slice(0, max);
}
// « Faire venir » (Perig, 26 déc. 2026) : la carte d'autrefois (i) traverse l'espace, le regard va la
// chercher et la suit, et elle se pose près de celle d'aujourd'hui (j), ouverte au passage, qui
// s'éclaire. Comme toute carte venue : deux touchers dans le vide, ou Renvoyer, et elle rentre.
async function faireVenir(i, j, { tour = -1, part = 0, dit = '', cle = '' } = {}) {
  if (appel) finirAppel();
  const uuid = S[i].uuid, parle = S[i].conv && tour >= 0;
  if (j < 0 || !S[j] || j === i) {   // rien à côté de quoi se poser : on va la voir chez elle
    if (parle) { aViser = { i, tour, jusqua: performance.now() + 60000 }; fenetres.get(i)?.viser(tour); }
    await volerVers(cadrerSpica(i, 0.8));
    sceneFlora.montrerIndices([i], 5000);
    return;
  }
  approche = { sujet: '', i0: j, liste: [{ i, score: 1, tour }], page: 0, parLeSens: true, appel: null, visite: { cle } };
  approcherPage(0);
  if (!parle) return;
  const a = appel, tours = await corps.lire(uuid).catch(() => null), texte = texteDuPassage(tours, tour, part);
  if (!texte || appel !== a) return;
  const r = { passage: texte, mots: [] };
  a.reliefs.set(uuid, { tour, r });
  const f = fenetres.get(indiceConv(uuid));
  if (f?.tours()) f.marquerRelief(tour, r);
  // puis, en or, les mots du passage qui répondent (relief.js), si le sens est là
  if (dit) vecteurPour(dit).then(q => q && calculerReliefs(a, q, [{ uuid, tour, part }])).catch(() => null);
}
const lassos = new Map();   // carte de lasso dans le fil de Flora → ce qui a été entouré
// les mots entourés, en or dans leur fenêtre ; Flora propose ce qu'on en fait
function lassoChoisi({ f, k, texte, portes = [] }) {
  const sp = S[f.i];
  f.marquerRelief(k, { passage: texte, mots: [texte] });
  emettreFlora('flora:ecran', { titre: sp.titre, app: 'Florilège', texte });
  // les références prises dans la boucle, lues tout de suite (la fenêtre peut se fermer)
  const refs = portes.map(p => referenceDe(f, { k, ...p }));
  // le lasso d'avant, dans une autre conversation : on peut plier le temps jusqu'à lui
  const avant = [...lassos.values()].reverse().find(l => l.uuid !== sp.uuid && indiceConv(l.uuid) !== undefined);
  const pres = avant && S[indiceConv(avant.uuid)];
  const id = flora.proposerLasso({ texte, titre: sp.titre, date: dateCourte.format(sp.t), t: sp.t, source: conversations.nomSource(sp.source), refs: refs.length,
    plierVers: pres ? courtTitre(pres.titre, 40) : '' });
  lassos.set(id, { uuid: sp.uuid, k, texte, refs, avant: avant ? avant.uuid : null });
}
ecouterFlora('flora:lasso-choix', ({ id, quoi }) => {
  if (!['soeurs', 'ailleurs', 'premiere', 'frise', 'verso', 'refs', 'avancer', 'reculer', 'plier', 'effacer'].includes(quoi)) return;
  const l = lassos.get(id), i = l && indiceConv(l.uuid);
  if (i === undefined || !S[i]) { direFlora('Ce lasso est d\'avant le dernier chargement : entoure à nouveau les mots.'); return; }
  if (quoi === 'effacer') { proposerEffacer([i]); return; }
  if (quoi === 'ailleurs') { venirDAilleurs(i, l.texte); return; }
  if (quoi === 'premiere' || quoi === 'frise') { suivreIdee(i, l.texte, quoi); return; }
  if (quoi === 'verso') { auVerso(i, l.texte); return; }
  if (quoi === 'refs') { montrerReferences(l.refs || []); return; }
  if (quoi === 'avancer' || quoi === 'reculer') {
    if (!avancerCarte(i, quoi === 'avancer' ? 1 : -1)) direFlora(quoi === 'avancer' ? 'Elle est déjà tout devant.' : 'Elle est déjà tout au fond.');
    return;
  }
  if (quoi === 'plier') {
    const j = l.avant && indiceConv(l.avant);
    if (j === undefined || j === null || !S[j]) { direFlora('Le lasso d\'avant n\'est plus là : entoure d\'abord un passage dans l\'autre conversation.'); return; }
    const r = plierEntre(i, j);
    direFlora(r.message);
    return;
  }
  if (appel) finirAppel();
  lancerAppel(i, l.k, { texte: l.texte });
});
// ─── Effacer, au lasso ; la corbeille ─────────────────────────────────────
// Perig, 11 déc. : « On devrait avoir l'option d'effacer des choses. Ça passerait par
// Flora avec le lasso. » Le lasso autour de cartes (sans mots pris dans une fenêtre) :
// Flora les nomme et propose de les effacer. Toute carte peut l'être, même importée ;
// elle va dans la corbeille (corbeille.js), d'où « ramène ce que j'ai effacé » la remet.
// Les cartes prises : celles dont le centre est dans la boucle ; sinon celle, la plus
// grande à l'écran, sous le milieu de la boucle (un lasso tracé dans une carte proche).
function cartesDans(boucle) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, cx = 0, cy = 0;
  for (const [x, y] of boucle) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); cx += x; cy += y; }
  cx /= boucle.length; cy /= boucle.length;
  const prises = new Set();
  let dessous = -1, hDessous = 0;
  for (let k = 0; k < visibles.n; k++) {
    const i = visibles.i[k], r = visibles.rects[k];
    if (!S[i]) continue;
    const mx = r.x + r.w / 2, my = r.y + r.h / 2;
    if (mx >= x0 && mx <= x1 && my >= y0 && my <= y1 && dedans(mx, my, boucle)) prises.add(i);
    else if (cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h && r.h > hDessous) { dessous = i; hDessous = r.h; }
  }
  if (!prises.size && dessous >= 0) prises.add(dessous);
  if (!prises.size && pageI >= 0 && elPage.classList.contains('visible')) {   // la page vivante, qu'on lit
    const b = elPage.getBoundingClientRect();
    if (cx >= b.left && cx <= b.right && cy >= b.top && cy <= b.bottom) prises.add(pageI);
  }
  return [...prises];
}
// « fleur, 10 décembre 2026 : « Recadrage… » »
function nomCarte(i) {
  const s = S[i];
  let titre = '';
  if (s.conv || s.agenda || s.session) titre = s.titre || s.question || s.texte || '';
  else if (s.ecrit && !s.imageRecue) {
    const l = brut(String(s.note ?? s.texte ?? '')).split('\n').map(x => x.trim()).filter(Boolean);
    titre = (s.fleur && l.length > 1 ? l[1] : l[0]) || '';
  } else if (s.photo || s.imageRecue) titre = s.nom || '';
  else if (s.tiktok) { const mv = machineDe(s); titre = (mv && (mv.resume || mv.description)) || (s.auteur ? '@' + s.auteur : ''); }
  titre = courtTitre(titre, 60);
  const quand = Number.isFinite(s.t) ? dateCourte.format(s.t) : '';
  return `${s.lemme ? 'lemme' : s.fleur ? 'fleur' : sorteDe(s)[0]}${quand ? ', ' + quand : ''}${titre ? ` : « ${titre} »` : ''}`;
}
const aEffacer = new Map();   // carte de Flora → les cartes entourées { lien, titre, t }
// dit : comment Flora présente les cartes (« Tu as entouré… » au lasso)
function proposerEffacer(ix, dit = '') {
  ix = [...new Set(ix)].filter(i => S[i]);
  // le guide ne va pas à la corbeille : il se retire en entier (guide-bloc.js)
  const avecGuide = ix.some(i => S[i].guide);
  ix = ix.filter(i => !S[i].guide);
  if (!ix.length) {
    if (avecGuide) { flora.fermerCommandes(); direFlora('Ce sont des cartes du guide : il ne s\'efface pas carte par carte. « Retire le guide » le retire en entier, « remets le guide » le ramène.'); flora.ouvrir(true); }
    return;
  }
  const n = ix.length, plus = n - 6;
  const liste = ix.slice(0, 6).map(i => '- ' + nomCarte(i)).join('\n') + (plus > 0 ? `\n- et ${plus} autre${plus > 1 ? 's' : ''}` : '');
  sceneFlora.montrerIndices(ix);
  flora.fermerCommandes();
  const id = flora.direChoix({
    texte: `${dit || `Tu as entouré ${n > 1 ? n + ' cartes' : 'une carte'} :`}\n${liste}\n\n${dit ? '' : n > 1 ? 'Je les efface ? ' : 'Je l\'efface ? '}${n > 1 ? 'Elles iront' : 'Elle ira'} dans la corbeille ; « ramène ce que j'ai effacé » ${n > 1 ? 'les' : 'la'} remet à sa place.`,
    choix: [['effacer', n > 1 ? `Effacer les ${n}` : 'Effacer'], ...(n === 1 && !bienVue(ix[0]) ? [['voir', 'La voir']] : []), ['laisser', 'Laisser']],
    source: 'effacer',
  });
  aEffacer.set(id, ix.map(i => ({ lien: S[i].lien, titre: nomCarte(i), t: S[i].t })));
  flora.ouvrir(true);
}
// assez grande à l'écran, et dedans : on la reconnaît
function bienVue(i) {
  const r = rectEcran(i);
  return !!r && r.h > innerHeight * 0.18 && r.x + r.w / 2 > 0 && r.x + r.w / 2 < innerWidth && r.y + r.h / 2 > 0 && r.y + r.h / 2 < innerHeight;
}
// Les cartes { lien, titre, t } vont à la corbeille ; Flora le dit, avec Ramener. Rend combien.
function mettreALaCorbeille(cartes) {
  const jetees = corbeille.jeter(cartes), n = jetees.length;
  if (!n) return 0;
  reposerCorbeille();
  flora.direChoix({
    texte: `${n > 1 ? `Effacées : ${n} cartes` : 'Effacée'}, dans la corbeille. « Ramène ce que j'ai effacé » ${n > 1 ? 'les' : 'la'} remet à sa place.`,
    choix: [['ramener:' + jetees[0].quand, 'Ramener']], source: 'corbeille',
  });
  return n;
}
// L'action de l'IA, déjà acceptée (flora-scene.js) ; ses cartes s'entourent d'or dès qu'elle propose
function effacerAvecFlora(is) {
  const ix = is.filter(i => S[i] && !S[i].guide);
  if (!ix.length) return { ok: false, message: 'le guide ne s\'efface pas carte par carte ; « retire le guide » le retire en entier' };
  return mettreALaCorbeille(ix.map(i => ({ lien: S[i].lien, titre: nomCarte(i), t: S[i].t }))) ? { ok: true } : { ok: false, message: 'déjà dans la corbeille' };
}
ecouterFlora('flora:proposition', ({ action, args } = {}) => { if (action === 'effacer') sceneFlora.montrer(args?.ids || []); });
// « Supprime cette carte », « efface la note sur les courges » (Perig, 22 déc. ; effacer.js) :
// la carte tenue, celle qu'on lit, ou celle du milieu de l'écran ; ou celles qui portent les mots dits.
function carteRegardee() {
  if (saisie >= 0 && S[saisie]) return saisie;
  if (pageI >= 0 && S[pageI] && elPage.classList.contains('visible')) return pageI;
  const { fixee } = sceneFlora.regard();
  return fixee == null ? -1 : sceneFlora.indiceDe(fixee);
}
const SORTE_EFFACER = { ...DE_SORTE, fleur: s => !!s.fleur, lemme: s => !!s.lemme, session: s => !!s.session, agenda: s => !!s.agenda, photo: s => !!(s.photo || s.imageRecue) };
const LESQUELLES = 6;
flora.intercepter(texte => {
  const d = effacer.demande(texte);
  if (!d) return false;
  if (d.quoi !== 'decrite') {
    // « supprime-la » : la carte tenue ; sinon peut-être celle dont on parlait, et l'IA le sait
    if (d.quoi === 'pronom' && saisie < 0 && localStorage.getItem(CLES_FLORA.cleIA)) return false;
    const i = carteRegardee();
    if (saisie >= 0) relacher();
    if (i >= 0) proposerEffacer([i], 'C\'est bien cette carte que j\'efface ?');
    else { direFlora('Je ne vois pas de quelle carte tu parles. Approche-toi d\'elle, tiens-la du doigt, ou décris-la-moi : « supprime la carte qui parle de… ».'); flora.ouvrir(true); }
    return true;
  }
  const trouvees = chercherMots(effacer.mots(d.sujet)).map(r => r.i).filter(i => S[i] && !S[i].guide);
  const deSorte = d.sorte ? trouvees.filter(i => SORTE_EFFACER[d.sorte](S[i])) : trouvees;
  const l = deSorte.length ? deSorte : trouvees;
  if (!l.length) {
    if (localStorage.getItem(CLES_FLORA.cleIA)) return false;   // l'IA cherchera autrement
    direFlora(`Je ne trouve aucune carte avec « ${courtTitre(d.sujet, 40)} ». Dis-moi un mot qui est dessus, ou approche-toi d'elle.`);
    flora.ouvrir(true);
    return true;
  }
  if (l.length === 1) { proposerEffacer(l, 'Tu parles bien de cette carte ? Je l\'efface ?'); return true; }
  const plus = l.length - LESQUELLES;
  sceneFlora.montrerIndices(l.slice(0, LESQUELLES));
  flora.fermerCommandes();
  flora.direChoix({
    texte: `De laquelle parles-tu ?${plus > 0 ? ` Voici les ${LESQUELLES} plus proches ; ${plus > 1 ? `${plus} autres portent` : 'une autre porte'} aussi ces mots.` : ''}`,
    choix: [...l.slice(0, LESQUELLES).map(i => ['aller:' + S[i].lien, nomCarte(i)]), ['aucune', 'Aucune']], source: 'effacer-laquelle', liste: true, garde: [],
  });
  flora.ouvrir(true);
  return true;
}, { nom: 'effacer' });
ecouterFlora('flora:choix', ({ source, cle } = {}) => {
  if (source !== 'effacer-laquelle') return;
  if (!String(cle).startsWith('aller:')) { sceneFlora.montrerIndices([], 0); return; }
  const i = indiceDuLien(String(cle).slice(6));
  if (i === undefined || i < 0) { direFlora('Cette carte n\'est plus dans l\'espace.'); return; }
  proposerEffacer([i], 'C\'est bien cette carte que j\'efface ?');
});
// l'espace reposé sans ce qui est dans la corbeille (ou avec ce qui en revient), la vue gardée
function reposerCorbeille() {
  garderCamera();
  const incl = vue.incl;
  installer(posees);
  if (S.some(x => x.reelle)) brancherCaptures();
  vue.incl = incl;
  sceneFlora.montrerIndices([], 0);
}
function direCorbeille() {
  const l = corbeille.lire();
  flora.fermerCommandes();
  if (!l.length) { direFlora('La corbeille est vide : rien n\'a été effacé.'); flora.ouvrir(true); return; }
  const recents = [...l].sort((a, b) => (b.quand || 0) - (a.quand || 0)), der = corbeille.dernieres(), plus = l.length - 6;
  const liste = recents.slice(0, 6).map(e => '- ' + (e.titre || e.lien)).join('\n') + (plus > 0 ? `\n- et ${plus} autre${plus > 1 ? 's' : ''}` : '');
  const choix = [['tout', l.length > 1 ? `Tout ramener (${l.length})` : 'La ramener']];
  if (der.length < l.length) choix.push(['ramener:' + der[0].quand, der.length > 1 ? `Les ${der.length} dernières` : 'La dernière']);
  choix.push(['laisser', 'Laisser']);
  flora.direChoix({ texte: `Dans la corbeille, ${l.length > 1 ? l.length + ' cartes' : 'une carte'}, les dernières effacées d'abord :\n${liste}`, choix, source: 'corbeille' });
  flora.ouvrir(true);
}
ecouterFlora('flora:choix', ({ id, source, cle } = {}) => {
  if (source === 'effacer') {
    const cartes = aEffacer.get(id);
    aEffacer.delete(id);
    if (cle === 'voir' && cartes) {   // la vue y va ; arrivée, Flora redemande, la carte sous les yeux
      const lien = cartes[0].lien, i = indiceDuLien(lien);
      if (i < 0) { direFlora('Cette carte n\'est plus dans l\'espace.'); return; }
      flora.ouvrir(false);
      sceneFlora.montrerIndices([i], 8000);
      volerVers(cadrerSpica(i, 0.55), 900).then(() => { const j = indiceDuLien(lien); if (j >= 0) proposerEffacer([j], 'C\'est bien cette carte que j\'efface ?'); });
      return;
    }
    if (cle !== 'effacer' && cle !== 'voir') { sceneFlora.montrerIndices([], 0); return; }
    if (!cartes) { direFlora('Cette demande est d\'avant le dernier chargement : redis-moi quelle carte, ou entoure-la.'); return; }
    if (!mettreALaCorbeille(cartes)) direFlora('Elles étaient déjà dans la corbeille.');
    return;
  }
  if (source !== 'corbeille' || cle === 'laisser') return;
  let liens = null;
  if (String(cle).startsWith('ramener:')) {
    const q = Number(String(cle).slice(8));
    liens = corbeille.lire().filter(e => e.quand === q).map(e => e.lien);
    if (!liens.length) { direFlora('Elles ne sont plus dans la corbeille.'); return; }
  } else if (cle !== 'tout') return;
  const sorties = corbeille.ramener(liens), n = sorties.length;
  if (!n) { direFlora('La corbeille est vide.'); return; }
  reposerCorbeille();
  direFlora(n > 1 ? `Ramenées : ${n} cartes, chacune à sa place.` : 'Ramenée à sa place.');
  const i = n === 1 ? S.findIndex(s => s.lien === sorties[0].lien) : -1;
  if (i >= 0) { flora.ouvrir(false); volerVers(cadrerSpica(i), 900); sceneFlora.montrerIndices([i], 5000); }
});

// ── Flora posée sur une carte (Perig, 12 déc. : « Quand on pose Flora sur une fenêtre dans
// l'espace de l'application, il faudrait qu'elle offre la possibilité de réparer l'image s'il
// s'agit par exemple d'un TikTok, mais on pourrait imaginer pour d'autres choses aussi ») :
// emportée, la carte sous elle s'entoure d'or si Flora peut y faire quelque chose, avec ce
// qu'elle fera ; lâchée, elle le propose, et un oui le fait. Pour l'instant : réparer l'image
// d'une vidéo TikTok (dans l'application). L'écran de refus de TikTok, elle le reconnaît
// (a-reparer.js) et le dit.
// Le 12 déc. au soir (Perig) : « pas de changement d'apparence », et la réparation proposée
// « même quand l'image est bonne ». Le cadre suit maintenant la part visible de la carte
// (une carte vue de près dépasse l'écran : son cadre et son mot n'y étaient pas), le mot va
// au-dessus de la tête, la tête s'allume ; et une image n'est proposée que si c'est bien
// l'écran de refus (ou s'il n'y a pas encore d'image).
const elPosee = document.createElement('div');
elPosee.className = 'flora-posee';
elPosee.hidden = true;
document.body.append(elPosee);
const elMot = document.createElement('div');
elMot.className = 'flora-posee-mot';
elMot.hidden = true;
document.body.append(elMot);
let poseeSous = -1;
// sans attendre : null tant que l'image n'est pas lue (la lecture part, le geste suivant saura)
function offreDe(i) {
  const s = S[i];
  if (!s || !s.tiktok || !captures.peutReparer()) return null;
  const id = s.idv || captures.idDe(s.lien);
  if (!id) return null;
  if (!s.capturee) return { quoi: 'reparer', id, mot: '⟳ Choisir son image', refus: false };
  const url = s.urlPetite || s.url, vu = dejaLue(url);
  if (vu === undefined) { imageARefaire(url); return null; }
  return vu?.refus ? { quoi: 'reparer', id, mot: '⟳ Réparer l\'image', refus: true } : null;
}
async function offreLue(i) {
  const s = S[i];
  if (s?.capturee) await imageARefaire(s.urlPetite || s.url);
  return offreDe(i);
}
function cacherPosee() {
  elPosee.hidden = elMot.hidden = true; poseeSous = -1;
  document.getElementById('flora')?.classList.remove('vise');
}
// ─── La loupe de Flora (13 déc. ; brief « Flora transporte », étape 1) ──────
// Flora emportée sur la carte : au-dessus du doigt, une lentille montre en grand ce qu'il y
// a sous sa tête (un second rendu de l'espace, agrandi : aucune carte ne change de taille).
// Le grossissement suit la carte sous la tête (choix 6a de Perig) ; une carte déjà assez
// grande à l'écran n'en a pas besoin, la lentille s'efface. Géométrie : loupe.js.
// Étape 2 (choix 3a) : Flora immobile sur une carte, un cadre d'or se remplit autour d'elle
// dans la lentille (autour de la tête si la lentille n'est pas là) ; plein, la carte
// s'accroche. Portée, elle garde son heure : seul son X suit Flora (c'est le glissement de
// « Déplacer une carte à la main », aimant compris), la lentille la montre parmi ses
// futures voisines, le bord de l'écran emporte la vue. Lâchée, elle se pose là.
let cibleLoupe = null, camLoupe = null, camPlate = null, sceneLoupe = null, disqueLoupe = null;
const OR_LINEAIRE = '1.0, 0.672, 0.188';   // #ffd678, l'or de Flora, en couleur linéaire
function creerLoupe() {
  cibleLoupe = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: true });
  cibleLoupe.texture.colorSpace = THREE.SRGBColorSpace;   // comme l'écran : pas de bandes dans le sombre
  camLoupe = new THREE.PerspectiveCamera();
  camPlate = new THREE.OrthographicCamera(0, innerWidth, innerHeight, 0, -1, 1);
  sceneLoupe = new THREE.Scene();
  disqueLoupe = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: { uTex: { value: cibleLoupe.texture }, uOpacite: { value: 0 }, uPx: { value: 0.01 },
      uRect: { value: new THREE.Vector4() }, uCadre: { value: 0 }, uPlein: { value: 0 },
      uMaison: { value: new THREE.Vector4() }, uAvecMaison: { value: 0 } },
    transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D uTex; uniform float uOpacite; uniform float uPx; uniform vec4 uRect; uniform float uCadre;
      uniform float uPlein; uniform vec4 uMaison; uniform float uAvecMaison;
      varying vec2 vUv;
      // un fin cadre juste autour du rectangle r (UV de la lentille)
      bool surCadre(vec4 r, float ecart, float epais) {
        vec2 lo = r.xy - ecart * uPx, hi = r.zw + ecart * uPx;
        return all(greaterThan(vUv, lo)) && all(lessThan(vUv, hi))
          && !(all(greaterThan(vUv, lo + epais * uPx)) && all(lessThan(vUv, hi - epais * uPx)));
      }
      void main() {
        float r = length(vUv - 0.5) * 2.0;           // 0 au centre, 1 au bord
        float bord = 1.0 - smoothstep(1.0 - 3.0 * uPx, 1.0, r);
        if (bord <= 0.0) discard;
        vec3 c = texture2D(uTex, vUv).rgb;
        vec3 dore = vec3(${OR_LINEAIRE});
        // d'où vient la carte portée : un cadre pâle
        if (uAvecMaison > 0.5 && surCadre(uMaison, 2.5, 1.5)) c = mix(c, dore, 0.3);
        // la carte sous la tête : un cadre pâle, qui se remplit d'or (depuis le haut, dans le
        // sens des aiguilles) tant que Flora s'y attarde ; plein, elle est prise
        if (uCadre > 0.5 && surCadre(uRect, 2.5, 2.5)) {
          vec2 d = vUv - 0.5 * (uRect.xy + uRect.zw);
          float a = atan(d.x, d.y) / 6.2831853;
          if (a < 0.0) a += 1.0;
          c = a <= uPlein ? dore : mix(c, dore * 0.35, 0.75);   // rempli : l'or ; à remplir : un or sombre
        }
        c = mix(c, dore * 0.85, smoothstep(1.0 - 9.0 * uPx, 1.0 - 6.0 * uPx, r));   // l'anneau, 3 px
        gl_FragColor = vec4(c, uOpacite * bord);
        #include <colorspace_fragment>
      }`,
  }));
  disqueLoupe.frustumCulled = false;
  sceneLoupe.add(disqueLoupe);
}
// L'anneau de la prise autour de la tête, quand la lentille n'est pas là (de près)
const elPrise = document.createElement('div');
elPrise.style.cssText = 'position:fixed;left:0;top:0;width:80px;height:80px;border-radius:50%;pointer-events:none;z-index:21;display:none;'
  + '-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 4.5px),#000 calc(100% - 4px));mask:radial-gradient(farthest-side,transparent calc(100% - 4.5px),#000 calc(100% - 4px))';
document.body.appendChild(elPrise);
// la tête emportée est là, sur la carte i (ou -1)
function suivreLoupe(px, py, i) {
  if (!N || !Number.isFinite(px) || !Number.isFinite(py)) return;
  if (!loupe.active) { loupe.active = true; loupe.z = undefined; loupe.D = lentille.diametre(innerWidth, innerHeight); }
  loupe.px = px; loupe.py = py;
  if (prise.g) return;   // la lentille suit la carte portée (dessinerLoupe)
  loupe.sx = px; loupe.sy = py; loupe.i = i;
  // sans carte dessous : la hauteur d'une carte posée au plan regardé
  const r = i >= 0 ? rectEcran(i) : null;
  const h = r ? r.h : H * innerHeight / 2 / (vue.dist * TAN);
  loupe.voulu = lentille.grossissementVoulu(h, loupe.D);
}
// le rayon où chercher la carte sous la tête : ce que montre la lentille (de loin, une
// carte à 44 pixels serait hors de la lentille, et c'est elle qu'on prendrait)
const rayonLoupe = () => AVEC_LOUPE && loupe.z > 0 ? Math.min(44, Math.max(2, loupe.D / (2 * loupe.z))) : 44;
function finirLoupe() {
  finirPortee();
  loupe.active = false; loupe.i = -1;
  prise.i = -1; prise.p = 0; elPrise.style.display = 'none';
  cacherPosee();   // (rendue à sa place par un coin, Flora ne dit pas « lâchée »)
  finirEnvol();
}

// ─── Le vol de Flora (13 déc. ; brief « le vol de Flora », géométrie : envol.js) ─────────
// Perig, après l'essai de la loupe : « une navigation intelligente qui joue le rôle du zoom ».
// Flora promenée de loin ; arrêtée sur une carte (0,4 s), la caméra y descend d'un seul
// mouvement jusqu'à la hauteur du vol, la carte dans la partie de l'écran où Flora n'est pas,
// ses voisines autour. Arrivé, rien ne se passe tant que Flora ne bouge pas (on lit).
// Puis : Flora arrêtée sur une voisine visible, on y passe ; tenue contre un bord, la voisine de
// ce côté (haut : plus ancien ; bas : plus récent ; côtés : X), une après l'autre tant qu'elle y
// reste ; attardée sur la carte plongée, l'anneau se remplit et la carte est prise (choix 6a).
// Portée, la caméra monte pendant qu'on l'emmène et redescend quand Flora s'arrête. Lâchée, avec
// ou sans carte : un temps pour régler la hauteur, deux doigts de la même main, ou reprendre
// Flora et continuer ; puis la caméra remonte à la hauteur de départ, au-dessus de là où l'on est
// arrivé. La hauteur du vol (la part de l'écran qu'occupe la carte plongée) reste pour les vols
// suivants. Les durées suivent le curseur Lenteur des venues. La loupe n'est plus montrée (11a).
// L'inclinaison de la vue reste pendant tout le vol (Perig, 13 déc. : « On peut garder la vue inclinée ? »).
// Perig, après le premier essai (13 déc.) : ni recul au départ, ni extra à l'arrivée, ni cadre
// autour de la carte visée, « plus de fluidité » ; le temps au lâcher ; le retour en hauteur seule.
const AVEC_LOUPE = false;   // la loupe (étape 1 de « Flora transporte ») : le code reste, pour la rappeler
const CLE_HAUTEUR_VOL = 'florilege-hauteur-vol';
const CLE_CONSIGNES_VOL = 'florilege-vol-consignes';
const envol = {
  etat: 'repos',     // repos · loin (Flora emportée, pas encore plongé) · plonge (en route) · pres (plongé) · porte · pause (lâchée) · retour
  depart: null,      // la vue de départ, retenue au premier plongeon
  i: -1,             // la carte plongée
  point: null,       // ou la date (les dates de l'échelle) : son point { x, y, z, h }
  f: vols.partBornee(+localStorage.getItem(CLE_HAUTEUR_VOL)),   // la hauteur du vol
  fChange: false,
  px: 0, py: 0,      // la tête
  ax: 0, ay: 0, at: 0,   // où la tête s'est arrêtée, et depuis quand (secondes)
  bouge: false,      // la tête a bougé depuis l'arrivée
  bord: null, bordT: 0, bordRepris: false,   // le bord de l'écran où est la tête, depuis quand
  cible: -1,         // la carte sous la tête
  vol: null,         // le chemin en cours (le nôtre)
  pauseT: 0,         // lâchée : l'heure du retour (secondes), repoussée tant que des doigts touchent l'espace
  vit: 0,            // portée : la vitesse de la vue hors de la zone du milieu (pixels par seconde)
  imageY: null,      // portée : le haut de l'image que porte Flora (pixels)
  sauts: 0,          // pour les essais
};
function mancheABalai() { return envol.etat === 'plonge' || envol.etat === 'pres' || envol.etat === 'porte' || envol.etat === 'pause'; }
function garderHauteurVol() {
  envol.fChange = false;
  try { localStorage.setItem(CLE_HAUTEUR_VOL, String(+envol.f.toFixed(4))); } catch (_) { /* rien */ }
}
// la carte vue par le vol : où elle est et sa hauteur (échelle comprise)
const carteVol = i => { const s = S[i]; return { x: s.x, y: s.y, z: s.z, h: H * s.echelle }; };
// Le chemin de la vue d'ici jusqu'à b ; autour : le point qui glisse à l'écran jusqu'à sa place
// (la carte visée ; sans lui, la caméra monte ou descend droit). Rend vrai s'il est allé au bout.
function volerEnArc(b, { saut = false, autour = null } = {}) {
  const ici = { ...vue }, c = autour || ici;
  const duree = vols.dureeArc(ici, b, { tan: TAN, ex, saut }, c) * lenteur * 1000;
  if (vol && vol.fin) vol.fin();
  const v = { chemin: u => vols.arc(ici, b, u, c), vers: b, debut: performance.now(), duree };
  vol = v; envol.vol = v;
  vitesse.x = vitesse.y = 0;
  return new Promise(r => { v.fin = r; }).then(() => !!v.fini);
}
// la tête a bougé (pixels de l'écran)
function suivreEnvol(px, py) {
  const e = envol, t = performance.now() / 1000;
  if (e.etat === 'repos') e.etat = 'loin';
  if (e.etat === 'pause') {   // reprise pendant le temps du lâcher : on continue le vol d'ici
    e.etat = 'pres'; e.bouge = false; e.ax = px; e.ay = py; e.at = t;
    e.bord = vols.bordSous(px, py, innerWidth, innerHeight); e.bordT = t; e.bordRepris = true;
  }
  e.px = px; e.py = py;
  if (Math.hypot(px - e.ax, py - e.ay) > IMMOBILE) {
    e.ax = px; e.ay = py; e.at = t;
    if (e.etat === 'pres') e.bouge = true;
  }
  const b = vols.bordSous(px, py, innerWidth, innerHeight);
  if (b !== e.bord) { e.bord = b; e.bordT = t; e.bordRepris = false; }
}
// près d'une poche de Flora (les coins de l'écran) : on n'y plonge pas
const presDUnCoin = (px, py) => (px < vols.VOL.coin || px > innerWidth - vols.VOL.coin) && (py < vols.VOL.coin || py > innerHeight - vols.VOL.coin);
async function plonger(j, saut = false, parBord = false) {
  const e = envol;
  if (!e.depart) { regarderDevant(performance.now() / 1000); arreterParcours(); e.depart = { ...vue }; }
  e.i = j; e.etat = 'plonge'; e.cible = -1; e.point = null;
  prise.i = -1; prise.p = 0;
  cacherPosee();   // (le cadre d'une offre ne suit pas la caméra)
  if (saut) e.sauts++;
  navigator.vibrate?.(saut ? 8 : 14);
  const b = vols.vueSur(carteVol(j), e.f, vols.placeVerticale(e.py, innerHeight, e.f), TAN, vue.tour, vue.incl, decalageVue(vue.incl));   // l'inclinaison reste
  const c = carteVol(j);
  const fini = await volerEnArc(b, { saut, autour: c });
  if (e.etat !== 'plonge' || e.i !== j) return;
  e.etat = 'pres';   // (interrompu : on reste là où l'on est)
  const t = performance.now() / 1000;
  // arrivé, on lit ; mais venu par un bord où Flora est encore tenue, on continue (Perig, 13 déc. :
  // « si Flora est poussée sur le bord ça veut dire qu'on veut continuer à voyager »)
  e.bouge = parBord && !!e.bord; e.ax = e.px; e.ay = e.py; e.at = t;
  e.bordT = t; e.bordRepris = true;
  if (!loupe.active) { finirEnvol(); return; }
  if (fini) direConsigneVol();
}
function direConsigneVol() {
  let n = +localStorage.getItem(CLE_CONSIGNES_VOL) || 0;
  if (n >= 3 || envol.consigneDite) return;
  envol.consigneDite = true;
  try { localStorage.setItem(CLE_CONSIGNES_VOL, String(++n)); } catch (_) { /* rien */ }
  montrerMessage('Flora sur une voisine ou contre un bord : la suivante. Attarde-toi sur cette carte : elle est prise. Deux doigts de l\'autre main : la hauteur du vol. Lâche Flora : un temps pour la régler, puis la vue remonte.', 5000);
}
// la voisine de la carte plongée dans cette direction (de dos, la gauche et la droite s'échangent)
function sauter(dir) {
  const e = envol;
  if (deDos() && (dir === 'gauche' || dir === 'droite')) dir = dir === 'gauche' ? 'droite' : 'gauche';
  if (e.i < 0) { e.bordT = performance.now() / 1000 + 0.6; return; }   // arrivé par une date : pas de carte d'où partir
  const xs = new Float64Array(N), ys = new Float64Array(N);
  for (let k = 0; k < N; k++) { xs[k] = S[k].x * ex; ys[k] = S[k].y; }
  const j = vols.voisine(e.i, dir, { x: xs, y: ys, ordre: ordreY }, k => ballet.bouge(k));
  if (j < 0) {   // rien de ce côté : on attend un peu avant de chercher encore
    e.bordT = performance.now() / 1000 + 0.6;
    navigator.vibrate?.([6, 30, 6]);
    return;
  }
  plonger(j, true, true);
}
function avancerEnvol(maintenant, dt) {
  const e = envol, t = maintenant / 1000;
  if (temps.actif) return;   // les dates de l'échelle (avancerDates)
  if (e.etat === 'pause') {   // lâchée : des doigts sur l'espace (ou un chemin en cours) repoussent le retour
    if (doigts.size || (vol && vol === e.vol)) e.pauseT = t + vols.VOL.pause;
    else if (t >= e.pauseT) revenir();
    return;
  }
  if (e.etat === 'repos' || e.etat === 'retour' || !loupe.active) return;
  if (e.etat === 'loin') {
    if (doigts.size) e.cible = sousLeDoigt(e.px, e.py, rayonLoupe());   // l'autre main zoome : ce qui est sous la tête change
    if (e.cible >= 0 && t - e.at >= vols.VOL.arret && !presDUnCoin(e.px, e.py) && !ballet.bouge(e.cible)) plonger(e.cible);
    return;
  }
  if (e.etat === 'plonge') return;
  if (e.etat === 'porte') { porterEnVol(t, dt); return; }
  // plongé : la carte sous la tête change aussi quand la hauteur change
  e.cible = sousLeDoigt(e.px, e.py);
  if (!e.bouge) return;   // on lit : rien ne se passe tant que Flora ne bouge pas
  if (e.bord) {
    if (t - e.bordT >= (e.bordRepris ? vols.VOL.repriseBord : vols.VOL.attenteBord) * Math.min(1.5, lenteur)) sauter(e.bord);
    return;
  }
  if (e.cible >= 0 && e.cible !== e.i && t - e.at >= vols.VOL.arret && !ballet.bouge(e.cible)) plonger(e.cible, true);
}
// Portée : la caméra monte pendant le voyage (Flora bouge, ou la vue file hors de la zone du
// milieu), redescend quand elle s'arrête ; la carte garde sa place à l'écran en montant ; arrêtée,
// elle vient se montrer au milieu, hors de la bande qu'occupent Flora et l'image qu'elle porte,
// ses futures voisines autour.
function porterEnVol(t, dt) {
  const g = prise.g;
  if (!g || vol) return;
  const c = carteVol(g.i), voyage = t - envol.at < vols.VOL.arret || Math.abs(envol.vit) > 20;
  const bande = bandePortee();
  const pl = vols.placeHorsBande(bande[0], bande[1], innerHeight, envol.f);
  const b = vols.vueSur(c, pl.f, pl.v, TAN, vue.tour, vue.incl, decalageVue(vue.incl)), dPres = b.dist;   // inclinée, elle le reste
  const dVoulue = voyage ? dPres * vols.VOL.montee : dPres;
  const k = 1 - Math.exp(-dt / ((voyage ? 0.35 : 0.6) * lenteur));
  const d1 = Math.exp(Math.log(vue.dist) + (Math.log(dVoulue) - Math.log(vue.dist)) * k), kd = d1 / vue.dist;
  vue.x = c.x - (c.x - vue.x) * kd; vue.y = c.y - (c.y - vue.y) * kd; vue.dist = d1;
  vue.z += (c.z - vue.z) * k;
  if (!voyage) { vue.x += (b.x - vue.x) * k; vue.y += (b.y - vue.y) * k; }
}
// le manche à balai : les doigts passent de l'écart l0 à l1 ; la carte plongée (ou portée)
// garde sa place à l'écran, la caméra monte ou descend au-dessus d'elle
function pincerHauteur(l0, l1) {
  const e = envol, f0 = e.f;
  e.f = vols.partApresPincement(f0, l0, l1);
  if (e.f === f0) return;
  e.fChange = true;
  const kd = f0 / e.f, i = prise.g ? prise.g.i : e.i;
  const c = i >= 0 ? carteVol(i) : e.point;   // (une date : le point de la date)
  if (!c) return;
  if (vol && vol.vers && vol === e.vol) {   // en route : l'arrivée change de hauteur
    const q = vol.vers;
    q.x = c.x - (c.x - q.x) * kd; q.y = c.y - (c.y - q.y) * kd; q.dist *= kd;
    return;
  }
  vue.x = c.x - (c.x - vue.x) * kd; vue.y = c.y - (c.y - vue.y) * kd; vue.dist *= kd;
}
// Flora lâchée (ou rendue à un coin) : un temps pour régler la hauteur (deux doigts) ou reprendre
// Flora ; le retour vient ensuite (avancerEnvol)
function finirEnvol() {
  const e = envol;
  if (e.etat === 'repos' || e.etat === 'retour' || e.etat === 'pause') return;
  e.cible = -1; e.bord = null;
  if (!e.depart) { e.etat = 'repos'; e.i = -1; if (e.fChange) garderHauteurVol(); return; }
  e.etat = 'pause'; e.pauseT = performance.now() / 1000 + vols.VOL.pause;
}
// le retour : la caméra remonte à la hauteur de départ, au-dessus de là où l'on est arrivé
// (Perig : « on ne revient pas au xy de départ mais d'arrivée, mais on garde le z de départ »)
async function revenir() {
  const e = envol;
  if (e.fChange) garderHauteurVol();
  const depart = e.depart;
  e.depart = null; e.i = -1; e.point = null; e.consigneDite = false; e.etat = 'retour';
  await volerEnArc(vols.vueRetour(depart, vue));
  if (e.etat === 'retour') e.etat = loupe.active ? 'loin' : 'repos';
}

// ─── Les dates de l'échelle (13 déc. ; regle.js) ────────────────────────
// Perig : « avec tous ces déplacements on peut parfois se sentir perdu […] la possibilité d'aller
// à un temps précis » ; Flora poussée dans le coin en bas à gauche (sans le coin, le bord gauche,
// où sont les dates, veut dire voyager vers x-). Après le premier essai (même jour) : pas de règle
// à part, l'échelle du temps qui est déjà là (« Lignes du temps et repères ») ; pas de voyage dès
// qu'on passe sur une date ; pas de recul de la caméra : « reproduire la navigation créée dans
// cette session, mais par bonds temporels plutôt que par carte » (choix 2a et 3b).
// Le coin paraît dès qu'on emporte Flora ; la tête y entre : l'échelle reste allumée, ses dates
// passent en or, à droite de la tête tenue au bord. La date la plus proche de la tête s'allume ;
// Flora immobile dessus (0,4 s), la vue y va comme le vol va à une carte : en arc, à la hauteur du
// vol, inclinaison gardée, sur la première carte de la période. Tenue en haut, la date
// plus ancienne (au pas de l'échelle), puis la suivante ; en bas (ou de retour dans le coin), plus
// récente. Deux doigts : la hauteur du vol, donc le pas de l'échelle. Lâchée : comme le vol (le
// temps du lâcher, puis la hauteur de départ au-dessus de l'arrivée). Ramenée vers le milieu : on
// revient aux cartes, le vol continue d'ici. Lâchée dans le coin sans en être sortie : Flora
// demande où aller (choix 3c), par années puis par mois (4c ; les périodes nommées plus tard).
const temps = {
  actif: false,      // les dates de l'échelle sont le lieu où choisir
  sorti: false,      // la tête a quitté le coin depuis qu'elles sont allumées
  px: 0, py: 0, ax: 0, ay: 0, at: 0,   // la tête, où elle s'est arrêtée, depuis quand (secondes)
  bouge: true,       // la tête a bougé depuis la dernière arrivée
  choisie: null,     // la date sous la tête (ms)
  date: null,        // la date où la vue est allée (ms)
  bord: null, bordT: 0, bordRepris: false,
  questions: 0, bonds: 0,   // pour les essais
};
const datesEcran = [];   // les dates que l'échelle a écrites à la dernière image : { t, y }
let pasEchelle = null;   // et son pas
const elCoinRegle = document.createElement('div');
Object.assign(elCoinRegle.style, { position: 'fixed', left: '0', bottom: '0', zIndex: '19', width: '48px', height: '48px', boxSizing: 'border-box',
  borderTopRightRadius: '48px', background: 'rgba(30,30,40,0.6)', pointerEvents: 'none', transform: 'scale(0.85)', transformOrigin: 'bottom left',
  transition: 'transform 0.15s, background 0.15s', display: 'none', flexDirection: 'column', justifyContent: 'flex-end', gap: '3px', padding: '0 0 9px 8px' });
for (const w of [12, 7, 12, 7]) { const s = document.createElement('span'); Object.assign(s.style, { display: 'block', width: w + 'px', height: '2px', background: '#e8c468', borderRadius: '1px' }); elCoinRegle.append(s); }
document.body.append(elCoinRegle);
function montrerCoinRegle(oui) {
  elCoinRegle.style.display = oui && N ? 'flex' : 'none';
  if (!oui) allumerCoinRegle(false);
}
function allumerCoinRegle(oui) {
  elCoinRegle.style.transform = oui ? 'scale(1)' : 'scale(0.85)';
  elCoinRegle.style.background = oui ? 'rgba(64,76,118,0.86)' : 'rgba(30,30,40,0.6)';
}
function allumerDates() {
  const T = temps;
  Object.assign(T, { actif: true, sorti: false, choisie: null, bouge: true, bord: null, ax: T.px, ay: T.py, at: performance.now() / 1000 });
  allumerCoinRegle(true);
  prise.i = -1; prise.p = 0; elPrise.style.display = 'none';
  cacherPosee();
  document.getElementById('flora')?.classList.remove('vise');
  derniereVue = '';
  navigator.vibrate?.(14);
}
function eteindreDates() {
  temps.actif = false; temps.choisie = null;
  allumerCoinRegle(false);
  derniereVue = '';
}
// la tête emportée est là : rend vrai si les dates s'en occupent (la suite du geste ne la voit pas)
function suivreDates(px, py) {
  const T = temps;
  if (!N || !tsTries.length || !Number.isFinite(px) || !Number.isFinite(py)) return false;
  const coin = regle.dansLeCoin(px, py, innerHeight), t = performance.now() / 1000;
  T.px = px; T.py = py;
  if (!T.actif) {
    allumerCoinRegle(coin);
    if (!coin) return false;
    allumerDates();
  }
  envol.px = px; envol.py = py;
  if (px > innerWidth * regle.REGLE.quitter) {   // vers le milieu : on revient aux cartes, le vol continue d'ici
    eteindreDates();
    envol.ax = px; envol.ay = py; envol.at = t; envol.bord = null;
    if (envol.etat === 'pres') envol.bouge = true;
    return false;
  }
  if (!coin) T.sorti = true;
  allumerCoinRegle(coin);
  if (Math.hypot(px - T.ax, py - T.ay) > IMMOBILE) {
    T.ax = px; T.ay = py; T.at = t;
    if (envol.etat !== 'plonge') T.bouge = true;
  }
  // les bords : en haut, plus ancien ; en bas (et le coin, une fois sortie), plus récent
  const b = py < vols.VOL.bord ? 'haut' : T.sorti && (coin || py > innerHeight - vols.VOL.bord) ? 'bas' : null;
  if (b !== T.bord) { T.bord = b; T.bordT = t; T.bordRepris = false; }
  return true;
}
// la vue sur une date : comme sur une carte posée là (hauteur du vol), au même X
// (la première carte de la période, comme le vol plonge vers une carte : à la hauteur du vol, ses
// voisines autour, Flora peut la prendre ou continuer de carte en carte ; de près, une date au
// même X tombait le plus souvent dans le vide ; sans carte après la date : la date, au même X)
function vueSurDate(td, v = null) {
  const e = envol;
  let tMin = Infinity;
  for (let k = 0; k < N; k++) if (S[k].t >= td && S[k].t < tMin && !ballet.bouge(k)) tMin = S[k].t;
  let j = -1;
  for (let k = 0; k < N; k++) {
    const s = S[k];
    if (s.t < tMin || s.t > tMin + HEURE || ballet.bouge(k)) continue;
    if (j < 0 || Math.abs(s.x - vue.x) < Math.abs(S[j].x - vue.x)) j = k;   // du même moment, la plus proche en X
  }
  if (j >= 0) {
    const c = carteVol(j);
    e.i = j; e.point = null;
    return { b: vols.vueSur(c, e.f, v ?? vols.placeVerticale(e.py, innerHeight, e.f), TAN, vue.tour, vue.incl, decalageVue(vue.incl)), c };
  }
  const c = { x: vue.x, y: plierPoint(plisEnY(), vue.x, yDe(td), { y: 0, dz: 0, incl: 0 }).y, z: vue.z, h: H };
  e.i = -1; e.point = c;
  return { b: vols.vueSur(c, e.f, regle.placeDate(e.f), TAN, vue.tour, vue.incl, decalageVue(vue.incl)), c };
}
async function bondir(td, parBord = false) {
  const e = envol, T = temps;
  if (!e.depart) { regarderDevant(performance.now() / 1000); arreterParcours(); e.depart = { ...vue }; }
  T.date = td; T.bouge = false; T.bonds++;
  e.cible = -1; e.etat = 'plonge';
  prise.i = -1; prise.p = 0;
  cacherPosee();
  if (parBord) e.sauts++;
  navigator.vibrate?.(parBord ? 8 : 14);
  const { b, c } = vueSurDate(td);
  await volerEnArc(b, { saut: parBord, autour: c });
  if (e.etat !== 'plonge' || T.date !== td) return;
  e.etat = 'pres';   // (interrompu : on reste là où l'on est)
  const t = performance.now() / 1000;
  T.ax = T.px; T.ay = T.py; T.at = t; T.bordT = t; T.bordRepris = true;
  T.bouge = parBord && !!T.bord;   // tenue au bord : on continue
  e.bouge = false; e.ax = e.px; e.ay = e.py; e.at = t;
}
// tenue au bord : la date voisine, au pas de l'échelle
function bondVoisin(sens) {
  const T = temps;
  const t0 = T.date ?? tDe(deplier(plisEnY(), vue.x, vue.y));
  const td = pasEchelle ? regle.dateVoisine(t0, sens, pasEchelle, tsTries) : null;
  if (td == null) {   // plus rien de ce côté : on attend un peu avant de chercher encore
    T.bordT = performance.now() / 1000 + 0.6;
    navigator.vibrate?.([6, 30, 6]);
    return;
  }
  bondir(td, true);
}
function avancerDates(t) {
  const T = temps, e = envol;
  const d = T.sorti && !T.bord && !regle.dansLeCoin(T.px, T.py, innerHeight) ? regle.plusProche(datesEcran, T.py) : null;
  const choisie = d ? d.t : null;
  if (choisie !== T.choisie) { T.choisie = choisie; T.at = Math.max(T.at, t); derniereVue = ''; }   // une autre date : le décompte repart
  if (e.etat === 'plonge') return;   // en route
  if (!T.bouge) return;   // arrivée : on lit, rien tant que Flora ne bouge pas
  if (T.bord) {
    if (t - T.bordT >= (T.bordRepris ? vols.VOL.repriseBord : vols.VOL.attenteBord) * Math.min(1.5, lenteur)) bondVoisin(T.bord === 'haut' ? -1 : 1);
    return;
  }
  if (choisie != null && choisie !== T.date && t - T.at >= vols.VOL.arret) bondir(choisie);
}
// à chaque image : les dates (et, sans « lâchée », le coin rendu par un coin de l'appli)
function avancerTemps() {
  if ((temps.actif || elCoinRegle.style.display !== 'none') && !document.getElementById('flora')?.classList.contains('portee')) {
    eteindreDates(); montrerCoinRegle(false);
    return;
  }
  if (temps.actif) avancerDates(performance.now() / 1000);
}
// « Où veux-tu aller ? » : les années où il y a des cartes, puis les mois de l'année choisie
function demanderTemps() {
  if (!tsTries.length) return;
  temps.questions++;
  flora.fermerCommandes();
  flora.direChoix({ texte: 'Où veux-tu aller dans le temps ?',
    choix: regle.annees(tsTries).map(a => ['an:' + a.an, String(a.an)]), source: 'temps' });
  flora.ouvrir(true);
}
// la réponse : un bond, comme sur la règle (Flora n'est pas tenue : pas de retour ensuite)
function allerAuTemps(td) {
  const e = envol;
  if (e.etat !== 'repos') { if (e.fChange) garderHauteurVol(); Object.assign(e, { etat: 'repos', depart: null, i: -1, consigneDite: false }); }
  arreterParcours();
  temps.date = td;
  const { b, c } = vueSurDate(td, 0.5);
  volerEnArc(b, { autour: c });
}
ecouterFlora('flora:choix', ({ source, cle } = {}) => {
  if (source !== 'temps' || typeof cle !== 'string') return;
  let m = /^an:(\d+)$/.exec(cle);
  if (m) {
    const an = +m[1], mois = regle.moisDeLAnnee(tsTries, an);
    allerAuTemps(new Date(an, mois.length ? mois[0].mois : 0, 1).getTime());
    if (mois.length > 1) flora.direChoix({ texte: `${an} : quel mois ?`, choix: mois.map(x => [`mois:${an}-${x.mois}`, regle.nomMois(x.mois)]), source: 'temps' });
    return;
  }
  m = /^mois:(\d+)-(\d+)$/.exec(cle);
  if (m) allerAuTemps(new Date(+m[1], +m[2], 1).getTime());
});
ecouterFlora('flora:levee', () => { montrerCoinRegle(true); });

// ─── Prendre, porter, poser (étape 2) ───────────────────────────────────
const ATTENTE_PRISE = 150, REMPLIR_PRISE = 650, IMMOBILE = 6;   // ms, ms, pixels
function attendrePrise(maintenant) {
  if (prise.g || prise.i < 0 || !loupe.active) { prise.p = 0; if (elPrise.style.display !== 'none') elPrise.style.display = 'none'; return; }
  prise.p = Math.min(1, Math.max(0, (maintenant - prise.t0 - ATTENTE_PRISE) / REMPLIR_PRISE));
  // de près (pas de lentille) : l'anneau autour de la tête
  if (prise.p > 0 && loupe.opacite < 0.5) {
    elPrise.style.display = 'block';
    elPrise.style.transform = `translate(${loupe.px - 40}px, ${loupe.py - 40}px)`;
    elPrise.style.background = `conic-gradient(#ffd678 ${(prise.p * 360).toFixed(1)}deg, rgba(255,214,120,0.22) 0)`;
  } else if (elPrise.style.display !== 'none') elPrise.style.display = 'none';
  if (prise.p >= 1) prendre(prise.i);
}
function prendre(i) {
  const mg = modeDeplace;
  modeDeplace = 'seule';   // la carte seule (un groupe, un maillage se déplacent par la saisie à la main)
  const g = debutGlisseX(i);
  modeDeplace = mg;
  g.aff0 = S[i].x;
  prise.g = g; prise.i = -1; prise.p = 0;
  elPrise.style.display = 'none';
  montrerCoinRegle(false);   // (portée, pas de règle)
  loupe.i = i;
  navigator.vibrate?.(30);
  flora.porter(true);
  cacherPosee();
  envol.etat = 'porte'; envol.at = performance.now() / 1000 - vols.VOL.arret;   // (pas de montée avant d'avoir bougé)
  envol.vit = 0;
  montrerImagePortee(i);
  elConsigne.textContent = `Tu portes ${nomCarte(i)}. Elle garde son heure : emmène-la de côté (hors du milieu de l'écran, la vue file) ; arrête-toi pour voir où elle irait ; lâche Flora pour la poser.`;
  elConsigne.style.display = 'block';
}
// la tête a bougé de dx pixels : la carte aussi, en X seulement, à sa profondeur, exactement
// (sans aimant : Perig, 13 déc.)
function suivrePortee(g, dxp) {
  const s = S[g.i], w = ecranVersEspace(g.i, dxp, 0);
  if (!w || !dxp) return;
  g.aff += w.x;
  g.brut = deplier(plisEnX(), s.yDroit, g.aff);
  montrerGroupe(g);
  placerX(g.i, g.brut);
}
function finirPortee() {
  const g = prise.g;
  if (!g) return;
  prise.g = null;
  elImagePortee.hidden = true; envol.imageY = null; envol.vit = 0;
  flora.porter(false);
  elConsigne.textContent = CONSIGNE_SAISIE;
  elConsigne.style.display = saisie >= 0 ? 'block' : 'none';
  const bouge = g.brut !== g.x0, detachee = !chezElle(g);
  finirGlisseX(g);   // gardée dans le téléphone, comme à la main ; ses voisines s'écartent
  if (bouge && detachee) montrerMessage('Posée ici, à son heure.', 1800);
}
// Portée, Flora hors de la zone du milieu : la vue file de ce côté, et la carte avec elle (elle
// reste sous la tête) ; dans la zone, la tête ajuste finement sans que la vue bouge. La vitesse
// monte et descend en douceur (Perig, 13 déc. : au bord, « une sorte de bond » ; « on n'a pas à
// pousser au bord de l'écran », Flora et la carte restent dans une zone centrale).
function porterAuBord(dt) {
  const g = prise.g;
  if (!g || !loupe.active) { envol.vit = 0; return; }
  const voulue = vols.vitesseHorsZone(envol.px, innerWidth) * innerWidth;   // pixels par seconde
  envol.vit += (voulue - envol.vit) * (1 - Math.exp(-dt / 0.2));
  if (Math.abs(envol.vit) < 1) return;
  const avant = S[g.i].x;
  suivrePortee(g, envol.vit * dt);
  vue.x += S[g.i].x - avant;   // la vue suit : la carte reste sous la tête
  vitesse.x = vitesse.y = 0;
}

// L'image que porte Flora (Perig, 13 déc. : « celle-ci doit s'accrocher à Flora en grand format,
// exactement proportionnel et fixe par rapport à Flora » ; « une image éphémère, pas la carte
// réellement ») : une copie de la carte, de taille fixe, au-dessus de la tête (en dessous si elle
// est trop haut) ; la vraie carte reste dans l'espace, à sa vraie taille.
const elImagePortee = document.createElement('canvas');
elImagePortee.className = 'image-portee';
elImagePortee.hidden = true;
Object.assign(elImagePortee.style, { position: 'fixed', left: '0', top: '0', zIndex: '19', pointerEvents: 'none',
  borderRadius: '6px', boxShadow: '0 0 0 1.5px rgba(255,214,120,0.8), 0 6px 18px rgba(0,0,0,0.55)' });
document.body.append(elImagePortee);
const TETE_PORTEE = 32;   // pixels : le rayon de la tête quand on la porte (58 × 1,1)
function tailleImagePortee() { const h = vols.VOL.imageH; return [Math.round(h * L / H), h]; }
function placerImagePortee(px, py) {
  if (elImagePortee.hidden) return;
  const [w, h] = tailleImagePortee();
  let y = py - TETE_PORTEE - 6 - h;
  if (y < 4) y = py + TETE_PORTEE + 6;   // tout en haut : en dessous
  elImagePortee.style.transform = `translate(${(px - w / 2).toFixed(1)}px, ${y.toFixed(1)}px)`;
  envol.imageY = y;
}
// la bande de l'écran que prennent la tête et l'image (de haut en bas)
function bandePortee() {
  const py = envol.py, y = envol.imageY ?? py - TETE_PORTEE - 6 - vols.VOL.imageH, h = vols.VOL.imageH;
  return [Math.min(py - TETE_PORTEE, y), Math.max(py + TETE_PORTEE, y + h)];
}
function montrerImagePortee(i) {
  const [w, h] = tailleImagePortee(), r = Math.min(2, devicePixelRatio || 1);
  elImagePortee.width = Math.round(w * r); elImagePortee.height = Math.round(h * r);
  elImagePortee.style.width = w + 'px'; elImagePortee.style.height = h + 'px';
  const ctx = elImagePortee.getContext('2d'), cw = elImagePortee.width, ch = elImagePortee.height, s = S[i];
  // l'image nette de la carte, si elle est déjà peinte (c'est le cas de près) ; sinon, la peindre
  const n = nettes.find(x => x.i === i && x.taille > 0 && x.maille.visible && x.dos === coteDos);
  if (n) ctx.drawImage(n.canvas, 0, 0, cw, ch);
  else if (coteDos) dessinerVerso(ctx, cw, ch, s, { grand: true });
  else if (s.photo || s.capturee) {
    const m = photos.moyenneSiPrete(s);
    peindrePhoto(ctx, cw, ch, s, m ? { img: m, orientation: m.tourner || 1 } : photos.petiteSiPrete(s), { date: dateFr.format(s.t) });
  } else if (s.conv) {
    const tr = corps.enMemoire(s.uuid);
    dessinerConv(ctx, cw, ch, s, { coins: true, tours: tr === undefined ? null : tr || toursDeRepli(s) });
  } else if (s.ecrit) dessinerEcrit(ctx, cw, ch, s, { date: dateFr.format(s.t) });
  else if (enAttente(s)) dessinerAttente(ctx, cw, ch, s, { date: dateFr.format(s.t) });
  else dessiner(ctx, 0, 0, cw, ch, s.inf, { fundus: s.fundus, date: dateFr.format(s.t) });
  elImagePortee.hidden = false;
  placerImagePortee(envol.px, envol.py);
}

// Les cartes que montre la lentille : le carré de l'écran autour de ce qu'elle regarde, sur
// une tranche de temps assez large pour toutes les profondeurs ; même celles qui, à
// l'écran, font moins d'un pixel (balayer les laisse).
function listerLoupe() {
  const liste = loupe.cartes;
  liste.length = 0;
  if (!N || !(loupe.z > 0)) return;
  const { sx: px, sy: py, D, z } = loupe;
  const s = lentille.source(px, py, D, z);
  let yLo = Infinity, yHi = -Infinity;
  for (const dz of [-12, 12])
    for (const [qx, qy] of [[s.x, s.y], [s.x + s.c, s.y], [s.x, s.y + s.c], [s.x + s.c, s.y + s.c]]) {
      const q = pointA(qx, qy, vue.z + dz);
      if (q) { yLo = Math.min(yLo, q.y); yHi = Math.max(yHi, q.y); }
    }
  if (!(yHi >= yLo)) return;
  mat4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const m = mat4.elements, p5 = camera.projectionMatrix.elements[5];
  const W = innerWidth, Hh = innerHeight;
  const examiner = i => {
    const sp = S[i];
    const x = sp.x * ex, y = sp.y, zz = sp.z;
    const w = m[3] * x + m[7] * y + m[11] * zz + m[15];
    if (w <= 0) return;
    const sx = ((m[0] * x + m[4] * y + m[8] * zz + m[12]) / w + 1) / 2 * W;
    const sy = (1 - (m[1] * x + m[5] * y + m[9] * zz + m[13]) / w) / 2 * Hh;
    const h = H * sp.echelle * p5 * 0.5 * Hh / w, l = h * L / H;
    if (h * z > 3 * Hh) return;   // plus grande que l'écran dans la lentille : on la traverse
    if (!lentille.touche({ x: sx - l / 2, y: sy - h / 2, w: l, h }, px, py, D, z)) return;
    liste.push({ i, h: h * z });
  };
  for (const i of importantes) if (!ballet.bouge(i)) examiner(i);
  for (const i of ballet.indices()) examiner(i);
  const k0 = chercher(yLo - H), k1 = Math.min(chercher(yHi + H), k0 + 20000);
  for (let k = k0; k < k1; k++) { const i = ordreY[k]; if (!(S[i].prof > 0) && !ballet.bouge(i)) examiner(i); }
  liste.sort((a, b) => b.h - a.h);
}
// le cadre d'or de l'écran autour de la part visible d'une carte
function cadrerPosee(r) {
  const m = 4, x0 = Math.max(r.x - 5, m), y0 = Math.max(r.y - 5, m),
    x1 = Math.min(r.x + r.w + 5, innerWidth - m), y1 = Math.min(r.y + r.h + 5, innerHeight - m);
  elPosee.hidden = false;
  elPosee.style.transform = `translate(${x0}px, ${y0}px)`;
  elPosee.style.width = Math.max(0, x1 - x0) + 'px'; elPosee.style.height = Math.max(0, y1 - y0) + 'px';
}
function dessinerLoupe(dt) {
  // une fois l'espace posé, la lentille se prépare en silence : dessiner dans une image à
  // part demande d'autres programmes à la carte graphique, sinon compilés au premier geste
  if (AVEC_LOUPE && !loupe.prete && maille && imageNo > 90) {
    loupe.prete = true;
    if (!cibleLoupe) creerLoupe();
    renderer.setRenderTarget(cibleLoupe);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.compile(sceneLoupe, camPlate);
  }
  if (loupe.active && !document.getElementById('flora')?.classList.contains('portee')) finirLoupe();
  const rPortee = prise.g ? rectEcran(prise.g.i) : null;
  if (loupe.active) {
    if (prise.g) {   // elle regarde la carte portée, sur sa ligne du temps, là où la tête l'emmène
      loupe.i = prise.g.i;
      if (rPortee) {
        loupe.sx = rPortee.x + rPortee.w / 2; loupe.sy = rPortee.y + rPortee.h / 2;
        loupe.voulu = lentille.grossissementVoulu(rPortee.h, loupe.D);
        cadrerPosee(rPortee);
      }
    }
    loupe.z = lentille.adoucir(loupe.z, loupe.voulu, dt);
    const p = lentille.placer(loupe.px, loupe.py, loupe.D, innerWidth, innerHeight);
    const k = loupe.opacite > 0 ? 1 - Math.exp(-dt / 0.06) : 1;   // elle paraît déjà en place
    loupe.cx += (p.cx - loupe.cx) * k; loupe.cy += (p.cy - loupe.cy) * k; loupe.cote = p.cote;
  }
  const montrer = AVEC_LOUPE && loupe.active && loupe.z >= lentille.LOUPE.visible;
  loupe.opacite = Math.min(1, Math.max(0, loupe.opacite + (montrer ? dt / 0.12 : -dt / 0.18)));
  if (loupe.opacite <= 0) { loupe.cartes.length = 0; return; }
  if (!cibleLoupe) creerLoupe();
  const D = loupe.D, dpx = Math.round(D * DPR);
  if (loupe.active) {   // (en s'effaçant, elle garde sa dernière image)
    listerLoupe();
    if (cibleLoupe.width !== dpx) cibleLoupe.setSize(dpx, dpx);
    const s = lentille.source(loupe.sx, loupe.sy, D, loupe.z);
    camLoupe.copy(camera);
    camLoupe.setViewOffset(innerWidth, innerHeight, s.x, s.y, s.c, s.c);
    renderer.setRenderTarget(cibleLoupe);
    renderer.clear();
    renderer.render(scene, camLoupe);
    renderer.setRenderTarget(null);
  }
  const u = disqueLoupe.material.uniforms;
  const o = loupe.opacite;
  u.uOpacite.value = o * o * (3 - 2 * o);
  u.uPx.value = 1 / D;
  const r = loupe.i >= 0 ? (prise.g ? rPortee : rectEcran(loupe.i)) : null;
  u.uCadre.value = r ? 1 : 0;
  u.uPlein.value = prise.g ? 1.01 : loupe.i >= 0 && loupe.i === prise.i ? prise.p : 0;
  if (r) {
    const l = lentille.dansLaLentille(r, loupe.sx, loupe.sy, D, loupe.z, loupe.cx, loupe.cy);
    u.uRect.value.set(l.u0, l.v0, l.u1, l.v1);
  }
  u.uAvecMaison.value = 0;
  if (prise.g && rPortee && !prise.g.attachee) {   // d'où elle vient
    const sp = S[prise.g.i], e0 = versEcran(prise.g.aff0 * ex, sp.y, sp.z);
    if (e0.devant) {
      const l = lentille.dansLaLentille({ x: e0.x - rPortee.w / 2, y: rPortee.y, w: rPortee.w, h: rPortee.h },
        loupe.sx, loupe.sy, D, loupe.z, loupe.cx, loupe.cy);
      u.uMaison.value.set(l.u0, l.v0, l.u1, l.v1); u.uAvecMaison.value = 1;
    }
  }
  camPlate.right = innerWidth; camPlate.top = innerHeight; camPlate.updateProjectionMatrix();
  disqueLoupe.position.set(loupe.cx, innerHeight - loupe.cy, 0);
  disqueLoupe.scale.set(D, D, 1);
  const ac = renderer.autoClear;
  renderer.autoClear = false;
  renderer.render(sceneLoupe, camPlate);
  renderer.autoClear = ac;
  // le mot de Flora (« Réparer l'image ») passe au-dessus de la lentille
  if (!elMot.hidden && montrer) {
    const lm = elMot.offsetWidth, hm = elMot.offsetHeight, m = 4;
    let ym = loupe.cy - D / 2 - hm - 6;
    if (ym < m) ym = loupe.cy + D / 2 + 6;
    elMot.style.transform = `translate(${Math.min(Math.max(loupe.cx - lm / 2, m), innerWidth - lm - m)}px, ${ym}px)`;
  }
}
ecouterFlora('flora:portee', ({ px, py } = {}) => {
  // les dates de l'échelle (le coin en bas à gauche) : rien d'autre tant qu'elles sont allumées
  if (!prise.g && suivreDates(px, py)) return;
  // une carte portée : elle suit la tête en X ; rien d'autre (ni prise, ni réparation)
  if (prise.g) {
    const dx = px - prise.dx;
    prise.dx = px; prise.dy = py;
    suivreLoupe(px, py, -1);
    suivreEnvol(px, py);
    suivrePortee(prise.g, dx);
    placerImagePortee(px, py);
    return;
  }
  const i = sousLeDoigt(px, py, rayonLoupe());
  survolerLiens(i);
  suivreLoupe(px, py, i);
  suivreEnvol(px, py);
  if (envol.etat === 'loin') envol.cible = i;
  prise.dx = px; prise.dy = py;
  // s'attarder pour prendre : seulement plongé, sur la carte plongée, après avoir bougé (on lit
  // sans rien risquer), la même carte, la tête presque immobile
  if (i < 0 || ballet.bouge(i) || envol.etat !== 'pres' || !envol.bouge || i !== envol.i) prise.i = -1;
  else if (i !== prise.i || Math.hypot(px - prise.x, py - prise.y) > IMMOBILE) {
    prise.i = i; prise.t0 = performance.now(); prise.x = px; prise.y = py;
  }
  const o = i >= 0 ? offreDe(i) : null;
  const r = o && rectEcran(i);
  if (!r) { cacherPosee(); return; }
  if (i !== poseeSous) { poseeSous = i; navigator.vibrate?.(8); }
  // la part visible de la carte, un peu en retrait des bords de l'écran
  cadrerPosee(r);
  const m = 4;
  // le mot : au-dessus de la tête (en dessous si elle est tout en haut)
  elMot.textContent = o.mot;
  elMot.hidden = false;
  const lm = elMot.offsetWidth, hm = elMot.offsetHeight, tete = 34;
  const ym = py - tete - 10 - hm >= m ? py - tete - 10 - hm : py + tete + 10;
  elMot.style.transform = `translate(${Math.min(Math.max(px - lm / 2, m), innerWidth - lm - m)}px, ${ym}px)`;
  document.getElementById('flora')?.classList.add('vise');
});
// ─── Flora apprend des liens faits à la main (apprendre-liens.js) ─────────
// Perig, 21 déc. : un lien fait à la main « doit enseigner à Flora des similarités qu'elle n'a pas
// vues », et c'est un débogage de la vectorisation. Chaque lien est mesuré et noté au journal ;
// faible pour le sens, Flora demande ce qui les relie (sans ouvrir sa bulle : un « 1 ») ; le mot
// va au dos d'un des deux bouts (il compte alors pour le sens), le florilien s'y accroche (une
// ancre, jamais le texte). « journal des liens » à Flora : le journal, à copier pour la séance.
function texteDuSens(s) {
  if (s.conv) return [s.titre, s.question].filter(Boolean).join('\n');
  if (s.tiktok) return texteVideo(machineDe(s), versoDe(s.lien));
  if (s.agenda) return texteAgenda(s);
  if (s.session) return [s.titre, versoDe(s.lien)].filter(Boolean).join('\n');
  if (s.ecrit) return texteEcrit(s.texte, versoDe(s.lien));
  return '';
}
let vecteursPourLiens = null;
async function tousLesVecteurs() {
  if (vecteursPourLiens && Date.now() - vecteursPourLiens.quand < 120000) return vecteursPourLiens.tous;
  const conv = await magasinTelephone().tous().catch(() => new Map());
  const autres = await magasinElements().tous().catch(() => new Map());
  vecteursPourLiens = { quand: Date.now(), tous: new Map([...conv, ...autres]) };
  return vecteursPourLiens.tous;
}
async function apprendreDuLien(a, b) {
  try {
    const ia = indiceDuLien(a), ib = indiceDuLien(b);
    if (ia < 0 || ib < 0) return;
    const sa = S[ia], sb = S[ib], ka = cleSens(sa), kb = cleSens(sb);
    const tous = await tousLesVecteurs();
    const va = ka && tous.get(ka), vb = kb && tous.get(kb);
    const mesure = va && vb ? apprendre.mesurer(ka, va, kb, vb, tous) : null;
    const e = apprendre.noter({ quand: Date.now(), a, b, nomA: nomCarte(ia), nomB: nomCarte(ib), texteA: texteDuSens(sa), texteB: texteDuSens(sb), mesure });
    if (mesure && !mesure.faible) return;
    const id = flora.direChoix({
      texte: (mesure ? 'Ce lien, je ne l\'aurais pas vu.' : 'Je ne peux pas mesurer ce lien : une des deux cartes n\'a pas encore de sens (pas de vecteur).')
        + `\n\n**A** ${nomCarte(ia)}\n**B** ${nomCarte(ib)}\n\nQu'est-ce qui les relie ? Ton mot ira au dos de l'une, et le lien s'y accrochera.`
        + (mesure ? `\n*${apprendre.direMesure(mesure)}*` : ''),
      choix: [['dos-a', 'Au dos de A'], ['dos-b', 'Au dos de B'], ['laisser', 'Laisser']], champ: 'Ce qui les relie…', source: 'apprendre-lien',
    });
    apprendre.changer(e.quand, { carte: id });
    montrerMessage('Un lien que je n\'aurais pas vu : dis-moi ce qui les relie (touche-moi).', 2600);
  } catch (_) { /* la mesure n'est qu'une aide */ }
}
ecouterFlora('flora:choix', ({ id, source, cle, mot } = {}) => {
  if (source !== 'apprendre-lien' || cle === 'laisser') return;
  const e = apprendre.lireJournal().find(x => x.carte === id);
  const t = String(mot || '').trim();
  if (!e) { direFlora('Ce lien a été défait depuis : je ne garde rien.'); return; }
  if (!t) { direFlora('Écris d\'abord ce qui les relie dans la case, puis choisis le dos.'); return; }
  const cote = cle === 'dos-b' ? e.b : e.a;
  const avant = versoDe(cote), tout = [avant, t].filter(Boolean).join('\n');
  garderVerso(cote, tout);
  liens.ancrer(e.a, e.b, cote, { face: 'verso', debut: tout.length - t.length, fin: tout.length });
  apprendre.changer(e.quand, { mot: t, cote });
  direFlora(`C'est au dos de ${cote === e.a ? 'A' : 'B'}, et le lien s'y accroche. Ce mot compte maintenant pour son sens.`);
});
const DEMANDE_JOURNAL = /\bjournal des liens\b/i;
flora.intercepter(texte => {
  if (!DEMANDE_JOURNAL.test(texte)) return false;
  const l = apprendre.lireJournal();
  if (!l.length) { direFlora('Le journal est vide : il se remplit à chaque lien que tu fais à la main (deux cartes touchées de deux doigts).'); return true; }
  direFlora('Voici le journal des liens faits à la main, les plus faibles d\'abord. Touche ⧉ pour le copier dans la séance.\n\n```\n' + apprendre.enTexte(l) + '\n```');
  return true;
}, { nom: 'journal-liens' });

// ─── Les aires de Flora (aires.js, aires-flora.js) : ce que l'espace leur prête ───
// Perig, 23 déc. : « des aires de pensée », avides des nouveaux contenus, « imaginées, pas
// visibles ». Étape 1 : elles disent ce qu'elles attireraient. Rien n'est déplacé, lié ni écrit.
// Les cartes reliées qu'on regarde : celles de la sélection, de la carte tenue, de celle où Flora
// vient d'être lâchée (trois minutes, si on la voit encore), de la page ouverte, du milieu de
// l'écran ; sinon, la seule zone reliée qu'on voie. Toute la zone, par tous les liens de la personne.
function zoneRegardee() {
  const { de, membres } = ranger.maillages(liens.lireGardes().filter(l => indiceDuLien(l.a) >= 0 && indiceDuLien(l.b) >= 0));
  const zone = i => ({ centre: S[i].lien, cartes: membres[de.get(S[i].lien)] });
  const aLEcran = r => !!r && r.x + r.w > 0 && r.x < innerWidth && r.y + r.h > 0 && r.y < innerHeight;
  const fixee = sceneFlora.regard().fixee;
  const ix = [selection ? [...selection][0] : -1, saisie, Date.now() - dernierePosee.t < 180000 && S[dernierePosee.i] && aLEcran(rectEcran(dernierePosee.i)) ? dernierePosee.i : -1, pageI,
    fixee == null ? -1 : sceneFlora.indiceDe(fixee)].filter(i => i >= 0 && S[i]);
  const i = ix.find(k => de.has(S[k].lien));
  if (i !== undefined) return zone(i);
  const vues = new Map();   // zone → sa plus grande carte à l'écran
  for (let k = 0; k < visibles.n; k++) {
    const s = S[visibles.i[k]], r = visibles.rects[k], z = s && de.get(s.lien);
    if (z === undefined || r.h < 16 || !aLEcran(r)) continue;
    if (!vues.has(z) || r.h > vues.get(z).h) vues.set(z, { i: s.i, h: r.h });
  }
  if (vues.size === 1) return zone([...vues.values()][0].i);
  return { erreur: vues.size ? 'plusieurs' : ix.length ? 'seule' : 'rien' };
}
// Toutes les cartes avec leur sens ; celles du guide n'en sont pas. Une vidéo de l'export et une
// vidéo partagée sont de la même sorte. L'agenda n'est pas un dépôt : il se remplit seul. Un genre
// vectorisé par un autre modèle que les conversations ne se compare pas : comme sans vecteur.
async function cartesPourAires() {
  vecteursPourLiens = null;   // des vecteurs ont pu arriver depuis
  const tous = await tousLesVecteurs(), modele = (await magasinTelephone().meta().catch(() => null))?.modele, autreModele = new Set();
  for (const [genre] of GENRES_SENS) {
    const m = (await magasinElements(genre).meta().catch(() => null))?.modele;
    if (modele && m && m !== modele) autreModele.add(genre);
  }
  return S.filter(s => !s.guide).map(s => {
    const k = cleSens(s), genre = sorteDe(s)[0];
    return { id: s.lien, sorte: s.tiktok ? 'vidéo' : genre, genre, v: k && !autreModele.has(k.split(':')[0]) ? tous.get(k) : undefined,
      depose: s.agenda ? null : s.recu || s.t, ...(s.agenda && k ? { sens: k } : {}) };
  });
}
const cartesDesAires = ids => ids.map(indiceDuLien).filter(i => i >= 0);
const conversationAires = airesFlora.brancher({ intercepter: flora.intercepter, direChoix: flora.direChoix, remplacerChoix: flora.remplacerChoix, dire: direFlora, espace: {
  ordre: () => ordreActuel(), nomsSansSens, demanderNoms, juger: jugerCartes, compter: j => compterPlaces(j), placer: placerDansLOrdre, revenir: revenirAvant,
  refaire: refairePlaces, estPlace: () => !!placement?.actif, tenue: id => id in mainsX, laissee: id => !!placement?.laissees?.[id],
  laisser: (id, oui = true) => { if (!placement) return; const l = { ...placement.laissees }; if (oui) l[id] = Date.now(); else delete l[id]; garderPlacement({ ...placement, laissees: l }); },
  zone: zoneRegardee, cartes: cartesPourAires, liens: () => liens.lireGardes(), pluriel: g => pluriel(g),
  nom: id => { const i = indiceDuLien(id); return i < 0 ? 'une carte partie' : nomCarte(i); },
  titre: id => { const i = indiceDuLien(id); return i < 0 ? 'une carte partie' : courtTitre(sceneFlora.decrire(i).titre || nomCarte(i), 60); },
  // aller : la vue y va aussi (« mes aires »)
  montrer: (ids, aller = false) => {
    const is = cartesDesAires(ids);
    if (!is.length) { direFlora('Ces cartes ne sont plus dans l\'espace.'); return; }
    if (aller) { flora.ouvrir(false); volerVers(cadrerCartes(is), 900); }
    sceneFlora.montrerIndices(is, 20000, 400);
  },
  aller: id => {
    const i = indiceDuLien(id);
    if (i < 0) { direFlora('Cette carte n\'est plus dans l\'espace.'); return; }
    flora.ouvrir(false);
    volerVers(cadrerSpica(i, 0.55)).then(() => sceneFlora.montrerIndices([i], 6000));
  },
} });

const aReparer = new Map();   // carte de Flora → la vidéo { id, auteur }
let dernierePosee = { i: -1, t: 0 };   // la carte où Flora a été lâchée (« répare son image »)
ecouterFlora('flora:lachee', async ({ px, py } = {}) => {
  montrerCoinRegle(false);
  if (temps.actif) {   // lâchée sur les dates : comme le vol ; dans le coin sans en être sortie, la question
    const question = !temps.sorti;
    eteindreDates();
    finirLoupe();
    if (question) demanderTemps();
    return;
  }
  survolerLiens(-1);   // ses lignes s'effacent avec le lâcher
  // une carte portée : elle se pose là, et c'est tout
  if (prise.g) { finirLoupe(); return; }
  prise.i = -1;
  cacherPosee();
  const i = sousLeDoigt(px, py);
  if (i >= 0) dernierePosee = { i, t: Date.now() };
  const o = i >= 0 ? await offreLue(i) : null;
  if (!o) return;
  const s = S[i];
  const nom = nomCarte(i);
  const debut = o.refus ? `${nom} : son image est l'écran de refus de TikTok (noir, le bouton rose « Regarder maintenant »). Je la répare ?`
    : `${nom} : pas encore d'image. Je t'ouvre la vidéo pour en choisir une ?`;
  flora.fermerCommandes();
  const id = flora.direChoix({
    texte: debut + '\n\nLa vidéo s\'ouvre ; pendant qu\'elle joue, ses images arrivent en bas : touche la bonne, elle remplace celle-ci.',
    choix: [['reparer', o.refus ? 'Réparer l\'image' : 'Choisir une image'], ['laisser', 'Laisser']], source: 'poser',
  });
  aReparer.set(id, { id: o.id, auteur: machineDe(s)?.auteur || s.auteur || '' });
  sceneFlora.montrerIndices([i], 5000);
  flora.ouvrir(true);
});
// Réparer n'importe quelle image, à la demande seulement (Perig, 12 déc. : « il faudra
// demander à Flora : ça ne devrait pas être une option qui apparaît à chaque fois ») :
// « répare son image », « change l'image »… vaut pour la carte où Flora vient d'être
// lâchée (trois minutes), sinon pour celle qui est ouverte devant soi. Une vidéo TikTok :
// la réparation (la planche) ; une note avec un lien : « Revoir le lien ».
flora.intercepter(texte => {
  if (!commandes.demandeImage(texte)) return false;
  const i = dernierePosee.i >= 0 && Date.now() - dernierePosee.t < 180000 ? dernierePosee.i : pageI;
  const s = S[i];
  if (!s) { direFlora('Pose-moi sur la carte dont tu veux changer l\'image (ou ouvre-la), puis redemande-le-moi.'); return true; }
  const nom = nomCarte(i), idv = s.tiktok && (s.idv || captures.idDe(s.lien));
  if (idv && captures.peutReparer()) {
    direFlora(`J'ouvre ${nom} : pendant que la vidéo joue, ses images arrivent en bas ; touches-en une pour la voir en grand, touche-la encore pour la garder.`);
    captures.reparer(idv, machineDe(s)?.auteur || s.auteur || '');
    dernierePosee = { i: -1, t: 0 };
    return true;
  }
  if (s.ecrit && !s.agenda && !s.session && s.adresse && !/tiktok\.com/i.test(s.adresse) && captures.peutRevoir()) {
    direFlora(`J'ouvre la page de ${nom} : fais venir l'image voulue dans le milieu clair, puis « Garder le texte et l'image ».`);
    captures.revoir(s.adresse);
    dernierePosee = { i: -1, t: 0 };
    return true;
  }
  direFlora(captures.peutReparer() ? `${nom} : je ne sais changer que l'image d'une vidéo TikTok ou d'une note avec un lien.`
    : 'Changer une image, je ne le sais que dans l\'application (le téléphone).');
  return true;
}, { nom: 'image' });
ecouterFlora('flora:choix', ({ id, source, cle } = {}) => {
  if (source !== 'poser') return;
  const v = aReparer.get(id);
  aReparer.delete(id);
  sceneFlora.montrerIndices([], 0);
  if (cle !== 'reparer' || !v) return;
  flora.ouvrir(false);
  captures.reparer(v.id, v.auteur);
});

// Lasso, « Photos, TikTok, notes » : ce qui, hors des conversations, est du même moment
// que la conversation entourée, ou du même sens que les mots ; ça vient près d'elle.
async function venirDAilleurs(i, texte) {
  const r = await sceneFlora.ailleursDe(i, texte);
  const jour = dateCourte.format(S[i].t);
  const dire = is => { const n = new Map(); for (const k of is) { const sorte = S[k].agenda ? 'événement' : sorteDe(S[k])[0]; n.set(sorte, (n.get(sorte) || 0) + 1); }
    return [...n].map(([sorte, c]) => c > 1 ? `${c} ${pluriel(sorte)}` : `1 ${sorte}`).join(', '); };
  if (!r.moment.length && !r.sens.length) {
    direFlora(`Hors des conversations, rien autour du ${jour}, et rien ${r.parLeSens ? 'qui ait ce sens' : 'qui partage ces mots'}.`);
    return;
  }
  const phrases = [];
  phrases.push(r.moment.length ? `Du même moment (autour du ${jour}) : ${dire(r.moment)}.` : `Rien d'autre autour du ${jour}.`);
  phrases.push(r.sens.length ? `Du même sens${r.parLeSens ? '' : ' (par les mots : tes vidéos et notes ne sont pas encore vectorisées)'} : ${dire(r.sens)}.`
    : `Rien ${r.parLeSens ? 'qui ait ce sens' : 'qui partage ces mots'} ailleurs.`);
  direFlora(phrases.join(' ') + ' Touche deux fois le vide pour les renvoyer.');
  const appelante = S[i];
  if (appel) finirAppel();
  appel = { i, uuid: appelante.uuid, tour: -1, flora: true, reliefs: new Map(), reponses: new Map() };
  volerVers(cadrerSpica(i, PART_APPEL), 900);
  accourir(i, [...r.moment.map(k => ({ i: k, score: 1 })), ...r.sens.map(k => ({ i: k, score: 0.8 }))]);
}
// Lasso, « La première fois » : la plus ancienne conversation ou note qui a déjà cette idée ;
// la vue y vole et sa fenêtre s'ouvre sur le passage. « Au fil du temps » : toutes ses
// apparitions, entourées d'or à leur place (le temps est déjà la frise), de la première à la dernière.
const DUREE_FRISE = 30000;
async function suivreIdee(i, texte, quoi) {
  const { echos, parLeSens } = await sceneFlora.echosDe(texte, { exclure: i });
  const jour = k => dateCourte.format(S[k].t);
  const nom = k => `${S[k].agenda ? 'l\'événement' : (/^[aeiouéè]/i.test(sorteDe(S[k])[0]) ? 'l\'' : 'la ') + sorteDe(S[k])[0]} « ${courtTitre(sceneFlora.decrire(k).titre, 50)} »`;
  const parQuoi = parLeSens ? '' : ' (par les mots : le sens demande la clé et les conversations vectorisées)';
  if (quoi === 'premiere') {
    // ses mots à soi : les conversations et les notes, pas les vidéos des autres ni les liens partagés
    const avant = echos.filter(e => e.t < S[i].t && (S[e.i].conv || (S[e.i].ecrit && !S[e.i].partage && !S[e.i].agenda)));
    if (!avant.length) { direFlora(`Rien avant le ${jour(i)}, dans tes conversations et tes notes, ne porte cette idée : c'est la première fois${parQuoi}.`); return; }
    const p = avant[0];
    direFlora(`Tu en parlais déjà le ${jour(p.i)}, dans ${nom(p.i)}${parQuoi}.`);
    if (appel) finirAppel();
    if (S[p.i].conv && p.tour >= 0) { aViser = { i: p.i, tour: p.tour, jusqua: performance.now() + 60000 }; fenetres.get(p.i)?.viser(p.tour); }
    sceneFlora.montrerIndices([p.i], 6000);
    await volerVers(cadrerSpica(p.i, 0.55));
    sceneFlora.montrerIndices([p.i], 5000);
    return;
  }
  const tous = [...echos, { i, t: S[i].t, score: 1 }].sort((a, b) => a.t - b.t);
  if (tous.length < 2) { direFlora(`Je ne trouve cette idée nulle part ailleurs${parQuoi}.`); return; }
  const MAX = 15, lignes = tous.slice(0, MAX).map(e => `· ${jour(e.i)} : ${nom(e.i)}${e.i === i ? ' (celle-ci)' : ''}`);
  direFlora(`Cette idée revient ${tous.length} fois, du ${jour(tous[0].i)} au ${jour(tous.at(-1).i)}${parQuoi}. Je les entoure :\n`
    + lignes.join('\n') + (tous.length > MAX ? `\n· et ${tous.length - MAX} autres` : ''));
  if (appel) finirAppel();
  const a = tous[0].t, b = tous.at(-1).t, marge = Math.max(864e5, (b - a) * 0.04);
  sceneFlora.montrerIndices(tous.map(e => e.i), DUREE_FRISE);
  volerVers(cadrerPeriode(a - marge, b + marge));
}
// Lasso, « Au verso » : le passage, cité au dos de la carte, et la vue passe de l'autre côté ;
// le champ « Ce que tu en retiens… » attend, le curseur au bout.
async function auVerso(i, texte) {
  const s = S[i], avant = versoDe(s.lien).trim(), cite = `« ${texte} »`;
  garderVerso(s.lien, avant.includes(cite) ? avant : (avant ? avant + '\n\n' : '') + cite + '\n');
  if (appel) finirAppel();
  // de l'autre côté, et assez près pour que sa page vivante (et son champ) paraisse
  await volerVers({ ...cadrerSpica(i, 0.75), tour: Math.PI }, 1400);
  for (let k = 0; k < 40 && pageI !== i; k++) await attendre(50);
  const z = pageI === i && elPage.querySelector('.verso textarea');
  if (z) { z.value = versoDe(s.lien); z.focus(); z.setSelectionRange(z.value.length, z.value.length); }
}
// Lasso, « Références » : celles prises dans la boucle, en liens dans le fil ; une seule s'ouvre.
function montrerReferences(refs) {
  if (!refs.length) return;
  const adresses = refs.filter(r => r.url);
  if (!adresses.length) { direFlora(refs[0].extrait || 'Ces références n\'ont pas d\'adresse.'); return; }
  const titre = r => String(r.titre || domaine(r.url)).replace(/[[\]]/g, '');
  const lignes = refs.map((r, k) => `${k + 1}. ` + (r.url ? `[${titre(r)}](${r.url}) · ${domaine(r.url)}` : `${titre(r)} (sans adresse)`));
  direFlora(`${refs.length > 1 ? 'Les références entourées' : 'La référence entourée'} :\n${lignes.join('\n')}`);
  if (refs.length === 1) ouvrirLien(adresses[0].url);
}
// Lasso, « Avancer » / « Reculer » : la carte change de profondeur sur place, gardée
// (comme au geste à deux doigts) ; faux si elle est déjà au bout.
const PAS_PROF = 1.5;
function avancerCarte(i, sens) {
  const avant = S[i].prof || 0;
  reglerProfondeur(i, avant + sens * PAS_PROF);
  garderProfondeurs();
  return Math.abs((S[i].prof || 0) - avant) > 1e-6;
}
// Lasso, « Plier jusqu'à… » : le temps entre deux cartes se plie (une carte de marge de chaque
// côté), animé, puis la vue les montre ensemble. → { ok, message }
function plierEntre(i, j) {
  const [r, v] = S[i].t >= S[j].t ? [i, j] : [j, i];   // la récente (en bas), la plus ancienne (en haut)
  const yr = S[r].yDroit ?? S[r].y, yv = S[v].yDroit ?? S[v].y;
  const xr = S[r].xDroit ?? S[r].x, xv = S[v].xDroit ?? S[v].x;
  const h = H * Math.max(S[r].echelle || 1, S[v].echelle || 1), l1 = yr + h, l2 = yv - h;
  const dire = `entre le ${dateCourte.format(S[v].t)} et le ${dateCourte.format(S[r].t)}`;
  if (!(l2 - l1 > 2 * h)) return { ok: false, message: `Ces deux moments sont déjà proches (${dire}) : rien à plier.` };
  const xc = (xr + xv) / 2, w = Math.max(vue.dist * TAN * camera.aspect, 2 * L, 1.5 * Math.abs(xr - xv) + 2);
  const angle = angleDeLEcart(Math.min(1, 2 * h / (l2 - l1)));
  const pli = { ta: tDe(l1), tb: tDe(l2), xc, w, angle: 0 };
  remplacerPlis('y', ajouter(plisEnY(), { ya: l1, yb: l2, xc, w, angle: 0, p: pli }));
  const t0 = performance.now(), DUREE = 900;
  const pas = () => {
    const u = Math.min(1, (performance.now() - t0) / DUREE);
    pli.angle = angle * (1 - Math.pow(1 - u, 3));
    plierTout(); remplirPositions(); derniereVue = '';
    for (const nt of nettes) { nt.i = -1; nt.maille.visible = false; }
    if (u < 1) { requestAnimationFrame(pas); return; }
    garderPlis();
    const hy = Math.abs(S[r].y - S[v].y) + 2.6 * h;
    volerVers({ x: (S[r].x + S[v].x) / 2, y: (S[r].y + S[v].y) / 2, z: (S[r].z + S[v].z) / 2, dist: hy / (2 * TAN), incl: 0 }, 1100);
  };
  requestAnimationFrame(pas);
  return { ok: true, message: `Le temps est plié ${dire} : les deux passages se voient ensemble. Flora › tout › Voir › Déplier le défait.` };
}
const courtTitre = (s, n) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const pluriel = sorte => sorte.replace(/^(\S+)/, w => /[sx]$/.test(w) ? w : w + 's').replace(/ reçue$/, ' reçues').replace(/ partagée$/, ' partagées');
sauvegarde.initSauvegarde();
initPastille();

// pour les essais automatiques : aller à une spica, changer son importance
window.__essai = {
  // Ranger avec Flora : ce qui a été trouvé et accroché, la sélection, les liens, les places
  approche: () => approche && { sujet: approche.sujet, i0: approche.i0, total: approche.liste.length, page: approche.page, ici: approcher.page(approche.liste, approche.page).ici.map(x => x.i), parLeSens: approche.parLeSens },
  rangement: () => ({ dernier: dernierRangement, enCours: !!rangement, k: rangement ? rangement.k : null, selection: selection ? [...selection].sort((a, b) => a - b) : null }),
  liens: () => liens.lireGardes(),
  xDe: i => ({ lien: S[i].lien, x: S[i].x, xDroit: S[i].xDroit, couloir: couloirDe(i), y: S[i].yDroit, t: S[i].t }),
  constellation: () => ({ groupe: lignesGroupe ? lignesGroupe.paires.map(p => [p.a, p.b]) : [], force: forceGroupe(), tracees: tracees.length, vues: lignesConst.filter(l => l.style.display !== 'none').length }),
  liensVus: () => ({ billes: points.filter(d => d._display === 'flex').map(d => parseFloat(d._bille.style.width)), cartes: Array.from(visibles.i.slice(0, visibles.n), (i, k) => { const r = visibles.rects[k]; return [S[i].lien, r.h, r.x + r.w / 2, r.y + r.h / 2]; }).sort((a, b) => b[1] - a[1]), points: points.filter(d => d._display === 'flex').length, oublier: () => { carteLiens = null; } }),
  version: () => verifierVersion({ toujours: true }),   // (la nouvelle version, sans attendre)
  appli: () => verifierAppli({ toujours: true }),
  occ: () => { const o = Array.from(occupation).sort((a, b) => a - b); return [0.5, 0.9, 0.95, 0.97, 0.99, 1].map(q => o[Math.min(o.length - 1, Math.floor(o.length * q))]); },
  dos: idv => construireVerso(S.find(s => s.idv === idv)).textContent,
  partagees: () => S.filter(s => s.videoPartagee).map(s => ({ i: s.i, idv: s.idv, tiktok: !!s.tiktok, ecrit: !!s.ecrit, t: s.t, capturee: !!s.capturee, url: s.url || '' })),
  conversations: () => S.filter(s => s.conv).map(s => ({ i: s.i, uuid: s.uuid, t: s.t, x: s.x, y: s.y })),
  videos: () => S.filter(s => s.tiktok).map(s => ({ i: s.i, id: s.idv || captures.idDe(s.lien), lien: s.lien, t: s.t, x: s.x, z: s.zBase })),
  ordre: () => ({ actif: dansSonOrdre(), ...(placesOrdre || {}), milieu: MILIEU }),
  bilanX: () => bilanX, mainsX: () => ({ ...mainsX }), detente: () => ({ en_cours: !!detente, ...(derniereDetente || {}) }), modes: () => ({ modes: modesSaisie, mode: modeDeplace }), glisseX: () => dernierGlisseX, saisie: () => saisie,
  agenda: () => S.filter(s => s.agenda).map(s => ({ i: s.i, lien: s.lien, titre: s.titre, texte: s.texte, t: s.t, x: s.x, y: s.y, z: s.z })),
  guide: () => S.filter(s => s.guide).map(s => ({ i: s.i, lien: s.lien, sorte: s.sorteGuide, titre: s.titreGuide, groupe: s.groupeGuide, t: s.t, x: s.x, y: s.y, z: s.z, prof: s.prof, echelle: s.echelle, fleur: !!s.fleur })),
  liensGeneres: () => liens.lesGeneres(),
  plusAncienne: () => S.reduce((m, s) => s.guide ? m : Math.min(m, s.t), Infinity),
  notes: () => S.filter(s => s.ecrit && !s.agenda && !s.guide).map(s => ({ i: s.i, lien: s.lien, texte: s.texte, t: s.t, x: s.x, z: s.z, fleur: !!s.fleur, lemme: !!s.lemme })),
  sessions: () => S.filter(s => s.session).map(s => ({ i: s.i, lien: s.lien, titre: s.titre, service: s.service, texte: s.texte, t: s.t, y: s.y, attend: s.attend, adresse: s.adresse, appli: s.appli, paquet: s.paquet, photo: !!s.photo, photoSession: s.photoSession || '' })),
  page: () => elPage.classList.contains('visible') ? { lien: elPage.querySelector('.lien')?.textContent || '', href: elPage.querySelector('.lien')?.href || '' } : null,
  // la face d'une carte telle que l'espace la peint (pour regarder, dans les essais)
  face: (i, largeur = 270) => { const c = document.createElement('canvas'); c.width = largeur; c.height = Math.round(largeur * H / L); dessinerEcrit(c.getContext('2d'), c.width, c.height, S[i], { date: dateFr.format(S[i].t) }); return c.toDataURL('image/png'); },
  // sa mise en page, en parts de la largeur de la carte : { k, tient, lignes: [{ t, x, y, l }] }
  composition: (i, img = false) => { const s = S[i], p = pageDe(s, img), x0 = s.fleur ? 0.06 : 0.09, y0 = (s.fleur ? 0.02 : img ? 0.59 : 0.05) * H / L; return { k: p.k, tient: p.tient, lignes: p.lignes.map(l => { const m = l.bouts[0]?.style.code ? composition.CODE.marge * composition.CODE.taille : 0; return { t: l.bouts.map(b => b.t).join(''), x: x0 + (l.x + m) * p.k, y: y0 + l.y * p.k, h: l.h * p.k, l: (l.fin * l.taille - m) * p.k }; }) }; },
  garderVerso: (lien, texte) => garderVerso(lien, texte),
  fenetres: () => [...fenetres.entries()].map(([i, f]) => ({ i, uuid: S[i].uuid, visee: f.visee(), defilement: f.defilement(), tours: f.tours() ? f.tours().length : -1, rect: f.el.getBoundingClientRect().toJSON() })),
  appeler: (i, k) => lancerAppel(i, k), finirAppel: () => finirAppel(),
  lacher: () => dernierLacher,
  geste: () => geste && { tire: geste.tire ? geste.tire.i : -1, fenetre: !!geste.fenetre },
  lasso: (i, k, texte, portes) => fenetres.get(i) && lassoChoisi({ f: fenetres.get(i), k, texte, portes }),
  // le lasso tracé autour d'une carte à l'écran (ou de plusieurs), comme le doigt le ferait
  lassoAutour: (is, marge = 0.15) => {
    const rs = is.map(rectEcran).filter(Boolean);
    if (!rs.length) return false;
    const x0 = Math.max(2, Math.min(...rs.map(r => r.x - r.w * marge))), x1 = Math.min(innerWidth - 2, Math.max(...rs.map(r => r.x + r.w * (1 + marge))));
    const y0 = Math.max(2, Math.min(...rs.map(r => r.y - r.h * marge))), y1 = Math.min(innerHeight - 2, Math.max(...rs.map(r => r.y + r.h * (1 + marge))));
    lassoCarte.debut(x0, y0);
    for (const [x, y] of [[x1, y0], [x1, y1], [x0, y1], [x0, y0 + 5]]) lassoCarte.suivre(x, y);
    lassoCarte.fin();
    return true;
  },
  corbeille: () => corbeille.lire(),
  rectCarte: i => rectEcran(i),
  cadrer: (i, part) => volerVers(cadrerSpica(i, part), 300),
  capturer: i => { S[i].idv = S[i].idv || captures.idDe(S[i].lien); marquerCapturee(S[i]); },   // une capture arrivée (les jeux n'en ont pas)
  dernierePosee: () => dernierePosee.i,
  envol: () => ({ etat: envol.etat, i: envol.i, f: envol.f, depart: envol.depart && { ...envol.depart }, cible: envol.cible, bouge: envol.bouge,
    bord: envol.bord, sauts: envol.sauts, at: envol.at, vol: !!vol, vit: envol.vit,
    image: elImagePortee.hidden ? null : (r => ({ x: r.x, y: r.y, w: r.width, h: r.height }))(elImagePortee.getBoundingClientRect()), pause: envol.etat === 'pause' ? +(envol.pauseT - performance.now() / 1000).toFixed(2) : null, gardee: +localStorage.getItem(CLE_HAUTEUR_VOL) || null }),
  hauteurVol: f => { envol.f = vols.partBornee(f); },
  temps: () => ({ actif: temps.actif, sorti: temps.sorti, bouge: temps.bouge, choisie: temps.choisie, date: temps.date, bord: temps.bord,
    questions: temps.questions, bonds: temps.bonds, coin: elCoinRegle.style.display !== 'none', allume: elCoinRegle.style.transform === 'scale(1)',
    dates: datesEcran.map(d => ({ ...d })), pas: pasEchelle && pasEchelle.n + pasEchelle.unite,
    enOr: [...document.querySelectorAll('#reperes .repere.date')].filter(x => x.style.display !== 'none').length,
    pleine: document.querySelector('#reperes .repere.date.choisie:not([style*="display: none"])')?.textContent || '',
    tVue: N ? tDe(deplier(plisEnY(), vue.x, vue.y)) : 0,
    point: envol.point && (c => ({ ...versEcran(c.x * ex, c.y, c.z), f: envol.f, place: regle.placeDate(envol.f) }))(envol.point),
    carte: envol.i >= 0 ? { i: envol.i, t: S[envol.i].t, rect: rectEcran(envol.i), f: envol.f } : null }),
  prise: () => ({ i: prise.i, p: prise.p, portee: prise.g ? prise.g.i : -1, attachee: prise.g ? prise.g.attachee : null, tient: !!document.getElementById('flora')?.classList.contains('tient'), consigne: elConsigne.style.display !== 'none' ? elConsigne.textContent : '' }),
  loupe: () => ({ active: loupe.active, visible: loupe.opacite > 0, opacite: loupe.opacite, z: loupe.z, voulu: loupe.voulu,
    D: loupe.D, cx: loupe.cx, cy: loupe.cy, cote: loupe.cote, i: loupe.i, cartes: loupe.cartes.length,
    nettes: nettes.filter(nt => nt.i >= 0 && loupe.cartes.some(c => c.i === nt.i)).length,
    fines: loupe.cartes.filter(c => c.h >= SEUIL_FINE && fine.caseDe[c.i] >= 0).length,
    petites: loupe.cartes.filter(c => petite.caseDe[c.i] >= 0).length }),
  posee: () => !elPosee.hidden && { mot: elMot.textContent, rect: elPosee.getBoundingClientRect().toJSON(), motRect: elMot.getBoundingClientRect().toJSON(),
    vise: !!document.querySelector('#flora.vise') },
  fiche: () => fiche && { i: fiche.f.i, ...fiche.ref, rect: fiche.el.getBoundingClientRect().toJSON() },
  appel: () => appel && { i: appel.i, tour: appel.tour, reponses: [...appel.reponses] },
  revue: () => revue && { sorte: revue.sorte, nom: revue.nom, i0: revue.i0, vu: revue.vu, total: 1 + revue.suite.length,
    page: revue.page.map(p => p.i), pages: revue.pages, gardees: revue.gardees.length, exclues: [...revue.exclues], z: revue.z, grille: revue.grille,
    ordre: [revue.centrale, ...revue.suite].map(x => x.ressemblance), lot0: revue.centrale.lot ?? 0, lots: revue.suite.map(x => x.lot ?? 0), ecarts: revue.suite.map(x => x.ecart ?? null), affinee: revue.affinee || 0, q: !!revue.q, reponses: appel ? [...appel.reponses] : [] },
  // ce que Flora lit d'une carte, et s'il faut le montrer par-dessus (la face ne le montre pas)
  texteLu: i => ({ cache: texteCache(S[i]), texte: texteLu(i) }),
  // le texte lu par-dessus les cartes de la revue : { i: [texte, visible] }
  textesLus: () => Object.fromEntries([...textesLus].map(([i, el]) => [i, [el.textContent, !el.hidden]])),
  // les cartes de l'espace, avec leur Z (la grille de la revue vient devant)
  zDe: i => S[i] && { x: S[i].x, y: S[i].y, z: S[i].z, echelle: S[i].echelle },
  aViser: () => aViser && { ...aViser },
  plierEntre: (i, j) => plierEntre(i, j),
  ballet: () => ({ actif: ballet.actif(), mobiles: [...ballet.indices()] }),
  labo: () => labo && labo.etat(), laboRegler: o => labo && labo.regler(o), laboFaire: a => labo && labo.actions[a]?.(),
  present: () => ({ t: tMaintenant, yHorloge: yDe(Date.now()), vueY: vue.y, tVue: tDe(vue.y), demiHauteur: vue.dist * TAN }),
  voirY: y => { vue.y = y; derniereVue = ''; },
  lenteur: v => { lenteur = v; },
  regard: () => ({ actif: regard.actif, fov: regard.fov, phases: regard.suivi ? regard.suivi.phases.length : 0 }),
  images: () => S.filter(s => s.imageRecue).map(s => ({ lien: s.lien, t: s.t, photo: !!s.photo, i: s.i })),
  imageFleurPeinte: texte => { const s = S.find(x => x.ecrit && x.texte === texte); return !!(s && images.imageFleur(images.premiereImage(s.texte))); },
  allerA: i => volerVers(cadrerSpica(i), 600), chercher: q => chercherMots(q).map(r => r.i), reglerProfondeur, profondeursAuHasard, garderProfondeurs, n: () => N,
  profondeur: i => S[i].prof, gardees: () => lireProfondeurs(), zDefaut: () => zDefaut, echelle: i => S[i].echelle,
  plis: () => plisMain.map(p => ({ ...p })), plierEssai: (ta, tb, angle) => {   // un pli posé sans les doigts, pour les essais
    const xc = vue.x;
    remplacerPlis('y', ajouter(plisEnY(), { ya: yDe(ta), yb: yDe(tb), xc, w: vue.dist * TAN * camera.aspect, angle, p: { ta, tb, xc, w: vue.dist * TAN * camera.aspect, angle } }));
    plierTout(); remplirPositions(); derniereVue = '';
  },
  ordreIntact: () => { const parX = new Map(); for (const s of S) { if (!parX.has(s.x)) parX.set(s.x, []); parX.get(s.x).push(s); }
    for (const l of parX.values()) { l.sort((a, b) => b.t - a.t); for (let k = 1; k < l.length; k++) if (l[k].y < l[k - 1].y - 1e-6) return false; } return true; },
  vue: () => ({ ...vue }), tVue: () => tDe(vue.y), garderCamera,
  regarder: (incl, tour = 0) => { vue.incl = incl; vue.tour = tour; placerCamera(); derniereVue = ''; },
  spica: i => { const s = S[i]; return { t: s.t, x: s.x, y: s.y, yDroit: s.yDroit, z: s.z, incl: s.incl, xMaison: s.xMaison }; },
  rect: i => rectEcran(i), cadrer: (i, part) => volerVers(cadrerSpica(i, part), 300),
  procheDe: t => { let m = 0, e = Infinity; for (let i = 0; i < N; i++) { const d = Math.abs(S[i].t - t); if (d < e) { e = d; m = i; } } return m; },
};

const elAide = document.getElementById('aide');
function cacherAide() { elAide.style.opacity = 0; }
setTimeout(cacherAide, 9000);

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  if (maille) maille.material.uniforms.uHautEcran.value = innerHeight * DPR;
  placerCamera();
});

// ─── Départ : d'abord l'espace vide, puis la vie qui s'y pose ────────────
placerCamera();
for (const pl of planches) renderer.initTexture(pl.tex);
requestAnimationFrame(boucle);
// les conversations rangées dans le téléphone : lues avant de poser la vie
// les grands groupes, s'ils sont placés ; un nouvel ordre accepté repose la vie
// La traduction des groupes en positions par le sens (sens-x.js), gardée dans
// le téléphone pour ne pas relire tous les vecteurs à chaque ouverture ; refaite
// quand l'ordre, les groupes ou le nombre de conversations vectorisées changent.
async function calculerSensX(g) {
  if (!g || !g.ordre) return null;
  const m = await magasinTelephone().meta().catch(() => null);
  const me = await magasinElements().meta().catch(() => null);   // les vidéos (vecteurs-elements.js)
  const ma = await magasinElements('agenda').meta().catch(() => null);   // l'agenda
  const mn = await magasinElements('ecrit').meta().catch(() => null);    // les notes
  const cle = JSON.stringify(g.ordre) + '|' + g.quand + '|' + (m?.n || 0) + '|' + (me?.quand || 0) + '|' + (ma?.quand || 0) + '|' + (mn?.quand || 0);
  const garde = await reprendre('sens-x').catch(() => null);
  if (garde && garde.cle === cle) return { ...garde, x: new Map(Object.entries(garde.x)) };
  const vecteurs = await magasinTelephone().tous();
  const autres = me || ma || mn ? await magasinElements().tous().catch(() => new Map()) : new Map();
  const reference = autres.size ? await echantillonPassages().catch(() => []) : null;
  const r = sensDesConversations({ vecteurs, membres: g.membres, ordre: g.ordre, autres, reference });
  if (!r) return null;
  const x = {}; for (const [u, v] of r.x) x[u] = Math.round(v * 1e5) / 1e5;
  garder('sens-x', { cle, places: r.places, ecarts: r.ecarts, douceur: r.douceur, douceurAutres: r.douceurAutres, loin: r.loin, familles: r.familles, x }).catch(() => null);
  return r;
}
const groupesPret = lireGroupes().then(async g => {
  if (placement?.actif) placesOrdre = await reprendre('placement').catch(() => null) || null;
  groupesX = g || null;
  sensX = await calculerSensX(groupesX).catch(() => null);
}).catch(() => {});
ecouterFlora('flora:groupes', async ({ groupes } = {}) => {
  groupesX = groupes || null;
  sensX = await calculerSensX(groupesX).catch(() => null);
  if (!N) return;
  reposerX();
});
ecouterFlora('flora:vecteurs-elements', async () => {
  if (placement?.actif) { refairePlaces().catch(() => null); return; }
  sensX = await calculerSensX(groupesX).catch(() => null);
  if (N) reposerX();
});
// ─── Les cartes dans l'ordre de la personne (placer-ordre.js ; Perig, 29 déc. : « placer les choses comme
// il est établi qu'elles doivent être placées ») ───
// L'ordre : sa phrase ou ses jardins, le plus récent. Les cartes d'un thème : ses aires et ses oui. Le sens
// d'un nom de thème se demande une fois à OpenRouter, avec son accord (aires-flora.js), et reste ici.
const garderPlacement = p => { placement = p; try { if (p) localStorage.setItem(CLE_PLACEMENT, JSON.stringify(p)); else localStorage.removeItem(CLE_PLACEMENT); return true; } catch (_) { return false; } };
const jardinsGardes = () => { try { return JSON.parse(localStorage.getItem('florilege-jardins-v1'))?.versions?.at(-1) || null; } catch (_) { return null; } };
const ordreActuel = () => placerOrdre.ordreDe({ phrase: airesFlora.lireEtat().phrases.at(-1), jardins: jardinsGardes() });
const lireNomsSens = async () => (await reprendre('placement-noms').catch(() => null)) || { modele: null, v: {} };
async function nomsSansSens() {
  const o = ordreActuel(), n = await lireNomsSens(), modele = (await magasinTelephone().meta().catch(() => null))?.modele || null;
  return !o ? [] : o.themes.filter(t => t.theme && !(n.v[placerOrdre.nomCle(t.theme)] && (!modele || n.modele === modele))).map(t => t.theme);
}
async function demanderNoms(noms) {   // les noms des thèmes, et rien d'autre
  const cle = localStorage.getItem(CLES_FLORA.cleIA);
  if (!cle) throw new Error('il me faut la clé OpenRouter (⋯ › Outils)');
  const modele = (await magasinTelephone().meta().catch(() => null))?.modele || (await magasinElements('ecrit').meta().catch(() => null))?.modele || (await magasinElements('tiktok').meta().catch(() => null))?.modele;
  if (!modele) throw new Error('aucune carte n\'a encore de vecteur (⋯ › Outils › Vectoriser)');
  const { vecteurs } = await vectoriserPaquet({ cle, modele, textes: noms, fetch: globalThis.fetch.bind(globalThis) });
  const n = await lireNomsSens(), v = n.modele === modele ? { ...n.v } : {};
  noms.forEach((x, k) => { v[placerOrdre.nomCle(x)] = Array.from(vecteurs[k]); });
  await garder('placement-noms', { modele, v });
}
async function jugerCartes() {
  const o = ordreActuel();
  if (!o) return null;
  const etat = airesFlora.lireEtat(), n = await lireNomsSens(), cartes = await cartesPourAires(), d = cartes.find(c => c.v)?.v.length || 0;
  const themes = o.themes.map(t => {
    const v = t.theme ? n.v[placerOrdre.nomCle(t.theme)] : null, pareil = x => !!t.theme && placerOrdre.nomCle(x) === placerOrdre.nomCle(t.theme);
    const non = new Set(etat.reponses.filter(r => !r.oui && pareil(r.theme)).map(r => r.carte));
    return { ...t, v: v && d && v.length >= d ? Float32Array.from(v.slice(0, d)) : null, contre: [...non],
      pour: [...new Set([...airesFlora.cartesDuTheme(etat, t.theme), ...etat.reponses.filter(r => r.oui && pareil(r.theme)).map(r => r.carte)])].filter(c => !non.has(c)) };
  });
  return { ordre: o, themes, cartes, juges: placerOrdre.juger(cartes, themes) };
}
async function calculerPlaces(j) {
  const e = placerOrdre.etendre(j.juges, j.themes);
  placesOrdre = { x: Object.fromEntries(e.x), e: Object.fromEntries([...j.juges].map(([id, x]) => [id, x.e])), part: e.part, zones: e.zones };
  await garder('placement', placesOrdre).catch(() => null);
  return e;
}
let refaitEnCours = null;
function refairePlaces() {   // un oui, un vecteur, un thème déplacé : les places se refont, et les cartes y glissent
  return refaitEnCours ??= (async () => { const j = await jugerCartes(); if (j && placement?.actif) { await calculerPlaces(j); if (!revue) glisserVersPlaces(); } return j; })().finally(() => { refaitEnCours = null; });
}
async function placerDansLOrdre() {
  const j = await jugerCartes();
  if (!j) return false;
  const avant = JSON.parse(JSON.stringify(mainsX)), ici = new Map(S.map(s => [s.lien, couloirDe(s.i)]));
  const gardes = liens.lireGardes(), { membres } = ranger.maillages(gardes), e = placerOrdre.etendre(j.juges, j.themes);
  const zones = e.zones.map(z => ({ ...z, g: z.g + MILIEU }));
  const tenues = placement?.actif ? null : placerOrdre.tenir({ juges: j.juges, zones, couloir: l => ici.get(l), maillages: membres, mains: new Set(Object.keys(mainsX)) });
  if (!garderPlacement({ format: 1, actif: true, quand: Date.now(), avant: placement?.actif ? placement.avant : avant, laissees: placement?.laissees || {} })) return false;
  if (tenues) for (const [lien, a] of tenues) mainsX[lien] = { c: 0, a: Math.max(0, Math.min(COULOIRS - 1, a)) };
  await calculerPlaces(j);
  try { localStorage.setItem(CLE_X_MAIN, JSON.stringify(mainsX)); } catch (_) { /* rien */ }
  glisserVersPlaces();
  return true;
}
function revenirAvant() {
  if (!placement?.actif) return false;
  for (const k of Object.keys(mainsX)) delete mainsX[k];
  Object.assign(mainsX, placement.avant || {});
  garderPlacement(null); placesOrdre = null;
  garderMainsX();
  calculerSensX(groupesX).then(x => { sensX = x; }).catch(() => null).finally(glisserVersPlaces);
  return true;
}
// à l'ouverture : les cartes arrivées depuis le dernier calcul trouvent leur thème
setTimeout(() => depart.then(() => { if (dansSonOrdre() && S.some(s => !s.guide && placesOrdre.x[s.lien] === undefined)) refairePlaces().catch(() => null); }), 6000);
const compterPlaces = j => placerOrdre.compter(j.juges, { tenues: new Set(Object.keys(mainsX)), laissees: new Set(Object.keys(placement?.laissees || {})), themes: j.themes });
// Les cartes glissent vers leur nouvelle place (Perig, 13 déc. : « 6a ») : après une page
// gardée, un groupe nommé, nettoyé, effacé ou déplacé, l'espace se repose et chaque carte
// qui change de place y va en GLISSE secondes ; celles qui sont en visite (la revue) y
// rentreront à la fin.
const GLISSE = 1.4;
let glisse = null;   // { debut, de, vers: Float32Array (x, z), idx: [i] }
function glisserVersPlaces() {
  if (!N) return;
  const de = new Float32Array(N * 2), vers = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) { de[i * 2] = S[i].x; de[i * 2 + 1] = S[i].z; }
  if (glisse) for (const i of glisse.idx) { de[i * 2] = S[i].x; de[i * 2 + 1] = S[i].z; }   // (un glissement en cours repart d'où il en est)
  reposerX();
  const idx = [];
  for (let i = 0; i < N; i++) {
    vers[i * 2] = S[i].x; vers[i * 2 + 1] = S[i].z;
    const chez = ballet.chez(i);
    if (chez) { chez.x = S[i].x; chez.z = S[i].z; chez.echelle = S[i].echelle; continue; }   // en visite : elle rentrera là
    if (Math.abs(de[i * 2] - vers[i * 2]) > 1e-6 || Math.abs(de[i * 2 + 1] - vers[i * 2 + 1]) > 1e-6) idx.push(i);
  }
  glisse = idx.length ? { debut: performance.now() / 1000, de, vers, idx } : null;
  if (glisse) avancerGlisse(glisse.debut);
}
// la carte est vraiment à mi-chemin (S[i].x, S[i].z), pour que son image nette la suive
function avancerGlisse(maintenant) {
  if (!glisse || !aPos) return;
  const u = Math.min(1, Math.max(0, (maintenant - glisse.debut) / GLISSE)), f = u * u * (3 - 2 * u);
  const a = aPos.array, { de, vers } = glisse;
  for (const i of glisse.idx) {
    if (ballet.chez(i)) continue;
    const sp = S[i];
    sp.x = de[i * 2] + (vers[i * 2] - de[i * 2]) * f;
    sp.z = de[i * 2 + 1] + (vers[i * 2 + 1] - de[i * 2 + 1]) * f;
    a[i * 3] = sp.x; a[i * 3 + 2] = sp.z;
  }
  envoyerTout(aPos);
  derniereVue = '';
  if (u >= 1) glisse = null;
}
// reposer toute la vie (le temps au centre de l'écran reste en place)
function reposerX() {
  const tCentre = tDe(vue.y);
  poser(); appliquerProfondeurs();
  vue.y = yDe(tCentre);
  const ens = vueEnsemble(); distMax = ens.dist * 1.6;
  remplirPositions();
  for (const nt of nettes) { nt.i = -1; nt.maille.visible = false; }
  derniereVue = '';
  oublierIndex();
}
const convPret = Promise.all([groupesPret, contenuPret.then(() => conversations.charger())]).then(([, n]) => {
  if (params.get('conversations') === '1') montrerMessage(n ? `${f0(n)} conversations rangées dans le téléphone` : 'Aucune conversation dans ce fichier', 3500);
}).catch(() => { /* rien de rangé */ });
const reouvrir = params.get('versos') === '1' || params.get('conversations') === '1';
const depart = convPret.then(() => params.get('export') === '1' || reouvrir || (captures.dansLAppli && params.get('jeu') === null)
  ? reprendreExport().then(async f => {
      if (!f) {
        if (reouvrir) return charger();
        if (params.get('export') === '1') throw new Error("aucun export gardé dans le téléphone (repasse par « Mon export TikTok »)");
        return charger();   // l'application, ouverte la première fois : le jeu fictif
      }
      await lireExport(f);
      return null;
    })
  : charger());
// L'espace qui parle (par-dessus l'écran, EspaceActivity) : se poser sur une
// conversation et l'appeler, comme si on touchait son passage : la roulette
// tourne jusqu'au tour, les parentes accourent. L'application l'appelle aussi
// quand on touche une autre pastille de résultat.
window.florilegeAller = async (uuid, tour) => {
  await depart.catch(() => null); await convPret;
  for (let essai = 0; essai < 40 && indiceConv(uuid) === undefined; essai++) await new Promise(r => setTimeout(r, 150));
  const i = indiceConv(uuid);
  if (i === undefined) { montrerMessage('Cette conversation n\'est pas dans l\'espace.', 3000); return; }
  if (appel) finirAppel();
  const t = Number.isFinite(+tour) && +tour >= 0 ? +tour : 1;
  await lancerAppel(i, t);
  // après un lasso (resonance-vue.js) : dans la conversation au centre, les mots qui résonnent avec lui
  let l = null;
  try { l = JSON.parse(localStorage.getItem('florilege-lasso-relief') || 'null'); } catch (_) { /* rien */ }
  const r = l && Date.now() - l.quand < 30 * 60000 && (l.resultats || []).find(x => x.uuid === uuid);
  if (r && appel && appel.i === i) calculerReliefs(appel, Float32Array.from(l.q), [{ uuid, tour: t, part: r.part }]);
};
if (params.get('pardessus') === '1' && params.get('uuid')) depart.then(() => setTimeout(() => window.florilegeAller(params.get('uuid'), params.get('tour')), 400));

ecouterFlora('flora:vecteurs', () => chercheur().oublier().catch(() => null));   // de nouveaux vecteurs
// les passages vectorisés, chargés à l'avance dans leur fil de calcul (s'il y en a) :
// le premier appel n'attendra pas les 51 Mo
depart.then(() => setTimeout(() => {
  import('./vecteurs.js?v=20261205-2000').then(v => v.magasinTelephone().meta()).then(m => { if (m && m.modele) chercheur().charger().catch(() => null); }).catch(() => null);
}, params.get('pardessus') === '1' ? 0 : 4000));

depart.then(spicae => {
  if (!spicae) return;
  if (mesures.photos || mesures.tiktok) return;   // un choix de l'usager est arrivé pendant le chargement
  installer(spicae);
  recevoirPartages();
  setTimeout(recevoirLectures, 2500);
  if (params.get('parcours') === '1') parcours();
}).catch(err => {
  const d = document.getElementById('erreur');
  d.style.display = 'block';
  d.textContent = 'Chargement impossible : ' + err.message;
});
