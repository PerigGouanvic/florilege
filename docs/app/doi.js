// Les DOI confiés à Flora (Perig, 25 déc. : « Elle reçoit des dizaines de doi d'un seul coup. Elle
// en colle un à la fois quand elle reconnait un champ de saisie qui s'y prête […]. Une fois collé,
// cet élément est déplacé dans une corbeille ou un tampon. »). Ici : les reconnaître dans un texte,
// et ce que Flora en dit. La réserve elle-même est dans l'application (Reserve.java), qui seule voit
// les pages : elle doit la lire sans que cette page soit ouverte.

// Les DOI d'un texte, dans l'ordre, une fois chacun ; sans la ponctuation qui les suit, ni une
// parenthèse fermante qui n'est pas à eux (« 10.1016/0006-2952(75)90405-0 » garde les siennes).
export function dans(texte) {
  const vus = new Set(), dois = [];
  for (const m of String(texte || '').matchAll(/(?<![\d.])10\.\d{4,9}\/[^\s"'<>«»`|*\]]+/g)) {
    let d = m[0], avant;
    do {
      avant = d;
      d = d.replace(/[.,;:!?…]+$/, '');
      if (d.endsWith(')') && d.split(')').length > d.split('(').length) d = d.slice(0, -1);
    } while (d !== avant);
    const cle = d.toLowerCase();
    if (/\/./.test(d) && !vus.has(cle)) { vus.add(cle); dois.push(d); }
  }
  return dois;
}

// Une liste de DOI (chacun seul, ou avec son titre et quelques lignes), pas un article qui en cite :
// trois au moins, et un toutes les six lignes. Celle-là, Flora la prend sans demander.
export function estListe(texte) {
  const n = dans(texte).length;
  return n >= 3 && String(texte).split('\n').filter(l => l.trim()).length <= n * 6;
}

// ─── La réserve, par l'application ──────────────────────────────────────────
const pont = () => [globalThis.window?.FloraBulle, globalThis.window?.Florilege].find(p => typeof p?.reserve === 'function');
export const possible = () => !!pont();
export function geste(quoi, arg = '') {
  try { return JSON.parse(pont()?.reserve(quoi, arg) || 'null'); } catch (_) { return null; }
}
export const attend = () => (geste('etat')?.attente.length || 0) > 0;
export const garder = dois => geste('ajouter', JSON.stringify(dois));

// ─── Ce que Flora en dit ────────────────────────────────────────────────────
const ACCES = " Pour voir les champs, il me faut la permission « Flora (lasso) » : Réglages › Accessibilité › Applications installées.";
const pluriel = (n, un, des) => (n > 1 ? `${n} ${des}` : un);
export function direRecus(r) {
  if (!r) return 'Pour garder ces DOI et les coller, il me faut la dernière version de l\'application.';
  const deja = [r.deja ? `${r.deja} y ${r.deja > 1 ? 'étaient' : 'était'} déjà` : '',
    r.dejaColles ? `${r.dejaColles} ${r.dejaColles > 1 ? 'sont déjà collés' : 'est déjà collé'}` : ''].filter(Boolean).join(', ');
  if (!r.ajoutes) return `Rien de neuf : ${deja}.`;
  return `${pluriel(r.ajoutes, 'Un DOI gardé', 'DOI gardés')}${deja ? ` (${deja})` : ''}. J'en colle un chaque fois que je vois un champ ${r.site ? `vide sur ${r.site}` : 'DOI vide'}. `
    + `Si je ne reconnais pas le champ, lâche-moi dessus une fois.${r.acces === false ? ACCES : ''}`;
}
export function direSite(r) {
  if (!r) return direRecus(null);
  if (!r.site) return 'Je ne m\'en tiens plus à un site : je colle dans tout champ qui se nomme DOI.';
  return `C'est retenu : ${r.site}. J'y collerai les DOI un à la fois, et nulle part ailleurs.`
    + (r.attente.length ? '' : ' Il me manque la liste : donne-la-moi d\'un seul coup.') + (r.acces === false ? ACCES : '');
}
export function direEtat(r) {
  if (!r) return direRecus(null);
  if (!r.attente.length && !r.colles.length) return 'Je n\'ai aucun DOI. Partage-m\'en une liste, d\'un seul coup.';
  const derniers = r.colles.slice(-5).reverse().map(d => `- ${d}`).join('\n');
  return `${r.attente.length ? `${pluriel(r.attente.length, 'Un DOI attend', 'DOI attendent')}${r.pause ? ', je suis arrêtée' : ''}. Le prochain : ${r.attente[0]}` : 'Plus aucun DOI n\'attend.'}`
    + (r.site ? `\nLe site : ${r.site}.` : '')
    + (r.colles.length ? `\n\n${pluriel(r.colles.length, 'Un collé', 'collés')}${r.colles.length > 5 ? ', les derniers' : ''} :\n${derniers}` : '')
    + (r.acces === false ? `\n\n${ACCES.trim()}` : '');
}
export function choixEtat(r) {
  if (!r) return [];
  return [...(r.colles.length ? [['remettre', 'Remettre le dernier']] : []),
    ...(r.attente.length ? [r.pause ? ['reprendre', 'Reprendre'] : ['pause', 'Arrêter']] : [])];
}

// « Flora, pour la suite, le site sera "exemple.org" » (Perig, 25 déc.) : l'adresse finit la phrase.
// Dictée, elle peut venir en « exemple point org ». « est » ne suffit pas : on peut parler d'un autre site.
const ADRESSE = /(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:\/[^\s"»”]*)?/i;
function leSite(t) {
  const m = t.replace(/(?<=[a-z0-9]) point (?=[a-z0-9])/gi, '.')
    .match(new RegExp(`(?<!\\p{L})(?:site|service|adresse|page)(?!\\p{L})[^."«“]{0,40}?(?<!\\p{L})(sera|devient|est|c['’]est)[\\s:"«“]*(${ADRESSE.source})[\\s"»”.!]*$`, 'iu'));
  if (!m || (/est$/i.test(m[1]) && !/(?:doi|suite|d[ée]sormais|dor[ée]navant|maintenant)/i.test(t))) return null;
  return /^https?:/i.test(m[2]) ? m[2] : 'https://' + m[2];
}

// Ce qu'on dit à Flora des DOI : { geste, arg } ou rien. Une phrase courte, qui nomme les DOI (ou le site).
export function comprendre(texte) {
  const t = String(texte || '').trim().replace(/^(?:(?:ok|h[ée]|dis|bon)[\s,]+)?flora[\s,:!]+/i, '');
  const site = t.length <= 200 && leSite(t);
  if (site) return { geste: 'site', arg: site };
  if (t.length > 200 || !(/(?<!\p{L})doi(?!\p{L})/iu.test(t) || /\bDOIs\b/.test(t) || dans(t).length)) return null;
  const adresse = t.match(ADRESSE)?.[0];
  if (/^(?:remets?|ram[eè]ne)/i.test(t)) return /\btou(?:s|t)\b/i.test(t) ? { geste: 'toutRemettre' } : { geste: 'remettre', arg: dans(t)[0] || '' };
  if (dans(t).length) return null;
  if (/^coll(?:e|er)\b.*\b(?:sur|dans|à)\b/i.test(t) && adresse) return { geste: 'site', arg: /^https?:/i.test(adresse) ? adresse : 'https://' + adresse };
  if (/^(?:oublie|enl[eè]ve|retire)\b.*\bsite\b/i.test(t) || /^coll(?:e|er)\b.*\bpartout\b/i.test(t)) return { geste: 'site', arg: '' };
  if (/^(?:arr[eê]te|pause|suspends?)/i.test(t)) return { geste: 'pause' };
  if (/^(?:reprends?|continue)/i.test(t)) return { geste: 'reprendre' };
  if (/^(?:vide|efface|oublie)/i.test(t)) return { geste: 'vider' };
  if (/^(?:garde|prends?)/i.test(t)) return { geste: 'garder' };
  if (/^(?:(?:mes|les) DOI|DOI|o[uù] en (?:es-tu|sont|est)|combien|montre|quels?)/i.test(t) && t.length < 60) return { geste: 'etat' };
  return null;
}
