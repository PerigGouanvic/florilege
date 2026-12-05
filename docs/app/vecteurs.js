// Les vecteurs des conversations : un par conversation, pour les placer en X.
//
// À quoi ça sert : savoir ce qui se ressemble, pour regrouper les
// conversations en domaines (étape suivante) que la personne place elle-même,
// fondement à gauche, ouverture à droite. Les vecteurs ne disent jamais la
// gauche et la droite, seulement le voisinage.
//
// Ce qu'on vectorise : le titre, la première question et le début de la
// réponse (le fichier léger), un grain grossier qui suffit pour le domaine.
// Par OpenRouter, avec la clé de la personne, seulement chez des fournisseurs
// qui ne gardent rien (comme la prise de Flora). Par paquets ; après le
// premier, on s'arrête et on dit le prix pour le tout, la personne décide de
// continuer. Rangés dans le téléphone avec le nom de leur modèle ; une
// coupure ne perd que le paquet en cours.

export const ADRESSE = 'https://openrouter.ai/api/v1/embeddings';
export const ADRESSE_CLE = 'https://openrouter.ai/api/v1/key';
// Dans l'ordre : le premier qui a un fournisseur sans rétention est pris.
export const MODELES = ['qwen/qwen3-embedding-8b', 'openai/text-embedding-3-large', 'qwen/qwen3-embedding-4b', 'openai/text-embedding-3-small', 'mistralai/mistral-embed-2312'];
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
export function magasinMemoire() {
  let meta = null; const v = new Map();
  return {
    meta: async () => meta, ecrireMeta: async m => { meta = m; },
    faits: async () => new Set(v.keys()), ecrire: async l => { for (const [u, x] of l) v.set(u, x); },
    vider: async () => { v.clear(); meta = null; }, tous: async () => new Map(v),
  };
}

const BASE = 'florilege-vecteurs';
function ouvrir() {
  return new Promise((ok, ko) => {
    const r = indexedDB.open(BASE, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('vecteurs'); r.result.createObjectStore('meta'); };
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
export function magasinTelephone() {
  return {
    meta: () => op('meta', 'readonly', m => m.get('meta')),
    ecrireMeta: m => op('meta', 'readwrite', s => s.put(m, 'meta')),
    faits: async () => new Set(await op('vecteurs', 'readonly', m => m.getAllKeys())),
    ecrire: l => op('vecteurs', 'readwrite', m => { for (const [u, x] of l) m.put(x, u); }),
    vider: async () => { await op('vecteurs', 'readwrite', m => m.clear()); await op('meta', 'readwrite', m => m.clear()); },
    tous: () => ouvrir().then(db => new Promise((ok, ko) => {
      const res = new Map(), tr = db.transaction('vecteurs', 'readonly');
      tr.objectStore('vecteurs').openCursor().onsuccess = e => { const c = e.target.result; if (c) { res.set(c.key, c.value); c.continue(); } };
      tr.oncomplete = () => { db.close(); ok(res); };
      tr.onerror = () => { db.close(); ko(tr.error); };
    })),
  };
}

// Les groupes (groupes.js) et l'ordre choisi par la personne, gardés à côté
// des vecteurs : { modele, k, quand, groupes: [{ n, nom, taille, titres, debut, fin }],
// membres: { uuid: [g1, g2, s1, s2] }, ordre: null | [...] }.
export const lireGroupes = () => op('meta', 'readonly', m => m.get('groupes')).catch(() => null);
export const ecrireGroupes = g => op('meta', 'readwrite', m => g ? m.put(g, 'groupes') : m.delete('groupes'));

// ─── Le travail ──────────────────────────────────────────────────────────
// creerVectorisation({ conversations: () => [{uuid, titre, question, verso}], cle: () => clé,
//   magasin, fetch, modeles }) → { etat(), avancer({ toutes, rapporter }) }.
// avancer sans `toutes` : un seul paquet (le premier, pour connaître le prix),
// puis s'arrête. avancer({ toutes: true }) : tout le reste.
export function creerVectorisation({ conversations, cle, magasin, fetch: f = globalThis.fetch?.bind(globalThis), modeles = MODELES, paquet = PAQUET }) {
  async function etat() {
    const liste = conversations().filter(c => c && c.uuid);
    const meta = await magasin.meta();
    const faits = await magasin.faits();
    const restantes = liste.filter(c => !faits.has(c.uuid));
    const total = liste.length, nFaits = total - restantes.length;
    const parConv = meta && meta.n > 0 && meta.cout != null ? meta.cout / meta.n : null;
    return { total, faits: nFaits, restantes: restantes.length, modele: meta?.modele || null, dim: meta?.dim || null,
      cout: meta?.cout ?? null, estimeReste: parConv != null ? parConv * restantes.length : null, jetons: meta?.jetons ?? null, _restantes: restantes, _meta: meta };
  }

  async function avancer({ toutes = false, rapporter = () => {} } = {}) {
    const k = cle();
    if (!k) throw new ErreurVecteurs('Il faut d\'abord la clé OpenRouter (⋯ › Outils).');
    const e = await etat();
    let meta = e._meta || { modele: null, dim: null, n: 0, cout: 0, jetons: 0 };
    const reste = e._restantes;
    if (!reste.length) return etat();
    let i = 0;
    while (i < reste.length) {
      const lot = reste.slice(i, i + paquet);
      const textes = lot.map(texteDe).map(t => t || '(vide)');
      const avant = await depense({ cle: k, fetch: f });
      let r = null;
      const essais = meta.modele ? [meta.modele] : modeles;
      let derniere = null;
      for (const m of essais) {
        try { r = await vectoriserPaquet({ cle: k, modele: m, textes, fetch: f }); r.demande = m; break; }
        catch (err) {
          derniere = err;
          // ce modèle n'a pas de fournisseur sans rétention (ou n'existe pas) : le suivant
          if (!meta.modele && (err.statut === 404 || err.statut === 400)) continue;
          throw err;
        }
      }
      if (!r) throw new ErreurVecteurs('Aucun modèle de vecteurs n\'a de fournisseur sans rétention'
        + (derniere ? ` (dernière réponse : ${derniere.message})` : '.'));
      const dim = r.vecteurs[0].length;
      if (meta.modele && (meta.modele !== r.demande || meta.dim !== dim)) throw new ErreurVecteurs('Le modèle a changé en cours de route : efface les vecteurs et recommence.');
      let cout = r.cout;
      if (cout == null) {
        const apres = await depense({ cle: k, fetch: f });
        if (avant != null && apres != null) cout = Math.max(0, apres - avant);
      }
      await magasin.ecrire(lot.map((c, j) => [c.uuid, r.vecteurs[j]]));
      meta = { modele: r.demande, servi: r.modele, dim, n: meta.n + lot.length,
        cout: meta.cout != null && cout != null ? meta.cout + cout : null,
        jetons: (meta.jetons || 0) + (r.jetons || 0), quand: Date.now() };
      await magasin.ecrireMeta(meta);
      i += lot.length;
      rapporter(await etat());
      if (!toutes) break;
    }
    return etat();
  }

  return { etat, avancer, effacer: () => magasin.vider() };
}

// Pour le texte de l'écran : « 0,07 $ ».
export const dollars = x => x == null ? '?' : (x < 0.01 && x > 0 ? '< 0,01 $' : x.toLocaleString('fr-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' $');
