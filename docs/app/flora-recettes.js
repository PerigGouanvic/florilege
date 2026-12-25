// Les recettes des missions : un but, un plan dit d'avance, une façon de prendre des notes et
// une façon d'écrire à la fin. Une recette nouvelle : l'ajouter ici, rien d'autre.
//
//   quoi    ce qu'on demande à l'IA pour chaque carte lue (des notes brèves, pas un texte) ;
//   ecrire  ce qu'on lui demande à la fin, avec toutes les notes ;
//   cartes  combien de cartes au plus ; source : 'sujet' (chercher, echos), 'periode', ou les deux.
// Le modèle ne voit jamais qu'une chose à la fois : c'est ce qui permet à une petite IA de faire
// un long travail (flora-mission.js mène le reste).

const plat = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const de = a => a.sujet ? ` sur « ${a.sujet} »` : '';
const temps = a => a.quand ? ` (${a.quand})` : '';

export const RECETTES = {
  dossier: {
    nom: 'un dossier', titre: a => `Dossier${de(a)}`, cartes: 8,
    plan: a => `Une mission : lire jusqu'à 8 cartes${de(a)}${temps(a)}, prendre des notes, puis t'écrire un dossier d'une page`,
    quoi: 'Ce que cette carte dit du sujet : les faits, les décisions, les chiffres, ce qui a marché ou non.',
    ecrire: 'Écris un dossier d\'une page : d\'abord l\'essentiel en deux phrases ; puis ce qui est établi, ce qui a changé en chemin, ce qui reste ouvert. Après chaque chose importante, sa date entre parenthèses.',
  },
  bilan: {
    nom: 'un bilan', titre: a => a.sujet ? `Bilan${de(a)}` : `Bilan${temps(a)}`, cartes: 10,
    plan: a => `Une mission : regarder${a.quand ? ` la période ${a.quand}` : ''}${de(a)}, lire jusqu'à 10 cartes parmi les plus parlantes, puis t'écrire un bilan`,
    quoi: 'Ce qui se passe dans cette carte pour la personne : ce qu\'elle fait, ce qu\'elle décide, ce qui la préoccupe ou la réjouit.',
    ecrire: 'Écris le bilan de ce temps à la première personne, comme si la personne l\'écrivait (« je ») : ce qui a occupé ces jours, ce qui a bougé, ce qui attend. Trois courts paragraphes. Aucun jugement, aucune morale, aucun conseil.',
  },
  chronologie: {
    nom: 'une ligne de temps', titre: a => `Ligne de temps${de(a)}`, cartes: 12,
    plan: a => `Une mission : retrouver les étapes${de(a)}${temps(a)}, lire jusqu'à 12 cartes, puis te les donner dans l'ordre, avec leurs dates`,
    quoi: 'L\'étape que cette carte marque dans le sujet, en une phrase.',
    ecrire: 'Donne les étapes dans l\'ordre, de la plus ancienne à la plus récente, une par ligne : la date, puis ce qui s\'est passé en une courte phrase. Rien d\'autre.',
  },
  questions: {
    nom: 'les questions restées ouvertes', titre: a => `Questions ouvertes${de(a)}`, cartes: 10,
    plan: a => `Une mission : relire jusqu'à 10 cartes${de(a)}${temps(a)} et relever les questions que tu as laissées ouvertes`,
    quoi: 'Les questions, les intentions ou les promesses que la personne laisse ouvertes dans cette carte, avec ses mots. S\'il n\'y en a pas : RIEN.',
    ecrire: 'Donne les questions encore ouvertes, une par ligne, avec les mots de la personne et la date entre parenthèses. Laisse celles auxquelles une carte plus récente répond. Pas de reproche, pas de conseil.',
  },
  preparer: {
    nom: 'une page de préparation', titre: a => `Préparer${a.sujet ? ' : ' + a.sujet : ''}`, cartes: 8,
    plan: a => `Une mission : retrouver ce que tu as déjà dit${de(a)}, lire jusqu'à 8 cartes, puis te préparer une page à emporter`,
    quoi: 'Ce qui, dans cette carte, sera utile pour cette rencontre : faits, dates, ce qui n\'est pas réglé, questions qu\'elle se pose.',
    ecrire: 'Écris une page à emporter au rendez-vous : ce qui s\'est passé, avec les dates ; ce qui n\'est pas réglé ; puis deux à quatre questions à poser, tirées de ses propres mots.',
  },
  croiser: {
    nom: 'une synthèse de plusieurs voix', titre: a => `Voix croisées${de(a)}`, cartes: 8,
    plan: a => `Une mission : lire jusqu'à 8 conversations${de(a)}, puis te dire ce que plusieurs disent, et ce qu'une seule dit`,
    quoi: 'Les idées de cette carte sur le sujet, une par ligne, en gardant à qui elles sont (la personne, ou l\'IA).',
    ecrire: 'Dis d\'abord ce qu\'au moins deux cartes disent, puis ce qu\'une seule dit et qui mérite attention, puis ce qui se contredit. Pour chaque chose, la carte d\'où elle vient (son titre).',
  },
};
const MOTS = [['chronologie', /chronolog|ligne de temps|etapes|deroul/], ['questions', /question|ouvert|suspens/], ['preparer', /prepar|rendez|rencontre/], ['croiser', /crois|voix|synthese|recoup/],
  ['bilan', /bilan|point|semaine|mois|annee|recap/], ['dossier', /dossier|resume|fiche|page|recherche|enquete|tout/]];
export function recetteDe(mot) {
  const m = plat(mot);
  if (!m) return null;
  return Object.keys(RECETTES).find(r => r === m) || MOTS.find(([, re]) => re.test(m))?.[0] || null;
}
// « chaque dimanche », « toutes les semaines » → 'semaine' ; 'mois' ; 'jour' est trop souvent
export function rythmeDe(mot) {
  const m = plat(mot);
  return /semaine|hebdo|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche/.test(m) ? 'semaine' : /mois|mensuel/.test(m) ? 'mois' : null;
}
