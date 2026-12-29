// Trouver la bonne carte quand elle ne dit pas les mots qui y sont : « l'idée pour gâter ma prof »
// pour une conversation titrée « Cadeau ». Deux petites questions à l'IA, au lieu d'une grande :
//
//   1. d'autres mots   quels mots seraient écrits dans la bonne carte ? Florilège les cherche ;
//   2. le bon numéro   parmi dix cartes au plus, de laquelle parle-t-elle ? un chiffre, ou 0.
//
// Une petite IA lit mal une longue liste en répondant, mais elle choisit bien d'un chiffre.
// Rien n'est demandé quand les mots suffisent. Essai : outils/tests/test_flora_trouver.mjs.
import { chercherMieux } from './flora-outils.js?v=20261229-2';
import { plat, contenu } from './flora-apprend.js?v=20261229-2';
import { motsDIci } from './flora-mots-dici.js?v=20261229-2';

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

// « violon celle » → « violoncelle », si la carte connaît le mot recollé
function recolles(dit, scene) {
  const w = plat(dit).split(' ').filter(Boolean);
  for (let k = 0; k + 1 < w.length; k++) {
    const x = w[k] + w[k + 1];
    if (x.length < 7 || w[k].length < 3 || w[k + 1].length < 3) continue;
    let r = []; try { r = scene?.chercher?.(x) || []; } catch (_) { /* rien */ }
    if (r.length) return { cartes: r.slice(0, 10), comment: 'exact', avec: x };
  }
  return null;
}

// Le sens d'abord, les mots ensuite (Perig, 28 déc. 2026). Les cartes du même sens, la plus proche
// d'abord ; null sans clé, sans vecteurs, ou si le réseau tarde : les mots suffisent alors.
export async function parLeSens(scene, texte, { max = 8, delai = 4000 } = {}) {
  if (!scene?.echos || !String(texte || '').trim()) return null;
  let minuteur = null;
  try {
    const s = await Promise.race([scene.echos({ texte }), new Promise(r => { minuteur = setTimeout(r, delai); })]);
    return s?.parLeSens && s.echos?.length ? s.echos.slice().sort((a, b) => (b.force || 0) - (a.force || 0)).slice(0, max) : null;
  } catch (_) { return null; } finally { clearTimeout(minuteur); }
}
// r : ce que les mots ont trouvé (chercherMieux). Une carte que les deux trouvent garde l'extrait des mots.
export function sensPuisMots(sens, r, max = 12) {
  if (!sens?.length) return r;
  const mots = new Map(r.cartes.map(c => [c.id, c])), vus = new Set(sens.map(c => c.id));
  return { ...r, cartes: [...sens.map(c => mots.has(c.id) ? { ...c, ...mots.get(c.id) } : { ...c, ou: c.ou || 'sens' }), ...r.cartes.filter(c => !vus.has(c.id))].slice(0, max), comment: 'sens' };
}

// scene : chercher(mots), echos({ texte }) ; envoyer : (question) → Promise<string>
// → { cartes (la ou les choisies d'abord), choisies: [id] | null, comment, avec, appels, autres }
//   comment : 'exact' | 'racines' | 'appris' (les mots ont suffi) | 'sens' | 'autrement' | 'separes' | 'rien'
export async function trouver({ dit, mots = '', scene, envoyer, autres = [], propres = [], sorte = '', entre = null, parmi = [], sauf = [], forcer = false, sens = false, sensAussi = false, voulues = 0, autrement = true, choisir = true, plusieurs = false, max = 8 }) {
  // « la vidéo du compost », « la photo de la neige » : d'abord parmi les vidéos, parmi les photos
  const estDuGenre = c => plat(c.type).startsWith(plat(sorte)), nette = /^(?:video|photo)$/.test(plat(sorte)) || (plat(sorte) === 'conversation' && / (?:chat ?gpt|claude|gemini|perplexity|conversations?) /.test(` ${plat(dit)} `));
  let t = { cartes: [], comment: 'rien', avec: '' };
  if (mots && nette) t = chercherMieux({ chercher: q => (scene?.chercher?.(q) || []).filter(estDuGenre) }, mots, { autres, propres, max: 10 });
  const duGenreSeul = t.cartes.length > 0;
  if (mots && !duGenreSeul) t = chercherMieux(scene, mots, { autres, propres, max: 10, voisins: motsDIci });
  // « mes deux conversations sur le sommeil », et une seule porte ce mot : les mots d'ici qui le valent
  if (voulues && t.cartes.length < voulues) { const q = c => !sorte || estDuGenre(c); const n = new Map(); for (const m of motsDIci(contenu(mots))) for (const c of (scene?.chercher?.(m) || []).filter(q)) if (!t.cartes.some(y => y.id === c.id)) n.set(c.id, { c, n: (n.get(c.id)?.n || 0) + (c.ou === 'titre' ? 2 : 1) }); const plus = [...n.values()].sort((a, b) => b.n - a.n).slice(0, voulues - t.cartes.length).map(x => x.c); if (plus.length) t = { ...t, cartes: [...t.cartes, ...plus], comment: t.comment === 'rien' ? 'racines' : t.comment }; }
  // la dictée coupe un mot en deux (« violon celle ») : recollé, s'il est dans la carte
  if (!/^(?:exact|racines|appris)$/.test(t.comment)) { const l = recolles(dit, scene); if (l) t = l; }
  const juste = /^(?:exact|racines|appris)$/.test(t.comment), note = new Map(), fiche = new Map();
  const compter = (c, p) => { note.set(c.id, (note.get(c.id) || 0) + p); if (!fiche.has(c.id)) fiche.set(c.id, c); };
  t.cartes.forEach((c, k) => compter(c, juste ? 3 - k * 0.1 : 1 / (1 + k * 0.4)));
  let appels = 0, siens = [], parLeSens = false;
  // le sens, si le téléphone a de quoi : les plus proches comptent le plus, et les synonymes ne servent plus
  if ((!juste || forcer || sensAussi) && sens && scene?.echos) {
    try {
      const s = await Promise.race([scene.echos({ texte: dit }), new Promise(r => setTimeout(r, 4000))]);
      if (s?.parLeSens && s.echos?.length) { parLeSens = true; const l = s.echos.slice().sort((a, b) => (b.force || 0) - (a.force || 0)).slice(0, 10), haut = l[0].force || 1; l.forEach((c, k) => compter(c, 2 * ((c.force || haut) / haut) ** 3 / (1 + k * 0.08))); }
    } catch (_) { /* les mots suffiront */ }
  }
  if ((!juste || forcer) && !parLeSens && autrement && envoyer) {
    try { appels++; siens = lireMots(await envoyer(questionMots(dit)), dit); } catch (_) { siens = []; }
    for (const m of siens) { const r = chercherMieux(scene, m, { max: 30 }); if (r.comment !== 'separes') for (const c of r.cartes) compter(c, (c.ou === 'titre' ? 1.1 : 0.8) / Math.log2(2 + r.cartes.length)); }
  }
  const duGenre = c => sorte && plat(c.type).startsWith(plat(sorte)) ? 0.5 : 0;
  let cartes = [...note].map(([id, p]) => ({ c: fiche.get(id), p: p + duGenre(fiche.get(id)) })).sort((a, b) => b.p - a.p).slice(0, 10).map(x => x.c);
  if (sauf.length) { const non = new Set(sauf.map(String)); cartes = cartes.filter(c => !non.has(String(c.id))); }
  if (duGenreSeul) { const l = cartes.filter(estDuGenre); if (l.length) cartes = l; }
  // « l'été passé » : celles de ce temps-là, s'il y en a (parmi : à défaut, toutes celles de ce temps-là)
  if (entre) { const la = cartes.filter(c => c.t >= entre[0] && c.t <= entre[1]); if (la.length) cartes = la; else if (parmi.length) cartes = parmi.slice(0, 10); }
  const comment = !cartes.length ? 'rien' : juste ? t.comment : parLeSens ? 'sens' : siens.length ? 'autrement' : t.comment, avec = [t.avec, siens.join(', ')].filter(Boolean).join(' ; ');
  if (!cartes.length || !choisir || !envoyer || (juste && cartes.length === 1)) return { cartes: cartes.slice(0, max), choisies: juste && cartes.length === 1 ? [cartes[0].id] : null, comment, avec, appels, autres: siens };
  // « tout ce qui parle de châtaignes » : toutes celles où ces mots sont
  if (juste && plusieurs) return { cartes, choisies: cartes.map(c => c.id), comment, avec, appels, autres: siens };
  let k = null;
  try { appels++; k = lireChoix(await envoyer(questionChoix(dit, cartes, { plusieurs })), cartes.length, { plusieurs }); } catch (_) { k = null; }
  // « aucune » : si les mots exacts y sont, on ne la croit pas ; sinon, rien n'a été trouvé
  if (k && !k.length) return juste ? { cartes: cartes.slice(0, max), choisies: null, comment, avec, appels, autres: siens } : { cartes: [], choisies: [], comment: 'rien', avec, appels, autres: siens };
  const choisies = k ? k.map(i => cartes[i].id) : null;
  if (choisies) cartes = [...k.map(i => cartes[i]), ...cartes.filter((_, i) => !k.includes(i))];
  // ses mots n'y sont presque pas : peut-être la bonne, peut-être seulement la plus proche
  let loin = false;
  const elue = choisies ? choisies.length === 1 && choisies[0] : cartes[0]?.id;
  if (!juste && !parLeSens && elue) {
    const w = contenu(mots).filter(x => x.length > 2), la = w.filter(x => { try { return (scene.chercher(x.length > 5 ? x.slice(0, -1) : x) || []).some(c => c.id === elue); } catch (_) { return false; } });
    loin = w.length > 1 && la.length < w.length / 2;
  }
  return { cartes: cartes.slice(0, max), choisies, comment, avec, appels, autres: siens, loin };
}
