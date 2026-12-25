// Discuter avec Flora de ce qu'elle sait faire, librement : sans menu, sans mode, sans manuel
// (Perig, 25 déc. 2026). « Qu'est-ce que tu sais faire ? », « et quoi d'autre ? », « ça me servirait
// à quoi ? », « pour vrai, ça marche ? », « ok, vas-y ».
//
// La petite IA du téléphone parle mal d'elle-même (« ce que je ai », des pouvoirs qui n'existent pas).
// Les répliques sont donc écrites (flora-pouvoirs.js) ; ici, on comprend ce qui est demandé, on se
// souvient de ce qui a déjà été dit, et on propose d'essayer avec un sujet pris dans la carte. L'IA ne
// sert qu'à reconnaître, d'un chiffre, une question que les mots n'ont pas suffi à comprendre. En
// ligne, l'IA parle elle-même, avec ces répliques sous les yeux (pourIA).
//
//   comprendre(dit, { etat, ouverte, per }) → { quoi, pouvoir } ou null (ce n'est pas d'elle qu'on parle)
//   repliquer(sens, etat, { sujet, local, couleurs, fiches }) → { texte, essai, etat }
//   accepter(dit, stock) → la phrase de l'essai proposé, si elle vient de dire « vas-y »
// Essais : outils/tests/test_flora_parler.mjs, et le lot g du banc.
import { plat, contenu, racine } from './flora-apprend.js?v=1';
import { motsDAvance } from './flora-outils.js?v=1';
import { POUVOIRS, TOURS, FIN_DU_TOUR, SUR_ELLE } from './flora-pouvoirs.js?v=1';

export const CLE = 'florilege-flora-parler-v1';   // { tour, dits: { pouvoir: [façons] }, dernier, essai, fin }
const NEUF = { tour: 0, dits: {}, dernier: '', essai: '', fin: '' };
export function lire(stock = globalThis.localStorage) {
  try { const e = JSON.parse(stock.getItem(CLE) || 'null'); return e && typeof e === 'object' ? { ...NEUF, ...e, dits: { ...e.dits } } : { ...NEUF, dits: {} }; } catch (_) { return { ...NEUF, dits: {} }; }
}
export function garder(etat, stock = globalThis.localStorage) { try { stock.setItem(CLE, JSON.stringify(etat)); } catch (_) { /* rien */ } }
export const oublier = (stock = globalThis.localStorage) => { try { stock.removeItem(CLE); } catch (_) { /* rien */ } };
export const lePouvoir = nom => POUVOIRS.find(p => p.nom === nom) || null;
const court = (t, n) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, n);
export const marque = t => court(plat(t), 80);   // reconnaître sa dernière réplique

// ── de quoi parle-t-on ? ─────────────────────────────────────────────────────
const bord = dit => ` ${plat(dit)} `;
const SAIT = / (?:(?:tu|t) (?:sais|peux|pourrais|saurais|es capable|serais capable)|(?:sais|peux|pourrais|saurais|serais) tu|es tu capable) /;
const CAPABLE = / (?:(?:tu|t) (?:sais|saurais|es capable|serais capable)|(?:sais|saurais) tu|es tu capable|est ce que tu (?:peux|sais|pourrais)|es tu bonne|t es bonne) /;
const FIN = '(?: (?:toi|flora|au juste|exactement|dans la vie|ici|de bon|de special|d interessant|comme ca|en fait|donc|la|pour moi|avec moi|avec ca|avec ma carte|dans ma carte|dans florilege|deja))*';
const TOUR = new RegExp([
  ` (?:qu est ce que|que|quoi|ce que|kes|kesse|quesse) (?:\\w+ ){0,3}?(?:tu (?:sais|peux|pourrais) (?:\\w+ )?faire|(?:sais|peux) tu faire)${FIN} $`,
  ` tu (?:sais|peux|pourrais) faire quoi${FIN} $`,
  ` (?:tu fais quoi|que fais tu|qu est ce que tu fais|tu fais quoi comme affaires?)${FIN} $`,
  ` (?:(?:tu sers|sers tu|t sers) a quoi|a quoi (?:est ce que )?(?:tu sers|sers tu|tu peux (?:me )?servir))${FIN} $`,
  ' (?:quels sont )?(?:tes|quels|les) (?:pouvoirs|talents|capacites|outils|fonctions|fonctionnalites|possibilites)(?: (?:as tu|tu as|t as|de flora|a flora))? $',
  ` (?:parle|raconte|dis|explique|montre)(?: moi)? (?:donc )?(?:un peu )?(?:ce que tu (?:sais|peux|fais)(?: faire)?|comment tu (?:marches|fonctionnes)|tout ce que tu (?:sais|peux) faire)${FIN} $`,
  ` (?:comment|en quoi|a quoi) (?:est ce que )?(?:tu (?:peux|pourrais)|peux tu|pourrais tu) (?:m aider|m etre utile|me servir)${FIN} $`,
  ` (?:tu (?:peux|pourrais)|peux tu|pourrais tu) (?:m aider|m etre utile|me servir)(?: (?:a quoi|comment|en quoi|avec quoi|a faire quoi))?${FIN} $`,
].join('|'));
const QUI = new RegExp([
  ` (?:t es|tu es|es tu|c est) (?:qui|quoi)${FIN} $`, ` qui (?:es tu|t es|tu es|est flora)${FIN} $`,
  ` (?:c est quoi|qu est ce que c est(?: que)?|ca sert a quoi|a quoi (?:ca )?sert|c est pour quoi) (?:ca )?(?:florilege|flora|cette app\\w*|cet? espace|ce truc la|cet? affaire la|la carte)${FIN} $`,
  ` (?:parle|raconte|dis)(?: moi)? (?:un peu |donc )*(?:de toi|qui tu es)${FIN} $`, ' (?:presente|decris) toi ',
].join('|'));
const PERDU = / (?:(?:je )?(?:sais|savais) (?:pas|plus)|aucune idee|je vois pas) (?:trop |vraiment |meme |pas )*(?:de )?(?:quoi (?:te |t )?(?:demander|dire|faire|ecrire|parler)|quoi faire (?:avec toi|ici|avec ca)|(?:par )?(?:ou|quoi) commencer|comment (?:t utiliser|te parler|me servir de (?:toi|ca)))| par (?:ou|quoi) (?:(?:est ce qu\w* |je |on |tu )*(?:devrais |dois |peux )?)?(?:commenc\w*|debut\w*) $/;
const LIMITES = / (?:(?:qu est ce que|que|quoi|ce que|y a t il (?:des )?choses que|des choses que) (?:\w+ ){0,3}?tu (?:ne |n )?(?:sais|peux|pourrais|fais|es) (?:pas|jamais)(?: capable)?(?: de)?(?: faire)?|tu (?:sais|peux) pas faire quoi|(?:tes|quelles?) limites) /;
const ERREURS = / (?:tu te trompes?|te trompes tu|(?:tu|t) (?:fais|fait) des erreurs|(?:t es|tu es|es tu|c est) (?:fiable|sure de toi)|fiable|(?:te|t) faire confiance|tu (?:inventes?|mens|hallucines?|racontes? n importe)|inventes tu|me fier|te fier|te croire|tu comprends (?:rien|mal|pas toujours)) /;
const MARCHE = / (?:(?:ca|c a|elles?|ils?) (?:\w+ )?(?:marche(?:nt)?|marche tu|fonctionne(?:nt)?|fonctionne tu)|(?:c est|est ce que c est|est ce) (?:\w+ )?(?:au point|pret|teste|essaye|fini))(?: (?:tu|vraiment|bien|pour vrai|pour de vrai|deja|encore|a date|toujours|ca|a tous les coups|a chaque fois|ces temps ci))* $/;
const PRIVE = / (?:qui (?:d autre )?(?:lit|voit|peut (?:lire|voir)|a acces)|(?:mes|ces) (?:affaires|donnees|choses|infos|secrets|notes|conversations|photos) (?:\w+ ){0,3}(?:partent|vont ou|s en vont|sont envoy\w*|envoyees?|restent|en securite|privees?|sur internet|dans le nuage)|(?:tu (?:envoies|repetes|contes|partages)|envoies tu|ca (?:part|va|s en va)) (?:\w+ ){0,4}(?:quelqu un|ailleurs|quelque part|a d autres|dehors|sur internet|dans le nuage|nulle part)|c est (?:tu )?prive|confidenti\w*|vie privee|ca (?:reste|sort) (?:tu )?(?:entre nous|prive|sur mon|dans mon|du telephone|de mon)|espionn\w*|qui (?:que )?ce soit d autre) /;
const RESEAU = / (?:sans (?:internet|reseau|wifi|le wifi|connexion)|hors ligne|en avion|(?:besoin|faut) (?:\w+ ){0,3}(?:internet|reseau|wifi)) /;
const PERMISSION = / pourquoi (?:\w+ ){0,3}?(?:tu (?:me )?(?:\w+ )?demandes?|faut (?:il )?(?:toujours )?que je|je dois|te faut) (?:\w+ ){0,5}?(?:oui|permission|confirm\w*|d accord|accept\w*|autoris\w*)| (?:tu (?:fais|changes?|bouges?|effaces?)|fais tu|vas tu|tu vas) (?:\w+ ){0,5}sans (?:me |mon |ma )?(?:le )?(?:demander|dire|permission|accord|avertir|oui) /;
// hors de sa carte : elle ne sait pas, et le dit
const DEHORS = / (?:courriels?|emails?|e mails?|mails?|textos?|sms|telephoner|(?:envoyer|ecrire|envoies?|ecris) (?:un |des |une )?(?:message|lettre|mot) a|appel(?:er|les|le) (?:ma|mon|mes|quelqu|un|une|le|la|du|au)|command(?:er|es) (?:une?|du|de|des|a)|achet\w*|reserv(?:er|es) |payer|musique|chanter|dessin\w*|(?:faire|creer|generer) (?:une |des )images?|sur (?:internet|google|le web|le net)|googler|les nouvelles du|l actualite|meteo|conduire|cuisiner|allumer|lumieres|facebook|instagram|la banque) /;
const NOMME = / (?:c est quoi|qu est ce que c est(?: que)?|c est qui|ca fait quoi|elles? font quoi|que font|ca (?:veut dire|mange) quoi|parle(?: moi)?(?: donc)?(?: un peu)? (?:de|des)|explique(?: moi)?|a quoi (?:ca )?sert|a quoi servent|comment (?:ca )?marche(?:nt)?|dis m en plus sur|plus sur) /;
const FACONS = [
  ['sert', / (?:a quoi (?:ca |est ce que ca )?(?:me |m )?(?:sert\w*|servirait|avance\w*|bon)|a quoi (?:elles?|ils?) servent|(?:me |m )?(?:sert|servirait|avancerait|avance|donnerait|donne|apporte\w*) (?:a )?quoi|(?:c est |c )?quoi (?:l interet|l avantage|le but)|l interet|pourquoi (?:je|on|faire|c est (?:utile|bon|l fun))|(?:dans|pour) ma vie|j en ferais quoi|je ferais quoi avec|utile a quoi|en quoi c est utile) /],
  ['vrai', / (?:exemples?|en vrai|pour vrai|concretement|concret|ca (?:donne|ressemble) (?:a )?quoi|comme quoi|genre|montre(?: moi)?(?: donc)?(?: ca| comment)? $|comment ca (?:marche|se passe|fonctionne)|comment tu (?:fais|t y prends)|raconte(?: moi)? ca|dis m en plus|m en dire plus|plus de details?|en detail|explique\w*|c est a dire|elles? font quoi|ca fait quoi|comprends? (?:pas|rien)|pas (?:sur|sure|certaine?) de comprendre|pas clair|complique|je (?:te )?suis pas) /],
  ['demander', / (?:(?:comment|quoi) (?:je|on|est ce que je|faut)|je (?:te )?(?:dis|demande|fais) (?:ca )?(?:quoi|comment)|qu est ce que je (?:te )?(?:dis|demande|fais)|faut (?:que je|je) (?:te )?(?:dise|fasse|demande)|comment (?:te )?(?:le |la |les |l )?(?:demander|faire|envoyer|lancer)|c est ou|ou (?:je|ca|c est)) /],
];
const ENCORE = /^ (?:(?:ok|bon|et|pis|puis|cool|ah|oh|d accord|hmm|super|wow|mais|interessant) )*(?:(?:quoi|qu est ce qu\w*(?: \w+){0,3}?) (?:d autres?|encore|de plus)|encore|autre chose|continue\w*|apres|ensuite|la suite|d autres?(?: \w+)?|(?:c est )?tout|rien d autre|(?:as tu|t as|tu as|y a|il y a)(?: \w+){0,2} (?:d autres?|autre chose|encore)(?: \w+){0,2}|(?:tu (?:sais|peux) (?:faire )?)(?:quoi d autres?|autre chose|d autres \w+))(?: (?:quoi|encore|toi|la|flora|dans ta vie|que tu (?:sais|peux) faire))* $/;
const BOF = /^ (?:(?:ah|oh|ok|bon|hmm|mouais|ouin|non) )*(?:bof|mouais|ouin|(?:ca|c est) (?:ne )?(?:m interesse|me (?:dit|tente|parle)) (?:pas|rien)(?: trop| tant que ca)?|ca m interesse pas(?: trop| vraiment)?|pas (?:vraiment |tellement |trop )?(?:mon (?:truc|genre)|pour moi|interesse\w*|besoin(?: de ca)?)|(?:j en|je n en) (?:ai )?(?:pas besoin|veux pas)|laisse (?:faire|tomber|ca)) $/;
// « enlève la note du bouquet » : un ordre, même quand on parlait d'elle
const ORDRE_DONNE = /^ (?:(?:ok|bon|pis|et|finalement|flora|alors|donc) )*(?:enleve|ajoute|envoie|envoye|fais|montre|rassemble|retrouve|cherche|trouve|raconte|relie|range|efface|supprime|garde|note|mets|va|emmene|amene|ouvre|lis|resume|plie|deplie|guette|pose|plante)(?: moi)? /;
const VAS = /^ (?:(?:ah|oh|ok|bon|hmm|ben|bin|cool|super|parfait) )*(?:oui|ouais|ouaip|ok|okay|d accord|vas y|envoye(?: donc)?|go|allez|allons y|on (?:y va|essaie|essaye)|essaie(?: donc)?|essaye|essayons|fais (?:le|ca|donc ca)(?: donc)?|montre(?: moi)?(?: donc)?(?: ca)?|bonne idee|pourquoi pas|volontiers|certain|je veux (?:voir|essayer)(?: ca)?|s il te plait|stp|svp|please)(?: (?:oui|donc|vas y|fais ca|montre moi|montre moi ca|s il te plait|stp|flora|envoye|on essaie|on essaye|pour voir|essaie|go))* $/;

// Un mot qui désigne la carte de la personne (« le levain ») et rien d'elle : c'est une vraie demande.
const GENERIQUES = new Set('faire fais fait sais peux chose choses affaire affaires truc trucs carte cartes vie flora florilege photo photos video videos note notes conversation conversations image images tiktok agenda souvenir souvenirs memoire aider aide servir sert exemple exemples question questions parler parle dire expliquer explique montrer montre vrai vraiment marche marchent capable genre utile comprendre comprends quelqu quelque telephone telephones temps idee idees interet lire voir ecouter regarder entendre bon bonne mieux envoyer envoie envoies toute toutes seule seul mode emploi monde gens autre autres chatgpt chat gpt claude gemini perplexity ia capable savoir sait permission'.split(' ').map(racine));
export function sujetPropre(dit) {
  const p = bord(dit);
  let q = p; for (const x of POUVOIRS) for (let k = 0; k < 3; k++) q = q.replace(new RegExp(x.mots.source, 'g'), '  ');
  return motsDAvance(q).filter(w => !GENERIQUES.has(racine(w)) && !/^(?:pourquoi|comment|combien|quand|avancerait|servirait|pourrait)$/.test(w) && p.includes(` ${w} `));
}
export function quelPouvoir(dit) {
  const p = bord(dit);
  let bon = null, long = 0;
  for (const x of POUVOIRS) for (const m of p.matchAll(new RegExp(x.mots.source, 'g'))) if (m[0].length > long) { bon = x.nom; long = m[0].length; }
  return bon;
}
const facon = p => FACONS.find(([, re]) => re.test(p))?.[0] || '';

export function comprendre(dit, { etat = null, ouverte = false, per = null } = {}) {
  const p = bord(dit), n = p.trim().split(' ').length;
  if (!p.trim() || n > 34) return null;
  if (LIMITES.test(p)) return { quoi: 'limites' };
  if (PERMISSION.test(p)) return { quoi: 'oui' };
  if (PRIVE.test(p)) return { quoi: 'prive' };
  if (ERREURS.test(p) && !per) return { quoi: 'erreurs' };
  if (PERDU.test(p) && !sujetPropre(dit).length) return { quoi: 'perdu' };
  if (QUI.test(p)) return { quoi: 'qui' };
  const x = quelPouvoir(dit), propre = per ? ['période'] : sujetPropre(dit), f = facon(p);
  if (TOUR.test(p)) return x && !per && / avec | pour /.test(p) ? { quoi: 'pouvoir', pouvoir: x } : ouverte && etat?.tour ? { quoi: 'encore' } : { quoi: 'tour' };
  if (DEHORS.test(p) && SAIT.test(p) && n <= 18 && !/ (?:j avais|j ai voulu|m avait\w*|on me) /.test(p) && !/ (?:retrouv\w*|cherch\w*|ou est|dans ma carte|garde\w*|note\w*) /.test(p)) return { quoi: 'horsDePortee' };
  if (RESEAU.test(p) && (SAIT.test(p) || ouverte || / (?:tu|ca|florilege|flora) (?:\w+ )?(?:marche\w*|fonctionne\w*) /.test(p))) return { quoi: 'reseau' };
  // un de ses pouvoirs, nommé : « c'est quoi tes filles ? », « sais-tu lire mes conversations ? »
  // « est-ce que tu peux retrouver ma dernière conversation ? » en est une vraie, de demande
  const precise = / (?:ma|mon|cette|cet|ce|la derniere?|le dernier|celle|celui) (?!carte |agenda |vie |ecran |telephone |place |tete |passe |temps |genre |que |qui |qu |moment )\w+ /.test(p) && !ouverte;
  const nommee = x && !propre.length && !precise && !/ (?:mes|ma|mon) (?:filles?|missions?|soeurs?) /.test(p);
  if (nommee && / (?:marche(?:nt)?|marche tu|fonctionn\w*|au point|sont pretes?) /.test(p) && !/ comment /.test(p)) return { quoi: 'marche', pouvoir: x };
  const ordre = ORDRE_DONNE.test(p);
  // « comment je fais pour relier deux cartes ? » : la fiche du guide, plus précise ; la conversation reprend après (suivreFiche)
  if (nommee && f === 'demander' && !/ (?:tes|toi|te|t|tu) /.test(p)) return null;
  if (nommee && (NOMME.test(p) || (CAPABLE.test(p)) || (ouverte && !ordre && !/ (?:a|sur) (?:l|mon) ecran /.test(p) && (n <= 12 || SAIT.test(p))) || (f && / (?:tes|toi|tu|te|ton|ta) /.test(p)))) return { quoi: 'pouvoir', pouvoir: x, facon: f };
  if (!ouverte) return null;
  // ── la suite d'une conversation sur elle ──
  if (ENCORE.test(p)) return { quoi: 'encore' };
  if (BOF.test(p)) return { quoi: 'bof' };
  if (propre.length) return null;
  if (MARCHE.test(p)) return (etat?.dits[etat.dernier] || []).some(f => ORDRE.includes(f)) ? { quoi: 'marche', pouvoir: etat.dernier } : { quoi: 'erreurs' };
  if (f && n <= 16) return { quoi: 'pouvoir', pouvoir: etat?.dernier || '', facon: f };
  return null;
}

// Les mots n'ont pas suffi, et on parlait d'elle : un chiffre, demandé à la petite IA.
const AUTRES = [['qui', 'qui elle est'], ['limites', 'ce qu\'elle ne sait pas faire'], ['erreurs', 'si elle se trompe, si on peut s\'y fier'], ['prive', 'où vont ses données, qui les lit'], ['oui', 'pourquoi elle demande la permission'], ['perdu', 'par où commencer']];
export function aiguillage() {
  const l = [...POUVOIRS.map(p => [p.nom, p.titre]), ...AUTRES];
  return {
    question: (dit, avant = '') => `Quelqu'un parle avec Flora, son assistante, de ce qu'elle sait faire.\n${avant ? `Flora vient de dire : « ${court(avant, 300)} »\n` : ''}La personne répond : « ${court(dit, 300)} »\n\nDe quoi parle-t-elle ?\n0. d'autre chose : ses souvenirs, ses notes, une demande à faire dans sa carte\n${l.map(([, t], k) => `${k + 1}. ${t}`).join('\n')}\n\nRéponds seulement par un numéro.`,
    lire: r => { const x = l[(String(r).match(/\d+/) || [])[0] - 1]; return !x ? null : AUTRES.includes(x) ? { quoi: x[0] } : { quoi: 'pouvoir', pouvoir: x[0] }; },
  };
}

// ── un sujet de sa carte, pour essayer : un mot qui revient, celui qu'elle regarde d'abord ──
const BANALS = new Set('tiktok video videos photo photos image images conversation note notes rendez question reponse comment pourquoi quand avec dans pour sans jour jours matin soir semaine annee premier premiere dernier derniere nouveau nouvelle petit petite grand grande faire fait faut avoir etre deja entre apres avant depuis pendant session sessions claude chatgpt gemini perplexity youtube partage lien liens vraiment idee idees chose choses encore toujours'.split(' '));
export function sujetDeLaCarte(scene, regard = null) {
  let l = [];
  try { l = scene?.dernieres?.({ max: 220 }) || []; } catch (_) { return ''; }
  const vus = new Map();
  for (const c of l) {
    if (c.type === 'agenda') continue;
    for (const w of new Set((String(c.titre || '').match(/\p{L}{5,}/gu) || []).filter(w => !BANALS.has(plat(w)) && contenu(w).length))) {
      const k = racine(plat(w)), e = vus.get(k) || { n: 0, mot: w.toLowerCase(), majuscules: 0 };
      e.n++; if (w !== w.toLowerCase()) e.majuscules++;
      vus.set(k, e);
    }
  }
  const fixee = regard?.fixee && l.find(c => String(c.id) === String(regard.fixee)), ici = new Set(fixee ? (fixee.titre.match(/\p{L}{5,}/gu) || []).map(w => racine(plat(w))) : []);
  const bons = [...vus].filter(([, e]) => e.n >= 2 && e.n <= 40 && e.majuscules < e.n);   // un nom propre n'est pas un sujet
  bons.sort((a, b) => (ici.has(b[0]) - ici.has(a[0])) || b[1].n - a[1].n || b[1].mot.length - a[1].mot.length);
  return bons[0]?.[1].mot || '';
}

// ── répondre ─────────────────────────────────────────────────────────────────
const ORDRE = ['quoi', 'vrai', 'sert'];
const avecSujet = (t, sujet) => t.replaceAll('{sujet}', `« ${sujet} »`);
// les premières phrases d'une fiche du guide, sans couper une phrase
export function debutDeFiche(texte, max = 420) {
  const l = String(texte || '').replace(/\*\*/g, '').replace(/\s*\n+\s*/g, ' ').split(/(?<=[.!?])\s+(?=[\p{Lu}«])/u);
  let t = ''; for (const s of l) { if (t && t.length + s.length > max) break; t += (t ? ' ' : '') + s; }
  return t;
}
export function repliquer(sens, etat0 = {}, { sujet = '', local = false, couleurs = {}, fiches = {}, essayer = true, sansIA = false } = {}) {
  const etat = { ...NEUF, ...etat0, dits: { ...(etat0.dits || {}) }, essai: '' };
  const fini = t0 => { const dire = sansIA && !etat.sansIA; if (dire) etat.sansIA = true; const texte = dire ? `${t0} ${SUR_ELLE.sansIA}` : t0; return { texte, essai: etat.essai, etat: { ...etat, fin: marque(texte) } }; };
  const deja = (nom, f) => (etat.dits[nom] || []).includes(f), noter = (nom, f) => { if (!deja(nom, f)) etat.dits[nom] = [...(etat.dits[nom] || []), f]; };
  // proposer d'essayer, une fois par pouvoir, avec un sujet de sa carte
  const offre = nom => {
    const x = lePouvoir(nom);
    if (!essayer || !x?.offre || deja(nom, 'offre') || (/\{sujet\}/.test(x.offre + x.essai) && !sujet)) return '';
    noter(nom, 'offre'); if (x.essai) etat.essai = avecSujet(x.essai, sujet);
    return ' ' + avecSujet(x.offre, sujet);
  };
  const tour = debut => {
    const t = TOURS[etat.tour];
    if (!t) return fini(debut + FIN_DU_TOUR);
    etat.tour++;
    for (const d of t.dits) noter(d, 'nomme');
    let o = ''; etat.dernier = t.dits.find(d => lePouvoir(d).essai && (o = offre(d))) || t.dits[0];
    return fini(debut + t.texte + o);
  };
  switch (sens.quoi) {
    case 'tour': etat.tour = 0; return tour('');
    case 'encore': return tour('');
    case 'bof': return tour(SUR_ELLE.laisse + ' ');
    case 'qui': etat.dernier = 'retrouver'; return fini(SUR_ELLE.qui + offre('retrouver'));
    case 'perdu': etat.dernier = 'retrouver'; return fini(SUR_ELLE.perdu + (offre('rapprocher') || offre('retrouver') || offre('promener')));
    case 'erreurs': return fini(local ? SUR_ELLE.erreursLocale : SUR_ELLE.erreurs);
    case 'prive': return fini(local ? SUR_ELLE.priveLocale : SUR_ELLE.priveEnLigne);
    case 'reseau': return fini(local ? SUR_ELLE.reseauLocale : SUR_ELLE.reseauEnLigne);
    case 'limites': case 'horsDePortee': case 'oui': return fini(SUR_ELLE[sens.quoi]);
  }
  const nom = sens.pouvoir || etat.dernier || 'retrouver', x = lePouvoir(nom);
  etat.dernier = nom;
  if (sens.quoi === 'marche') return fini(`${SUR_ELLE.marche[couleurs[x.fiches[0]]] || SUR_ELLE.marche.orange}${offre(nom)}`);
  if (sens.facon === 'demander') { noter(nom, 'vrai'); return fini(x.vrai + offre(nom)); }
  // la façon demandée, sinon la première qui n'a pas été dite ; puis le détail du guide ; puis essayer
  let f = sens.facon || (deja(nom, 'quoi') ? ORDRE.find(o => !deja(nom, o)) : 'quoi');
  if (f && deja(nom, f)) f = ORDRE.find(o => !deja(nom, o));
  if (f) { noter(nom, f); return fini(x[f] + (f === 'quoi' && sens.facon !== 'quoi' && !sens.bref ? '' : offre(nom))); }
  const fiche = x.fiches.find(t => fiches[t] && !deja(nom, 'fiche:' + t));
  if (fiche) { noter(nom, 'fiche:' + fiche); return fini(debutDeFiche(fiches[fiche])); }
  return fini(`Là-dessus, je t'ai dit l'essentiel. Le mieux, c'est d'essayer.${offre(nom)}`);
}

// Une fiche du guide vient d'être dite : « à quoi ça sert ? », ensuite, porte sur elle.
export function suivreFiche(etat0, titre, dernierTexte) {
  const x = POUVOIRS.find(p => p.fiches.includes(titre));
  if (!x) return null;
  const etat = { ...NEUF, ...etat0, dits: { ...(etat0?.dits || {}) }, dernier: x.nom, essai: '', fin: marque(dernierTexte) };
  etat.dits[x.nom] = [...new Set([...(etat.dits[x.nom] || []), 'fiche:' + titre])];
  return etat;
}

// « ok, vas-y » : la phrase de l'essai qu'elle vient de proposer. Autre chose est dit : l'essai tombe.
export function accepter(dit, stock = globalThis.localStorage) {
  const e = lire(stock);
  if (!e.essai) return '';
  garder({ ...e, essai: '' }, stock);
  return VAS.test(bord(dit)) ? e.essai : '';
}

// Pour l'IA en ligne : de quoi parler d'elle avec ses mots.
export const pourIA = ({ sujet = '' } = {}) => `La personne te parle de toi. Discute avec elle, comme quelqu'un : deux à quatre phrases, pas de liste, pas de titre, une chose ou deux à la fois. Ne la renvoie ni à un guide, ni à un menu, ni au mode essais. Pars de ce qu'elle dit et de ce qu'elle regarde ; donne un exemple tiré de sa carte plutôt qu'une description${sujet ? ` (un sujet qui y revient : « ${sujet} »)` : ''}, et propose de le faire tout de suite quand c'est naturel. Ne t'attribue rien qui ne soit pas écrit ici.\n\nCe que tu sais faire, dans ta voix :\n${POUVOIRS.map(p => `- ${p.titre} : ${p.quoi} ${p.sert}`).join('\n')}\n\nTes limites : ${SUR_ELLE.limites} ${SUR_ELLE.erreurs}`;
