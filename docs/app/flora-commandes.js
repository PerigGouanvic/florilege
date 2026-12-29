// Les commandes de Flora, dites comme ça vient (Perig, 29 déc. 2026 : « Oui fais-le », pour que l'IA
// sache faire ce qui demandait jusque-là une formule).
//
// L'IA écrit ACTION commande {"nom", "a", "b"} ; Florilège en fait la phrase que la commande comprend
// déjà, et ne la donne qu'à elle (« par » : le nom de l'intercepteur, flora.js). Rien n'est refait ici.
//   change : absent, elle montre ou ouvre, aussitôt ; présent, ce que la personne accepte avant.
// Ce qui n'y est pas, exprès : la clé et le modèle, et ce qui est privé (jardins, aires).
// Essais : outils/tests/test_flora_commandes.mjs.

import { trouverPiece } from './flora-pieces.js?v=20261229-1';

const pieceDe = a => trouverPiece(a)?.nom || null;
export const COMMANDES = {
  // montrer, ouvrir
  appris:       { par: 'savoir', dit: () => 'qu\'est-ce que tu as appris' },
  pieces:       { par: 'savoir', dit: () => 'tes pièces' },
  wiki:         { par: 'savoir', dit: () => 'ton wiki' },
  lire_page:    { par: 'savoir', a: 'la page', dit: a => `montre la page ${a}` },
  yeux:         { par: 'savoir', dit: () => 'qu\'est-ce que tu avais sous les yeux' },
  permissions:  { par: 'savoir', dit: () => 'qu\'est-ce que tu fais sans demander' },
  recolte:      { par: 'filles', dit: () => 'montre la récolte' },
  dictionnaire: { par: 'dictionnaire', dit: () => 'dictionnaire' },
  passe_recent: { par: 'lecture', dit: () => 'lis le passé récent' },
  journal_liens: { par: 'journal-liens', dit: () => 'journal des liens' },
  groupes:      { par: 'revue', dit: () => 'passe en revue mes groupes' },
  centre:       { par: 'centre', a: 'le sujet', dit: a => `centre d'intérêt : ${a}` },
  guide:        { par: 'guide', dit: () => 'ton guide' },
  favoris:      { par: 'guide', dit: () => 'mes favoris' },
  visite:       { par: 'guide', dit: () => 'reprends la visite' },
  visite_debut: { par: 'guide', dit: () => 'recommence la visite' },
  labo:         { par: 'guide', dit: () => 'labo du surplomb' },
  // changer : elle accepte d'abord
  oublier:      { par: 'savoir', a: 'ce qu\'il faut oublier', dit: a => `oublie que ${a}`, change: a => `Oublier ce que tu m'as appris : « ${a} »`, rate: 'je n\'ai rien retenu qui ressemble à ça' },
  regle:        { par: 'savoir', a: 'ce qu\'elle dira', b: 'ce que tu feras', dit: (a, b) => `quand je dis « ${a} », ${b}`, change: (a, b) => `Quand tu diras « ${a} » : ${b}` },
  synonyme:     { par: 'savoir', a: 'le mot', b: 'l\'autre mot', dit: (a, b) => `« ${a} » veut dire « ${b} »`, change: (a, b) => `Chercher aussi « ${b} » quand tu dis « ${a} »`, rate: 'il me faut deux mots courts, ou je le savais déjà' },
  dictee:       { par: 'dictionnaire', a: 'le mot mal entendu', b: 'le mot voulu', dit: (a, b) => `retiens ${a} → ${b}`, change: (a, b) => `Écrire « ${b} » quand la dictée entend « ${a} »` },
  allumer:      { par: 'savoir', a: 'la pièce', piece: true, dit: a => `allume la pièce ${a}`, change: a => `Allumer la pièce « ${trouverPiece(a)?.titre || a} »` },
  eteindre:     { par: 'savoir', a: 'la pièce', piece: true, dit: a => `éteins la pièce ${a}`, change: a => `Éteindre la pièce « ${trouverPiece(a)?.titre || a} »` },
  ajouter_page: { par: 'savoir', a: 'le nom de la page', b: 'ce qu\'elle dit', dit: (a, b) => `ajoute une page : ${a}\n${b}`, change: (a, b) => `Ajouter à mon wiki la page « ${a} » : ${b}` },
  reveiller_page: { par: 'savoir', a: 'la page', dit: a => `réveille la page ${a}`, change: a => `Réveiller la page « ${a} »` },
  endormir_page:  { par: 'savoir', a: 'la page', dit: a => `endors la page ${a}`, change: a => `Endormir la page « ${a} »` },
  neuf:         { par: 'savoir', dit: () => 'on repart à neuf', change: () => 'Oublier cette conversation, et garder ce que tu m\'as appris' },
  redemander:   { par: 'savoir', dit: () => 'demande-moi toujours', change: () => 'Te demander toujours avant d\'agir' },
  arreter_visites:   { par: 'visites', dit: () => 'arrête les visites', change: () => 'Ne plus te faire de visite du passé de moi-même' },
  reprendre_visites: { par: 'visites', dit: () => 'reprends les visites', change: () => 'Reprendre les visites du passé, une par jour au plus' },
  rappeler_filles:   { par: 'filles', dit: () => 'rappelle tes filles', change: () => 'Faire revenir mes filles' },
  image:        { par: 'image', dit: () => 'change l\'image', change: () => 'Chercher une autre image pour la carte ouverte, ou celle où tu viens de me poser' },
  a_droite:     { par: 'place-groupe', a: 'le groupe', b: 'l\'autre groupe', dit: (a, b) => `mets ${a} à droite de ${b}`, change: (a, b) => `Mettre le groupe « ${a} » à droite de « ${b} »`, rate: 'je ne connais pas deux groupes de ces noms' },
  a_gauche:     { par: 'place-groupe', a: 'le groupe', b: 'l\'autre groupe', dit: (a, b) => `mets ${a} à gauche de ${b}`, change: (a, b) => `Mettre le groupe « ${a} » à gauche de « ${b} »`, rate: 'je ne connais pas deux groupes de ces noms' },
  remettre_guide: { par: 'guide-bloc', dit: () => 'remets le guide', change: () => 'Remettre le guide dans l\'espace' },
  retirer_guide:  { par: 'guide-bloc', dit: () => 'retire le guide', change: () => 'Retirer le guide de l\'espace' },
};

const plat = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
// un mot de l'IA devient un morceau de phrase : ni guillemets, ni retour à la ligne, ni point final
const net = (t, max) => String(t ?? '').replace(/[«»"“”]/g, '').replace(/\s+/g, ' ').trim().replace(/[.!?…\s]+$/, '').slice(0, max);

// → { nom, a?, b?, phrase, par, resume, change } ou { erreur }
export function preparer(args) {
  const nom = plat(args?.nom ?? args?.commande ?? args?.quoi), c = Object.hasOwn(COMMANDES, nom) ? COMMANDES[nom] : null;
  if (!c) return { erreur: `commande : "nom" doit être l'un de ${Object.keys(COMMANDES).join(', ')}` };
  const a = c.a ? net(args.a ?? args.texte ?? args.sujet, 160) : '', b = c.b ? net(args.b, 400) : '';
  if (c.a && !a || c.b && !b) return { erreur: `commande ${nom} : il faut ${[c.a && `"a" (${c.a})`, c.b && `"b" (${c.b})`].filter(Boolean).join(' et ')}` };
  if (c.piece && !pieceDe(a)) return { erreur: `commande ${nom} : je n'ai pas de pièce « ${a} » ; la commande "pieces" les montre toutes` };
  return { nom, ...(a ? { a } : {}), ...(b ? { b } : {}), phrase: c.dit(c.piece ? pieceDe(a) : a, b), par: c.par, change: !!c.change, resume: c.change ? c.change(a, b) : c.dit(a, b), rate: c.rate || '' };
}
export const montre = nom => !!COMMANDES[nom] && !COMMANDES[nom].change;

// ── trois formules qui happaient une phrase ordinaire (29 déc.) : la phrase entière, et rien d'autre ──
const simple = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const AVANT = '^(?:(?:ok|bon|alors|et|pis|flora|stp|s il te plait|maintenant|est ce que tu peux|tu peux|peux tu|je veux|je voudrais|j aimerais|on peut|que tu|me|m) )*';
const APRES = '(?: (?:donc|stp|svp|s il te plait|merci|flora|maintenant))*$';
const VOIR = '(?:(?:re)?(?:montre[rz]?|affiche[rz]?|trace[rz]?|voir|vois|dessine[rz]?|lis|lire|ouvre|ouvrir|regarde[rz]?|parcours|relis|relire)(?: moi)?(?: donc)? )';
const LIENS = new RegExp(`${AVANT}${VOIR}?(?:tous )?(?:(?:les|mes|tes|ces|nos) )?liens(?: (?:de (?:la|ma|toute ma|toute la) carte|dans (?:la|ma) carte|entre (?:mes|les|toutes mes) cartes|(?:que j ai|deja) (?:deja )?faits?))?${APRES}`);
export const demandeTousLesLiens = t => LIENS.test(simple(t));
const RECENT = new RegExp(`${AVANT}${VOIR}?(?:(?:la |une )?lecture (?:du|de mon) |(?:les |mes |tes )?amas (?:du|de mon) |le |mon |du )?passes? recents?${APRES}|${AVANT}${VOIR}?(?:les|mes|tes) amas${APRES}`);
export const demandePasseRecent = t => RECENT.test(simple(t));
const CARTE = '(?: (?:de|sur|pour) (?:cette|la|ma|ce|cet|son|sa) ?(?:carte|video|note|tiktok|tik tok|lien|page|photo)(?: (?:ci|la))?)?';
const IMAGE = new RegExp(`${AVANT}(?:(?:re)?(?:par(?:e|er|es|ez)|chang(?:e|er|es|ez)|remplac(?:e|er|es|ez))|refai(?:s|re)|corrige[rz]?|remets|trouve|cherche|mets|choisis|prends)(?: (?:moi|lui|y))? (?:l |son |sa |cette |la |une (?:autre |nouvelle )?|d )(?:autre )?(?:image|vignette)${CARTE}${APRES}|${AVANT}(?:une )?autre image${CARTE}${APRES}`);
export const demandeImage = t => IMAGE.test(simple(t));
