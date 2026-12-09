// Les vecteurs des autres éléments que les conversations, pour les placer en X
// par le sens (sens-x.js), dans le même espace que les conversations.
//
// D'abord les vidéos TikTok (Perig, 9 déc.) : leur texte réel, la description de
// l'auteur et la transcription des paroles, pas le résumé (fait sur la seule
// description, il invente parfois). Un vecteur par élément, par le même modèle
// que les conversations (sinon les ressemblances ne se comparent pas), tronqué
// aux mêmes dimensions. Chaque vecteur garde l'empreinte de son texte : un texte
// qui change (une transcription arrivée après) est revectorisé.
//
// Rangés dans le téléphone, dans une base à part (les groupes de l'entrevue
// restent ceux des conversations).

import { vectoriserPaquet, normaliserA, depense, desserrer, DIM, ErreurVecteurs, PAQUET } from './vecteurs.js?v=20261205-2000';

const LONGUEUR = 1500;   // caractères envoyés par élément, au plus

// Le texte d'une vidéo, d'après son verso de machine (dépôt transcriptions).
export function texteVideo(m) {
  if (!m || m.erreur) return '';
  return [m.description, m.texte].map(s => String(s || '').trim()).filter(Boolean)
    .filter((s, i, a) => a.indexOf(s) === i).join('\n').slice(0, LONGUEUR);
}
export const cleVideo = id => 'tiktok:' + id;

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
// Un magasin : { meta(), ecrireMeta(m), empreintes() → Map clé → empreinte,
//   ecrire([[clé, vecteur, empreinte]]), tous() → Map clé → vecteur, vider() }.
export function magasinElements() {
  const lire = () => ouvrir().then(db => new Promise((ok, ko) => {
    const res = new Map(), tr = db.transaction('vecteurs', 'readonly');
    tr.objectStore('vecteurs').openCursor().onsuccess = e => { const c = e.target.result; if (c) { res.set(c.key, c.value); c.continue(); } };
    tr.oncomplete = () => { db.close(); ok(res); };
    tr.onerror = () => { db.close(); ko(tr.error); };
  }));
  return {
    meta: () => op('meta', 'readonly', m => m.get('meta')),
    ecrireMeta: m => op('meta', 'readwrite', s => s.put(m, 'meta')),
    empreintes: async () => new Map([...(await lire())].map(([k, x]) => [k, x.h])),
    ecrire: l => ouvrir().then(db => new Promise((ok, ko) => {
      const tr = db.transaction('vecteurs', 'readwrite');
      for (const [k, v, h] of l) tr.objectStore('vecteurs').put({ v, h }, k);
      tr.oncomplete = () => { db.close(); ok(); };
      tr.onerror = () => { db.close(); ko(tr.error); };
    })),
    tous: async () => new Map([...(await lire())].map(([k, x]) => [k, x.v])),
    vider: async () => { for (const n of ['vecteurs', 'meta']) await op(n, 'readwrite', m => m.clear()); },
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
export function creerVectorisationElements({ elements, modele, cle, magasin, fetch: f = globalThis.fetch?.bind(globalThis), paquet = PAQUET, enVol = 3 }) {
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
    if (!mod) throw new ErreurVecteurs('Il faut d\'abord vectoriser les conversations : les vidéos prennent le même modèle.');
    let e = await etat();
    if (e._meta && e._meta.modele && e._meta.modele !== mod) { await magasin.vider(); e = await etat(); }   // un autre modèle : tout est refait
    if (!e._restants.length) return e;
    const meta = e._meta || { modele: mod, n: 0, cout: 0, jetons: 0, caracteres: 0 };
    const coutAvant = meta.cout, depart = await depense({ cle: k, fetch: f });
    let coutDirect = 0, coutDirectVu = false;
    const reste = [...e._restants];
    async function un(lot) {
      const r = await vectoriserPaquet({ cle: k, modele: mod, textes: lot.map(x => x.texte), fetch: f });
      if (r.vecteurs[0].length < DIM) throw new ErreurVecteurs(`Le modèle rend ${r.vecteurs[0].length} dimensions, il en faut au moins ${DIM}.`);
      await magasin.ecrire(lot.map((x, j) => [x.cle, normaliserA(r.vecteurs[j], DIM), empreinte(x.texte)]));
      if (r.cout != null) { coutDirect += r.cout; coutDirectVu = true; }
      meta.n += lot.length; meta.jetons = (meta.jetons || 0) + (r.jetons || 0);
      meta.caracteres += lot.reduce((s, x) => s + x.texte.length, 0);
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
    return etat();
  }
  return { etat, avancer, effacer: () => magasin.vider() };
}
