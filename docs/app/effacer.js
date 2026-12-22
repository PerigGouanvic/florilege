// Supprimer une carte sans le lasso (Perig, 22 déc. 2026) : on la tient du doigt, on la regarde
// de près, ou on la décrit ; Flora la nomme, demande si c'est bien celle-là, et elle va à la
// corbeille (corbeille.js), d'où « ramène ce que j'ai effacé » la remet.
//
// Dit en toutes lettres, sans l'IA : « supprime cette carte », « efface la note sur les courges ».
// Ce qui demande de comprendre (« celle d'hier soir », « toutes mes notes sur… ») va à l'IA, qui a
// l'action effacer. Ici, la logique seule : comprendre la phrase. Essai : outils/tests/test_effacer.mjs.

// ── l'action, pour l'IA (ajoutée par le cerveau, comme celles de ranger.js) ──
export const EFFACER_MAX = 20;
export const ACTIONS_EFFACER = {
  effacer: `mettre des cartes à la corbeille (supprimer, effacer, jeter : c'est possible, et rien n'est perdu, « ramène ce que j'ai effacé » les remet) ; ${EFFACER_MAX} au plus { ids }`,
};

const plat = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const AVANT = '(?:(?:ok|bon|alors|et|non|flora|stp|s[ \']il te plait|maintenant)[ ,]+)*'
  + '(?:(?:est[ -]ce que )?(?:tu peux|peux[ -]tu|tu pourrais|pourrais[ -]tu|tu veux|veux[ -]tu|on peut|je veux|je voudrais|j[ \']aimerais|il faut)(?: que tu)? (?:bien )?)?';
const APRES = '(?:[ ,]*(?:stp|s[ \']il te plait|merci|flora))*[ .!?…]*$';
const VERBE = '(?:supprime[rsz]?|efface[rsz]?|jette[rsz]?|jeter|elimine[rsz]?)';
const METTRE = '(?:mets?|mettre|mettes|envoie[rs]?|envoyer|jette[rs]?|jeter)';
const CORBEILLE = '(?:a|dans) (?:la|ma|ta) (?:corbeille|poubelle)';
const ESPACE = '(?: de (?:l[ \']espace|la carte|ma carte|florilege))?';
const SORTES = { note: 'note', fleur: 'fleur', lemme: 'lemme', conversation: 'conv', echange: 'conv', video: 'video', tiktok: 'video', photo: 'photo', image: 'photo', session: 'session', evenement: 'agenda' };
const NOM = `(cartes?|elements?|chose|doublon|${Object.keys(SORTES).join('|')})`.replace('cartes?', 'carte').replace('elements?', 'element');
const CETTE = `(?:(?:cette|cet|ce|la|le|l[ ']) ?${NOM}(?:[ -](?:ci|la))?|cel(?:le|ui)[ -](?:ci|la))`
  + '(?: (?:que je (?:regarde|vois|tiens|lis)|(?:qui est )?(?:devant moi|a l[ \']ecran|au milieu(?: de l[ \']ecran)?|sous mes yeux)))?';
const PRONOM = '(?:[ -](?:la|le|moi ca)|(?: |-moi )(?:ca|cela))';

const deuxFormes = quoi => `(?:${VERBE} ${quoi}${ESPACE}|${METTRE} ${quoi} ${CORBEILLE})`;
const RE_CETTE = new RegExp(`^${AVANT}${deuxFormes(CETTE)}${APRES}`);
const RE_PRONOM = new RegExp(`^${AVANT}(?:${VERBE}${PRONOM}${ESPACE}|${METTRE}${PRONOM} ${CORBEILLE}|(?:la|le|l[ ']) ?(?:${VERBE}|${METTRE} ${CORBEILLE}))${APRES}`);
const LIEN = '(?:qui (?:me )?(?:parle|traite|discute) (?:de la |de l[ \']|de |d[ \']|du |des )|qui (?:concerne|evoque|mentionne|s[ \']appelle) |(?:ou|dans laquelle) (?:il est question|on parle|je parle|ca parle) (?:de |d[ \']|du |des )|(?:a propos|au sujet) (?:de |d[ \']|du |des )|intitulee? |nommee? |sur |de la |de l[ \']|des |du |de |d[ \'])';
const DECRITE = `(?:la|le|l[ ']|ma|mon|cette|cet|ce) ?${NOM} (${LIEN})?(.+?)`;
const RE_DECRITE = new RegExp(`^${AVANT}(?:${METTRE} ${DECRITE} ${CORBEILLE}|${VERBE} ${DECRITE}${ESPACE})${APRES}`);
// ce que des mots cherchés ne diraient pas : un moment, une suite, une phrase de plus, le bouquet
const POUR_L_IA = /\b(?:hier|aujourd|matin|soir|midi|nuit|semaines?|mois|annees?|jours?|dernieres?|derniers?|premieres?|premiers?|recentes?|precedentes?|avant|apres|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|bouquet|que|qu|qui|et puis|si|quand|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b|^et\b|[?]./;

// → { quoi: 'cette' } (la carte tenue ou regardée), { quoi: 'pronom' } (« supprime-la »),
//   { quoi: 'decrite', sujet, sorte } ; null si ce n'en est pas une, ou si c'est à l'IA de comprendre
export function demande(texte) {
  const brut = String(texte || '').replace(/’/g, "'").replace(/\s+/g, ' ').trim().normalize('NFC');
  const p = plat(brut);
  if (p.length !== brut.length) return null;
  if (RE_CETTE.test(p)) return { quoi: 'cette' };
  if (RE_PRONOM.test(p)) return { quoi: 'pronom' };
  const m = RE_DECRITE.exec(p);
  if (!m) return null;
  const [nom, dit] = m[3] !== undefined ? [m[1], m[3]] : [m[4], m[6]];
  if (POUR_L_IA.test(dit)) return null;
  const k = p.lastIndexOf(dit);
  const sujet = brut.slice(k, k + dit.length).replace(/^[\s«"“]+|[\s»"”.,!?…]+$/g, '').trim();
  if (!mots(sujet)) return null;
  return { quoi: 'decrite', sujet, sorte: SORTES[nom] || null };
}

// les mots d'une description qui servent à chercher
const VIDES = new Set('a au aux avec ce ces cette d dans de des du en et l la le les ma mes mon ou par pour sa ses son sur ta tes ton un une'.split(' '));
export const mots = sujet => plat(sujet).split(/[^\p{L}\p{N}]+/u).filter(x => x && !VIDES.has(x)).join(' ');
