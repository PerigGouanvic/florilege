// Réparer les images en série (Perig, 20 déc. : « ça ne peut pas se faire un par un, il y en
// a trop. Il faut faire une séance de réparation pour tout ce qui est dans le passé récent ou
// dans une période donnée »). Ici, ce qui se calcule sans l'espace : la période dite à Flora,
// les vidéos à réparer, les lots. L'application fait le reste (Serie.java).
//
// Choix de Perig (entrevue du 20 déc.) : l'image choisie seule, puis une planche de révision
// à la fin ; d'abord la dernière semaine ; l'écran occupé quelques minutes (un lot court) ;
// au premier refus de TikTok, arrêt net.

export const LOT = 15;          // une quinzaine de vidéos d'une traite (quelques minutes)
export const CLE = 'florilege-serie-v1';
// la série guidée dans TikTok : c'est Perig qui regarde et touche, sans risque d'être pris
// pour un robot ; une trentaine d'une traite, il arrête quand il veut
export const LOT_TIKTOK = 30;
const JOUR = 86400000;

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const sansAccent = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Une demande de réparation en série, dite à Flora : réparer (ou refaire) les images de
// plusieurs vidéos, ou « la réparation » à reprendre. « Répare son image », seule, reste la
// réparation d'une carte (florilege.js, DEMANDE_IMAGE).
export function estDemande(texte) {
  const t = sansAccent(String(texte || ''));
  if (/\b(?:reprend\w*|continu\w*|relanc\w*)\b.{0,25}\b(?:reparation|serie)\b/.test(t)) return true;
  if (/\breparations? en serie\b|\ben serie\b.{0,40}\bimages?\b/.test(t)) return true;
  if (!/\b(?:repar\w*|refai\w*)\b/.test(t)) return false;
  // « les images », « ces tik tok », « des TikTok des deux derniers jours »… (Perig, 20 déc. : « tik Tok »)
  if (/\b(?:les|des|ces|toutes|tous|mes|nos|plein de|beaucoup de)\b.{0,25}\b(?:images|videos|tik ?toks?|captures)\b/.test(t)) return true;
  return /\b(?:images?|videos?|tik ?toks?|captures?)\b/.test(t) && /\b(?:semaines?|mois|jours?|hier|aujourd'?hui|passes? recents?|serie|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\b/.test(t);
}
export const estReprise = texte => /\b(?:reprend\w*|continu\w*|relanc\w*)\b/.test(sansAccent(String(texte || '')));

// La période d'une demande : { debut, fin, nom } en millisecondes ; { recent: true } pour
// le passé récent (bornes données par la page) ; la dernière semaine sans rien de dit.
const NOMBRES = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, quinze: 15, vingt: 20, trente: 30 };
export function periodeDe(texte, maintenant = Date.now()) {
  const t = sansAccent(String(texte || '')).replace(/\b(un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|quinze|vingt|trente)\b(?= (?:derni\w+ )?(?:jours|semaines)\b)/g, (_, m) => NOMBRES[m]);
  const fin = maintenant;
  if (/\bpasses? recents?\b/.test(t)) return { recent: true, nom: 'le passé récent' };
  if (/\baujourd'?hui\b/.test(t)) { const d = new Date(maintenant); d.setHours(0, 0, 0, 0); return { debut: +d, fin, nom: 'aujourd\'hui' }; }
  if (/\bhier\b/.test(t)) { const d = new Date(maintenant); d.setHours(0, 0, 0, 0); return { debut: +d - JOUR, fin: +d, nom: 'hier' }; }
  let m = t.match(/\b(\d{1,3}) (?:derniers )?jours\b/);
  if (m) { const n = Math.max(1, +m[1]); return { debut: fin - n * JOUR, fin, nom: `les ${n} derniers jours` }; }
  m = t.match(/\b(\d{1,2}) (?:dernieres )?semaines\b/);
  if (m) { const n = Math.max(1, +m[1]); return { debut: fin - 7 * n * JOUR, fin, nom: `les ${n} dernières semaines` }; }
  for (let k = 0; k < 12; k++) {
    const re = new RegExp(`\\b${sansAccent(MOIS[k])}\\b(?:\\s+(\\d{4}))?`);
    m = t.match(re);
    if (!m) continue;
    const ici = new Date(maintenant);
    let an = m[1] ? +m[1] : ici.getFullYear();
    if (!m[1] && k > ici.getMonth()) an--;   // « novembre » en janvier : celui d'avant
    const debut = +new Date(an, k, 1), apres = +new Date(an, k + 1, 1);
    return { debut, fin: Math.min(apres, fin), nom: `${MOIS[k]} ${an}` };
  }
  if (/\b(?:dernier |ce )?mois\b/.test(t)) return { debut: fin - 30 * JOUR, fin, nom: 'le dernier mois' };
  return { debut: fin - 7 * JOUR, fin, nom: 'la dernière semaine' };
}

// Les vidéos à réparer : cartes = [{ idv, t, auteur, capturee, refus }] (refus : l'image
// est l'écran de refus de TikTok ; vrai, faux, ou null si illisible). Une bonne image
// n'est jamais remplacée : sans image, ou écran de refus, seulement. Une vidéo par numéro,
// de la plus récente à la plus ancienne ; celles qui ont échoué la dernière fois à la fin.
export function aReparer(cartes, { debut = -Infinity, fin = Infinity } = {}, echecs = []) {
  const vus = new Map();
  for (const c of cartes) {
    if (!c || !c.idv || !(c.t >= debut && c.t <= fin)) continue;
    const sorte = !c.capturee ? 'sans' : c.refus ? 'refus' : null;
    if (!sorte) { vus.set(c.idv, null); continue; }   // une bonne image, même partagée deux fois : on n'y touche pas
    if (vus.has(c.idv)) { const v = vus.get(c.idv); if (v && c.t > v.t) v.t = c.t; continue; }
    vus.set(c.idv, { id: c.idv, auteur: c.auteur || '', t: c.t, sorte });
  }
  const rate = new Set(echecs);
  return [...vus.values()].filter(Boolean)
    .sort((a, b) => (rate.has(a.id) - rate.has(b.id)) || b.t - a.t);
}

export function compte(liste) {
  const n = { sans: 0, refus: 0 };
  for (const v of liste) n[v.sorte]++;
  return n;
}

// La phrase de Flora avant de lancer
export function annonce(liste, nom) {
  if (!liste.length) return `Pour ${nom}, rien à réparer : toutes les vidéos ont une image.`;
  const n = compte(liste), lot = Math.min(LOT, liste.length);
  const parts = [];
  if (n.sans) parts.push(`${n.sans} sans image`);
  if (n.refus) parts.push(`${n.refus} avec l'écran de refus de TikTok`);
  const minutes = Math.max(1, Math.round(lot * 17 / 60));
  return `Pour ${nom}, ${liste.length} vidéo${liste.length > 1 ? 's' : ''} à réparer (${parts.join(', ')}). `
    + `J'en fais ${lot === liste.length ? (lot > 1 ? 'les ' + lot : 'une') : lot + ' maintenant'}, une à la fois, avec une pause entre deux : environ ${minutes} min, l'écran occupé. `
    + `Je choisis chaque image seule ; à la fin, une planche pour refaire celles qui ne vont pas. Au premier refus de TikTok, j'arrête net.`;
}

// La phrase de Flora avant la série guidée, dans l'application TikTok (Perig, 20 déc. :
// 4c, rappeler « Effacer l'affichage » ; 5a, toucher, deux touchers, le ×)
export function annonceTikTok(liste, nom) {
  if (!liste.length) return annonce(liste, nom);
  const n = compte(liste), lot = Math.min(LOT_TIKTOK, liste.length);
  const parts = [];
  if (n.sans) parts.push(`${n.sans} sans image`);
  if (n.refus) parts.push(`${n.refus} avec l'écran de refus de TikTok`);
  return `Pour ${nom}, ${liste.length} vidéo${liste.length > 1 ? 's' : ''} à réparer (${parts.join(', ')}). `
    + `Je les ouvre ${lot === liste.length ? '' : `(${lot} maintenant) `}une à une dans l'application TikTok. Quand l'image est bonne, touche-moi : je la photographie et j'ouvre la suivante. `
    + `Deux touchers : passer. Emporte-moi sur le × pour arrêter. Pour une image sans les inscriptions de TikTok : appui long sur la vidéo › Effacer l'affichage.`;
}

// Ce que Flora dit à la fin d'un lot
export function bilan({ faites = [], echecs = [], arret = null, refus = false } = {}, restantes = 0, { guidee = false } = {}) {
  const f = faites.length, e = echecs.length;
  let t = f ? `${f} image${f > 1 ? 's' : ''} réparée${f > 1 ? 's' : ''}` : 'Aucune image réparée';
  if (e) t += guidee ? `, ${e} passée${e > 1 ? 's' : ''}` : `, ${e} sans succès (bordées de rouge dans la planche : ce que j'ai vu)`;
  t += '.';
  if (refus) t += ` J'ai arrêté net : ${arret}. Je ne reprends que si tu me le demandes (« reprends la réparation »).`;
  else if (arret === 'toi') t += ' Arrêtée à ta demande.';
  else if (arret) t += ` Arrêtée : ${arret}.`;
  if (!refus && restantes > 0) t += ` Il en reste ${restantes} ; « reprends la réparation » pour le lot suivant.`;
  if (f || e) t += ' Voici la planche : touche une image pour la refaire à la main.';
  return t;
}

// L'état gardé d'une série à l'autre : la période et les vidéos qui ont échoué
export function lireEtat(magasin = globalThis.localStorage) {
  try { return JSON.parse(magasin.getItem(CLE) || 'null') || { echecs: [] }; } catch (_) { return { echecs: [] }; }
}
export function ecrireEtat(e, magasin = globalThis.localStorage) {
  try { magasin.setItem(CLE, JSON.stringify({ ...e, echecs: [...new Set(e.echecs || [])].slice(-500) })); } catch (_) { /* rien */ }
}
