// La sauvegarde : ce que la page garde dans le téléphone (écrits, fil de Flora,
// plis, caméra, réglages, l'export choisi, les versos), écrit dans le dossier
// de sauvegarde que la personne a désigné une fois (Documents/Florilège par
// exemple). L'application y range aussi les captures. Une désinstallation
// efface tout ce que l'application garde chez elle, pas ce dossier : on le
// redésigne, et tout revient. Première forme du .flor léger.
//
// Seulement dans l'application (le pont window.Florilege) ; rien ne quitte le
// téléphone.

import { emettre } from './flora-contrat.js';

const pont = window.Florilege;
const BASE = 'florilege-epreuve', MAGASIN = 'fichiers';   // celui de garde-export.js
const VERSION = 1;

// systeme : ce n'est pas le cerveau de Flora qui parle (flora.js le distingue)
const dire = texte => emettre('flora:message', { id: 'sauvegarde-' + Date.now(), de: 'flora', texte, quand: Date.now(), systeme: true });

function base() {
  return new Promise((ok, ko) => {
    const r = indexedDB.open(BASE, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(MAGASIN);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
}
async function toutLire() {
  const db = await base();
  return new Promise((ok, ko) => {
    const sortie = {};
    const tr = db.transaction(MAGASIN, 'readonly');
    const r = tr.objectStore(MAGASIN).openCursor();
    r.onsuccess = () => { const c = r.result; if (c) { sortie[c.key] = c.value; c.continue(); } };
    tr.oncomplete = () => { db.close(); ok(sortie); };
    tr.onerror = () => { db.close(); ko(tr.error); };
  });
}
async function toutEcrire(entrees) {
  const db = await base();
  return new Promise((ok, ko) => {
    const tr = db.transaction(MAGASIN, 'readwrite');
    for (const [cle, v] of Object.entries(entrees)) tr.objectStore(MAGASIN).put(v, cle);
    tr.oncomplete = () => { db.close(); ok(); };
    tr.onerror = () => { db.close(); ko(tr.error); };
  });
}

// Les octets (l'export) passent en base64 ; le reste tel quel.
const enBase64 = octets => new Promise(ok => {
  const f = new FileReader();
  f.onload = () => ok(String(f.result).split(',')[1] || '');
  f.readAsDataURL(new Blob([octets]));
});
const deBase64 = b64 => fetch('data:application/octet-stream;base64,' + b64).then(r => r.arrayBuffer());

async function emballer(v) {
  if (v instanceof ArrayBuffer) return { __octets: await enBase64(v) };
  if (ArrayBuffer.isView(v)) return { __octets: await enBase64(v.buffer) };
  if (Array.isArray(v)) return Promise.all(v.map(emballer));
  if (v && typeof v === 'object') {
    const o = {};
    for (const [k, x] of Object.entries(v)) o[k] = await emballer(x);
    return o;
  }
  return v;
}
async function deballer(v) {
  if (v && typeof v === 'object' && !Array.isArray(v) && typeof v.__octets === 'string') return deBase64(v.__octets);
  if (Array.isArray(v)) return Promise.all(v.map(deballer));
  if (v && typeof v === 'object') {
    const o = {};
    for (const [k, x] of Object.entries(v)) o[k] = await deballer(x);
    return o;
  }
  return v;
}

export async function faire() {
  if (window.florilegeVisite || !pont?.dossierChoisi?.()) return false;   // l'espace inventé ne remplace jamais la sauvegarde
  const stockage = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith('florilege')) stockage[k] = localStorage.getItem(k);
  }
  const fichiers = await emballer(await toutLire());
  pont.ecrireSauvegarde(JSON.stringify({ florilege: 'sauvegarde', version: VERSION, quand: Date.now(), stockage, fichiers }));
  localStorage.setItem('florilege-sauvegarde-faite', String(Date.now()));   // « de quand date ma sauvegarde ? » (flora-fiches.js)
  return true;
}

async function vide() {
  if (localStorage.getItem('florilege-ecrits-v1')) return false;
  const f = await toutLire();
  return !f.export;
}

async function reprendre() {
  let s = null;
  try { s = JSON.parse(pont.lireSauvegarde() || 'null'); } catch (_) { return false; }
  if (!s || s.florilege !== 'sauvegarde') return false;
  for (const [k, v] of Object.entries(s.stockage || {})) localStorage.setItem(k, v);
  await toutEcrire(await deballer(s.fichiers || {}));
  return true;
}

export function initSauvegarde() {
  const bouton = document.getElementById('sauvegarde');
  // l'espace inventé (visite-isolement.js) : ni sauvegarde, ni reprise de la vraie
  if (!pont?.dossierChoisi || window.florilegeVisite) { if (bouton) bouton.hidden = true; return; }

  bouton?.addEventListener('click', () => pont.choisirDossier());

  // l'application l'appelle quand la personne vient de désigner le dossier
  window.florilegeDossier = async revenues => {
    if (await vide() && await reprendre()) {
      dire(`J'ai retrouvé ta sauvegarde${revenues ? ` et ${Math.floor(revenues / 2)} captures` : ''}. Je recharge la carte.`);
      setTimeout(() => location.reload(), 1500);
      return;
    }
    await faire();
    dire('Sauvegarde en place : je garde tes écrits, notre fil et tes réglages dans ce dossier, avec les captures. Une désinstallation n\'y touche pas.');
  };

  // à chaque sortie de Florilège
  document.addEventListener('visibilitychange', () => { if (document.hidden) faire(); });

  // le rappel, une fois par jour au plus, tant qu'aucun dossier n'est choisi
  const jour = new Date().toDateString();
  if (!pont.dossierChoisi() && localStorage.getItem('florilege-sauvegarde-rappel') !== jour) {
    localStorage.setItem('florilege-sauvegarde-rappel', jour);
    vide().then(v => dire(v
      ? 'Si tu avais une sauvegarde, montre-moi son dossier : ⋯ › Outils › Sauvegarde. Sinon, choisis-en un pour que rien ne se perde.'
      : 'Rien n\'est encore sauvegardé hors de l\'application. Choisis un dossier (Documents/Florilège par exemple) : ⋯ › Outils › Sauvegarde.'));
  }
}
