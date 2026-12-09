// Les vecteurs des autres éléments que les conversations, pour les placer en X
// par le sens (sens-x.js), dans le même espace que les conversations.
//
// Les vidéos TikTok (Perig, 9 déc.) : leur texte réel, la description de
// l'auteur et la transcription des paroles, pas le résumé (fait sur la seule
// description, il invente parfois). Un vecteur par élément, par le même modèle
// que les conversations (sinon les ressemblances ne se comparent pas), tronqué
// aux mêmes dimensions. Chaque vecteur garde l'empreinte de son texte : un texte
// qui change (une transcription arrivée après) est revectorisé.
//
// Puis les événements de l'agenda (Perig, 9 déc.) : le titre, le lieu et la
// description, sans les invités (des noms de tiers, qui ne disent rien du sens) ;
// sans les adresses web ni de courriel. Un vecteur par texte : les fois d'un
// événement qui se répète partagent le leur, et un événement changé en reçoit un neuf.
//
// Rangés dans le téléphone, dans une base à part (les groupes de l'entrevue
// restent ceux des conversations) ; chaque genre (tiktok, agenda) y a son compte.

import { vectoriserPaquet, normaliserA, depense, desserrer, DIM, ErreurVecteurs } from './vecteurs.js?v=20261205-2000';
import { avecApercu } from './apercus.js?v=1';

const LONGUEUR = 1200;   // caractères envoyés par élément, au plus (comme le texte léger d'une conversation)
export const PAQUET_ELEMENTS = 50;

// Le texte d'une vidéo : ce que la personne a écrit au dos de sa carte (son verso à
// elle, d'abord : ce sont ses mots), puis son verso de machine (dépôt transcriptions).
// Une vidéo que TikTok a refusée (erreur) se vectorise par le verso de la personne seul.
export function texteVideo(m, aSoi = '') {
  const machine = !m || m.erreur ? [] : [m.description, m.texte];
  return [aSoi, ...machine].map(s => String(s || '').trim()).filter(Boolean)
    .filter((s, i, a) => a.indexOf(s) === i).join('\n').slice(0, LONGUEUR);
}
export const cleVideo = id => 'tiktok:' + id;
// Les versos écrits par la personne ({ lien: { texte } }, florilege.js) → Map numéro de vidéo → texte.
export function versosVideosASoi(versos) {
  const res = new Map();
  for (const [lien, v] of Object.entries(versos || {})) {
    const id = /tiktok/i.test(lien) && (String(lien).match(/\/video\/(\d+)/) || [])[1], t = String(v?.texte || '').trim();
    if (id && t) res.set(id, t);
  }
  return res;
}

// Le texte d'un événement d'agenda (ou de sa carte, qui garde les mêmes champs).
export function texteAgenda(e) {
  if (!e) return '';
  const net = t => String(t || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/https?:\/\/\S+|www\.\S+/g, ' ')
    .replace(/\S+@\S+\.\S+/g, ' ').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
  const titre = net(e.titre) === '(sans titre)' ? '' : net(e.titre);
  return [titre, net(e.lieu), net(e.description)].filter(Boolean)
    .filter((t, i, a) => a.indexOf(t) === i).join('\n').slice(0, LONGUEUR);
}
export const cleAgenda = texte => 'agenda:' + empreinte(texte);

// Les notes (Perig, 9 déc. : « les notes que je dépose en vitesse ») : ce qu'on écrit dans
// Flora, ce qu'on partage vers Florilège (un texte, une réponse d'IA, une page), les fleurs
// du développement. Leur texte, sans les adresses (un lien seul ne dit rien du sens :
// Instagram, une page…), sans les images ni l'en-tête d'une fleur ; précédé du verso écrit
// au dos de la carte, s'il y en a un. Moins de trois lettres : rien (pas de vecteur).
export function texteEcrit(texte, aSoi = '') {
  const net = String(texte || '').replace(/^.*fleur\b.*\d{4}-\d{2}-\d{2}[ T]\d{1,2}[:h]\d{2}.*$/im, ' ')
    .replace(/!\[[^\]]*\]\([^)\s]*\)/g, ' ').replace(/\[([^\]]*)\]\([^)\s]*\)/g, '$1')
    .replace(/https?:\/\/\S+|www\.\S+/g, ' ').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
  const t = [String(aSoi || '').trim(), net].filter(x => (x.match(/\p{L}/gu) || []).length >= 3)
    .filter((x, i, a) => a.indexOf(x) === i).join('\n');
  return t.slice(0, LONGUEUR);
}
export const cleEcrit = texte => 'ecrit:' + empreinte(texte);
// Les notes gardées par la page (florilege-ecrits-v1) et les versos ({ lien: { texte } }) →
// [{ cle, texte }], un par texte. Ni les images reçues, ni les vidéos TikTok partagées (idv),
// qui ont leur genre. Le lien d'une note, et son texte avec l'aperçu, se forment comme dans
// florilege.js (lireEcrits).
export function elementsEcrits(ecrits, versos = {}) {
  const vus = new Map();
  for (const e of Array.isArray(ecrits) ? ecrits : []) {
    if (!e || e.image || e.idv) continue;
    const lien = 'ecrit:' + e.t + (e.n ? '-' + e.n : '');
    const t = texteEcrit(avecApercu(e), versos?.[lien]?.texte);   // avec l'aperçu de son lien (apercus.js)
    if (t) vus.set(cleEcrit(t), t);
  }
  return [...vus].map(([cle, texte]) => ({ cle, texte }));
}

// Une empreinte courte d'un texte (pour savoir s'il a changé).
export function empreinte(t) {
  let h = 5381;
  for (let i = 0; i < t.length; i++) h = (h * 33 + t.charCodeAt(i)) | 0;
  return t.length + ':' + (h >>> 0).toString(36);
}

// ─── Le rangement ────────────────────────────────────────────────────────
const BASE = 'florilege-vecteurs-elements';
function ouvrir() {
  return new Promise((ok, ko) => {
    const r = indexedDB.open(BASE, 1);
    r.onupgradeneeded = () => { for (const n of ['vecteurs', 'meta']) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
}
function op(nom, mode, faire) {
  return ouvrir().then(db => new Promise((ok, ko) => {
    const tr = db.transaction(nom, mode);
    const r = faire(tr.objectStore(nom));
    tr.oncomplete = () => { db.close(); ok(r && r.result); };
    tr.onerror = () => { db.close(); ko(tr.error); };
  }));
}
// Un magasin, pour un genre (tiktok par défaut, agenda) : { meta(), ecrireMeta(m),
//   empreintes() → Map clé → empreinte, ecrire([[clé, vecteur, empreinte]]),
//   tous() → Map clé → vecteur (de tous les genres), vider() (ce genre seulement) }.
export function magasinElements(genre = 'tiktok') {
  const cleMeta = genre === 'tiktok' ? 'meta' : 'meta:' + genre;   // les vidéos gardent leur compte d'avant
  const lire = () => ouvrir().then(db => new Promise((ok, ko) => {
    const res = new Map(), tr = db.transaction('vecteurs', 'readonly');
    tr.objectStore('vecteurs').openCursor().onsuccess = e => { const c = e.target.result; if (c) { res.set(c.key, c.value); c.continue(); } };
    tr.oncomplete = () => { db.close(); ok(res); };
    tr.onerror = () => { db.close(); ko(tr.error); };
  }));
  return {
    meta: () => op('meta', 'readonly', m => m.get(cleMeta)),
    ecrireMeta: m => op('meta', 'readwrite', s => s.put(m, cleMeta)),
    empreintes: async () => new Map([...(await lire())].map(([k, x]) => [k, x.h])),
    ecrire: l => ouvrir().then(db => new Promise((ok, ko) => {
      const tr = db.transaction('vecteurs', 'readwrite');
      for (const [k, v, h] of l) tr.objectStore('vecteurs').put({ v, h }, k);
      tr.oncomplete = () => { db.close(); ok(); };
      tr.onerror = () => { db.close(); ko(tr.error); };
    })),
    tous: async () => new Map([...(await lire())].map(([k, x]) => [k, x.v])),
    vider: async () => { await op('vecteurs', 'readwrite', m => m.delete(IDBKeyRange.bound(genre + ':', genre + ':\uffff'))); await op('meta', 'readwrite', m => m.delete(cleMeta)); },
  };
}
export function magasinElementsMemoire() {
  let meta = null; const v = new Map();
  return {
    meta: async () => meta, ecrireMeta: async m => { meta = m; },
    empreintes: async () => new Map([...v].map(([k, x]) => [k, x.h])),
    ecrire: async l => { for (const [k, x, h] of l) v.set(k, { v: x, h }); },
    tous: async () => new Map([...v].map(([k, x]) => [k, x.v])),
    vider: async () => { v.clear(); meta = null; },
  };
}

// Des passages de conversations pris au hasard (ceux d'environ n conversations), pour
// comparer : un texte de vidéo a la longueur d'un passage, pas d'une conversation entière.
export function echantillonPassages(n = 400, max = 4000) {
  return new Promise((ok, ko) => {
    const r = indexedDB.open('florilege-vecteurs');   // sans version : on ne la change pas
    r.onerror = () => ko(r.error);
    r.onsuccess = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains('passages')) { db.close(); ok([]); return; }
      const q = db.transaction('passages', 'readonly').objectStore('passages').getAll(null, n);
      q.onsuccess = () => {
        db.close();
        const res = [];
        for (const p of q.result || []) for (let i = 0; i < p.n && res.length < max; i++) res.push(desserrer(p, i));
        ok(res);
      };
      q.onerror = () => { db.close(); ko(q.error); };
    };
  });
}

// ─── Le travail ──────────────────────────────────────────────────────────
// creerVectorisationElements({ elements: async () => [{ cle, texte }], modele: async () => modèle des conversations,
//   cle: () => clé OpenRouter, magasin, fetch }) → { etat(), avancer({ toutes, rapporter }), effacer() }.
// Comme pour les conversations : sans `toutes`, un seul paquet (pour le prix), puis on s'arrête.
// Un paquet qui échoue sans réponse d'OpenRouter (« Failed to fetch ») : on réessaie deux
// fois ; puis un tout petit essai dit si c'est le réseau (on s'arrête, en le disant) ou
// ce paquet (on le coupe en deux, jusqu'au texte refusé, qui est laissé de côté et
// réessayé la fois suivante).
export function creerVectorisationElements({ elements, modele, cle, magasin, fetch: f = globalThis.fetch?.bind(globalThis), paquet = PAQUET_ELEMENTS, enVol = 3,
  pauses = [0, 2000, 5000] }) {
  const attendre = ms => new Promise(r => setTimeout(r, ms));
  async function etat() {
    const liste = (await elements()).filter(e => e && e.cle && e.texte);
    const faites = await magasin.empreintes();
    const restants = liste.filter(e => faites.get(e.cle) !== empreinte(e.texte));
    const m = await magasin.meta();
    const caracteres = liste.reduce((s, e) => s + e.texte.length, 0);
    const resteCar = restants.reduce((s, e) => s + e.texte.length, 0);
    const parCar = m && m.caracteres > 0 && m.cout != null ? m.cout / m.caracteres : null;
    return { total: liste.length, faits: liste.length - restants.length, restants: restants.length, modele: m?.modele || null,
      cout: m?.cout ?? null, jetons: m?.jetons ?? null, caracteres, estimeReste: parCar != null ? parCar * resteCar : null,
      _restants: restants, _meta: m };
  }
  async function avancer({ toutes = false, rapporter = () => {} } = {}) {
    const k = cle();
    if (!k) throw new ErreurVecteurs('Il faut d\'abord la clé OpenRouter (⋯ › Outils).');
    const mod = await modele();
    if (!mod) throw new ErreurVecteurs('Il faut d\'abord vectoriser les conversations : le reste prend le même modèle.');
    let e = await etat();
    if (e._meta && e._meta.modele && e._meta.modele !== mod) { await magasin.vider(); e = await etat(); }   // un autre modèle : tout est refait
    if (!e._restants.length) return e;
    const meta = e._meta || { modele: mod, n: 0, cout: 0, jetons: 0, caracteres: 0 };
    const coutAvant = meta.cout, depart = await depense({ cle: k, fetch: f });
    let coutDirect = 0, coutDirectVu = false;
    const reste = [...e._restants];
    let refuses = 0;
    async function envoyer(lot, essais = pauses, sonder = true) {
      let derniere = null;
      for (const pause of essais) {
        if (pause) await attendre(pause);
        try { return await vectoriserPaquet({ cle: k, modele: mod, textes: lot.map(x => x.texte), fetch: f }); }
        catch (err) { if (err.statut) throw err; derniere = err; }
      }
      if (sonder) {
        try { await vectoriserPaquet({ cle: k, modele: mod, textes: ['essai'], fetch: f }); }
        catch (err) { if (err.statut) throw err; throw new ErreurVecteurs(`${derniere.message} Un tout petit essai échoue aussi : sans doute le réseau (ou OpenRouter en panne).`); }
      }
      if (lot.length === 1) return { vecteurs: [null], cout: 0, jetons: 0 };   // ce texte-là est refusé
      const m = lot.length >> 1;
      const a = await envoyer(lot.slice(0, m), [0, 1000], false), b = await envoyer(lot.slice(m), [0, 1000], false);
      return { vecteurs: [...a.vecteurs, ...b.vecteurs], cout: a.cout == null || b.cout == null ? null : a.cout + b.cout, jetons: (a.jetons || 0) + (b.jetons || 0) };
    }
    async function un(lot) {
      const r = await envoyer(lot);
      const bons = lot.map((x, j) => [x, r.vecteurs[j]]).filter(([, v]) => v);
      refuses += lot.length - bons.length;
      if (bons.length && bons[0][1].length < DIM) throw new ErreurVecteurs(`Le modèle rend ${bons[0][1].length} dimensions, il en faut au moins ${DIM}.`);
      await magasin.ecrire(bons.map(([x, v]) => [x.cle, normaliserA(v, DIM), empreinte(x.texte)]));
      if (r.cout != null) { coutDirect += r.cout; coutDirectVu = true; }
      meta.n += bons.length; meta.jetons = (meta.jetons || 0) + (r.jetons || 0);
      meta.caracteres += bons.reduce((s, [x]) => s + x.texte.length, 0);
      let cout = null;
      if (coutDirectVu) cout = coutDirect;
      else { const apres = await depense({ cle: k, fetch: f }); if (depart != null && apres != null) cout = Math.max(0, apres - depart); }
      meta.cout = coutAvant != null && cout != null ? coutAvant + cout : null;
      meta.quand = Date.now(); meta.modele = mod;
      await magasin.ecrireMeta({ ...meta });
      rapporter(await etat());
    }
    await un(reste.splice(0, paquet));
    if (toutes) {
      let erreur = null;
      await Promise.all(Array.from({ length: enVol }, async () => {
        while (!erreur && reste.length) {
          const lot = reste.splice(0, paquet);
          try { await un(lot); } catch (err) { erreur = erreur || err; }
        }
      }));
      if (erreur) throw erreur;
    }
    return { ...(await etat()), refuses };
  }
  return { etat, avancer, effacer: () => magasin.vider() };
}
