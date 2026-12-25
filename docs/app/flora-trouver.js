// Trouver la bonne carte quand elle ne dit pas les mots qui y sont : « l'idée pour gâter ma prof »
// pour une conversation titrée « Cadeau ». Deux petites questions à l'IA, au lieu d'une grande :
//
//   1. d'autres mots   quels mots seraient écrits dans la bonne carte ? Florilège les cherche ;
//   2. le bon numéro   parmi dix cartes au plus, de laquelle parle-t-elle ? un chiffre, ou 0.
//
// Une petite IA lit mal une longue liste en répondant, mais elle choisit bien d'un chiffre.
// Rien n'est demandé quand les mots suffisent. Essai : outils/tests/test_flora_trouver.mjs.
import { chercherMieux } from './flora-outils.js?v=1';
import { plat, contenu } from './flora-apprend.js?v=1';

const court = (t, n) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
const leJour = t => Number.isFinite(t) ? new Date(t).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' }) : '?';

export const questionMots = dit => `Quelqu'un cherche quelque chose dans ses notes, ses photos, ses vidéos et ses conversations. Il dit : « ${court(dit, 400)} »\n\nQuels mots seraient écrits dans la bonne note ? Donne 8 mots, séparés par des virgules : des synonymes et des mots plus précis. Rien d'autre.`;
export function lireMots(rep, dit = '') {
  const deja = new Set(contenu(dit)), vus = new Set();
  return String(rep || '').split(/[,;\n]+/).map(x => plat(x.replace(/^\W*\d+[.)]\s*/, ''))).filter(x => {
    if (x.length < 3 || x.split(' ').length > 3 || vus.has(x) || deja.has(x) || /^(?:notes?|photos?|videos?|conversations?|date|moment|souvenir)$/.test(x)) return false;
    vus.add(x); return true;
  }).slice(0, 10);
}

export const ligneChoix = (c, k) => { const t = court(c.titre, 90), e = court(c.extrait || c.texte || '', 130); return `${k + 1}. ${c.type || 'carte'}, ${leJour(c.t)} : ${t}${e && plat(e).slice(0, 40) !== plat(t).slice(0, 40) ? ` (${e})` : ''}`; };
export const questionChoix = (dit, cartes, { plusieurs = false } = {}) => `Voici des cartes de la vie de quelqu'un :\n${cartes.map(ligneChoix).join('\n')}\n\nIl dit : « ${court(dit, 400)} »\n\n${plusieurs
  ? 'Quelles cartes conviennent ? Réponds seulement par leurs numéros, séparés par des virgules, ou 0 si aucune ne convient.'
  : 'De quelle carte parle-t-il ? Réponds seulement par son numéro, ou 0 si aucune ne parle de cela.'}`;
// → [indices], [] pour 0, null si rien ne se lit
export function lireChoix(rep, n, { plusieurs = false } = {}) {
  const l = (String(rep || '').match(/\d+/g) || []).map(Number);
  if (!l.length) return null;
  if (l[0] === 0) return [];
  const bons = [...new Set(l.filter(k => k >= 1 && k <= n).map(k => k - 1))];
  return bons.length ? (plusieurs ? bons : bons.slice(0, 1)) : null;
}

// scene : chercher(mots), echos({ texte }) ; envoyer : (question) → Promise<string>
// → { cartes (la ou les choisies d'abord), choisies: [id] | null, comment, avec, appels, autres }
//   comment : 'exact' | 'racines' | 'appris' (les mots ont suffi) | 'autrement' | 'separes' | 'rien'
export async function trouver({ dit, mots = '', scene, envoyer, autres = [], propres = [], sorte = '', entre = null, autrement = true, choisir = true, plusieurs = false, max = 8 }) {
  const t = mots ? chercherMieux(scene, mots, { autres, propres, max: 10 }) : { cartes: [], comment: 'rien', avec: '' };
  const juste = /^(?:exact|racines|appris)$/.test(t.comment), note = new Map(), fiche = new Map();
  const compter = (c, p) => { note.set(c.id, (note.get(c.id) || 0) + p); if (!fiche.has(c.id)) fiche.set(c.id, c); };
  t.cartes.forEach((c, k) => compter(c, juste ? 3 - k * 0.1 : 1 / (1 + k * 0.4)));
  let appels = 0, siens = [];
  if (!juste && autrement && envoyer) {
    try { appels++; siens = lireMots(await envoyer(questionMots(dit)), dit); } catch (_) { siens = []; }
    for (const m of siens) { const r = chercherMieux(scene, m, { max: 30 }); if (r.comment !== 'separes') for (const c of r.cartes) compter(c, (c.ou === 'titre' ? 1.1 : 0.8) / Math.log2(2 + r.cartes.length)); }
    // le sens, si le téléphone a de quoi : il passe devant les synonymes
    try { const s = scene.echos && await Promise.race([scene.echos({ texte: dit }), new Promise(r => setTimeout(r, 4000))]); if (s?.parLeSens) (s.echos || []).forEach(c => compter(c, 0.9)); } catch (_) { /* les mots suffiront */ }
  }
  const duGenre = c => sorte && plat(c.type).startsWith(plat(sorte)) ? 0.5 : 0;
  let cartes = [...note].map(([id, p]) => ({ c: fiche.get(id), p: p + duGenre(fiche.get(id)) })).sort((a, b) => b.p - a.p).slice(0, 10).map(x => x.c);
  // « l'été passé » : celles de ce temps-là, s'il y en a
  if (entre) { const la = cartes.filter(c => c.t >= entre[0] && c.t <= entre[1]); if (la.length) cartes = la; }
  const comment = !cartes.length ? 'rien' : juste ? t.comment : siens.length ? 'autrement' : t.comment, avec = [t.avec, siens.join(', ')].filter(Boolean).join(' ; ');
  if (!cartes.length || !choisir || !envoyer || (juste && cartes.length === 1)) return { cartes: cartes.slice(0, max), choisies: juste && cartes.length === 1 ? [cartes[0].id] : null, comment, avec, appels, autres: siens };
  // « tout ce qui parle de châtaignes » : toutes celles où ces mots sont
  if (juste && plusieurs) return { cartes, choisies: cartes.map(c => c.id), comment, avec, appels, autres: siens };
  let k = null;
  try { appels++; k = lireChoix(await envoyer(questionChoix(dit, cartes, { plusieurs })), cartes.length, { plusieurs }); } catch (_) { k = null; }
  // « aucune » : si les mots exacts y sont, on ne la croit pas ; sinon, rien n'a été trouvé
  if (k && !k.length) return juste ? { cartes: cartes.slice(0, max), choisies: null, comment, avec, appels, autres: siens } : { cartes: [], choisies: [], comment: 'rien', avec, appels, autres: siens };
  const choisies = k ? k.map(i => cartes[i].id) : null;
  if (choisies) cartes = [...k.map(i => cartes[i]), ...cartes.filter((_, i) => !k.includes(i))];
  return { cartes: cartes.slice(0, max), choisies, comment, avec, appels, autres: siens };
}
