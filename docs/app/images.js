// Les images reçues : partagées vers Florilège, copiées dans le presse-papiers,
// ou appelées par adresse dans une fleur.
//
// À quoi ça sert : une image qu'on veut garder devient une spica comme une
// photo, posée à l'heure où elle a été prise (son en-tête EXIF, sinon son nom
// de fichier), à défaut à l'heure où on l'a reçue. L'application (APK) en
// garde une copie, nommée par son empreinte, et la range dans le dossier de
// sauvegarde ; la page la lit à l'adresse …/__image/<nom>. Une image d'un
// autre site, dans une fleur, passe par …/__distante/?u=<adresse> : gardée
// elle aussi, et peinte dans la carte (le navigateur interdit de peindre dans
// la carte une image d'un autre site servie directement).
//
// Les images reçues vivent dans la liste des écrits (florilege-ecrits-v1),
// avec le champ `image` : elles en partagent la garde, la sauvegarde et le
// passage entre la bulle et la carte.

import { lireExif, dateExif, dateNomFichier } from './photos.js?v=12';

const dansLAppli = typeof window !== 'undefined' && !!(window.Florilege || window.FloraBulle);
export const CLE_ECRITS = 'florilege-ecrits-v1';

export const urlImage = nom => new URL(`../__image/${nom}`, location.href).href;
export const urlDistante = adresse => new URL(`../__distante/?u=${encodeURIComponent(adresse)}`, location.href).href;
// L'adresse à laquelle la page peut lire une image d'une fleur : gardée par
// l'application, sinon telle quelle (affichable, mais pas peinte dans la carte).
// Les images et les photos de sessions de l'application (…/__image/, …/__session/) : telles quelles.
export const adresseLisible = u => (dansLAppli && /^https?:\/\//i.test(u) && !/\/__(?:image|session)\//.test(u) ? urlDistante(u) : u);
export const peutPeindreDistante = () => dansLAppli;

// Ce que l'image dit d'elle-même : la date de prise de vue, l'orientation, la taille.
export async function decrire(nom, nomFichier = '') {
  const d = { tPrise: null, sourceDate: 'reception', orientation: 1 };
  try {
    const r = await fetch(urlImage(nom));
    if (r.ok) {
      const ex = lireExif(await (await r.blob()).slice(0, 256 * 1024).arrayBuffer());
      const t = dateExif(ex.datePrise, ex.decalage);
      if (Number.isFinite(t)) { d.tPrise = t; d.sourceDate = 'exif'; }
      if (ex.orientation) d.orientation = ex.orientation;
      const o = d.orientation;
      if (ex.largeur && ex.hauteur) { d.largeur = o >= 5 ? ex.hauteur : ex.largeur; d.hauteur = o >= 5 ? ex.largeur : ex.hauteur; }
    }
  } catch (_) { /* illisible : on garde l'heure de réception */ }
  if (!d.tPrise && nomFichier) {
    const n = dateNomFichier(nomFichier);
    if (n) { d.tPrise = n.t; d.sourceDate = n.jour ? 'jour' : 'nom'; }
  }
  return d;
}

// L'entrée de la liste des écrits pour une image reçue (`recu` : quand).
export async function entree({ image, nomFichier = '', texte = '', recu = Date.now(), source = 'partage' }) {
  const d = await decrire(image, nomFichier);
  const e = { t: d.tPrise || recu, recu, image, texte: texte || '', source, sourceDate: d.sourceDate, orientation: d.orientation };
  if (nomFichier) e.nomFichier = nomFichier;
  if (d.largeur) { e.largeur = d.largeur; e.hauteur = d.hauteur; }
  return e;
}

// Poser une image dans la liste (depuis la bulle seule) ; rend l'entrée, ou null.
export async function planter(param) {
  const e = await entree(param);
  let liste = [];
  try { liste = JSON.parse(localStorage.getItem(CLE_ECRITS)) || []; } catch (_) { /* rien */ }
  if (!liste.some(x => x.image === e.image)) liste.push(e);
  try { localStorage.setItem(CLE_ECRITS, JSON.stringify(liste)); }
  catch (_) { return null; }
  dispatchEvent(new Event('florilege-ecrits'));   // la carte, si elle est dans la même page
  return e;
}

// Une entrée de la liste des écrits qui porte une image devient une spica photo.
export function enImage(e) {
  if (!e.image) return e;
  return {
    ...e, ecrit: false, photo: true, imageRecue: true, fundus: false,
    lien: 'image:' + e.image, url: urlImage(e.image), vignette: null,
    orientation: e.orientation || 1, largeur: e.largeur, hauteur: e.hauteur,
    nom: e.texte ? e.texte.split('\n')[0].slice(0, 80) : (e.nomFichier || 'Image reçue'),
  };
}

// La première image d'un texte (Markdown ![..](adresse) ou adresse nue d'image), ou null.
const RE_MD = /!\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/i;
const RE_NUE = /(https?:\/\/[^\s<>"]+\.(?:jpe?g|png|gif|webp|avif)(?:\?[^\s<>"]*)?)/i;
export function premiereImage(texte) {
  const s = String(texte || '');
  return (RE_MD.exec(s) || RE_NUE.exec(s) || [])[1] || null;
}

// Les images des fleurs, chargées une fois pour être peintes dans la carte.
const cache = new Map();   // adresse → { img } | { echec } | { promesse }
export function imageFleur(adresse, quandPrete) {
  const v = cache.get(adresse);
  if (v && (v.img || v.echec)) return v.img || null;
  if (v) return null;
  const e = {};
  e.promesse = fetch(adresseLisible(adresse))
    .then(r => { if (!r.ok) throw new Error(); return r.blob(); })
    .then(b => createImageBitmap(b, { resizeWidth: 512, resizeQuality: 'medium' }))
    .then(img => { e.img = img; quandPrete?.(adresse); })
    .catch(() => { e.echec = true; });
  cache.set(adresse, e);
  return null;
}
