// Les fiches des fonctions de Flora (la forme et la logique : flora-fonctions.js).
//
// Une fonction nouvelle au manuel : lui donner sa fiche ici, ou dire dans test_flora_fonctions.mjs
// pourquoi elle n'a rien à suivre. L'essai refuse une fonction oubliée, une fiche sans état ni
// raison, et une commande prise avant l'IA qui ne dit pas ce qui en reste dans la conversation.
//
// deLaCarte : seule la carte ouverte sait où ça en est ; elle complète la fiche (florilege.js,
// brancherFonctions), et ce qu'elle a vu est gardé pour la bulle.

import { declarer, noterEtats } from './flora-fonctions.js?v=20261229-2';
import * as doi from './doi.js?v=20261226-2';
import * as corbeille from './corbeille.js?v=20261211-0231';
import * as liens from './liens.js?v=20261222-1';
import * as bouquet from './bouquet.js?v=20261214-1600';
import * as jardins from './jardins.js?v=2';
import * as filles from './flora-filles.js?v=20261229-6';
import * as missions from './flora-mission.js?v=20261229-6';
import * as veilles from './flora-veilles.js?v=20261229-6';
import * as iaLocale from './flora-ia-locale.js?v=20261225-1';
import * as pieces from './flora-pieces.js?v=20261229-1';
import * as visiteuse from './flora-visiteuse.js?v=20261229-6';
import { doutesARevoir } from './correction.js?v=20261226-2';

const stock = () => globalThis.localStorage;
export const nb = n => Number(n || 0).toLocaleString('fr-CA');
export const pl = (n, un, des = un + 's') => `${nb(n)} ${n > 1 ? des : un}`;
export const jour = t => new Intl.DateTimeFormat('fr-CA', { day: 'numeric', month: 'long', year: new Date(t).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }).format(t);
const court = (t, n = 60) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
const titres = (l, n = 3) => l.slice(0, n).map(x => `« ${court(x)} »`).join(', ');

// ── ce qui se suit ───────────────────────────────────────────────────────────
declarer({
  nom: 'doi', repondMieux: true, question: 'Où en sont les DOI ?', titre: 'Des DOI à coller un à un', quoi: 'ta réserve de DOI à coller',
  forts: ['dois?', 'site des articles', 'je les collais?', 'references? (?:doi|scientifiques?)', 'identifiants? (?:de )?(?:publications?|articles?)', 'numeros? d articles?', 'coller? de ma liste', 'colle\\w* (?:des|mes|les) (?:numeros|references|identifiants)'],
  faibles: ['references?', 'identifiants?', 'publications?', 'coller', 'colles?'],
  etat: () => { const r = doi.geste('etat'); return r ? { dit: doi.direEtat(r), ia: doi.pourIA(r) } : null; },
  phrase: 'où en sont les DOI', bouton: 'Voir les DOI', memoire: 'etat',
});
declarer({
  nom: 'corbeille', question: 'Qu\'est-ce qu\'il y a dans la corbeille ?', titre: 'Effacer, la corbeille', quoi: 'la corbeille, les cartes qu\'elle a jetées',
  forts: ['corbeille', 'poubelle', 'vidanges?', 'dechets', 'flush\\w+', '(?:cartes?|notes?|affaires|choses) (?:que )?(?:j ai )?(?:jetee?s?|effacee?s?|supprimee?s?|crissees?)', '(?:que |qu )?j ai (?:jetee?s?|effacee?s?|supprimee?s?)', 'ai jetes?'],
  faibles: ['jetee?s?', 'effacee?s?', 'supprimee?s?'],
  etat: () => {
    const l = corbeille.lire(), d = [...l].sort((a, b) => (b.quand || 0) - (a.quand || 0));
    return l.length ? { dit: `${pl(l.length, 'carte')} dans ta corbeille. ${l.length > 1 ? 'Les dernières' : 'C\'est'} : ${titres(d.map(x => x.titre))}. Rien n'est perdu tant qu'elle n'est pas vidée.`, ia: `${pl(l.length, 'carte')} dans la corbeille.` } : 'Ta corbeille est vide.';
  },
  phrase: 'la corbeille', bouton: 'Ouvrir la corbeille', memoire: 'etat',
});
declarer({
  nom: 'liens', question: 'Combien de liens j\'ai faits ?', titre: ['Voir tous les liens', 'Lier deux cartes', 'Voir les liens'], quoi: 'les liens qu\'elle a faits entre ses cartes',
  forts: ['(?:tous |les |mes |tes |ces )?liens (?:entre|que j ai|faits|dans|de ma carte)', 'cartes (?:reliees|liees|attachees)', '(?:reliees?|liees?|attachees?) (?:ensemble|une? avec l autre|entre elles)', 'connexions? (?:entre|que)', 'attache\\w* (?:\\w+ ){0,3}(?:cartes|fiches|notes)', 'fiches une avec l autre', 'tous les liens', 'toutes les connexions', 'chaque connexion', 'de liens'],
  faibles: ['liens?', 'connexions?', 'ponts?', 'rapprochements?', 'relie\\w*', 'attache\\w*', 'ficelles?', 'fils'],
  etat: () => {
    const l = liens.lireGardes(stock());
    if (!l.length) return 'Tu n\'as encore lié aucune carte.';
    const d = Math.max(...l.map(x => x.quand || 0)), c = new Set(l.flatMap(x => [x.a, x.b])).size;
    return `${pl(l.length, 'lien')} entre ${pl(c, 'carte')}${d ? `, le dernier fait le ${jour(d)}` : ''}.`;
  },
  phrase: 'montre tous les liens', bouton: 'Les montrer tous, d\'un coup', memoire: 'mots',
});
declarer({
  nom: 'sauvegarde', question: 'De quand date ma sauvegarde ?', titre: 'La sauvegarde', quoi: 'la sauvegarde de tout Florilège hors de l\'application',
  forts: ['sauvegarde\\w*', 'back ?up', 'copie (?:de surete|de tout|de secours|de mes affaires)', 'a l abri', 'un double de (?:mes|tout)', 'si tout (?:saute|plante|brise|casse)', '(?:en )?(?:surete|securite)'], faibles: ['copie', 'sauves?', 'si je perds mon telephone'],
  etat: () => {
    const p = globalThis.window?.Florilege, t = Number(stock()?.getItem('florilege-sauvegarde-faite')) || 0;
    if (p?.dossierChoisi && !p.dossierChoisi()) return 'Rien n\'est sauvegardé hors de l\'application : il faut choisir un dossier, dans ⋯ › Outils › Sauvegarde.';
    return t ? `La dernière sauvegarde date du ${jour(t)}, ${new Intl.DateTimeFormat('fr-CA', { hour: 'numeric', minute: '2-digit' }).format(t)}. J'en refais une chaque fois que tu sors de Florilège.`
      : p?.dossierChoisi ? 'Le dossier de sauvegarde est choisi. J\'en fais une chaque fois que tu sors de Florilège ; je n\'ai pas encore l\'heure de la dernière.' : null;
  },
  sansGeste: 'choisir le dossier se fait dans une fenêtre du téléphone, ouverte par le bouton d\'Outils', memoire: 'etat',
});
declarer({
  nom: 'filles', repondMieux: true, question: 'Où en sont tes filles ?', titre: 'Les filles de Flora', quoi: 'tes filles, envoyées dans sa carte',
  forts: ['tes (?:petites )?(?:filles?|aides?|assistantes?|ouvrieres)', '(?:la|les) (?:petite|fille|filles|relieuse|glaneuse|desherbeuse|lectrice|marcheuse) (?:que|qu)', '(?:relieuse|glaneuse|desherbeuse|lectrice|marcheuse)', 'filles? (?:est|sont) (?:tu )?(?:partie|revenue|rentree)\\w*'], faibles: ['filles?', 'deleguee?', 'aides', 'assistantes?', 'envoyee?s? (?:fouiller|travailler)'],
  etat: () => {
    const l = filles.lire(stock()).filles;
    if (!l.length) return 'Aucune de mes filles n\'est partie. Dis-moi quoi leur confier : des liens à trouver, des doubles, tout un sujet à lire.';
    const la = f => filles.la(f.metier), dehors = l.filter(filles.vivante), avoir = l.filter(f => filles.aVoir(f).length), der = l.at(-1);
    const quoi = f => `${la(f)[0].toUpperCase()}${la(f).slice(1)}${f.sujet ? ` (« ${court(f.sujet, 40)} »)` : ''}`;
    return [dehors.length ? dehors.map(f => `${quoi(f)} : ${filles.ouEnEst(f)}`).join('\n') : `Aucune n'est dehors en ce moment. La dernière partie : ${quoi(der).toLowerCase()}. ${filles.ouEnEst(der)}`,
      avoir.length ? `${pl(avoir.reduce((n, f) => n + filles.aVoir(f).length, 0), 'trouvaille')} à regarder.` : ''].filter(Boolean).join('\n');
  },
  phrase: 'tes filles', bouton: 'Voir mes filles', memoire: 'etat',
});
declarer({
  nom: 'visites', repondMieux: true, question: 'Où en sont tes visites du passé ?', titre: 'Une visite du passé', quoi: 'les visites du passé, une ancienne conversation qui revient',
  // jamais « la visite » toute seule : c'est celle du guide (« on refait la visite »)
  forts: ['visites? du passe', '(?:ta|tes|ces|les) visites(?! (?:de |d |chez |a |au |aux ))', 'ta (?:derniere )?visite', 'visiteuse', 'visites? (?:du jour|que tu (?:m )?(?:as|a) \\w+)'], faibles: [],
  etat: () => {
    if (!pieces.allumee('elan', { stock: stock() })) return 'Les visites du passé sont arrêtées. Dis « reprends les visites », et elles reviennent.';
    const l = filles.lire(stock()).filles.filter(f => f.metier === 'visiteuse'), n = l.reduce((s, f) => s + filles.aVoir(f).length, 0), t = visiteuse.lire(stock()).visite;
    return [n ? `${pl(n, 'visite')} t'attend${n > 1 ? 'ent' : ''}, dans mes nouvelles ou plus haut dans le fil.` : '', t ? `La dernière que j'ai laissée de moi-même : le ${jour(t)}.` : n ? '' : 'Aucune visite pour l\'instant. J\'en laisse une par jour au plus, et seulement si un passage de ton passé répond vraiment à ce que tu vis.'].filter(Boolean).join(' ');
  },
  phrase: 'qu\'est-ce que le passé en dit', bouton: 'Demander une visite', memoire: 'etat',
});
declarer({
  nom: 'missions', repondMieux: true, question: 'Où en sont tes missions ?', titre: 'Les missions de Flora', quoi: 'tes missions, les longs travaux que tu mènes',
  forts: ['(?:ta|tes) missions?', '(?:gros|long) travail', '(?:le|mon|ton) (?:dossier|bilan)(?: que tu)?', '(?:la|ma|ta) chronologie', 'tu (?:prepar|mont|mijot|fabriqu)\\w+', 'travail (?:que je t ai|de fond)'], faibles: ['missions?', 'dossier', 'bilan', 'chronologie', 'travail'],
  etat: () => {
    const l = missions.lire(stock());
    if (!l.length) return 'Je n\'ai aucune mission en cours. Demande-moi un dossier, un bilan ou une chronologie, et j\'en commence une.';
    const v = l.filter(missions.vivante), m = v[0] || l.at(-1), nom = m.titre || m.sujet || m.recette;
    const ou = m.etat === 'finie' ? `finie. Le résultat est dans tes missions.` : missions.ouEnEst(m);
    return `${v.length > 1 ? `${v.length} missions en cours. ` : ''}« ${court(nom)} » : ${ou}`;
  },
  phrase: 'tes missions', bouton: 'Voir les missions', memoire: 'etat',
});
declarer({
  nom: 'veilles', repondMieux: true, question: 'Qu\'est-ce que tu guettes ?', titre: 'Ce que Flora guette', quoi: 'ce que tu guettes pour elle',
  forts: ['guett\\w+', 'ton guet', 'guet', 'surveill\\w+', '(?:l )?oeil (?:sur|ouvert)', 'veilles que', 'tes veilles', 'aux aguets', 'a l affut', 'tu watche\\w*', 'tu attends'], faibles: ['veilles?', 't attends', 'l oeil'],
  etat: () => {
    const l = veilles.lire(stock()).veilles;
    return l.length ? `Je guette ${pl(l.length, 'chose')} pour toi :\n${l.map(v => `- ${veilles.enMots(v)}${v.derniere ? ` (la dernière fois, le ${jour(v.derniere)})` : ''}`).join('\n')}` : 'Je ne guette rien pour l\'instant. Dis-moi « préviens-moi quand je reparle de… », et je le ferai.';
  },
  phrase: 'qu\'est-ce que tu guettes', bouton: 'Voir ce que je guette', memoire: 'etat',
});
declarer({
  nom: 'doutes', question: 'Combien de mots douteux à revoir ?', titre: 'La correction de ce que tu dictes', quoi: 'les mots dictés sur lesquels tu hésites',
  forts: ['(?:tes|les|mes|des) doutes', 'mots? (?:douteux|croches?|mal \\w+)', '(?:mal|mals) (?:dicte\\w*|entendus?|compris\\w*|pogne\\w*|ecrits?|transcri\\w*)', 'mots? (?:que |dont )?(?:tu |t )(?:es |n es )?(?:pas |hesit\\w+)(?:sure|certaine)?', 'hesit\\w+', 'pas sure', 'charabia', 'mots a (?:revoir|verifier|corriger)', 'ma dictee'], faibles: ['doutes?', 'douteux', 'dicte\\w*', 'micro', 'mots?'],
  verbes: 'montre|passe|revoi|corrig|on |ouvre|affiche|je veux|laisse',
  etat: () => { const l = doutesARevoir(); return l.length ? `${pl(l.length, 'mot')} à revoir, sur lesquels j'hésite.` : 'Aucun mot à revoir : je n\'hésite sur rien.'; },
  phrase: 'mes doutes', bouton: 'Les revoir', memoire: 'etat',
});
declarer({
  nom: 'modele', question: 'L\'IA du téléphone est-elle installée ?', titre: 'Flora sur le téléphone', quoi: 'l\'IA du téléphone, celle qui marche sans réseau',
  forts: ['l ia du telephone', '(?:ia|intelligence|cerveau|modele|tete) (?:dans|du|sur) (?:le|mon) (?:telephone|cell\\w*)', '(?:grosse )?(?:ia|intelligence) (?:hors ligne|du cell\\w*|du telephone)', '(?:gros )?telechargement', 'telecharg\\w+', 'gemma', 'le modele (?:est|a|arrive|descend|charge)', 'charger ton', 'fini de charger', 'fini de (?:descendre|telecharger|rentrer)'], faibles: ['modele', 'cerveau', 'charg\\w+', 'descend\\w*', 'sans internet'],
  etat: () => {
    const e = iaLocale.etat();
    if (!iaLocale.disponible() || !e) return null;
    if (e.present) return 'L\'IA du téléphone est installée au complet : je peux répondre sans réseau.';
    if (e.telecharge != null) return `L'IA du téléphone arrive : ${Math.round(100 * e.telecharge / (e.total || e.tailleAttendue || 1))} %.`;
    return 'L\'IA du téléphone n\'est pas installée. C\'est dans ⋯ › tout › Outils › Flora sur le téléphone › Télécharger.';
  },
  sansGeste: 'un téléchargement de plusieurs gigaoctets se lance de la main de la personne, dans Outils', memoire: 'etat',
});
declarer({
  nom: 'bouquet', question: 'Qu\'est-ce qu\'il y a dans mon bouquet ?', titre: 'Le bouquet', quoi: 'son bouquet, les cartes mises de côté pour une IA',
  forts: ['(?:mon|le|ton|dans mon) bouquet', 'mise?s? de cote', 'mises? a part', 'gardee?s? a part', 'petit paquet', 'ramassee?s? (?:pour|dans)'], faibles: ['bouquet', 'de cote', 'a part', 'paquet'],
  etat: () => {
    const b = bouquet.lire(), n = bouquet.taille(b);
    return n ? { dit: `${pl(n, 'carte')} dans ton bouquet : ${titres(b.fleurs.map(f => f.titre || f.texte || f.t), 5)}${n > 5 ? `, et ${n - 5} de plus` : ''}.`, ia: `${pl(n, 'carte')} dans le bouquet : ${titres(b.fleurs.map(f => f.titre || f.texte), 5)}.` } : 'Ton bouquet est vide.';
  },
  sansGeste: 'il est toujours à l\'écran dès qu\'il contient une carte', memoire: 'etat',
});
declarer({
  nom: 'jardins', repondMieux: true, question: 'Quels sont mes jardins ?', titre: ['Les jardins', 'Les aires de Flora'], quoi: 'ses jardins', prive: true,
  forts: ['(?:mes|tes|les|de) jardins', 'mon jardin sur', 'coins? prives?', 'jardins? (?:qui|que)', 'plates? bandes?', 'pouss\\w+ (?:chez nous|dans la carte)', 'commence a pousser'], faibles: ['jardins', 'aires', 'pouss\\w+'],
  verbes: 'montre|ouvre|affiche|voir|je veux',
  etat: () => { const l = jardins.courants(jardins.lire(stock()?.getItem(jardins.CLE))); return l.length ? `${pl(l.length, 'jardin')} : ${l.map(j => j.nom).join(', ')}.` : 'Tu n\'as pas encore de jardin.'; },
  phrase: 'mes jardins', bouton: 'Ouvrir les jardins', memoire: 'rien',
});

// ── ce que seule la carte ouverte voit ───────────────────────────────────────
declarer({
  nom: 'images', question: 'Combien d\'images manquantes ?', titre: ['Réparer les images en série', 'Réparer l\'image d\'une vidéo', 'Les images des vidéos TikTok'], quoi: 'les images des vidéos', deLaCarte: true,
  forts: ['images? (?:manquantes?|de mes videos|des videos|qui manqu\\w+|brisees?|grises?)', 'vignettes?', '(?:photos?|images?) de couverture', 'reparation des images', 'carres? (?:vides?|gris|noirs?)', 'miniatures?', 'videos? (?:\\w+ ){0,4}aveugles?', 'videos? (?:\\w+ ){0,2}sans image', 'repar\\w+ (?:\\w+ ){0,3}images?', 'images? (?:\\w+ ){0,2}repar\\w+', 'raccommod\\w+ (?:des |les )?images?'], faibles: ['images?', 'reparation', 'couvertures?'],
  verbes: 'repar|arrang|raccommod|refai|va |remets|recherch|lance|corrig',
  phrase: 'répare les images des vidéos {periode}', bouton: 'Réparer les images', memoire: 'mots',
});
declarer({
  nom: 'sessions', question: 'Combien de sessions ailleurs ?', titre: ['Les sessions ailleurs', 'Les sessions qui ont répondu'], quoi: 'ses sessions ailleurs, avec d\'autres IA', deLaCarte: true,
  forts: ['mes sessions(?! de)', 'tes sessions', 'les sessions(?! de)', '(?:autres? )?chat ?bots?', 'conversations? du dehors', 'autres? (?:ia|ias|robots?|intelligences?(?: artificielles?)?|assistants?)', '(?:jasettes?|conversations?|discussions?|chats?) (?:d ailleurs|ailleurs|avec (?:les |d )?autres|avec (?:claude|chatgpt|chat gpt))', 'd ailleurs', 'parle ailleurs'], faibles: ['sessions?', 'jasettes?', 'claude', 'chatgpt', 'perplexity', 'ailleurs'],
  phrase: 'mes sessions', bouton: 'Voir les sessions', memoire: 'etat',
});
declarer({
  nom: 'version', repondMieux: true, question: 'Es-tu à jour ?', titre: ['Une page toujours à jour', 'Installer l\'application'], quoi: 'la version de la page et de l\'application', deLaCarte: true,
  forts: ['a jour', 'mises? a jour', '(?:nouvelle|derniere) version', 'version (?:presentement|de l app\\w*|de florilege|actuelle|que j ai)', 'comme version', '(?:version|page|appli\\w*) (?:\\w+ ){0,4}(?:la |au )?plus recente?s?', 'dernier changement', 'quelle version', 'app\\w* (?:\\w+ ){0,4}(?:la derniere|traine|en retard|recente)', 'rafraichi\\w*', 'du neuf', 'quoi de neuf dans l app\\w*'], faibles: ['version', 'l application', 'l appli', 'l app', 'le nouveau'],
  phrase: 'y a-t-il une nouvelle version ?', bouton: 'Vérifier', memoire: 'mots',
});
declarer({
  nom: 'agenda', question: 'Mon agenda est-il branché ?', titre: ['L\'agenda du téléphone', 'L\'agenda par le sens'], quoi: 'l\'agenda du téléphone', deLaCarte: true,
  forts: ['(?:mon|l|ton) agenda', '(?:mon|le) calendrier', 'rendez vous (?:\\w+ ){0,3}(?:ramasse\\w*|rentre\\w*|repris|sont|t as|tu as|tu vois)', 'combien de rendez vous'], faibles: ['agenda', 'calendrier', 'rendez vous', 'evenements'],
  sansGeste: 'la permission se donne dans une fenêtre du téléphone', memoire: 'etat',
});
declarer({
  nom: 'controle', repondMieux: true, question: 'Où en est le contrôle ?', titre: 'Le contrôle avant de ranger', quoi: 'le contrôle des cartes d\'une période : images et textes au point, ou non', deLaCarte: true,
  forts: ['(?:le|un) controle', 'controles?'], faibles: ['au point', 'verifi\\w+'],
  phrase: 'fais le contrôle', bouton: 'Faire le contrôle', memoire: 'etat',
});
declarer({
  nom: 'espace', repondMieux: true, question: 'Où en est mon espace ?', titre: ['L\'état de ton espace', 'Tes cartes dans ton ordre'], quoi: 'l\'état de son espace : combien de cartes sont reliées, prêtes à ranger, pas encore lues', deLaCarte: true,
  forts: ['(?:mon|l|ton) espace', 'etat des lieux'], faibles: ['ma carte', 'mes cartes', 'bordel', 'desordre', 'fouillis'],
  phrase: 'où en est mon espace ?', bouton: 'Voir l\'état', memoire: 'etat',
});
declarer({
  nom: 'sens', question: 'Où en est le classement par le sens ?', titre: ['Vectoriser les conversations', 'Les vidéos par le sens', 'Les notes par le sens'], quoi: 'le classement des conversations par le sens (les vecteurs)', deLaCarte: true,
  forts: ['vecteurs?', 'vectoris\\w+', 'index\\w+', 'par (?:signification|idee)', 'par le sens', 'selon (?:le sens|ce qu)', 'le sens de (?:toutes )?(?:mes|les)', 'ce qu(?:e|elles| elles) veulent dire'], faibles: ['classement', 'comprendre'],
  sansGeste: 'cela coûte de l\'argent : Flora le propose avec son prix, dans le fil', memoire: 'etat',
});
declarer({
  nom: 'photos', question: 'Combien de photos du téléphone sont entrées ?', titre: 'Les photos du téléphone', quoi: 'les photos du téléphone entrées dans sa carte', deLaCarte: true,
  forts: ['(?:mes|les) photos (?:du|de mon) (?:cell\\w*|telephone|appareil)', 'images? de mon (?:appareil|cell\\w*|telephone)', '(?:ma|la) galerie (?:du|de mon|photo)', 'dans ma galerie', 'pellicule', 'cliches', 'photos (?:\\w+ ){0,4}(?:rentre\\w*|entre\\w*|importe\\w*|arrive\\w*|embarque\\w*|posees?)', 'importation'], faibles: ['photos?', 'portraits?', 'selfies?'],
  sansGeste: 'les photos se choisissent dans une fenêtre du téléphone', memoire: 'etat',
});
declarer({
  nom: 'tiktok', question: 'Combien de vidéos TikTok sont entrées ?', titre: ['L\'export TikTok', 'Les vidéos TikTok partagées'], quoi: 'l\'export TikTok, les vidéos entrées dans sa carte', deLaCarte: true,
  forts: ['tik ?toks?', 'mes tiktoks?', 'l export', 'historique de tik ?tok'], faibles: ['videos?', 'historique'],
  sansGeste: 'le fichier de l\'export se choisit dans une fenêtre du téléphone', memoire: 'etat',
});

// ── les commandes prises avant l'IA, qui n'ont rien à suivre ──────────────────
const SANS = (nom, titre, quoi, memoire, sansEtat, plus = {}) => declarer({ nom, titre, quoi, memoire, sansEtat, sansGeste: 'elle a déjà son geste ou sa phrase', forts: [], faibles: [], ...plus });
SANS('present', 'Revenir au présent', 'descendre au présent', 'mots', 'un déplacement : on y est, ou non');
SANS('approcher', 'Approcher les cartes d\'un sujet', 'faire venir les cartes d\'un sujet', 'mots', 'ce qu\'elle a approché est à l\'écran');
SANS('effacer', 'Effacer, la corbeille', 'mettre une carte à la corbeille', 'mots', 'voir la fiche corbeille');
SANS('image', 'Réparer l\'image d\'une vidéo', 'changer l\'image d\'une carte', 'mots', 'voir la fiche images');
SANS('lecture', 'Lire le passé récent', 'lire le passé récent en amas', 'rien', 'une lecture faite sur le moment');
SANS('revue', 'La revue des amas', 'revoir un groupe de cartes', 'rien', 'en pause');
SANS('centre', 'Les centres d\'intérêt', 'chercher un centre d\'intérêt', 'rien', 'en pause');
SANS('place-groupe', 'La place des groupes en X', 'placer un groupe à gauche ou à droite', 'rien', 'en pause');
SANS('guide-bloc', 'Le guide dans l\'espace', 'poser ou retirer le guide dans l\'espace', 'mots', 'en pause');
SANS('journal-liens', 'Flora apprend des liens', 'copier le journal des liens', 'rien', 'un texte à copier dans une séance');
SANS('aires', 'Les aires de Flora', 'ses aires de pensée', 'rien', 'privées : rien n\'en part à l\'IA', { prive: true });
SANS('guide', 'Le guide de Flora', 'le guide', 'mots', 'un texte à lire');
SANS('savoir', ['Flora apprend', 'Les pièces de Flora', 'Le wiki de Flora', 'Ce que Flora fait sans demander'], 'ce que tu as appris, tes pièces, ton wiki', 'mots', 'ce qu\'elle a appris est déjà joint à chaque question', { phrase: 'qu\'est-ce que tu as appris ?', bouton: 'Voir ce que j\'ai appris', sansGeste: '' });
SANS('dictionnaire', 'La correction de ce que tu dictes', 'le dictionnaire des mots appris', 'mots', 'voir la fiche doutes');

export { noterEtats };
