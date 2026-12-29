// Flora : une pastille-tête qui flotte au-dessus de la carte, et sa bulle,
// une conversation à la façon des « têtes » de Messenger (modèle : la pastille
// de poietic, ui/modules/flora-pastille.js). Un toucher ouvre la bulle collée à
// la tête, du côté où il y a le plus de place ; glisser déplace la pastille (sa
// place est retenue) ; un appui long fait le geste caché (montrer les mesures).
//
// La tête montre l'état de Flora ('flora:etat') par une animation discrète,
// porte le chiffre des non-lus, et, bulle fermée, laisse paraître un instant
// à côté d'elle le dernier mot de Flora (le toucher ouvre la bulle).
// Lâchée sur la carte, elle le dit ('flora:lachee') ; l'espace peut alors
// l'accrocher à un point ('flora:suivre') puis la rendre ('flora:decrocher').
// Dans l'application, les coins de droite paraissent quand on l'emporte : poussée dans
// l'angle du haut, elle ouvre l'aperçu des applications du téléphone ; dans celui du bas,
// elle ramène l'appli d'avant ; comme la pastille dehors (Pastille.java), et regagne sa place.
//
// La bulle : le fil de la conversation, la saisie en bas, et les commandes
// d'aujourd'hui repliées entre les deux. Un seul champ sert à deux choses,
// selon le commutateur à sa gauche : 💬 parler à Flora (émet 'flora:dire'),
// ✎ poser au présent (le champ devient papier ; c'est l'« Écrire » d'avant,
// branché dans florilege.js par les id « texte » et « poser »). La bulle reste
// petite ; on l'agrandit ou la réduit en tirant sa poignée.
// Les propositions de Flora ('flora:proposition') sont des cartes dans le fil,
// avec trois gestes : oui, corriger, non ('flora:reponse') ; la carte dit
// ensuite ce qui s'est passé ('flora:fait').
//
// Flora ne parle aux autres parties que par le contrat (flora-contrat.js).
//
// La bulle seule (bulle.html, ouverte par la bulle Android, par-dessus les
// autres applications) n'a ni carte ni pastille : la conversation occupe tout ;
// ce qu'on y pose au présent est gardé avec les écrits, et la carte le prend
// quand on y revient. Le fil est le même des deux côtés. Quand elle s'ouvre,
// une adresse web copiée (presse-papiers, lu par l'APK) est montrée par Flora, prête à planter.
// Florilège compte aussi ce qu'on touche dans la bulle, pour ranger plus tard
// les commandes selon l'usage (plan après les épreuves, lot 2).

import * as nouvelleAppli from './nouvelle-appli.js?v=20261222-1';
import { emettre, ecouter, laScene, CLES, MODELE_PAR_DEFAUT } from './flora-contrat.js';
import { accepter as essaiAccepte } from './flora-parler.js?v=20261229-8';
import { demande as demandePresent } from './present.js?v=2';
import { initMenu } from './flora-menu.js?v=20261209-1828';
import * as iaLocale from './flora-ia-locale.js?v=20261225-1';
import * as floraSavoir from './flora-savoir.js?v=20261229-8';
import * as floraRecolte from './flora-recolte.js?v=20261229-8';
import { rendre, reglerImages } from './texte-riche.js?v=20261225-1803';
import * as images from './images.js?v=20261212-2350';
import * as conversations from './conversations.js?v=20261203-0500';
import { creerVectorisation, magasinTelephone, dollars, lireGroupes, ecrireGroupes } from './vecteurs.js?v=20261205-2000';
import * as capture from './capture-liens.js?v=4';
import * as captureFond from './capture-fond.js?v=20261229-11';
import { debroussailler } from './groupes.js?v=20261205-1800';
import { passages as decouper, GRAIN } from './passages.js?v=20261205-2000';
import * as corps from './corps.js?v=20261206-2300';
import { reprendre } from './garde-export.js?v=11';
import { lireLectures, avecLecture } from './lectures.js?v=20261229-11';
import { creerVectorisationElements, magasinElements, texteVideo, cleVideo, texteAgenda, cleAgenda, versosVideosASoi, elementsEcrits, texteEcrit, cleEcrit } from './vecteurs-elements.js?v=20261209-7';
import * as agenda from './agenda.js?v=20261210-0052';
import * as sessionsAilleurs from './sessions.js?v=20261212-2350';
import * as corbeille from './corbeille.js?v=20261211-0231';
import * as fleursVues from './fleurs.js?v=20261211-0231';
import * as youtube from './youtube.js?v=20261211-1708';
import { chercher } from './chercher.js?v=20261211-0300';
import { lireLegendes, texteLegende } from './legendes.js?v=20261229-11';
import * as lemmes from './lemmes-dehors.js?v=2';
import * as bouquet from './bouquet.js?v=20261214-1600';
import { initBouquetVue } from './bouquet-vue.js?v=20261214-1600';
import * as fonctions from './flora-fonctions.js?v=20261229-2';   // une fiche par fonction : où elle en est, comment la lancer
import './flora-fiches.js?v=20261229-8';
import * as doi from './doi.js?v=20261226-2';   // les DOI à coller un à un
import * as dictees from './correction.js?v=20261226-2';   // la correction de ce qui est dicté
import * as airesFlora from './aires-flora.js?v=20261229-5';   // la phrase et les aires (l'espace les branche dans florilege.js)
import * as jardinsPorte from './jardins-porte.js?v=1';   // l'axe X d'une vie, dessiné à part
import { demande as demandeJardins } from './jardins.js?v=2';
reglerImages(images.adresseLisible);

const CLE_POS = 'florilege-flora-pos';
const CLE_TOUCHES = 'florilege-flora-touches';
const CLE_HAUTEUR = 'florilege-flora-bulle-hauteur';
const CLE_FIL = 'florilege-flora-bulle-fil';   // ce que la bulle montre (le harnais garde sa propre mémoire)
const CLE_MODE = 'florilege-flora-bulle-mode';
const CLE_NONLUS = 'florilege-flora-nonlus';
const CLE_PRESSE = 'florilege-flora-presse-papiers-vus';   // adresses déjà proposées
const CLE_NOUVELLES = 'florilege-flora-nouvelles-v1';   // ce que Flora a à dire sans qu'on le lui ait demandé
const TAILLE = 58, MARGE = 8, ECART = 8, SEUIL_GLISSE = 8, APPUI_LONG = 550;
const HAUTEUR_DEFAUT = 300, HAUTEUR_COMMANDES = 460, HAUTEUR_MIN = 170, FIL_MAX = 200, ATTENTE_CERVEAU = 2500;
const DUREE_REPLIE = 6000;
const ETATS = ['repos', 'ecoute', 'reflechit', 'propose', 'agit', 'erreur', 'sans-ia'];

let pastille, bulle, fil, champ, boutonMode, pastilleNonlus, replie, ligneNouvelles;
let mode = 'dire';           // 'dire' (💬) ou 'poser' (✎)
let messages = [];           // [{ id, de: 'flora'|'personne'|'fleur'|'note'|'proposition', texte, quand, etat?, suite? }]
let cerveauVu = false;       // un harnais a-t-il déjà répondu ?
let seule = false;           // bulle.html : la conversation sans la carte
let correction = null;       // id de la proposition qu'on est en train de corriger
let accrochee = false;       // la tête suit un point de l'espace
let depart = null;           // le doigt sur la tête

const lire = (cle, defaut) => { try { return JSON.parse(localStorage.getItem(cle)) ?? defaut; } catch (_) { return defaut; } };
const ecrire = (cle, v) => { try { localStorage.setItem(cle, JSON.stringify(v)); } catch (_) { /* rien */ } };

// ── Les coins de l'écran, par l'APK (le service d'accessibilité « Flora (lasso) ») ; hors
// de l'APK, pas de coin. En haut à droite, les applis (Perig, 12 déc. : « ça permettrait de
// faire des allers-retours rapides », pont Florilege.applis) ; en bas à droite, l'appli d'avant
// (« le plus utile en vérité », pont Florilege.precedente). Chacun est une poche dans l'angle :
// le centre de la tête à moins de POCHE px de l'angle ; rangée au plus près d'un angle, elle en
// est à 52 px : on l'y pousse (pendant qu'on l'emporte, elle peut sortir à moitié de l'écran).
// Flora se range d'elle-même en bas à droite : elle n'y entre pas sans qu'on la pousse.
const POCHE = 46;
const COINS = [
  { nom: 'applis', classe: 'flora-coin-applis', haut: true, aria: 'Les applis' },
  { nom: 'precedente', classe: 'flora-coin-precedente', haut: false, aria: 'L\'appli d\'avant' },
];
let coins = [];   // ceux qui paraissent pendant qu'on l'emporte : { nom, haut, el }
const coinPossible = c => typeof window.Florilege?.[c.nom] === 'function';
function montrerCoins(oui) {
  if (!oui) { for (const c of coins) c.el.remove(); coins = []; return; }
  if (coins.length) return;
  for (const c of COINS) {
    if (!coinPossible(c)) continue;
    const el = document.createElement('div');
    el.className = c.classe;
    el.setAttribute('aria-label', c.aria);
    if (c.nom === 'applis') for (let i = 0; i < 4; i++) el.append(document.createElement('span'));
    else el.innerHTML = '<b>⇆</b>';
    document.body.append(el);
    coins.push({ ...c, el });
  }
}
// Flora porte une carte (l'espace le dit : florilege.js, « Flora transporte ») : plus de
// coins jusqu'au lâcher (Perig, 13 déc. : pas atteignables pendant ce geste), la tête s'allume.
let porte = false;
export function porter(oui) {
  porte = !!oui;
  if (porte) montrerCoins(false);
  pastille?.classList.toggle('tient', porte);
}
// le coin dont la poche (près de son angle) a le centre de la tête, ou null
function coinSous(x, y) {
  if (porte) return null;
  for (const c of coins) {
    const r = c.el.getBoundingClientRect();
    if (Math.hypot(x - r.right, y - (c.haut ? r.top : r.bottom)) < POCHE) return c;
  }
  return null;
}
const ACCES = 'il faut activer « Flora (lasso) » une fois, dans Réglages › Accessibilité.';
function allerAuCoin(c) {
  let r = '';
  try { r = String(window.Florilege[c.nom]()); } catch (_) { r = ''; }
  if (r === 'ok') return;
  ajouter({ de: 'flora', texte: r === 'aucune'
    ? 'Je ne connais pas encore d\'appli d\'avant : je les apprends quand tu passes d\'une appli à l\'autre. Reviens me pousser dans ce coin après en avoir ouvert une autre.'
    : `Pour ${c.nom === 'applis' ? 'les fenêtres des applis' : 'revenir à l\'appli d\'avant'}, ${ACCES} Ensuite, lâche-moi de nouveau dans le coin.` });
  ouvrir(true);
}

// libre : pendant qu'on l'emporte, elle peut sortir à moitié de l'écran (vers la poche)
function borner(x, y, libre = false) {
  const m = libre ? -TAILLE / 2 : MARGE;
  return [Math.min(Math.max(x, m), innerWidth - TAILLE - m),
    Math.min(Math.max(y, m), innerHeight - TAILLE - m)];
}
function placer(x, y, libre = false) {
  [x, y] = borner(x, y, libre);
  pastille.style.left = x + 'px'; pastille.style.top = y + 'px';
  if (ouverte()) placerBulle();
  if (replie?.classList.contains('visible')) placerReplie();
  signeBouquet?.suivre();
}
let signeBouquet = null;   // le signe du bouquet à côté de la tête (bouquet-vue.js), dans l'espace seulement

const ouverte = () => bulle.classList.contains('visible');
// seulement « tout » demande de la place ; la rangée des plus utilisées tient dans la bulle
const commandesOuvertes = () => { const d = bulle.querySelector('.flora-bulle-commandes'); return !!d?.open && !d.classList.contains('frequents'); };

// La bulle s'ouvre vers le centre, au-dessus ou en dessous de la tête,
// à la hauteur retenue, bornée par la place disponible.
let ample = 0;   // ce qu'il faut de haut pour lire la réponse qui vient d'arriver (elle dépassait) ; la suivante, courte, rend la hauteur retenue
function placerBulle() {
  if (seule) return;
  const p = pastille.getBoundingClientRect();
  const larg = Math.min(360, innerWidth - 2 * MARGE);
  const aDroite = p.left + p.width / 2 > innerWidth / 2;
  let x = aDroite ? p.right - larg : p.left;
  x = Math.min(Math.max(x, MARGE), innerWidth - larg - MARGE);
  const placeHaut = p.top - ECART - MARGE, placeBas = innerHeight - p.bottom - ECART - MARGE;
  const versBas = placeBas >= placeHaut;
  const place = versBas ? placeBas : placeHaut;
  // les commandes dépliées demandent de la place, sans changer la hauteur retenue
  const voulue = Math.max(lire(CLE_HAUTEUR, HAUTEUR_DEFAUT), HAUTEUR_MIN, commandesOuvertes() ? HAUTEUR_COMMANDES : 0);
  const haut = Math.min(Math.max(voulue, ample), place);
  const st = bulle.style;
  st.left = x + 'px'; st.width = larg + 'px'; st.height = haut + 'px'; st.maxHeight = '';
  if (versBas) { st.top = (p.bottom + ECART) + 'px'; st.bottom = 'auto'; }
  else { st.top = 'auto'; st.bottom = (innerHeight - p.top + ECART) + 'px'; }
  // la poignée est du côté opposé à la tête
  bulle.classList.toggle('vers-haut', !versBas);
}

export function ouvrir(oui = !ouverte()) {
  if (seule) { descendre(); return; }
  if (!oui && ouverte() && plierTout('', true)) ecrire(CLE_FIL, messages);   // le fil se ferme : ses cartes se replient
  bulle.classList.toggle('visible', oui);
  pastille.classList.toggle('ouverte', oui);
  if (oui) { placerBulle(); descendre(); cacherReplie(); compterNonlus(0); }
}

export const touches = () => lire(CLE_TOUCHES, {});

// ── La tête : l'état, les non-lus, le petit message replié ───────────────────
function montrerEtat(etat) {
  if (!pastille) return;
  pastille.dataset.etat = ETATS.includes(etat) ? etat : 'repos';
}

function peindreNonlus() {
  if (!pastilleNonlus) return;
  const n = lire(CLE_NONLUS, 0) | 0;
  pastilleNonlus.textContent = n > 9 ? '9+' : String(n);
  pastilleNonlus.hidden = n <= 0;
}
const nonlusVus = new Set();   // les cartes déjà comptées depuis la dernière ouverture
function compterNonlus(n) {
  if (n <= 0) nonlusVus.clear();
  ecrire(CLE_NONLUS, Math.max(0, n));
  peindreNonlus();
}

// À côté de la tête, du côté où il y a de la place, centré sur elle en hauteur.
function placerReplie() {
  const p = pastille.getBoundingClientRect();
  const st = replie.style;
  const aDroite = p.left + p.width / 2 > innerWidth / 2;   // la tête est à droite : le message à gauche
  st.maxWidth = Math.max(120, Math.min(240, (aDroite ? p.left : innerWidth - p.right) - ECART - MARGE)) + 'px';
  if (aDroite) { st.right = (innerWidth - p.left + ECART) + 'px'; st.left = 'auto'; }
  else { st.left = (p.right + ECART) + 'px'; st.right = 'auto'; }
  replie.classList.toggle('a-gauche', aDroite);
  const h = replie.offsetHeight;
  st.top = Math.min(Math.max(p.top + p.height / 2 - h / 2, MARGE), innerHeight - h - MARGE) + 'px';
}
let minuteurReplie = 0;
function montrerReplie(texte) {
  if (seule || !replie || ouverte() || pastille.style.visibility === 'hidden') return;
  replie.textContent = texte;
  replie.classList.add('visible');
  placerReplie();
  clearTimeout(minuteurReplie);
  minuteurReplie = setTimeout(cacherReplie, DUREE_REPLIE);
}
function cacherReplie() {
  clearTimeout(minuteurReplie);
  replie?.classList.remove('visible');
}

// ── Le fil ───────────────────────────────────────────────────────────────────
const heure = new Intl.DateTimeFormat('fr-CA', { hour: 'numeric', minute: '2-digit' });

// ce que dit une carte de proposition, selon où elle en est
const SUITES = {
  attente: null,
  acceptee: 'Accepté, en cours…',
  refusee: 'Refusé.',
  corrigee: 'Corrigé, Flora reprend.',
  faite: 'Fait.',
  ratee: 'Pas fait.',
};

// ── Le ménage du fil (Perig, 14 déc. : « il faut qu'elles apparaissent seulement quand on le veut ») ──
// Un geste, une réponse ; le reste, quand on le demande. Deux moyens :
// 1. Les cartes se replient. Une carte à laquelle on a répondu tient en une ligne (son début, ce
//    qui a été choisi) ; une carte en attente se replie quand un nouveau geste arrive ou que le fil
//    se ferme ; la toucher la rouvre, choix compris (m.plie : vrai, faux, ou absent = selon la réponse).
// 2. Les nouvelles : ce que Flora aurait dit sans qu'on lui demande (une version, un événement
//    d'agenda, des sessions qui ont répondu, une adresse copiée…) attend derrière « N nouvelles › »,
//    en haut du fil ; la toucher fait entrer les cartes dans le fil, telles quelles.
const CARTES = new Set(['proposition', 'lasso', 'adresse', 'choix', 'vecteurs', 'passage']);
const estCarte = m => CARTES.has(m.de);
const enAttente = m => (m.etat || 'attente') === 'attente';
const estPlie = m => typeof m.plie === 'boolean' ? m.plie : estCarte(m) && !enAttente(m) && m.etat !== 'dite';
// les cartes ouvertes se replient (sauf `sauf`) ; vrai si quelque chose a changé (à garder par l'appelant).
// À la fermeture du fil, les listes (les amas du passé récent, les sessions) restent ouvertes : on y revient
// de l'espace pour toucher la ligne suivante ; seul un nouveau geste les replie.
function plierTout(sauf = '', gardeListes = false) {
  let change = false;
  for (const m of messages) {
    if (!estCarte(m) || m.id === sauf || m.etat === 'dite' || estPlie(m) || (gardeListes && m.liste)) continue;
    m.plie = true; change = true;
    [...(fil?.children || [])].find(x => x.dataset.id === m.id)?.majPli?.();
  }
  return change;
}
// Au bout d'une carte peinte : sa ligne repliée (le début, puis ce qui a été choisi) ; la toucher la rouvre.
// La ligne n'existe que tant que la carte est repliée : ouverte, le texte de la carte n'a rien de plus.
function plier(li, m, debut, choisi = '') {
  const majPli = () => {
    li.querySelector(':scope > .flora-pli-ligne')?.remove();
    const plie = estPlie(m);
    if (plie) {
      const l = document.createElement('div'); l.className = 'flora-pli-ligne';
      const d = document.createElement('span'); d.className = 'debut'; d.textContent = debut;
      l.append(d);
      if (choisi) { const c = document.createElement('span'); c.className = 'choisi'; c.textContent = choisi; l.append(c); }
      li.prepend(l);
    }
    li.classList.toggle('plie', plie);
  };
  li.majPli = majPli;
  majPli();
  li.onclick = e => {
    if (!li.classList.contains('plie')) return;
    e.floraDeplie = true;   // (le toucher n'ouvre pas aussi les outils du message)
    m.plie = false; ecrire(CLE_FIL, messages);
    majPli();
  };
}
// une réponse : la carte se replie d'elle-même (sauf si elle garde ses choix : une liste)
const repondue = m => { delete m.plie; };

const lireNouvelles = () => { const l = lire(CLE_NOUVELLES, []); return Array.isArray(l) ? l.filter(x => x && x.cle && x.m && x.m.id) : []; };
function peindreNouvelles() {
  if (!ligneNouvelles) return;
  const n = lireNouvelles().length;
  ligneNouvelles.hidden = !n;
  ligneNouvelles.textContent = `${n} nouvelle${n > 1 ? 's' : ''} ›`;
}
const nouvelId = () => 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
// Mettre une carte de côté : elle entrera dans le fil quand on touche « N nouvelles ». `cle` : une
// nouvelle qui revient (une nouvelle version) remplace la précédente. Rend l'id de la carte.
export function mettreDeCote(m, cle = '') {
  m = { id: m.id || nouvelId(), quand: m.quand || Date.now(), ...m };
  ecrire(CLE_NOUVELLES, [...lireNouvelles().filter(x => x.cle !== (cle || m.id)), { cle: cle || m.id, m }].slice(-30));
  peindreNouvelles();
  return m.id;
}
// une nouvelle devenue sans objet (la page a été rechargée : plus de nouvelle version à annoncer)
export function retirerNouvelles(...cles) {
  const l = lireNouvelles();
  if (!l.some(x => cles.includes(x.cle))) return;
  ecrire(CLE_NOUVELLES, l.filter(x => !cles.includes(x.cle)));
  peindreNouvelles();
}
const aEnReserve = pred => lireNouvelles().some(x => pred(x.m));
function entrerNouvelles() {
  const l = lireNouvelles();
  if (!l.length) return;
  ecrire(CLE_NOUVELLES, []);
  peindreNouvelles();
  if (plierTout()) ecrire(CLE_FIL, messages);
  for (const { m } of l) ajouter(m, false);   // toutes ouvertes : c'est ce qu'on a demandé
  descendre(); depuisLeDebut();
}

function peindreProposition(li, m) {
  li.innerHTML = '';
  li.dataset.etat = m.etat || 'attente';
  const p = document.createElement('div'); p.className = 'resume'; p.textContent = m.texte;
  li.append(p);
  if ((m.etat || 'attente') === 'attente') {
    const choix = document.createElement('div'); choix.className = 'flora-proposition-choix';
    for (const [quoi, mot] of [['accepte', 'Oui'], ['corrige', 'Corriger'], ['refuse', 'Non']]) {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.choix = quoi; b.textContent = mot;
      b.addEventListener('click', () => repondre(m.id, quoi));
      choix.append(b);
    }
    li.append(choix);
  } else {
    const s = document.createElement('div'); s.className = 'suite';
    s.textContent = [SUITES[m.etat], m.suite].filter(Boolean).join(' ');
    li.append(s);
  }
  plier(li, m, premiereLigne(m.texte), enAttente(m) ? '' : [SUITES[m.etat], m.suite].filter(Boolean).join(' '));
}

// Le texte entier d'une page vue par l'assistant du téléphone : replié sous son
// titre, un toucher le déplie (il se sélectionne et se copie). Il ne passe pas
// par l'IA, dont les réponses sont courtes.
function peindrePage(li, m) {
  const tete = document.createElement('div');
  tete.className = 'flora-page-tete';
  tete.textContent = `📄 ${m.titre || m.app || 'La page'} · ${m.texte.length.toLocaleString('fr-CA')} caractères`;
  const corps = document.createElement('div');
  corps.className = 'flora-page-corps';
  corps.textContent = m.texte;
  tete.addEventListener('click', () => li.classList.toggle('ouverte'));
  if (m.ouverte) li.classList.add('ouverte');   // dépliée d'emblée (un lasso court)
  li.append(tete, corps);
}

// ── Le texte qui circule ─────────────────────────────────────────────────────
// Copier : dans le presse-papiers, avec un mot bref qui s'efface.
function copier(texte) {
  const fait = () => montrerBref('Copié.');
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(texte).then(fait, () => copierAncien(texte));
  else copierAncien(texte);
}
function copierAncien(texte) {
  const z = document.createElement('textarea');
  z.value = texte; z.style.position = 'fixed'; z.style.opacity = '0';
  document.body.append(z); z.select();
  try { document.execCommand('copy'); montrerBref('Copié.'); } catch (_) { montrerBref('Copie impossible.'); }
  z.remove();
}
function montrerBref(texte) {
  let b = document.getElementById('flora-bref');
  if (!b) { b = document.createElement('div'); b.id = 'flora-bref'; document.body.append(b); }
  b.textContent = texte; b.classList.add('visible');
  clearTimeout(montrerBref.minuteur);
  montrerBref.minuteur = setTimeout(() => b.classList.remove('visible'), 1400);
}

// Un message de Flora : ses blocs (entre deux lignes ```) se copient d'un toucher sur ⧉.
function peindreAvecBlocs(li, texte) {
  const morceaux = String(texte).split(/^```[^\n]*\n?/m);
  morceaux.forEach((m, k) => {
    if (k % 2 === 0) { if (m.trim()) { const d = document.createElement('div'); rendre(d, m.replace(/^\n+|\n+$/g, '')); li.append(d); } return; }
    const bloc = document.createElement('div');
    bloc.className = 'flora-bloc';
    const t = document.createElement('div'); t.className = 'flora-bloc-texte'; t.textContent = m.replace(/\n+$/, '');
    const b = document.createElement('button'); b.type = 'button'; b.className = 'flora-bloc-copier'; b.textContent = '⧉';
    b.setAttribute('aria-label', 'Copier le bloc');
    b.addEventListener('click', e => { e.stopPropagation(); copier(t.textContent); });
    bloc.append(t, b);
    li.append(bloc);
  });
}

// Les extraits : un passage sélectionné, donné à Flora (« → Flora »). Il part avec
// la question suivante, comme un texte collé ; avant, ✕ le retire.
const lireExtraits = () => { const l = lire(CLES.extraits, []); return Array.isArray(l) ? l : []; };
function peindreExtrait(li, m) {
  const t = document.createElement('div'); t.className = 'flora-extrait-texte'; t.textContent = m.texte;
  const x = document.createElement('button'); x.type = 'button'; x.className = 'flora-extrait-retirer'; x.textContent = '✕';
  x.setAttribute('aria-label', 'Retirer l\'extrait');
  // parti avec une question (Flora l'a lu) : plus pâle ; retiré avant d'être envoyé : barré
  const retire = !m.parti && !lireExtraits().some(e => e.id === m.id);
  li.classList.toggle('retire', retire);
  li.classList.toggle('parti', !!m.parti);
  x.hidden = retire || !!m.parti;
  x.addEventListener('click', e => {
    e.stopPropagation();
    ecrire(CLES.extraits, lireExtraits().filter(e2 => e2.id !== m.id));
    li.classList.add('retire'); x.hidden = true;
  });
  li.append(t, x);
}
function donnerExtrait(texte) {
  texte = texte.trim();
  if (!texte) return;
  const m = ajouter({ de: 'extrait', texte });
  ecrire(CLES.extraits, [...lireExtraits(), { id: m.id, texte, quand: m.quand }].slice(-20));
  // repeindre : l'extrait vient d'entrer dans la liste
  const li = fil.querySelector(`li[data-id="${m.id}"]`);
  if (li) { li.replaceChildren(); li.classList.remove('retire'); peindreExtrait(li, m); }
}
// la pastille « → Flora » près d'un passage sélectionné dans le fil
function brancherSelection() {
  const puce = document.createElement('button');
  puce.type = 'button'; puce.id = 'flora-vers-flora'; puce.textContent = '→ Flora'; puce.hidden = true;
  document.body.append(puce);
  let choisi = '';
  puce.addEventListener('pointerdown', e => e.preventDefault());   // ne pas perdre la sélection
  puce.addEventListener('click', () => {
    donnerExtrait(choisi); choisi = ''; puce.hidden = true;
    getSelection()?.removeAllRanges();
  });
  document.addEventListener('selectionchange', () => {
    const s = getSelection();
    const t = s && !s.isCollapsed ? String(s).trim() : '';
    const dansFil = t && s.anchorNode && fil.contains(s.anchorNode);
    if (!dansFil) { puce.hidden = true; return; }
    choisi = t;
    const r = s.getRangeAt(0).getBoundingClientRect();
    puce.hidden = false;
    puce.style.left = Math.min(Math.max(8, r.left + r.width / 2 - 36), innerWidth - 90) + 'px';
    puce.style.top = Math.max(8, r.top - 44) + 'px';
  });
}
// un toucher sur un message de Flora fait paraître son ⧉ (copier tout le message) ;
// l'appui long reste à la sélection, pour les extraits
function brancherCopieLongue() {
  fil.addEventListener('click', e => {
    const li = e.target.closest('li.flora');
    if (!li || e.floraDeplie || e.target.closest('button, a') || !getSelection()?.isCollapsed) return;
    let b = li.querySelector(':scope > .flora-message-copier');
    if (!b) {
      b = document.createElement('button'); b.type = 'button'; b.className = 'flora-message-copier'; b.textContent = '⧉';
      b.setAttribute('aria-label', 'Copier le message');
      b.addEventListener('click', ev => {
        ev.stopPropagation();
        const m = messages.find(x => x.id === li.dataset.id);   // le texte tel qu'écrit, marques comprises
        const c = li.cloneNode(true);
        c.querySelectorAll('button').forEach(x => x.remove());
        copier((m?.texte ?? c.textContent).trim());
        li.classList.remove('outils');
      });
      // ✿ planter le message entier comme une fleur, à l'heure présente
      const p = document.createElement('button'); p.type = 'button'; p.className = 'flora-message-planter'; p.textContent = '✿';
      p.setAttribute('aria-label', 'Planter le message dans la carte');
      p.addEventListener('click', ev => {
        ev.stopPropagation();
        const m = messages.find(x => x.id === li.dataset.id);
        const c = li.cloneNode(true);
        c.querySelectorAll('button').forEach(x => x.remove());
        if (planter((m?.texte ?? c.textContent).trim())) { montrerBref(seule ? 'Planté : la carte le reprendra.' : 'Planté.'); descendre(); }
        li.classList.remove('outils');
      });
      li.append(p, b);
    }
    li.classList.toggle('outils');
  });
}

function peindre(m) {
  const li = document.createElement('li');
  li.className = m.de;
  li.dataset.id = m.id;
  if (m.de === 'proposition') peindreProposition(li, m);
  else if (m.de === 'page') peindrePage(li, m);
  else if (m.de === 'extrait') peindreExtrait(li, m);
  else if (m.de === 'adresse') peindreAdresse(li, m);
  else if (m.de === 'vecteurs') peindreVecteurs(li, m);
  else if (m.de === 'lasso') peindreLasso(li, m);
  else if (m.de === 'choix') peindreChoix(li, m);
  else if (m.de === 'passage') peindrePassage(li, m);
  else if (m.de === 'flora') peindreAvecBlocs(li, m.texte);
  else if (m.de === 'personne' || m.de === 'fleur') rendre(li, m.texte);
  else { li.textContent = m.texte; if (m.regard) bandeRegard(li, m.regard); }
  if (m.quand) li.title = heure.format(m.quand);
  fil.querySelector('li.vide')?.remove();
  fil.append(li);
}
function peindreTout() {
  fil.innerHTML = '';
  if (!messages.length) {
    const li = document.createElement('li'); li.className = 'vide';
    li.textContent = 'Parle à Flora, ou touche ✎ pour poser ce qui te vient.';
    fil.append(li);
  }
  for (const m of messages) peindre(m);
}
const descendre = () => { fil.scrollTop = fil.scrollHeight; };
// plus haute que le fil (une visite, un texte, sa liste) : on la lit depuis son début, pas depuis sa fin
const depuisLeDebut = () => { const li = fil.lastElementChild; if (li && li.offsetHeight > fil.clientHeight) fil.scrollTop += li.getBoundingClientRect().top - fil.getBoundingClientRect().top - 6; };

function ajouter(m, plie = true) {
  m = { id: m.id || nouvelId(), quand: m.quand || Date.now(), ...m };
  // un nouveau geste : les cartes d'avant se replient (une carte sans choix, « C'est noté… », n'est qu'un mot de plus)
  if (plie && ((estCarte(m) && m.etat !== 'dite') || m.de === 'personne')) plierTout(m.id);
  messages.push(m);
  if (m.de === 'personne') suspens = null; else seRappeler(m);
  if (messages.length > FIL_MAX) messages = messages.slice(-FIL_MAX);
  // les pages pèsent lourd : seules les trois dernières gardent leur texte entier
  let pages = 0;
  for (let i = messages.length - 1; i >= 0; i--)
    if ((messages[i].de === 'page' || messages[i].de === 'passage') && ++pages > 3 && messages[i].texte.length > 2000)
      messages[i] = { ...messages[i], texte: messages[i].texte.slice(0, 2000) + '\n[…]' };
  ecrire(CLE_FIL, messages);
  peindre(m);
  descendre();
  if (m.de === 'flora' || (m.de === 'choix' && m.source === 'reponse')) {
    if (ample) { ample = 0; placerBulle(); }
    const manque = ouverte() ? fil.lastElementChild.offsetHeight + 12 - fil.clientHeight : 0;
    if (manque > 0) { ample = bulle.offsetHeight + manque; placerBulle(); }
    descendre(); depuisLeDebut();
  }
  return m;
}

function changerProposition(id, changement) {
  const m = messages.find(x => x.de === 'proposition' && x.id === id);
  if (!m) return null;
  Object.assign(m, changement);
  repondue(m);
  ecrire(CLE_FIL, messages);
  const li = [...fil.children].find(x => x.dataset.id === id);
  if (li) peindreProposition(li, m);
  return m;
}

// Flora propose, la personne dispose : oui, non, ou corriger (le champ s'ouvre ;
// ce qu'on y écrit part avec la réponse, pas comme un message à Flora).
function repondre(id, quoi) {
  if (quoi === 'corrige') {
    correction = id;
    changerMode('dire');
    champ.placeholder = 'Ce qu\'il faudrait changer…';
    champ.focus();
    return;
  }
  if (correction === id) { correction = null; changerMode(mode); }
  const m = changerProposition(id, { etat: quoi === 'accepte' ? 'acceptee' : 'refusee' });
  emettre('flora:reponse', { id, choix: quoi === 'accepte' ? 'accepte' : 'refuse' });
  // une action sur la vue (voler, cadrer, montrer, rassembler, disperser) : on regarde l'espace
  if (quoi === 'accepte' && !seule && (m?.vue || VUE.has(m?.action))) ouvrir(false);
}
const VUE = new Set(['voler', 'cadrer', 'allerAuPresent', 'revenir', 'montrer', 'rassembler', 'disperser', 'avancer', 'reculer', 'plier', 'deplier', 'relier', 'delier']);

// ── La saisie ────────────────────────────────────────────────────────────────
function changerMode(m) {
  mode = m;
  if (m === 'poser') correction = null;
  ecrire(CLE_MODE, m);
  bulle.classList.toggle('poser', m === 'poser');
  boutonMode.textContent = m === 'poser' ? '✎' : '💬';
  champ.placeholder = m === 'poser' ? 'Poser au présent…' : 'Dire à Flora…';
  champ.setAttribute('enterkeyhint', m === 'poser' ? 'enter' : 'send');
  document.getElementById('poser').textContent = m === 'poser' ? 'Poser' : '➤';
}
// le champ grandit avec le texte, jusqu'à un tiers de l'écran
function ajusterChamp() {
  bulle.classList.toggle('ecrit', champ.value.trim() !== '');
  champ.style.height = 'auto';
  champ.style.height = Math.min(champ.scrollHeight + 2, innerHeight * 0.3) + 'px';
  if (bulle.classList.contains('lemme')) placerSaisieLemme();   // la saisie d'un lemme grandit : on la replace
}
// Ce qu'on dit à Flora peut se régler ici même, sans l'IA (le guide, guide.js) :
// chaque intercepteur reçoit le texte et dit s'il s'en est chargé.
// premier : avant tous les autres (ce qui ne doit jamais partir à l'IA, aires-flora.js).
// nom : la fonction (flora-fiches.js), qui dit ce qui en reste dans la conversation avec l'IA.
const intercepteurs = [];
// dernier : après « où en est… ? » (le guide, qui répond à presque tout quand il n'y a pas d'IA).
export const intercepter = (f, { premier = false, dernier = false, nom = '' } = {}) => { if (premier) intercepteurs.unshift({ f, nom }); else intercepteurs.push({ f, nom, dernier }); };
// Ce que Flora vient de dire sans l'IA : l'IA l'apprend si la fiche le permet (Perig, 25 déc. : « Flora
// perd la mémoire »). La première réponse seulement, et plus rien dès qu'on touche ou dit autre chose.
let suspens = null, derniereFonction = { nom: '', t: 0 };
function parLesCommandes(texte, dit = texte, derniers = false) {
  const t = fonctions.net(texte);   // la dictée double des mots
  for (const { f, nom } of intercepteurs.filter(x => !!x.dernier === derniers)) {
    suspens = { nom, dit, t: Date.now() };
    try { if (f(t)) { if (fonctions.fiche(nom)) derniereFonction = { nom, t: Date.now() }; return true; } } catch (_) { /* l'IA prend le relais */ }
  }
  suspens = null;
  return false;
}
function seRappeler(m) {
  if (!suspens || (m.de !== 'flora' && m.de !== 'choix') || m.nouvelle) return;
  const s = suspens; suspens = null;
  if (Date.now() - s.t < 30000) fonctions.memoire(s.nom, m.texte).then(texte => { if (texte) emettre('flora:dit-sans-ia', { nom: s.nom, dit: s.dit, texte }); });
}
// « où en est la sauvegarde ? », « combien de liens j'ai ? », dit comme on veut : Flora répond elle-même
// compte : « où en est… », « combien… » passe avant les commandes, qui y verraient un ordre (« où en est la réparation des images ? »)
function parlerDesFonctions(texte, { compte = false } = {}) {
  if (compte && !fonctions.demandeCompte(texte)) return false;
  const c = fonctions.comprendre(texte, { dernier: Date.now() - derniereFonction.t < 10 * 60000 ? derniereFonction.nom : '' });
  if (!c?.sur) return false;
  const f = fonctions.fiche(c.nom);
  if (!f.etat && !f.deLaCarte) return false;
  if (compte && (c.veut !== 'etat' || f.repondMieux)) return false;
  if (c.veut === 'faire') { suspens = null; return lancerFonction(c.nom, { dit: texte }); }
  suspens = { nom: c.nom, dit: texte, t: Date.now() }; derniereFonction = { nom: c.nom, t: Date.now() };
  fonctions.etatDe(c.nom).then(e => direChoix({ texte: e?.dit || fonctions.SAIT_PAS(f), choix: f.phrase && f.bouton && (e || !seule) ? [['lancer:' + c.nom, f.bouton]] : [], source: 'fonction', annonce: false }));
  return true;
}
// lancer une fonction : la phrase de sa fiche, dite à sa place
let enLancement = false;
function lancerFonction(nom, { periode = '', dit = '' } = {}) {
  const phrase = fonctions.phraseDe(nom, { periode });
  if (!phrase || enLancement) return false;
  enLancement = true;
  let fait = false;
  // ce qui était dit porte parfois plus (« répare les images de mars ») : lui d'abord
  try { fait = (!!dit && dit !== phrase && parLesCommandes(dit)) || parLesCommandes(phrase, dit || phrase); } finally { enLancement = false; }
  if (!fait) ajouter({ de: 'flora', texte: seule ? 'Ta carte n\'est pas ouverte ici. Ouvre Florilège, et redemande-le-moi là.' : 'Je n\'ai pas su le faire d\'ici.' });
  return true;
}
// une commande que l'IA a comprise (flora-commandes.js) : la phrase va à celle qui la connaît, et à elle seule
ecouter('flora:commande', ({ phrase, par, r } = {}) => {
  const c = intercepteurs.filter(x => x.nom === par);
  if (!c.length) { r.absente = true; return; }
  for (const { f, nom } of c) {
    suspens = { nom, dit: phrase, t: Date.now() };
    try { if (f(phrase)) { r.fait = true; return; } } catch (_) { /* dit plus bas : elle n'a pas pu */ }
  }
  suspens = null;
});
ecouter('flora:lancer', ({ nom, periode, dit } = {}) => lancerFonction(nom, { periode, dit }));
ecouter('flora:choix', ({ source, cle } = {}) => { suspens = null; if (source === 'fonction' && String(cle).startsWith('lancer:')) lancerFonction(String(cle).slice(7)); });
function dire() {
  const texte = champ.value.trim();
  if (!texte) { champ.focus(); return; }
  champ.value = ''; ajusterChamp();
  direTexte(texte);
}
// ce qu'on dit à Flora, écrit ou touché (une réponse qu'elle propose)
// Flora vient de demander quelque chose (« Je cherche où ? ») : « dans mes vidéos » lui répond, et ne
// demande pas où en sont les vidéos.
const demandait = () => { const m = messages.findLast(x => x.de !== 'note'); return !!m && (m.de === 'flora' || m.de === 'choix' && m.source === 'reponse') && Date.now() - (m.quand || 0) < 10 * 60000 && /\?\s*$/.test(String(m.texte || '').trim()); };
function direTexte(texte, { reponse = false } = {}) {
  const repond = reponse || (demandait() && fonctions.peutRepondre(texte));
  // une clé dite à Flora (le harnais la garde) ne reste pas en clair dans le fil
  ajouter({ de: 'personne', texte: /^sk-or-/.test(texte) ? '🔑 clé OpenRouter' : texte });
  if (lemmeAttendu) { poserLemme(texte); return; }
  if (correction) {
    const id = correction;
    correction = null; changerMode('dire');
    changerProposition(id, { etat: 'corrigee' });
    emettre('flora:reponse', { id, choix: 'refuse', correction: texte });
    return;
  }
  const essai = essaiAccepte(texte);
  texte = essai || texte;   // « ok, vas-y » : l'essai que Flora vient de proposer en parlant d'elle
  if ((!reponse && parlerDesFonctions(texte, { compte: true })) || parLesCommandes(texte) || (!repond && parlerDesFonctions(texte)) || parLesCommandes(texte, texte, true)) return;
  emettre('flora:dire', essai ? { texte, essai: true } : repond ? { texte, repond } : { texte });
  // sans harnais, personne ne répond : le dire plutôt que laisser attendre
  if (!cerveauVu) setTimeout(() => {
    if (!cerveauVu) ajouter({ de: 'note', texte: 'Flora n\'a pas encore de cerveau dans cette version : ton message est gardé ici.' });
  }, ATTENTE_CERVEAU);
}

// ce qu'on lui disait juste avant la phrase qu'elle est en train de lire (« qu'est-ce que le passé en dit ? »)
const dernierMot = () => { const m = messages.filter(x => x.de === 'personne').at(-2); return m ? { texte: String(m.texte || ''), quand: m.quand || 0 } : null; };

// La bulle seule pose elle-même, dans la même liste que la carte
// (florilege.js, CLE_ECRITS ; la carte la relit quand on y revient).
const CLE_ECRITS = 'florilege-ecrits-v1';
const lireEcrits = () => { const l = lire(CLE_ECRITS, []); return Array.isArray(l) ? l : []; };
function poserSeule(texte, t = Date.now(), plus = null) {
  let liste = [];
  try { liste = JSON.parse(localStorage.getItem(CLE_ECRITS)) || []; } catch (_) { /* rien */ }
  const n = liste.filter(x => x.t === t).length;   // deux à la même milliseconde
  liste.push({ ...(n ? { t, n, recu: Date.now(), texte } : { t, recu: Date.now(), texte }), ...(plus || {}) });
  try { localStorage.setItem(CLE_ECRITS, JSON.stringify(liste)); return true; }
  catch (_) { ajouter({ de: 'note', texte: 'Impossible de le garder dans le téléphone.' }); return false; }
}
// Une note dictée à l'assistant (dictee.js) : la phrase finie est plantée aussitôt, datée de
// maintenant, et Flora dit « noté ». La phrase brute reste à part, dans `dicte`, telle que le
// téléphone l'a entendue : la correction (séance suivante) corrigera `texte` sans la perdre.
// Une phrase vide ne plante rien. `discret` : téléphone verrouillé, rien n'est ajouté au fil.
// Le dictionnaire de Perig s'applique tout de suite, sans IA (correction.js) : `texte` est la phrase
// corrigée, `dicte` la phrase entendue ; Flora la relira ensuite avec le modèle du téléphone.
export function noterDictee(texte, { dicte = true, discret = false } = {}) {
  texte = String(texte || '').trim();
  if (!texte) return false;
  let plus = null;
  if (dicte) ({ texte, plus } = dictees.corrigerDictee(texte));
  if (!poserSeule(texte, Date.now(), plus)) return false;
  try { dispatchEvent(new CustomEvent('florilege-dictee', {})); } catch (_) { /* rien */ }
  if (!discret) { ajouter({ de: 'fleur', texte }); ajouter({ de: 'flora', texte: 'Noté.' }); }
  return true;
}
// Planter un texte de Flora (son geste ✿, ou sa proposition acceptée) : une fleur
// dans la même liste ; la carte la reprend (tout de suite si elle est là, sinon au retour).
// discret : sans la montrer dans le fil, ni y mener la vue (les deux lemmes d'une visite : la carte du fil le dit déjà)
function planter(texte, t, { discret = false } = {}) {
  texte = String(texte || '').trim();
  if (!texte || !poserSeule(texte, Number.isFinite(t) ? t : Date.now())) return false;
  if (!discret) ajouter({ de: 'fleur', texte });
  if (!seule) dispatchEvent(new CustomEvent('florilege-ecrits', { detail: { voler: !discret } }));
  return true;
}

// ── Les lemmes dehors (lemmes-dehors.js) ─────────────────────────────────────
// Un passage entouré par la pastille, dans une autre application : ✿ Lemme, puis le
// commentaire. Le lemme est planté à son heure (un écrit qui garde son ancre) ; dehors,
// l'application pose une petite fleur au bout du passage et la retrouve au retour.
let lemmeAttendu = null;   // l'ancre du passage dont on écrit le lemme
let lemmePlace = null;     // sa place à l'écran ({ haut, bas }, pixels de l'écran, Liseuse.java)
const NAISSANCE = Date.now();   // par-dessus l'écran, chaque ouverture du fil recharge la page
// La saisie du lemme, posée sous le passage (Perig, 14 déc. : « ça doit se limiter à la case de
// saisie […] et être placé sous la zone qui va recevoir la fleur »). Le clavier monté, s'il n'y a
// plus de place dessous : au-dessus du passage ; ni l'un ni l'autre : en bas, au-dessus du clavier.
function placerSaisieLemme() {
  const saisie = bulle?.querySelector('.flora-bulle-saisie');
  if (!saisie || !bulle.classList.contains('lemme')) return;
  const origine = lemmePlace && window.FloraBulle?.origine ? window.FloraBulle.origine() : -1;
  if (origine < 0) { bulle.classList.remove('lemme-place'); saisie.style.top = ''; return; }
  const r = devicePixelRatio || 1, h = saisie.offsetHeight, H = innerHeight, marge = 10, bord = 4;
  const sous = (lemmePlace.bas - origine) / r + marge, dessus = (lemmePlace.haut - origine) / r - marge - h;
  const top = sous + h <= H - bord ? Math.max(bord, sous) : dessus >= bord ? dessus : H - h - bord;
  saisie.style.top = Math.round(top) + 'px';
  bulle.classList.add('lemme-place');
}
// le clavier monte ou descend, le champ grandit : on replace (deux fois, le clavier glisse)
function replacerSaisieLemme() {
  if (!bulle?.classList.contains('lemme')) return;
  requestAnimationFrame(placerSaisieLemme);
  setTimeout(placerSaisieLemme, 250);
}
addEventListener('resize', replacerSaisieLemme);
window.visualViewport?.addEventListener('resize', replacerSaisieLemme);
function quitterSaisieLemme() {
  bulle?.classList.remove('lemme', 'lemme-place');
  const saisie = bulle?.querySelector('.flora-bulle-saisie');
  if (saisie) saisie.style.top = '';
  if (boutonMode) boutonMode.disabled = false;
  lemmePlace = null;
  changerMode('dire');
}
// seulement depuis la pastille d'une application qui sait le faire (le paquet vient avec)
const lemmeDehorsPossible = o => !o.vu && !o.copie && !!o.paquet && !!o.texte;
function poserLemme(commentaire) {
  const a = lemmeAttendu;
  lemmeAttendu = null;
  const ecrit = lemmes.texteLemme(commentaire, a);
  if (!poserSeule(ecrit, Date.now(), { dehors: a })) { quitterSaisieLemme(); return; }
  // par-dessus l'écran : le fil se referme aussitôt, l'application revient devant et la
  // fleur s'allume au bout du passage (c'est elle, la réponse) ; le mot de Flora attend dans le fil
  const fermer = document.documentElement.classList.contains('pardessus') && window.FloraBulle?.fermer;
  if (fermer) { champ.blur(); setTimeout(() => window.FloraBulle.fermer(), 120); setTimeout(quitterSaisieLemme, 1500); }
  else quitterSaisieLemme();
  ajouter({ de: 'fleur', texte: ecrit });
  if (!seule) dispatchEvent(new CustomEvent('florilege-ecrits', { detail: { voler: false } }));
  synchroniserLemmes();
  ajouter({ de: 'flora', texte: a.precis
    ? '✿ Lemme posé. Sa fleur reste au bout du passage, et le lemme est dans Florilège, à cette heure-ci.'
    : '✿ Lemme posé. Cette application ne me dit pas où finit chaque mot : sa fleur se pose au bout du texte entouré.' });
}
// Ce que l'application doit retrouver dehors : les lemmes qui ne sont pas à la corbeille
export function synchroniserLemmes() {
  const pont = window.FloraBulle?.lemmes ? window.FloraBulle : window.Florilege?.lemmes ? window.Florilege : null;
  if (!pont) return;
  const jetes = corbeille.liens();
  try { pont.lemmes(JSON.stringify(lemmes.pourAndroid(lireEcrits().filter(e => !jetes.has(lemmes.idEcrit(e)))))); } catch (_) { /* rien */ }
}
// Une fleur touchée dehors (Liseuse.java) : le lemme, en petit
function montrerLemme(id) {
  const e = lireEcrits().find(x => lemmes.idEcrit(x) === id && x.dehors);
  if (!e || corbeille.liens().has(id)) {
    ajouter({ de: 'flora', texte: 'Ce lemme n\'est plus dans Florilège : sa fleur s\'en va.' });
    synchroniserLemmes();
    return;
  }
  const quand = new Date(e.t).toLocaleString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const c = e.dehors.citation, cit = c.length > 300 ? c.slice(0, 300) + '…' : c;
  ajouter({ de: 'choix', source: 'lemme-vu', etat: 'attente', idEcrit: id,
    texte: `✿ Ton lemme du ${quand} :\n\n${lemmes.commentaire(e.texte) || '(sans commentaire)'}\n\n> « ${cit} »`,
    choix: [['effacer', 'Effacer ce lemme']] });
}
ecouter('flora:choix', ({ id, source, cle } = {}) => {
  if (source !== 'lemme-vu' || cle !== 'effacer') return;
  const m = messages.find(x => x.id === id), e = m && lireEcrits().find(x => lemmes.idEcrit(x) === m.idEcrit);
  if (!e) return;
  corbeille.jeter([{ lien: m.idEcrit, titre: 'lemme, ' + (e.dehors?.titre || e.dehors?.hote || ''), t: e.t }]);
  synchroniserLemmes();
  ajouter({ de: 'flora', texte: 'Effacé : sa fleur s\'en va. « Ramène ce que j\'ai effacé » le ferait revenir.' });
  if (!seule) dispatchEvent(new CustomEvent('florilege-ecrits', { detail: { voler: false } }));
});

// Des fleurs écrites ailleurs (une IA, une page : « 🌸 Fleur · AAAA-MM-JJ HH:MM »,
// le texte, puis 🌸), prises au lasso de la pastille (fleurs.js) : Flora les nomme et
// propose de les planter chacune à son heure. Celles déjà plantées ne reviennent pas ;
// une fleur coupée par le lasso attend qu'on l'entoure entière. false : aucune.
// Plus par « qu'est-ce que tu vois ? » (Perig, 11 déc. : « on devrait les enrouler dans un
// lasso, ce serait plus simple et moins confus ») : lue en entier, une page de navigateur
// rend dans le désordre ce qui a défilé plus haut, et une fleur s'y était mêlée au reste.
function proposerFleurs(texte, ou = '') {
  const { fleurs, coupees } = fleursVues.fleursDans(texte);
  if (!fleurs.length && !coupees) return false;
  const neuves = fleursVues.nouvelles(fleurs, lireEcrits());
  const deja = fleurs.length - neuves.length, n = neuves.length;
  const reste = !coupees ? '' : (fleurs.length ? (coupees > 1 ? ` ${coupees} autres sont coupées` : ' Une autre est coupée') : (coupees > 1 ? ` Je vois ${coupees} fleurs${ou}, mais coupées` : ` Je vois une fleur${ou}, mais coupée`))
    + " par le lasso : entoure-la en entier, de « 🌸 Fleur » jusqu'au 🌸 de la fin.";
  if (!n) {
    const dit = deja > 1 ? `Les ${deja} fleurs que je vois${ou} sont déjà plantées.` : deja ? `La fleur que je vois${ou} est déjà plantée.` : '';
    ajouter({ de: 'flora', texte: (dit + reste).trim() });
    return true;
  }
  const liste = neuves.map(f => `- **${fleursVues.heure(f.t)}** ${fleursVues.debut(f)}`).join('\n');
  ajouter({
    de: 'choix', source: 'fleurs-vues', etat: 'attente', fleurs: neuves,
    texte: `Je vois ${n > 1 ? n + ' fleurs' : 'une fleur'}${ou}${deja ? ` (et ${deja} déjà plantée${deja > 1 ? 's' : ''})` : ''} :\n${liste}\n\n`
      + `Je ${n > 1 ? 'les' : 'la'} plante à ${n > 1 ? 'leur' : 'son'} heure ?${reste}`,
    choix: [['planter', 'Planter'], ['laisser', 'Laisser']],
  });
  return true;
}
function planterFleurs(liste) {
  const neuves = fleursVues.nouvelles(Array.isArray(liste) ? liste : [], lireEcrits());
  const plantees = neuves.filter(f => poserSeule(f.texte, f.t));
  if (!plantees.length) { if (!neuves.length) ajouter({ de: 'flora', texte: 'Elles sont déjà plantées.' }); return; }
  const ts = plantees.map(f => f.t).sort((a, b) => a - b);
  ajouter({ de: 'flora', texte: plantees.length > 1
    ? `Plantées : ${plantees.length} fleurs, de ${fleursVues.heure(ts[0])} à ${fleursVues.heure(ts.at(-1))}, chacune à son heure dans l'espace.`
    : `Plantée à ${fleursVues.heure(ts[0])}, dans l'espace.` });
  if (!seule) dispatchEvent(new CustomEvent('florilege-ecrits', { detail: { voler: true } }));
}
// YouTube (Perig, 11 déc.) : le titre d'une vidéo entouré au lasso de la pastille ; Flora
// cherche la vidéo, lit ses infos et sa transcription (youtube.js), les montre, et dit ce
// qu'elle vaut (le cerveau, avec la clé) : seulement là, on décide de la regarder.
const videosLues = new Map();   // carte de Flora → ce qui a été lu (la transcription reste ici, pas dans le fil)
const aCle = () => { try { return !!localStorage.getItem(CLES.cleIA) || /local/.test(localStorage.getItem(CLES.cerveau) || ''); } catch (_) { return false; } };
function regarderVideo(o, ou) {
  const id = youtube.idDe(o.url) || youtube.idDe(o.texte), titre = youtube.nettoyer(o.texte);
  if (!id && !titre) return false;
  const court = titre.length > 80 ? titre.slice(0, 79) + '…' : titre;
  ajouter({ de: 'flora', texte: id ? `Je regarde cette vidéo${ou} pour toi…` : `Je cherche « ${court} »${ou}, et je la regarde pour toi…` });
  ouvrir(true);
  youtube.regarder({ texte: o.texte, url: o.url }, chercher)
    .then(r => montrerVideo(r))
    .catch(() => ajouter({ de: 'flora', texte: 'Je n\'ai pas pu lire cette vidéo.' }));
  return true;
}
function montrerVideo(r) {
  if (r.erreur === 'pont') { ajouter({ de: 'flora', texte: 'Pour lire une vidéo YouTube, il me faut la nouvelle application : installe-la, puis entoure encore le titre.' }); return; }
  if (r.erreur === 'reseau') { ajouter({ de: 'flora', texte: `YouTube ne m'a pas répondu${r.statut ? ` (${r.statut})` : ''}. Hors ligne ? Réessaie dans un moment.` }); return; }
  if (r.erreur === 'titre') { ajouter({ de: 'flora', texte: 'Je ne vois pas de titre dans ton lasso : entoure le titre de la vidéo.' }); return; }
  if (r.erreur === 'introuvable') {
    const proches = (r.proches || []).map(p => `- [${p.titre.replace(/[[\]]/g, '')}](${youtube.urlVideo(p.id)})${p.chaine ? ' — ' + p.chaine : ''}`).join('\n');
    ajouter({ de: 'flora', texte: `Je ne retrouve pas de vidéo qui porte ce titre (« ${r.titre} »).` + (proches ? `\n\nLes plus proches :\n${proches}` : '') });
    return;
  }
  // ce qui a été tenté, en petit : de quoi corriger la page sans console
  const essais = r.essais?.length ? `\n\n(Essais : ${r.essais.join(' · ')}.)` : '';
  if (r.erreur || !r.video) { ajouter({ de: 'flora', texte: 'YouTube ne me donne pas cette vidéo (privée, retirée, ou réservée ?).' + essais }); return; }
  const v = r.video, url = youtube.urlVideo(v.id);
  const infos = [v.chaine, youtube.dureeLisible(v.secondes), v.vues ? v.vues.toLocaleString('fr-CA') + ' vues' : (r.trouvee?.vues || ''), v.direct ? 'en direct' : '']
    .filter(Boolean).join(' · ');
  const nMots = r.segments.reduce((n, s) => n + s.texte.split(/\s+/).length, 0);
  // Sans transcription, Flora ne dit pas ce que vaut la vidéo : elle l'inventerait (Perig,
  // 11 déc. : « un résumé fictif sur autre chose qui avait l'air vrai »).
  const lue = r.segments.length > 0, cle = aCle(), juge = lue && cle;
  const lu = lue
    ? `Transcription : ${nMots.toLocaleString('fr-CA')} mots${r.piste?.auto ? ', automatique' : ''}${r.piste?.langue ? ' (' + r.piste.langue + ')' : ''}.`
      + (cle ? '' : '\n\nAvec une clé (⋯ › Outils), je te dirais ce qu\'elle vaut ; en attendant, la transcription est là.')
    : 'Pas de transcription : je ne te dis pas ce qu\'elle vaut, je l\'inventerais.' + essais;
  const m = ajouter({
    de: 'choix', source: 'youtube', etat: 'attente', garde: ['transcription', 'description', 'planter'], juge,
    video: { id: v.id, titre: v.titre, chaine: v.chaine, secondes: v.secondes },
    texte: `▶ **[${v.titre.replace(/[[\]]/g, '')}](${url})**\n${infos}\n\n${lu}`,
    choix: [['regarder', 'Regarder'], ...(lue ? [['transcription', 'La transcription']] : v.description ? [['description', 'La description']] : []),
      ['planter', 'Planter'], ['laisser', 'Laisser']],
  });
  videosLues.set(m.id, r);
  ouvrir(true);
  // Flora la lit comme une page qu'on regarde, puis dit ce qu'elle vaut
  const page = { titre: v.titre, app: 'YouTube', url, texte: youtube.pourFlora(r) };
  try { localStorage.setItem('florilege-flora-ecran', JSON.stringify({ ...page, quand: Date.now() })); } catch (_) { /* trop grand */ }
  emettre('flora:ecran', page);
  if (juge) emettre('flora:dire', { texte: youtube.consigne(v.titre) });
}
ecouter('flora:choix', ({ id, source, cle } = {}) => {
  if (source !== 'youtube') return;
  const m = messages.find(x => x.id === id), v = m?.video;
  if (!v) return;
  const url = youtube.urlVideo(v.id);
  if (cle === 'regarder') {   // l'application de YouTube (la bulle ouvre les autres sites hors d'elle)
    const a = document.createElement('a'); a.href = url; a.rel = 'noopener'; document.body.append(a); a.click(); a.remove();
  } else if (cle === 'transcription' || cle === 'description') {
    const r = videosLues.get(id), texte = cle === 'description'
      ? (r?.video?.description ? 'Description de la vidéo (pas sa transcription) :\n' + r.video.description : '')
      : r?.segments?.length ? youtube.texteTranscription(r.segments) : '';
    if (texte) ajouter({ de: 'page', texte, titre: v.titre, app: 'YouTube' });
    else ajouter({ de: 'flora', texte: 'Je ne l\'ai plus sous la main : entoure encore le titre.' });
  } else if (cle === 'planter') {   // avec ce que Flora en a dit (lue, juste après) : souvent, tout ce que la vidéo vaut
    const k = messages.indexOf(m);
    const dit = !m.juge ? '' : messages.slice(k + 1).find(x => x.de === 'flora' && x.quand - m.quand < 3 * 60000)?.texte || '';
    planter(`▶ ${v.titre}${v.chaine ? ' — ' + v.chaine : ''}${v.secondes ? ' (' + youtube.dureeLisible(v.secondes) + ')' : ''}\n${url}`
      + (dit ? `\n\nFlora : ${dit}` : ''), Date.now());
  }
});
ecouter('flora:choix', ({ id, source, cle } = {}) => {
  if (source !== 'fleurs-vues' || cle !== 'planter') return;
  const m = messages.find(x => x.id === id);
  if (m) planterFleurs(m.fleurs);
});

// Le fil a pu grandir ailleurs (la bulle seule et la carte le partagent).
function relireFil() {
  const l = lire(CLE_FIL, []);
  if (!Array.isArray(l) || JSON.stringify(l) === JSON.stringify(messages)) return;
  messages = l; peindreTout(); descendre();
}

function initSaisie() {
  brancherSelection();
  brancherCopieLongue();
  // la saisie : 💬 dit à Flora ; ✎ laisse florilege.js poser le texte, après
  // l'avoir montré dans le fil comme une fleur
  boutonMode.addEventListener('click', () => { changerMode(mode === 'poser' ? 'dire' : 'poser'); champ.focus(); });
  document.getElementById('poser').addEventListener('click', e => {
    if (mode === 'dire') { e.stopImmediatePropagation(); dire(); return; }
    const texte = champ.value.trim();
    if (!texte) { champ.focus(); return; }
    if (seule) { if (poserSeule(texte)) { ajouter({ de: 'fleur', texte }); champ.value = ''; ajusterChamp(); } return; }
    ajouter({ de: 'fleur', texte });
    setTimeout(ajusterChamp, 0);
  }, true);
  champ.addEventListener('input', ajusterChamp);
  champ.addEventListener('keydown', e => {
    if (mode === 'dire' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); dire(); }
  });

  // ce que disent les autres parties
  ecouter('flora:message', m => {
    if (!m.systeme) cerveauVu = true;
    // la bulle montre déjà ce que la personne a écrit : pas de double
    if (m.de === 'personne') {
      const der = [...messages].reverse().find(x => x.de === 'personne');
      if (der && der.texte === m.texte) return;
    }
    // ce que personne n'a demandé (des sessions qui ont répondu) : une nouvelle, pas un mot dans le fil
    if (m.nouvelle && m.de !== 'personne') { mettreDeCote({ id: m.id, de: 'flora', texte: m.texte, quand: m.quand }, String(m.nouvelle)); return; }
    if (m.de === 'note') { ajouter({ id: m.id, de: 'note', texte: m.texte, quand: m.quand }); return; }
    // les réponses qu'elle propose se touchent (flora-cerveau.js, CHOIX)
    if (m.de !== 'personne' && Array.isArray(m.reponses) && m.reponses.length) {
      ajouter({ id: m.id, de: 'choix', texte: m.texte, quand: m.quand, source: 'reponse', etat: 'attente',
        choix: m.reponses.map((r, k) => ['reponse:' + k, String(r)]) });
      nouveauDeFlora(m.texte, m.id);
      return;
    }
    ajouter({ id: m.id, de: m.de === 'personne' ? 'personne' : 'flora', texte: m.texte, quand: m.quand });
    if (m.de !== 'personne') nouveauDeFlora(m.texte);
  });
  ecouter('flora:etat', ({ etat }) => { cerveauVu = true; montrerEtat(etat); });
  ecouter('flora:proposition', p => {
    cerveauVu = true;
    if (!p || !p.id || messages.some(x => x.de === 'proposition' && x.id === p.id)) return;
    if (p.nouvelle) {   // l'événement d'agenda qui vient d'arriver : une nouvelle, chacune à part
      mettreDeCote({ id: p.id, de: 'proposition', texte: p.resume || p.action || 'Une proposition', etat: 'attente', action: p.action || '' }, p.id);
      return;
    }
    // libre : la personne a dit de ne plus demander pour ce geste (flora-confiance.js) ; il est déjà en route
    ajouter({ id: p.id, de: 'proposition', texte: p.resume || p.action || 'Une proposition', etat: p.libre ? 'acceptee' : 'attente', action: p.action || '', ...(p.vue ? { vue: true } : {}) });
    nouveauDeFlora(p.resume || 'Une proposition');
    if (p.libre && !seule && (p.vue || VUE.has(p.action))) ouvrir(false);
  });
  // « oui », « non », écrits plutôt que touchés (flora-cerveau.js)
  ecouter('flora:repondue', ({ id, choix } = {}) => {
    const m = changerProposition(id, { etat: choix === 'accepte' ? 'acceptee' : 'refusee' });
    if (choix === 'accepte' && !seule && m && (m.vue || VUE.has(m.action))) ouvrir(false);
  });
  ecouter('flora:extraits-partis', ({ ids = [] } = {}) => {
    let change = false;
    for (const m of messages) if (m.de === 'extrait' && ids.includes(m.id) && !m.parti) { m.parti = true; change = true; }
    if (!change) return;
    ecrire(CLE_FIL, messages);
    for (const li of fil.querySelectorAll('li.extrait')) {
      const m = messages.find(x => x.id === li.dataset.id);
      if (m?.parti) { li.replaceChildren(); peindreExtrait(li, m); }
    }
  });
  // la fleur acceptée : la bulle la plante elle-même, avec ou sans espace (l'espace,
  // flora-scene.js, fait les autres actions) ; « pres » d'une carte : une minute après elle,
  // donc juste en dessous (le passé est en haut)
  ecouter('flora:executer', ({ id, action, args = {} } = {}) => {
    if (action !== 'poserFleur') return;
    let t = args.t;
    if (!Number.isFinite(t) && args.pres) { const v = laScene()?.spica?.(args.pres); if (v && Number.isFinite(v.t)) t = v.t + 60e3; }
    const ok = planter(args.texte, t);
    emettre('flora:fait', { id, ok, message: ok ? (seule ? 'La carte la reprendra.' : '') : 'Impossible de la garder dans le téléphone.' });
  });
  ecouter('flora:fait', ({ id, ok, message }) => {
    changerProposition(id, { etat: ok ? 'faite' : 'ratee', suite: message || '' });
  });
}

// Un mot de Flora, bulle fermée : un non-lu de plus, et un aperçu à côté de la tête.
// Une carte qui change (la lecture du passé récent, ses noms) ne compte qu'une fois
// jusqu'à ce qu'on ouvre (Perig, 12 déc. : « Il faut un "1" qui indique qu'elle a fait
// quelque chose ou dit quelque chose, par exemple quand elle écrit au sujet de ces groupements »).
function nouveauDeFlora(texte, id = null) {
  if (seule ? !document.hidden : ouverte()) return;
  if (!id || !nonlusVus.has(id)) compterNonlus((lire(CLE_NONLUS, 0) | 0) + 1);
  if (id) nonlusVus.add(id);
  montrerReplie(texte);
}
const premiereLigne = texte => String(texte || '').replace(/[*_`]/g, '').split('\n').find(l => l.trim()) || '';

// Préparer une adresse à poser au présent, sans écraser ce qu'on écrit.

// Ce que l'assistant du téléphone a vu à l'écran (Florilège choisi comme
// assistant, AssistantSession dans l'APK) : Flora le dit, et prépare l'adresse
// à poser au présent ; un toucher la plante dans la carte.
function recevoirEcran() {
  let o = null;
  try { o = JSON.parse(window.FloraBulle?.prendreEcran?.() || 'null'); } catch (_) { return; }
  if (!o) { capturesEnNouvelles(); return; }
  if (o.saisie) { recevoirSaisie(o); return; }
  if (o.copie) { recevoirCopie(o); return; }
  if (o.lemmeVu) { montrerLemme(o.lemmeVu); return; }
  if (o.lasso) { recevoirLasso(o); return; }
  if (o.captureVoir) { montrerCapture(String(o.captureVoir)); capturesEnNouvelles(); return; }
  const quoi = o.titre ? `« ${o.titre} »` + (o.app ? ` dans ${o.app}` : '') : (o.app || 'une page');
  if (o.url) ajouter({ de: 'adresse', intro: 'Tu regardais' + (o.app ? ' dans ' + o.app : ''), url: o.url, titre: o.titre, texte: o.url });
  else ajouter({ de: 'flora', texte: `Tu regardais ${quoi}, mais l'application ne m'a pas donné d'adresse.` });
  // tout le texte de l'écran : gardé par le cerveau comme contexte du prochain échange
  // gardé aussi dans le téléphone, pour le cerveau de n'importe quelle fenêtre
  try { localStorage.setItem('florilege-flora-ecran', JSON.stringify({ url: o.url, titre: o.titre, app: o.app, texte: o.texte, quand: Date.now() })); } catch (_) { /* trop grand */ }
  emettre('flora:ecran', { url: o.url, titre: o.titre, app: o.app, texte: o.texte });
  if (o.texte) {
    ajouter({ de: 'page', texte: o.texte, titre: o.titre, app: o.app });
    ajouter({ de: 'note', texte: 'Touche la page pour la lire en entier ; demande-moi de la résumer ou de l\'expliquer.' });
  }
  if (o.url) {
    vuDansPressePapiers(o.url);   // la même adresse ne sera pas reproposée par le presse-papiers
  }
}

// ─── Lier dès la capture (capture-liens.js, capture-fond.js) ───────────────
// Une vidéo gardée dans TikTok en glissant la pastille sur Partager (GardeTikTok.java) : la
// comparaison tourne en arrière-plan, et la pastille dit en une petite bulle ce qu'elle a trouvé
// (Perig, 20 déc. : le fil ouvert par-dessus « a complètement paralysé l'utilisation de TikTok »).
// La bulle touchée ouvre le fil sur cette vidéo seule : « Gardée », une case pour un mot au verso
// (Perig : « le bon moment pour un commentaire au verso »), et les liens proposés, Lier / Non /
// Plus tard. Une proposition jamais vue va dans les nouvelles. Un mot au verso relance la
// recherche par analogie avec lui (la recherche par le contenu ne change pas).
function montrerCapture(idv) {
  const c = capture.lireCaptures().find(x => x.idv === idv);
  if (!c) return;
  bulle?.classList.add('garde');
  const id = direChoix({ texte: `Gardée${c.auteur ? ' : @' + c.auteur : ''}.` + (c.mot ? `\n*Au verso : ${c.mot}*` : ''),
    choix: [['verso', 'Au verso']], champ: 'Un mot pour son verso…', source: 'garde', annonce: false, plie: false });
  capture.changerCapture(idv, { carte: id });
  for (const p of capture.lirePropositions().filter(p => p.idv === idv && (p.etat === 'attente' || p.etat === 'montree'))) montrerProposition(p);
}
function montrerProposition(p, nouvelle = false) {
  const carte = { texte: captureFond.phraseDe(p), choix: [['lier', 'Lier'], ['non', 'Non'], ...(nouvelle ? [] : [['plus', 'Plus tard']])],
    source: 'garde-lien', annonce: false, plie: false };
  if (/maillage de \d+/.test(carte.texte)) carte.choix[0] = ['lier', 'Prolonger le maillage'];
  const id = nouvelle ? direChoix({ ...carte, nouvelle: 'capture:' + p.id }) : direChoix(carte);
  capture.changerProposition(p.id, { etat: 'montree', carte: id });
}
// à chaque ouverture : les propositions faites en arrière-plan et jamais vues vont dans les nouvelles
function capturesEnNouvelles() {
  for (const p of capture.lirePropositions().filter(p => p.etat === 'attente')) montrerProposition(p, true);
}
const noteGarde = texte => direChoix({ texte, source: 'garde-note', annonce: false, plie: false });

ecouter('flora:choix', ({ id, source, cle, mot } = {}) => {
  if (source === 'garde') {
    const c = capture.lireCaptures().find(x => x.carte === id);
    if (!c || !mot) return;
    capture.versoEnAttente(c.idv, mot);
    capture.changerCapture(c.idv, { mot: [c.mot, mot].filter(Boolean).join('\n') });
    noteGarde('Au verso. Je cherche aussi ce qui ressemble à ton mot.');
    captureFond.comparerIci(c.idv)
      .then(ps => { if (!ps.length) noteGarde('Rien ne ressort nettement de ta série, par ton mot.'); for (const p of ps) montrerProposition(p); })
      .catch(e => noteGarde(String(e?.message || e).slice(0, 160)));
    return;
  }
  if (source !== 'garde-lien') return;
  const p = capture.lirePropositions().find(x => x.carte === id);
  if (!p) return;
  if (cle === 'lier') {
    capture.lierEnAttente(p.idv, p.vers);
    capture.changerProposition(p.id, { etat: 'liee' });
    noteGarde('Liées. Le lien se posera dans l\'espace au retour dans Florilège.');
  } else if (cle === 'non') {
    const c = capture.lireCaptures().find(x => x.idv === p.idv);
    capture.changerCapture(p.idv, { refusees: [...new Set([...(c?.refusees || []), p.vers])] });
    capture.changerProposition(p.id, { etat: 'non' });
  } else if (cle === 'plus') montrerProposition(p, true);
});

// Le sommaire d'une session (Perig, 12 déc. : « rendre les fenêtres lisibles ») : sur une page
// de conversation d'IA, ce qu'on entoure peut devenir ce que montre sa carte. C'est Perig qui
// demande le sommaire à l'IA (« où on en était, où on s'en va ») ; Florilège n'en écrit aucun.
// Depuis le 14 déc., c'est un geste de la carte du passage (« Sommaire de la session »), plus une question.
function poserSommaireDe(o) {
  const r = sessionsAilleurs.poserSommaire(o.url, o.titre || '', o.texte);
  if (!r) { ajouter({ de: 'flora', texte: 'Je ne reconnais pas cette adresse comme une conversation.' }); return; }
  if (corbeille.liens().has('session:' + r.cle)) corbeille.ramener(['session:' + r.cle]);   // effacée : elle revient
  ajouter({ de: 'flora', texte: `C'est noté : la carte de ${r.service}${r.titre ? ` « ${r.titre} »` : ''} montre ce sommaire${seule ? ' (l\'espace la reprendra)' : ''}. Un prochain le remplacera ; celui-ci restera au dos.` });
  emettre('flora:sommaire', { cle: r.cle });
}

// La pastille posée sur une zone de saisie (Perig, 12 déc. : « si on déplace la pastille dans la
// zone de saisie Flora propose différentes choses qu'elle pourrait écrire à ma place »).
// Pour l'instant, une seule chose ; la liste est faite pour grandir.
// texte : une phrase, ou une fonction qui la fait ; si : le choix n'est proposé que quand elle dit oui.
export const A_ECRIRE = [
  { cle: 'sommaire', mot: 'Demander un sommaire', texte: 'Fais-moi un sommaire court de cette conversation (150 mots au plus) : où on en était, où on s\'en va. Sans préambule.', ia: true },
  // le bouquet ouvert (bouquet.js) : rien n'est envoyé, il reste ouvert jusqu'à Vider
  { cle: 'bouquet', mot: 'Coller le bouquet', texte: () => bouquet.texteCollable(bouquet.lire()), si: () => !bouquet.estVide(bouquet.lire()) },
  // les DOI (doi.js) : le champ est retenu, le premier s'y colle, les autres suivront d'eux-mêmes
  { cle: 'doi', mot: 'Coller les DOI ici', geste: () => doi.geste('ici'), si: () => doi.attend() },
];
function recevoirSaisie(o) {
  const ia = !!(o.url && sessionsAilleurs.serviceDe(o.url));
  const choix = A_ECRIRE.filter(x => (ia || !x.ia) && (!x.si || x.si())).map(x => [x.cle, x.mot]);
  if (!choix.length) { ajouter({ de: 'flora', texte: `Je vois où écrire${o.app ? ` dans ${o.app}` : ''}, mais je n'ai encore rien à y proposer ici.` }); return; }
  ajouter({ de: 'choix', source: 'saisie', etat: 'attente', saisie: { app: o.app || '', url: o.url || '' },
    texte: `Tu m'as posée sur la zone de saisie${o.app ? ` de ${o.app}` : ''}. J'y écris :`, choix: [...choix, ['rien', 'Rien']] });
}
// La pastille lâchée sur le bouton Copier d'un message (Perig, 12 déc. : le lasso n'attrape pas ce
// qui dépasse l'écran) : l'application a touché le bouton ; le message entier est dans le
// presse-papiers, lisible quand le fil a le focus. Puis comme un lasso : sommaire, fleurs, texte.
function recevoirCopie(o, deja = false) {
  let texte = null;
  try { texte = window.FloraBulle?.pressePapiers?.(); } catch (_) { texte = null; }
  if (!texte && !deja) {
    let fait = false;
    const encore = () => { if (fait) return; fait = true; recevoirCopie(o, true); };
    addEventListener('flora-focus', encore, { once: true });
    setTimeout(encore, 2500);
    return;
  }
  if (!texte) { ajouter({ de: 'flora', texte: `J'ai touché le bouton Copier${o.app ? ` dans ${o.app}` : ''}, mais rien n'est arrivé dans le presse-papiers.` }); return; }
  const url = texte.match(/https?:\/\/[^\s<>"']+/)?.[0]?.replace(/[.,;:!?)\]»]+$/, '');
  if (url) vuDansPressePapiers(url);   // pas reproposée comme une adresse copiée
  recevoirLasso({ ...o, lasso: true, copie: true, texte });
}
ecouter('flora:choix', ({ source, cle } = {}) => {
  if (source !== 'saisie' || cle === 'rien') return;
  const x = A_ECRIRE.find(y => y.cle === cle);
  if (!x) return;
  if (x.geste) { x.geste(); return; }
  const texte = typeof x.texte === 'function' ? x.texte() : x.texte;
  if (!texte) { ajouter({ de: 'flora', texte: 'Le bouquet est vide : je n\'ai rien à écrire.' }); return; }
  let ok = false;
  try { ok = !!window.FloraBulle?.ecrireIci?.(texte); } catch (_) { /* rien */ }
  if (!ok) {
    try { navigator.clipboard?.writeText(texte); } catch (_) { /* rien */ }
    ajouter({ de: 'flora', texte: x.cle === 'bouquet' ? 'Je n\'ai pas pu écrire là : le bouquet est copié, colle-le.' : 'Je n\'ai pas pu écrire là : la phrase est copiée, colle-la.' });
  }
});

// Des DOI reçus d'un seul coup (doi.js) : dits, partagés, copiés, pris par la pastille. Une liste
// est gardée sans demander ; false : ce n'en est pas une, ou l'application ne sait pas les garder.
export function recevoirDois(texte, { force = false } = {}) {
  if (!force && !(doi.possible() && doi.estListe(texte))) return false;
  const l = doi.dans(texte);
  if (!l.length) return false;
  const r = doi.garder(l), cle = clePresseDois(l);
  if (!r && !force) return false;   // pas gardée : ce texte suit son chemin ordinaire, rien n'est perdu
  // la même liste arrive souvent par deux portes à la fois (la pastille sur Copier, et le
  // presse-papiers qu'on lit en s'ouvrant) : dite une fois
  const echo = !force && !r.ajoutes && cle === doisRecus.cle && Date.now() - doisRecus.t < 30000;
  doisRecus = { cle, t: Date.now() };
  vuDansPressePapiers(cle);
  if (!echo) { if (r?.pause) direChoix({ texte: doi.direRecus(r), choix: doi.choixArret(r), source: 'doi', annonce: false }); else ajouter({ de: 'flora', texte: doi.direRecus(r) }); }
  return true;
}
let doisRecus = { cle: '', t: 0 };
const clePresseDois = l => 'doi:' + l.join(' ').slice(0, 400);
// vient-on de parler des DOI ? « il en reste combien ? » se comprend alors sans les nommer
function parleDesDois() {
  const m = [...messages].reverse().find(x => x.de === 'flora' || x.de === 'choix' || x.de === 'proposition');
  return !!m && doi.nomme(m.texte) && Date.now() - (m.quand || 0) < 10 * 60000;
}
function parlerDois(texte) {
  if (doi.estListe(texte)) return recevoirDois(texte, { force: true });
  // l'arrêter d'abord, dans n'importe quels mots : ce qui se colle prend les cases où l'on voudrait le dire
  if (doi.possible() && (doi.veutArreter(texte) || doi.parleDeColler(texte))) {
    const r = doi.geste('etat');
    if (doi.veutArreter(texte) && (doi.colle(r) || r?.collait || (r?.attente.length && parleDesDois()))) { arreterDois(); return true; }
    if (doi.colle(r)) { direChoix({ texte: doi.direEnCours(r), choix: [['pause', 'Arrêter']], source: 'doi', annonce: false }); return true; }
  }
  const c = doi.comprendre(texte, { suite: parleDesDois() });
  if (!c) return false;
  if (c.geste === 'ajouter') return doi.possible() && recevoirDois(c.arg.join('\n'), { force: true });
  if (c.geste === 'un') { ajouter({ de: 'flora', texte: doi.direUn(doi.geste('etat'), c.arg) }); return true; }
  if (c.geste === 'vider') {   // ce qui n'est pas encore collé serait perdu : elle demande
    const r = doi.geste('etat'), a = r?.attente.length || 0;
    if (a) { direChoix({ texte: `${a > 1 ? `${a} DOI ne sont pas encore collés` : 'Un DOI n\'est pas encore collé'}. Je jette tout ?`, choix: [['vider', 'Tout jeter'], ['etat', 'Les garder']], source: 'doi', annonce: false }); return true; }
  }
  if (c.geste === 'garder') {   // « garde les DOI » : ceux du presse-papiers, sinon de ce que je viens de lire
    let presse = '';
    try { presse = window.FloraBulle?.pressePapiers?.() || ''; } catch (_) { /* rien */ }
    const lu = lire('florilege-flora-ecran', {})?.texte || '';
    if (!recevoirDois(presse, { force: true }) && !recevoirDois(lu, { force: true })) ajouter({ de: 'flora', texte: 'Je ne vois pas de DOI à garder. Copie la liste, puis redis-le-moi.' });
    return true;
  }
  if (c.geste === 'pause') { arreterDois(); return true; }
  const r = doi.geste(c.geste, c.arg);
  if (c.geste === 'vider' && r) ajouter({ de: 'flora', texte: 'C\'est fait : je n\'ai plus aucun DOI.' });
  else if (c.geste === 'site') ajouter({ de: 'flora', texte: doi.direSite(r) });
  else montrerDois(r, c.arg === 'tous');
  return true;
}
const montrerDois = (r, tous = false) => direChoix({ texte: doi.direEtat(r, tous), choix: doi.choixEtat(r), source: 'doi', annonce: false });
function arreterDois() { doi.geste('pause'); const r = doi.geste('etat'); direChoix({ texte: doi.direArret(r), choix: doi.choixArret(r), source: 'doi', annonce: false }); }   // relue : dite arrêtée quand elle l'est
ecouter('flora:choix', ({ source, cle } = {}) => {
  if (source !== 'doi') return;
  if (cle === 'pause') arreterDois();
  else if (cle === 'version') direTexte('Y a-t-il une nouvelle version ?');
  else if (cle === 'vider') { const r = doi.geste('vider'); ajouter({ de: 'flora', texte: r && !r.attente.length ? 'C\'est fait : je n\'ai plus aucun DOI.' : 'Je n\'ai pas réussi à les jeter.' }); }
  else montrerDois(doi.geste(cle));
});
// À chaque ouverture : une application qui recolle sans fin est arrêtée sur-le-champ ; et tant qu'elle colle,
// Arrêter est là, à toucher, sans rien avoir à écrire.
export function surveillerDois() {
  const r = doi.possible() ? doi.geste('etat') : null;
  if (!r) return;
  if (r.collait) direChoix({ texte: doi.direAncienne(r), choix: doi.choixEtat(r), source: 'doi', annonce: false });
  else if (doi.colle(r) && r.colles.length && !messages.slice(-6).some(m => m.de === 'choix' && m.source === 'doi' && m.etat === 'attente' && m.choix.some(c => c[0] === 'pause')))
    direChoix({ texte: doi.direEnCours(r), choix: [['pause', 'Arrêter']], source: 'doi', annonce: false });
}

// Ce que Flora a lu dans le lasso de sa pastille (Pastille.java, Liseuse.java) : une seule carte
// (Perig, 14 déc. : « il y a plusieurs fonctionnalités qui se disputent mon attention »), et le
// contexte du prochain échange, posé. Rien d'autre ne part seul : voir peindrePassage.
function recevoirLasso(o) {
  const chez = o.app ? ` (${o.app})` : '';
  if (o.sansAcces) {
    ajouter({ de: 'flora', texte: "Pour lire ce que tu entoures ou ce que tu regardes, j'ai besoin d'une permission, une seule fois : Réglages › Accessibilité › Applications installées › « Flora (lasso) ». Si c'est grisé : Réglages › Applications › Florilège › ⋮ › Autoriser les paramètres restreints. Puis recommence." });
    return;
  }
  // des caractères invisibles seulement : comme rien
  if (o.texte && !o.texte.replace(/[\s\u200b-\u200f\u2028\u2029\u2060\ufeff\u00ad]/g, '')) o.texte = '';
  if (!o.texte) {
    // ce que l'application a vu (les fenêtres, les nœuds), en petit : de quoi réparer sans console
    const essais = o.essais ? `\n\n(Ce que j'ai vu : ${o.essais}.)` : '';
    ajouter({ de: 'flora', texte: (o.vu
      ? `Je ne vois rien de lisible à l'écran${chez} : des images, ou une application qui me le cache.`
      : `Je n'ai rien pu lire dans ton lasso${chez} : une image, ou une zone que l'application me cache. Si c'est du texte, recommence ; s'il dépasse l'écran, lâche-moi sur le bouton Copier du message.`) + essais });
    return;
  }
  const ou = o.app ? ` dans ${o.app}` : '';
  const garderEcran = () => {
    try { localStorage.setItem('florilege-flora-ecran', JSON.stringify({ url: o.url, titre: o.titre, app: o.app, texte: o.texte, quand: Date.now() })); } catch (_) { /* trop grand */ }
    emettre('flora:ecran', { url: o.url, titre: o.titre, app: o.app, texte: o.texte });
  };
  if (!o.vu && recevoirDois(o.texte)) return;   // une liste de DOI : gardée, c'est toute la réponse
  // des fleurs marquées, prises au lasso : les planter, plutôt que dire le passage (c'est déjà une seule carte)
  if (!o.vu && proposerFleurs(o.texte, ou)) { garderEcran(); return; }
  ajouter({ de: 'passage', etat: 'attente', texte: o.texte, titre: o.titre || '', app: o.app || '', url: o.url || '', vu: !!o.vu, copie: !!o.copie,
    ...(o.surligneur ? { surligne: true } : {}), ...(o.sansFeutre ? { sansFeutre: String(o.sansFeutre) } : {}),
    ...(lemmeDehorsPossible(o) ? { lasso: { passage: o.passage, paquet: o.paquet, app: o.app || '', url: o.url || '', titre: o.titre || '', texte: o.texte.slice(-4000) } } : {}) });
  garderEcran();
  // « qu'est-ce que tu vois ? » : ce qu'on demande, c'est un résumé (le cerveau, sans clé, se tait)
  if (o.vu) emettre('flora:dire', { texte: "Résume en trois ou quatre phrases ce que je regarde à l'écran, puis dis en une phrase ce qui pourrait m'y intéresser. Réponds en français." });
  if (o.url) vuDansPressePapiers(o.url);   // cette adresse ne sera pas reproposée comme une adresse copiée
}

// La carte d'un lasso : le passage replié en deux lignes (le toucher le déplie), puis une rangée
// courte : ✿ Lemme (dehors, si la nouvelle application envoie le paquet), Demander, Planter (le
// passage, avec sa source), ⋯. Derrière ⋯ : Ce qui résonne (plus de pastilles autour de Flora sans
// demande), Ce que vaut la vidéo, Planter la page (l'adresse), Copier. Quand la page s'y prête (une
// conversation d'IA reconnue, YouTube), le geste qui lui va passe en tête de la rangée.
const MOTS_PASSAGE = { lemme: '✿ Lemme', demander: 'Demander', planter: 'Planter', resonance: 'Ce qui résonne', sommaire: 'Sommaire de la session',
  video: 'Ce que vaut la vidéo', page: 'Planter la page', copier: 'Copier' };
const contexteIA = m => !m.vu && !!m.url && m.texte.length >= 40 && !!sessionsAilleurs.reconnaitre(m.url);
// 'tete' : la page dit que c'est une vidéo ; 'plus' : un titre court, peut-être celui d'une vidéo
const contexteVideo = m => m.vu ? '' : youtube.estYouTube({ app: m.app, url: m.url, texte: m.texte }) ? 'tete' : m.texte.length <= 300 ? 'plus' : '';
function gestesPassage(m) {
  const ia = contexteIA(m), video = contexteVideo(m), faits = m.faits || [];
  const rangee = [ia && 'sommaire', video === 'tete' && 'video', m.lasso && 'lemme', 'demander', !m.vu && 'planter'];
  const plus = ['resonance', video === 'plus' && 'video', m.url && 'page', 'copier'];
  return { rangee: rangee.filter(c => c && !faits.includes(c)), plus: plus.filter(c => c && !faits.includes(c)) };
}
// Le passage en bref : son début et sa fin, la fin en entier (Perig, 14 déc. : « je ne sais pas
// exactement ce qui est sélectionné, parce que le dialogue de Flora coupe l'extrait avec des points
// de suspension »). La coupure tombe au milieu, jamais à la fin ; le toucher déplie le tout.
export function boutsDuPassage(texte, debut = 60, fin = 110) {
  const t = String(texte || '').replace(/\s+/g, ' ').trim();
  if (t.length <= debut + fin + 20) return t;
  let d = t.slice(0, debut); const k = d.lastIndexOf(' '); if (k > debut / 2) d = d.slice(0, k);
  let f = t.slice(-fin); const j = f.indexOf(' '); if (j >= 0 && j < fin / 2) f = f.slice(j + 1);
  return `${d} … ${f}`;
}
function peindrePassage(li, m) {
  li.replaceChildren();
  li.classList.add('flora');
  li.dataset.etat = 'attente';
  const n = m.texte.length.toLocaleString('fr-CA'), chez = m.app ? ` (${m.app})` : '', lu = m.copie ? 'dans le message copié' : 'dans ton lasso';
  const tete = document.createElement('div'); tete.className = 'flora-adresse-tete';
  tete.textContent = m.vu ? `Je vois${m.titre ? ` « ${m.titre} »` : ''}${m.app ? ` dans ${m.app}` : ''} : ${n} caractères`
    : m.surligne ? (m.texte.length <= 800 ? `Voici ce que tu as surligné${chez} :` : `Tu as surligné ${n} caractères${chez} :`)
    : m.texte.length <= 800 ? `Voici ce que j'ai lu ${lu}${chez} :` : `J'ai lu ${n} caractères ${lu}${chez} :`;
  const corps = document.createElement('div'); corps.className = 'flora-passage-texte' + (m.deplie ? ' deplie' : '');
  const montrer = () => { corps.textContent = m.deplie || m.vu ? m.texte : boutsDuPassage(m.texte); };
  montrer();
  corps.addEventListener('click', e => { e.stopPropagation(); m.deplie = !m.deplie; corps.classList.toggle('deplie', m.deplie); montrer(); ecrire(CLE_FIL, messages); });
  li.append(tete, corps);
  // le lasso a pris la main alors qu'on voulait peut-être le surligneur : pourquoi, en petit (sans console)
  if (m.sansFeutre) { const n = document.createElement('div'); n.className = 'flora-passage-note'; n.textContent = `(Sans surligneur : ${m.sansFeutre}.)`; li.append(n); }
  const g = gestesPassage(m);
  const rang = (liste, plus) => {
    const c = document.createElement('div'); c.className = 'flora-proposition-choix flora-lasso-choix' + (plus ? ' plus' : '');
    for (const cle of liste) {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.choix = cle; b.textContent = MOTS_PASSAGE[cle];
      b.addEventListener('click', e => { e.stopPropagation(); traiterPassage(m.id, cle); });
      c.append(b);
    }
    return c;
  };
  const premiere = rang(g.rangee, false);
  if (!m.plus && g.plus.length) {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.choix = 'plus'; b.textContent = '⋯'; b.title = 'D\'autres choses à faire';
    b.addEventListener('click', e => { e.stopPropagation(); m.plus = true; ecrire(CLE_FIL, messages); peindrePassage(li, m); descendre(); });
    premiere.append(b);
  }
  li.append(premiere);
  if (m.plus && g.plus.length) li.append(rang(g.plus, true));
  const court = m.texte.replace(/\s+/g, ' ').trim();
  plier(li, m, `${m.vu ? 'Je vois' : 'Passage'} : « ${m.vu ? (court.length > 70 ? court.slice(0, 69) + '…' : court) : boutsDuPassage(court, 30, 40)} »`, (m.faits || []).map(c => MOTS_PASSAGE[c]).join(', '));
}
// le passage avec sa source (le titre, l'application, l'adresse)
function passageAvecSource(m) {
  const src = [m.titre && `« ${m.titre} »`, m.app].filter(Boolean).join(', ');
  const fin = [src && '— ' + src, m.url].filter(Boolean).join('\n');
  return fin ? `${m.texte}\n\n${fin}` : m.texte;
}
function traiterPassage(id, quoi) {
  const m = messages.find(x => x.de === 'passage' && x.id === id);
  if (!m) return;
  m.faits = [...new Set([...(m.faits || []), quoi])];
  m.plie = true;   // on a répondu : la carte se replie
  ecrire(CLE_FIL, messages);
  const li = [...fil.children].find(x => x.dataset.id === id);
  if (li) peindrePassage(li, m);
  if (quoi === 'demander') { changerMode('dire'); champ.placeholder = 'Ta question sur ce passage…'; champ.focus(); }   // Flora a le passage (flora:ecran)
  else if (quoi === 'lemme') {
    const a = m.lasso && lemmes.ancre(m.lasso);
    if (!a) { ajouter({ de: 'flora', texte: 'Je n\'ai plus le passage : entoure-le de nouveau.' }); return; }
    lemmeAttendu = a;
    correction = null;
    changerMode('dire');
    champ.placeholder = 'Ton lemme sur ce passage…';
    boutonMode.textContent = '✿';
    boutonMode.disabled = true;
    // par-dessus l'écran : seule la saisie reste, sous le passage (flora.css) ; la place à l'écran
    // ne vaut que pour un lasso de cette ouverture du fil (l'application n'a pas bougé derrière)
    const p = m.lasso.passage;
    lemmePlace = m.quand >= NAISSANCE && p && p.bas > p.haut ? { haut: p.haut, bas: p.bas } : null;
    bulle?.classList.add('lemme');
    placerSaisieLemme();
    champ.focus();
  }
  else if (quoi === 'planter') planter(passageAvecSource(m));
  else if (quoi === 'resonance') emettre('flora:lasso', { texte: m.vu ? m.texte.slice(0, 2400) : m.texte, app: m.app, vu: !!m.vu });   // resonance-vue.js
  else if (quoi === 'sommaire') poserSommaireDe({ url: m.url, titre: m.titre, texte: m.texte });
  else if (quoi === 'video') { if (!regarderVideo({ texte: m.texte, url: m.url }, m.app ? ` dans ${m.app}` : '')) ajouter({ de: 'flora', texte: 'Je ne vois pas de titre dans ce lasso : entoure le titre de la vidéo.' }); }
  else if (quoi === 'page') planterAdresse(m);
  else if (quoi === 'copier') copier(passageAvecSource(m));
}

// Une adresse reçue (presse-papiers, assistant du téléphone) : un seul message de
// Flora, qui la montre et porte le geste pour la planter. Le champ reste libre.
function peindreAdresse(li, m) {
  li.replaceChildren();
  li.classList.add('flora');
  li.dataset.etat = m.etat || 'attente';
  const tete = document.createElement('div'); tete.className = 'flora-adresse-tete'; tete.textContent = m.intro || 'Tu as copié';
  const corps = document.createElement('div');
  if (m.image) {   // une image copiée, déjà gardée par l'application
    const img = document.createElement('img'); img.className = 'flora-image-recue'; img.alt = ''; img.src = images.urlImage(m.image);
    corps.append(img);
  } else rendre(corps, m.titre ? `[${m.titre.replace(/[[\]]/g, '')}](${m.url})` : m.url);
  li.append(tete, corps);
  if ((m.etat || 'attente') === 'attente') {
    const choix = document.createElement('div'); choix.className = 'flora-proposition-choix';
    for (const [quoi, mot] of [['poser', 'Planter'], ['laisser', 'Laisser']]) {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.choix = quoi; b.textContent = mot;
      b.addEventListener('click', e => { e.stopPropagation(); traiterAdresse(m.id, quoi); });
      choix.append(b);
    }
    li.append(choix);
  } else {
    const suite = document.createElement('div'); suite.className = 'suite';
    suite.textContent = m.etat === 'posee' ? 'Plantée.' : 'Laissée.';
    li.append(suite);
  }
  plier(li, m, `${m.intro || 'Tu as copié'} ${m.image ? 'une image' : (m.titre || m.url || '')}`.trim(), enAttente(m) ? '' : m.etat === 'posee' ? 'Plantée.' : 'Laissée.');
}
// Un lasso dans l'espace (florilege.js) : ce qui est entouré, et ce que Flora
// propose d'en faire (Perig, 7 déc. : le lasso fera « une tonne de choses » ; pour
// commencer, trois cases ; l'inventaire : florilege-lab, notes/2026-12-07-reve-lasso-
// flora-propose.md). Le choix part sur le bus : 'flora:lasso-choix' { id, quoi }.
const CHOIX_LASSO = [['soeurs', 'Appeler les sœurs'], ['ailleurs', 'Photos, TikTok, notes'], ['planter', 'Planter'], ['demander', 'Demander à Flora']];
// derrière ⋯ : le reste (l'inventaire est long ; la première rangée reste courte)
const CHOIX_LASSO_PLUS = [['premiere', 'La première fois'], ['frise', 'Au fil du temps'], ['traduire', 'Traduire'], ['verso', 'Au verso'], ['copier', 'Copier'],
  ['avancer', 'Avancer'], ['reculer', 'Reculer']];
const TRADUIRE = 'Traduis le passage entouré : en français, ou en anglais s\'il est déjà en français.';
const SUITES_LASSO = { soeurs: 'Les sœurs viennent.', ailleurs: 'Je cherche hors des conversations.', planter: 'Plantée à son heure.', demander: 'Je t\'écoute.',
  premiere: 'Je cherche la première fois.', frise: 'Je suis l\'idée dans le temps.', traduire: 'Je traduis.', verso: 'Cité au verso.',
  copier: 'Copié, avec sa source.', refs: 'Voici les références.', avancer: 'Avancée.', reculer: 'Reculée.', plier: 'Le temps se plie.', effacer: 'Effacer ?' };
export function proposerLasso({ texte, titre = '', date = '', t, source = '', refs = 0, plierVers = '' } = {}) {
  const m = ajouter({ de: 'lasso', texte, titre, date, t, source, refs, plierVers, etat: 'attente' });
  ouvrir(true);
  return m.id;
}
function peindreLasso(li, m) {
  li.replaceChildren();
  li.classList.add('flora');
  li.dataset.etat = m.etat || 'attente';
  const tete = document.createElement('div'); tete.className = 'flora-adresse-tete';
  tete.textContent = `Tu as entouré${m.titre ? `, dans « ${m.titre} »` : ''}${m.date ? ` (${m.date})` : ''} :`;
  const corps = document.createElement('div'); corps.className = 'flora-lasso-texte';
  corps.textContent = `« ${m.texte.length > 600 ? m.texte.slice(0, 600) + '…' : m.texte} »`;
  li.append(tete, corps);
  if ((m.etat || 'attente') === 'attente') {
    const rangee = (liste, plus) => {
      const choix = document.createElement('div'); choix.className = 'flora-proposition-choix flora-lasso-choix' + (plus ? ' plus' : '');
      for (const [quoi, mot] of liste) {
        const b = document.createElement('button'); b.type = 'button'; b.dataset.choix = quoi; b.textContent = mot;
        b.addEventListener('click', e => { e.stopPropagation(); traiterLasso(m.id, quoi); });
        choix.append(b);
      }
      return choix;
    };
    const premiere = rangee(CHOIX_LASSO, false);
    if (!m.plus) {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.choix = 'plus'; b.textContent = '⋯'; b.title = 'D\'autres choses à faire';
      b.addEventListener('click', e => { e.stopPropagation(); m.plus = true; peindreLasso(li, m); descendre(); });
      premiere.append(b);
    }
    li.append(premiere);
    if (m.plus) li.append(rangee([...CHOIX_LASSO_PLUS, ...(m.refs ? [['refs', `Références (${m.refs})`]] : []),
      ...(m.plierVers ? [['plier', `Plier jusqu'à « ${m.plierVers} »`]] : []), ['effacer', 'Effacer la conversation']], true));
  } else {
    const suite = document.createElement('div'); suite.className = 'suite';
    suite.textContent = SUITES_LASSO[m.etat] || '';
    li.append(suite);
  }
  plier(li, m, `Tu as entouré${m.titre ? `, dans « ${m.titre} »` : ''} : « ${m.texte.replace(/\s+/g, ' ').trim().slice(0, 60)} »`, enAttente(m) ? '' : SUITES_LASSO[m.etat] || '');
}
function traiterLasso(id, quoi) {
  const m = messages.find(x => x.de === 'lasso' && x.id === id);
  if (!m || (m.etat || 'attente') !== 'attente') return;
  m.etat = quoi;
  repondue(m);
  ecrire(CLE_FIL, messages);
  const li = [...fil.children].find(x => x.dataset.id === id);
  if (li) peindreLasso(li, m);
  if (quoi === 'planter') planter(m.texte + (m.titre ? `\n\n— « ${m.titre} »${m.source ? ', ' + m.source : ''}` : ''), m.t);
  else if (quoi === 'demander') { changerMode('dire'); champ.placeholder = 'Ta question sur ce passage…'; champ.focus(); }
  else if (quoi === 'traduire') { changerMode('dire'); champ.value = TRADUIRE; dire(); }   // Flora a le passage (flora:ecran)
  else if (quoi === 'copier') copier(`« ${m.texte} »` + (m.titre ? `\n— ${m.titre}${m.date ? ', ' + m.date : ''}${m.source ? ', ' + m.source : ''}` : ''));
  else if (quoi === 'refs' || quoi === 'avancer' || quoi === 'reculer' || quoi === 'effacer') { /* ici même : on voit la carte, ou la liste */ }
  else ouvrir(false);   // les sœurs, ce qui vient d'ailleurs, la première fois, la frise : on regarde l'espace
  emettre('flora:lasso-choix', { id, quoi });
}

// Une carte de Flora à toucher (le guide, guide.js) : son texte, des choix, parfois
// un mot à écrire. Le choix touché part en 'flora:choix' { id, source, cle, mot } ;
// la carte garde ce qu'on a choisi. Annoncée, bulle fermée, elle compte comme un non-lu.
// Un choix à deux mots [cle, mot, autreMot] est une bascule (☆/★) : touché, il change
// de mot sans clore la carte, et part en 'flora:choix' { cle, mot : le mot montré, bascule }.
// refermer le menu des commandes (⋯), pour que la carte qu'on vient de dire se voie
export function fermerCommandes() { const d = bulle?.querySelector('.flora-bulle-commandes'); for (let k = 0; k < 2 && d?.open; k++) d.querySelector('summary').click(); }
// Une carte de choix repeinte (les filtres d'une liste) : de nouveau en attente. suivre : si elle est
// au bout du fil, on la garde sous les yeux (tout entière, ou depuis son début si elle est trop haute).
// discret : une étape de plus d'un travail en cours, sans non-lu ni aperçu (flora-savoir.js)
export function remplacerChoix(id, changement = {}, { suivre = false, discret = false } = {}) {
  const m = messages.find(x => x.de === 'choix' && x.id === id);
  if (!m) return false;
  if (!discret && changement.texte != null && changement.texte !== m.texte) nouveauDeFlora(premiereLigne(changement.texte), id);
  // une nouvelle liste repart de zéro ; la même, rouverte, garde ses lignes effacées
  Object.assign(m, changement, { etat: 'attente', faits: changement.choix ? [] : (m.faits || []) });
  delete m.plie;   // refaite : on la voit
  if (m.liste && !m.garde) m.garde = ['aller:', 'x:'];
  ecrire(CLE_FIL, messages);
  const li = [...fil.children].find(x => x.dataset.id === id);
  if (li) peindreChoix(li, m);
  if (li && suivre && li === fil.lastElementChild)
    fil.scrollTop += Math.min(li.getBoundingClientRect().top - fil.getBoundingClientRect().top - 6, fil.scrollHeight - fil.clientHeight - fil.scrollTop);
  return true;
}
// La liste des sessions dans la bulle par-dessus l'écran (sans l'espace) : ✕ et Copier se font
// ici ; le reste (aller à une carte, les filtres, effacer en bloc) ouvre Florilège, qui le
// reprend (florilege.js, choixEnAttente). Perig, 11 déc. : toucher une ligne n'y faisait rien.
ecouter('flora:choix', ({ id, source, cle } = {}) => {
  // une nouvelle version, dite par l'espace et lue ici (les nouvelles sont les mêmes) : sans lui,
  // Télécharger et Recharger ne faisaient rien (22 déc.)
  if (seule && source === 'appli' && cle === 'telecharger') {
    const a = document.createElement('a'); a.rel = 'noopener';   // (l'application confie le lien au navigateur)
    a.href = nouvelleAppli.APK;
    document.body.append(a); a.click(); a.remove();
    return;
  }
  if (seule && source === 'version' && cle === 'recharger') {
    try { localStorage.setItem('florilege-choix-en-attente', JSON.stringify({ id, source, cle, quand: Date.now() })); } catch (_) { /* rien */ }
    window.FloraBulle?.ouvrirFlorilege?.();
    return;
  }
  if (!seule || source !== 'sessions') return;
  const m = messages.find(x => x.id === id), c = String(cle || '');
  if (!m) return;
  if (c.startsWith('x:')) {
    const nom = (m.choix.find(x => x[0] === 'aller:' + c.slice(2)) || [])[1] || '';
    corbeille.jeter([{ lien: 'session:' + c.slice(2), titre: 'session, ' + nom, t: null }]);
    return;
  }
  if (c === 'copier') {
    const cles = new Set(m.choix.filter(x => x[0].startsWith('aller:')).map(x => x[0].slice(6)));
    const liste = Object.values(lire('florilege-sessions-v1', {}).sessions || {}).filter(s => cles.has(s.cle));
    const texte = sessionsAilleurs.pourCopier(liste);
    const z = document.createElement('textarea'); z.value = texte; document.body.append(z); z.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (_) { /* rien */ }
    z.remove();
    if (!ok) navigator.clipboard?.writeText(texte).catch(() => {});
    remplacerChoix(id);
    ajouter({ de: 'flora', texte: `Copiée : ${liste.length > 1 ? liste.length + ' sessions' : 'une session'}, avec leurs visites. Colle-la où tu veux.` });
    return;
  }
  if (c === 'accessibilite' || c === 'notifications') return;
  try { localStorage.setItem('florilege-choix-en-attente', JSON.stringify({ id, source, cle: c, quand: Date.now() })); } catch (_) { /* rien */ }
  if (!c.startsWith('aller:')) remplacerChoix(id);
  window.FloraBulle?.ouvrirFlorilege?.();
});
// liste : une ligne par chose (« aller:<clé> » à gauche, « x:<clé> » ✕ à droite), le reste
// en pied ; une ligne effacée (x:) disparaît, la carte reste ouverte (garde).
// Bulle fermée, toute carte compte comme un non-lu (annonce : false pour s'en passer).
// nouvelle : la carte n'est pas la réponse à un geste ou à une phrase, elle est mise de côté
// (« N nouvelles ›») sous cette clé ; une nouvelle de même clé remplace la précédente.
export function direChoix({ texte, choix = [], source = '', champ: mot = '', annonce = true, liste = false, garde, nouvelle = '', plie = true } = {}) {
  const carte = { de: 'choix', texte, choix, source, champ: mot, etat: choix.length ? 'attente' : 'dite',
    ...(liste ? { liste: true, garde: garde || ['aller:', 'x:'] } : garde ? { garde } : {}) };
  if (nouvelle) return mettreDeCote(carte, nouvelle);
  const m = ajouter(carte, plie);
  if (annonce) nouveauDeFlora(premiereLigne(texte), m.id);
  return m.id;
}
// Une réponse proposée par Flora, touchée : dite comme si on l'avait écrite (Perig, 12 déc. :
// « Il faut que les options qu'elle propose soient cliquables, toujours »).
ecouter('flora:choix', ({ id, source, cle } = {}) => {
  if (source !== 'reponse') return;
  const m = messages.find(x => x.id === id);
  const mot = m && (m.choix.find(c => c[0] === cle) || [])[1];
  if (mot) direTexte(mot, { reponse: true });
});
function peindreChoix(li, m) {
  li.replaceChildren();
  li.classList.add('flora');
  // une vidéo gardée par la pastille, cette ouverture-ci : seule visible par-dessus TikTok (flora.css)
  li.classList.toggle('visite', m.source === 'visite');   // ses citations sont d'un autre temps : une autre couleur (flora.css)
  li.classList.toggle('garde-vue', String(m.source || '').startsWith('garde') && m.quand >= NAISSANCE);
  peindreAvecBlocs(li, m.texte);
  if (m.etat === 'attente') {
    let entree = null;
    if (m.champ) {
      entree = document.createElement('input'); entree.type = 'text'; entree.className = 'flora-choix-mot';
      entree.placeholder = m.champ; entree.setAttribute('aria-label', m.champ);
      entree.addEventListener('click', e => e.stopPropagation());
      li.append(entree);
    }
    const rang = document.createElement('div'); rang.className = 'flora-proposition-choix flora-lasso-choix' + (m.liste ? ' flora-choix-liste' : '');
    m.choix.forEach(([cle, mot, autre], k) => {
      if (m.faits?.includes(cle)) return;   // un choix qui garde la carte ouverte, déjà fait
      if (m.liste && cle.startsWith('aller:') && m.faits?.includes('x:' + cle.slice(6))) return;   // sa ligne est effacée
      const b = document.createElement('button'); b.type = 'button'; b.dataset.choix = cle; b.textContent = mot;
      // à côté d'une ligne : ✕, ou Revoir (un amas du passé récent)
      if (m.liste) b.className = cle.startsWith('aller:') ? 'ligne' : /^(x|revoir):/.test(cle) ? 'croix' : 'pied';
      // une ligne sans rien à côté prend toute la largeur (Perig, 12 déc. : les amas du passé
      // récent, sans ✕, se mettaient deux par rangée, le premier tassé lettre par lettre)
      if (m.liste && cle.startsWith('aller:') && !m.choix.some(c => c[0] === 'x:' + cle.slice(6) || c[0] === 'revoir:' + cle.slice(6))) b.classList.add('seule');
      if (autre) {
        b.classList.add('bascule');
        b.addEventListener('click', e => { e.stopPropagation(); basculer(m, k, b); });
      } else b.addEventListener('click', e => { e.stopPropagation(); choisir(m.id, cle, entree ? entree.value.trim() : ''); });
      rang.append(b);
    });
    li.append(rang);
  } else if (m.etat !== 'dite') {
    const suite = document.createElement('div'); suite.className = 'suite';
    const mot = (m.choix.find(c => c[0] === m.etat) || [, ''])[1];
    suite.textContent = mot + (m.mot ? ` : « ${m.mot} »` : '');
    li.append(suite);
  }
  // ce qui a été choisi : la réponse, ou (une carte qui garde ses choix) ce qui a déjà été fait
  const choisi = m.etat === 'attente' ? (m.faits || []).map(c => (m.choix.find(x => x[0] === c) || [])[1]).filter(Boolean).join(', ')
    : m.etat === 'dite' ? '' : ((m.choix.find(c => c[0] === m.etat) || [, ''])[1] + (m.mot ? ` : « ${m.mot} »` : ''));
  plier(li, m, premiereLigne(m.texte), choisi);
}
function basculer(m, k, b) {
  const [cle, mot, autre] = m.choix[k];
  m.choix[k] = [cle, autre, mot];
  ecrire(CLE_FIL, messages);
  b.textContent = autre;
  emettre('flora:choix', { id: m.id, source: m.source, cle, mot: autre, bascule: true });
}
function choisir(id, cle, mot = '') {
  const m = messages.find(x => x.de === 'choix' && x.id === id);
  if (!m || m.etat !== 'attente') return;
  // m.garde : les choix qui laissent les autres (lire la transcription, puis regarder)
  const garde = m.garde?.some(g => cle === g || (g.endsWith(':') && cle.startsWith(g)));
  if (garde) { if (!/^(aller|revoir|venir):/.test(cle)) m.faits = [...new Set([...(m.faits || []), cle])]; }
  else { m.etat = cle; if (mot) m.mot = mot; repondue(m); }
  ecrire(CLE_FIL, messages);
  const li = [...fil.children].find(x => x.dataset.id === id);
  if (li) peindreChoix(li, m);
  emettre('flora:choix', { id, source: m.source, cle, mot });
}

// Les vecteurs, après le premier paquet : le prix du reste, et de quoi
// continuer d'un toucher, ici dans le fil (le bouton d'Outils est tout en bas).
let continuerVecteurs = null;   // branché par brancherVecteurs (les vidéos et l'agenda : continuerElements)
function peindreVecteurs(li, m) {
  li.replaceChildren();
  li.classList.add('flora');
  li.dataset.etat = m.etat || 'attente';
  const corps = document.createElement('div'); corps.textContent = m.texte;
  li.append(corps);
  if ((m.etat || 'attente') === 'attente') {
    const choix = document.createElement('div'); choix.className = 'flora-proposition-choix';
    for (const [quoi, mot] of [['continuer', 'Continuer'], ['plus-tard', 'Plus tard']]) {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.choix = quoi; b.textContent = mot;
      b.addEventListener('click', e => { e.stopPropagation(); traiterVecteurs(m.id, quoi); });
      choix.append(b);
    }
    li.append(choix);
  } else {
    const suite = document.createElement('div'); suite.className = 'suite';
    suite.textContent = m.etat === 'lancee' ? 'Lancé.' : 'Plus tard : ⋯ › tout › Outils › Continuer, tout en bas.';
    li.append(suite);
  }
  plier(li, m, premiereLigne(m.texte), enAttente(m) ? '' : m.etat === 'lancee' ? 'Lancé.' : 'Plus tard.');
}
function traiterVecteurs(id, quoi) {
  const m = messages.find(x => x.de === 'vecteurs' && x.id === id);
  if (!m) return;
  m.etat = quoi === 'continuer' ? 'lancee' : 'plus-tard';
  repondue(m);
  ecrire(CLE_FIL, messages);
  const li = [...fil.children].find(x => x.dataset.id === id);
  if (li) peindreVecteurs(li, m);
  if (quoi === 'continuer') (m.quoi ? continuerElements[m.quoi] : continuerVecteurs)?.();
}
// le chemin ordinaire de ✎, comme si on l'avait écrit : la bulle seule garde, la carte plante
function planterAdresse({ url, titre }) {
  const avant = champ.value, modeAvant = mode;
  changerMode('poser');
  champ.value = (titre ? titre + '\n' : '') + url;
  document.getElementById('poser').click();
  champ.value = avant; ajusterChamp(); changerMode(modeAvant);
}
function traiterAdresse(id, quoi) {
  const m = messages.find(x => x.de === 'adresse' && x.id === id);
  if (!m) return;
  if (quoi === 'poser' && m.image) {
    // une image : elle rejoint la liste des écrits comme une photo, à l'heure de sa prise de vue
    images.planter({ image: m.image, recu: Date.now(), source: 'presse-papiers' })
      .then(e => { if (!e) ajouter({ de: 'note', texte: 'Impossible de garder l\'image dans le téléphone.' }); });
  } else if (quoi === 'poser') planterAdresse(m);
  m.etat = quoi === 'poser' ? 'posee' : 'laissee';
  repondue(m);
  ecrire(CLE_FIL, messages);
  const li = [...fil.children].find(x => x.dataset.id === id);
  if (li) peindreAdresse(li, m);
}

// Le presse-papiers (bulle seule) : une adresse web copiée, pas encore
// proposée, est montrée par Flora et préparée à poser. L'APK la lit quand la
// bulle a le focus (Android ne le permet qu'alors) : FloraBulle.pressePapiers().
function vuDansPressePapiers(url) {
  const vus = lire(CLE_PRESSE, []);
  if (vus.includes(url)) return true;
  ecrire(CLE_PRESSE, [...vus, url].slice(-30));
  return false;
}
function lirePressePapiers() {
  // une image copiée : l'application l'a déjà gardée ; Flora la montre une fois
  let nom = null;
  try { nom = window.FloraBulle?.imagePressePapiers?.(); } catch (_) { nom = null; }
  if (nom && !vuDansPressePapiers('image:' + nom)) mettreDeCote({ de: 'adresse', intro: 'Tu as copié une image', image: nom, texte: '' }, 'presse:image:' + nom);
  let texte = null;
  try { texte = window.FloraBulle?.pressePapiers?.(); } catch (_) { return; }
  if (doi.possible() && doi.estListe(texte)) { if (!vuDansPressePapiers(clePresseDois(doi.dans(texte)))) recevoirDois(texte); return; }
  const url = (texte || '').match(/https?:\/\/[^\s<>"']+/)?.[0]?.replace(/[.,;:!?)\]»]+$/, '');
  if (!url || vuDansPressePapiers(url)) return;
  mettreDeCote({ de: 'adresse', intro: 'Tu as copié', url, texte: url }, 'presse:' + url);
}

// ── La clé et le modèle (Outils) ─────────────────────────────────────────────
// Gardés dans le téléphone, tels quels (localStorage, CLES.cleIA, CLES.modele) ;
// la clé n'est jamais réaffichée : le champ dit seulement qu'elle est gardée.
const lireBrut = cle => { try { return localStorage.getItem(cle) || ''; } catch (_) { return ''; } };
function brancherCle() {
  const champCle = document.getElementById('flora-cle');
  const champModele = document.getElementById('flora-modele');
  const oublier = bulle.querySelector('.flora-cle-oublier');
  if (!champCle) return;
  const peindreCle = () => {
    const gardee = !!lireBrut(CLES.cleIA);
    champCle.value = '';
    champCle.placeholder = gardee ? 'Clé OpenRouter gardée ✓ (coller pour la changer)' : 'Clé OpenRouter (sk-or-…)';
    if (oublier) oublier.hidden = !gardee;
    if (champModele) { champModele.value = lireBrut(CLES.modele); champModele.placeholder = MODELE_PAR_DEFAUT; }
  };
  const garderCle = () => {
    // sans caractères invisibles (copiés avec la clé), que le navigateur refuserait d'envoyer
    const v = champCle.value.replace(/[^\x21-\x7E]/g, '');
    if (!v) return;
    try { localStorage.setItem(CLES.cleIA, v); } catch (_) { ajouter({ de: 'note', texte: 'Impossible de garder la clé dans le téléphone.' }); return; }
    peindreCle(); champCle.blur();
    ajouter({ de: 'note', texte: 'Clé gardée dans ce téléphone, nulle part ailleurs.' });
    emettre('flora:cle', {});
  };
  const garderModele = () => {
    const v = champModele.value.trim();
    if (v === lireBrut(CLES.modele)) return;
    try { if (v) localStorage.setItem(CLES.modele, v); else localStorage.removeItem(CLES.modele); } catch (_) { return; }
    ajouter({ de: 'note', texte: `Modèle : ${v || MODELE_PAR_DEFAUT}.` });
    emettre('flora:cle', {});
  };
  champCle.addEventListener('change', garderCle);
  champCle.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); garderCle(); } });
  champModele?.addEventListener('change', garderModele);
  // la confidentialité : stricte (aucune rétention) ou conservation de sécurité permise (Gemini)
  const choixConf = document.getElementById('flora-confidentialite');
  if (choixConf) {
    choixConf.value = lireBrut(CLES.confidentialite) === 'securite' ? 'securite' : 'stricte';
    choixConf.addEventListener('change', () => {
      try { localStorage.setItem(CLES.confidentialite, choixConf.value); } catch (_) { return; }
      ajouter({ de: 'note', texte: choixConf.value === 'securite'
        ? 'Gemini permis : Google peut garder un temps les messages que ses filtres signalent (jamais pour entraîner).'
        : 'Stricte : seulement des fournisseurs qui ne gardent rien.' });
      emettre('flora:cle', {});
    });
  }
  champModele?.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); champModele.blur(); } });
  oublier?.addEventListener('click', () => {
    try { localStorage.removeItem(CLES.cleIA); } catch (_) { /* rien */ }
    peindreCle();
    ajouter({ de: 'note', texte: 'Clé oubliée.' });
    emettre('flora:cle', {});
  });
  peindreCle();
  brancherIaLocale();
  brancherVecteurs();
  brancherElements('videos');
  brancherElements('agenda');
  brancherElements('ecrits');
}

// ── Les vecteurs des conversations (Outils) : pour le placement en X ──────────
// Premier toucher : un paquet de 100, puis le prix estimé pour le reste ;
// second toucher : tout le reste. Une coupure reprend où on en était.
function brancherVecteurs() {
  const boite = bulle.querySelector('.flora-vecteurs');
  if (!boite) return;
  const elEtat = boite.querySelector('.flora-vecteurs-etat');
  const bLancer = document.getElementById('flora-vecteurs-lancer');
  const bEff = document.getElementById('flora-vecteurs-effacer');
  const v = creerVectorisation({ conversations: () => conversations.spicae(), lireCorps: u => corps.lire(u), tailles: () => corps.tailles(),
    decouper, grain: GRAIN, cle: () => lireBrut(CLES.cleIA), magasin: magasinTelephone() });
  let enCours = false;
  const n = x => x.toLocaleString('fr-CA');
  fonctions.declarer({ nom: 'sens', etat: async () => {
    await conversations.charger();
    const e = await v.etat();
    return !e.total ? 'Aucune conversation n\'est rangée : il n\'y a rien à classer par le sens.'
      : `${n(e.faits)} conversations sur ${n(e.total)} sont classées par le sens${e.restantes ? `, il en reste ${n(e.restantes)}` : ' : tout est fait'}.${enCours ? ' J\'y travaille en ce moment.' : ''}`;
  } });
  function dire(e) {
    if (!e.total) { elEtat.textContent = 'Vecteurs : aucune conversation rangée (⋯ › tout › Ouvrir › Perplexity).'; bLancer.hidden = true; bEff.hidden = true; return; }
    bLancer.hidden = enCours || !e.restantes;
    bEff.hidden = enCours || !e.faits;
    if (!e.faits) {
      elEtat.textContent = (e.ancien ? 'Vecteurs : faits sur le début des conversations seulement (manière d\'avant). À refaire sur les conversations entières. '
        : `Vecteurs : ${n(e.total)} conversations à vectoriser, entières, passage par passage. `) + 'Le premier toucher fait un paquet et dit le prix du reste.';
      bLancer.textContent = 'Vectoriser les conversations entières'; return;
    }
    elEtat.textContent = `Vecteurs : ${n(e.faits)} conversations sur ${n(e.total)} (${n(e.passages)} passages), modèle ${e.modele}, dépensé ${dollars(e.cout)}`
      + (e.jetons ? `, ${n(e.jetons)} jetons` : '') + '.' + (e.sansCorps ? ` ${n(e.sansCorps)} sans corps (leur début seulement).` : '')
      + (e.restantes ? ` Reste ${n(e.restantes)}, environ ${dollars(e.estimeReste)}.` : ' Tout est fait.');
    bLancer.textContent = `Continuer (environ ${dollars(e.estimeReste)})`;
  }
  // l'avancée se voit aussi sur la carte du fil qu'on a touchée
  function direAussiDansLeFil(e) {
    dire(e);
    const m = [...messages].reverse().find(x => x.de === 'vecteurs' && !x.quoi && x.etat === 'lancee');
    const li = m && [...fil.children].find(x => x.dataset.id === m.id);
    const suite = li?.querySelector('.suite');
    if (suite) suite.textContent = `En cours : ${n(e.faits)} conversations sur ${n(e.total)} (${n(e.passages)} passages), ${dollars(e.cout)} dépensés. Garde Florilège ouvert ; si c'est coupé, ça reprend.`;
  }
  let propose = false;
  async function peindre() {
    try {
      await conversations.charger();
      const e = await v.etat();
      dire(e);
      // tout est fait, et pas encore de groupes : l'entrevue d'accueil commence (une fois)
      if (!e.restantes && e.faits && !enCours && !(await lireGroupes())) debroussaillerEtOuvrir();
      // commencé mais pas fini, ou fait à l'ancienne, et rien dans le fil pour continuer : on le propose (une fois par ouverture)
      const attendue = x => x.de === 'vecteurs' && !x.quoi && x.etat === 'attente';
      if (!propose && !enCours && (e.faits && e.restantes || e.ancien) && !messages.some(attendue) && !aEnReserve(attendue)) {
        propose = true;
        mettreDeCote({ de: 'vecteurs', etat: 'attente', texte: e.ancien
          ? `Tes vecteurs ne couvrent que le début de chaque conversation : une conversation qui explore y est réduite à son point de départ. Je les refais sur les conversations entières, passage par passage ? Je te dirai le prix après un premier paquet.`
          : `Vecteurs : ${n(e.faits)} conversations sur ${n(e.total)} sont faites (${e.modele}). Le reste (${n(e.restantes)}) coûterait environ ${dollars(e.estimeReste)}. Je continue ?` }, 'vecteurs');
      }
    } catch (err) { elEtat.textContent = 'Vecteurs : ' + err.message; }
  }
  async function lancer() {
    if (enCours) return;
    propose = true;
    enCours = true; bLancer.hidden = true; bEff.hidden = true;
    let e0 = null;
    try { e0 = await v.etat(); } catch (_) { /* rien */ }
    const toutes = !!(e0 && e0.faits);
    if (e0 && e0.ancien) { emettre('flora:groupes', { groupes: null }); emettre('flora:entrevue-fin', {}); }   // les groupes d'avant tombent avec leurs vecteurs
    elEtat.textContent = toutes ? 'Vecteurs : en cours…' : 'Vecteurs : je mesure tes conversations, puis un premier paquet…';
    try {
      const e = await v.avancer({ toutes, rapporter: direAussiDansLeFil });
      emettre('flora:vecteurs', {});   // les résonances relisent les passages (resonance.js)
      enCours = false; dire(e);
      if (e.restantes) ajouter({ de: 'vecteurs', etat: 'attente', texte: `Vecteurs : ${n(e.faits)} conversations sur ${n(e.total)} faites (${n(e.passages)} passages) avec ${e.modele}, pour ${dollars(e.cout)}`
        + (e.jetons ? ` (${n(e.jetons)} jetons)` : '') + `. Le reste (${n(e.restantes)}) coûterait environ ${dollars(e.estimeReste)}. Je continue ?` });
      else { ajouter({ de: 'note', texte: `Vecteurs : les ${n(e.total)} conversations sont faites (${e.modele}, ${dollars(e.cout)}).` }); debroussaillerEtOuvrir(); }
    } catch (err) {
      enCours = false;
      ajouter({ de: 'note', texte: 'Vecteurs : ' + err.message });
      await peindre();
    }
  }
  // Le débroussaillage : les grands groupes, puis Flora ouvre l'entrevue (flora-cerveau.js).
  let debroussaille = false;
  async function debroussaillerEtOuvrir(k = null) {
    if (debroussaille) return;
    debroussaille = true;
    ajouter({ de: 'note', texte: k ? `Je refais les groupes, en ${k}…` : 'Je regarde comment tes conversations se regroupent (une quinzaine de secondes)…' });
    try {
      await conversations.charger();
      const vecs = await magasinTelephone().tous();
      const elements = conversations.spicae().filter(c => vecs.has(c.uuid)).map(c => ({ uuid: c.uuid, v: vecs.get(c.uuid), titre: c.titre || c.question, t: c.t }));
      const r = await debroussailler(elements, { k });
      const meta = await magasinTelephone().meta();
      const g = { modele: meta?.modele || null, k: r.k, quand: Date.now(), groupes: r.groupes, membres: r.membres, ordre: null };
      await ecrireGroupes(g);
      emettre('flora:groupes', { groupes: g });
      emettre('flora:entrevue', { groupes: r.groupes, total: elements.length });
    } catch (err) { ajouter({ de: 'note', texte: 'Groupes : ' + err.message }); }
    debroussaille = false;
  }
  ecouter('flora:regrouper', ({ k } = {}) => debroussaillerEtOuvrir(k));
  continuerVecteurs = lancer;
  bLancer.addEventListener('click', lancer);
  bEff.addEventListener('click', async () => {
    try { await v.effacer(); ajouter({ de: 'note', texte: 'Vecteurs effacés du téléphone.' }); } catch (err) { ajouter({ de: 'note', texte: 'Vecteurs : ' + err.message }); }
    peindre();
  });
  bulle.querySelector('.flora-bulle-commandes')?.addEventListener('toggle', () => { if (!enCours) peindre(); });
  peindre();
}

// ── Les vecteurs des vidéos TikTok et de l'agenda (Outils) : pour les placer en X par le sens ──
// Leur texte réel (vecteurs-elements.js), le même modèle que les conversations ; un
// premier paquet, puis le prix du reste, comme pour les conversations. Ils se placent
// ensuite par les groupes de l'entrevue (sens-x.js).
const n0 = x => x.toLocaleString('fr-CA');
const GENRES_ELEMENTS = {
  // les vidéos : description et transcription des versos
  videos: {
    genre: 'tiktok', nom: 'Vidéos', boite: '.flora-videos', etat: '.flora-videos-etat', lancer: 'flora-videos-lancer', effacer: 'flora-videos-effacer',
    elements: async () => {
      const v = await reprendre('versos-tiktok').catch(() => null), machine = (v && v.donnees) || {};
      let aSoi = new Map();   // les versos écrits par la personne au dos des cartes (florilege.js)
      try { aSoi = versosVideosASoi(JSON.parse(localStorage.getItem('florilege-versos-v1'))); } catch (_) { /* rien */ }
      // les vidéos partagées sans verso de machine : leur légende et leur auteur (legendes.js)
      const legendes = lireLegendes();
      const lues = lireLectures(), texteDe = id => avecLecture(machine[id] && !machine[id].erreur ? machine[id] : legendes[id] && !legendes[id].vide ? { description: texteLegende(legendes[id]), texte: legendes[id].paroles || '' } : machine[id], lues[id]);
      return [...new Set([...Object.keys(machine), ...aSoi.keys(), ...Object.keys(legendes), ...Object.keys(lues)])]
        .map(id => ({ cle: cleVideo(id), texte: texteVideo(texteDe(id), aSoi.get(id)) })).filter(e => e.texte);
    },
    // après le premier oui, quelques versos changés (le tien, écrit au dos d'une carte) et les
    // légendes des vidéos partagées (quelques dizaines, une fraction de cent) se font d'eux-mêmes
    auto: e => e.restants <= 60, quand: ['flora:verso', 'flora:legendes'],
    premier: e => `Vidéos : ${n0(e.total)} ont un verso (description, paroles). Les vectoriser les place par le sens, près des conversations qui leur ressemblent. Le premier toucher fait un paquet et dit le prix du reste.`,
    bouton: 'Vectoriser les vidéos',
    proposer: e => e.faits
      ? `Vidéos : ${n0(e.restants)} versos nouveaux ou changés. Je les vectorise pour les placer par le sens ? Environ ${dollars(e.estimeReste)}.`
      : `Tes vidéos TikTok ont ${n0(e.total)} versos. Je les vectorise pour que chacune se place près des conversations qui lui ressemblent ? Je te dirai le prix après un premier paquet.`,
    fini: e => `Vidéos : les ${n0(e.total)} sont vectorisées (${dollars(e.cout)}). Elles se placent maintenant par le sens ; Outils › Mesures dit combien ne ressemblent à aucun groupe.`,
    refuses: r => `Vidéos : OpenRouter n'a pas accepté le texte de ${n0(r)} vidéo${r > 1 ? 's' : ''} ; laissée${r > 1 ? 's' : ''} de côté, réessayée${r > 1 ? 's' : ''} la prochaine fois.`,
    efface: 'Vecteurs des vidéos effacés du téléphone.',
  },
  // l'agenda : titre, lieu, description (un vecteur par texte ; les fois d'un événement qui se
  // répète partagent le leur). Après le premier oui, les événements nouveaux ou changés sont
  // vectorisés d'eux-mêmes (quelques-uns à la fois, une fraction de cent).
  agenda: {
    genre: 'agenda', nom: 'Agenda', boite: '.flora-agenda-sens', etat: '.flora-agenda-sens-etat', lancer: 'flora-agenda-sens-lancer', effacer: 'flora-agenda-sens-effacer',
    auto: () => true, quand: ['flora:agenda'],
    elements: async () => {
      const vus = new Map();
      for (const s of agenda.spicae()) { const t = texteAgenda(s); if (t) vus.set(cleAgenda(t), t); }
      return [...vus].map(([cle, texte]) => ({ cle, texte }));
    },
    premier: e => `Agenda : ${n0(e.total)} événements différents (les répétitions comptent une fois). Les vectoriser (titre, lieu, description ; pas les invités) les place par le sens, près des conversations qui leur ressemblent. Le premier toucher fait un paquet et dit le prix du reste.`,
    bouton: 'Vectoriser l\'agenda',
    proposer: e => `Ton agenda a ${n0(e.total)} événements différents. Je les vectorise pour que chacun se place près des conversations qui lui ressemblent ? Seulement le titre, le lieu et la description, pas les invités. Je te dirai le prix après un premier paquet ; ensuite, ce qui arrive dans l'agenda se placera de lui-même.`,
    fini: e => `Agenda : les ${n0(e.total)} événements sont vectorisés (${dollars(e.cout)}). Ils se placent maintenant par le sens ; ceux qui arrivent dans l'agenda aussi, d'eux-mêmes.`,
    refuses: r => `Agenda : OpenRouter n'a pas accepté le texte de ${n0(r)} événement${r > 1 ? 's' : ''} ; laissé${r > 1 ? 's' : ''} de côté, réessayé${r > 1 ? 's' : ''} la prochaine fois.`,
    efface: 'Vecteurs de l\'agenda effacés du téléphone.',
  },
  // les notes : ce que tu écris dans Flora, ce que tu partages vers Florilège, les fleurs. Leur
  // texte sans les adresses ; un lien seul (Instagram…) n'a pas de texte : il reste près de ses
  // voisins dans le temps, jusqu'à ce qu'on écrive son verso. Après le premier oui, d'elles-mêmes.
  ecrits: {
    genre: 'ecrit', nom: 'Notes', boite: '.flora-ecrits-sens', etat: '.flora-ecrits-sens-etat', lancer: 'flora-ecrits-sens-lancer', effacer: 'flora-ecrits-sens-effacer',
    auto: () => true, quand: ['flora:ecrits', 'flora:verso', 'flora:sessions'],
    elements: async () => {
      const lire = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (_) { return null; } };
      const versos = lire('florilege-versos-v1') || {};
      const l = elementsEcrits(lire('florilege-ecrits-v1') || [], versos);   // gardés par florilege.js
      // les sessions tenues ailleurs (sessions.js) : leur titre, comme une note (et leur verso)
      const vus = new Set(l.map(e => e.cle));
      for (const s of sessionsAilleurs.spicae()) {
        // le même texte que sa clé dans l'espace (florilege.js, cleSens) : le titre et le dernier sommaire
        const t = texteEcrit([s.titre, s.sommaires?.at(-1)?.texte || ''].filter(Boolean).join('\n\n'), versos[s.lien]?.texte);
        if (t && !vus.has(cleEcrit(t))) { vus.add(cleEcrit(t)); l.push({ cle: cleEcrit(t), texte: t }); }
      }
      return l;
    },
    premier: e => `Notes : ${n0(e.total)} notes et partages ont du texte. Les vectoriser les place par le sens, près des conversations qui leur ressemblent ; un lien seul (Instagram…) attend que tu écrives son verso. Le premier toucher fait un paquet et dit le prix du reste.`,
    bouton: 'Vectoriser les notes',
    proposer: e => `Tes notes et partages (${n0(e.total)} avec du texte) peuvent se placer par le sens, comme les vidéos. Je les vectorise ? Ensuite, ce que tu notes ou partages se placera de lui-même. Un lien seul (Instagram…) n'a pas de texte : il reste près de ses voisins dans le temps, jusqu'à ce que tu écrives son verso.`,
    fini: e => `Notes : les ${n0(e.total)} sont vectorisées (${dollars(e.cout)}). Elles se placent par le sens ; ce que tu notes ensuite aussi, de lui-même. Outils › Mesures dit ce qui reste à part.`,
    refuses: r => `Notes : OpenRouter n'a pas accepté ${n0(r)} texte${r > 1 ? 's' : ''} ; laissé${r > 1 ? 's' : ''} de côté, réessayé${r > 1 ? 's' : ''} la prochaine fois.`,
    efface: 'Vecteurs des notes effacés du téléphone.',
  },
};
const continuerElements = {};   // quoi → lancer, pour les cartes du fil
function brancherElements(quoi) {
  const G = GENRES_ELEMENTS[quoi];
  const boite = bulle.querySelector(G.boite);
  if (!boite) return;
  const elEtat = boite.querySelector(G.etat);
  const bLancer = document.getElementById(G.lancer);
  const bEff = document.getElementById(G.effacer);
  const v = creerVectorisationElements({ elements: G.elements, modele: async () => (await magasinTelephone().meta().catch(() => null))?.modele || null,
    cle: () => lireBrut(CLES.cleIA), magasin: magasinElements(G.genre) });
  let enCours = false, propose = false;
  function dire(e) {
    boite.hidden = !e.total;
    bLancer.hidden = enCours || !e.restants;
    bEff.hidden = enCours || !e.faits;
    if (!e.faits) { elEtat.textContent = G.premier(e); bLancer.textContent = G.bouton; return; }
    elEtat.textContent = `${G.nom} : ${n0(e.faits)} sur ${n0(e.total)} vectorisés (${e.modele}), dépensé ${dollars(e.cout)}.`
      + (e.restants ? ` Reste ${n0(e.restants)}, environ ${dollars(e.estimeReste)}.` : ' Tout est fait.');
    bLancer.textContent = `Continuer (environ ${dollars(e.estimeReste)})`;
  }
  const attend = () => { const att = x => x.de === 'vecteurs' && x.quoi === quoi && x.etat === 'attente'; return messages.some(att) || aEnReserve(att); };
  async function peindre() {
    try {
      const e = await v.etat();
      dire(e);
      if (enCours || !e.restants) return;
      const g = await lireGroupes();
      if (!g || !g.ordre) return;   // il faut d'abord l'ordre des groupes (l'entrevue)
      // après le premier oui : ce qui arrive se vectorise de lui-même (l'agenda ; quelques versos de vidéos)
      if (G.auto && e.faits && G.auto(e)) { if (lireBrut(CLES.cleIA)) lancer({ discret: true }); return; }
      // sinon on le propose dans le fil (une fois par ouverture)
      if (!propose && !attend()) { propose = true; mettreDeCote({ de: 'vecteurs', quoi, etat: 'attente', texte: G.proposer(e) }, 'vecteurs:' + quoi); }
    } catch (err) { elEtat.textContent = `${G.nom} : ${err.message}`; }
  }
  async function lancer({ discret = false } = {}) {
    if (enCours) return;
    propose = true; enCours = true; bLancer.hidden = true; bEff.hidden = true;
    let e0 = null;
    try { e0 = await v.etat(); } catch (_) { /* rien */ }
    const toutes = !!(e0 && e0.faits);
    elEtat.textContent = toutes ? `${G.nom} : en cours…` : `${G.nom} : un premier paquet…`;
    try {
      const e = await v.avancer({ toutes, rapporter: dire });
      if (!e0 || e.faits !== e0.faits) emettre('flora:vecteurs-elements', {});   // l'espace les replace (s'il y a du neuf)
      enCours = false; dire(e);
      if (e.refuses && !discret) ajouter({ de: 'note', texte: G.refuses(e.refuses) });
      if (discret) return;
      if (e.restants > e.refuses) ajouter({ de: 'vecteurs', quoi, etat: 'attente', texte: `${G.nom} : ${n0(e.faits)} sur ${n0(e.total)} vectorisés avec ${e.modele}, pour ${dollars(e.cout)}. Le reste (${n0(e.restants)}) coûterait environ ${dollars(e.estimeReste)}. Je continue ?` });
      else ajouter({ de: 'note', texte: G.fini(e) });
    } catch (err) {
      enCours = false;
      if (discret) { elEtat.textContent = `${G.nom} : ${err.message}`; return; }   // ça réessaiera au prochain changement
      ajouter({ de: 'vecteurs', quoi, etat: 'attente', texte: `${G.nom} : ${err.message} Je réessaie ?` });
      await peindre();
    }
  }
  continuerElements[quoi] = () => lancer();
  // « Lire celles qui attendent » (etat-espace.js) : la proposition avec son prix, jamais l'envoi lui-même
  ecouter('flora:vectoriser', async () => {
    const e = await v.etat().catch(() => null);
    if (e && e.restants && !enCours && !messages.some(x => x.de === 'vecteurs' && x.quoi === quoi && x.etat === 'attente')) { propose = true; ajouter({ de: 'vecteurs', quoi, etat: 'attente', texte: G.proposer(e) }); }
  });
  bLancer.addEventListener('click', () => lancer());
  bEff.addEventListener('click', async () => {
    try { await v.effacer(); emettre('flora:vecteurs-elements', {}); ajouter({ de: 'note', texte: G.efface }); } catch (err) { ajouter({ de: 'note', texte: `${G.nom} : ${err.message}` }); }
    peindre();
  });
  bulle.querySelector('.flora-bulle-commandes')?.addEventListener('toggle', () => { if (!enCours) peindre(); });
  // un changement (l'agenda relu, un verso écrit) : on attend que ça se pose, puis on regarde
  let attente = 0;
  for (const q of G.quand) ecouter(q, () => { clearTimeout(attente); attente = setTimeout(() => { if (!enCours) peindre(); }, 3000); });
  peindre();
}

// ── Flora sur le téléphone (Outils) : choisir le cerveau, télécharger le modèle, l'essayer ──
const Mo = o => (o / 1e6).toLocaleString('fr-CA', { maximumFractionDigits: 0 }) + ' Mo';
const Go = o => (o / 1e9).toLocaleString('fr-CA', { maximumFractionDigits: 1 }) + ' Go';
function brancherIaLocale() {
  const boite = bulle.querySelector('.flora-ia-locale');
  if (!boite || !iaLocale.disponible()) return;
  boite.hidden = false;
  const choix = document.getElementById('flora-cerveau');
  const elEtat = boite.querySelector('.flora-ia-etat');
  const bTel = document.getElementById('flora-ia-telecharger');
  const bEss = document.getElementById('flora-ia-essayer');
  const bEff = document.getElementById('flora-ia-effacer');
  choix.value = lireBrut(CLES.cerveau) === 'local' ? 'local' : 'openrouter';
  choix.addEventListener('change', () => {
    try { localStorage.setItem(CLES.cerveau, choix.value); } catch (_) { return; }
    ajouter({ de: 'note', texte: choix.value === 'local'
      ? 'Flora répondra avec le modèle du téléphone : rien ne sort, mais elle est plus lente et moins fine.'
      : 'Flora répondra par OpenRouter.' });
    emettre('flora:cle', {});
    peindre();
  });
  let minuteur = 0;
  function peindre() {
    clearTimeout(minuteur);
    const e = iaLocale.etat();
    if (!e) { elEtat.textContent = 'L\'application ne répond pas.'; return; }
    let t;
    if (e.present) t = `Modèle présent (${Go(e.taille)})` + (e.charge ? `, chargé sur ${e.backend} en ${(e.msChargement / 1000).toFixed(1)} s` : e.enChargement ? ', en chargement…' : '') + '.';
    else if (e.telecharge != null) t = `Téléchargement ${e.statut || ''} : ${Mo(e.telecharge)} sur ${Mo(e.total > 0 ? e.total : e.tailleAttendue)}`
      + (e.statut === 'échoué' ? ` (raison ${e.raison}). Relance-le.` : '.');
    else t = `Pas de modèle. Il faut ${Go(e.tailleAttendue * 1.1)} de libre (il y a ${Go(e.libre)}).`;
    if (e.erreur) t += ` Erreur : ${e.erreur}`;
    t += ` Mémoire du téléphone : ${Go(e.memoire)}.`;
    elEtat.textContent = t;
    bTel.hidden = !!e.present || e.statut === 'en cours' || e.statut === 'en attente';
    bEss.hidden = !e.present;
    bEff.hidden = !e.present;
    if (!e.present && e.telecharge != null && e.statut !== 'échoué' || e.enChargement) minuteur = setTimeout(peindre, 2000);
  }
  bTel.addEventListener('click', () => {
    const r = iaLocale.telecharger(true);
    ajouter({ de: 'note', texte: r === 'lancé' ? 'Téléchargement du modèle lancé (Wi-Fi seulement). Android le poursuit même si tu fermes Florilège.'
      : r === 'place insuffisante' ? 'Pas assez de place dans le téléphone pour le modèle (2,6 Go et un peu plus).' : 'Le modèle est déjà là.' });
    setTimeout(peindre, 800);
  });
  bEff.addEventListener('click', () => { iaLocale.effacer(); ajouter({ de: 'note', texte: 'Modèle effacé du téléphone.' }); setTimeout(peindre, 800); });
  bEss.addEventListener('click', async () => {
    bEss.disabled = true;
    ajouter({ de: 'note', texte: 'Essai du modèle du téléphone : le premier chargement peut prendre une demi-minute.' });
    setTimeout(peindre, 500);
    const debut = Date.now();
    try {
      const texte = await iaLocale.priseLocale().envoyer([
        { role: 'system', content: 'Tu es Flora. Réponds en français, en trois phrases au plus.' },
        { role: 'user', content: 'Explique en trois phrases ce qu\'est un florilège, et pourquoi on en ferait un de sa propre vie.' },
      ]);
      const m = iaLocale.derniereMesure || {};
      ajouter({ de: 'flora', texte });
      ajouter({ de: 'note', texte: `Mesures : ${m.backend || '?'} ; chargement ${((m.msChargement || 0) / 1000).toFixed(1)} s ; premier morceau ${((m.msPremier || 0) / 1000).toFixed(1)} s ; `
        + `total ${((Date.now() - debut) / 1000).toFixed(1)} s ; ${texte.length} caractères` + (m.bench ? ` ; ${m.bench}` : '') + '.' });
    } catch (err) { ajouter({ de: 'note', texte: 'Essai raté : ' + err.message }); }
    bEss.disabled = false;
    peindre();
  });
  brancherRegard(() => setTimeout(peindre, 500));
  // l'état se rafraîchit quand on ouvre les commandes
  bulle.querySelector('.flora-bulle-commandes')?.addEventListener('toggle', peindre);
  peindre();
}

// Essai : Flora regarde une vidéo TikTok. L'application télécharge le fichier
// que joue le lecteur TikTok, en tire les images où l'écran change et le son ; le modèle du téléphone dit ce qui est dit, écrit
// et de quoi elle parle. Les images sont montrées sous la note, avec les mesures.
function brancherRegard(rafraichir) {
  const boite = bulle.querySelector('.flora-ia-regard');
  const champ = document.getElementById('flora-ia-regard-video');
  const bouton = document.getElementById('flora-ia-regarder');
  if (!boite || !iaLocale.peutRegarder()) return;
  boite.hidden = false;
  bouton.addEventListener('click', async () => {
    const numero = (champ.value.match(/(\d{15,21})/) || [])[1];
    if (!numero) { ajouter({ de: 'note', texte: 'Il faut le numéro de la vidéo (ou son lien complet, avec /video/…).' }); return; }
    bouton.disabled = true;
    const debut = Date.now();
    const note = ajouter({ de: 'note', texte: `Regard sur la vidéo ${numero} : ouverture…` });
    // l'état du regard est gardé dans la note elle-même : il survit au changement de fenêtre
    const maj = changement => majRegard(note.id, changement);
    let images = null;
    try {
      const texte = await iaLocale.regarder(numero, {
        surEtape: t => maj({ texte: `Regard sur la vidéo ${numero} : ${t}` }),
        surImages: o => { images = o; maj({ regard: { numero, images: o.images, tranches: o.tranches || 0, v: Date.now() } }); },
      });
      maj({ texte: `Regard sur la vidéo ${numero} : fini.` });
      const m = iaLocale.derniereMesure || {};
      ajouter({ de: 'flora', texte });
      const s = ms => ((ms || 0) / 1000).toFixed(1) + ' s';
      ajouter({ de: 'note', texte: `Mesures du regard : `
        + (images ? `${images.images} images (où l'écran change, sur ${images.sondees} sondées), `
          + (images.tranches ? `${Math.round(images.son)} s de son en ${images.tranches} tranche${images.tranches > 1 ? 's' : ''}, ` : images.erreurSon ? `son illisible (${images.erreurSon}), ` : 'pas de son, ')
          + `vidéo de ${Math.round(images.duree || 0)} s et ${((images.poids || 0) / 1e6).toFixed(1)} Mo ; `
          + `téléchargée en ${s(images.msTele)}, images en ${s(images.msImages)}, son en ${s(images.msSon)} ; ` : '')
        + `Gemma sur ${m.backend || '?'}${m.audio ? ', il entend' : ', il n\'entend pas'} : chargement ${s(m.msChargement)}, premier morceau ${s(m.msPremier)}, réponse en ${s(m.msTotal)}`
        + (m.lectureSeconde ? `, lecture ${Math.round(m.lectureSeconde)} jetons/s` : '')
        + ` ; en tout ${s(Date.now() - debut)}.` });
    } catch (err) { maj({ texte: `Regard sur la vidéo ${numero} : raté.` }); ajouter({ de: 'note', texte: 'Regard raté : ' + err.message }); }
    bouton.disabled = false;
    rafraichir();
  });
}

// Changer une note de regard (texte, images) : gardée dans le fil, repeinte à sa place.
function majRegard(id, changement) {
  const m = messages.find(x => x.id === id);
  if (!m) return;
  Object.assign(m, changement);
  ecrire(CLE_FIL, messages);
  const li = [...fil.children].find(x => x.dataset.id === id);
  if (li) { li.textContent = m.texte; bandeRegard(li, m.regard); }
}

// Sous la note d'un regard : les images que Gemma a vues, et le son qu'il a entendu
// (seulement tant qu'ils sont dans le téléphone : le regard suivant les remplace).
function bandeRegard(li, r) {
  if (!r?.images) return;
  const url = nom => new URL(`../__regard/${r.numero}-${nom}?r=${r.v || 0}`, location.href).href;
  const bande = document.createElement('div');
  bande.style.cssText = 'display:flex;gap:3px;overflow-x:auto;margin-top:6px';
  for (let k = 0; k < r.images; k++) {
    const img = document.createElement('img');
    img.src = url(`${k}.jpg`);
    img.style.cssText = 'height:96px;border-radius:4px;flex:none';
    img.onerror = () => img.remove();
    bande.append(img);
  }
  li.append(bande);
  for (let k = 0; k < (r.tranches || 0); k++) {
    const son = document.createElement('audio');
    son.controls = true;
    son.preload = 'none';
    son.src = url(`son${k}.wav`);
    son.style.cssText = 'display:block;width:100%;margin-top:4px';
    son.onerror = () => son.remove();
    li.append(son);
  }
}

// ── La poignée : tirer pour agrandir ou réduire ──────────────────────────────
function brancherPoignee() {
  const poignee = bulle.querySelector('.flora-bulle-poignee');
  let d = null;
  poignee.addEventListener('pointerdown', e => {
    e.preventDefault();
    d = { y: e.clientY, h: bulle.getBoundingClientRect().height, haut: bulle.classList.contains('vers-haut') };
    poignee.setPointerCapture(e.pointerId);
  });
  poignee.addEventListener('pointermove', e => {
    if (!d) return;
    // bulle sous la tête : la poignée est en bas, tirer vers le bas agrandit ; l'inverse au-dessus
    const h = d.h + (d.haut ? d.y - e.clientY : e.clientY - d.y);
    ample = 0;
    ecrire(CLE_HAUTEUR, Math.max(HAUTEUR_MIN, Math.round(h)));
    placerBulle();
  });
  const fin = () => { d = null; descendre(); };
  poignee.addEventListener('pointerup', fin);
  poignee.addEventListener('pointercancel', fin);
}

// ── La tête dans l'espace ────────────────────────────────────────────────────
// Accrochée, elle est dessinée où l'espace le dit, sans changer sa place
// retenue ; décrochée, elle y revient. Le doigt l'emporte toujours.
function suivre({ px, py, visible = true } = {}) {
  if (depart?.glisse || !Number.isFinite(px) || !Number.isFinite(py)) return;
  accrochee = true;
  pastille.classList.add('accrochee');
  pastille.style.left = (px - TAILLE / 2) + 'px';
  pastille.style.top = (py - TAILLE / 2) + 'px';
  pastille.style.visibility = visible ? '' : 'hidden';
  if (!visible) cacherReplie();
  if (ouverte()) placerBulle();
  if (replie.classList.contains('visible')) placerReplie();
}
function decrocher() {
  accrochee = false;
  pastille.classList.remove('accrochee');
  pastille.style.visibility = '';
  const pos = lire(CLE_POS, null);
  if (pos && Number.isFinite(pos.x)) placer(pos.x, pos.y);
  else { const r = pastille.getBoundingClientRect(); placer(r.left, r.top); }
}

// lasso : { debut(x, y), suivre(x, y), fin() } ; donné, l'appui long sur Flora le trace
// (on la promène autour de quelques mots) au lieu d'appeler appuiLong
// ── Le journal des plantages (Journal.java) ──────────────────────────────────
// Ce qui a fait tomber l'application depuis la dernière fois, dit au retour, dans la carte comme
// dans la bulle, à copier dans une séance (Perig, 12 déc. : « L'application Florilège s'est fermée,
// car elle comporte un bogue », sans rien d'autre ; pas de console sur le téléphone).
const CLE_PLANTAGES = 'florilege-plantages';
const fmtPlantage = new Intl.DateTimeFormat('fr-CA', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
export function lirePlantages(texte) {
  let l;
  try { l = JSON.parse(texte || '[]'); } catch (_) { return []; }
  return (Array.isArray(l) ? l : []).filter(p => p && Number.isFinite(+p.t));
}
// la première ligne de l'exception et la première ligne de chez nous (org.florilege)
export function resumePlantage(p) {
  const d = String(p.detail || '').split('\n').map(x => x.trim()).filter(Boolean);
  if (p.genre === 'moteur') return `${p.ou} : ${d[0] || 'le moteur des pages s\'est arrêté'}`;
  const chez = d.find(x => /^at org\.florilege\./.test(x));
  return [d[0] || 'exception', chez ? chez.replace(/^at org\.florilege\./, '') : ''].filter(Boolean).join(' · ');
}
export function texteDesPlantages(l) {
  return l.map(p => `${fmtPlantage.format(p.t)} · ${p.genre === 'moteur' ? 'moteur des pages, ' + p.ou : 'exception ' + (p.ou || '')} · appli ${p.appli || '?'} · Android ${p.android || '?'}\n${String(p.detail || '').trim()}`).join('\n\n');
}
function direPlantages() {
  const pont = typeof window.Florilege?.plantages === 'function' ? window.Florilege : typeof window.FloraBulle?.plantages === 'function' ? window.FloraBulle : null;
  if (!pont) return;
  let l = [];
  try { l = lirePlantages(pont.plantages()); } catch (_) { return; }
  if (!l.length) return;
  ecrire(CLE_PLANTAGES, texteDesPlantages(l));
  const n = l.length;
  direChoix({
    texte: `L'appli est tombée${n > 1 ? ` ${n} fois` : ''} depuis la dernière fois. Voici ce qu'elle a noté :\n\n`
      + l.slice(-3).map(p => `- ${fmtPlantage.format(p.t)} : ${resumePlantage(p)}`).join('\n')
      + '\n\nCopie le rapport et donne-le à qui développe : on saura où réparer.',
    choix: [['copier', 'Copier le rapport']], source: 'plantages', garde: ['copier'], annonce: true,
  });
}
ecouter('flora:choix', ({ source, cle } = {}) => {
  if (source === 'plantages' && cle === 'copier') copier(lire(CLE_PLANTAGES, '') || 'Plus rien de noté.');
});

export function initFlora({ appuiLong = () => {}, lasso = null, pied = '', seule: s = false } = {}) {
  seule = s;
  pastille = document.getElementById('flora');
  bulle = document.getElementById('bulle');
  fil = bulle.querySelector('.flora-bulle-fil');
  champ = document.getElementById('texte');
  boutonMode = document.getElementById('flora-bulle-mode');
  const elPied = bulle.querySelector('.pied');
  if (elPied) elPied.textContent = pied;

  messages = lire(CLE_FIL, []);
  if (!Array.isArray(messages)) messages = [];
  ligneNouvelles = document.createElement('button');
  ligneNouvelles.type = 'button'; ligneNouvelles.className = 'flora-nouvelles'; ligneNouvelles.hidden = true;
  ligneNouvelles.addEventListener('click', e => { e.stopPropagation(); entrerNouvelles(); });
  fil.before(ligneNouvelles);
  peindreNouvelles();
  peindreTout();
  synchroniserLemmes();
  changerMode(lire(CLE_MODE, 'dire') === 'poser' ? 'poser' : 'dire');

  // le guide de Flora (guide.js) : à la demande, pas à pas, et ce qui est neuf
  import('./guide.js?v=20261229-8').then(g => g.brancher({ direChoix, intercepter, copier, seule, ouvrir: () => ouvrir(true), fermer: () => ouvrir(false),
    fermerCommandes: () => { const d = bulle.querySelector('.flora-bulle-commandes'); for (let k = 0; k < 2 && d?.open; k++) d.querySelector('summary').click(); },
    aUnCerveau: () => { try { return !!localStorage.getItem(CLES.cleIA) || /local/.test(localStorage.getItem(CLES.cerveau) || ''); } catch (_) { return false; } },
  })).catch(() => { /* sans guide, Flora parle quand même */ });

  addEventListener('storage', e => {
    if (e.key === CLE_FIL) relireFil();
    if (e.key === CLE_NONLUS) peindreNonlus();
    if (e.key === CLE_NOUVELLES) peindreNouvelles();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { relireFil(); peindreNonlus(); peindreNouvelles(); }
    else if (seule && plierTout('', true)) ecrire(CLE_FIL, messages);   // la bulle seule se ferme : ses cartes se replient
  });

  // essais : ?flora-bulle-essai=1 charge une fausse Flora qui répond
  if (new URLSearchParams(location.search).has('flora-bulle-essai'))
    import('./flora-bulle-essai.js').then(m => m.lancer());

  setTimeout(direPlantages, 1200);   // ce qui a fait tomber l'application (Journal.java)
  // la correction de ce qui est dicté : la relecture en silence, les doutes à revoir, ce qu'elle retient
  // (pas de relecture dans la fenêtre de l'assistant : on y note vite, le modèle y pèserait ;
  // la note dictée est relue à la prochaine ouverture de Florilège ou de la bulle)
  dictees.brancher({ direChoix, ecouter, intercepter, retirerNouvelles, iaLocale, seule,
    verrou: seule && /[?&]verrou=1/.test(location.search), relire: !/[?&]assistant=1/.test(location.search) });
  // « descends dans le présent » : la carte y va elle-même (florilege.js) ; ici, il n'y a pas de carte
  if (seule) intercepter(texte => {
    if (!demandePresent(texte)) return false;
    ajouter({ de: 'flora', texte: 'Ta carte n\'est pas ouverte ici : je ne peux pas y descendre. Ouvre Florilège (**↗**, en haut) et redemande-le-moi.' });
    return true;
  }, { nom: 'present' });
  // la phrase collée à Flora se garde aussi d'ici ; ses aires demandent la carte (florilege.js)
  if (seule) airesFlora.brancher({ intercepter, direChoix, remplacerChoix, dire: texte => ajouter({ de: 'flora', texte }) });
  // ce que Flora sait, fait et guette (flora-savoir.js) : sa mémoire, son wiki, ses missions, ses veilles
  const { visiteDuJour } = floraRecolte.brancher({ dernierMot, intercepter, direChoix, remplacerChoix, dire: texte => { const m = ajouter({ de: 'flora', texte }); nouveauDeFlora(premiereLigne(texte), m?.id); }, planter, ouvrirVue: () => { if (!seule) ouvrir(false); }, seule });
  floraSavoir.brancher({ visiteDuJour, intercepter, direChoix, remplacerChoix, dire: texte => { const m = ajouter({ de: 'flora', texte }); nouveauDeFlora(premiereLigne(texte), m?.id); }, planter, ouvrirVue: () => { if (!seule) ouvrir(false); }, seule });
  // « mes jardins » : la page à part, par-dessus la carte ou la bulle ; rien n'en part à l'IA
  intercepter(texte => {
    if (!demandeJardins(texte)) return false;
    ajouter({ de: 'flora', texte: 'Voici tes jardins.' });
    jardinsPorte.ouvrir();
    return true;
  }, { premier: true, nom: 'jardins' });
  // « es-tu à jour ? » : l'espace répond (florilege.js) ; ici, la bulle, d'après ce qu'il a retenu
  if (seule) intercepter(texte => {
    if (!nouvelleAppli.demande(texte)) return false;
    nouvelleAppli.repondreSeule().then(direChoix);
    return true;
  }, { nom: 'version' });
  intercepter(parlerDois, { premier: true, nom: 'doi' });
  if (seule) {
    initSaisie(); bulle.classList.add('seule', 'visible');
    // ouverte, la bulle seule a tout lu
    compterNonlus(0);
    // téléphone verrouillé (?verrou=1, l'assistant) : note seule, ni écran ni presse-papiers lus
    const verrou = /[?&]verrou=1/.test(location.search);
    if (!verrou) { recevoirEcran(); lirePressePapiers(); }
    surveillerDois();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return;
      compterNonlus(0);
      if (!verrou) { recevoirEcran(); lirePressePapiers(); }
      surveillerDois();
    });
    // l'APK le signale quand la bulle prend le focus (le presse-papiers devient lisible)
    if (!verrou) addEventListener('flora-focus', lirePressePapiers);
    descendre(); return;
  }
  // dans Florilège : les liens proposés en arrière-plan dans TikTok, jamais vus, attendent dans les nouvelles
  capturesEnNouvelles();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) capturesEnNouvelles(); });

  surveillerDois();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) surveillerDois(); });

  // la tête : son anneau d'état (flora.css), le chiffre des non-lus, et le petit message replié
  pastille.dataset.etat = 'repos';
  pastilleNonlus = document.createElement('span');
  pastilleNonlus.className = 'flora-nonlus';
  pastille.append(pastilleNonlus);
  peindreNonlus();
  signeBouquet = initBouquetVue(pastille);
  replie = document.createElement('div');
  replie.className = 'flora-replie';
  replie.setAttribute('role', 'button');
  replie.addEventListener('click', () => ouvrir(true));
  document.body.append(replie);

  const pos = lire(CLE_POS, null);
  placer(...(pos && Number.isFinite(pos.x) ? [pos.x, pos.y] : [innerWidth - TAILLE - 14, innerHeight - TAILLE - 28]));

  pastille.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation();
    const r = pastille.getBoundingClientRect();
    depart = { px: e.clientX, py: e.clientY, cx: e.clientX, cy: e.clientY, x: r.left, y: r.top, glisse: false, long: false };
    depart.minuteur = setTimeout(() => {
      if (!depart || depart.glisse) return;
      depart.long = true;
      navigator.vibrate?.(30);
      if (lasso) { depart.lasso = true; cacherReplie(); lasso.debut(depart.cx, depart.cy); }
      else appuiLong();
    }, APPUI_LONG);
    pastille.setPointerCapture(e.pointerId);
  });
  pastille.addEventListener('pointermove', e => {
    if (!depart) return;
    depart.cx = e.clientX; depart.cy = e.clientY;
    if (depart.lasso) {   // le lasso : Flora suit le doigt, le trait la suit
      placer(e.clientX - TAILLE / 2, e.clientY - TAILLE / 2);
      lasso.suivre(e.clientX, e.clientY);
      return;
    }
    if (depart.long) return;
    const dx = e.clientX - depart.px, dy = e.clientY - depart.py;
    if (!depart.glisse && Math.hypot(dx, dy) < SEUIL_GLISSE) return;
    clearTimeout(depart.minuteur);
    if (!depart.glisse) { cacherReplie(); emettre('flora:levee', {}); if (!porte) montrerCoins(true); }
    depart.glisse = true;
    pastille.classList.add('portee');
    placer(depart.x + dx, depart.y + dy, coins.length > 0);
    const r = pastille.getBoundingClientRect();
    const sous = coinSous(r.left + r.width / 2, r.top + r.height / 2);
    for (const c of coins) c.el.classList.toggle('allume', c === sous);
    // l'espace dit ce qu'il y a dessous (la carte s'entoure d'or si Flora peut y faire quelque chose)
    emettre('flora:portee', { px: r.left + r.width / 2, py: r.top + r.height / 2 });
  });
  const fin = e => {
    if (!depart) return;
    clearTimeout(depart.minuteur);
    const { glisse, long } = depart;
    if (depart.lasso) {   // la boucle se ferme ; Flora regagne sa place
      const { x, y } = depart;
      depart = null;
      try { pastille.releasePointerCapture(e.pointerId); } catch (_) { /* rien */ }
      pastille.style.transition = 'left 0.35s cubic-bezier(.3,1.4,.5,1), top 0.35s cubic-bezier(.3,1.4,.5,1)';
      placer(x, y);
      setTimeout(() => { pastille.style.transition = ''; }, 400);
      lasso.fin();
      return;
    }
    const { x: x0, y: y0 } = depart;
    depart = null;
    pastille.classList.remove('portee');
    try { pastille.releasePointerCapture(e.pointerId); } catch (_) { /* rien */ }
    const r0 = pastille.getBoundingClientRect();
    const versCoin = glisse ? coinSous(r0.left + r0.width / 2, r0.top + r0.height / 2) : null;
    montrerCoins(false);
    if (versCoin) {   // un coin : elle regagne sa place, et le coin agit (l'aperçu, l'appli d'avant)
      pastille.style.transition = 'left 0.35s cubic-bezier(.3,1.4,.5,1), top 0.35s cubic-bezier(.3,1.4,.5,1)';
      placer(x0, y0);
      setTimeout(() => { pastille.style.transition = ''; }, 400);
      allerAuCoin(versCoin);
      return;
    }
    if (glisse) {
      porte = false;   // (l'espace pose la carte portée en entendant « lâchée »)
      // sortie à moitié vers la poche : elle revient dans l'écran (sa place, pas son rectangle,
      // encore agrandi de « portee »)
      placer(parseFloat(pastille.style.left), parseFloat(pastille.style.top));
      const r = pastille.getBoundingClientRect();
      ecrire(CLE_POS, { x: r.left, y: r.top });
      emettre('flora:lachee', { px: r.left + r.width / 2, py: r.top + r.height / 2 });
    } else if (!long && e.type === 'pointerup') ouvrir();
  };
  pastille.addEventListener('pointerup', fin);
  pastille.addEventListener('pointercancel', fin);
  // aucun geste de la pastille, de la bulle ou du petit message ne passe à la carte
  for (const el of [pastille, bulle, replie])
    for (const ev of ['pointerdown', 'touchstart', 'touchmove', 'wheel', 'click'])
      el.addEventListener(ev, e => e.stopPropagation(), { passive: ev.startsWith('touch') || ev === 'wheel' });

  ecouter('flora:suivre', suivre);
  ecouter('flora:decrocher', decrocher);

  // ce qu'on touche dans la bulle : compté ; une commande referme la bulle
  bulle.addEventListener('click', e => {
    const b = e.target.closest('button, a');
    if (!b || !b.id) return;
    const t = touches(); t[b.id] = (t[b.id] || 0) + 1; ecrire(CLE_TOUCHES, t);
    // sauf les vecteurs, dont on suit l'avancée dans la bulle, le guide et les sessions (Flora parle dans la bulle)
    if (b.closest('.flora-bulle-commandes') && !b.closest('.flora-vecteurs') && !['guide', 'essais', 'sessions'].includes(b.id)) setTimeout(() => ouvrir(false), 120);
  }, true);
  bulle.querySelector('select')?.addEventListener('change', e => {
    const t = touches(); t[e.target.id] = (t[e.target.id] || 0) + 1; ecrire(CLE_TOUCHES, t);
  });

  initSaisie();
  brancherCle();

  brancherPoignee();
  initMenu(bulle.querySelector('.flora-bulle-commandes'), touches);
  bulle.querySelector('.flora-bulle-commandes').addEventListener('toggle', () => { if (ouverte()) { placerBulle(); descendre(); } });

  // toucher la carte referme la bulle
  document.getElementById('scene').addEventListener('pointerdown', () => { if (ouverte()) ouvrir(false); });
  addEventListener('resize', () => {
    if (accrochee) return;
    const r = pastille.getBoundingClientRect(); placer(r.left, r.top);
  });
}
