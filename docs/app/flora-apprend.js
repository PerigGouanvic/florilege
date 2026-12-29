// Ce que Flora apprend de la personne (Perig, 25 déc. 2026 : « il faut que Flora puisse
// apprendre autant que possible »).
//
// Une petite IA ne change pas : c'est ce qu'on lui donne à lire qui change. Flora apprend donc
// dans le téléphone, en clair, et le harnais choisit à chaque demande ce qui peut servir :
//
//   faits     ce que la personne lui a dit d'elle, avec ses mots (« Ma sœur s'appelle Léa »).
//             N'y entre que ce qu'elle a accepté, ou demandé de retenir ;
//   regles    « quand je dis … , fais … » ;
//   mots      les mots qui se valent dans sa carte (« char » et « voiture ») : appris quand une
//             recherche ne donne rien et que la suivante trouve, ou dits par elle ;
//   gestes    ce qu'elle a demandé et ce qu'elle a accepté : l'exemple le plus proche accompagne
//             une demande semblable, et aide à ouvrir la bonne page du wiki. La même phrase,
//             acceptée deux fois avec le même geste, devient un réflexe : plus besoin de l'IA ;
//   lecons    ce qu'elle a refusé ou corrigé.
//
// Tout se voit et s'efface (« qu'est-ce que tu as appris ? », flora-savoir.js), reste dans le
// téléphone (CLE, donc dans la sauvegarde), et rien n'agit sans elle : un réflexe reste une
// proposition. Logique seule ; essai : outils/tests/test_flora_apprend.mjs.

import { periodeDans } from './flora-periodes.js?v=20261229-2';

export const CLE = 'florilege-flora-memoire-v1';
export const FAITS_MAX = 150, REGLES_MAX = 60, GESTES_MAX = 200, LECONS_MAX = 60, MOTS_MAX = 120, TOURNURES_MAX = 100;
export const REFLEXE_DES = 2;    // la même phrase, acceptée tant de fois avec le même geste

export const vide = () => ({ v: 1, faits: [], regles: [], mots: [], gestes: [], lecons: [], ecartes: [], tournures: [] });
export function lire(stock = globalThis.localStorage) {
  try {
    const m = JSON.parse(stock.getItem(CLE) || 'null');
    if (m && m.v === 1) { const n = vide(); for (const k of Object.keys(n)) if (k !== 'v' && Array.isArray(m[k])) n[k] = m[k]; return n; }
  } catch (_) { /* illisible : neuve */ }
  return vide();
}
export function garder(m, stock = globalThis.localStorage) { try { stock.setItem(CLE, JSON.stringify(m)); return true; } catch (_) { return false; } }

// ── les mots d'une phrase ────────────────────────────────────────────────────
export const plat = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim();
// les mots-outils : ils ne disent pas de quoi on parle
const OUTILS = new Set(('a ai aie ait as au aux avec avait avais avez avoir ce ces cet cette ca cela ci c d dans de des du deja donc dont elle elles en est es et etait etais ete etre eu '
  + 'fait faire fais faut il ils j je jamais l la le les leur leurs lui là m ma mais me meme mes mien mon moi n ne ni nos notre nous on ont ou où par pas peu peux peut plus pour pourquoi qu quand que quel quelle quelles '
  + 'quels qui quoi s sa sans se ses si son sont sous suis sur t ta te tes toi ton tous tout toute toutes tres tu un une va vais veux voudrais vous vos votre y stp flora svp merci alors bon ok oui non').split(' '));
const FINALES = /(?:issements?|ements?|ations?|euses?|eurs?|antes?|ants?|aient|ees?|er|ir|ez|ais|ait|ent|ons|es|s|x|e)$/;
export function racine(w) {
  // deux fois : « dernière » → « dernier » → « derni », comme « dernier »
  for (let k = 0; k < 2 && w.length >= 5; k++) { const m = w.match(FINALES); if (!m || w.length - m[0].length < 4) break; w = w.slice(0, -m[0].length); }
  return w;
}
export const contenu = t => plat(t).split(' ').filter(w => w && w.length > 1 && !OUTILS.has(w));
export const racines = t => [...new Set(contenu(t).map(racine))];

// Les morceaux d'une demande et leur poids : la tournure (« où est ma… ») compte autant que le sujet.
function morceaux(t) {
  const w = plat(t).split(' ').filter(Boolean), m = new Map();
  for (const x of w) m.set(racine(x), OUTILS.has(x) ? 0.3 : 0.6);
  for (let k = 1; k < w.length; k++) m.set(w[k - 1] + ' ' + w[k], 0.7);
  return m;
}
// à quel point deux demandes se ressemblent, de 0 à 1
export function ressemble(a, b) {
  const A = morceaux(a), B = morceaux(b);
  let commun = 0, tout = 0;
  for (const [k, p] of A) { tout += p; if (B.has(k)) commun += p; }
  for (const p of B.values()) tout += p;
  return tout ? 2 * commun / tout : 0;
}

let compteur = 0;
const neuf = t => (t % 1e10).toString(36) + (compteur++ % 1296).toString(36);
const sansPoint = t => String(t || '').replace(/\s+/g, ' ').trim();

// ── les faits ────────────────────────────────────────────────────────────────
// { id, texte, sujet?, quand, de: 'dit' | 'accepte' }. Le même sujet, ou presque la même
// phrase : le nouveau remplace l'ancien (elle a déménagé, son avis a changé).
export function memeFait(a, b) {
  if (a.sujet && b.sujet && plat(a.sujet) === plat(b.sujet)) return true;
  const A = racines(a.texte), B = new Set(racines(b.texte));
  if (!A.length || !B.size) return plat(a.texte) === plat(b.texte);
  const commun = A.filter(x => B.has(x)).length;
  return commun / Math.max(A.length, B.size) >= 0.75;
}
export function ajouterFait(m, { texte, sujet = '', de = 'dit' }, maintenant = Date.now()) {
  texte = sansPoint(texte).slice(0, 400); sujet = sansPoint(sujet).slice(0, 60);
  if (!texte) return { m, fait: null };
  const fait = { id: 'f' + neuf(maintenant), texte, ...(sujet ? { sujet } : {}), quand: maintenant, de };
  const remplace = m.faits.find(f => memeFait(f, fait)) || null;
  if (!remplace && m.faits.length >= FAITS_MAX) return { m, fait: null, plein: true };
  return { m: { ...m, faits: [...m.faits.filter(f => f !== remplace), fait], ecartes: m.ecartes.filter(x => x !== plat(texte)) }, fait, remplace };
}
// la manière de lui parler vaut pour toutes les réponses
const MANIERE = /\b(?:je prefere|j aime (?:pas|mieux)|n aime pas|appelle moi|je m appelle|mon nom|mon prenom|reponds?|repondes?|parle(?:s|r)? moi|tutoie\w*|vouvoie\w*|arrete|ne (?:me |dis|fais|finis|commence)|pas d emoji|en (?:francais|anglais)|phrases?|court|bref|allergique)\b/;
export const estManiere = f => MANIERE.test(plat(f.texte));
// Les faits à joindre à une demande : la manière d'abord, puis ce qui touche ses mots, puis le plus récent.
export function faitsPour(m, phrase, budget = 700) {
  const mots = new Set(racines(phrase));
  const notes = m.faits.map((f, k) => {
    const r = [...racines(f.texte), ...racines(f.sujet || '')];
    const touche = r.filter(x => mots.has(x)).length;
    return { f, s: (estManiere(f) ? 3 : 0) + touche * 2 + k / (m.faits.length + 1) };
  }).sort((a, b) => b.s - a.s);
  const pris = [];
  for (const { f } of notes) { if (f.texte.length + 4 > budget) continue; pris.push(f); budget -= f.texte.length + 4; }
  return pris;
}

// Ce qui mérite d'être retenu dans ce qu'elle écrit, sans l'IA : un nom, un lieu, une manière.
// Ses propres mots, jamais reformulés. → [{ texte, sujet }]
const PROCHE = '(?:mari|femme|conjointe?|blonde|chum|copain|copine|compagnon|compagne|ex|s(?:œ|oe)ur|fr[èe]re|m[èe]re|p[èe]re|fils|fille|cousine?|tante|oncle|ni[èe]ce|neveu|grand[- ]m[èe]re|grand[- ]p[èe]re|belle[- ]m[èe]re|beau[- ]p[èe]re|belle[- ]s(?:œ|oe)ur|beau[- ]fr[èe]re|amie?|chien|chienne|chat|chatte|patron|patronne|m[ée]decin|psy|dentiste|voisine?|prof|professeure?|colocataire|coloc|b[ée]b[ée]|petite?[- ]fille|petit[- ]fils)';
const FLAIR = [
  [new RegExp(`((?:[Mm]on|[Mm]a) ${PROCHE}) (?:s'appelle|c'est|se nomme|a pour nom) \\p{Lu}[\\p{L}'-]+(?: \\p{Lu}[\\p{L}'-]+)?`, 'u'), 1],
  [/\bje m'appelle (?!pas\b)\p{L}[\p{L}'-]+/iu, 'mon nom'],
  [/\bappelle[- ]moi (?!pas\b|quand\b|demain\b|plus\b)\p{Lu}[\p{L}'-]+/u, 'mon nom'],
  [/\bj'habite (?:maintenant |désormais )?(?:à|au|aux|en|dans|sur) [^.,;!?\n]{2,40}/iu, 'où j\'habite'],
  [/\b(?:mon anniversaire|ma fête) (?:est|c'est|tombe) le [^.,;!?\n]{3,30}/iu, 'mon anniversaire'],
  [/\bje suis allergique (?:à|au|aux) [^.,;!?\n]{2,40}/iu, 'mes allergies'],
  [/\bje (?:préfère|préférerais|voudrais|veux|aimerais) que tu [^.;!?\n]{4,120}/iu, null],
  [/\b(?:arrête de|ne me|ne) (?:dis|parle|réponds?|fais|finis|commence|mets|propose|pose)\w* [^.;!?\n]{0,80}\b(?:plus|jamais)\b[^.;!?\n]{0,60}/iu, null],
  [/\b(?:désormais|dorénavant|à partir de maintenant|à l'avenir),? [^.;!?\n]{6,140}/iu, null],
];
export function flairer(message, m = vide()) {
  const s = String(message || '').replace(/[’]/g, '\''), trouves = [];
  if (s.length > 1500) return trouves;                      // un texte collé n'est pas une confidence
  for (const [re, sujet] of FLAIR) {
    const x = s.match(re);
    if (!x) continue;
    // une question ou une supposition n'apprend rien
    const phrase = (s.slice(x.index).match(/^[^.!?\n]*[.!?]?/) || [''])[0], avant = s.slice(Math.max(0, x.index - 24), x.index);
    if (/\?$/.test(phrase) || /\b(?:si|comme si|est-ce que|imagine|suppose)\s*$/i.test(avant)) continue;
    const texte = x[0].trim().replace(/^\p{Ll}/u, c => c.toUpperCase()) + '.', f = { texte, ...(sujet === 1 ? { sujet: x[1].toLowerCase() } : sujet ? { sujet } : {}) };
    if (m.faits.some(g => plat(g.texte) === plat(texte) || memeFait(g, f) && racines(texte).every(r => racines(g.texte).includes(r)))) continue;
    if (m.ecartes.includes(plat(texte)) || trouves.some(g => memeFait(g, f))) continue;
    trouves.push(f);
  }
  return trouves.slice(0, 2);
}
export const ecarter = (m, texte) => ({ ...m, ecartes: [...m.ecartes.filter(x => x !== plat(texte)), plat(texte)].slice(-200) });

// Ce qu'une IA a cru lire dans la conversation : on ne garde que ce que la personne a vraiment
// écrit (assez de ses mots s'y retrouvent), et qu'on ne sait pas déjà.
export function filtrerDistille(liste, siens, m = vide()) {
  const dits = new Set(siens.flatMap(racines));
  const r = [];
  for (const x of Array.isArray(liste) ? liste : []) {
    const texte = sansPoint(typeof x === 'string' ? x : x?.texte), sujet = sansPoint(x?.sujet);
    const mots = racines(texte);
    if (texte.length < 8 || texte.length > 200 || !mots.length) continue;
    if (mots.filter(w => dits.has(w)).length / mots.length < 0.7) continue;
    const f = { texte, ...(sujet ? { sujet } : {}) };
    if (m.ecartes.includes(plat(texte)) || [...m.faits, ...r].some(g => memeFait(g, f))) continue;
    r.push(f);
  }
  return r.slice(0, 3);
}

// ── les règles : « quand je dis X, fais Y » ──────────────────────────────────
export function ajouterRegle(m, { dis, fais }, maintenant = Date.now()) {
  dis = sansPoint(dis).slice(0, 120); fais = sansPoint(fais).slice(0, 300);
  if (!plat(dis) || !fais) return { m, regle: null };
  const regle = { id: 'r' + neuf(maintenant), dis, fais, quand: maintenant };
  return { m: { ...m, regles: [...m.regles.filter(r => plat(r.dis) !== plat(dis)), regle].slice(-REGLES_MAX) }, regle };
}
export const reglesPour = (m, phrase) => { const p = ` ${plat(phrase)} `; return m.regles.filter(r => p.includes(` ${plat(r.dis)} `)); };

// ── les mots qui se valent ───────────────────────────────────────────────────
// { a, b, n, dit? } : a, b en clair ; n fois vus ; dit : elle l'a dit elle-même
const memeMots = (x, a, b) => { const A = plat(a), B = plat(b), P = plat(x.a), Q = plat(x.b); return P === A && Q === B || P === B && Q === A; };
export function ajouterMots(m, a, b, { dit = false } = {}, maintenant = Date.now()) {
  a = sansPoint(a).slice(0, 60); b = sansPoint(b).slice(0, 60);
  if (!plat(a) || !plat(b) || plat(a) === plat(b)) return m;
  // « tomate » et « tomates » : la recherche s'en charge déjà
  if (racines(a).join(' ') && racines(a).join(' ') === racines(b).join(' ')) return m;
  const deja = m.mots.find(x => memeMots(x, a, b));
  const x = deja ? { ...deja, n: deja.n + 1, dit: deja.dit || dit, quand: maintenant } : { id: 'm' + neuf(maintenant), a, b, n: 1, ...(dit ? { dit } : {}), quand: maintenant };
  return { ...m, mots: [...m.mots.filter(y => y !== deja), x].slice(-MOTS_MAX) };
}
// les autres façons de dire ces mots, les plus sûres d'abord
export function autresMots(m, mots) {
  const p = plat(mots), r = [];
  for (const x of [...m.mots].sort((u, v) => (v.dit ? 9 : 0) + v.n - (u.dit ? 9 : 0) - u.n)) {
    if (plat(x.a) === p) r.push(x.b); else if (plat(x.b) === p) r.push(x.a);
  }
  if (!r.length && p.includes(' ')) for (const w of p.split(' ')) for (const y of w.length >= 3 && !OUTILS.has(w) ? autresMots(m, w) : []) r.push(y);
  return [...new Set(r)].slice(0, 4);
}

// ── les gestes acceptés, et les réflexes ─────────────────────────────────────
// { id, dit, action, modele, args?, lectures?, pages, n, quand }
// ce qui, dans une demande, dépend du moment : on ne peut pas la rejouer telle quelle
const MOMENT = /\b(?:ce|cet|cette|ces|celle|celui|celles|ceux|ca|cela|ici|la|les|l|le|lui|deux|autre|meme|aussi|encore|suivante?|precedente?|premiere?|derniere?s?|deuxieme)$|\b(?:ce|cet|cette|ces|celle|celui|celles|ceux|ca|cela|ici|moi les|la voir|les voir)\b/;
const REJOUABLES = new Set(['voler', 'cadrer', 'allerAuPresent', 'disperser', 'deplier', 'ranger', 'montrer', 'rassembler']);
// la forme d'un geste, sans ce qui ne vaut que cette fois-là
export function modeleDe(action, args = {}) {
  const o = {};
  if (args.ids) o.ids = ['…']; else if (args.id) o.id = '…';
  if (args.geste) o.geste = args.geste;
  if (args.sortes) o.sorte = args.sortes[0];
  if (args.debut != null || args.fin != null) o.periode = '…';
  if (args.sujet && action === 'ranger') o.sujet = args.sujet;
  if (args.texte) o.texte = '…';
  return `ACTION ${action} ${JSON.stringify(o)}`;
}
export function reussite(m, { dit, action, args = {}, lectures = [], pages = [] }, maintenant = Date.now()) {
  const d = sansPoint(dit).slice(0, 200), p = plat(d);
  if (!p || p.split(' ').length > 40) return m;
  const deja = m.gestes.find(g => plat(g.dit) === p && g.action === action);
  // le même geste, exactement ? (une période dite en mots se recompte chaque fois)
  const per = periodeDans(d, maintenant), parMots = per && (args.debut != null || args.fin != null) && args.debut === per.debut && args.fin === per.fin;
  const gardes = parMots ? { ...args, debut: undefined, fin: undefined, periode: per.mots } : args;
  const cle = JSON.stringify(gardes);
  const g = deja ? { ...deja, n: deja.n + 1, suite: deja.cle === cle ? (deja.suite || 1) + 1 : 1, cle, quand: maintenant, pages: [...new Set([...deja.pages, ...pages])].slice(0, 3) }
    : { id: 'g' + neuf(maintenant), dit: d, action, modele: modeleDe(action, args), lectures: lectures.slice(0, 3), pages: pages.slice(0, 3), n: 1, suite: 1, cle, quand: maintenant };
  let gestes = [...m.gestes.filter(x => x !== deja), g];
  if (gestes.length > GESTES_MAX) {   // le moins utile s'en va : vu une fois, il y a longtemps
    const pire = [...gestes].sort((x, y) => x.n - y.n || x.quand - y.quand)[0];
    gestes = gestes.filter(x => x !== pire);
  }
  return { ...m, gestes, lecons: m.lecons.filter(l => !(plat(l.dit) === p && l.action !== action && !l.correction)) };
}
// La même phrase, déjà acceptée avec le même geste : { action, args, n } ou null.
export function reflexe(m, phrase, maintenant = Date.now()) {
  const p = plat(phrase);
  if (!p || MOMENT.test(p)) return null;
  const g = m.gestes.find(x => plat(x.dit) === p && (x.suite || 0) >= REFLEXE_DES && REJOUABLES.has(x.action));
  if (!g || m.lecons.some(l => plat(l.dit) === p && l.action === g.action && l.quand > g.quand)) return null;
  let args;
  try { args = JSON.parse(g.cle); } catch (_) { return null; }
  if (args.periode) { const per = periodeDans(phrase, maintenant); if (!per) return null; args = { ...args, debut: per.debut, fin: per.fin }; delete args.periode; }
  return { action: g.action, args, n: g.n };
}
// Les exemples les plus proches d'une demande → [{ dit, modele, lectures, s }]
export function exemplesPour(m, phrase, n = 2, seuil = 0.4) {
  return m.gestes.map(g => ({ ...g, s: ressemble(g.dit, phrase) * (1 + Math.min(0.2, 0.05 * (g.n - 1))) })).filter(g => g.s >= seuil).sort((a, b) => b.s - a.s).slice(0, n);
}
// Ce que ses demandes passées disent des pages à ouvrir → { cle: score }
export function pagesPour(m, phrase) {
  const r = {};
  for (const g of m.gestes) {
    const s = ressemble(g.dit, phrase);
    if (s < 0.33) continue;
    for (const c of g.pages) r[c] = Math.max(r[c] || 0, 2.5 * s * (1 + Math.min(0.5, 0.1 * (g.n - 1))));
  }
  return r;
}

// ── les refus et les corrections ─────────────────────────────────────────────
// { id, dit, action, resume, correction?, ensuite?, n, quand }
export function refus(m, { dit, action, resume = '', correction = '' }, maintenant = Date.now()) {
  const d = sansPoint(dit).slice(0, 200), p = plat(d);
  if (!p) return m;
  const deja = m.lecons.find(l => plat(l.dit) === p && l.action === action);
  const l = { ...(deja || { id: 'l' + neuf(maintenant), dit: d, action, n: 0 }), resume: sansPoint(resume).slice(0, 160), ...(correction ? { correction: sansPoint(correction).slice(0, 200) } : {}), quand: maintenant };
  l.n++;
  // un réflexe refusé n'en est plus un
  const gestes = m.gestes.map(g => plat(g.dit) === p && g.action === action ? { ...g, suite: 0 } : g);
  return { ...m, gestes, lecons: [...m.lecons.filter(x => x !== deja), l].slice(-LECONS_MAX) };
}
// après une correction, ce qu'elle a accepté : la leçon est complète
export function corrige(m, { dit, action }) {
  const p = plat(dit);
  return { ...m, lecons: m.lecons.map(l => plat(l.dit) === p && l.correction ? { ...l, ensuite: action } : l) };
}
// un refus seul ne prouve rien (elle a changé d'avis) : il compte à la deuxième fois, ou expliqué
export function leconsPour(m, phrase, n = 1) {
  return m.lecons.filter(l => l.correction || l.n >= 2).map(l => ({ ...l, s: ressemble(l.dit, phrase) })).filter(l => l.s >= 0.5).sort((a, b) => b.s - a.s).slice(0, n);
}

// ── dire à l'IA ce qui sert à cette demande ──────────────────────────────────
export function pourIA(m, phrase, { faits = true, exemples = true, lecons = true, budget = 700 } = {}) {
  const l = [];
  if (faits) {
    const f = faitsPour(m, phrase, budget);
    if (f.length) l.push('Ce qu\'elle t\'a appris, avec ses mots à elle (sers-t\'en sans le réciter) :\n' + f.map(x => `- ${x.texte}`).join('\n'));
    const r = reglesPour(m, phrase);
    if (r.length) l.push(r.map(x => `Quand elle dit « ${x.dis} » : ${x.fais}`).join('\n'));
  }
  const ex = exemples ? exemplesPour(m, phrase) : [];
  if (ex.length) l.push('Avant, elle a accepté :\n' + ex.map(e => `« ${e.dit} » → ${[...(e.lectures || []).map(x => 'ACTION ' + x), e.modele].join(', puis ')}`).join('\n'));
  const le = lecons ? leconsPour(m, phrase) : [];
  for (const x of le) l.push(`Quand elle a dit « ${x.dit} », elle a refusé « ${x.resume || x.action} ».${x.correction ? ` Elle voulait : « ${x.correction} ».` : ''}${x.ensuite && x.ensuite !== x.action ? ` C'était ${x.ensuite}.` : ''}`);
  return l.join('\n\n');
}

// ── oublier ──────────────────────────────────────────────────────────────────
// ── les tournures ──
// une phrase sur elle qu'elle n'avait pas comprise, et ce qu'elle voulait dire (flora-parler.js)
export function ajouterTournure(m, sujet, dit, maintenant = Date.now()) {
  const p = plat(dit), l = (m.tournures || []).filter(x => plat(x.dit) !== p);
  return { ...m, tournures: [...l, { id: 't' + maintenant.toString(36), dit: String(dit).slice(0, 200), sujet, quand: maintenant }].slice(-TOURNURES_MAX) };
}

export function oublier(m, id) {
  const sorte = { f: 'faits', r: 'regles', m: 'mots', g: 'gestes', l: 'lecons', t: 'tournures' }[String(id)[0]];
  if (!sorte) return m;
  const parti = m[sorte].find(x => x.id === id);
  const n = { ...m, [sorte]: m[sorte].filter(x => x.id !== id) };
  return sorte === 'faits' && parti ? ecarter(n, parti.texte) : n;   // Flora ne le reproposera pas
}
export const combien = m => ({ faits: m.faits.length, regles: m.regles.length, mots: m.mots.length, gestes: m.gestes.length, reflexes: m.gestes.filter(g => (g.suite || 0) >= REFLEXE_DES && REJOUABLES.has(g.action) && !MOMENT.test(plat(g.dit))).length, lecons: m.lecons.length });
