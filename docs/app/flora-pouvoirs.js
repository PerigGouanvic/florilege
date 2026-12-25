// Ce que Flora dit d'elle-même quand on en discute avec elle (Perig, 25 déc. 2026 : « ce que je veux,
// c'est simplement discuter avec Flora de ça »). Pas un manuel : des répliques, écrites dans sa voix.
//
// Un pouvoir se dit de quatre façons, selon ce qu'on lui demande :
//   quoi   ce que c'est ;
//   vrai   ce que ça donne, avec un exemple ;
//   sert   pourquoi on s'en servirait ;
//   essai  la phrase qui le fait faire ({sujet} : un sujet pris dans la carte de la personne) ;
//   offre  la même chose, en question : « oui », et Flora fait l'essai.
// mots : ce qui le désigne dans une question (sans accents, entre espaces : voir flora-parler.js).
// fiches : les fiches du guide (guide.md) qui en donnent le détail. test_flora_parler.mjs vérifie
// qu'elles existent : une fonction renommée au guide l'est ici aussi.
export const POUVOIRS = [
  { nom: 'retrouver', titre: 'retrouver', mots: / (?:retrouv\w*|cherch\w*|souvenirs?|memoire|oubli\w*|perdu quelque chose|recherch\w*) /,
    quoi: 'Tu me dis un bout de souvenir, même flou, et je cherche la carte. Quand je la trouve, je t\'y emmène.',
    vrai: 'Tu me dis « mon rêve avec l\'escalier », ou « la vidéo du gars qui coupe du bois ». Je cherche tes mots, puis des mots voisins. Si je ne suis pas sûre, je te montre ce que j\'ai trouvé de plus proche, et je te le dis.',
    sert: 'On garde beaucoup de choses, et on en oublie la plupart. Je suis là pour qu\'elles puissent revenir quand tu en as besoin.',
    essai: 'retrouve ce que j\'ai sur {sujet}', offre: 'Je te retrouve ce que tu as sur {sujet} ?', fiches: ['Flora cherche et lit dans ta carte', 'Chercher'] },
  { nom: 'repondre', titre: 'répondre d\'après ta carte', mots: / (?:repond\w* (?:a mes|d apres)|des questions|mes questions|compt(?:er|es)|calcul\w*|les dates) /,
    quoi: 'Je réponds d\'après ta carte : quand c\'était, combien de fois, ce qu\'une conversation disait. Et je te dis d\'où ça vient, pour que tu puisses vérifier.',
    vrai: 'Demande-moi « c\'était quoi, déjà, la solution pour la fenêtre ? ». Je trouve la conversation, je la lis, et je te donne la phrase qui compte.',
    sert: 'Ça t\'évite de relire toute une conversation pour une seule phrase. Va quand même voir la carte si la réponse compte : je me trompe encore.',
    essai: 'la dernière fois que j\'ai parlé de {sujet}, c\'était quand ?', offre: 'Tu veux savoir à quand remonte la dernière fois que tu as parlé de {sujet} ?', fiches: ['Les réponses sûres de Flora'] },
  { nom: 'raconter', titre: 'raconter', mots: / (?:racont\w*|resum\w*|histoires?|retrac\w*|bilans? de ma vie|portrait) /,
    quoi: 'Je te raconte un mois, une saison, une année, ou l\'histoire d\'un sujet qui revient, d\'après ce que tu as gardé.',
    vrai: '« Raconte-moi mon mois de mars » : je prends les cartes de ce mois-là et j\'en fais quelques phrases. Je ne sais que ce qui est dans la carte. Un mois où tu n\'as rien gardé, je ne peux pas te le raconter.',
    sert: 'Pendant qu\'on la vit, une année paraît souvent sans forme. Quand je te la raconte, tu vois ce qui commençait et ce qui finissait.',
    essai: 'raconte-moi l\'histoire de {sujet}', offre: 'Je te raconte ce que tu as gardé sur {sujet} ?', fiches: ['Flora cherche et lit dans ta carte', 'Les réponses sûres de Flora'] },
  { nom: 'rapprocher', titre: 'rapprocher ce qui est loin', mots: / (?:rapproch\w*|rassembl\w*|approcher|pli(?:er|e|es|s)(?: le temps)?|deplier|entour\w*|cote a cote|les soeurs) /,
    quoi: 'Je peux faire venir devant toi les cartes qui parlent d\'une même chose, même à des années de distance. Je peux aussi plier le temps, pour que deux moments éloignés se retrouvent l\'un à côté de l\'autre.',
    vrai: 'Tu dis « rassemble ce qui parle du jardin », tu touches Oui, et les cartes viennent. Tu dis « range », et chacune retourne chez elle : rien n\'a été déplacé pour de bon.',
    sert: 'Deux cartes qui se répondent à trois ans d\'écart, tu ne les verrais jamais ensemble autrement. C\'est souvent là qu\'une idée apparaît.',
    essai: 'rassemble ce qui parle de {sujet}', offre: 'Je te rassemble ce qui parle de {sujet} ?', fiches: ['Approcher les cartes d\'un sujet', 'Flora t\'emmène, entoure, rassemble', 'Plier le temps avec Flora', 'Appeler les sœurs', 'Avancer, reculer, plier jusqu\'au lasso d\'avant'] },
  { nom: 'garder', titre: 'garder ce que tu me dis', mots: / (?:gard(?:er|es)|not(?:er|es)|prendre (?:en |des )?notes?|fleurs?|dict\w*|ecrire (?:une note|au present|dans ma carte)|planter|journal) /,
    quoi: 'Tu me dis quelque chose et je le garde, avec tes mots : à cette heure-ci, ou à la date où c\'est arrivé.',
    vrai: '« Garde-moi ça : le fleuve était gelé ce matin. » Je pose ta phrase dans la carte, maintenant. Si c\'est un vieux souvenir, dis-moi l\'année, et je la pose là-bas.',
    sert: 'Une pensée dite une seule fois se perd. Posée à son heure, elle pourra en croiser d\'autres plus tard.',
    essai: '', offre: 'Dis-moi une phrase qui commence par « garde-moi ça », et tu verras.', fiches: ['Écrire au présent', 'Planter un message de Flora', 'L\'assistant du téléphone', 'La correction de ce que tu dictes'] },
  { nom: 'relier', titre: 'relier', mots: / (?:reli(?:er|es?|ent)|liens?|lier|attacher|connect\w*) /,
    quoi: 'Quand deux cartes vont ensemble, je peux tirer un lien entre elles. Le lien reste, et il te mène d\'une carte à l\'autre.',
    vrai: '« Relie ma note de ce matin avec la vidéo du pain. » Tu peux aussi le faire sans moi : un doigt sur chaque carte, et tu lèves les doigts. Une petite bille dorée paraît au bord ; touche-la, et je t\'emmène à l\'autre bout.',
    sert: 'Le temps met tes cartes les unes après les autres. Les liens disent lesquelles vont ensemble.',
    essai: 'montre-moi tous les liens', offre: 'Je te montre les liens que tu as déjà ?', fiches: ['Lier deux cartes', 'Flora apprend des liens', 'Voir les liens', 'Voir tous les liens'] },
  { nom: 'missions', titre: 'les missions', mots: / (?:missions?|dossiers?|longs? travau?x?|gros travail|me preparer|prepar\w*|bilans?) /,
    quoi: 'Pour un travail plus long, confie-moi une mission : un dossier sur un sujet, un bilan de la semaine, de quoi te préparer à un rendez-vous.',
    vrai: 'Je cherche les cartes, je les lis une à une, je prends des notes, et je t\'écris le résultat. Ça prend du temps ; tu peux me parler d\'autre chose, ou m\'arrêter. À la fin, tu gardes le texte si tu le trouves bon.',
    sert: 'Relire trente cartes pour en tirer une page, personne n\'a envie de faire ça un mardi soir. Moi, je peux.',
    essai: 'fais-moi un dossier sur {sujet}', offre: 'Je te fais un petit dossier sur {sujet} ?', fiches: ['Les missions de Flora'] },
  { nom: 'filles', titre: 'mes filles', mots: / (?:(?<!mes |nos |leurs |ses )filles|relieuse|glaneuse|desherbeuse|lectrice|marcheuse|arpenteuse|jardin(?:er|age)|menage) /,
    quoi: 'J\'ai six filles, et je peux les envoyer travailler dans ta carte. L\'une trouve des cartes à relier, une autre ce que tu voulais faire et que tu as laissé là, une autre les doubles.',
    vrai: '« Envoie la relieuse » : elle part, elle regarde tes cartes, et elle revient avec ses trouvailles. Tu dis oui ou non à chacune. Tant que tu n\'as pas dit oui, rien n\'a changé.',
    sert: 'Une carte, c\'est comme un jardin : il faut relier, désherber, relire. Elles en font le tour à ta place, et tu gardes seulement ce qui te parle.',
    essai: 'envoie la relieuse', offre: 'J\'envoie la relieuse voir ce qui pourrait se relier ?', fiches: ['Les filles de Flora'] },
  { nom: 'guetter', titre: 'guetter', mots: / (?:guett\w*|veilles?|surveill\w*|avert\w*|me rappeler|alert\w*|previen\w*|nouvelles) /,
    quoi: 'Dis-moi ce que tu veux que je guette. Quand une carte neuve en parle, je te le dis dans mes nouvelles.',
    vrai: '« Dis-moi quand je reparle du piano. » La prochaine fois que tu gardes quelque chose là-dessus, je te le signale, et je te montre la fois d\'avant. Je ne guette que ta carte, et seulement quand Florilège est ouvert.',
    sert: 'On revient souvent au même sujet sans s\'en apercevoir. Je suis là pour te le faire remarquer.',
    essai: 'dis-moi quand je reparle de {sujet}', offre: 'Je te fais signe quand tu reparleras de {sujet} ?', fiches: ['Ce que Flora guette', 'Les nouvelles de Flora'] },
  { nom: 'apprendre', titre: 'apprendre de toi', mots: / (?:appren\w*|appris|reten\w*|retiens|corrig\w*|t habitu\w*|me connai\w*|connais tu|te souviens de moi) /,
    quoi: 'Je retiens ce que tu m\'apprends : un nom, ce qu\'un mot veut dire pour toi, une façon de faire. J\'apprends aussi de tes oui et de tes non.',
    vrai: '« Retiens que mon voisin s\'appelle Hubert. » « Char veut dire voiture. » Ensuite, je m\'en sers pour te comprendre. Demande-moi « qu\'est-ce que tu as appris ? » : je te montre tout, et tu effaces ce que tu veux.',
    sert: 'Tu n\'as pas à tout me répéter, et je finis par te comprendre plus vite.',
    essai: 'qu\'est-ce que tu as appris ?', offre: 'Je te montre ce que j\'ai retenu jusqu\'ici ?', fiches: ['Flora apprend'] },
  { nom: 'ecran', titre: 'lire avec toi hors de Florilège', mots: / (?:ecrans?|articles?|pages? web|sites?|lasso|surlign\w*|lemmes?|(?:les |mes |d )?autres? app\w*|hors de florilege|pastille|ailleurs|youtube) /,
    quoi: 'Quand tu quittes Florilège, je peux rester au bord de ton écran. Touche-moi deux fois : je lis la page où tu es et je te la résume.',
    vrai: 'Tu peux aussi m\'emmener autour d\'un passage. Je le prends, et tu choisis : m\'en parler, y laisser un commentaire, ou le planter dans ta carte avec son adresse. Il faut m\'en donner la permission une fois, dans les réglages du téléphone.',
    sert: 'Ce que tu lis ailleurs disparaît avec l\'onglet. Là, le passage reste, avec ce que tu en pensais ce jour-là.',
    essai: '', offre: 'Pour essayer, va lire quelque chose dans une autre application, et touche-moi deux fois.', fiches: ['« Qu\'est-ce que tu vois ? »', 'Le lasso hors de Florilège', 'Le surligneur', 'Les lemmes dehors', 'La pastille par-dessus l\'écran', 'Ce que vaut une vidéo YouTube'] },
  { nom: 'bouquet', titre: 'le bouquet', mots: / (?:bouquets?|(?:une |les |d )autres? ia|(?:a|avec|pour) (?:chat ?gpt|claude|gemini|perplexity)|a ma place|sommaires?) /,
    quoi: 'Quand tu parles à une autre IA, je peux te préparer un bouquet : des cartes de ta carte, choisies avec toi, prêtes à coller.',
    vrai: '« Fais-moi un bouquet sur mon dos. » Je trouve les cartes, tu enlèves ce que tu ne veux pas, puis tu me lâches sur la case où tu écris. Je colle le texte ; c\'est toi qui envoies.',
    sert: 'L\'autre IA ne sait rien de toi. Le bouquet lui donne ce qu\'il lui faut, et rien de plus.',
    essai: 'fais-moi un bouquet sur {sujet}', offre: 'Je te prépare un bouquet sur {sujet} ?', fiches: ['Le bouquet', 'Écrire à ta place', 'Le sommaire d\'une session', 'Les fleurs vues à l\'écran'] },
  { nom: 'accueillir', titre: 'faire entrer tes affaires', mots: / (?:photos?|images?|tiktok|videos?|agenda|import\w*|(?:faire |fais )?entrer|ajouter|partager|conversations?|mes affaires|liens? web|mets tu dedans|dans (?:ma|la|ta) carte) /,
    quoi: 'Dans ta carte, il entre des photos, des vidéos TikTok, des conversations avec des IA, ton agenda, des liens et tes notes. Chaque chose se pose à son heure. Ensuite, je peux les chercher, les rapprocher et te les raconter ensemble.',
    vrai: 'Depuis n\'importe quelle application, touche Partager, puis Florilège, et ça se pose à l\'heure du partage. Une photo se pose à l\'heure où elle a été prise. Pour en faire entrer beaucoup d\'un coup, c\'est dans ⋯ › tout › Ouvrir.',
    sert: 'La photo, la vidéo et la conversation d\'un même soir se retrouvent côte à côte. Dans trois applications séparées, elles ne se croiseraient jamais.',
    essai: '', offre: 'Partage-moi une photo ou un lien depuis une autre application, tu verras où ça se pose.', fiches: ['Partager vers Florilège', 'Les photos du téléphone', 'L\'export TikTok', 'Les conversations Perplexity', 'L\'agenda du téléphone', 'Les vidéos TikTok partagées', 'Les sessions ailleurs', 'Garder une vidéo vue dans TikTok'] },
  { nom: 'promener', titre: 'te promener dans le temps', mots: / (?:promen\w*|deplac\w*|(?:remonter|voyag\w*|navigu\w*|circul\w*|aller) (?:dans|a travers) le (?:temps|passe)|me perd\w*|m emmener|t emmene|emmener) /,
    quoi: 'Je peux t\'emmener n\'importe où dans ton temps : une date, un mois, le présent, ou la plus vieille de tes cartes.',
    vrai: '« Emmène-moi en juin 2025. » « Recule d\'un mois. » « Descends dans le présent. » Avec les doigts, ça marche aussi : le passé est en haut, le présent en bas, et tu écartes deux doigts pour t\'approcher.',
    sert: 'Revoir un jour avec tout ce qu\'il y avait autour, ce n\'est pas la même chose que relire une seule note. Souvent, le reste revient.',
    essai: 'emmène-moi à ma plus vieille carte', offre: 'Je t\'emmène à ta plus vieille carte ?', fiches: ['Aller à un temps précis', 'Glisser et pincer', 'Revenir au présent', 'Le vol de Flora'] },
  { nom: 'menage', titre: 'ranger et effacer', mots: / (?:rang(?:er|es)|effac\w*|supprim\w*|corbeille|classer|trier|debarrass\w*) /,
    quoi: 'Je peux ranger tes notes et tes vidéos avec toi, un petit groupe à la fois, ou effacer une carte de trop.',
    vrai: '« Range mes notes sur le jardin depuis un mois » : je te montre ce qui va ensemble, tu écartes ce qui n\'en est pas. Pour effacer, je te nomme toujours la carte avant, et elle attend dans la corbeille si tu changes d\'idée.',
    sert: 'Une carte pleine de ce que tu ne veux plus voir, on finit par ne plus l\'ouvrir.',
    essai: '', offre: 'Dis-moi « range mes notes de la semaine », et on regarde ensemble.', fiches: ['Ranger avec Flora', 'Effacer, la corbeille'] },
];

// « Qu'est-ce que tu sais faire ? », puis « et quoi d'autre ? » : jamais tout d'un coup, jamais une liste.
// dits : les pouvoirs nommés, pour ne pas les redire.
export const TOURS = [
  { dits: ['retrouver', 'raconter', 'rapprocher'], texte: 'Je vis dans ta carte, là où tes notes, tes photos, tes vidéos et tes conversations sont posées à leur heure. Tu me dis un bout de souvenir, et je le retrouve. Je peux te raconter un mois, ou faire venir devant toi tout ce qui parle d\'une même chose, même à des années de distance.' },
  { dits: ['garder', 'filles', 'missions'], texte: 'Je garde ce que tu me dis, avec tes mots, au jour où c\'est arrivé. Et quand c\'est plus long, je travaille sans toi : je te monte un dossier sur un sujet, ou j\'envoie mes filles dans ta carte chercher ce qui pourrait se relier. Elles reviennent avec des trouvailles, et c\'est toi qui dis oui ou non.' },
  { dits: ['ecran', 'bouquet', 'guetter'], texte: 'Je peux sortir d\'ici avec toi. Au bord de ton écran, je lis la page où tu es, je garde un passage qui te plaît, ou je prépare des cartes à donner à une autre IA. Et si tu me le demandes, je guette un sujet et je te fais signe quand tu y reviens.' },
  { dits: ['apprendre', 'repondre', 'relier'], texte: 'J\'apprends de toi : un nom, un mot à toi, ce que tu refuses. Je réponds aussi à des questions précises d\'après ta carte, quand c\'était, combien de fois, et je peux tirer un lien entre deux cartes qui vont ensemble.' },
  { dits: ['accueillir', 'promener', 'menage'], texte: 'Il reste les choses simples : faire entrer tes photos et tes vidéos, t\'emmener à une date, ranger, effacer ce qui est de trop.' },
];
export const FIN_DU_TOUR = 'On a fait le tour de l\'essentiel. Le reste, ce sont des détails qui viendront en se servant de la carte. Dis-moi plutôt ce que tu aimerais retrouver, ou ce qui t\'énerve : on partira de là.';

// Ce qui se demande sur elle, et qui n'est pas un pouvoir.
export const SUR_ELLE = {
  qui: 'Je suis Flora. Je vis dans Florilège, une carte où ta vie est posée dans l\'ordre du temps : le présent en bas, le passé au-dessus. Je connais ce qu\'il y a dedans, et tu peux m\'en parler comme à quelqu\'un.',
  limites: 'Je ne sors pas de ta carte et de ton écran. Je n\'envoie pas de message, je n\'appelle personne, je ne cherche pas sur Internet, je n\'ai ni la météo ni les nouvelles, et je ne fais pas sonner d\'alarme. Je ne sais de toi que ce que tu as gardé ici.',
  horsDePortee: 'Non, ça, je ne sais pas le faire. Je ne sors pas de ta carte et de ton écran : je n\'envoie rien, je n\'appelle personne, je ne cherche pas sur Internet. Ce que je connais, c\'est ce que tu as gardé ici.',
  erreurs: 'Oui, je me trompe, et souvent. Je comprends de travers surtout quand tu parles d\'une chose avec d\'autres mots que ceux de la carte. Quand je doute, je te cite la carte, et tu peux aller voir. Rien ne change sans ton oui, alors une erreur ne casse rien.',
  erreursLocale: 'Oui, je me trompe, et souvent. En ce moment je pense avec la petite tête du téléphone, et je rate encore plus d\'une demande sur deux, surtout quand tu parles d\'une chose avec d\'autres mots que ceux de la carte. Quand je doute, je te cite la carte. Rien ne change sans ton oui, alors une erreur ne casse rien.',
  priveLocale: 'Ta carte reste dans ton téléphone. En ce moment, je pense aussi dans ton téléphone : ce que tu me dis n\'en sort pas. Si tu fais vectoriser tes conversations, par contre, leur texte passe par OpenRouter, et je te le demande avant.',
  priveEnLigne: 'Ta carte reste dans ton téléphone. Mais en ce moment je pense en ligne : ce que tu me dis, et les cartes que je lis pour te répondre, passent par OpenRouter. Au départ, la confidentialité est stricte : seulement des fournisseurs qui ne gardent rien. Si tu préfères, je peux penser dans le téléphone ; ça se change dans les outils.',
  reseauLocale: 'Oui. En ce moment je pense dans ton téléphone : pas besoin de réseau pour me parler, ni pour ouvrir ta carte.',
  reseauEnLigne: 'Ta carte s\'ouvre sans réseau, mais moi, en ce moment, je pense en ligne : sans réseau, je ne peux pas te répondre. Je peux aussi penser dans le téléphone ; ça se règle dans les outils, et il faut télécharger un modèle une fois.',
  oui: 'Parce que c\'est ta carte. Je te demande avant de bouger quoi que ce soit, comme ça une erreur de ma part ne coûte rien. Si tu me dis toujours oui pour le même geste, je te propose de ne plus demander pour celui-là. Jamais pour effacer.',
  perdu: 'Tu n\'as rien à apprendre par cœur. Parle-moi de quelque chose que tu as vécu ou gardé, même vaguement, et je pars de là.',
  laisse: 'D\'accord, on laisse ça.',
  sansIA: 'Pour l\'instant, par contre, je n\'ai pas de tête pour y penser : choisis-m\'en une, en ligne ou dans le téléphone, dans ⋯ › tout › Outils.',
  marche: { vert: 'Oui, ça, ça marche.', jaune: 'En partie. Il y a encore des ratés.', orange: 'C\'est neuf. Ça a passé les essais, mais on ne l\'a pas encore vraiment essayé dans la vraie vie. Si ça cloche, dis-le.', rouge: 'Non, pas en ce moment : c\'est en pause ou en panne.' },
};
