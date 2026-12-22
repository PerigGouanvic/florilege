// Aller au présent (Perig, 22 déc. 2026 : Flora disait qu'elle descendait dans le présent,
// et rien ne bougeait).
//
// Le temps descend : le présent est la ligne « maintenant », tout en bas (y = 0). Dit à Flora
// en toutes lettres, la vue y va aussitôt, sans l'IA (florilege.js) ; dit autrement, l'IA a
// l'action allerAuPresent et la propose (flora-cerveau.js). La hauteur, l'inclinaison et la
// place en X restent : la vue est seulement déplacée en bas.
//
// Et Flora dit vrai : quand l'IA annonce un geste sans l'avoir lancé, le cerveau le voit
// (annonceGeste), le lui fait reprendre une fois, puis dit que rien n'a bougé.

const plat = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// ── l'action, pour l'IA (ajoutée par le cerveau, comme celles de ranger.js) ──
export const ACTIONS_PRESENT = {
  allerAuPresent: 'l\'emmener au présent, à la ligne du maintenant, tout en bas de sa carte ; la hauteur de sa vue ne change pas {}',
};

// ── la demande ──
// La phrase entière, et rien d'autre : « écris au présent » ou « la note d'aujourd'hui » n'en sont pas.
const AVANT = '(?:(?:ok|bon|alors|et|flora|stp|s il te plait|maintenant) )*'
  + '(?:(?:est ce que )?(?:tu peux|peux tu|tu pourrais|pourrais tu|tu veux|veux tu|on peut|je veux|je voudrais|j aimerais|il faut) )?(?:(?:bien|que tu|qu on) )*';
const VERBE = '(?:(?:me|m|nous|te|t|y) )?(?:re)?(?:descen\\w+|va|vas|allez|allons|aller|vole[rsz]?|volons|emmen\\w+|men\\w+|amen\\w+|ramen\\w+|vien\\w*|ven\\w+|tourn\\w+|rentr\\w+|plong\\w+)(?: (?:moi|nous|toi|y))?';
const MANIERE = '(?: (?:donc|vite|directement|tout de suite|tout droit|jusque|avec moi))*';
const PRESENT = '(?:(?:moment |temps )?present|maintenant|aujourd hui)';
const OU = `(?:(?:dans|au|a|vers|jusqu au|jusqu a|jusque dans|jusque)(?: le| l)? ${PRESENT}|(?:tout )?en bas(?: de (?:l espace|la carte|ma carte))?)`;
const APRES = '(?: (?:stp|s il te plait|merci|flora))*';
const DEMANDE = new RegExp(`^${AVANT}(?:${VERBE}${MANIERE} ${OU}|(?:retour )?(?:au|vers le) present|montre moi le (?:moment )?present)${APRES}$`);
export const demande = texte => DEMANDE.test(plat(texte).replace(/[^a-z0-9]+/g, ' ').trim());

// ── où aller ──
// demi : la demi-hauteur de ce qu'on voit, au plan. La ligne du maintenant se pose au bas de
// l'écran (30 % sous elle, pour ce qui est à venir), ce qui vient d'arriver au-dessus.
export const yPresent = demi => 0.4 * demi;

// ── une annonce sans geste ──
// L'IA dit qu'elle bouge, ou qu'on est arrivé (« Je descends dans le présent. », « J'y vais. »,
// « Te voilà au présent. »). Ni une question, ni une longue explication, ni « Je descends si… ».
const DEBUT = '^(?:(?:ok|d accord|bien|tres bien|bien sur|parfait|oui|voila|entendu|alors|et|maintenant|tout de suite|avec plaisir|c est parti) )*';
const GESTE = '(?:(?:re)?descends|remonte|vole|plonge|(?:r)?emmene|ramene|amene|deplace|rassemble|entoure|disperse|renvoie|deplie|plie|avance la|recule la|supprime|efface|jette|fais (?:venir|descendre|defiler|voler)|vais (?:au|a|vers|dans|jusqu|te|t|les|la|le|nous|descendre))';
const ANNONCE = new RegExp(`${DEBUT}(?:je (?:(?:te|t|nous|les|la|le|l|y) )*${GESTE}\\b|j y (?:vais|vole|descends)\\b|on (?:y va|descend|y descend|remonte)\\b|allons y\\b|c est parti$`
  + '|(?:te|nous) (?:voici|voila) (?:au|a|dans|en|arrive)|(?:tu es|nous sommes|on est) (?:maintenant |arrives? |de retour )*(?:au|dans le) (?:moment )?present|je (?:t ai|nous ai) (?:emmene|ramene|amene|deplace)|je suis descendue?\\b)');
const ANNONCE_MAX = 240;
export function annonceGeste(texte) {
  const s = String(texte || '').trim();
  if (!s || s.length > ANNONCE_MAX) return false;
  return s.split(/(?<=[.!?…:])\s+|\n+/).some(p => {
    if (/\?\s*$/.test(p)) return false;
    const q = plat(p).replace(/[^a-z0-9]+/g, ' ').trim();
    return ANNONCE.test(q) && !/\b(?:si|quand|lorsque|des que|comment)\b/.test(q);
  });
}
