// Le wiki de Flora (flora-wiki.md) : lire ses pages, choisir celles qui servent à ce qu'on
// vient de lui dire, en réveiller, en endormir, en ajouter.
//
// Une petite IA se perd dans une longue consigne. Le harnais ne lui donne donc que l'essentiel,
// et deux ou trois pages choisies d'après la demande. Beaucoup de possibilités, pas forcément
// activées (Perig, 25 déc. 2026) : une page endormie ne coûte rien.
//
// Trois sources, dans l'ordre : les pages de la maison (flora-wiki.md), l'état que la personne
// leur a donné (éveillée ou endormie), et ses pages à elle. Tout est dans le téléphone (CLE,
// donc dans la sauvegarde). Logique seule, sauf charger() ; essai : outils/tests/test_flora_wiki.mjs.

export const CLE = 'florilege-flora-wiki-v1';         // { etats: { cle: 'éveillée'|'endormie' }, pages: [page à elle] }
const CLE_TEXTE = 'florilege-flora-wiki-texte';       // la dernière copie de flora-wiki.md (hors ligne)
export const PAGES_MAX = 40, PAGE_MAX = 1200;         // ses pages à elle

export const plat = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export const cleDe = nom => plat(nom).replace(/ /g, '-');

// ── lire les pages ───────────────────────────────────────────────────────────
const DRAPEAUX = { periode: 'periode', fixee: 'fixee', page: 'page', bulle: 'bulle', reponse: 'reponse', recit: 'recit', rappel: 'rappel' };
// « {période} & montre* » → [{ drapeau: 'periode' }, { mot: 'montre', debut: true }]
export function lireQuand(v) {
  return String(v || '').split(',').map(x => x.split('&').map(p => {
    p = p.trim();
    const d = p.match(/^\{(.+)\}$/);
    if (d) return { drapeau: DRAPEAUX[plat(d[1])] || plat(d[1]) };
    const debut = /\*$/.test(p), mot = plat(p.replace(/\*$/, ''));
    return mot ? { mot, debut } : null;
  }).filter(Boolean)).filter(l => l.length);
}
const enListe = v => String(v || '').split(/\s*[,;]\s*/).map(x => x.trim()).filter(Boolean);
export function lirePages(md, { maison = true } = {}) {
  const pages = [];
  let groupe = '';
  for (const bloc of String(md || '').split(/^(?=##? )/m)) {
    const m = bloc.match(/^(##?) (.+)\n?([\s\S]*)$/);
    if (!m) continue;
    if (m[1] === '#') { groupe = m[2].trim(); continue; }
    const lignes = m[3].split('\n'), p = { nom: m[2].trim(), cle: cleDe(m[2]), groupe, maison, etat: 'éveillée', pour: '', quand: [], gestes: [], lectures: [], voir: [], exemples: [], repli: false, avance: false, toujours: false };
    let k = 0;
    for (; k < lignes.length; k++) {
      const l = lignes[k];
      if (!l.trim()) { if (p.quand.length || p.toujours || k > 0 && /^- /.test(lignes[k - 1] || '')) { k++; break; } continue; }
      const r = l.match(/^- ([\p{L}]+) : ?(.*)$/u);
      if (!r) break;
      const c = plat(r[1]), v = r[2].trim();
      if (c === 'quand') { if (plat(v) === 'toujours') p.toujours = true; else p.quand = lireQuand(v); }
      else if (c === 'gestes' || c === 'lectures' || c === 'voir') p[c] = enListe(v);
      else if (c === 'pour') p.pour = v;
      else if (c === 'etat') p.etat = /^endorm/.test(plat(v)) ? 'endormie' : 'éveillée';
      else if (c === 'avance') p.avance = plat(v) === 'oui';
      else if (c === 'repond') p.repond = v;   // toujours la même réponse : dite telle quelle, sans l'IA
      else if (c === 'lance') p.lance = plat(v);   // cette page n'a qu'une chose à faire : lancer cette fonction (flora-fiches.js), sans l'IA
      else if (c === 'nu') p.nu = plat(v) === 'oui';   // la réponse entière est un texte à copier
      else if (c === 'repli') p.repli = plat(v) === 'oui' || (/^\{/.test(v) ? { drapeau: DRAPEAUX[plat(v)] || plat(v) } : false);   // toujours, ou dans une circonstance
      else if (c === 'exemple') { const [d, ...rep] = v.split(' → '); if (rep.length) p.exemples.push({ dit: d.trim(), repond: rep.join(' → ').replace(/⏎/g, '\n').trim() }); }
    }
    p.texte = lignes.slice(k).join('\n').trim();
    pages.push(p);
  }
  return pages;
}

// ── ce que la personne a changé ──────────────────────────────────────────────
export function lireReglages(stock = globalThis.localStorage) {
  try { const r = JSON.parse(stock.getItem(CLE) || 'null'); if (r && typeof r === 'object') return { etats: r.etats || {}, pages: Array.isArray(r.pages) ? r.pages : [] }; } catch (_) { /* neuf */ }
  return { etats: {}, pages: [] };
}
export function garderReglages(r, stock = globalThis.localStorage) {
  try { stock.setItem(CLE, JSON.stringify({ etats: r.etats || {}, pages: (r.pages || []).slice(-PAGES_MAX) })); return true; } catch (_) { return false; }
}
// toutes les pages, telles que la personne les veut
export function assembler(pages, reglages = { etats: {}, pages: [] }) {
  const siennes = (reglages.pages || []).map(p => ({ groupe: 'À elle', etat: 'éveillée', gestes: [], lectures: [], voir: [], exemples: [], repli: false, avance: false, toujours: false, ...p,
    maison: false, cle: p.cle || cleDe(p.nom), quand: Array.isArray(p.quand) ? p.quand : lireQuand(p.quand) }));
  const prises = new Set(siennes.map(p => p.cle));
  return [...pages.filter(p => !prises.has(p.cle)), ...siennes].map(p => ({ ...p, etat: reglages.etats?.[p.cle] || p.etat }));
}
export const eveillee = p => p.etat !== 'endormie';
export function changerEtat(cle, etat, stock = globalThis.localStorage) {
  const r = lireReglages(stock);
  r.etats[cle] = etat;
  return garderReglages(r, stock);
}
// une page à elle : { nom, texte, quand? } ; sans quand, les mots de son nom
export function ajouterPage({ nom, texte, quand }, stock = globalThis.localStorage) {
  nom = String(nom || '').trim().slice(0, 60); texte = String(texte || '').trim().slice(0, PAGE_MAX);
  if (!nom || !texte) return null;
  const r = lireReglages(stock), cle = cleDe(nom);
  const mots = quand || plat(nom).split(' ').filter(m => m.length >= 4).map(m => m.replace(/(?:es|s|x)$/, '') + '*').join(', ') || plat(nom);
  const page = { nom, cle, texte, quand: mots, quandMs: Date.now() };
  r.pages = [...r.pages.filter(p => p.cle !== cle), page];
  delete r.etats[cle];
  return garderReglages(r, stock) ? page : null;
}
export function retirerPage(cle, stock = globalThis.localStorage) {
  const r = lireReglages(stock), n = r.pages.length;
  r.pages = r.pages.filter(p => p.cle !== cle); delete r.etats[cle];
  return garderReglages(r, stock) && r.pages.length < n;
}

// ── trouver, choisir ─────────────────────────────────────────────────────────
// une page par son nom, même approché
export function trouver(pages, nom) {
  const n = plat(nom).replace(/^(?:la |les |le |l |une |page |pages )+/, '');
  if (!n) return null;
  const sans = p => plat(p.nom).replace(/^(?:la |les |le |l |une )+/, '');
  return pages.find(p => sans(p) === n) || pages.find(p => sans(p).startsWith(n)) || pages.find(p => n.length >= 4 && sans(p).includes(n))
    || pages.map(p => ({ p, k: n.split(' ').filter(m => m.length >= 4 && sans(p).split(' ').some(x => x.slice(0, 5) === m.slice(0, 5))).length })).filter(x => x.k).sort((a, b) => b.k - a.k)[0]?.p || null;
}

// Un motif est-il dans la phrase ? Des mots entiers, à la suite ; le dernier peut n'être qu'un début.
const contient = (phrase, { mot, debut }) => debut ? ` ${phrase}`.includes(` ${mot}`) : ` ${phrase} `.includes(` ${mot} `);
// le poids d'un motif trouvé : plus il est long, plus il est sûr
const POIDS = { bulle: 3, recit: 2.4, rappel: 1.9 };
const poids = l => l.reduce((s, c) => s + (c.drapeau ? (POIDS[c.drapeau] || 1.2) : 0.6 + 0.6 * c.mot.split(' ').length), 0);
export function note(page, phrase, drapeaux = new Set()) {
  const trouves = page.quand.filter(l => l.every(c => c.drapeau ? drapeaux.has(c.drapeau) : contient(phrase, c))).map(poids).sort((a, b) => b - a);
  // le meilleur motif compte entier, les suivants de moins en moins
  return trouves.reduce((s, x, k) => s + x / (k + 1), 0);
}

// les mots de la phrase qui ont ouvert cette page (« rassemble », « débarrasse-moi ») : la tournure, pas le sujet
export function motsDeTournure(pages, phrase) {
  const p = plat(phrase), w = p.split(' ');
  return [...new Set(pages.flatMap(x => x.quand).filter(l => l.every(c => c.drapeau || contient(p, c))).flat().filter(c => c.mot)
    .flatMap(c => c.debut && !c.mot.includes(' ') ? w.filter(y => y.startsWith(c.mot)) : c.mot.split(' ')))].join(' ');
}

// Choisir les pages d'une demande → [{ page, score }], les plus sûres d'abord.
//   message : ce qu'elle vient de dire ; avant : son message d'avant (compte peu) ;
//   drapeaux : Set de 'periode', 'fixee', 'page', 'bulle', 'reponse', 'recit' ;
//   appris : { cle: score } ce que Flora a appris de ses façons de parler (flora-apprend.js) ;
//   suite : les clés des pages du tour d'avant (une réponse courte y ramène) ; continuer : elle
//   poursuit le même geste (« ajoute aussi… ») ;
//   max, budget : pages au plus, caractères au plus.
export function choisir(pages, { message = '', avant = '', drapeaux = new Set(), appris = {}, suite = [], continuer = false, max = 4, budget = 3500 } = {}) {
  const m = plat(message), a = plat(avant), court = continuer || drapeaux.has('reponse');
  const notes = pages.filter(eveillee).map(page => {
    if (page.toujours) return { page, score: 99 };
    if (drapeaux.has('bulle') && page.gestes.length && !page.gestes.some(g => g === 'poserFleur' || g === 'retenir')) return { page, score: 0 };
    let s = note(page, m, drapeaux) + (appris[page.cle] || 0);
    if (a) s += note(page, a, new Set()) * (court ? 0.8 : 0.15);
    if (suite.includes(page.cle)) s += court ? 1.5 : 0.2;
    return { page, score: s };
  }).filter(x => x.score >= 0.7).sort((x, y) => y.score - x.score);
  const pris = [];
  let reste = budget;
  const prendre = x => { const n = dire(x.page).length; if (pris.length >= max || (pris.length && n > reste)) return; pris.push(x); reste -= n; };
  const meilleur = notes.find(x => !x.page.toujours)?.score || 0;
  // loin derrière la meilleure, une page n'apporte que du bruit
  for (const x of notes) if (x.page.toujours || x.score >= meilleur * 0.35) prendre(x);
  // rien ne convient : les pages de repli, celles de la circonstance d'abord
  if (!notes.some(x => !x.page.toujours)) {
    const replis = pages.filter(p => p.repli && eveillee(p) && !(drapeaux.has('bulle') && p.gestes.some(g => g !== 'poserFleur')));
    const juste = replis.filter(p => p.repli.drapeau && drapeaux.has(p.repli.drapeau));
    for (const page of juste.length ? juste : replis.filter(p => p.repli === true)) prendre({ page, score: 0, repli: true });
  }
  return pris;
}

// ── l'aiguillage : une petite IA choisit la page, quand les mots ne suffisent pas ──
// Un numéro dans une liste, c'est à sa portée (3 fois sur 4, en moins d'une seconde) ; tout le
// reste de la consigne attend. Son choix s'ajoute aux mots, il ne les remplace pas.
//   → { question(dit), lire(reponse) → page ou null }, ou null s'il n'y a rien à choisir
const deCirconstance = p => p.quand.some(l => l.length === 1 && ['bulle', 'reponse', 'page'].includes(l[0].drapeau));
export function aiguillage(pages) {
  const l = pages.filter(p => eveillee(p) && !p.toujours && !deCirconstance(p) && (p.pour || !p.maison));
  if (l.length < 2) return null;
  const liste = l.map((p, k) => `${k + 1}. ${p.pour || p.nom}`).join('\n');
  return {
    question: dit => `Une personne parle à Flora, l'assistante de sa carte du temps (ses conversations, ses photos, ses vidéos, ses notes, rangées par date). Que veut-elle ? Les réponses possibles :\n${liste}\n\nRéponds seulement par le numéro qui convient le mieux.\n\nElle dit : « ${String(dit).replace(/\s+/g, ' ').trim().slice(0, 400)} »`,
    lire: r => l[(String(r).match(/\d+/) || [])[0] - 1] || null,
  };
}
// Les gestes que cette demande peut vouloir : ceux de toutes les pages que ses mots appellent.
export function gestesPour(pages, { message = '', drapeaux = new Set(), choisies = [] } = {}) {
  const m = plat(message);
  return new Set([...pages.filter(p => eveillee(p) && !p.toujours && note(p, m, drapeaux) >= 0.7), ...choisies].flatMap(p => p.gestes));
}
// Poursuit-elle ce qu'elle vient de demander ? (« Ajoute aussi ma note de ce matin »)
export const poursuit = dit => { const p = plat(dit); return p.split(' ').length <= 10 && /\b(?:aussi|egalement|pareil|idem|la meme chose|en plus)\b/.test(p); };
// Raconte-t-elle, au passé ? (« En 1996, on vivait au-dessus d'une boulangerie. ») Ni question, ni demande.
const PAS_IMPARFAIT = /^(?:fais|fait|sais|vais|mais|jamais|parfait|connais|plait|lait|trait|portrait|souhait|extrait|anglais|francais|frais|vrai\w*|satisfait|refait|defait|voulais|voudrais|aimerais|pourrais|pouvais|cherchais|disais|devrais|parlais|irais|ferais|serait|aurait|aurais|faudrait)$/;
export function raconte(dit, { passe = false } = {}) {
  const p = plat(dit), w = p.split(' ');
  if (/\?/.test(dit) || w.length < 6 || /\b(?:c est quoi|c etait quoi|ca donnait quoi|quelque chose sur|lequel|laquelle|lesquel\w*|deja|est ce que|j aimerais|je voudrais|je veux|peux tu|tu peux)\b/.test(p) || /^(?:flora )?(?:retrouve|cherche|montre|emmene|amene|garde|note|pose|plante|fais|dis|resume|range|efface|supprime|rassemble|ecris|raconte|trouve|mets|ajoute|avance|ouvre)\b/.test(p)) return false;
  const n = w.filter(x => /\w{2,}(?:ais|ait|aient|ions)$/.test(x) && !PAS_IMPARFAIT.test(x) && !/tions$|sions$/.test(x)).length;
  return n >= 2 || (n >= 1 && passe);
}

// Cherche-t-elle à se rappeler ? (« ma prof m'avait dit que j'avais un doigt crispé, c'était lequel déjà »)
export function seRappelle(dit) {
  const p = ` ${plat(dit)} `;
  if (p.trim().split(' ').length < 5 || / (?:garde\w*|note (?:ca|que|le)|retiens|ecris|redige|combien de (?:fois|cartes|notes|photos|videos|conversations)|qu en penses tu|la difference|ton avis|d apres toi|selon toi) /.test(p)) return false;
  return / (?:j avais|m avait|m avais|m a|on avait|avait (?:dit|ecrit|conseille|propose)|c etait|ca donnait|ca disait|disaient?|fallait|laissait|mettait|appelait|me vient|j ai (?:tu )?deja|j ai pas|j avais pas|j ai tu (?:commence|fini|dit|ecrit|mis)) /.test(p)
    && (/ (?:deja|finalement|combien|avant ou apres|fallait tu|j ai tu|c etait tu|lequel|laquelle|lesquel\w*|quoi|quelles?|quels?|quelque chose|de quand|c etait qui|me semble) /.test(p) || /\?\s*$/.test(String(dit).trim()));
}

// ── dire une page à l'IA ─────────────────────────────────────────────────────
// lu : ce que Florilège a déjà regardé pour cette demande : 'trouvé', 'rien', ou '' (pas encore).
// Un exemple dont la demande est « (trouvé) » ou « (rien) » ne sert qu'à ce moment-là, et celui
// qui commence par regarder ne sert plus.
const REGARDE = /^ACTION (?:chercher|echos|periode|lire|ailleurs|relies|compter|guide) /;
export function dire(page, { exemples = 3, lu = '' } = {}) {
  const l = page.exemples.filter(e => lu ? e.dit === `(${lu})` || !/^\(/.test(e.dit) && !REGARDE.test(e.repond) : e.dit !== '(rien)');
  if (lu) l.sort((a, b) => /^\(/.test(b.dit) - /^\(/.test(a.dit));
  return `## ${page.nom}\n${page.texte}`
    + l.slice(0, exemples).map(e => `\nExemple. ${/^\(/.test(e.dit) ? (e.dit === '(rien)' ? 'Quand rien n\'est trouvé' : 'Une fois trouvé') + ', toi :' : `Elle : « ${e.dit} » Toi :`}\n${e.repond}`).join('');
}
// la liste des autres pages : l'IA peut en demander une (lecture « page »)
export function sommaire(pages, ouvertes = []) {
  const o = new Set(ouvertes.map(p => p.cle));
  return pages.filter(p => eveillee(p) && !o.has(p.cle) && !p.toujours && !p.quand.some(l => l.some(c => c.drapeau === 'bulle' || c.drapeau === 'reponse'))).map(p => p.nom);
}
// pour la lecture « page » : { pourIA, memoire, note }
export function pourIA(pages, nom) {
  const p = nom ? trouver(pages, nom) : null;
  if (!p) return { pourIA: `page « ${nom} » : cette page n'existe pas. Les pages : ${pages.filter(eveillee).map(x => x.nom).join(' ; ')}.`, memoire: `page « ${nom} » : introuvable.`, note: '' };
  return { pourIA: `page « ${p.nom} » de ton wiki :\n${dire(p)}`, memoire: `page « ${p.nom} » lue.`, note: `J'ouvre mon wiki : « ${p.nom} ».`, page: p };
}

// ── le texte de la maison ────────────────────────────────────────────────────
// lu à l'ouverture ; la dernière copie sert hors ligne
let charge = null;
export function charger({ stock = globalThis.localStorage, fetch: f = globalThis.fetch?.bind(globalThis) } = {}) {
  if (charge) return charge;
  charge = (async () => {
    let md = null;
    try {
      const r = await f(new URL('flora-wiki.md?r=' + Date.now().toString(36), import.meta.url));
      if (!r.ok) throw new Error(r.status);
      md = await r.text();
      try { stock.setItem(CLE_TEXTE, md); } catch (_) { /* rien */ }
    } catch (_) { try { md = stock.getItem(CLE_TEXTE); } catch (__) { /* rien */ } }
    if (!md) { charge = null; return []; }
    return lirePages(md);
  })();
  return charge;
}
