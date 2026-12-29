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
import { plat, contenu, racine } from './flora-apprend.js?v=20261229-2';
import { motsDAvance } from './flora-outils.js?v=20261229-2';
import { POUVOIRS, APRES_LA_LISTE, APRES_BOF, SUR_ELLE, EN_MOTS } from './flora-pouvoirs.js?v=20261229-1';
export { ordreClair } from './flora-inventaire.js?v=20261229-6';
import { laListe, changements, numeros, ouvrir, pourIA as inventaire } from './flora-inventaire.js?v=20261229-6';
import { entendre, dejaExpliquee } from './flora-oreille.js?v=20261229-2';

export const CLE = 'florilege-flora-parler-v1';   // { liste (elle vient de donner sa liste), vue (ce qu'elle disait : flora-inventaire.js), dits: { pouvoir: [façons] }, dernier, essai, fin }
const NEUF = { liste: false, vue: null, dits: {}, dernier: '', essai: '', fin: '' };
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
// « ouin, pis ça mange quoi en hiver, ça, au juste ? » : la même question, sans ce qu'on ajoute en parlant
const PARLE = / (?:pis|ben|bin|bon|coudonc|hein|heille|hey|he|allo|salut|bonjour|haha\w*|lol|wow|nice|cool|serieux|serieusement|sois honnete|franchement|faque|fait que|ouin|ouais|au juste|au fait|d abord|pantoute|pour vrai|pour de vrai|mettons|donc|icitte|ok|okay|alors|mais|et|euh|attends|minute|flora|toi pis moi|toi et moi|ensemble|parait qu\w*|(?<= )la (?=la |que |dans |$)|(?<=\w )(?:toi|moi|la|ca)(?= $)) /;
export function oral(p) {
  let q = p; for (let k = 0; k < 14 && PARLE.test(q); k++) q = q.replace(PARLE, ' ');
  return q.replace(/ chu /g, ' je suis ').replace(/ (?:tu serais|t serais) tu /g, ' serais tu ').replace(/ est tu /g, ' es tu ').replace(/ (?:tu t|t) es /g, ' tu es ').replace(/ t (as|es) /g, ' tu $1 ').replace(/ c te? /g, ' cette ');
}
const SAIT = / (?:(?:tu|t) (?:sais|peux|pourrais|saurais|es capable|serais capable)|(?:sais|peux|pourrais|saurais|serais) tu|es tu capable) /;
const CAPABLE = / (?:(?:y )?(?:as|a) tu (?:un )?moyen (?:que tu|de)|c est (?:tu )?possible (?:que tu|de te)|(?:tu|t) (?:sais|saurais|es capable|serais capable)|(?:sais|saurais) tu|es tu capable|est ce que tu (?:peux|sais|pourrais)|es tu bonne|t es bonne) /;
const FIN = '(?: (?:toi|flora|maintenant|en ce moment|actuellement|au juste|exactement|dans la vie|ici|de bon|de special|d interessant|comme ca|en fait|donc|la|pour moi|avec moi|avec ca|avec ma carte|dans ma carte|dans florilege|deja))*';
// « qu'est-ce que tu sais faire de nouveau ? », « c'est quoi tes nouvelles capacités ? »
const NOUVEAU = new RegExp([
  ` (?:tu (?:sais|peux|pourrais|es capable de)|peux tu|sais tu) (?:maintenant )?faire (?:(?:de |du )?(?:nouveau|neuf)(?: depuis(?: \\w+){1,4})?|(?:de )?plus qu avant)${FIN} $`,
  ` (?:tes|de) (?:nouveaux?|nouvelles?|derniers?|dernieres?) (?:pouvoirs?|talents?|capacites?|outils?|fonctions?|fonctionnalites?|possibilites?|trucs?|affaires?)${FIN} $`,
  ` tu (?:ne )?(?:savais|pouvais) pas (?:encore )?faire(?: avant| hier)?${FIN} $`, ` (?:tu (?:as|a)|as tu) appris a faire(?: \\w+){0,5} $`,
].join('|'));
const TOUR = new RegExp([
  // toute la liste : « redonne-moi ta liste », « c'est quoi tout ce que tu sais faire ? »
  ` (?:ta liste|la liste (?:complete |entiere |au complet )?(?:de (?:tes|ses) \\w+|de (?:tout )?ce que tu (?:sais|peux|fais)(?: faire)?|des (?:choses|affaires|trucs) que tu (?:sais|peux) faire))(?: au complet| complete| entiere)?${FIN} $`,
  ` (?:tout ce que tu (?:sais|peux) faire|(?:rappelle|redis|rappel)(?: moi)? (?:donc )?(?:tout )?ce que tu (?:sais|peux) faire)${FIN} $`,
  ` (?:que|quoi|ce que|de quoi|ce dont) (?:\\w+ ){0,2}?(?:tu es|t es|es tu) (?:\\w+ ){0,2}?capable(?: (?:de )?(?:me |m )?(?:faire|aider))?${FIN} $`,
  ` (?:qu est ce que|que|quoi|ce que|kes|kesse|quesse) (?:\\w+ ){0,3}?(?:tu (?:sais|peux|pourrais) (?:\\w+ )?faire|(?:sais|peux) tu faire)${FIN} $`,
  ` tu (?:sais|peux|pourrais) faire quoi${FIN} $`,
  ` (?:tu fais quoi|que fais tu|qu est ce que tu fais|tu fais quoi comme affaires?)${FIN} $`,
  ` (?:(?:tu sers|sers tu|t sers) a quoi|a quoi (?:est ce que )?(?:tu sers|sers tu|tu peux (?:me )?servir))${FIN} $`,
  ' (?:quels sont )?(?:tes|quels|les) (?:pouvoirs|talents|capacites|outils|fonctions|fonctionnalites|possibilites)(?: (?:as tu|tu as|t as|de flora|a flora))? $',
  ` (?:parle|raconte|dis|explique|montre)(?: moi)? (?:donc )?(?:un peu )?(?:ce que tu (?:sais|peux|fais)(?: faire)?|comment tu (?:marches|fonctionnes)|tout ce que tu (?:sais|peux) faire)${FIN} $`,
  ` (?:comment|en quoi|a quoi) (?:est ce que )?(?:tu (?:peux|pourrais)|peux tu|pourrais tu) (?:m aider|m etre utile|me servir)${FIN} $`,
  ` (?:tu (?:peux|pourrais)|peux tu|pourrais tu) (?:m aider|m etre utile|me servir)(?: (?:a quoi|comment|en quoi|avec quoi|a faire quoi))?${FIN} $`,
 ` (?:affaires?|choses?|trucs?) que tu (?:fais|sais|peux)(?: faire)?(?: (?:bien|le mieux|de mieux))?${FIN} $`,
].join('|'));
const QUI = new RegExp([
  ` (?:t es|tu es|es tu|c est) (?:qui|quoi)${FIN} $`, ` qui (?:es tu|t es|tu es|est flora)${FIN} $`,
  ` (?:c est quoi|qu est ce que c est(?: que)?|ca sert a quoi|a quoi (?:ca )?sert|c est pour quoi) (?:ca )?(?:florilege|flora|cette app\\w*|cet? espace|ce truc la|cet? affaire la|la carte)${FIN} $`,
  ` (?:parle|raconte|dis)(?: moi)? (?:un peu |donc )*(?:de toi|qui tu es)${FIN} $`, ' (?:presente|decris) toi ',
  ' (?:c est quoi|qu est ce que c est(?: que)?) (?:cette |la |ta |l )?(?:\\w+ )?(?:pastille|bulle|fleur|bibitte|bebelle)(?: \\w+){0,4} $',
].join('|'));
const PERDU = / (?:on|je) (?:commence|fait|part|pourrait faire) (?:par )?quoi(?: toi| moi| ensemble)* $| par quoi (?:on|je) commence| (?:(?:je )?(?:sais|savais) (?:pas|plus)|aucune idee|je vois pas) (?:trop |vraiment |meme |pas )*(?:de )?(?:quoi (?:te |t )?(?:demander|dire|faire|ecrire|parler)|quoi faire (?:avec toi|ici|avec ca)|(?:par )?(?:ou|quoi) commencer|comment (?:t utiliser|te parler|me servir de (?:toi|ca)))| par (?:ou|quoi) (?:(?:est ce qu\w* |je |on |tu )*(?:devrais |dois |peux )?)?(?:commenc\w*|debut\w*) $/;
const LIMITES = / (?:(?:affaires|choses|trucs) que (?:tu|t) (?:ne |n )?(?:sais|peux|es|fais) (?:pas|jamais)|(?:qu est ce que|que|quoi|ce que|y a t il (?:des )?choses que|des choses que) (?:\w+ ){0,3}?tu (?:ne |n )?(?:sais|peux|pourrais|fais|es) (?:pas|jamais)(?: capable)?(?: de)?(?: faire)?|tu (?:sais|peux) pas faire quoi|(?:tes|quelles?) limites) /;
const ERREURS = / (?:tu te trompes?|te trompes tu|(?:tu|t) (?:fais|fait) des erreurs|(?:t es|tu es|es tu|c est) (?:fiable|sure de toi)|fiable|(?:te|t) faire confiance|tu (?:inventes?|mens|hallucines?|racontes? n importe)|inventes tu|me fier|te fier|te croire|tu comprends (?:rien|mal|pas toujours)) /;
const MARCHE = / (?:(?:ca|c a|elles?|ils?) (?:\w+ )?(?:marche(?:nt)?|marche tu|fonctionne(?:nt)?|fonctionne tu)|(?:c est|est ce que c est|est ce) (?:\w+ )?(?:au point|pret|teste|essaye|fini))(?: (?:tu|vraiment|bien|pour vrai|pour de vrai|deja|encore|a date|toujours|ca|a tous les coups|a chaque fois|ces temps ci))* $/;
const PRIVE = / (?:qui (?:d autre )?(?:lit|voit|peut (?:lire|voir)|a acces)|(?:mes|ces) (?:affaires|donnees|choses|infos|secrets|notes|conversations|photos) (?:\w+ ){0,3}(?:partent|vont ou|s en vont|sont envoy\w*|envoyees?|restent|en securite|privees?|sur internet|dans le nuage)|(?:tu (?:envoies|repetes|contes|partages)|envoies tu|ca (?:part|va|s en va)) (?:\w+ ){0,4}(?:quelqu un|ailleurs|quelque part|a d autres|dehors|sur internet|dans le nuage|nulle part)|c est (?:tu )?prive|confidenti\w*|vie privee|ca (?:reste|sort) (?:tu )?(?:entre nous|prive|sur mon|dans mon|du telephone|de mon)|espionn\w*|qui (?:que )?ce soit d autre) /;
const RESEAU = / (?:sans (?:internet|reseau|wifi|le wifi|connexion)|hors ligne|en avion|(?:besoin|faut) (?:\w+ ){0,3}(?:internet|reseau|wifi)) /;
const JASER = / (?:(?:on (?:peut|pourrait)(?: tu)?|je peux(?: tu)?|veux tu|tu veux|j ai (?:le gout|envie) de|j aimerais|je (?:veux|voudrais))(?: \w+){0,3} (?:se parler|jaser|discuter|te parler|placoter)|j (?:hais|aime pas|deteste|en ai assez)(?: \w+){0,5} (?:menus?|boutons?|manuels?|modes? d emploi)) /;
const FERMEE = / (?:(?:app\w*|florilege|cell\w*|telephone)(?: \w+){0,2} (?:ferme\w*|eteint\w*|verrouille\w*)|(?:ferme\w*|eteins?|eteint)(?: \w+){0,2} (?:app\w*|florilege|telephone|cell\w*)|en arriere plan|tu m ecoutes|m ecoutes tu|quand je suis pas la) /;
const ANNULER = / (?:(?:si |quand |mettons que )(?:je |j )?(?:\w+ )?(?:change d (?:idee|avis)|regrette|(?:efface|supprime|jette|enleve)\w*(?: \w+){0,4} (?:par erreur|sans faire expres|pas la bonne)|(?:fais|fait) une (?:erreur|gaffe))|(?:peux|peut|possible|moyen|comment)(?: \w+){0,5} (?:revenir en arriere|annuler|defaire ca|le defaire)) /;
const VERIFIER = / (?:(?:comment|a quoi)(?: \w+){0,5} (?:savoir|sais|verifier|voir|reconnai\w+)(?: \w+){0,4} (?:bon|vrai|vraie|fiable|correct|faux|invente\w*|trompe\w*)|(?:dit|sorti|repondu) (?:ca )?(?:de meme|au hasard|comme ca)|vraiment (?:compte\w*|cherche|verifie)) /;
const ARRETER = / (?:(?:si|quand)(?: \w+){0,4} (?:tanne\w*|ecoeure\w*|plus le gout|veux (?:plus|arreter)|au milieu)|(?:je peux|peux tu|peut on|on peut|comment)(?: \w+){0,4} (?:arreter|stopper|interrompre)) /;
const MEILLEURE = / (?:(?:tu es|es tu) (?:la )?(?:meilleure?|plus forte|forte|bonne) (?:dans|pour|a|en)|ta (?:plus grande )?force|ton fort) /;
const NATURE = / (?:(?:tu es|es tu) (?:tu )?(?:une? )?(?:(?:vraie? )?(?:personne|humaine?)|robot|ia|intelligence|machine|programme|vivante?|quelqu un|fatiguee?)|(?:as tu|tu as) (?:\w+ )?(?:sentiments?|emotions?|conscience)|(?:dur|difficile|fatigant|forcant|plate)(?: \w+){0,3} pour toi|t ennuies) /;
const RETIENT = / (?:(?:tu|t) (?:(?:le|la|les|l|t en|te|t|m) )?(?:retiens|rappelles|souviens|oublies)|(?:retiens|oublies|souviens|rappelles) tu) /, DE_NOUS = / (?:ce que (?:moi )?(?:je|j|on)(?: \w+){0,2} (?:dis|dit|conte|raconte|ecris)|tout(?:e|es)?|(?:notre|nos) \w+|d une fois a l autre|demain|la prochaine fois) /;
const CHANGE = / (?:(?:ca|tu)(?: \w+){0,3} (?:change|touche|bouge|modifie|deplace)(?: \w+){0,2} (?:de quoi|quelque chose|a (?:mes|ma)|dans (?:ma carte|mes))) /;
const EN_CACHETTE = / (?:dans mon dos|en cachette|a mon insu|sans que je le sache) /;
const AUTRES_IA = / (?:(?:comme|que|sur|avec|a cote de|difference\w*(?: \w+){0,2}) (?:siri|google|alexa|chat ?gpt|claude|gemini|copilot|les autres (?:ia|assistants?|app\w*))) /;
const PRIX = / (?:(?:tu |t |ca |florilege )(?:\w+ )?(?:coutes?|coute)|(?:c est|es tu|tu es|est ce) (?:tu )?(?:gratuite?|payante?)|combien (?:tu |ca )?coutes?|faut (?:tu )?payer) /;
const PERDRE = / (?:(?:perds?|perdais|casse|change de|vole\w*|brise)(?: \w+){0,3} (?:telephone|cell\w*)|(?:telephone|cell\w*)(?: \w+){0,3} (?:vole|casse|brise|perdu|meurt)) /;
const SOURCE = / (?:(?:tu as|as tu) (?:\w+ )?(?:pris|trouve|vu|lu|sorti) ca ou|ou (?:est ce que )?(?:tu as|as tu) (?:\w+ )?(?:pris|trouve|vu|lu|sorti)|d ou (?:ca (?:vient|sort)|tu (?:sors|tiens|prends)|tiens tu)|comment tu (?:sais|le sais)|qui (?:te )?l a dit) /;
const REVENIR = / (?:tu (?:me )?(?:parlais|disais)(?: \w+){0,2}|ou on en etait|revenons a toi|continue de me parler de toi) /;
const RANG = / (?:la |le )?(premiere?|deuxieme|seconde?|troisieme|derniere?)(?= (?:ca |c est |a quoi |pourquoi |comment |en quoi |donne |explique|m avancer|me serv|$))/;
const PERMISSION = / pourquoi (?:\w+ ){0,3}?(?:tu (?:me )?(?:\w+ )?demandes?|faut (?:il )?(?:toujours )?que je|je dois|te faut) (?:\w+ ){0,5}?(?:oui|permission|confirm\w*|d accord|accept\w*|autoris\w*)| (?:tu (?:fais|changes?|bouges?|effaces?)|fais tu|vas tu|tu vas) (?:\w+ ){0,5}sans (?:me |mon |ma )?(?:le )?(?:demander|dire|permission|accord|avertir|oui) /;
// hors de sa carte : elle ne sait pas, et le dit
const DEHORS = / (?:courriels?|emails?|e mails?|mails?|textos?|sms|telephoner|(?:envoyer|ecrire|envoies?|ecris) (?:un |des |une )?(?:message|lettre|mot) a|appel(?:er|les|le) (?:ma|mon|mes|quelqu|un|une|le|la|du|au)|command(?:er|es) (?:une?|du|de|des|a)|achet\w*|reserv(?:er|es) |payer|musique|chanter|dessin\w*|(?:faire|creer|generer) (?:une |des )images?|sur (?:internet|google|le web|le net)|googler|les nouvelles du|l actualite|meteo|conduire|cuisiner|allumer|lumieres|facebook|instagram|la banque) /;
const NOMME = / (?:c est quoi|qu est ce que c est(?: que)?|c est qui|ca fait quoi|elles? font quoi|que font|ca (?:veut dire|mange) quoi(?: en hiver)?|quelle? histoire|cette histoire|parle(?: moi)?(?: donc)?(?: un peu)? (?:de|des)|explique(?: moi)?|a quoi (?:ca )?sert|a quoi servent|comment (?:ca )?marche(?:nt)?|dis m en plus sur|plus sur) /;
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
const GENERIQUES = new Set('avantage difference google siri alexa copilot app application faire fais fait sais peux chose choses affaire affaires truc trucs carte cartes vie flora florilege photo photos video videos note notes conversation conversations image images tiktok agenda souvenir souvenirs memoire aider aide servir sert exemple exemples question questions parler parle dire expliquer explique montrer montre vrai vraiment marche marchent capable genre utile comprendre comprends quelqu quelque telephone telephones temps idee idees interet lire voir ecouter regarder entendre bon bonne mieux envoyer envoie envoies toute toutes seule seul histoire histoires hiver moyen signe sujet sujets revient deuxieme troisieme haha continue sois honnete reflechis minutes parait laquelle lequel tanne tannee chu mange idee mode emploi monde gens autre autres chatgpt chat gpt claude gemini perplexity ia capable savoir sait permission'.split(' ').map(racine));
export function sujetPropre(dit) {
  const p = oral(bord(dit));
  let q = p; for (const x of POUVOIRS) for (let k = 0; k < 3; k++) q = q.replace(new RegExp(x.mots.source, 'g'), '  ');
  return motsDAvance(q).filter(w => !GENERIQUES.has(racine(w)) && !/^(?:pourquoi|comment|combien|quand|avancerait|servirait|pourrait)$/.test(w) && p.includes(` ${w} `));
}
const NOMMES = new Set(['filles', 'missions', 'bouquet', 'guetter']);
export function quelPouvoir(dit) {
  const p = bord(dit);
  let bon = null, long = 0;
  // un pouvoir qui a un nom à lui (« tes filles », « un bouquet ») passe avant un verbe ou une chose de tous les jours
  for (const x of POUVOIRS) for (const m of p.matchAll(new RegExp(x.mots.source, 'g'))) { const l = m[0].length + (NOMMES.has(x.nom) ? 40 : 0); if (l > long) { bon = x.nom; long = l; } }
  return bon;
}
const facon = p => FACONS.find(([, re]) => re.test(p))?.[0] || '';

export function comprendre(dit, { etat = null, ouverte = false, per = null } = {}) {
  const p = bord(dit), n = p.trim().split(' ').length;
  if (!p.trim() || n > 34) return null;
  // « 3b », après sa liste ; un numéro seul (« 3 »), seulement si elle vient de la donner
  if (etat?.vue || etat?.liste) { const l = numeros(p); if (l && (l.every(([, x]) => x) || (ouverte && etat.liste))) return { quoi: 'numero', refs: l }; }
  // elle vient de demander « ceci, ou cela ? »
  const touche = etat?.choix?.find(s => EN_MOTS[s] && plat(EN_MOTS[s]) === p.trim()); if (touche) return explique(touche, etat);
  if (ouverte && etat?.choix && n <= 7) {
    const d = etat.choix.length - 1, k = / (?:premiere?|oui|ouais|un|1) /.test(p) ? 0 : / (?:deuxieme|seconde?|deux|2) /.test(p) ? 1 : / (?:troisieme|trois|3|derniere?) /.test(p) ? d : -1;
    if (k >= 0 && k <= d) return explique(etat.choix[k], etat);
  }
  // « Si tu me demandais plutôt…, dis “je parle de toi” »
  if (etat?.choix && n <= 9 && / (?:parl\w+ de toi|de toi que je|toi que je parl\w+) /.test(p)) return explique(etat.choix[0], etat);
  if (/ mange quoi en hiver /.test(p)) per = null;   // « ça mange quoi en hiver ? » ne parle pas de l'hiver
  const o = oral(p), a = re => re.test(p) || re.test(o), x = quelPouvoir(dit), propre = per ? ['période'] : sujetPropre(dit), ordre = ORDRE_DONNE.test(p) || ORDRE_DONNE.test(o);
  const long = ['missions', 'filles'].includes(x || (ouverte && etat?.dernier));
  if (!ordre && !per && (x === 'filles' || (ouverte && etat?.dernier === 'filles' && !/ (?:mes|dit|parle|note|carte|avec|une?|dans) /.test(p))) && / (?:laquelle|lesquelles|chacune|leurs? noms?|s appellent|les (?:six|sept)|c est qui) /.test(p)) return { quoi: 'sesFilles' };
  if (a(LIMITES)) return { quoi: 'limites' };
  if (a(EN_CACHETTE) && / (?:tu|t|te) /.test(p) || (a(PERMISSION) && !/ pourquoi /.test(p))) return { quoi: 'dos' };
  if (a(PERMISSION)) return { quoi: 'oui' };
  if (!ordre) {
    if (a(FERMEE) && !per) return { quoi: 'fermee' };
    if (a(ANNULER) && !per) return { quoi: 'annuler' };
    if (long && a(ARRETER)) return { quoi: 'arreter' };
    if (a(MEILLEURE)) return { quoi: 'meilleure' };
    if (a(NATURE)) return { quoi: 'nature' };
    if (a(AUTRES_IA) && / (?:tu|t|toi|te) /.test(p) && propre.length < 2 && !/ (?:mes|ma|mon) (?!telephone )\w+ /.test(p)) return { quoi: 'autresIA' };
    if (a(PRIX) && propre.length < 2 && / (?:tu|t|toi|florilege|c est tu gratuit\w*|c est gratuit\w*) /.test(p)) return { quoi: 'prix' };
    if (a(PERDRE) && !per && (/ (?:tu|t|toi|carte|tout|florilege) /.test(p) || ouverte)) return { quoi: 'perdre' };
    if (a(RETIENT) && a(DE_NOUS) && !per) return { quoi: 'retient' };
    if (a(CHANGE) && !per) return { quoi: 'change' };
    if (a(SOURCE) && propre.length < 2) return { quoi: 'source' };
    if (a(VERIFIER) && propre.length < 2) return { quoi: 'verifier' };
    if (a(JASER) && !propre.filter(w => !/^(?:menus?|boutons?|manuels?|hais|fouiller|deteste)$/.test(w)).length) return { quoi: 'jaser' };
  }
  if (a(PRIVE)) return { quoi: 'prive' };
  if (a(ERREURS) && !per) return { quoi: 'erreurs' };
  if (a(PERDU) && !propre.length) return { quoi: 'perdu' };
  if (a(QUI)) return { quoi: 'qui' };
  // « un exemple avec mes affaires à moi » : le même pouvoir, essayé sur sa carte
  if (ouverte && !per && / exemples? /.test(p) && / (?:mes (?:\w+ )?(?:affaires|notes|choses|cartes|photos)|ma (?:carte|vie)|a moi) /.test(p)) return { quoi: 'mien', pouvoir: etat?.dernier || '' };
  const f = facon(p) || facon(o), rang = ouverte && etat?.liste && !propre.length && p.match(RANG)?.[1];
  if (rang) return { quoi: 'numero', refs: [[/^prem/.test(rang) ? 1 : /^tro/.test(rang) ? 3 : /^der/.test(rang) ? 8 : 2, '']] };
  if (a(NOUVEAU)) return { quoi: 'nouveau' };
  if (a(TOUR)) return x && !per && / avec | pour /.test(p) ? { quoi: 'pouvoir', pouvoir: x } : { quoi: 'tour' };
  if (ouverte && !ordre && DEHORS.test(p) && n <= 14 && propre.length <= 2 && !/ (?:mes|ma|mon|j ai|j avais|je|m avait\w*) /.test(p)) return { quoi: 'horsDePortee' };
  if (DEHORS.test(p) && SAIT.test(p) && n <= 18 && !/ (?:j avais|j ai voulu|m avait\w*|on me) /.test(p) && !/ (?:retrouv\w*|cherch\w*|ou est|dans ma carte|garde\w*|note\w*) /.test(p)) return { quoi: 'horsDePortee' };
  if (RESEAU.test(p) && (SAIT.test(p) || ouverte || / (?:tu|ca|florilege|flora) (?:\w+ )?(?:marche\w*|fonctionne\w*) /.test(p))) return { quoi: 'reseau' };
  // un de ses pouvoirs, nommé : « c'est quoi tes filles ? », « sais-tu lire mes conversations ? »
  // « est-ce que tu peux retrouver ma dernière conversation ? » en est une vraie, de demande
  const precise = / (?:ma|mon|cette|cet|ce|la derniere?|le dernier|celle|celui) (?!carte |agenda |vie |ecran |telephone |place |tete |passe |temps |genre |que |qui |qu |moment )\w+ /.test(p) && !ouverte;
  const nommee = x && !propre.length && !precise && !/ (?:mes|ma|mon) (?:filles?|missions?|soeurs?) /.test(p);
  if (nommee && / (?:marche(?:nt)?|marche tu|fonctionn\w*|au point|sont pretes?) /.test(p) && !/ comment /.test(p)) return { quoi: 'marche', pouvoir: x };
  // « comment je fais pour relier deux cartes ? » : la fiche du guide, plus précise ; la conversation reprend après (suivreFiche)
  if (nommee && (f === 'demander' || LA_FICHE.test(p)) && !/ (?:tes|toi|te|t|tu) /.test(p)) return null;
  if (nommee && (a(NOMME) || (f && f !== 'demander' && !ordre && !/ (?:mes|ma|mon) (?!carte |affaires |photos |notes |videos |conversations )\w+ /.test(p)) || (CAPABLE.test(p)) || (ouverte && !ordre && !/ (?:a|sur) (?:l|mon) ecran /.test(p) && (n <= 12 || SAIT.test(p))) || (f && / (?:tes|toi|tu|te|ton|ta) /.test(p)))) return { quoi: 'pouvoir', pouvoir: x, facon: f };
  if (a(REVENIR) && etat?.fin) return { quoi: 'encore' };
  if (!ouverte) return null;
  // ── la suite d'une conversation sur elle ──
  if (ENCORE.test(p) || ENCORE.test(o)) return { quoi: 'encore' };
  if (BOF.test(p)) return { quoi: 'bof' };
  if (VAS.test(p)) return { quoi: 'encore' };   // « ok, vas-y », et rien n'était proposé : la suite
  if (propre.length) return null;
  if (MARCHE.test(p)) return (etat?.dits[etat.dernier] || []).some(f => ORDRE.includes(f)) ? { quoi: 'marche', pouvoir: etat.dernier } : { quoi: 'erreurs' };
  if (f && n <= 16) return { quoi: 'pouvoir', pouvoir: etat?.dernier || '', facon: f };
  return null;
}

// Les règles n'ont pas suffi. S'adresse-t-on à elle ? « tu », « toi », sans ordre donné, sans date, ou la suite d'une
// conversation sur elle.
const RAPPEL = / (?:(?:te|t en) (?:souviens|rappelles) tu|tu te (?:souviens|rappelles)|te rappelles tu|(?:peux|pourrais|veux|sais|saurais) tu (?:me |m |nous )?(?:le |la |les |en )?(?:retrouv|cherch|dire|montr|racont|resum|rassembl|rapproch|amen|emmen|trouv|relire|lire|rappel|regard|sort|efface|enlev|ecri|not|gard|met|ajout|reli|fai|aid|expliqu|chang)\w*|(?:as|aurais) tu (?:\w+ )?(?:quelque chose|de quoi|une? |des |mes |ma |mon )|(?:tu|t) (?:as|es|aurais) (?:\w+ )?(?:garde|note|vu passer|trouve|une? (?:note|photo|video|carte))) /;
export function peutEtreDElle(dit, { ouverte = false, per = null, sansTu = false } = {}) {
  const p = bord(dit), o = oral(p), n = p.trim().split(' ').length;
  if (per || n > 34 || ORDRE_DONNE.test(p) || ORDRE_DONNE.test(o)) return false;
  if (RAPPEL.test(p) && !ouverte) return false;
  // « faut-tu », « c'est-tu », « j'ai-tu » : ce « tu »-là n'est personne
  const q = p.replace(/ ((?:faut|fallait|j \w+|c est|c etait|(?:ca|il|elle|on|je|ils) (?:\w+ )?\w+)) tu /g, ' $1 ');
  return ouverte || sansTu || / (?:tu|t|toi|te|tes|ton|ta) /.test(q);
}
// L'oreille (flora-oreille.js) : ce que les règles n'ont pas reconnu. { sens, sujet, sur } : sur vaut 'oui' quand c'est net,
// 'peut-être' dans le doute (elle cherche alors dans la carte, et demande si on parlait d'elle quand elle n'y trouve rien) ;
// null quand on parle d'autre chose. La petite IA du téléphone ne sait pas trancher (mesuré : elle répond toujours la même
// lettre), d'où ces seuils, choisis avec outils/oreille/mesurer.mjs.
const COMMENT_FAIRE = /^ (?:(?:pis|et|ok|bon|la) )*(?:comment|ou) (?:est ce )?(?:que |qu )?(?:je|j|on) /, LA_FICHE = /^ (?:(?:pis|et|ok|bon|la) )*comment (?:(?!savoir )\w+(?:er|ir|re) |marchent? l)/;
export const RELANCES = new Set(['encore', 'sert', 'vrai', 'demander', 'bof', 'vasy']);
export function parOreille(dit, { etat = null, ouverte = false, per = null, tournures = [] } = {}) {
  const su = dejaExpliquee(dit, tournures); if (su) return { sens: enSens(su, '', etat), sujet: su, choix: [su], sur: 'oui' };
  let l = entendre(dit).filter(([s, x]) => x > 0 && (ouverte || !RELANCES.has(s)));
  const tout = l.reduce((s, x) => s + x[1], 0), carte = (l.find(x => x[0] === 'carte')?.[1] || 0) / (tout || 1);
  l = l.filter(x => x[0] !== 'carte'); if (!l.length) return null;
  // sans « tu » (« on peut-tu juste jaser », « c'est-tu payant »), il faut qu'elle soit bien plus sûre
  const tu = peutEtreDElle(dit, { ouverte });
  if (carte > (tu ? 0.55 : 0.3) || !(tu || peutEtreDElle(dit, { sansTu: true }))) return null;
  const reste = tout * (1 - carte), [[premier, a], [, b] = [, 0]] = l, net = a / reste;
  const f = facon(bord(dit)) || facon(oral(bord(dit))), choix = l.slice(0, 3).filter(([s, x]) => EN_MOTS[s] && x > a / 3).map(x => x[0]);
  // elle venait de demander « ceci, ou cela ? », et on répond avec d'autres mots
  const parmi = ouverte && etat?.choix && l.find(x => etat.choix.includes(x[0]) && x[1] >= a / 2);
  if (parmi) return { sens: explique(parmi[0], etat), sujet: parmi[0], choix: [parmi[0]], sur: 'oui' };
  // net : elle répond. Sinon elle demande (« Tu me demandes ceci, cela, ou… ? ») ; trop vague : elle le dit
  const sens = net >= 0.4 || a > 2.2 * b ? enSens(premier, f, etat) : net >= 0.12 && choix.length > 1 ? { quoi: 'preciser', choix, dit } : { quoi: 'flou' };
  // une phrase qui ne s'adresse pas à elle (« ça me pèse, tout ce fouillis ») ne lui vaut pas une question
  // et « comment je fais une sauvegarde ? » veut la fiche du guide, sauf si c'est net au milieu d'une conversation sur elle
  const vague = /^(?:preciser|flou)$/.test(sens.quoi), sure = !per && !LA_FICHE.test(bord(dit)) && !(COMMENT_FAIRE.test(bord(dit)) && (vague || !ouverte)) && (tu ? carte < (ouverte ? 0.4 : 0.22) : carte < 0.08 && !vague);
  return { sens, sujet: premier, choix, sur: sure ? 'oui' : 'peut-être' };
}
// on vient de lui dire ce que voulait dire une phrase : elle répond, et la retient
const explique = (sujet, etat) => ({ ...enSens(sujet, '', etat), ...(etat.choixDit ? { appris: [sujet, etat.choixDit] } : {}) });
// elle a cherché dans la carte et n'a rien trouvé : peut-être lui parlait-on d'elle
export const siCEtaitElle = o => EN_MOTS[o.sujet] ? `Si tu me demandais plutôt ${EN_MOTS[o.sujet]}, dis « je parle de toi ».` : '';
export const enDoute = (etat, o, dit) => ({ ...etat, choix: [o.sujet], choixDit: dit });
// « ce que je sais faire, si ça coûte quelque chose, ou si je me trompe »
// et les mêmes, à toucher sous sa question (« Les réponses à toucher »)
export const aToucher = r => (r.etat.choix || []).map(s => EN_MOTS[s][0].toUpperCase() + EN_MOTS[s].slice(1));
export const enChoix = l => `${l.slice(0, -1).map(s => EN_MOTS[s]).join(', ')}, ou ${EN_MOTS[l.at(-1)]}`;
// un sujet de l'oreille, comme les règles l'auraient dit
export function enSens(sujet, f = '', etat = null) {
  if (lePouvoir(sujet)) return { quoi: 'pouvoir', pouvoir: sujet, facon: f };
  if (sujet === 'marche') return { quoi: 'pourVrai' };
  if (sujet === 'vasy') return { quoi: 'encore' };
  if (['sert', 'vrai', 'demander'].includes(sujet)) return { quoi: 'pouvoir', pouvoir: etat?.dernier || '', facon: sujet };
  return { quoi: sujet };
}


// ── un sujet de sa carte, pour essayer : un mot qui revient, celui qu'elle regarde d'abord ──
const BANALS = new Set('trois quatre cinq sept huit neuf quinze vingt trente cent mille heure heures minute minutes seconde secondes janvier fevrier mars avril juin juillet aout septembre octobre novembre decembre lundi mardi mercredi jeudi vendredi samedi dimanche tiktok video videos photo photos image images conversation note notes rendez question reponse comment pourquoi quand avec dans pour sans jour jours matin soir semaine annee premier premiere dernier derniere nouveau nouvelle petit petite grand grande faire fait faut avoir etre deja entre apres avant depuis pendant session sessions claude chatgpt gemini perplexity youtube partage lien liens vraiment idee idees chose choses encore toujours'.split(' '));
export function sujetDeLaCarte(scene, regard = null) {
  let l = [];
  // des centaines de vidéos sans légende, partagées à la file, ne cachent pas ce que la personne écrit
  try { l = (scene?.dernieres?.({ max: 1500 }) || []).filter(c => c.titre && !/^(?:vidéo|photo)$/.test(c.titre)).slice(0, 220); } catch (_) { return ''; }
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
export function repliquer(sens, etat0 = {}, { sujet = '', local = false, couleurs = {}, fiches = {}, essayer = true, sansIA = false, ouverte = false, maintenant = Date.now() } = {}) {
  const etat = { ...NEUF, ...etat0, dits: { ...(etat0.dits || {}) }, essai: '', choix: null, choixDit: '' };
  // la même question deux fois de suite : pas la même réponse
  const fini = t0 => { if (ouverte && marque(t0) === etat0.fin) t0 = SUR_ELLE[`${sens.quoi}Encore`] || SUR_ELLE.dejaDit; const dire = sansIA && !etat.sansIA; if (dire) etat.sansIA = true; const texte = dire ? `${t0} ${SUR_ELLE.sansIA}` : t0; return { texte, essai: etat.essai, etat: { ...etat, fin: marque(texte) } }; };
  const deja = (nom, f) => (etat.dits[nom] || []).includes(f), noter = (nom, f) => { if (!deja(nom, f)) etat.dits[nom] = [...(etat.dits[nom] || []), f]; };
  // proposer d'essayer, une fois par pouvoir, avec un sujet de sa carte
  const offre = nom => {
    const x = lePouvoir(nom);
    if (!essayer || !x?.offre || deja(nom, 'offre') || (/\{sujet\}/.test(x.offre + x.essai) && !sujet)) return '';
    noter(nom, 'offre'); if (x.essai) etat.essai = avecSujet(x.essai, sujet);
    return ' ' + avecSujet(x.offre, sujet);
  };
  // sa mémoire de la conversation garde le début : la liste entière ne repart pas à l'IA à chaque phrase
  // et la redemander la redonne, au complet, autant de fois qu'on veut
  const long = (texte, memoire) => { if (sansIA && !etat.sansIA) { etat.sansIA = true; texte += `\n\n${SUR_ELLE.sansIA}`; } return { texte, memoire, essai: etat.essai, etat: { ...etat, fin: marque(memoire) } }; };
  etat.liste = sens.quoi === 'encore' && !!etat.liste;
  switch (sens.quoi) {
    case 'encore': if (etat.liste) return fini(APRES_LA_LISTE);   // et sinon, la voici
    case 'tour': {
      const l = laListe({ couleurs, vue: etat.vue, maintenant }); Object.assign(etat, { liste: true, vue: l.vue });
      return long(l.texte, `${l.texte.split('\n')[0]} (Flora a donné la liste complète et numérotée de ce qu'elle sait faire.)`);
    }
    case 'numero': {
      const o = ouvrir(sens.refs, { couleurs, fiches, debut: debutDeFiche }); etat.liste = true; if (o.pouvoir) etat.dernier = o.pouvoir;
      return long(o.texte + (o.pouvoir ? offre(o.pouvoir).replace(/^ /, '\n\n') : ''), court(o.texte.replace(/\*\*/g, ''), 400));
    }
    case 'nouveau': {
      const ch = changements(etat.vue, couleurs, maintenant); if (!etat.vue) { etat.dernier = 'visites'; return fini(SUR_ELLE.nouveau); }
      const jour = new Date(ch.depuis || etat.vue.quand).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long' }); etat.vue = ch.vue;
      return fini(ch.neuf.length ? `Depuis ma liste du ${jour} : ${ch.neuf.join(' ; ')}. Dis « qu'est-ce que tu sais faire ? », et je te redonne tout.` : `Rien n'a changé depuis ma liste du ${jour}. Elle est toujours complète.`);
    }
    case 'bof': { let o = ''; for (const x of POUVOIRS) if (x.essai && (o = offre(x.nom))) { etat.dernier = x.nom; break; } return fini(SUR_ELLE.laisse + (o || ' ' + APRES_BOF)); }
    case 'qui': etat.dernier = 'retrouver'; return fini(SUR_ELLE.qui + offre('retrouver'));
    case 'perdu': etat.dernier = 'retrouver'; return fini(SUR_ELLE.perdu + (offre('rapprocher') || offre('retrouver') || offre('promener')));
    case 'erreurs': return fini(local ? SUR_ELLE.erreursLocale : SUR_ELLE.erreurs);
    case 'prive': return fini(local ? SUR_ELLE.priveLocale : SUR_ELLE.priveEnLigne);
    case 'reseau': return fini(local ? SUR_ELLE.reseauLocale : SUR_ELLE.reseauEnLigne);
    case 'preciser': etat.choix = sens.choix; etat.choixDit = sens.dit || ''; return fini(`Je veux être sûre de bien comprendre. Tu me demandes ${enChoix(sens.choix)} ?`);
    case 'flou': { const n = etat.flou || 0; etat.flou = n + 1; return fini(n % 2 ? SUR_ELLE.flouEncore : SUR_ELLE.flou); }
    case 'source': return fini(sens.carte ? SUR_ELLE.source.replace('{carte}', sens.carte) : SUR_ELLE.sansSource);
    case 'limites': case 'horsDePortee': case 'oui': case 'voisTout': case 'corrige': case 'ensemble': case 'classer': case 'faireVenir': case 'voitPhotos': case 'pourVrai': case 'cava': case 'sesFilles': case 'dos': case 'jaser': case 'fermee': case 'annuler': case 'verifier': case 'arreter': case 'meilleure': case 'nature': case 'retient': case 'change': case 'autresIA': case 'prix': case 'perdre': return fini(SUR_ELLE[sens.quoi]);
  }
  const nom = sens.pouvoir || etat.dernier || 'retrouver', x = lePouvoir(nom);
  etat.dernier = nom;
  if (sens.quoi === 'mien' && x.essai && (sujet || !/\{sujet\}/.test(x.essai)) && essayer) { noter(nom, 'offre'); etat.essai = avecSujet(x.essai, sujet); return fini(`${sujet && /\{sujet\}/.test(x.essai) ? `Il y a « ${sujet} » qui revient dans ta carte. ` : ''}${avecSujet(x.offre, sujet)}`); }
  if (sens.quoi === 'mien') sens = { ...sens, facon: 'vrai' };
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
  const e = lire(stock), avec = String(dit).trim().match(/^(?:(?:ok|bon|pis|oui|alors|ben|bin|cool)[ ,]+)*(?:essaie|essaye|fais|montre)(?:[- ](?:le|la|les|moi|ça|ca|donc))* (?:avec|sur|pour) (.{2,120})$/i), x = avec && lePouvoir(e.dernier);
  if (x && (x.nom === 'relier' || /\{sujet\}/.test(x.essai))) { garder({ ...e, essai: '' }, stock); return (x.nom === 'relier' ? `relie ${avec[1]}` : x.essai.replace('{sujet}', avec[1])).replace(/ de le /g, ' du ').replace(/ de les /g, ' des '); }
  // « qu'est-ce que tu sais sur mon levain, toi ? » : ce que la carte en dit
  const sur = String(dit).trim().match(/^(?:(?:ok|bon|pis|et|alors|flora)[ ,]+)*(?:qu['’]est[- ]ce que tu sais|que sais[- ]tu|tu sais quoi|c['’]est quoi que tu sais)(?: donc)? (?:sur|de|d['’]|à propos de) ?((?:mon|ma|mes|le|la|les|l['’]|notre|nos) ?[^?!.,]{2,80}?)(?:,? toi)?\s*[?!.]*$/i);
  if (sur) return `qu'est-ce que j'ai sur ${sur[1]} ?`;
  if (!e.essai) return '';
  garder({ ...e, essai: '' }, stock);
  return VAS.test(bord(dit)) ? e.essai : '';
}

// Ce qui se répond avec les mots écrits, même en ligne : la question la plus simple mérite une réponse vraie, qui avance
// d'une fois à l'autre et dont l'essai marche. Le reste de la conversation est à l'IA, avec pourIA.
export const ECRITES = new Set(['tour', 'numero', 'encore', 'bof', 'mien', 'nouveau', 'limites', 'voitPhotos']);
const dejaDits = etat => { const l = Object.keys(etat?.dits || {}).map(n => lePouvoir(n)?.titre).filter(Boolean); return l.length ? ` Tu lui as déjà parlé de : ${l.join(', ')} ; n'y reviens que si on te le demande.` : ''; };
// Pour l'IA en ligne : de quoi parler d'elle avec ses mots.
// etat : ce qu'elle a déjà dit d'elle, pour ne pas le redire (Perig, 27 déc. 2026 : « elle me répond toujours la même
// chose »). Un essai proposé doit pouvoir se faire : elle ne propose que ceux-là, jamais une vidéo, qu'elle ne voit pas.
export const pourIA = ({ sujet = '', sens = null, etat = null, local = false } = {}) => { const la = sens && SUR_ELLE[sens.quoi === 'prive' ? (local ? 'priveLocale' : 'priveEnLigne') : sens.quoi === 'reseau' ? (local ? 'reseauLocale' : 'reseauEnLigne') : sens.quoi], x = sens?.pouvoir && lePouvoir(sens.pouvoir); return `La personne te parle de toi. Discute avec elle, comme quelqu'un : deux à quatre phrases, pas de liste, pas de titre, une chose ou deux à la fois. Ne la renvoie ni à un guide, ni à un menu, ni au mode essais. Pars de ce qu'elle dit et de ce qu'elle regarde ${sujet ? ` (un sujet qui revient dans sa carte : « ${sujet} »)` : ''}. Ne t'attribue rien qui ne soit pas écrit ici. Tu ne vois pas et n'entends pas les vidéos : d'un TikTok, tu n'as que la légende ; ne propose jamais d'en résumer une ni d'en montrer une en exemple.${dejaDits(etat)} Si tu proposes un essai, un seul, pris dans cette liste, avec ses mots : ${POUVOIRS.filter(p => p.essai && (sujet || !/\{sujet\}/.test(p.essai))).map(p => `« ${p.essai.replace('{sujet}', sujet)} »`).join(', ')}.\n\nTout ce que tu sais faire, au complet (à « qu'est-ce que tu sais faire ? », Florilège donne lui-même cette liste) :\n${inventaire()}\n\nTes limites : ${SUR_ELLE.limites} ${SUR_ELLE.erreurs}${typeof la === 'string' ? `\n\nSur ce qu'elle demande, voici ce qui est vrai : ${la}` : x ? `\n\nSur ce qu'elle demande, voici ce qui est vrai : ${x.quoi} ${x.vrai} ${x.sert}` : ''}`; };
