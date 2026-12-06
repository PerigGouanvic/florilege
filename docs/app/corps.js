// Le corps des conversations importées : chaque conversation entière, tour par
// tour, verbatim (Markdown), rendue par outils/conversations-md.py --corps.
//
// À quoi ça sert : une conversation importée est une session « zombie » dont
// l'archive est le corps. La carte se pose avec le fichier léger
// (conversations.js) ; le corps, lui, environ 100 Mo de texte, est rangé à
// part, une entrée par conversation, et n'est lu que quand sa fenêtre
// s'approche.
//
// Base à part (pas celle de garde-export.js) : la sauvegarde, qui recopie
// cette dernière à chaque sortie de l'application, n'a pas à porter 100 Mo.
// Le corps se réimporte depuis son fichier.

export const FORMAT = 'florilege-corps-1';
const BASE = 'florilege-corps', MAGASIN = 'corps';

function ouvrir() {
  return new Promise((ok, ko) => {
    const r = indexedDB.open(BASE, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(MAGASIN);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
}

// ─── Lire le fichier (sans IndexedDB : testable hors navigateur) ─────────
// Les octets d'un fichier (Blob ou File) → ses lignes de texte, une à une,
// sans jamais tenir le fichier entier en mémoire. Compressé ou non : les
// deux premiers octets de gzip (1f 8b) le disent.
export async function* lignes(fichier) {
  const tete = new Uint8Array(await fichier.slice(0, 2).arrayBuffer());
  let flux = fichier.stream();
  if (tete[0] === 0x1f && tete[1] === 0x8b) flux = flux.pipeThrough(new DecompressionStream('gzip'));
  const lecteur = flux.pipeThrough(new TextDecoderStream()).getReader();
  let reste = '';
  for (;;) {
    const { value, done } = await lecteur.read();
    if (done) break;
    reste += value;
    let k;
    while ((k = reste.indexOf('\n')) >= 0) {
      const l = reste.slice(0, k); reste = reste.slice(k + 1);
      if (l.trim()) yield l;
    }
  }
  if (reste.trim()) yield reste;
}

// Les lignes → l'en-tête puis les corps, vérifiés.
export async function* corpsDuFichier(fichier) {
  let premiere = true;
  for await (const l of lignes(fichier)) {
    const v = JSON.parse(l);
    if (premiere) {
      premiere = false;
      if (!v || v.format !== FORMAT) throw new Error("ce fichier n'est pas un corps de conversations");
      continue;
    }
    if (v && v.uuid && Array.isArray(v.tours)) yield { uuid: String(v.uuid), tours: v.tours };
  }
  if (premiere) throw new Error('fichier vide');
}

// ─── Dans le téléphone ───────────────────────────────────────────────────
const recents = new Map(), RECENTS = 40;

// Ranger un fichier choisi : par paquets, une transaction par paquet ;
// `progres(n)` après chaque paquet. Même identifiant : le nouveau remplace.
export async function ranger(fichier, progres = () => {}) {
  recents.clear();
  const db = await ouvrir();
  const ecrire = paquet => new Promise((ok, ko) => {
    const tr = db.transaction(MAGASIN, 'readwrite'), m = tr.objectStore(MAGASIN);
    for (const c of paquet) m.put(c.tours, c.uuid);
    tr.oncomplete = ok; tr.onerror = () => ko(tr.error); tr.onabort = () => ko(tr.error);
  });
  let n = 0, paquet = [], poids = 0;
  try {
    for await (const c of corpsDuFichier(fichier)) {
      paquet.push(c);
      poids += c.tours.reduce((s, t) => s + (t[1] || '').length, 0);
      if (paquet.length >= 200 || poids > 4e6) {
        await ecrire(paquet); n += paquet.length; paquet = []; poids = 0; progres(n);
      }
    }
    if (paquet.length) { await ecrire(paquet); n += paquet.length; progres(n); }
  } finally { db.close(); }
  return n;
}

// Le corps d'une conversation : [[rôle, Markdown], …], ou null s'il n'est pas
// rangé. Une seule connexion, gardée ouverte, et les derniers corps lus en
// mémoire : une fenêtre qui s'approche puis s'éloigne ne relit pas tout.
let connexion = null;
export async function lire(uuid) {
  if (recents.has(uuid)) { const v = recents.get(uuid); recents.delete(uuid); recents.set(uuid, v); return v; }
  if (!connexion) connexion = ouvrir().catch(e => { connexion = null; throw e; });
  const db = await connexion;
  const v = await new Promise((ok, ko) => {
    const r = db.transaction(MAGASIN, 'readonly').objectStore(MAGASIN).get(uuid);
    r.onsuccess = () => ok(r.result || null); r.onerror = () => ko(r.error);
  });
  recents.set(uuid, v);
  if (recents.size > RECENTS) recents.delete(recents.keys().next().value);
  return v;
}

// Le corps déjà lu, sans attendre : undefined s'il ne l'est pas encore (null s'il n'est pas rangé).
export const enMemoire = uuid => recents.get(uuid);

// Combien de corps sont rangés (pour le dire dans Flora).
export async function nombre() {
  const db = await ouvrir();
  return new Promise((ok, ko) => {
    const r = db.transaction(MAGASIN, 'readonly').objectStore(MAGASIN).count();
    r.onsuccess = () => { db.close(); ok(r.result); }; r.onerror = () => { db.close(); ko(r.error); };
  });
}

// La longueur de chaque corps rangé, en caractères : { uuid: n } (pour dire
// d'avance le prix de leurs vecteurs). Un seul parcours de la base.
export async function tailles() {
  const db = await ouvrir();
  return new Promise((ok, ko) => {
    const res = {}, tr = db.transaction(MAGASIN, 'readonly');
    tr.objectStore(MAGASIN).openCursor().onsuccess = e => {
      const c = e.target.result;
      if (!c) return;
      res[c.key] = (c.value || []).reduce((s, t) => s + String(t[1] || '').length, 0);
      c.continue();
    };
    tr.oncomplete = () => { db.close(); ok(res); };
    tr.onerror = () => { db.close(); ko(tr.error); };
  });
}
