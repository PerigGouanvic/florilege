// Les vecteurs des conversations entières, passage par passage.
//
// À quoi ça sert : une conversation exploratoire va loin de son point de
// départ ; on la vectorise entière (passages.js, environ 600 caractères par
// passage, sans le titre). Les passages servent la parenté fine (2-3 phrases
// d'ici, qu'est-ce qui résonne ailleurs ?), leur moyenne les grands groupes de
// l'entrevue (groupes.js). Les vecteurs ne disent jamais la gauche et la
// droite, seulement le voisinage.
//
// Par OpenRouter, avec la clé de la personne, seulement chez des fournisseurs
// qui ne gardent rien (comme la prise de Flora). Un premier paquet, puis le
// prix du reste ; la personne décide de continuer. Rangés dans le téléphone
// avec le nom de leur modèle et de leur grain : des vecteurs d'un autre grain
// (le début des conversations seulement, 5 déc. matin) sont remplacés.

export const ADRESSE = 'https://openrouter.ai/api/v1/embeddings';
export const ADRESSE_CLE = 'https://openrouter.ai/api/v1/key';
// Dans l'ordre : le premier qui a un fournisseur sans rétention est pris.
// Seulement des modèles « Matriochka » : leurs premières dimensions forment un vecteur valable (on en garde DIM).
export const MODELES = ['qwen/qwen3-embedding-8b', 'openai/text-embedding-3-large', 'qwen/qwen3-embedding-4b', 'openai/text-embedding-3-small'];
export const PAQUET = 100;
export const DIM_MAX = 1024;          // au-delà, on tronque (modèles « Matriochka ») et on renormalise
const LONGUEUR = 1200;                // caractères envoyés par conversation, au plus

export class ErreurVecteurs extends Error {}

export function texteDe(c) {
  return [c.titre, c.question, c.verso].map(s => String(s || '').trim()).filter(Boolean)
    .filter((s, i, a) => a.indexOf(s) === i).join('\n').slice(0, LONGUEUR);
}

// Tronquer à DIM_MAX et ramener à la longueur 1 (le cosinus devient un produit scalaire).
export function normaliser(v) {
  const n = Math.min(v.length, DIM_MAX), r = new Float32Array(n);
  let s = 0;
  for (let i = 0; i < n; i++) { r[i] = v[i]; s += v[i] * v[i]; }
  s = Math.sqrt(s) || 1;
  for (let i = 0; i < n; i++) r[i] /= s;
  return r;
}

// Tronquer à d et ramener à la longueur 1.
export function normaliserA(v, d) {
  const n = Math.min(v.length, d), r = new Float32Array(n);
  let s = 0;
  for (let i = 0; i < n; i++) { r[i] = v[i]; s += v[i] * v[i]; }
  s = Math.sqrt(s) || 1;
  for (let i = 0; i < n; i++) r[i] /= s;
  return r;
}

function messageErreur(statut, d) {
  if (statut === 401) return 'OpenRouter n\'accepte pas la clé : recolle-la dans ⋯ › Outils.';
  if (statut === 402) return 'Le crédit OpenRouter de cette clé est épuisé.';
  if (statut === 429) return 'Trop de demandes pour l\'instant : réessaie dans un moment.';
  return `OpenRouter a répondu par une erreur (${statut})` + (d?.error?.message ? ` : ${String(d.error.message).slice(0, 160)}` : '.');
}

// Ce que la clé a déjà dépensé, en dollars (null si OpenRouter ne le dit pas).
export async function depense({ cle, fetch: f }) {
  try {
    const r = await f(ADRESSE_CLE, { headers: { Authorization: 'Bearer ' + cle } });
    if (!r.ok) return null;
    const d = await r.json();
    const u = d?.data?.usage;
    return Number.isFinite(u) ? u : null;
  } catch (_) { return null; }
}

// Un paquet de textes → { modele, vecteurs: [Float32Array], cout (dollars ou null), jetons }.
// statut 404 ou 400 sur un modèle : on le note introuvable sans rétention.
export async function vectoriserPaquet({ cle, modele, textes, fetch: f, delai = 90000 }) {
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const minuteur = ctl && setTimeout(() => ctl.abort(), delai);
  let r;
  try {
    r = await f(ADRESSE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + cle },
      body: JSON.stringify({ model: modele, input: textes, provider: { data_collection: 'deny', zdr: true } }),
      signal: ctl?.signal,
    });
  } catch (e) {
    throw new ErreurVecteurs(e?.name === 'AbortError' ? 'OpenRouter met trop de temps à répondre.'
      : `Pas de réseau, ou OpenRouter est injoignable (${String(e?.message || e).slice(0, 120)}).`);
  } finally { clearTimeout(minuteur); }
  let d = null;
  try { d = await r.json(); } catch (_) { /* rien */ }
  if (!r.ok) { const e = new ErreurVecteurs(messageErreur(r.status, d)); e.statut = r.status; throw e; }
  const data = Array.isArray(d?.data) ? [...d.data].sort((a, b) => (a.index ?? 0) - (b.index ?? 0)) : [];
  if (data.length !== textes.length || !data.every(x => Array.isArray(x.embedding) && x.embedding.length))
    throw new ErreurVecteurs(`OpenRouter a rendu ${data.length} vecteurs pour ${textes.length} textes.`);
  const cout = Number.isFinite(d?.usage?.cost) ? d.usage.cost : null;
  return { modele: d?.model || modele, vecteurs: data.map(x => normaliser(x.embedding)), cout, jetons: d?.usage?.prompt_tokens ?? d?.usage?.total_tokens ?? null };
}

// ─── Le rangement ────────────────────────────────────────────────────────
// Un magasin : { meta(), ecrireMeta(m), faits() → Set d'uuid, ecrire([[uuid, Float32Array]]), vider(), tous() → Map }.

const BASE = 'florilege-vecteurs';
function ouvrir() {
  return new Promise((ok, ko) => {
    const r = indexedDB.open(BASE, 2);
    r.onupgradeneeded = () => { for (const n of ['vecteurs', 'meta', 'passages']) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n); };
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
const toutLire = nom => ouvrir().then(db => new Promise((ok, ko) => {
  const res = new Map(), tr = db.transaction(nom, 'readonly');
  tr.objectStore(nom).openCursor().onsuccess = e => { const c = e.target.result; if (c) { res.set(c.key, c.value); c.continue(); } };
  tr.oncomplete = () => { db.close(); ok(res); };
  tr.onerror = () => { db.close(); ko(tr.error); };
}));
// Un magasin : { meta(), ecrireMeta(m), faits() → Set d'uuid (conversations finies),
//   ecrire([[uuid, vecteur de la conversation, passages]]), vider(), tous() → Map uuid → vecteur,
//   passages() → Map uuid → passages }.
export function magasinTelephone() {
  return {
    meta: () => op('meta', 'readonly', m => m.get('meta')),
    ecrireMeta: m => op('meta', 'readwrite', s => s.put(m, 'meta')),
    faits: async () => new Set(await op('passages', 'readonly', m => m.getAllKeys())),
    ecrire: l => ouvrir().then(db => new Promise((ok, ko) => {
      const tr = db.transaction(['vecteurs', 'passages'], 'readwrite');
      for (const [u, v, p] of l) { tr.objectStore('vecteurs').put(v, u); tr.objectStore('passages').put(p, u); }
      tr.oncomplete = () => { db.close(); ok(); };
      tr.onerror = () => { db.close(); ko(tr.error); };
    })),
    vider: async () => { for (const n of ['vecteurs', 'passages', 'meta']) await op(n, 'readwrite', m => m.clear()); },
    tous: () => toutLire('vecteurs'),
    passages: () => toutLire('passages'),
  };
}
export function magasinMemoire() {
  let meta = null; const v = new Map(), p = new Map();
  return {
    meta: async () => meta, ecrireMeta: async m => { meta = m; },
    faits: async () => new Set(p.keys()), ecrire: async l => { for (const [u, x, q] of l) { v.set(u, x); p.set(u, q); } },
    vider: async () => { v.clear(); p.clear(); meta = null; }, tous: async () => new Map(v), passages: async () => new Map(p),
  };
}

// Les groupes (groupes.js) et l'ordre choisi par la personne, gardés à côté
// des vecteurs : { modele, k, quand, groupes: [{ n, nom, taille, titres, debut, fin }],
// membres: { uuid: [g1, g2, s1, s2] }, ordre: null | [...] }.
export const lireGroupes = () => op('meta', 'readonly', m => m.get('groupes')).catch(() => null);
export const ecrireGroupes = g => op('meta', 'readwrite', m => g ? m.put(g, 'groupes') : m.delete('groupes'));

// ─── Les passages d'une conversation, rangés serrés ──────────────────────
// Chaque vecteur (DIM nombres, longueur 1) devient DIM octets et une échelle :
// 199 433 passages × 256 ≈ 51 Mo. { n, q: Int8Array(n·DIM), e: Float32Array(n),
// tours: Int32Array(n), parts: Uint16Array(n) } ; tour −1 : le fichier léger,
// faute de corps.
export const DIM = 256;
export function serrer(vecteurs, lieux) {
  const n = vecteurs.length, q = new Int8Array(n * DIM), e = new Float32Array(n);
  const tours = new Int32Array(n), parts = new Uint16Array(n);
  vecteurs.forEach((v, i) => {
    let m = 0; for (let j = 0; j < DIM; j++) m = Math.max(m, Math.abs(v[j] || 0));
    m = m || 1; e[i] = m / 127;
    for (let j = 0; j < DIM; j++) q[i * DIM + j] = Math.round((v[j] || 0) / m * 127);
    tours[i] = lieux[i].tour; parts[i] = lieux[i].part;
  });
  return { n, q, e, tours, parts };
}
export function desserrer(p, i) {
  const v = new Float32Array(DIM);
  for (let j = 0; j < DIM; j++) v[j] = p.q[i * DIM + j] * p.e[i];
  return v;
}
// La moyenne de vecteurs de longueur 1, ramenée à la longueur 1.
export function moyenne(vecteurs) {
  const m = new Float32Array(DIM);
  for (const v of vecteurs) for (let j = 0; j < DIM; j++) m[j] += v[j];
  let s = 0; for (let j = 0; j < DIM; j++) s += m[j] * m[j];
  s = Math.sqrt(s) || 1;
  for (let j = 0; j < DIM; j++) m[j] /= s;
  return m;
}

// ─── Le travail ──────────────────────────────────────────────────────────
// creerVectorisation({ conversations: () => [{uuid, titre, question, verso}],
//   lireCorps: uuid → [[rôle, Markdown], …] | null, tailles: () → { uuid: caractères },
//   decouper: tours → [{ tour, part, texte }], grain, cle: () => clé, magasin, fetch, modeles })
// → { etat(), avancer({ toutes, rapporter }), effacer() }.
// avancer sans `toutes` : un seul paquet (pour connaître le prix), puis
// s'arrête. avancer({ toutes: true }) : tout le reste, trois paquets à la fois.
// Une conversation n'est rangée qu'entière ; une coupure ne perd que celles en cours.
export function creerVectorisation({ conversations, lireCorps = async () => null, tailles = async () => ({}), decouper, grain,
  cle, magasin, fetch: f = globalThis.fetch?.bind(globalThis), modeles = MODELES, paquet = PAQUET, enVol = 3 }) {
  async function etat() {
    const liste = conversations().filter(c => c && c.uuid);
    let meta = await magasin.meta();
    const ancien = !!(meta && meta.grain !== grain);
    const faits = ancien ? new Set() : await magasin.faits();
    const restantes = liste.filter(c => !faits.has(c.uuid));
    const total = liste.length, nFaits = total - restantes.length;
    const m = ancien ? null : meta;
    const parCar = m && m.caracteres > 0 && m.cout != null ? m.cout / m.caracteres : null;
    const resteCar = m && m.caracteresTotal != null ? Math.max(0, m.caracteresTotal - m.caracteres) : null;
    return { total, faits: nFaits, restantes: restantes.length, ancien, modele: m?.modele || null, dim: m ? DIM : null,
      passages: m?.passages || 0, cout: m?.cout ?? null, jetons: m?.jetons ?? null, sansCorps: m?.sansCorps || 0,
      estimeReste: parCar != null && resteCar != null ? parCar * resteCar : null, _restantes: restantes, _meta: m, _ancien: ancien };
  }

  async function avancer({ toutes = false, rapporter = () => {} } = {}) {
    const k = cle();
    if (!k) throw new ErreurVecteurs('Il faut d\'abord la clé OpenRouter (⋯ › Outils).');
    let e = await etat();
    if (e._ancien) { await magasin.vider(); e = await etat(); }   // les vecteurs d'avant (le début seulement) : remplacés
    if (!e._restantes.length) return etat();
    let meta = e._meta || { grain, modele: null, n: 0, passages: 0, cout: 0, jetons: 0, caracteres: 0, caracteresTotal: null, sansCorps: 0 };
    if (meta.caracteresTotal == null) {
      const t = await tailles();
      meta.caracteresTotal = conversations().reduce((s, c) => s + (t[c.uuid] || texteDe(c).length), 0);
    }
    const coutAvant = meta.cout, depart = await depense({ cle: k, fetch: f });
    let coutDirect = 0, coutDirectVu = false;

    // la file des passages, conversation après conversation
    const reste = e._restantes;
    let ic = 0;
    const tampon = [];          // [{ c, i, texte }]
    const enCours = new Map();  // uuid → { c, lieux, vecs, manque, brut, sansCorps }
    async function remplir() {
      while (tampon.length < paquet && ic < reste.length) {
        const c = reste[ic++];
        let tours = null;
        try { tours = await lireCorps(c.uuid); } catch (_) { tours = null; }
        let lieux = tours ? decouper(tours) : [];
        const sansCorps = !tours || !lieux.length;
        if (sansCorps) lieux = [{ tour: -1, part: 0, texte: texteDe(c) || '(vide)' }];
        const brut = tours ? tours.reduce((s, t) => s + String(t[1] || '').length, 0) : texteDe(c).length;
        enCours.set(c.uuid, { c, lieux, vecs: new Array(lieux.length), manque: lieux.length, brut, sansCorps });
        lieux.forEach((l, i) => tampon.push({ c, i, texte: l.texte }));
      }
      return tampon.splice(0, paquet);
    }

    async function envoyer(lot) {
      const textes = lot.map(x => x.texte);
      if (meta.modele) return vectoriserPaquet({ cle: k, modele: meta.modele, textes, fetch: f });
      let derniere = null;
      for (const m of modeles) {
        try { const r = await vectoriserPaquet({ cle: k, modele: m, textes, fetch: f }); meta.modele = m; meta.servi = r.modele; return r; }
        catch (err) { derniere = err; if (err.statut === 404 || err.statut === 400) continue; throw err; }
      }
      throw new ErreurVecteurs('Aucun modèle de vecteurs n\'a de fournisseur sans rétention' + (derniere ? ` (dernière réponse : ${derniere.message})` : '.'));
    }

    async function recevoir(lot, r) {
      if (r.vecteurs[0].length < DIM) throw new ErreurVecteurs(`Le modèle rend ${r.vecteurs[0].length} dimensions, il en faut au moins ${DIM}.`);
      if (r.cout != null) { coutDirect += r.cout; coutDirectVu = true; }
      meta.jetons = (meta.jetons || 0) + (r.jetons || 0);
      const finies = [];
      lot.forEach((x, j) => {
        const s = enCours.get(x.c.uuid);
        s.vecs[x.i] = normaliserA(r.vecteurs[j], DIM);
        if (--s.manque === 0) finies.push(s);
      });
      if (finies.length) {
        await magasin.ecrire(finies.map(s => [s.c.uuid, moyenne(s.vecs), serrer(s.vecs, s.lieux)]));
        for (const s of finies) {
          enCours.delete(s.c.uuid);
          meta.n += 1; meta.passages += s.lieux.length; meta.caracteres += s.brut; if (s.sansCorps) meta.sansCorps += 1;
        }
      }
      let cout = null;
      if (coutDirectVu) cout = coutDirect;
      else { const apres = await depense({ cle: k, fetch: f }); if (depart != null && apres != null) cout = Math.max(0, apres - depart); }
      meta.cout = coutAvant != null && cout != null ? coutAvant + cout : null;
      meta.quand = Date.now();
      await magasin.ecrireMeta({ ...meta, grain });
      rapporter(await etat());
    }

    // le premier paquet seul (il choisit le modèle), puis, si on continue, plusieurs à la fois
    const premier = await remplir();
    await recevoir(premier, await envoyer(premier));
    if (toutes) {
      let erreur = null;
      const ouvriers = Array.from({ length: enVol }, async () => {
        while (!erreur) {
          const lot = await remplir();
          if (!lot.length) return;
          try { await recevoir(lot, await envoyer(lot)); } catch (err) { erreur = erreur || err; }
        }
      });
      await Promise.all(ouvriers);
      if (erreur) throw erreur;
    }
    return etat();
  }

  return { etat, avancer, effacer: () => magasin.vider() };
}

// Pour le texte de l'écran : « 0,07 $ ».
export const dollars = x => x == null ? '?' : (x < 0.01 && x > 0 ? '< 0,01 $' : x.toLocaleString('fr-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' $');
