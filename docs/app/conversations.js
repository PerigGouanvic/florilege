// Les conversations importées : des milliers d'échanges avec une IA (une
// exportation au format Markdown, rendue légère par outils/conversations-md.py)
// posés dans la carte, chacun à son heure.
//
// À quoi ça sert : retrouver ce qu'on a demandé, quand, et ce qui en est
// sorti, parmi le reste de sa vie. Florilège n'en est pas l'archive : chaque
// conversation garde de quoi la reconnaître (titre, première question, début
// de la réponse, au verso) et l'adresse de l'original.
//
// Sans doublon, pour toujours : l'identité d'une conversation est son
// identifiant. Un second fichier remplace celles qu'on connaît déjà et ajoute
// les nouvelles.

import { garder, reprendre } from './garde-export.js?v=11';

export const CLE = 'conversations';
export const FORMAT = 'florilege-conversations-1';

// Le fichier rendu par l'outil → une liste de conversations complètes.
export function lireFichier(d) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.conversations)) throw new Error('ce fichier ne contient pas de conversations');
  const source = d.source || '', modele = d.adresse || '';
  return d.conversations.filter(c => c && c.uuid && Number.isFinite(c.t)).map(c => ({
    ...c,
    uuid: String(c.uuid),
    source: c.source || source,
    adresse: c.adresse || (modele ? modele.replace('{uuid}', c.uuid) : ''),
  }));
}

// Les connues, avec les nouvelles : même identifiant, la nouvelle remplace.
// Rend { liste (triée par date), ajoutees, remplacees }.
export function fusionner(anciennes, nouvelles) {
  const par = new Map((anciennes || []).map(c => [c.uuid, c]));
  let ajoutees = 0, remplacees = 0;
  for (const c of nouvelles) { if (par.has(c.uuid)) remplacees++; else ajoutees++; par.set(c.uuid, c); }
  return { liste: [...par.values()].sort((a, b) => a.t - b.t), ajoutees, remplacees };
}

// Une conversation → une spica. Elle arrive après coup (fundus), comme les
// vidéos d'un export.
export function enSpica(c) {
  return {
    conv: true, lien: 'conv:' + c.uuid, uuid: c.uuid, t: c.t, maj: c.maj, tPlantation: c.t, fundus: true,
    titre: c.titre || '', question: c.question || '', verso: c.verso || '',
    n: c.n || 0, modele: c.modele || '', adresse: c.adresse || '', source: c.source || '',
  };
}

// Le nom à montrer pour une source (« perplexity » → « Perplexity »).
export const nomSource = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : 'Conversation');

// ─── Dans le téléphone ───────────────────────────────────────────────────
let liste = [];
export const spicae = () => liste.map(enSpica);
export const nombre = () => liste.length;

export async function charger() {
  try { const v = await reprendre(CLE); liste = (v && v.donnees) || []; }
  catch (_) { liste = []; }
  return liste.length;
}

// Ranger un fichier choisi (texte JSON) avec ce qui est déjà rangé.
export async function ranger(texte, nom = '') {
  const nouvelles = lireFichier(JSON.parse(texte));
  let anciennes = [];
  try { const v = await reprendre(CLE); anciennes = (v && v.donnees) || []; } catch (_) { /* rien */ }
  const r = fusionner(anciennes, nouvelles);
  await garder(CLE, { donnees: r.liste, nom, quand: Date.now() });
  liste = r.liste;
  return { total: r.liste.length, ajoutees: r.ajoutees, remplacees: r.remplacees };
}
