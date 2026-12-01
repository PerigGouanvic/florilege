// Garder l'export choisi dans le téléphone (IndexedDB), le temps de passer de
// la page légère qui le reçoit (export.html) à la page d'épreuve qui le lit.
// Un seul export est gardé à la fois ; rien ne quitte le téléphone.

const BASE = 'florilege-epreuve', MAGASIN = 'fichiers', CLE = 'export';

function ouvrir() {
  return new Promise((ok, ko) => {
    const r = indexedDB.open(BASE, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(MAGASIN);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
}
function operation(mode, faire) {
  return ouvrir().then(db => new Promise((ok, ko) => {
    const tr = db.transaction(MAGASIN, mode);
    const r = faire(tr.objectStore(MAGASIN));
    tr.oncomplete = () => { db.close(); ok(r && r.result); };
    tr.onerror = () => { db.close(); ko(tr.error); };
  }));
}

// On garde les octets et le nom, plutôt que l'objet File lui-même, que
// certains navigateurs refusent de ranger.
export async function garderExport(fichier) {
  const octets = await fichier.arrayBuffer();
  return operation('readwrite', m => m.put({ nom: fichier.name, octets, quand: Date.now() }, CLE));
}
// Rend un Blob portant `name` (comme un File), ou null.
export async function reprendreExport() {
  const v = await operation('readonly', m => m.get(CLE));
  if (!v) return null;
  const b = new Blob([v.octets]);
  b.name = v.nom;
  return b;
}

// Garder et reprendre n'importe quelle valeur (par exemple les versos des
// vidéos, plusieurs mégaoctets, trop pour le petit stockage de la page).
export const garder = (cle, valeur) => operation('readwrite', m => m.put(valeur, cle));
export const reprendre = cle => operation('readonly', m => m.get(cle));
