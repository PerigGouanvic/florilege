// Une fiche par fonction de Flora (Perig, 25 déc. : « elle comprend la question mais elle refuse d'y
// répondre, au lieu de ça elle me demande de lui poser la question de la bonne manière »).
//
// Le guide dit comment une fonction marche ; la fiche dit où elle en est, et comment la lancer. Tout s'en
// tire : la réponse sans IA, ce qui est joint à l'IA, le geste « lancer », et ce que Flora se rappelle
// avoir dit sans l'IA. Les fiches sont dans flora-fiches.js ; ici, la logique seule.
//
// Une fiche : {
//   nom, titre : le ou les titres du manuel et du guide,
//   quoi : ce que c'est, en quelques mots,
//   forts, faibles : ce qui la nomme ; faible, le mot sert aussi à autre chose (« mes photos »),
//   etat() : où elle en est → un texte, ou { dit, ia } (ia : ce que l'IA en reçoit, s'il doit être plus court),
//            tout de suite ou plus tard ; sansEtat : pourquoi il n'y en a pas,
//   phrase : ce qu'on dirait à Flora pour la lancer (« {periode} » est remplacé), bouton : le même en bouton ;
//            sansGeste : pourquoi elle ne se lance pas,
//   question : la question qu'on touche quand Flora n'est pas sûre qu'on lui parle de cela ;
//   memoire : ce qui en reste dans la conversation avec l'IA : 'mots' (ce que Flora a dit), 'etat' (l'état
//            seulement), 'rien'. Sans rien d'écrit : 'rien'.
//   repondMieux : sa commande dit déjà où elle en est, et mieux (elle vérifie, ou montre la liste)
//   prive : true si rien ne doit jamais en partir à l'IA, pas même l'état
// }
// Essais : outils/tests/test_flora_fonctions.mjs ; mesure : outils/soi/mesurer.mjs.

import { plat } from './flora-apprend.js?v=20261229-2';

const fiches = new Map();
export const declarer = f => { fiches.set(f.nom, { ...fiches.get(f.nom), ...f }); };   // une page complète la fiche avec ce qu'elle seule voit
export const fiche = nom => fiches.get(nom) || null;
export const toutes = () => [...fiches.values()];
export const lesTitres = f => [].concat(f.titre || []);

// La dictée double des mots (« où en en sont ») ; pas un texte collé, ni « nous nous ».
export function net(texte) {
  const t = String(texte ?? '');
  return t.length > 200 || t.includes('\n') ? t : t.replace(/(?<!\p{L})(?!nous |vous )(\p{L}+(?: \p{L}+)?)(?:\s+\1)+(?!\p{L})/giu, '$1');
}

// ─── de quelle fonction parle-t-on, et qu'en veut-on ? ───────────────────────
const re = l => (l && l.length ? new RegExp(` (?:${l.join('|')})(?= )`, 'g') : null);
const PARLE = / (?:pis|et|ok|bon|ben|bin|coudonc|dis donc|dis moi donc|dis moi|donc|flora|he|hey|heille|la|s il te plait|stp|svp|hein|au juste|deja|finalement|astheure|maintenant|presentement|en ce moment|a date|jusqu a date|jusqu a maintenant)(?= )/g;
// où en est-ce ? Une seule chose suffit, si la fonction est nommée.
const ETAT = new RegExp(` (?:${[
  'combien', 'compte', 'nombre', 'total', 'pourcent\\w*', 'ou (?:tu )?en', 'en (?:es|est|sont)(?: tu| on)? (?:ou|a|rendue?s?)', 'rendue?s?', 'sont ou', 'est ou', 'jusqu(?: a|\\s)? ?quand', 'jusqu ou', 'quand', 'de quand', 'dates?',
  'fini\\w*', 'termine\\w*', 'complet\\w*', 'complete\\w*', 'reste\\w*', 'manque\\w*', 'avanc\\w+', 'progress\\w+', 'march\\w+', 'fonctionn\\w+', 'plante', 'bloque\\w*', 'arrete\\w*', 'roule\\w*', 'encore', 'toujours',
  'arrive\\w*', 'rentre\\w*', 'entree?s?', 'embarque\\w*', 'passee?s?', 'pris\\w*', 'reussi\\w*', 'branche\\w*', 'connecte\\w*', 'perdus?', 'perdues?', 'disparu\\w*', 'oublie\\w*', 'sauves?', 'surete', 'securite', 'installee?s?',
  'lesquel\\w+', 'laquelle', 'lequel', 'quels?', 'quelles?', 'quoi dans', 'il y a quoi', 'y a quoi', 'y a t il', 'y (?:en )?a tu', 'y en a', 'as tu', 'a tu', 'est tu', 'est elle', 'est il', 'est ce', 'sont tu', 'sont elles', 'sont ils', 't as', 'tu as', 'vide', 'pleine?', 'recente?s?', 'vieille', 'vieux', 'longtemps', 'dernier\\w*', 'prochaine?', 'rapporte\\w*', 'ramene\\w*', 'trouve\\w*', 'revenue?s?', 'repondue?s?', 'attend\\w*', 'pret\\w*', 'faites?', 'fait', 'poses?', 'gardee?s?', 'nouveaux?', 'nouvelles?', 'neuf', 'a jour',
].join('|')})(?= )`, 'g');
// « fais-le »
const FAIRE = / (?:montre\w*|affich\w+|ouvr\w+|ouvre|sors|sort|passe|fais (?:moi )?voir|laisse moi voir|(?:je|j) (?:veux|voudrais|aimerais|peux) (?:\w+ ){0,2}(?:voir|revoir|regarder)|voir|repar\w+|arrang\w+|racommod\w+|raccommod\w+|refai\w+|recherch\w+|verifi\w+|check\w*|regard\w+|on (?:re)?(?:voit|garde|corrige|regarde|passe)|revoi\w+|revoyons|corrig\w+|lance\w*|envoie|liste moi|donne moi|cherche si|trouve si)(?= )/g;
// autre chose : retrouver une carte, une question de savoir, la vie
const AUTRE = new RegExp([
  '^ (?:(?:ok|bon|pis|et|flora) )*(?:rentre moi|inscris|ecris|range|classe|relie|vide|vides|mets|enleve|retire|ajoute|efface|supprime|jette|envoie|envoye|pose|garde|raconte|resume|rassemble|emmene|amene|plie|retiens|rappelle moi de) ',
  ' (?:re)?(?:trouve|cherche|sors)(?: moi)?(?: donc)? (?:la|le|l|les|ma|mon|mes|une?|cette|ce) ', ' (?:ouvre|lis|montre)(?: moi)? (?:ma|mon|la|une?) (?:note|video|photo|conversation|carte|page) ', ' (?:note|retiens|garde|ecris) (?:que|qu|ca|bien) ',
  ' c est quoi (?:deja )?(?:au juste )?(?:une?|les|l) ', ' c est quoi au juste ', ' comment (?:on|ca se|est ce qu on) ', ' (?:ma|ta|la|notre) (?:version|tante|soeur|mere|blonde|voisine|prof) ', ' mon (?:frere|pere|fils|chum|neveu|oncle|voisin|ami|boss) ', ' (?:ma|une) amie? ', ' penses? tu que | tu penses? (?:que|de) ', ' (?:raison|pourquoi) (?:de|que|les|on) ', ' j ai (?:un|des|une) (?:doutes?|envie|peur) ',
  ' (?:note|conversation|video|article|passage|page|discussion) (?:ou|sur|qui|que|avec|du|de la|des) ', ' (?:hier soir|cet ete|demain|en fin de semaine prochaine) .{0,40}(?:arriv|vien|part)', ' faut que je ', ' (?:monter|composer|batir) $',
].join('|'));
// mots qui n'apprennent rien sur le sujet
const VIDES = new Set(('a ai aie ait as au aux avec avait avais avoir ben bien c ca ce ceci cela ces cet cette chez chose choses chus dans de des dire dis dit donc du elle elles en es est etait etaient ete etes eu fait faire fais il ils j je juste l la le les leur leurs lui m ma mais me mes moi mon n ne nos notre nous on ont ou par pas pantoute peux peut pour qu que quelque quelques quelqu quelqu une un qui quoi s sa sais sait sans se ses si sont sur t ta te tes toi ton tous tout toute toutes tu une vas va vers veux voir vos votre vous vraiment y affaire affaires truc trucs genre comme fini ici plus moins tres trop deja hier tantot matin soir semaine fin aujourd hui dernierement monde ensemble entre autres autre petite petit gros grosse grand grande beaucoup quasiment ou ben me semble impression souviens pus demandais demande demander rappelle faite faites faits bonne bon oui non passer passes dedans la bas etape air vrai aussi pareil pense crois donne permission laisse laisser nuit hein question savoir veut dire reste laissee mis mettre met temps fois total jour jours').split(' '));

function lire(dit, f) {
  const p = ` ${plat(net(dit))} `;
  let q = p.replace(PARLE, ' '), force = 0;
  for (const [l, n] of [[f.forts, 2], [f.faibles, 1]]) { const r = re(l); if (r && r.test(p)) { force = Math.max(force, n); q = q.replace(r, ' '); } }
  if (!force) return null;
  const etats = p.match(ETAT)?.length || 0, faire = p.match(FAIRE)?.length || 0;
  q = q.replace(ETAT, ' ').replace(FAIRE, ' ');
  const reste = [...new Set(q.trim().split(' ').filter(w => w.length > 2 && !VIDES.has(w)))];
  return { nom: f.nom, force, etats, faire, reste, autre: AUTRE.test(p), n: p.trim().split(' ').length };
}

// Ce qu'on dit parle-t-il d'une de ses fonctions ? → { nom, veut : 'etat' | 'faire', sur } ou null.
// sur : on peut répondre sans l'IA. Sinon, l'état est joint à la question, et l'IA répond avec.
// dernier : la fonction dont on vient de parler (« et il en reste combien ? »).
const OU_EN_EST = / (?:combien|compte|rendue?s?|fini\w*|termine\w*|complet\w*|reste\w*|manque\w*|avanc\w+|march\w+|fonctionn\w+|encore|arrive\w*|rentre\w*|perds|perdue?s?|gardee?s?|sauvee?s?|revenue?s?|a jour|recente?s?|(?:a|est|sont|t es|as|ai|peux|peut|y a) tu|en est|en sont|ou (?:ce )?qu on|t en es|lesquel\w+|laquelle|c est quoi (?:ma|mes|ta|tes|ton)|nomme) /;
const SUITE = /^ (?:(?:et|mais|ok|bon|alors|donc|pis|la) )*(?:(?:il |ca |y )*(?:en )?(?:a|reste|manque) (?:t il |tu )?(?:encore )?combien|combien(?: il)?(?: en)?(?: reste| encore| en tout| manque| y en a)*|(?:tu en es |t en es |on en est |c est rendu )?(?:rendue? )?(?:ou|ou en|ou t en es|ou ca|ou la dedans)|lesquel\w+|c est (?:tu )?fini|as tu fini|(?:c est )?quoi le prochain|(?:tu )?en es ou|t en es ou|en tout) $/;
export function comprendre(dit, { dernier = '' } = {}) {
  const t = String(dit || '');
  if (!t.trim() || t.length > 260) return null;
  const l = toutes().map(f => lire(t, f)).filter(Boolean)
    .sort((a, b) => b.force - a.force || (b.etats + b.faire > 0) - (a.etats + a.faire > 0) || a.reste.length - b.reste.length);
  const x = l[0];
  if (!x) return dernier && fiche(dernier) && SUITE.test(` ${plat(net(t))} `) ? { nom: dernier, veut: 'etat', force: 2, signe: true, sur: true } : null;
  const f = fiche(x.nom), rival = l[1] && l[1].force === x.force && l[1].reste.length === x.reste.length;
  // « montre-moi mes sessions » : c'est les montrer ; « la réparation est-elle finie ? », c'est en parler
  const veut = f.phrase && x.faire && !demandeCompte(t) && (f.verbes ? new RegExp(` (?:${f.verbes})`).test(` ${plat(t)} `) : true) && !/ (?:combien|a tu|est tu|as tu|est elle|fini\w*|deja|encore) /.test(` ${plat(t)} `) ? 'faire' : 'etat';
  const court = x.n <= 3 && x.force === 2;   // « et la sauvegarde ? », « tes filles »
  // un mot de tous les jours (« mes vidéos ») demande un signe plus net, et rien d'autre dans la phrase
  const net_ = OU_EN_EST.test(` ${plat(net(t))} `), signe = veut === 'faire' ? x.faire : x.force === 2 ? x.etats || court : net_ && (f.phrase || !x.faire) || (x.n <= 4 && !x.reste.length);
  const large = x.force === 2 && (net_ || veut === 'faire') && x.n <= 14 ? 1 : 0;
  return { nom: x.nom, veut, force: x.force, signe: !!signe, sur: !x.autre && !rival && !!signe && x.reste.length <= large, autre: x.autre, autres: l.slice(1, 3).filter(y => y.force === x.force && !y.autre).map(y => y.nom) };
}

// « combien », « où en est » : un compte ou un état demandé en toutes lettres
export const demandeCompte = t => / (?:combien|ou en|en (?:es|est|sont) (?:tu |t )?(?:ou|rendue?s?)|rendue?s? (?:ou|a)|(?:il |en )reste\w*|finie?s?|terminee?s?|avance\w*|de quand|depuis quand) /.test(` ${plat(net(t))} `);

// Une réponse possible à ce que Flora vient de demander : quelques mots, et pas une question
export const peutRepondre = t => !demandeCompte(t) && !/\?\s*$/.test(String(t)) && plat(net(t)).split(' ').length <= 6 && !/^(?:ou|quand|comment|pourquoi|quel\w*|est ce|qu est|as tu|es tu|y a t|c est quoi|ca va) /.test(plat(net(t)) + ' ');

// Le filet : on demande où ça en est, avec des mots qu'aucune fiche ne connaît (« combien de ponts entre
// mes fiches », « si tout saute, je perds combien de jours »). L'IA reçoit alors le tableau de toutes ses
// fonctions, et fait elle-même le lien. Pas pour une question qui cherche une carte ou parle d'autre chose.
const A_ELLE = / (?:tu|t|toi|te|ta|tes|ton|mes|ma|mon|j|je|on) /;
export function ouEnEst(dit) {
  const t = String(dit || ''), p = ` ${plat(net(t))} `;
  return t.length <= 220 && OU_EN_EST.test(p) && A_ELLE.test(p) && !AUTRE.test(p);
}

// ─── où en est-elle ? ─────────────────────────────────────────────────────────
// Ce que seule la carte ouverte sait est gardé pour la bulle, qui s'ouvre par-dessus les autres applis.
export const CLE_VUS = 'florilege-flora-etats-v1';   // { nom: { dit, ia, quand } }
const lireVus = stock => { try { return JSON.parse(stock.getItem(CLE_VUS) || '{}') || {}; } catch (_) { return {}; } };
export async function noterEtats({ stock = globalThis.localStorage, maintenant = Date.now() } = {}) {
  const vus = {};
  for (const f of toutes()) if (f.deLaCarte && f.etat) { const e = await etatDe(f.nom, { stock }); if (e?.dit) vus[f.nom] = { ...e, quand: maintenant }; }
  try { stock.setItem(CLE_VUS, JSON.stringify(vus)); } catch (_) { /* plein */ }
  return vus;
}
const heure = t => new Intl.DateTimeFormat('fr-CA', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(t);
export async function etatDe(nom, { stock = globalThis.localStorage } = {}) {
  const f = fiche(nom);
  if (!f) return null;
  let e = null;
  if (f.etat) { try { e = await f.etat(); } catch (_) { /* on ne sait pas */ } }
  if (!e && f.deLaCarte) { const v = lireVus(stock)[nom]; if (v?.dit) e = { dit: `Quand Florilège s'est ouvert pour la dernière fois (${heure(v.quand)}) : ${v.dit}`, ia: v.ia && `le ${heure(v.quand)}, ${v.ia}` }; }
  if (typeof e === 'string') e = { dit: e, ia: e };
  return e && e.dit ? { dit: e.dit, ia: e.ia ?? e.dit } : null;
}
export const SAIT_PAS = f => `Je ne peux pas le voir d'ici${f.deLaCarte ? ' : ouvre Florilège, et redemande-le-moi là' : ''}.`;

// Ce que l'IA en reçoit : jamais rien d'une fonction privée.
export async function pourIA(noms, { stock } = {}) {
  const l = [];
  for (const nom of [...new Set(noms)]) {
    const f = fiche(nom);
    if (!f || f.prive || !(f.etat || f.deLaCarte)) continue;
    const e = await etatDe(nom, { stock });
    l.push(`- ${f.quoi} : ${e?.ia ? e.ia.replace(/\s*\n+\s*/g, ' ') : 'tu ne peux pas le voir d\'ici ; dis-le simplement.'}${f.phrase ? ` (pour ${f.bouton ? `« ${f.bouton} »` : 'le lancer'} : ACTION lancer {"nom": "${nom}"})` : ''}`);
  }
  return l.length ? `Où en sont tes fonctions, en ce moment. C'est la vérité ; ton guide ne dit que comment elles marchent. Réponds avec ces nombres, et ne fais redire à la personne ni une liste ni une demande :\n${l.join('\n')}` : '';
}
// les fonctions dont une fiche du guide vient d'être lue : leur état l'accompagne
export const duGuide = texte => toutes().filter(f => !f.prive && lesTitres(f).some(t => String(texte || '').includes(t))).map(f => f.nom);
// tout ce qui se suit et peut partir à l'IA : le tableau joint quand on ne sait pas de quoi il s'agit
export const suivies = () => toutes().filter(f => !f.prive && !f.sansEtat).map(f => f.nom);
export const lancables = () => toutes().filter(f => f.phrase && !f.prive).map(f => f.nom);
export const phraseDe = (nom, { periode = '' } = {}) => (fiche(nom)?.phrase || '').replace(/\s*\{periode\}/, periode ? ` de ${periode}` : '').trim();

// Ce qui reste, dans la conversation avec l'IA, de ce que Flora a dit sans elle.
export async function memoire(nom, texte, { stock } = {}) {
  const f = fiche(nom);
  if (!f || f.prive || !f.memoire || f.memoire === 'rien') return '';
  if (f.memoire === 'etat') return (await etatDe(nom, { stock }))?.ia || '';
  return String(texte || '').replace(/\n{2,}/g, '\n').trim().slice(0, 400);
}

// ─── Flora dit vrai sur elle-même ─────────────────────────────────────────────
// L'état lui a été joint, et elle répond quand même qu'elle ne sait pas, ou redemande la liste.
const IGNORE = / (?:je (?:ne )?(?:sais|vois|connais) pas|je (?:n )?ai pas (?:encore )?(?:commence|acces|cette information|l information|de donnees|ete informee?)|je (?:ne )?(?:peux|suis) pas (?:en mesure |capable )?(?:de |d )?(?:savoir|voir|verifier|dire|te dire|acceder)|(?:tu dois|il faut que tu|tu devras|il me faut)(?: \w+){0,3} (?:donner|donnes|fournir|fournisses|envoyer|envoies|la liste|dire|dises)|donne moi (?:d abord )?(?:la|ta|une) liste|demande moi|redis(?: le)? moi|pas encore commence) /;
export const ignore = texte => IGNORE.test(` ${plat(texte)} `);
// Veut-elle une explication ? Alors Flora parle comme son guide (« je descends vers elle »), et on ne juge
// pas ses verbes. L'avoir lu ne suffit pas : à « où en est… ? », une promesse en l'air reste une promesse.
const EXPLIQUE = / (?:comment|a quoi (?:ca |ces? |cette |la |le |les )?ser\w*|c est quoi|qu est ce que (?:c est|tu (?:sais|peux))|explique\w*|comprendre|sais tu faire|peux tu faire|sais faire|peux faire|mode d emploi|guide|pourquoi|veut dire|moyen de|ca marche) /;
export const veutExplication = dit => EXPLIQUE.test(` ${plat(dit)} `);
const chiffres = t => (String(t || '').replace(/(\d)[\s\u00a0\u202f](?=\d{3})/g, '$1').match(/\d+/g) || []);
// un nombre qu'aucun état ne contient, en réponse à « combien ? »
export const inventeNombre = (texte, ...sus) => { const s = new Set(sus.flatMap(chiffres)), l = chiffres(texte); return l.length > 0 && l.every(n => !s.has(n)); };
