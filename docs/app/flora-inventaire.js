// Tout ce que Flora sait faire, dit d'un coup (Perig, 27 déc. 2026 : « je veux qu'elle me parle comme tu viens de faire de ce
// qu'elle sait faire, pour que je n'aie pas à sans cesse m'inquiéter de ne pas savoir tout ce qu'elle sait faire et à revenir
// ici pour vérifier que la liste que j'ai en tête est complète »).
//
// Une liste numérotée, une ligne par point, avec les mots à dire. « 3b » ouvre le point : chacune des fonctions qu'il
// contient, où elle en est, et ce que le guide en dit. Chaque fonction du manuel est dans un point : test_flora_inventaire.mjs
// refuse la liste s'il en manque une. Et si le guide en connaît une que la liste ignore, elle la dit quand même, à la fin.
//
//   dit      la ligne de la liste, dans la voix de Flora ;
//   p        le pouvoir (flora-pouvoirs.js) qui en parle plus longuement, et qui propose d'essayer ;
//   f        les fonctions du manuel, par leur titre.
export const INVENTAIRE = [
  { titre: 'Retrouver', points: [
    { dit: 'Je retrouve une carte d\'après un bout de souvenir : « retrouve ce que j\'ai sur le figuier ».', p: 'retrouver', f: ['Flora cherche et lit dans ta carte', 'Chercher', 'Flora voit ce que tu regardes'] },
    { dit: 'Je réponds par une date, un compte ou la bonne phrase : « la dernière fois que j\'ai parlé du vélo, c\'était quand ? ».', p: 'repondre', f: ['Les réponses sûres de Flora'] },
    { dit: 'Je raconte un mois ou un sujet : « raconte-moi mon mois de mars ».', p: 'raconter', f: ['Flora cherche et lit dans ta carte'] },
    { dit: 'Je fais venir près de toi des cartes éloignées : « rassemble ce qui parle du jardin ». « Range » les renvoie chez elles.', p: 'rapprocher', f: ['Approcher les cartes d\'un sujet', 'Flora t\'emmène, entoure, rassemble', 'Plier le temps avec Flora'] },
    { dit: 'Tu entoures un passage du doigt, et je fais venir ce qui lui répond ailleurs dans ta vie.', p: 'rapprocher', f: ['Appeler les sœurs', 'Le relief', 'Photos, TikTok, notes : ce qui vient d\'ailleurs', 'La première fois, au fil du temps', 'Traduire, au verso, copier, les références', 'Avancer, reculer, plier jusqu\'au lasso d\'avant'] },
  ] },
  { titre: 'Te promener', points: [
    { dit: 'Je t\'emmène dans le temps : « emmène-moi en juin 2025 », « emmène-moi à ma plus vieille carte », « descends dans le présent ».', p: 'promener', f: ['Aller à un temps précis', 'Le vol de Flora', 'Revenir au présent'] },
    { dit: 'Avec tes doigts, tu glisses, tu t\'approches, tu inclines la vue ou tu passes derrière.', p: 'promener', f: ['Glisser et pincer', 'Incliner la vue', 'Vue normale et Tout voir', 'Voir à travers', 'Le temps resserré', 'De dos', 'Debout', 'Les curseurs de Voir', 'Z au hasard'] },
    { dit: 'De près, une carte s\'ouvre : tu la lis au complet, et tu écris au dos.', p: 'promener', f: ['S\'approcher d\'une carte', 'Écrire au dos d\'une carte', 'Les fenêtres à roulette', 'Les fleurs sur la nuit', 'Le guide dans l\'espace'] },
  ] },
  { titre: 'Faire entrer et garder', points: [
    { dit: 'Je garde ce que tu me dis, à sa date : « garde-moi ça : le fleuve était gelé ce matin ».', p: 'garder', f: ['Écrire au présent', 'Planter un message de Flora', 'L\'assistant du téléphone', 'La correction de ce que tu dictes'] },
    { dit: 'Tu me donnes un lien, une photo ou une vidéo depuis n\'importe quelle application : Partager, puis Florilège.', p: 'accueillir', f: ['Partager vers Florilège', 'Les vidéos TikTok partagées', 'Garder une vidéo vue dans TikTok', 'Lier dès la capture', 'L\'aperçu des liens', 'Revoir un lien'] },
    { dit: 'Tu en fais entrer beaucoup d\'un coup (photos, agenda, TikTok, conversations avec des IA) : ⋯ › tout › Ouvrir.', p: 'accueillir', f: ['Les photos du téléphone', 'L\'agenda du téléphone', 'L\'export TikTok', 'Les versos TikTok', 'Les conversations Perplexity', 'Les sessions ailleurs', 'Les sessions qui ont répondu', 'La photo d\'une session', 'Les démonstrations'] },
    { dit: 'Je remets les images qui manquent à tes vidéos : « répare les images de la semaine ».', p: 'accueillir', f: ['Réparer les images en série', 'Réparer l\'image d\'une vidéo', 'Les images des vidéos TikTok'] },
  ] },
  { titre: 'Relier et ranger', points: [
    { dit: 'Je relie deux cartes : « relie ma note de ce matin avec la vidéo du pain ». « Montre-moi tous les liens » les trace.', p: 'relier', f: ['Lier deux cartes', 'Voir les liens', 'Voir tous les liens', 'Flora apprend des liens', 'Les liens élastiques', 'Déplacer ce qui est relié'] },
    { dit: 'Avant de ranger, je contrôle une période : les images qui manquent, les textes trop minces, et de quoi les compléter. « Contrôle les trois derniers jours ».', p: 'menage', f: ['Le contrôle avant de ranger'] },
    { dit: 'Je compte où en est ton espace, ce qui est relié et ce qui reste : « où en est mon espace ? ».', p: 'menage', f: ['L\'état de ton espace'] },
    { dit: 'Je garde l\'ordre de tes thèmes, de gauche à droite. Placer les cartes dedans est en pause.', p: 'menage', f: ['Tes cartes dans ton ordre'] },
    { dit: 'Je range avec toi, un petit groupe à la fois : « range mes notes de la semaine ». Tu peux aussi déplacer une carte du doigt.', p: 'menage', f: ['Ranger avec Flora', 'Déplacer une carte à la main', 'Porter une carte avec Flora', 'La profondeur d\'une carte'] },
    { dit: 'Je place côte à côte ce qui se ressemble, et tu nommes les grandes régions de ta vie : « lis le passé récent », « mes jardins ».', p: '', f: ['Lire le passé récent', 'Les jardins', 'Les aires de Flora', 'La largeur par le sens', 'L\'entrevue', 'Vectoriser les conversations', 'Les vidéos par le sens', 'Les notes par le sens', 'L\'agenda par le sens', 'La revue des amas', 'Les centres d\'intérêt', 'La place des groupes en X'] },
    { dit: 'J\'efface une carte de trop : « supprime la note sur les courges ». Elle attend dans « la corbeille » si tu changes d\'idée.', p: 'menage', f: ['Effacer, la corbeille'] },
  ] },
  { titre: 'Travailler sans toi', points: [
    { dit: 'Je lis tes cartes sur un sujet et j\'écris une page : « fais-moi un dossier sur le jardin », « fais le bilan de la semaine ».', p: 'missions', f: ['Les missions de Flora'] },
    { dit: 'J\'envoie mes filles chercher des cartes à relier, des doubles, ce que tu voulais faire : « envoie la relieuse ». Tu acceptes ou tu refuses chaque trouvaille.', p: 'filles', f: ['Les filles de Flora'] },
    { dit: 'Je guette un sujet et je te fais signe : « dis-moi quand je reparle du piano ».', p: 'guetter', f: ['Ce que Flora guette', 'Les nouvelles de Flora'] },
    { dit: 'Je ramène un vieux passage qui répond à ce que tu vis, une fois par jour au plus. « Qu\'est-ce que le passé en dit ? » le demande ; « arrête les visites » y met fin.', p: 'visites', f: ['Une visite du passé'] },
  ] },
  { titre: 'Hors de Florilège', points: [
    { dit: 'Je lis la page où tu es et je la résume : touche-moi deux fois.', p: 'ecran', f: ['« Qu\'est-ce que tu vois ? »', 'La pastille par-dessus l\'écran', 'Ce que vaut une vidéo YouTube', 'L\'appli d\'avant', 'Les fenêtres des applis'] },
    { dit: 'Je prends un passage que tu entoures, pour en parler ou le garder : appuie longtemps sur moi, et emmène-moi autour.', p: 'ecran', f: ['Le lasso hors de Florilège', 'Le surligneur', 'Les lemmes dehors', 'Les fleurs vues à l\'écran'] },
    { dit: 'Je prépare des cartes à coller dans une autre IA : « fais-moi un bouquet sur mon dos ».', p: 'bouquet', f: ['Le bouquet', 'Écrire à ta place', 'Le sommaire d\'une session'] },
    { dit: 'Je colle une longue liste de DOI, un par page. « Arrête » m\'arrête.', p: 'coller', f: ['Des DOI à coller un à un'] },
  ] },
  { titre: 'Entre nous', points: [
    { dit: 'Je retiens ce que tu m\'apprends : « retiens que mon voisin s\'appelle Hubert ». « Qu\'est-ce que tu as appris ? » montre tout.', p: 'apprendre', f: ['Flora apprend'] },
    { dit: 'Je te dis où j\'en suis : « la sauvegarde date de quand ? », « où en sont tes filles ? ».', p: 'repondre', f: ['Demander à Flora où elle en est'] },
    { dit: 'On se parle, et tu me règles à ta façon : « tes pièces », « qu\'est-ce que tu fais sans demander ? ».', p: '', f: ['Parler à Flora', 'Discuter avec Flora de ce qu\'elle sait faire', 'Flora, la pastille et sa bulle', 'Les réponses à toucher', 'Les cartes qui se replient', 'Le guide de Flora', 'Ce que Flora fait sans demander', 'Dire une commande à ta façon', 'Les pièces de Flora', 'Le wiki de Flora', 'Flora sur le téléphone', 'Flora regarde une vidéo'] },
  ] },
  { titre: 'L\'application', points: [
    { dit: 'Je sauvegarde ta carte dans un dossier de ton téléphone : ⋯ › tout › Outils › Sauvegarde.', p: '', f: ['La sauvegarde'] },
    { dit: 'L\'application se tient à jour, et des outils la surveillent : « es-tu à jour ? ».', p: '', f: ['Installer l\'application', 'Une page toujours à jour', 'Quand l\'appli tombe', 'Mesures', 'Parcours', 'Les essais', 'Le labo du surplomb'] },
  ] },
];
const LETTRES = 'abcdefgh';
// Un ordre clair, comme ceux que la liste cite : en ligne aussi, il prend la voie sûre (flora-voie.js), qui propose sans
// que l'IA improvise. Si elle ne conclut pas, l'IA prend la suite. p : la phrase sans accents, entre espaces.
export const ordreClair = p => p.trim().split(' ').length <= 16 && /^ (?:(?:ok|bon|flora|pis|et|s il te plait) )*(?:emmene moi|ramene moi|rassemble|relie|garde moi (?:ca|ceci)|retiens (?:que|qu)|range (?:mes|les|ce que)|(?:supprime|efface|enleve) (?:la|le|les|ma|mon|mes)) /.test(p);
const typo = t => t.replace(/« /g, '«\u00a0').replace(/ (?=[»:;?])/g, '\u00a0');   // un guillemet ne finit pas une ligne tout seul
export const TOUTES = [...new Set(INVENTAIRE.flatMap(g => g.points.flatMap(x => x.f)))];
// Ce qui touche aux jardins et aux aires ne va jamais à l'IA (ce que la personne y a mis est entre elle et Flora).
const POUR_NOUS = new Set(['Les jardins', 'Les aires de Flora']);
export const pourIA = () => INVENTAIRE.map((g, k) => g.points.map((x, i) => `- ${k + 1}${LETTRES[i]} ${g.titre} : ${x.dit.replace(', « mes jardins »', '')} (${x.f.filter(t => !POUR_NOUS.has(t)).join(' ; ')})`).join('\n')).join('\n');

const enListe = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} et ${l.at(-1)}`;
const petit = t => /^(?:Les?|La|L'|Des|Une?|Ce|Flora) /.test(t.replace(/^L'/, 'L\' ')) && !/^Flora/.test(t) ? t[0].toLowerCase() + t.slice(1) : t;
const jour = (t, maintenant) => new Date(t).toDateString() === new Date(maintenant).toDateString() ? 'aujourd\'hui' : `le ${new Date(t).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long' })}`;
const ETATS = { vert: 'ça marche', jaune: 'marche en partie', orange: 'pas encore éprouvé', rouge: 'en pause ou en panne' };

// Ce qui a changé depuis la dernière liste. vue : { quand, c: { titre: couleur }, dit: [ce qu'on a dit de neuf] }.
// Redemandée le même jour, la liste redit les mêmes nouvelles.
export function changements(vue, couleurs, maintenant = Date.now()) {
  const c = couleurs || {};
  if (!vue?.c || !Object.keys(c).length) return { neuf: [], vue: Object.keys(c).length ? { quand: maintenant, c, dit: [] } : vue || null };
  const nouvelles = Object.keys(c).filter(t => !(t in vue.c)), marchent = Object.keys(c).filter(t => vue.c[t] && vue.c[t] !== 'vert' && c[t] === 'vert');
  const retour = Object.keys(c).filter(t => vue.c[t] === 'rouge' && c[t] !== 'rouge' && c[t] !== 'vert'), pause = Object.keys(c).filter(t => vue.c[t] && vue.c[t] !== 'rouge' && c[t] === 'rouge');
  const neuf = [nouvelles.length && `nouveau, ${enListe(nouvelles.map(petit))}`, marchent.length && `ça marche maintenant, ${enListe(marchent.map(petit))}`, retour.length && `de retour, ${enListe(retour.map(petit))}`, pause.length && `en pause maintenant, ${enListe(pause.map(petit))}`].filter(Boolean);
  if (!neuf.length && maintenant - vue.quand < 12 * 3600e3) return { neuf: vue.dit || [], vue };
  return { neuf, depuis: vue.quand, vue: { quand: maintenant, c, dit: neuf } };
}

// La liste, d'un coup. couleurs : { titre: 'vert'|'jaune'|'orange'|'rouge' }, celles du manuel, lues à l'instant.
export function laListe({ couleurs = {}, vue = null, maintenant = Date.now() } = {}) {
  const connues = Object.keys(couleurs), n = new Set([...TOUTES, ...connues]).size, rouge = t => couleurs[t] === 'rouge';
  const l = [`Voici tout ce que je sais faire : ${n} fonctions, rangées en ${INVENTAIRE.length}. Dis un numéro, « 3b » par exemple, et je t'ouvre ce qu'il y a dedans.`];
  INVENTAIRE.forEach((g, k) => { l.push(`**${k + 1}. ${g.titre}**`); g.points.forEach((x, i) => l.push(`**${k + 1}${LETTRES[i]}.** ${x.dit}${x.f.every(rouge) ? ' (En pause ou en panne pour l\'instant.)' : ''}`)); });
  const k = INVENTAIRE.length, oubliees = connues.filter(t => !TOUTES.includes(t));
  if (oubliees.length) l.push(`**Et aussi :** ${enListe(oubliees.map(petit))}.`);
  l.push(`**${k + 1}. Ce que je ne fais pas :** regarder une vidéo (d'un TikTok, je n'ai que la légende), chercher sur Internet, écrire à quelqu'un, faire sonner une alarme.`);
  if (connues.length) {
    const c = x => connues.filter(t => couleurs[t] === x).length;
    l.push(`**${k + 2}. Où ça en est :** ${c('vert')} marchent, ${c('jaune')} marchent en partie, ${c('orange')} ne sont pas encore éprouvées, ${c('rouge')} sont en pause ou en panne (${enListe(connues.filter(rouge).map(petit))}).`);
  }
  const ch = changements(vue, couleurs, maintenant);
  if (vue?.c && connues.length) l.push(`**${k + 3}. Depuis la dernière fois** (${jour(ch.depuis || vue.quand, maintenant)}) : ${ch.neuf.length ? ch.neuf.join(' ; ') : 'rien n\'a changé'}.`);
  l.push('C\'est tout, rien n\'y manque. Tu n\'as pas à retenir cette liste : redemande-la-moi quand tu veux, et je te dirai ce qui a changé depuis.');
  return { texte: typo(l.join('\n\n')), vue: ch.vue };
}

// « 3b », « le 3 », « 2a et 5c » → [[3, 'b']], [[3, '']], [[2, 'a'], [5, 'c']]. p : la phrase sans accents, entre espaces.
const NOMBRES = { un: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8 }, SONS = { be: 'b', ce: 'c', de: 'd' };
const DEVANT = '(?:(?:ok|bon|et|pis|puis|flora|ouvre|montre|explique|detaille|dis|parle|moi|m en|plus|sur|le detail|details?|du|de|le|la|les|numero|point|c est quoi|qu est ce que c est|va pour|vas y pour|avec) )*';
const UN = '(?:\\d{1,2}|un|deux|trois|quatre|cinq|six|sept|huit) ?(?:[a-h]|be|ce|de)?';
const NUMEROS = new RegExp(`^ ${DEVANT}(${UN}(?: (?:(?:et|puis|ou) )?${UN}){0,3})(?: (?:s il te plait|svp|stp|merci|flora))* $`);
export function numeros(p) {
  const m = p.match(NUMEROS);
  if (!m) return null;
  const l = [...m[1].matchAll(/(\d{1,2}|un|deux|trois|quatre|cinq|six|sept|huit) ?(be|ce|de|[a-h])?(?= |$)/g)].map(x => [NOMBRES[x[1]] || +x[1], SONS[x[2]] || x[2] || '']);
  return l.length && l.every(([k, a]) => INVENTAIRE[k - 1] && (!a || INVENTAIRE[k - 1].points[LETTRES.indexOf(a)])) ? l : null;
}

// Un point ouvert : chacune de ses fonctions, où elle en est, et ce que le guide en dit.
export function ouvrir(refs, { couleurs = {}, fiches = {}, debut = t => t } = {}) {
  const l = []; let dernier = null;
  const une = (t, max) => `**${t}**${ETATS[couleurs[t]] ? ` (${ETATS[couleurs[t]]})` : ''}${fiches[t] ? ` : ${debut(fiches[t], max)}` : ''}`;
  for (const [k, a] of refs) {
    const g = INVENTAIRE[k - 1];
    if (a) { const x = g.points[LETTRES.indexOf(a)]; dernier = x; l.push(`**${k}${a}.** ${x.dit}`, ...x.f.map(t => une(t, x.f.length > 6 ? 170 : x.f.length > 2 ? 300 : 700))); }
    else { l.push(`**${k}. ${g.titre}**`); g.points.forEach((x, i) => l.push(`**${k}${LETTRES[i]}.** ${x.dit}\n${x.f.map(t => `${t}${ETATS[couleurs[t]] ? ` (${ETATS[couleurs[t]]})` : ''}`).join(' · ')}`)); l.push(`Dis « ${k}a » pour en ouvrir un.`); }
  }
  return { texte: typo(l.join('\n\n')), pouvoir: dernier?.p || '' };
}
