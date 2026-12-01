// Importer les photos du téléphone, sans qu'elles quittent le téléphone.
//
// À quoi ça sert : éprouver la carte avec de vraies images, celles qu'on
// reconnaît parce qu'on les a déjà vues. Les fichiers choisis sont lus sur
// place par le navigateur : rien n'est envoyé nulle part, rien n'est gardé
// après la fermeture de la page.
//
// Pour chaque photo on lit seulement le début du fichier (l'en-tête EXIF) :
// la date de prise de vue, l'orientation, la taille, et la petite image que
// l'appareil a glissée dans le fichier. Les petites images de la carte sont
// faites à partir de celle-ci, ce qui évite de décoder la photo entière ;
// la photo entière n'est décodée que quand on s'en approche.

const EXTENSIONS = /\.(jpe?g|png|webp|gif|heic|heif|avif)$/i;
export const estImage = f => (f.type && f.type.startsWith('image/')) || EXTENSIONS.test(f.name);

// ─── L'en-tête EXIF ──────────────────────────────────────────────────────
export function lireExif(buf) {
  const dv = new DataView(buf);
  const out = {};
  if (dv.byteLength < 4 || dv.getUint16(0) !== 0xFFD8) return out;
  let o = 2, tiff = -1;
  while (o + 4 <= dv.byteLength) {
    const m = dv.getUint16(o);
    if ((m & 0xFF00) !== 0xFF00 || m === 0xFFDA) break;
    const taille = dv.getUint16(o + 2);
    if (m === 0xFFE1 && o + 10 <= dv.byteLength && dv.getUint32(o + 4) === 0x45786966) { tiff = o + 10; break; }
    o += 2 + taille;
  }
  if (tiff < 0) return out;
  try {
    const le = dv.getUint16(tiff) === 0x4949;
    const u16 = p => dv.getUint16(tiff + p, le), u32 = p => dv.getUint32(tiff + p, le);
    const texte = (e, n) => {
      const p = n > 4 ? u32(e + 8) : e + 8;
      let s = '';
      for (let k = 0; k < n - 1 && tiff + p + k < dv.byteLength; k++) s += String.fromCharCode(dv.getUint8(tiff + p + k));
      return s;
    };
    const lireIfd = (p, f) => {
      const n = u16(p);
      for (let k = 0; k < n; k++) {
        const e = p + 2 + k * 12;
        f(u16(e), u16(e + 2), u32(e + 4), e);
      }
      return u32(p + 2 + n * 12);
    };
    const valeur = (type, e) => type === 3 ? u16(e + 8) : u32(e + 8);
    let exifIfd = 0;
    const ifd1 = lireIfd(u32(4), (tag, type, n, e) => {
      if (tag === 0x0112) out.orientation = u16(e + 8);
      else if (tag === 0x8769) exifIfd = u32(e + 8);
      else if (tag === 0x0132) out.dateFichier = texte(e, n);
    });
    if (exifIfd) lireIfd(exifIfd, (tag, type, n, e) => {
      if (tag === 0x9003) out.datePrise = texte(e, n);
      else if (tag === 0x9011) out.decalage = texte(e, n);
      else if (tag === 0xA002) out.largeur = valeur(type, e);
      else if (tag === 0xA003) out.hauteur = valeur(type, e);
    });
    if (ifd1 && tiff + ifd1 < dv.byteLength) lireIfd(ifd1, (tag, type, n, e) => {
      if (tag === 0x0201) out.vignetteDebut = tiff + u32(e + 8);
      else if (tag === 0x0202) out.vignetteLongueur = u32(e + 8);
    });
  } catch (_) { /* en-tête tronqué ou étrange : on garde ce qu'on a */ }
  return out;
}

// "2024:07:08 21:14:03" (+ "-04:00" si l'appareil l'a écrit)
export function dateExif(s, decalage) {
  const m = s && s.match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/);
  if (!m || m[1] === '0000') return NaN;
  const d = decalage && decalage.match(/^([+-])(\d{2}):(\d{2})/);
  if (d) {
    const min = (d[1] === '-' ? -1 : 1) * (+d[2] * 60 + +d[3]);
    return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) - min * 60e3;
  }
  return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime();   // heure locale du téléphone
}

// IMG_20240708_211403.jpg, PXL_20240708_211403123.jpg, Screenshot_20240708-211403…
// et, sans l'heure, IMG-20260709-WA0000.jpg (WhatsApp efface l'EXIF) : on rend
// alors { t, jour: true } avec midi, plus le numéro WhatsApp pour garder l'ordre.
export function dateNomFichier(nom) {
  let m = nom.match(/(19\d{2}|20\d{2})(\d{2})(\d{2})[_-]?(\d{2})(\d{2})(\d{2})/);
  if (m && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31 && +m[4] < 24 && +m[5] < 60)
    return { t: new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime(), jour: false };
  m = nom.match(/(?:^|\D)(19\d{2}|20\d{2})[-_]?(\d{2})[-_]?(\d{2})(?:\D|$)/);
  if (m && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31) {
    const wa = nom.match(/WA(\d{1,5})/);
    return { t: new Date(+m[1], +m[2] - 1, +m[3], 12, 0, wa ? Math.min(+wa[1], 3599) : 0).getTime(), jour: true };
  }
  return null;
}

// Rend les spicae, une par photo ; `progres(lues, total)` est appelé en route.
// `dejaLa` : les photos déjà posées (un deuxième dossier s'ajoute au premier).
export const lienPhoto = f => `photo:${f.name}:${f.size}`;
export async function importerPhotos(fichiers, { tPlantation = Date.now(), progres = () => {}, dejaLa = new Set() } = {}) {
  const images = [...fichiers].filter(f => estImage(f) && !dejaLa.has(lienPhoto(f)));
  const spicae = new Array(images.length);
  const sources = { exif: 0, nom: 0, jour: 0, fichier: 0 };
  let suivant = 0, lues = 0;
  async function ouvrier() {
    while (suivant < images.length) {
      const k = suivant++;
      const f = images[k];
      let ex = {};
      try { ex = lireExif(await f.slice(0, 256 * 1024).arrayBuffer()); } catch (_) { /* illisible */ }
      let t = dateExif(ex.datePrise, ex.decalage), source = 'exif';
      if (!Number.isFinite(t)) {
        const n = dateNomFichier(f.name);
        if (n && !n.jour) { t = n.t; source = 'nom'; }
        else if (n) {   // le jour seul : l'heure du fichier si elle tombe le même jour, sinon midi
          const d = new Date(f.lastModified), j = new Date(n.t);
          t = d.toDateString() === j.toDateString() ? f.lastModified : n.t;
          source = 'jour';
        }
      }
      if (!Number.isFinite(t)) { t = dateExif(ex.dateFichier); source = 'exif'; }
      if (!Number.isFinite(t)) { t = f.lastModified; source = 'fichier'; }
      sources[source]++;
      const o = ex.orientation || 1;
      spicae[k] = {
        lien: lienPhoto(f), t, tPlantation, fundus: true, photo: true, chemin: f.webkitRelativePath || f.name,
        fichier: f, nom: f.name, orientation: o, sourceDate: source,
        largeur: o >= 5 ? ex.hauteur : ex.largeur, hauteur: o >= 5 ? ex.largeur : ex.hauteur,   // une fois tournée
        vignette: ex.vignetteDebut && ex.vignetteLongueur ? [ex.vignetteDebut, ex.vignetteLongueur] : null,
      };
      lues++;
      if (lues % 50 === 0) progres(lues, images.length);
    }
  }
  await Promise.all(Array.from({ length: 6 }, ouvrier));
  progres(images.length, images.length);
  // deux fois le même fichier : on ne le pose qu'une fois
  const vus = new Set();
  const uniques = spicae.filter(s => s && !vus.has(s.lien) && vus.add(s.lien));
  return { spicae: uniques, sources, ignorees: images.length - uniques.length };
}

// ─── Décodage : petites images (planches) et grandes (images nettes, page) ─
const ANGLE = { 3: Math.PI, 6: Math.PI / 2, 8: -Math.PI / 2 };

// Peint une image dans un rectangle, recadrée pour le remplir, tournée selon
// l'orientation si l'image ne l'a pas déjà été.
export function peindreImage(ctx, img, x, y, w, h, orientation = 1) {
  const tourne = orientation >= 5;
  const iw = tourne ? img.height : img.width, ih = tourne ? img.width : img.height;
  const s = Math.max(w / iw, h / ih);
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.translate(x + w / 2, y + h / 2);
  if (ANGLE[orientation]) ctx.rotate(ANGLE[orientation]);
  ctx.drawImage(img, -img.width * s / 2, -img.height * s / 2, img.width * s, img.height * s);
  ctx.restore();
}

export const stats = { petites: 0, moyennes: 0, grandes: 0, echecs: 0, msPetites: 0, msMoyennes: 0, msGrandes: 0, intégrées: 0 };

// Petites images : { img, orientation } gardées dans un cache limité.
const MAX_PETITES = 1200;
const petites = new Map();       // lien → { img, orientation } ou { echec: true }
const enCours = new Map();       // lien → 'fond' | 'prio' | 'actif'
const filePrioritaire = [], fileFond = [];
let teteFond = 0;
let actifs = 0;
const MAX_ACTIFS = 3;
let surPrete = () => {};
export function quandPrete(f) { surPrete = f; }

export function petiteSiPrete(s) {
  const v = petites.get(s.lien);
  if (v) { petites.delete(s.lien); petites.set(s.lien, v); }   // la plus récemment servie va au bout
  return v;
}
export function demanderPetite(s, prioritaire = true) {
  if (petites.has(s.lien)) return;
  const e = enCours.get(s.lien);
  if (e === 'actif' || e === 'prio' || (e === 'fond' && !prioritaire)) return;
  enCours.set(s.lien, prioritaire ? 'prio' : 'fond');   // une demande d'écran passe devant le fond
  (prioritaire ? filePrioritaire : fileFond).push(s);
  pomper();
}
export function viderFiles() {
  filePrioritaire.length = 0; fileFond.length = 0; teteFond = 0;
  enCours.clear(); petites.clear(); moyennes.vider(); grandes.vider();
  for (const f of Object.values(files)) for (const t of f.attente.splice(0)) t.resoudre(null);
}
export const enAttente = () => filePrioritaire.length + (fileFond.length - teteFond) + actifs;

function pomper() {
  while (actifs < MAX_ACTIFS && (filePrioritaire.length || teteFond < fileFond.length)) {
    const s = filePrioritaire.length ? filePrioritaire.pop() : fileFond[teteFond++];   // la dernière demandée d'abord
    if (petites.has(s.lien) || enCours.get(s.lien) === 'actif') continue;
    enCours.set(s.lien, 'actif');
    actifs++;
    decoderPetite(s).then(v => {
      petites.set(s.lien, v);
      if (petites.size > MAX_PETITES) petites.delete(petites.keys().next().value);
      surPrete(s, v);
    }).finally(() => { enCours.delete(s.lien); actifs--; pomper(); });
  }
}

// Le fichier de la photo, ou, pour une vidéo photographiée par l'application,
// l'image qu'elle sert à son adresse locale.
async function source(s) {
  if (s.fichier) return s.fichier;
  const r = await fetch(s.url);
  if (!r.ok) throw new Error('capture introuvable');
  return r.blob();
}

async function decoderPetite(s) {
  const debut = performance.now();
  try {
    let img, orientation = 1;
    if (s.vignette) {
      try {
        const blob = s.fichier.slice(s.vignette[0], s.vignette[0] + s.vignette[1], 'image/jpeg');
        img = await createImageBitmap(blob, { resizeWidth: 128, resizeQuality: 'medium', imageOrientation: 'none' });
        orientation = s.orientation;   // la petite image intégrée n'est pas tournée
        stats.intégrées++;
      } catch (_) { img = null; }
    }
    if (!img && s.urlPetite) {   // capture de l'application : sa petite version, si elle existe
      try {
        const r = await fetch(s.urlPetite);
        if (r.ok) img = await createImageBitmap(await r.blob(), { resizeWidth: 128, resizeQuality: 'medium' });
      } catch (_) { img = null; }
    }
    if (!img) img = await createImageBitmap(await source(s), { resizeWidth: 128, resizeQuality: 'medium' });
    stats.petites++;
    stats.msPetites += performance.now() - debut;
    return { img, orientation };
  } catch (_) {
    stats.echecs++;
    return { echec: true };
  }
}

// ─── Images moyennes et grandes : une file, un seul décodage lourd à la fois ─
// Décoder une photo de téléphone en entier occupe plusieurs dizaines de
// mégaoctets avant réduction. Lancés par dizaines en parallèle, ces décodages
// font déborder la mémoire. D'où :
//  - les images moyennes (320 px de large), pour les images nettes de taille
//    ordinaire, tirées de la vignette intégrée au fichier quand elle existe ;
//  - les grandes, à la taille de l'écran, seulement pour ce qui l'occupe ;
//  - une file où passent tous les décodages lourds, un à la fois, la demande
//    la plus récente d'abord, les demandes trop anciennes abandonnées.
// Deux files : la légère (petites images intégrées au fichier, trois à la fois)
// et la lourde (photos entières, une à la fois). Dans chacune, la demande la
// plus récente passe d'abord et les trop anciennes sont abandonnées.
const files = {
  legere: { attente: [], actifs: 0, max: 3, taille: 60 },
  lourde: { attente: [], actifs: 0, max: 1, taille: 6 },
};
export const decodagesLourds = () => files.lourde.attente.length + files.lourde.actifs;

function enfiler(s, largeur, hauteur, sorte) {
  const f = sorte === 'moyenne' && s.vignette ? files.legere : files.lourde;
  return new Promise(resoudre => {
    f.attente.push({ s, largeur, hauteur, sorte, resoudre });
    while (f.attente.length > f.taille) f.attente.shift().resoudre(null);   // trop ancienne : abandonnée
    tourner(f);
  });
}
async function tourner(f) {
  if (f.actifs >= f.max || !f.attente.length) return;
  f.actifs++;
  const t = f.attente.pop();   // la plus récente d'abord
  const debut = performance.now();
  let img = null;
  try {
    if (t.sorte === 'moyenne' && t.s.vignette) {
      const blob = t.s.fichier.slice(t.s.vignette[0], t.s.vignette[0] + t.s.vignette[1], 'image/jpeg');
      try { img = await createImageBitmap(blob, { resizeWidth: 320, resizeQuality: 'medium', imageOrientation: 'none' }); img.tourner = t.s.orientation; }
      catch (_) { img = null; }
    }
    if (!img) {
      const opts = { resizeQuality: t.sorte === 'grande' ? 'high' : 'medium' };
      if (t.s.largeur && t.s.hauteur) {   // une seule dimension : les proportions restent
        const e = Math.max(t.largeur / t.s.largeur, t.hauteur / t.s.hauteur);
        if (e < 1) opts.resizeWidth = Math.round(t.s.largeur * e * 1.34);
      } else opts.resizeWidth = t.largeur * 2;
      img = await createImageBitmap(await source(t.s), opts);
      img.tourner = 1;   // le navigateur l'a déjà redressée
    }
    if (t.sorte === 'grande') { stats.grandes++; stats.msGrandes += performance.now() - debut; }
    else { stats.moyennes++; stats.msMoyennes += performance.now() - debut; }
  } catch (_) { stats.echecs++; img = null; }
  f.actifs--;
  t.resoudre(img);
  tourner(f);
}

function cache(max) {
  const m = new Map();   // lien → { img, largeur, promesse }
  return {
    pret(s, largeur) { const v = m.get(s.lien); return v && v.img && v.largeur >= largeur * 0.9 ? v.img : null; },
    demander(s, largeur, hauteur, sorte) {
      const v = m.get(s.lien);
      if (v && v.largeur >= largeur * 0.9) return v.promesse;
      const entree = { img: null, largeur, promesse: null };
      entree.promesse = enfiler(s, largeur, hauteur, sorte).then(img => {
        if (img && m.get(s.lien) === entree) entree.img = img;
        else if (!img && m.get(s.lien) === entree) m.delete(s.lien);   // abandonnée : on pourra redemander
        return img;
      });
      m.set(s.lien, entree);
      if (m.size > max) m.delete(m.keys().next().value);   // le ramasse-miettes libère l'image
      return entree.promesse;
    },
    demandee: s => m.has(s.lien),
    vider() { m.clear(); },
    oublier: s => m.delete(s.lien),
  };
}
const moyennes = cache(90), grandes = cache(3);
export const moyenneSiPrete = s => moyennes.pret(s, 320);
export const moyenneDemandee = s => moyennes.demandee(s);
export const demanderMoyenne = s => moyennes.demander(s, 320, 570, 'moyenne');
// Une image refaite (capture plus grande) : on oublie les anciennes versions.
export function oublier(s) { petites.delete(s.lien); moyennes.oublier(s); grandes.oublier(s); }
export const grandeSiPrete = (s, largeur) => grandes.pret(s, largeur);
export const demanderGrande = (s, largeur, hauteur) => grandes.demander(s, largeur, hauteur, 'grande');
