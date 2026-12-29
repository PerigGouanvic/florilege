// Le catalogue : tout ce que Flora peut faire (les gestes, que la personne accepte) et
// regarder (les lectures, faites aussitôt), réuni en un endroit.
//
// Le contrat (flora-contrat.js) est importé partout sans numéro de version : il reste
// parfois en cache dans le téléphone. Les ajouts vivent donc dans leurs modules, et se
// rejoignent ici. Un geste nouveau : l'ajouter à son module, le vérifier dans
// flora-cerveau-actions.js, l'exécuter dans flora-scene.js, et lui donner une page dans
// flora-wiki.md ; test_flora_wiki.mjs dit s'il en manque une.

import * as contrat from './flora-contrat.js';
import { ACTIONS_RANGER } from './ranger.js?v=20261229-8';
import { ACTIONS_PRESENT } from './present.js?v=2';
import { ACTIONS_EFFACER } from './effacer.js?v=1';

// Agir sur la carte (flora-scene.js), au-delà du contrat
export const ACTIONS_CARTE = {
  relier:  'lier des cartes entre elles, la plus ancienne à la suivante (douze au plus) ; un lien se défait { ids }',
  delier:  'défaire le lien entre deux cartes { ids: [a, b] }',
  ouvrir:  'ouvrir l\'original d\'une carte (la vidéo, la page, la conversation), hors de Florilège { id }',
  revenir: 'la ramener là où elle était avant ton dernier déplacement {}',
};
// Faits par le harnais, avec ou sans la carte
export const ACTIONS_APPRENDRE = {
  retenir: 'garder pour toujours une chose qu\'elle t\'apprend sur elle, sur ses mots ou sur ta manière de faire { texte }  avec ses mots à elle',
};
export const ACTIONS_MISSION = {
  mission: 'mener un travail en plusieurs pas : chercher, lire les cartes une à une, prendre des notes, puis écrire le résultat { recette, sujet?, periode? }  recette : "dossier", "bilan", "chronologie", "questions", "preparer", "croiser"',
  fille:   'envoyer une de tes filles dans sa carte, pour un long travail de jardin : elle revient avec des trouvailles que la personne accepte une à une { metier, sujet?, periode? }  metier : "relieuse" (liens à faire), "glaneuse" (ce qu\'elle voulait faire), "desherbeuse" (doubles, cartes vides), "lectrice" (tout un sujet, en chapitres), "marcheuse" (rencontres au hasard), "arpenteuse" (les sujets de toute la carte), "visiteuse" (un passage d\'autrefois qui répond à ce qu\'elle vit), "jardin" (trois à la fois)',
  veille:  'guetter pour elle, à chaque ouverture de Florilège { sujet } (dès qu\'elle en reparle) ou { recette, rythme } (rythme : "semaine", "mois" ; un travail à refaire)',
};
// Lancer une de ses fonctions, comme si la personne l'avait demandé dans les mots qu'il faut (flora-fonctions.js)
export const ACTIONS_FONCTIONS = {
  lancer: 'ouvrir ou lancer une de tes fonctions pour elle, tout de suite { nom, periode? }  nom : "version" (vérifier s\'il y a du plus récent), "images" (réparer les images des vidéos), "sessions", "liens", "corbeille", "doutes" (les mots mal dictés), "filles", "missions", "veilles", "doi"',
  commande: 'faire pour elle une de tes commandes, quels que soient ses mots { nom, a?, b? }',
};
// Regarder : le wiki (flora-wiki.js), une période, les liens, compter (flora-scene.js), calculer (flora-outils.js)
export const LECTURES_WIKI = { page: 'ouvrir une page de ton wiki, pour savoir comment faire { nom }' };
export const LECTURES_CARTE = {
  periode: 'de quoi une période est faite : combien de cartes, de quelles sortes, les plus parlantes { periode: "mars 2025", sorte? }',
  relies:  'les cartes reliées à une carte, de proche en proche { id }',
  compter: 'combien de cartes parlent de ces mots, mois par mois { mots, periode? }',
};
export const LECTURES_OUTILS = {
  calculer: 'compter les jours entre deux dates, dire quel jour de la semaine c\'était, ou faire une opération { de, a } ou { jour } ou { calcul: "3 * 45" }',
};

export const GESTES = { ...contrat.ACTIONS, ...ACTIONS_RANGER, ...ACTIONS_PRESENT, ...ACTIONS_EFFACER, ...ACTIONS_CARTE, ...ACTIONS_APPRENDRE, ...ACTIONS_MISSION, ...ACTIONS_FONCTIONS };
export const LECTURES = { ...(contrat.LECTURES || {}), ...LECTURES_CARTE, ...LECTURES_OUTILS, ...LECTURES_WIKI };
// ceux que le harnais fait lui-même : ni l'espace ni la bulle n'ont à les connaître
export const DU_HARNAIS = new Set(['retenir', 'mission', 'fille', 'veille', 'lancer', 'commande', 'enchainer', 'ordonnerGroupes', 'regrouper']);
// sans la carte (la bulle seule), Flora peut encore faire cela
export const SANS_CARTE = new Set(['poserFleur', 'retenir', 'veille', 'lancer', 'commande', 'guide', 'page', 'calculer']);

// Un mot pour chacun : la liste courte, pour une petite IA (les pages du wiki en disent plus).
export const EN_COURT = {
  voler: '{"id"} aller voir une carte', cadrer: '{"periode"} montrer une période', allerAuPresent: '{} descendre au présent', revenir: '{} revenir où elle était',
  montrer: '{"ids"} entourer des cartes', rassembler: '{"ids"} faire venir des cartes', disperser: '{} les renvoyer', avancer: '{"ids"} grandir des cartes', reculer: '{"ids"} les mettre au fond',
  plier: '{"ids"} voir deux moments éloignés ensemble', deplier: '{} défaire les plis', relier: '{"ids"} lier des cartes', delier: '{"ids"} défaire un lien', selectionner: '{"id"} entourer tout ce qui est relié à une carte',
  ranger: '{"sorte","periode","sujet"} ranger ses cartes en tas', bouquet: '{"geste","ids"} mettre des cartes dans son bouquet', poserFleur: '{"texte","t"} garder un texte dans sa carte',
  effacer: '{"ids"} mettre à la corbeille', lancer: '{"nom"} lancer une de tes fonctions : version, images, sessions, liens (tous à la fois ; pour ceux entre deux sujets, cherche plutôt les cartes), corbeille, doutes, filles, missions, veilles, doi', commande: '{"nom","a","b"} une de tes commandes, si elle te le demande, quels que soient ses mots. Pour lui montrer : appris (tout ce que tu as retenu d\'elle : ouvre-le plutôt que de le résumer), pieces (tes réglages), wiki, lire_page (a : la page), yeux (ce que tu avais lu pour répondre), permissions (ce que tu fais sans demander), recolte (ce que tes filles ont rapporté), dictionnaire (les mots de la dictée), passe_recent (les amas de ses derniers dépôts), journal_liens, groupes, centre (a : un sujet dont faire un groupe), guide, favoris (les fiches du guide qu\'elle a marquées ★ ; rien à voir avec le bouquet), visite (reprendre la visite guidée), visite_debut, labo. Pour changer : oublier (a : ce que tu avais retenu), regle (a : quand elle dit, b : l\'ordre à suivre, comme « rassemble mes notes du matin »), synonyme (a, b), dictee (a : mal entendu, b : le bon mot), allumer ou eteindre (a : une pièce ; « veilles » : ne plus rien guetter, même si tu ne guettes rien en ce moment ; « filles », « missions », « flair »…), ajouter_page (a : le nom, b : le texte), reveiller_page ou endormir_page (a), neuf (oublier cette conversation), redemander (toujours demander avant d\'agir), arreter_visites, reprendre_visites, rappeler_filles, image (une autre image pour une seule carte, celle qu\'elle regarde ; "lancer images" sert à celles qui manquent), a_droite ou a_gauche (a, b : deux groupes), remettre_guide, retirer_guide. "a" et "b" seulement si c\'est écrit', ouvrir: '{"id"} ouvrir la vidéo ou la page', retenir: '{"texte"} retenir une chose sur elle', mission: '{"recette","sujet"} un long travail : dossier, bilan, chronologie', fille: '{"metier","sujet"} envoyer une fille au jardin : relieuse, glaneuse, desherbeuse, lectrice, marcheuse, arpenteuse', veille: '{"sujet"} guetter un sujet pour elle',
};

// Ce que la personne peut laisser Flora faire sans demander (flora-confiance.js) : ce qui ne
// change rien, ou se défait d'un mot. Jamais effacer, ni ce qui écrit ou sort de Florilège.
export const DEFAISABLES = new Set(['voler', 'cadrer', 'allerAuPresent', 'revenir', 'montrer', 'rassembler', 'disperser', 'plier', 'deplier', 'avancer', 'reculer', 'selectionner', 'bouquet']);
