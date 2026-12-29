// Le lien avec l'application Florilège (Android), quand la page y est ouverte.
//
// À quoi ça sert : l'export TikTok ne contient que des liens et des dates, et
// TikTok ne fournit plus d'image d'aperçu. L'application photographie donc
// elle-même chaque vidéo, lentement, dans un lecteur TikTok invisible, et
// garde ces captures dans le téléphone. La page lui dit quelles vidéos
// photographier (celles à l'écran d'abord, puis du présent vers le passé) et
// reçoit chaque capture à mesure qu'elle est faite.
//
// Dans un navigateur ordinaire, `window.Florilege` n'existe pas : rien ne se
// passe et les vidéos gardent leur dessin d'attente.

const pont = typeof window !== 'undefined' ? window.Florilege : undefined;
export const dansLAppli = !!pont;

export const idDe = lien => (String(lien).match(/\/video\/(\d+)/) || [])[1];
// L'application sert les captures à cette adresse, sur le même site que la page
// (sans quoi le navigateur interdirait de les peindre dans la carte).
// La grande (<id>.jpg) et la petite (<id>-p.jpg, pour les planches lointaines) ;
// `version` change l'adresse quand une capture est refaite.
export const urlCapture = (id, petite = false, version = 0) =>
  new URL(`../__capture/${id}${petite ? '-p' : ''}.jpg${version ? '?r=' + version : ''}`, location.href).href;

function appeler(f, ...args) {
  try { return pont ? pont[f](...args) : undefined; } catch (_) { return undefined; }
}
export function capturees() {
  try { return new Set(JSON.parse(appeler('capturees') || '[]')); } catch (_) { return new Set(); }
}
export const demander = ids => appeler('demander', JSON.stringify(ids));
export const prioriser = ids => appeler('prioriser', JSON.stringify(ids));
// En pause : plus rien demandé à TikTok. L'application (depuis le 11 déc.) ne photographie
// que si la page le demande ; une plus ancienne attend la prochaine capture des semaines.
export const suspendre = () => appeler('cadence', 2147483647);
export function etat() {
  try { return JSON.parse(appeler('etat') || 'null'); } catch (_) { return null; }
}
// L'application appelle window.florilegeCapture(id) après chaque capture.
export function quandCapturee(f) { if (typeof window !== 'undefined') window.florilegeCapture = f; }

// Réparer la capture d'une vidéo que le lecteur intégré de TikTok refuse (« Visiter
// TikTok pour voir la vidéo ») : l'application ouvre la vraie page de la vidéo par-dessus
// l'espace (Reparation.java) ; la personne garde l'image qu'elle veut, qui revient par
// window.florilegeCapture comme une capture ordinaire.
export const peutReparer = () => !!(pont && typeof pont.reparer === 'function');
// Réparer l'image d'une vidéo : dans l'application TikTok quand l'application le sait (Perig,
// 20 déc. : « il faudrait que ce soit pareil » que la série guidée, « un à la fois ») : une série
// d'une seule vidéo, la pastille photographie, puis retour dans Florilège. Sinon (pastille ou
// Liseuse absentes, ancienne application) : la réparation dans le lecteur à intégrer.
export function reparer(id, auteur = '') {
  if (pont && typeof pont.serieTikTok === 'function') {
    const r = appeler('serieTikTok', JSON.stringify([{ id: String(id), auteur: String(auteur || '') }]));
    if (r === 'ok') return 'tiktok';
    // repli sur l'ancienne réparation : la page le dit (window.florilegeRepli), jamais en silence
    try { window.florilegeRepli?.(r || 'sans réponse'); } catch (_) { /* rien */ }
  }
  return appeler('reparer', String(id), String(auteur || ''));
}
// Réparer en série (Serie.java) : une liste courte de { id, auteur }, une vidéo à la fois,
// l'image choisie seule ; l'application dit chaque pas par window.florilegeSerie({ quoi, … }).
export const peutSerie = () => !!(pont && typeof pont.reparerSerie === 'function');
export const reparerSerie = liste => appeler('reparerSerie', JSON.stringify(liste.map(v => ({ id: String(v.id), auteur: String(v.auteur || '') }))));
export const arreterSerie = () => appeler('arreterSerie');
// la série guidée dans l'application TikTok (SerieTikTok.java) : 'ok', ou ce qui manque
// ('pastille', 'liseuse', 'tiktok', 'vide')
export const peutSerieTikTok = () => !!(pont && typeof pont.serieTikTok === 'function');
export const serieTikTok = liste => appeler('serieTikTok', JSON.stringify(liste.map(v => ({ id: String(v.id), auteur: String(v.auteur || '') }))));
export function quandSerie(f) { if (typeof window !== 'undefined') window.florilegeSerie = f; }

// L'aperçu d'un lien noté (apercus.js) : l'application lit la page `page` (pour
// `adresse`) et répond par window.florilegeApercu(adresse, { statut, url, type, html?,
// image? }) ; elle garde ensuite l'image voulue et répond par
// window.florilegeApercuImage(adresse, nom). Un lien qu'elle ne peut pas lire se revoit
// à la main (Reparation.java) : window.florilegeApercuGarde(adresse, { titre,
// description, texte, site, url, image? }).
export const peutApercu = () => !!(pont && typeof pont.apercu === 'function');
export const apercu = (adresse, page) => appeler('apercu', String(adresse), String(page || adresse));
export const apercuImage = (adresse, image) => appeler('apercuImage', String(adresse), String(image));
export const peutRevoir = () => !!(pont && typeof pont.revoir === 'function');
export const revoir = adresse => appeler('revoir', String(adresse));
export function quandApercu(lu, image, garde) {
  if (typeof window === 'undefined') return;
  window.florilegeApercu = lu; window.florilegeApercuImage = image; window.florilegeApercuGarde = garde;
}

// La date de construction de l'application (AAAAMMJJ-HHMM), ou rien si elle
// est trop ancienne pour la dire.
export const versionAppli = () => appeler('version');

// Ce qui a été partagé vers Florilège depuis une autre application (texte,
// lien), gardé par l'application jusqu'à ce que la page le prenne : une liste
// de { texte, sujet, t }. L'application appelle window.florilegeRecu() quand un
// partage arrive pendant que la page est ouverte.
export function partages() {
  if (typeof window !== 'undefined' && window.florilegeVisite) return [];   // l'espace inventé ne prend pas les vrais partages (ils seraient perdus)
  try { return JSON.parse(appeler('partages') || '[]'); } catch (_) { return []; }
}
// Les vidéos lues en entier (LectureVideo.java, lectures.js), la plus récente d'abord ; l'application
// appelle window.florilegeLecture() quand l'une finit pendant que la page est ouverte.
export function lectures() {
  if (typeof window !== 'undefined' && window.florilegeVisite) return [];
  try { return JSON.parse(appeler('lectures') || '[]'); } catch (_) { return []; }
}
export function quandLecture(f) { if (typeof window !== 'undefined') window.florilegeLecture = f; }
export function quandPartage(f) { if (typeof window !== 'undefined') window.florilegeRecu = f; }

// Suivre un lien court TikTok (vt.tiktok.com/…) jusqu'au numéro de la vidéo :
// seule l'application le peut (une page n'a pas le droit de lire où mène un
// lien d'un autre site). Elle répond par window.florilegeResolu(lien, numéro,
// auteur), numéro vide si le lien ne mène à aucune vidéo.
export const peutResoudre = () => !!(pont && typeof pont.resoudre === 'function');
export const resoudre = lien => appeler('resoudre', lien);
export function quandResolu(f) { if (typeof window !== 'undefined') window.florilegeResolu = f; }
