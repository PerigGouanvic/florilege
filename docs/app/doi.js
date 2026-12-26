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
const brut = (quoi, arg = '') => { try { return JSON.parse(pont()?.reserve(quoi, arg) || 'null'); } catch (_) { return null; } };
// L'application d'avant le 26 décembre recolle dans la case qu'on vient d'effacer, sans fin (Perig : « J'ai
// perdu l'usage des cases de saisie, Flora n'arrêtait pas de me coller des choses même si je lui disais
// d'arrêter »). Avec celle-là, rien ne se colle : la réserve est arrêtée dès qu'on la regarde, et attend la
// nouvelle (« prudente », Reserve.java), qui s'arrête quand on efface.
export function geste(quoi, arg = '') {
  const r = brut(quoi, arg);
  if (!r || r.prudente || !r.attente) return r;
  const collait = r.attente.length > 0 && !r.pause;
  if (collait) brut('pause');
  return { ...r, pause: r.pause || collait, ancienne: true, collait };
}
export const attend = () => { const r = geste('etat'); return !!r?.attente.length && !r.ancienne; };
export const colle = r => !!r && !r.pause && r.attente.length > 0;   // peut-elle coller, là, maintenant ?
export const garder = dois => geste('ajouter', JSON.stringify(dois));

// ─── Ce que Flora en dit ────────────────────────────────────────────────────
const ACCES = " Pour voir les champs, il me faut la permission « Flora (lasso) » : Réglages › Accessibilité › Applications installées.";
const COUPER = ' Si quelque chose se colle encore, coupe « Flora (lasso) » dans Réglages › Accessibilité : plus rien ne peut alors écrire à ta place.';
const ANCIENNE = 'je ne colle rien avec l\'application que tu as, parce qu\'elle recollait par-dessus toi quand tu effaçais. La nouvelle s\'arrête dès que tu effaces.';
const pluriel = (n, un, des) => (n > 1 ? `${n} ${des}` : un);
export function direRecus(r) {
  if (!r) return 'Pour garder ces DOI et les coller, il me faut la dernière version de l\'application.';
  const deja = [r.deja ? `${r.deja} y ${r.deja > 1 ? 'étaient' : 'était'} déjà` : '',
    r.dejaColles ? `${r.dejaColles} ${r.dejaColles > 1 ? 'sont déjà collés' : 'est déjà collé'}` : ''].filter(Boolean).join(', ');
  const a = r.attente?.length || 0;
  if (!r.ajoutes) return `Rien de neuf : ${deja}.${a ? ` ${a} à coller en tout.` : ''}`;
  const recus = `${pluriel(r.ajoutes, 'Un DOI gardé', 'DOI gardés')}${deja ? ` (${deja})` : ''}${a > r.ajoutes ? `, ${a} à coller en tout` : ''}.`;
  if (r.ancienne) return `${recus} Pour l'instant, ${ANCIENNE}`;
  if (r.pause) return `${recus} Je suis arrêtée, et je le reste tant que tu ne me dis pas de reprendre.`;
  return `${recus} J'en colle un chaque fois que j'arrive sur une page où un champ ${r.site ? `est vide, sur ${r.site}` : 'DOI est vide'}. Si tu l'effaces, je m'arrête. `
    + `Si je ne reconnais pas le champ, lâche-moi dessus une fois.${r.acces === false ? ACCES : ''}`;
}
export function direSite(r) {
  if (!r) return direRecus(null);
  if (!r.site) return 'Je ne m\'en tiens plus à un site : je colle dans tout champ qui se nomme DOI.';
  return `C'est retenu : ${r.site}. J'y collerai les DOI un à la fois, et nulle part ailleurs.`
    + (r.attente.length ? '' : ' Il me manque la liste : donne-la-moi d\'un seul coup.') + (r.acces === false ? ACCES : '');
}
// Arrêtée : dit seulement quand c'est vrai. Sans réponse de l'application, elle dit comment tout couper.
export function direArret(r) {
  if (!r) return 'Je n\'arrive pas à joindre l\'application pour m\'arrêter.' + COUPER;
  const a = r.attente.length;
  return (r.pause || !a ? 'C\'est arrêté : je ne colle plus rien, nulle part.' : 'Je n\'ai pas réussi à m\'arrêter.') + (a ? ` ${pluriel(a, 'Un DOI reste', 'DOI restent')} de côté.` : '') + COUPER;
}
export const direAncienne = r => `Je me suis arrêtée de coller les DOI : ${ANCIENNE} ${pluriel(r.attente.length, 'Un DOI attend', 'DOI attendent')}, rien n'est perdu.`;
export const direEnCours = r => `Je colle tes DOI, un par page. ${r.attente.length > 1 ? `Il en reste ${r.attente.length}` : 'Il en reste un'}.`;
// Le compte d'abord (Perig, 25 déc. : « Il y a combien de DOI en tout »). tous : la liste entière de ce qui attend.
export function direEtat(r, tous = false) {
  if (!r) return direRecus(null);
  const a = r.attente.length, c = r.colles.length;
  if (!a && !c) return 'Je n\'ai aucun DOI. Partage-m\'en une liste, d\'un seul coup.';
  const derniers = r.colles.slice(-5).reverse().map(d => `- ${d}`).join('\n');
  return `${a + c} DOI en tout : ${a ? `${a} à coller${c ? `, ${c} déjà collé${c > 1 ? 's' : ''}` : ', aucun collé encore'}` : c > 1 ? 'tous collés' : 'déjà collé'}.${a && r.pause ? ' Je suis arrêtée.' : ''}`
    + (!a ? '' : tous && a > 1 ? `\nÀ coller :\n${r.attente.map(d => `- ${d}`).join('\n')}` : `\nLe prochain : ${r.attente[0]}`)
    + (r.site ? `\nLe site : ${r.site}.` : '')
    + (r.colles.length ? `\n\n${pluriel(r.colles.length, 'Un collé', 'collés')}${r.colles.length > 5 ? ', les derniers' : ''} :\n${derniers}` : '')
    + (r.acces === false ? `\n\n${ACCES.trim()}` : '');
}
// « as-tu 10.1234/x ? »
export function direUn(r, d) {
  if (!r) return direRecus(null);
  const place = l => l.findIndex(x => x.toLowerCase() === d.toLowerCase()), k = place(r.attente);
  return k >= 0 ? `Oui, je l'ai : il est ${k ? `le ${k + 1}e` : 'le premier'} des ${r.attente.length} à coller.` : place(r.colles) >= 0 ? 'Oui, et il est déjà collé.' : 'Non, celui-là, je ne l\'ai pas.';
}
// Ce que l'IA doit savoir de la réserve (flora-cerveau.js). Sans cela, elle ne connaissait que le guide,
// et redemandait une liste déjà reçue (Perig, 25 déc.). Des nombres : le site, lui, reste dans le téléphone.
export function pourIA(r) {
  if (!r) return '';
  const a = r.attente.length, c = r.colles.length;
  return 'Ta réserve de DOI, en ce moment (c\'est la vérité ; ton guide ne dit que comment ça marche) : '
    + (a + c ? `${a + c} DOI reçus en tout, ${a} encore à coller, ${c} déjà collés.${a && r.pause ? ' Tu es arrêtée.' : ''} ${r.site ? 'La personne t\'a déjà dit le site.' : 'Aucun site précis : tu colles dans tout champ qui se nomme DOI.'} Réponds avec ces nombres ; ne redemande pas la liste.`
      : 'vide, aucun DOI reçu.');
}
export const nomme = t => /(?<!\p{L})doi(?!\p{L})/iu.test(t || '') || /\bDOIs\b/.test(t || '');
export function choixEtat(r) {
  if (!r) return [];
  if (r.ancienne) return r.attente.length ? [['version', 'Voir la nouvelle version'], ['vider', 'Tout jeter']] : [];
  return [...(r.colles.length ? [['remettre', 'Remettre le dernier']] : []),
    ...(r.attente.length ? [r.pause ? ['reprendre', 'Reprendre'] : ['pause', 'Arrêter']] : [])];
}

export const choixArret = r => (r?.ancienne ? choixEtat(r) : r?.attente.length ? [['reprendre', 'Reprendre'], ['vider', 'Tout jeter']] : []);
// « Arrête. » Pendant qu'elle colle, l'arrêter ne demande aucun mot précis, et surtout pas « DOI » : tout ordre
// d'arrêter vaut, sauf s'il nomme autre chose (la visite, une mission…). Se tromper ici ne coûte qu'un « Reprendre ».
const POLI = '(?:(?:flora|he|hey|heille|ok|bon|non|mais|la|la la|oh|ah|wo|woh|svp|s il te plait|maintenant|tout de suite|je t ai dit (?:de|d)|je (?:veux|voudrais|t ai demande) (?:que tu|de|d)|peux tu|tu peux|pourrais tu|est ce que tu peux|il faut que tu|faut que tu|vas tu|veux tu|tu vas) )*';
const ARRET = new RegExp(`^ ${POLI}(?:(?:m |t )?arret\\w*|stop\\w*|cess\\w*|(?:la )?ca suffit|c est assez|assez|lache (?:moi|ca|mes|mon|le)|laisse (?:moi|mes|mon|ma|les|faire)|fiche moi|fous moi|enleve toi|tais toi) `);
const RIEN_COLLER = / (?:coll\w*|ecri\w*|mets|mettre|rempli\w*|touch\w*) (?:\w+ ){0,2}(?:plus|pas|pus?|rien) | (?:plus|pus?|pas|rien|jamais|arret\w*|cess\w*|stop\w*) (?:\w+ ){0,4}(?:(?:re)?coll\w*|cases?|champs?|saisie) /;
const AUTRE_CHOSE = / (?:visite|missions?|filles?|veill\w*|guett\w*|essais?|jardins?|videos?|lecture|series?|photos?|images?|notifications?) /;
export const veutArreter = t => { const p = plat(t); return String(t || '').length <= 160 && !AUTRE_CHOSE.test(p) && (ARRET.test(p) || RIEN_COLLER.test(p)); };
// se plaint-elle de ce qui se colle ? (« tu me colles encore des affaires ») : l'état, avec Arrêter
export const parleDeColler = t => String(t || '').length <= 160 && / (?:tu|te|t|toi|flora) .*(?:re)?coll\w+ | (?:re)?coll\w+ .*(?:tu|toi|flora) /.test(plat(t));

// « Flora, pour la suite, le site sera "exemple.org" » (Perig, 25 déc.) : l'adresse finit la phrase.
// Dictée, elle peut venir en « exemple point org ». « est » ne suffit pas : on peut parler d'un autre site.
const ADRESSE = /(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:\/[^\s"»”]*)?/i;
function leSite(t) {
  const m = t.replace(/(?<=[a-z0-9]) point (?=[a-z0-9])/gi, '.')
    .match(new RegExp(`(?<!\\p{L})(?:site|service|adresse|page)(?!\\p{L})[^."«“]{0,40}?(?<!\\p{L})(sera|devient|est|c['’]est)[\\s:"«“]*(${ADRESSE.source})[\\s"»”.!]*$`, 'iu'));
  if (!m || (/est$/i.test(m[1]) && !/(?:doi|suite|d[ée]sormais|dor[ée]navant|maintenant)/i.test(t))) return null;
  return /^https?:/i.test(m[2]) ? m[2] : 'https://' + m[2];
}

// Une question sur ce qu'elle a : on cherche ce qui est demandé n'importe où dans la phrase, pas une
// formule (Perig, 25 déc. : « elle comprend la question mais elle refuse d'y répondre, au lieu de ça elle
// me demande de lui poser la question de la bonne manière »). Une question de savoir (à quoi sert un
// DOI), ou qui parle des cartes, va à l'IA, qui reçoit l'état elle aussi (pourIA).
const plat = t => ` ${String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()} `;
const COMPTE = / (?:combien|nombre|total|reste\w*|ou (?:tu )?en|en (?:es|est|sont|etes)|attend\w*|colles?|etat|perdus?|oublies?|recus?|avanc\w*|rendus?|encore|deja|finis?|termine\w*|prochain|derniers?|as tu|tu as|t as|gardes?) /;
const LISTE = / (?:liste|lesquels|quels|montre\w*|enumere\w*|affiche\w*|donne moi|dis moi|tous) /;
const SAVOIR = / (?:un doi|a quoi|comment|pourquoi|expliqu\w*|penses?|cherche\w*|trouve\w*|conversations?|notes?|cartes?|videos?|photos?|fleurs?|jardins?|revues?|auteurs?) /;
const LES_DOI = / (?:l|d|les|des|mes|tes|ces|de|combien|quels|prochain|dernier) dois? | dois? $|^ dois? /;
function questionEtat(t, suite) {
  const p = plat(t);
  if (t.length > 120 || SAVOIR.test(p)) return null;
  // « et il en reste combien ? », quand elle vient de parler des DOI
  if (!nomme(t)) return suite && t.length <= 50 && /^ (?:et |mais |ok |bon |alors |donc )*(?:(?:il|y|ca) (?:y )?en (?:a|reste) (?:encore )?combien|(?:il en reste )?combien|(?:tu en es )?ou en|tu en es ou|lesquels|quels sont|le prochain) /.test(p) ? { geste: 'etat', arg: LISTE.test(p) ? 'tous' : '' } : null;
  if (!LES_DOI.test(p)) return null;
  if (LISTE.test(p)) return { geste: 'etat', arg: 'tous' };
  return COMPTE.test(p) || /^ (?:et )?(?:(?:les|mes|tes) )?dois? $/.test(p) ? { geste: 'etat' } : null;
}

// Ce qu'on dit à Flora des DOI : { geste, arg } ou rien. Une phrase courte, qui nomme les DOI (ou le
// site). suite : elle vient d'en parler. Dictée, un mot peut venir en double (« où en en sont »).
export function comprendre(texte, { suite = false } = {}) {
  const t = String(texte || '').trim().replace(/(?<!\p{L})(\p{L}+)(?:\s+\1)+(?!\p{L})/giu, '$1')
    .replace(/^(?:(?:ok|h[ée]|dis|bon)[\s,]+)?flora[\s,:!]+/i, '')
    .replace(/^(?:(?:ok|bon|alors|maintenant|svp|s['’]il te pla[iî]t)[\s,]+)+/i, '')
    .replace(/^(?:(?:est-ce que )?tu (?:peux|pourrais)|peux-tu|pourrais-tu|je (?:veux|voudrais) que tu|il faut que tu)\s+(?=\p{L})/iu, '');
  const site = t.length <= 200 && leSite(t);
  if (site) return { geste: 'site', arg: site };
  const l = dans(t);
  if (t.length > 200 || !(nomme(t) || l.length || suite)) return null;
  if (!nomme(t) && !l.length) return questionEtat(t, suite);
  const adresse = t.match(ADRESSE)?.[0];
  if (/^(?:remets?|remettre|ram[eè]ne[rz]?)(?!\p{L})/iu.test(t)) return /\btou(?:s|t)\b/i.test(t) ? { geste: 'toutRemettre' } : { geste: 'remettre', arg: l[0] || '' };
  if (l.length) {
    if (/^(?:garde|prends?|prendre|r?ajoute|mets|mettre|note|colle)[rz]?(?!\p{L})/iu.test(t) || !t.replace(/(?:https?:\/\/)?(?:dx\.)?doi\.org\/|doi\s*:?/gi, '').split(/[\s,;]+/).some(m => m && !dans(m).length)) return { geste: 'ajouter', arg: l };
    return l.length === 1 && / (?:as tu|tu as|t as|est ce que tu|deja|il y est|dans (?:ta|la) liste) /.test(plat(t)) && !SAVOIR.test(plat(t)) ? { geste: 'un', arg: l[0] } : null;
  }
  if (/^coll(?:e|er)\b.*\b(?:sur|dans|à)\b/i.test(t) && adresse) return { geste: 'site', arg: /^https?:/i.test(adresse) ? adresse : 'https://' + adresse };
  if (/^(?:oublie|enl[eè]ve|retire)r?\b.*\bsite\b/i.test(t) || /^coll(?:e|er)\b.*\bpartout\b/i.test(t)) return { geste: 'site', arg: '' };
  if (/^(?:arr[eê]te|pause|suspend)/i.test(t)) return { geste: 'pause' };
  if (/^(?:repren|continue)/i.test(t)) return { geste: 'reprendre' };
  if (/^(?:vide|efface|oublie|jette)[rz]?(?!\p{L})/iu.test(t)) return { geste: 'vider' };
  if (/^(?:garde|prend)/i.test(t)) return { geste: 'garder' };
  return questionEtat(t, suite);
}
