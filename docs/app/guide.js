// Le guide de Flora (Perig, 10 déc. : « ça devrait être un guide pratique sur
// Flora donné par Flora », pour celles et ceux qui viendront après lui).
//
// Flora dit, dans sa bulle, ce qu'elle sait faire, une chose à la fois : le
// texte est dans guide.md, une fiche par fonction du manuel (mêmes groupes, mêmes
// titres), et la couleur vient du manuel. Trois façons d'y entrer :
// - quand on le lui demande : ⋯ › tout › Guide, ou « le guide », « fais-moi visiter »
//   (« qu'est-ce que tu sais faire ? » se discute avec elle, sans menu : flora-parler.js) ;
//   sans IA, une question qui touche une fiche (« comment je plie le
//   temps ? ») la reçoit aussi ; avec l'IA, Flora lit le guide (lecture « guide ») ;
// - d'elle-même, quand c'est neuf : à l'ouverture, une fiche nouvelle ou changée
//   depuis la dernière fois est annoncée (un non-lu), une seule fois ;
// - pas à pas : ‹ Précédent, Suivant ›, ☆ Mettre en favori (on y revient par
//   ★ Favoris), Arrêter la visite ; la visite se reprend où elle s'est arrêtée.
//
// Le mode essais (Outils › Essais) est pour le développement, et jetable : chaque
// fiche reçoit ✓ ½ ✗ ou … Plus tard (cet essai-là), avec un mot, et le bilan se copie pour la
// séance, qui change les couleurs du manuel. Tout ce qui le concerne est marqué
// « essais » ci-dessous.

import { lireManuel, texte as texteDuManuel } from './manuel.js?v=3';
import * as parler from './flora-parler.js?v=20261226-4';
import { charger as chargerOreille } from './flora-oreille.js?v=20261226-4';
import { ecouter } from './flora-contrat.js';
import { demande as demandeDuBloc, TITRES_SCENES } from './guide-bloc.js?v=4';
import * as bloc from './visite-bloc.js?v=3';   // la visite dans le bloc du guide, chez la personne (22 déc.)

const CLE_TEXTE = 'florilege-guide';           // la dernière copie de guide.md (hors ligne)
const CLE_ETAT = 'florilege-guide-etat';       // { vus, annonces : { titre: empreinte }, reprise, favoris: { titre: true } }
const CLE_ESSAIS = 'florilege-guide-essais';   // essais : { actif, res: { titre: { r, mot, quand, empreinte } } }
const SOURCE = 'guide';

const lire = (cle, d) => { try { return JSON.parse(localStorage.getItem(cle)) ?? d; } catch (_) { return d; } };
const ecrire = (cle, v) => { try { localStorage.setItem(cle, JSON.stringify(v)); } catch (_) { /* rien */ } };

export function empreinte(s) {
  let h = 0x811c9dc5;
  for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}

// guide.md et manuel.md → { intro, sections: [{ titre, fiches }], fiches: [{ titre, section, texte, couleur, empreinte, empreinteManuel }] }
export function assembler(guideMd, manuelMd = '') {
  const g = lireManuel(guideMd), m = lireManuel(manuelMd);
  const duManuel = new Map(m.sections.flatMap(s => s.entrees).map(e => [e.titre, e]));
  const sections = g.sections.map(s => ({ titre: s.titre, fiches: s.entrees.map(e => {
    const me = duManuel.get(e.titre);
    return { titre: e.titre, section: s.titre, texte: e.corps, couleur: me?.couleur || null,
      empreinte: empreinte(e.corps), empreinteManuel: me ? empreinte(me.corps) : '' };
  }) })).filter(s => s.fiches.length);
  return { intro: g.intro, sections, fiches: sections.flatMap(s => s.fiches) };
}

// Ce que dit la couleur, à qui découvre (sans le jargon du développement).
const NUANCE = { orange: 'C\'est tout neuf.', jaune: 'Ça marche en partie : on y travaille encore.', rouge: 'C\'est en pause pour l\'instant.' };
const POINT = { vert: '🟢', jaune: '🟡', orange: '🟠', rouge: '🔴' };

// ── chercher dans le guide, par les mots ──
const sansAccents = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const VIDES = new Set('les des une est pour que qui quoi comment dans avec sur pas par plus faire fais fait peux veux tu je moi mes mon ton tes ses son sait sais ca cela cette ces aux elle il ils elles nous vous leur leurs quand ou est-ce quest quel quelle quels quelles'.split(' '));
const motsDe = s => sansAccents(s).split(/[^a-z0-9]+/).filter(m => m.length >= 3 && !VIDES.has(m));
// un mot touche s'il commence pareil (pli, plier, plie) ; le titre compte plus que le texte
// (les mots de trois lettres, exactement)
const touche = (m, mots) => mots.some(x => x === m || (m.length >= 4 && x.length >= 4
  && (x.startsWith(m.slice(0, Math.max(4, m.length - 2))) || m.startsWith(x.slice(0, Math.max(4, x.length - 2))))));
export function chercher(g, question, n = 3) {
  const q = motsDe(question);
  if (!q.length) return [];
  return g.fiches.map(f => {
    const t = motsDe(f.titre + ' ' + f.section), x = motsDe(f.texte);
    let score = 0, dansTitre = 0;
    for (const m of q) { if (touche(m, t)) { score += 3; dansTitre++; } else if (touche(m, x)) score += 1; }
    return { f, score, dansTitre };
  }).filter(r => r.dansTitre || r.score >= 2).sort((a, b) => b.score - a.score).slice(0, n).map(r => r.f);
}

// Pour l'IA (lecture « guide ») : les sujets, ou les fiches qui touchent la question.
// Une petite IA choisit la fiche, par son numéro, et Flora la dit telle quelle : ces fiches sont
// déjà dans sa voix, et rien n'y est inventé. → { question(dit), lire(reponse) → fiche ou null }
export function aiguillage(g) {
  if (!g?.fiches?.length) return null;
  const l = g.fiches, liste = l.map((f, k) => `${k + 1}. ${f.titre}`).join('\n');
  return {
    question: dit => `Voici les fiches du mode d'emploi de Florilège (une carte du temps, avec Flora, son assistante) :\n0. aucune, ou tout le mode d'emploi en général\n${liste}\n\nQuelle fiche répond à cette question ? Réponds seulement par son numéro.\n\nQuestion : « ${String(dit).replace(/\s+/g, ' ').trim().slice(0, 300)} »`,
    lire: r => l[(String(r).match(/\d+/) || [])[0] - 1] || null,
  };
}
// un mot au moins de la question est-il dans la fiche ? (sinon, le numéro est tiré au hasard)
export const parente = (f, question) => { const t = motsDe(f.titre + ' ' + f.section + ' ' + f.texte); return motsDe(question).some(m => touche(m, t)); };
export function pourIA(g, mots = '') {
  if (!g || !g.fiches.length) return { pourIA: 'guide : le guide n\'a pas pu être lu.', memoire: 'guide : illisible.', note: 'Je n\'arrive pas à lire mon guide.' };
  const ligne = f => `### ${f.titre}${f.couleur && NUANCE[f.couleur] ? ` (${NUANCE[f.couleur]})` : ''}\n${f.texte}`;
  if (!String(mots).trim()) return {
    pourIA: 'guide : ce que tu sais faire, par groupes (dis-le avec tes mots ; la personne peut aussi toucher ⋯ › tout › Guide pour que tu le montres pas à pas) :\n'
      + g.sections.map(s => `- ${s.titre} : ${s.fiches.map(f => f.titre).join(' ; ')}`).join('\n'),
    memoire: 'guide : la liste des sujets.', note: 'Je relis mon guide.' };
  const r = chercher(g, mots);
  if (!r.length) return { pourIA: `guide « ${mots} » : aucune fiche ne correspond. Les sujets : ${g.fiches.map(f => f.titre).join(' ; ')}.`,
    memoire: `guide « ${mots} » : rien.`, note: `Je cherche « ${mots} » dans mon guide : rien.` };
  return { pourIA: `guide « ${mots} » (réponds avec ces instructions, dans tes mots, sans en inventer) :\n\n` + r.map(ligne).join('\n\n'),
    memoire: `guide « ${mots} » : ${r.map(f => f.titre).join(' ; ')}.`, note: `Je relis mon guide : « ${r[0].titre} ».` };
}

// ── le texte, lu à chaque ouverture ; la dernière copie sert hors ligne ──
let charge = null;
export function charger() {
  if (charge) return charge;
  charge = (async () => {
    let md = null;
    try {
      const r = await fetch(new URL('guide.md?r=' + Date.now().toString(36), import.meta.url));
      if (!r.ok) throw new Error(r.status);
      md = await r.text();
      try { localStorage.setItem(CLE_TEXTE, md); } catch (_) { /* rien */ }
    } catch (_) { md = localStorage.getItem(CLE_TEXTE); }
    if (!md) { charge = null; return null; }
    const manuel = await texteDuManuel().catch(() => '');
    return assembler(md, manuel || '');
  })();
  return charge;
}

// ── ce qui est neuf : une fiche jamais montrée, ou changée depuis ──
// reprise : où la visite s'est arrêtée ({ nom de la liste, titre de la fiche, propose : déjà proposée à l'ouverture }) ;
// favoris : les fonctions qu'on aime et qu'on veut essayer, pour y revenir (Perig, 10 déc.)
const etat = () => { const e = lire(CLE_ETAT, {}); return { ...e, vus: e.vus || {}, annonces: e.annonces || {}, reprise: e.reprise || null, favoris: e.favoris || {} }; };
const neuves = (g, e = etat()) => g.fiches.filter(f => e.vus[f.titre] !== f.empreinte);
function marquerVue(f, ou) { const e = etat(); e.vus[f.titre] = f.empreinte; if (ou) e.reprise = ou; ecrire(CLE_ETAT, e); }
const favorites = (g, e = etat()) => g.fiches.filter(f => e.favoris[f.titre]);

// ── essais (développement, jetable) ──
const essais = () => { const e = lire(CLE_ESSAIS, {}); return { actif: !!e.actif, res: e.res || {} }; };
const ecrireEssais = e => ecrire(CLE_ESSAIS, e);
const RESULTATS = { oui: ['✓', 'Ça marche'], partie: ['½', 'En partie'], non: ['✗', 'Non'], tard: ['…', 'Plus tard'] };
let passees = new Set();   // remises à plus tard pendant cette séance : on ne les repropose pas tout de suite
// à essayer : ce qui n'est pas vert, pas encore répondu pour cette version de la fonction (ou remis à plus tard)
const aEssayer = (g, e = essais()) => g.fiches.filter(f => f.couleur !== 'vert' && !passees.has(f.titre)
  && (!e.res[f.titre] || e.res[f.titre].r === 'tard' || e.res[f.titre].empreinte !== f.empreinteManuel));
const repondues = (g, e = essais()) => g.fiches.filter(f => e.res[f.titre] && e.res[f.titre].r !== 'tard');
export function bilan(g, e = essais(), quand = Date.now()) {
  const jour = new Intl.DateTimeFormat('fr-CA', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(quand);
  const lignes = [`Essais du guide (${jour}) :`];
  for (const r of ['oui', 'partie', 'non']) for (const f of g.fiches) {
    const x = e.res[f.titre];
    if (x && x.r === r) lignes.push(`${RESULTATS[r][0]} ${f.titre}${x.mot ? ' : ' + x.mot : ''}`);
  }
  const tard = g.fiches.filter(f => e.res[f.titre]?.r === 'tard').map(f => f.titre);
  if (tard.length) lignes.push('Plus tard : ' + tard.join(' ; '));
  const fav = favorites(g);
  if (fav.length) lignes.push('Favoris : ' + fav.map(f => f.titre).join(' ; '));
  return lignes.join('\n');
}

// ── Flora parle : la bulle (flora.js) prête ses cartes à toucher ──
let api = null, guide = null;
const dire = (texte, choix = [], plus = {}) => api.direChoix({ texte, choix, source: SOURCE, ...plus });
const PAR_TETE = new Set(['neuf', 'essayer']);   // ces listes se vident à mesure : on y prend la première
const listeDe = (g, nom) => nom === 'neuf' ? neuves(g) : nom === 'essayer' ? aEssayer(g) : nom === 'favoris' ? favorites(g)
  : (g.sections[+String(nom).split(':')[1]] || { fiches: [] }).fiches;
const nomListe = (g, nom) => nom === 'neuf' ? 'ce qui est neuf' : nom === 'essayer' ? 'ce qui est à essayer' : nom === 'favoris' ? 'tes favoris'
  : `« ${(g.sections[+String(nom).split(':')[1]] || {}).titre || ''} »`;

// Où reprendre la visite (par groupes) : la fiche montrée en dernier, retrouvée par son titre (le guide a pu
// changer). Quittée par « Arrêter la visite » ou « Sommaire », elle est lue : la reprise passe à la suivante (avancer).
// « Ce qui est neuf » et « À essayer » ont leur bouton, qui reprend déjà.
function ouReprendre(g, e = etat()) {
  const r = e.reprise;
  if (!r || !String(r.nom).startsWith('section:')) return null;
  for (const [s, sec] of g.sections.entries()) {
    const k = sec.fiches.findIndex(f => f.titre === r.titre);
    if (k >= 0) return { nom: `section:${s}`, s, k, f: sec.fiches[k] };
  }
  return null;
}
function avancer(g, e) {
  const o = ouReprendre(g, e);
  if (!o) return;
  const sec = g.sections[o.s], s = o.k + 1 < sec.fiches.length ? o.s : o.s + 1, k = s === o.s ? o.k + 1 : 0;
  const f = g.sections[s]?.fiches[k];
  e.reprise = f ? { ...e.reprise, nom: `section:${s}`, titre: f.titre } : null;   // au bout : la visite est finie
}
const COMMENT_REPRENDRE = 'Pour reprendre, dis-moi « reprends la visite », ou touche-moi, puis **⋯ › tout › Guide**.';
// Les mots des boutons (Perig, 10 déc. : « Plus tard » n'est pas clair pour qui découvre : la fiche ? la présentation ?)
const MOT = { precedent: '‹ Précédent', favori: '☆ Mettre en favori', enFavori: '★ En favori', arreter: 'Arrêter la visite',
  sommaire: 'Sommaire', fermer: 'Fermer le guide', pasMaintenant: 'Pas maintenant', montreMoi: '▶ Montre-moi', voir: '👁 Voir l\'espace' };
// la bascule ☆/★ d'une fiche (flora.js : un choix à deux mots ne clôt pas la carte)
const choixFavori = f => etat().favoris[f.titre] ? [`favori:${f.titre}`, MOT.enFavori, MOT.favori] : [`favori:${f.titre}`, MOT.favori, MOT.enFavori];

export function sommaire(g = guide, accueil = false) {
  if (!g) return;
  const e = essais(), n = neuves(g).length;
  const choix = [];
  const o = ouReprendre(g), nf = favorites(g).length;
  if (o && !accueil) choix.push(['reprendre', `Reprendre (« ${o.f.titre} »)`]);
  if (e.actif) {
    const k = aEssayer(g).length, b = repondues(g).length;
    if (k) choix.push(['liste:essayer:0', `À essayer (${k})`]);
    if (b) choix.push(['bilan', `Bilan (${b})`]);
  }
  if (nf) choix.push(['liste:favoris:0', `★ Favoris (${nf})`]);
  if (n && n < g.fiches.length) choix.push(['liste:neuf:0', `Ce qui est neuf (${n})`]);
  g.sections.forEach((s, k) => choix.push([`liste:section:${k}:0`, s.titre]));
  choix.push(['fin', MOT.fermer]);
  dire(accueil ? g.intro : o ? `Je peux te montrer ce que je sais faire, une chose à la fois. La visite reprend à « ${o.f.titre} » : on y va ?`
    : 'Je peux te montrer ce que je sais faire, une chose à la fois. Par où commencer ?', choix);
}

// La fiche k d'une liste (un groupe, les favoris). Les listes « neuf » et « essayer » se vident à mesure :
// on y prend la première.
function montrer(g, nom, k) {
  const liste = listeDe(g, nom);
  const parTete = PAR_TETE.has(nom);
  const i = parTete ? 0 : k;
  const f = liste[i];
  if (!f) {
    dire(nom === 'essayer' ? 'Plus rien à essayer pour l\'instant. Merci !' : `C'est tout pour ${nomListe(g, nom)}. Autre chose ?`, [['sommaire', MOT.sommaire], ['fin', MOT.fermer]]);
    return;
  }
  const s = String(nom).startsWith('section:') ? +nom.split(':')[1] : -1;
  marquerVue(f, s >= 0 ? { nom, titre: f.titre, propose: false } : null);   // la visite, par groupes
  const e = essais();
  // précédent : dans la liste ; au début d'un groupe, la dernière fiche du groupe d'avant
  const precedent = parTete ? null : i > 0 ? `liste:${nom}:${i - 1}`
    : s > 0 ? `liste:section:${s - 1}:${g.sections[s - 1].fiches.length - 1}` : null;
  const avant = precedent ? [[precedent, MOT.precedent]] : [];
  if (e.actif) {
    const x = e.res[f.titre];
    const deja = x && x.r !== 'tard' && x.empreinte === f.empreinteManuel ? `\n\n*Déjà essayé : ${RESULTATS[x.r][1].toLowerCase()}${x.mot ? ', « ' + x.mot + ' »' : ''}.*` : '';
    dire(`${POINT[f.couleur] || '⚪'} **${f.titre}**\n\n${f.texte}${deja}`,
      Object.entries(RESULTATS).map(([r, [sg, mot]]) => [`essai:${r}:${nom}:${i}:${f.titre}`, `${sg} ${mot}`])
        .concat(avant, [choixFavori(f), [`fin:essais:${nom}`, 'Arrêter']]),
      { champ: 'Un mot, si tu veux' });
    return;
  }
  const nuance = f.couleur && NUANCE[f.couleur] ? `\n\n*${NUANCE[f.couleur]}*` : '';
  scenes?.then(m => m.arreter());   // une autre fiche : la scène en cours s'arrête
  // dans l'espace inventé, une fiche qui a sa scène : Flora la montre (visite-scenes.js)
  dire(`**${f.titre}**\n\n${f.texte}${nuance}`, [...boutonScene(g, f, nom, i), ...avant, ...navigation(g, nom, i, f)]);
}
// Suivant ou Suite, la bascule ☆/★, Sommaire au bout d'une liste, Arrêter la visite
function navigation(g, nom, i, f) {
  const parTete = PAR_TETE.has(nom), liste = listeDe(g, nom);
  const reste = parTete ? liste.length - 1 : liste.length - 1 - i;
  const s = String(nom).startsWith('section:') ? +nom.split(':')[1] : -1;
  const apres = s >= 0 && g.sections[s + 1];   // au bout d'un groupe, la visite continue au groupe suivant
  const choix = [];
  if (reste > 0) choix.push([`liste:${nom}:${parTete ? 0 : i + 1}`, `Suivant (${reste}) ›`]);
  else if (apres) choix.push([`liste:section:${s + 1}:0`, `Suite : ${apres.titre} ›`]);
  if (f) choix.push(choixFavori(f));
  if (enVisite()) choix.push([`voir:${nom}:${i}`, MOT.voir]);
  if (reste <= 0) choix.push([s >= 0 ? 'sommaire:visite' : 'sommaire', MOT.sommaire]);
  choix.push([s >= 0 ? 'fin:visite' : nom === 'favoris' ? 'fin:favoris' : 'fin:neuf', MOT.arreter]);
  return choix;
}

// ── les mises en scène (visite-scenes.js), chargées seulement dans l'espace inventé ──
let scenes = null;
const aSaScene = titre => TITRES_SCENES.has(titre);
// ▶ Montre-moi, dans l'espace inventé seulement ; sans liste (une question), la fiche est prise dans son groupe
function boutonScene(g, f, nom, i) {
  if (!enVisite() || !aSaScene(f.titre)) return [];
  if (nom == null) { const s = g.sections.findIndex(x => x.fiches.includes(f)); nom = `section:${s}`; i = g.sections[s]?.fiches.indexOf(f); }
  return [[`scene:${nom}:${i}`, MOT.montreMoi]];
}
// l'espace inventé, sans la bulle : avec le tour de Flora (à l'arrivée), ou seul (👁 Voir l'espace)
function voirEspace(tour) {
  scenes ??= import('./visite-scenes.js?v=4');
  return scenes.then(m => m.accueillir({ tour, fermerBulle: () => api.fermer?.(), ouvrirBulle: () => api.ouvrir?.() }))
    .catch(() => 'impossible');
}
function jouerScene(g, nom, i) {
  const f = listeDe(g, nom)[PAR_TETE.has(nom) ? 0 : i];
  if (!f) return;
  scenes ??= import('./visite-scenes.js?v=4');
  scenes.then(m => m.jouer(f.titre, { fermerBulle: () => api.fermer?.(), ouvrirBulle: () => api.ouvrir?.() }))
    .then(r => r === 'arrete' ? null : dire(r === 'reussi' ? `✓ Réussi : « ${f.titre} ». On continue ?`
      : r === 'montre' ? 'Voilà. On continue ?'
      : r === 'passe' ? 'D\'accord, on passe.' : 'Je n\'arrive pas à le montrer ici.', navigation(g, nom, i)))
    .catch(() => dire('Je n\'arrive pas à le montrer ici.', navigation(g, nom, i)));
}

// ── la visite se fait dans l'espace inventé (Perig, 10 déc. : « toute la visite là-bas ») ──
// visite-isolement.js le met à part de l'espace de la personne et l'oublie en sortant.
// Restent sur place : la bulle seule, le mode essais (on essaie son propre espace),
// ?visite=non (les essais du guide), et une question posée à Flora.
const CLE_RETOUR = 'florilege-visite-retour', CLE_RENTREE = 'florilege-visite-rentree';   // posée par visite-isolement.js en sortant
const ATTENTE_DEPART = 1400;   // ms : le temps de lire où l'on va
export const enVisite = () => typeof window !== 'undefined' && !!window.florilegeVisite;
const surPlace = () => !api || api.seule || enVisite() || essais().actif || typeof document === 'undefined'
  || !document.getElementById('scene') || new URLSearchParams(location.search).get('visite') === 'non';
function visiter(g, nom, k, { scene = false, ici = true } = {}) {
  if (ici && dansLeBloc(g, nom, k, scene)) return;
  if (surPlace() || nom === 'essayer' || !listeDe(g, nom)[PAR_TETE.has(nom) ? 0 : k]) return montrer(g, nom, k);
  bloc.fermerLeBloc({ rester: true });   // on quitte cette page : le bloc se range
  try { localStorage.setItem(CLE_RETOUR, location.href); } catch (_) { /* rien */ }
  dire('Je t\'emmène dans un espace inventé, pour te montrer en vrai. Rien de ce qu\'on y fait ne touche le tien, et tout y est oublié en sortant : **Arrêter la visite** te ramène ici.');
  const q = new URLSearchParams(location.search);
  for (const x of ['export', 'versos', 'conversations', 'guide', 'focus']) q.delete(x);
  q.set('visite', '1'); q.set('neuve', '1'); q.set('jeu', 'riche'); q.set('fiche', `${nom}:${k}`);
  setTimeout(() => { location.href = location.pathname + '?' + q.toString(); }, ATTENTE_DEPART);
}
// ── la visite dans le bloc du guide (visite-bloc.js ; Perig, 22 déc.) ──
// Pour les groupes déjà mis en scène là : Flora vole de fiche en fiche dans la vraie carte. Les
// autres, un espace vide (pas de bloc) et la fiche des fenêtres à roulette (le bloc n'a pas de
// conversation) gardent l'espace inventé. Rend vrai si la visite s'y fait, ou si Flora le propose.
function dansLeBloc(g, nom, k, scene = false) {
  if (surPlace() || !String(nom).startsWith('section:')) return false;
  const s = +nom.split(':')[1], sec = g.sections[s];
  if (!sec?.fiches[k] || !bloc.visiteCeGroupe(sec.titre)) return false;
  const e = bloc.etatDuBloc();
  if (e === 'absent') return false;
  if (e === 'retire') {
    dire('Cette partie de la visite se fait dans le guide posé dans ton espace, et tu l\'as retiré. Je le remets ? « Retire le guide » l\'enlèvera de nouveau.',
      [[`remettre:${nom}:${k}`, 'Remets-le, on y va'], ['fin', MOT.pasMaintenant]]);
    return true;
  }
  visiterBloc(g, s, k, { fleur: k === 0 && !scene, scene });
  return true;
}
const apiBloc = g => ({ fermer: () => api.fermer?.(), arreter: () => arreterBloc(g) });
function arreterBloc(g) {
  bloc.fermerLeBloc();
  repondre(g, 'fin:visite');
}
async function visiterBloc(g, s, k, { fleur = false, detour = null, parLien = false, scene = false } = {}) {
  const sec = g.sections[s], a = apiBloc(g);
  if (fleur && !await bloc.montrerGroupe(a, { titre: sec.titre, n: sec.fiches.length })) return;
  // detour : une fiche atteinte par un lien ; la visite reprend à la fiche d'où l'on est parti
  const f = detour ? g.fiches.find(x => x.titre === detour) : sec.fiches[k];
  marquerVue(f, detour ? null : { nom: `section:${s}`, titre: f.titre, propose: false });
  const apres = g.sections[s + 1];
  const aller = (n, o) => () => visiterBloc(g, s, n, o);
  await bloc.montrerFiche(a, {
    titre: f.titre, rang: detour ? 0 : k + 1, total: sec.fiches.length,
    nuance: NUANCE[f.couleur] || '',
    favori: () => !!etat().favoris[f.titre],
    basculer: () => { const e = etat(); if (e.favoris[f.titre]) delete e.favoris[f.titre]; else e.favoris[f.titre] = true; ecrire(CLE_ETAT, e); },
    precedent: k > 0 ? aller(k - 1) : null,
    detour: detour ? { mot: `‹ Revenir à « ${sec.fiches[k].titre} »`, f: aller(k, { parLien: true }) } : null,
    suivant: k + 1 < sec.fiches.length ? { mot: 'Suivant ›', f: aller(k + 1) }
      : apres ? { mot: `Suite : ${apres.titre} ›`, f: () => { if (!bloc.visiteCeGroupe(apres.titre)) api.ouvrir?.(); visiter(g, `section:${s + 1}`, 0); } } : null,
    scene: !aSaScene(f.titre) ? '' : bloc.SCENES_BLOC[f.titre] ? 'bloc' : 'invente',
    jouer: scene && !!bloc.SCENES_BLOC[f.titre],
    inventer: () => {
      const s2 = g.sections.findIndex(x => x.fiches.includes(f));
      bloc.fermerLeBloc(); api.ouvrir?.();
      visiter(g, `section:${s2}`, g.sections[s2].fiches.indexOf(f), { ici: false });
    },
    versFiche: titre => visiterBloc(g, s, k, { detour: titre === sec.fiches[k].titre ? null : titre, parLien: true }),
  }, { parLien });
}

// le labo du surplomb (labo-surplomb.js) : dans l'espace inventé, sans fiche
function allerAuLabo() {
  if (typeof document === 'undefined' || !document.getElementById('scene')) { dire('Le labo du surplomb s\'ouvre dans l\'espace, pas dans la bulle seule.'); return; }
  const q = new URLSearchParams(location.search);
  if (enVisite() && q.get('labo') === 'surplomb') { dire('Le labo est ouvert : ses réglages sont en bas de l\'écran.'); return; }
  if (!enVisite()) { try { localStorage.setItem(CLE_RETOUR, location.href); } catch (_) { /* rien */ } }
  dire('Je t\'emmène au labo du surplomb, dans l\'espace inventé. **Espace inventé · Rentrer chez moi**, en haut, te ramène.');
  for (const x of ['export', 'versos', 'conversations', 'guide', 'focus', 'fiche']) q.delete(x);
  q.set('visite', '1'); if (!enVisite()) q.set('neuve', '1'); q.set('jeu', 'riche'); q.set('labo', 'surplomb');
  setTimeout(() => { location.href = location.pathname + '?' + q.toString(); }, ATTENTE_DEPART);
}
// sortir de la visite : on rentre chez soi (visite-isolement.js efface tout)
function rentrer() {
  dire('On rentre chez toi.');
  setTimeout(() => window.florilegeVisite.sortir(), 900);
}

function repondre(g, cle, mot) {
  const [quoi, ...r] = cle.split(':');
  if (quoi === 'sommaire') {
    if (r[0] === 'visite') { const e = etat(); avancer(g, e); ecrire(CLE_ETAT, e); }
    return sommaire(g);
  }
  if (quoi === 'fin') {
    // arrêtée en route : Flora dit comment revenir, et ne le reproposera pas d'elle-même
    if (r[0] === 'visite' || r[0] === 'essais') {
      const e = etat();
      if (r[0] === 'visite') avancer(g, e);   // essais : « Arrêter » sans réponse, la fiche reste à reprendre
      if (e.reprise && (r[0] === 'visite' || r[1] === 'section')) e.reprise.propose = true;
      ecrire(CLE_ETAT, e);
      if (enVisite() && r[0] === 'visite') return rentrer();
      if (r[1] === 'essayer') dire('D\'accord. Les essais reprennent quand tu veux : touche-moi, puis **⋯ › tout › Guide**, **À essayer**.');
      else if (ouReprendre(g, e)) dire(`D'accord, on s'arrête là. ${COMMENT_REPRENDRE}`);
    }
    if (enVisite() && (r[0] === 'favoris' || r[0] === 'neuf')) return rentrer();
    if (r[0] === 'favoris') dire('D\'accord. Tes favoris t\'attendent : touche-moi, puis **⋯ › tout › Guide**, **★ Favoris**, ou dis-moi « mes favoris ».');
    return;
  }
  if (quoi === 'favori') {
    // la bascule : le mot montré dit l'état (★ en favori)
    const titre = r.join(':'), oui = String(mot).startsWith('★');
    const e = etat();
    if (oui) e.favoris[titre] = true; else delete e.favoris[titre];
    const premier = oui && !e.favoriDit;
    if (premier) e.favoriDit = true;
    ecrire(CLE_ETAT, e);
    if (premier) dire('C\'est noté, je garde tes favoris. Pour y revenir : touche-moi, puis **⋯ › tout › Guide**, **★ Favoris**, ou dis-moi « mes favoris ».');
    return;
  }
  if (quoi === 'voir') {
    const k = +r.pop() || 0, nom = r.join(':');
    return voirEspace(false).then(x => { if (x !== 'arrete') montrer(g, nom, k); });
  }
  if (quoi === 'scene') {
    const k = +r.pop() || 0;
    return jouerScene(g, r.join(':'), k);
  }
  if (quoi === 'remettre') {
    const k = +r.pop() || 0;
    if (bloc.remettreLeBloc()) return visiter(g, r.join(':'), k);
    return dire('Je n\'arrive pas à remettre le guide pour l\'instant ; il reviendra à la prochaine ouverture.');
  }
  if (quoi === 'reprendre') { const o = ouReprendre(g); return o ? visiter(g, o.nom, o.k) : sommaire(g); }
  if (quoi === 'liste') {
    const nom = r[0] === 'section' ? `section:${r[1]}` : r[0];
    const k = +(r[0] === 'section' ? r[2] : r[1]) || 0;
    // entrer dans une liste (k = 0, ou la reprise) emmène dans l'espace inventé ; dans la visite, on y est
    return (k === 0 || bloc.enCoursDansLeBloc()) && r[0] !== 'essayer' ? visiter(g, nom, k) : montrer(g, nom, k);
  }
  if (quoi === 'bilan') {
    const texte = bilan(g);
    dire('```\n' + texte + '\n```', [['copier-bilan', 'Copier'], ['effacer-essais', 'Tout effacer'], ['fin', 'Fermer']]);
    return;
  }
  if (quoi === 'copier-bilan') { api.copier(bilan(g)); return; }
  if (quoi === 'effacer-essais') { const e = essais(); e.res = {}; ecrireEssais(e); passees = new Set(); dire('Les résultats des essais sont effacés.'); return; }
  if (quoi === 'essai') {
    // essai:<résultat>:<liste…>:<k>:<titre> ; la liste peut être « section:3 »
    const [res, ...suite] = r;
    const titre = suite.slice(suite[0] === 'section' ? 3 : 2).join(':');
    const nom = suite[0] === 'section' ? `section:${suite[1]}` : suite[0];
    const k = +(suite[0] === 'section' ? suite[2] : suite[1]) || 0;
    const f = g.fiches.find(x => x.titre === titre);
    if (f && RESULTATS[res]) {
      const e = essais();
      e.res[f.titre] = { r: res, mot: mot || '', quand: Date.now(), empreinte: f.empreinteManuel };
      ecrireEssais(e);
      if (res === 'tard') passees.add(f.titre);
    }
    return montrer(g, nom, nom === 'neuf' || nom === 'essayer' ? 0 : k + 1);
  }
}

// À l'ouverture : ce qui est neuf, dit une fois (un non-lu). La première fois, Flora se présente.
export function annoncer(g = guide) {
  if (!g) return false;
  const e = etat();
  const nouv = neuves(g, e).filter(f => e.annonces[f.titre] !== f.empreinte);
  if (!nouv.length) {
    // une visite interrompue sans « Arrêter la visite » (bulle fermée, page rechargée) : proposée une fois
    const o = e.reprise && !e.reprise.propose && ouReprendre(g, e);
    if (!o) return false;
    e.reprise.propose = true;
    ecrire(CLE_ETAT, e);
    dire(`La visite s'était arrêtée en route. Elle reprend à « ${o.f.titre} » : on y va ?`, [['reprendre', 'Reprendre'], ['fin', MOT.pasMaintenant]], { nouvelle: 'guide' });
    return true;
  }
  for (const f of nouv) e.annonces[f.titre] = f.empreinte;
  const jamais = !Object.keys(e.vus).length && nouv.length === g.fiches.length;
  // pour qui arrive, rien n'est « neuf » : tout est à découvrir, par groupes ; le neuf viendra ensuite
  if (jamais) for (const f of g.fiches) e.vus[f.titre] = f.empreinte;
  ecrire(CLE_ETAT, e);
  if (jamais) {
    dire(g.intro, [['liste:section:0:0', 'Par le début'], ['sommaire', 'Tout ce que je sais faire'], ['fin', MOT.pasMaintenant]], { annonce: true });
    return true;
  }
  const noms = nouv.slice(0, 3).map(f => `« ${f.titre} »`);
  const autres = nouv.length - noms.length;
  const liste = noms.length > 1 ? noms.slice(0, -1).join(', ') + (autres ? ', ' : ' et ') + noms.at(-1) : noms[0];
  dire(`J'ai appris du nouveau : ${liste}${autres ? ` et ${autres} autre${autres > 1 ? 's' : ''}` : ''}. Je te montre ?`,
    [['liste:neuf:0', 'Montre-moi'], ['fin', MOT.pasMaintenant]], { nouvelle: 'guide' });   // pas dans le fil : « N nouvelles » (Perig, 14 déc.)
  return true;
}

// Ce qu'on dit à Flora et que le guide prend sans l'IA (Perig, 10 déc. : « on refait la visite »
// est parti à l'IA, qui a cherché une note). Un verbe, puis la visite ou le guide à trois mots au plus.
const APRES = String.raw`\w*(?:-(?:moi|nous))?\s+(?:\S+\s+){0,3}?(?:la |le |ma |ta |notre |cette )?(?:visite|guide)\b`;
const REPRENDRE = new RegExp(String.raw`(?:reprend|continu|relanc|poursui)${APRES}|la suite (?:de )?(?:la visite|du guide)|o[uù] (?:est-ce qu.)?on en [ée]tai|o[uù] en [ée]tai`, 'i');
const RECOMMENCER = new RegExp(String.raw`(?:recommen[cç]|redémarr|redemarr|repart|rejou)${APRES}`, 'i');
const REFAIRE = new RegExp(String.raw`(?:refai|re-fai)${APRES}`, 'i');
// « la visite » seule, ou suivie de ce qui la dit (et pas « la visite chez Camille ») ; « visite guidée »
const VISITE = /\bvisite guid[ée]e\b|\b(?:la|ta|cette|notre|une|ma) visite(?=\s*(?:guid|du guide|de flora|depuis|du début|au début|à zéro|de zéro|[.!?…,]|$))|\bfai\w*[- ]?moi visiter\b/i;
const DU_DEBUT = /depuis le début|du début|au début|à zéro|de zéro/i;
const ENCORE = /\b(?:reprend|continu|relanc|poursui)\w*|\bla suite\b/i;
const DEMANDE_GUIDE = /(ton guide|le guide|fais.?moi (la |une )?visite)/i;
const FAVORIS = /\b(mes|tes|les) favoris\b/i;
const LABO = /^\s*(?:(?:ouvre|montre)(?:-moi)?\s+)?(?:le\s+)?labo(?:ratoire)?\s+(?:du\s+)?surplomb\s*[.!]?\s*$/i;
const MODE_ESSAIS = /^\s*(mode )?essais?\s*:?\s*(oui|non|on|off)?\s*[.!]?\s*$/i;
// Ce que demande la phrase : { quoi: essais | labo | favoris | recommencer | refaire | reprendre | guide } ou null.
export function commandeDuGuide(texte) {
  const t = String(texte || '').trim();
  if (demandeDuBloc(t)) return null;   // « retire le guide », « remets le guide » : le bloc dans l'espace (florilege.js)
  const m = MODE_ESSAIS.exec(t);
  if (m) return { quoi: 'essais', oui: m[2] ? /^(oui|on)$/i.test(m[2]) : undefined };
  if (LABO.test(t)) return { quoi: 'labo' };
  if (FAVORIS.test(t)) return { quoi: 'favoris' };
  const court = t.split(/\s+/).length <= 10;
  if (RECOMMENCER.test(t) || (court && VISITE.test(t) && DU_DEBUT.test(t))) return { quoi: 'recommencer' };
  if (REFAIRE.test(t)) return { quoi: 'refaire' };   // le début, ou là où on s'était arrêté ? Flora demande
  if (REPRENDRE.test(t) || (court && VISITE.test(t) && ENCORE.test(t))) return { quoi: 'reprendre' };
  if (DEMANDE_GUIDE.test(t) || (court && VISITE.test(t))) return { quoi: 'guide' };
  return null;
}
function intercepter(texte) {
  if (!guide) return false;
  const c = commandeDuGuide(texte);
  if (c?.quoi === 'essais') { basculerEssais(c.oui); return true; }
  if (c?.quoi === 'labo') { allerAuLabo(); return true; }
  if (c?.quoi === 'favoris') {
    if (favorites(guide).length) visiter(guide, 'favoris', 0);
    else dire('Tu n\'as pas encore de favori : dans le guide, touche **☆ Mettre en favori** sous une fiche qui te plaît.', [['sommaire', 'Tout le guide']]);
    return true;
  }
  if (c?.quoi === 'recommencer') { visiter(guide, 'section:0', 0); return true; }
  if (c?.quoi === 'refaire') {
    const o = ouReprendre(guide);
    if (!o) visiter(guide, 'section:0', 0);
    else dire(`On reprend à « ${o.f.titre} », ou on repart du début ?`, [['reprendre', `Reprendre à « ${o.f.titre} »`], ['liste:section:0:0', 'Depuis le début'], ['fin', MOT.pasMaintenant]]);
    return true;
  }
  if (c?.quoi === 'reprendre') { repondre(guide, 'reprendre'); return true; }
  if (c?.quoi === 'guide') { sommaire(guide); return true; }
  // sans IA, on parle quand même d'elle : ses répliques sont écrites (flora-parler.js)
  if (!api.aUnCerveau()) {
    const etat = parler.lire(), ouverte = !!etat.fin, o = parler.comprendre(texte, { etat, ouverte }) ? null : parler.parOreille(texte, { etat, ouverte }), sens = o ? (o.sur === 'oui' ? o.sens : null) : parler.comprendre(texte, { etat, ouverte });
    if (sens) {
      const r = parler.repliquer(sens, etat, { essayer: false, sansIA: true, ouverte, couleurs: Object.fromEntries(guide.fiches.map(f => [f.titre, f.couleur])), fiches: Object.fromEntries(guide.fiches.map(f => [f.titre, f.texte])) });
      parler.garder(r.etat); dire(r.texte, []);
      return true;
    }
    if (parler.lire().fin) parler.garder({ ...etat, fin: '' });
  }
  // sans IA, une question qui touche une fiche la reçoit (avec l'IA, elle lit le guide elle-même)
  if (!api.aUnCerveau() && /\?|comment|où|ou est|je (peux|voudrais|veux)|aide/i.test(texte)) {
    const r = chercher(guide, texte, 1);
    if (r.length) {
      const f = r[0], suite = parler.suivreFiche(parler.lire(), f.titre, f.texte);
      marquerVue(f); if (suite) parler.garder(suite);
      dire(`Voici ce que je sais là-dessus.\n\n**${f.titre}**\n\n${f.texte}`, [...boutonScene(guide, f), choixFavori(f), ['sommaire', 'Tout le guide'], ['fin', 'Merci']]);
      return true;
    }
  }
  return false;
}

// essais : le réglage (Outils › Essais, ou « mode essais » dit à Flora)
export function basculerEssais(oui) {
  const e = essais();
  e.actif = oui === undefined ? !e.actif : !!oui;
  ecrireEssais(e);
  peindreBoutonEssais();
  if (!guide) return e.actif;
  const k = aEssayer(guide).length;
  dire(e.actif ? `Mode essais : oui. Je te montre une chose à la fois, et tu me dis si elle marche (✓ ½ ✗), ou plus tard. Le bilan se copie pour la séance.${k ? ` ${k} choses à essayer.` : ''}`
    : 'Mode essais : non. Les résultats restent gardés.', e.actif && k ? [['liste:essayer:0', `À essayer (${k})`], ['fin', MOT.pasMaintenant]] : []);
  return e.actif;
}
function peindreBoutonEssais() {
  const b = typeof document !== 'undefined' && document.getElementById('essais');
  if (b) b.textContent = essais().actif ? 'Essais : oui' : 'Essais : non';
}

// Branché par flora.js (initFlora), dans la carte et dans la bulle seule.
//   { direChoix, intercepter, copier, fermerCommandes, aUnCerveau, seule, ouvrir }
export async function brancher(a) {
  chargerOreille();   // sans IA, Flora parle quand même d'elle : son oreille doit être prête
  api = a;
  ecouter('flora:choix', ({ source, cle, mot }) => {
    if (source !== SOURCE) return;
    (guide ? Promise.resolve(guide) : charger()).then(g => { if (g) { guide = g; repondre(g, cle, mot); } });
  });
  a.intercepter(intercepter, { nom: 'guide', dernier: true });
  // ▶ Montre-moi sur la carte d'une fonction, dans le guide de l'espace (guide-bloc.js, florilege.js) :
  // la visite part de cette fiche, dans l'espace inventé, où Flora la montre
  ecouter('flora:guide-montre', ({ titre }) => {
    (guide ? Promise.resolve(guide) : charger()).then(g => {
      if (!g) return;
      guide = g;
      const s = g.sections.findIndex(x => x.fiches.some(f => f.titre === titre));
      if (s < 0) return;
      a.ouvrir?.();
      visiter(g, `section:${s}`, g.sections[s].fiches.findIndex(f => f.titre === titre), { scene: true });
    });
  });
  const bouton = document.getElementById('guide');
  if (bouton) bouton.addEventListener('click', () => { a.fermerCommandes(); charger().then(g => { if (g) { guide = g; sommaire(g); } else dire('Je n\'arrive pas à lire mon guide (hors ligne ?).'); }); });
  const be = document.getElementById('essais');
  if (be) { peindreBoutonEssais(); be.addEventListener('click', () => { a.fermerCommandes(); basculerEssais(); }); }
  guide = await charger();
  if (guide && enVisite()) {
    // ?fiche=<liste>:<k> : la fiche par laquelle on entre ; ôtée de l'adresse (un rechargement garde le fil)
    const q = new URLSearchParams(location.search), fiche = q.get('fiche');
    if (fiche) {
      q.delete('fiche');
      history.replaceState(history.state, '', location.pathname + '?' + q.toString());
      const morceaux = fiche.split(':'), k = +morceaux.pop() || 0;
      // d'abord l'espace lui-même : la bulle rangée, Flora en fait le tour ; puis la fiche
      dire('Bienvenue dans l\'espace inventé.');
      voirEspace(true).then(r => { if (r !== 'arrete') { a.ouvrir?.(); montrer(guide, morceaux.join(':'), k); } });
    }
    return guide;
  }
  if (guide && lire(CLE_RENTREE, null)) {
    try { localStorage.removeItem(CLE_RENTREE); } catch (_) { /* rien */ }
    const o = ouReprendre(guide);
    dire(o ? `Te revoilà chez toi. La visite reprendra à « ${o.f.titre} » quand tu veux.` : 'Te revoilà chez toi.',
      o ? [['reprendre', 'Reprendre la visite'], ['fin', MOT.pasMaintenant]] : [], { annonce: true });
    return guide;
  }
  // les essais automatiques du navigateur n'ont pas d'annonce spontanée (elle viendrait
  // au milieu de ce qu'ils vérifient) ; ?guide=annonce la force
  const forcer = new URLSearchParams(location.search).get('guide') === 'annonce';
  if (guide && (forcer || !navigator.webdriver)) setTimeout(() => annoncer(guide), a.seule ? 300 : 2500);
  return guide;
}

// pour les essais
export const _ = { neuves, aEssayer, repondues, favorites: g => favorites(g || guide), etat, essais, ouReprendre: g => ouReprendre(g || guide), montrer: (nom, k) => montrer(guide, nom, k), get guide() { return guide; } };
