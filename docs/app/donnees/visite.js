// Le contenu inventé de l'espace de la visite (visite-contenu.js) : une vie
// inventée de plus, autour de la vie riche des démonstrations (le jardin, la
// cuisine, la musique, le voyage, la lecture). Tout est inventé : personne,
// lieu ou conversation ne vient d'une vraie vie. Les dates sont comptées depuis
// l'entrée dans la visite, pour que le présent soit toujours au bas de l'espace.
// Pas de liens http dans les écrits : l'application irait chercher leur aperçu.

const H = 3600e3, J = 24 * H;

// à 21 h 10, il y a 3 jours → heure(m, 3, 21, 10)
function heure(maintenant, joursAvant, h, min = 0) {
  const d = new Date(maintenant - joursAvant * J);
  d.setHours(h, min, 0, 0);
  return d.getTime();
}

// ── les conversations : la carte (fichier léger) et le corps (tour par tour) ──
const CONVERSATIONS = [
  { uuid: 'visite-tomates', jours: 41, h: 8, min: 20, source: 'perplexity', titre: 'Semer des tomates sur un balcon',
    tours: [
      ['personne', 'Quand semer des tomates sur un balcon orienté plein sud, en climat assez frais ?'],
      ['ia', 'Sur un balcon plein sud, le plus simple est de **semer à l\'intérieur** six à huit semaines avant les dernières gelées, puis de sortir les plants quand les nuits restent au-dessus de 10 °C.\n\n- **Semis** : godets au chaud (20 à 25 °C), près d\'une fenêtre.\n- **Repiquage** : quand deux vraies feuilles sont là.\n- **Sortie** : d\'abord quelques heures par jour, pour les habituer.\n\nPréfère les variétés cerises ou naines : elles supportent mieux les pots.'],
      ['personne', 'Et quelle taille de pot ?'],
      ['ia', 'Au moins **20 litres par pied** pour une tomate cerise, davantage pour une grosse tomate. Un pot trop petit sèche en une journée de soleil.'],
      ['personne', 'Il faut les tuteurer ?'],
      ['ia', 'Oui, dès la plantation : un tuteur planté tout de suite n\'abîme pas les racines. Attache la tige sans serrer, avec un lien souple, tous les vingt centimètres.\n\nPour les tomates cerises, une simple ficelle tendue depuis la rambarde suffit souvent.'],
      ['personne', 'Combien d\'eau en plein été ?'],
      ['ia', 'Sur un balcon plein sud, **chaque jour**, de préférence le soir, au pied et jamais sur les feuilles. Un paillage (paille, tontes sèches) garde la fraîcheur et évite la terre craquelée.\n\nSi les feuilles du bas jaunissent, c\'est souvent trop d\'eau plutôt que pas assez.'],
      ['personne', 'Et les gourmands, je les enlève ?'],
      ['ia', 'Pour les grosses tomates, oui : pince les pousses qui naissent entre la tige et les feuilles, elles prennent de la force aux fruits. Pour les tomates cerises, tu peux en laisser quelques-uns : la plante sera plus touffue, avec beaucoup de petits fruits.'],
    ] },
  { uuid: 'visite-guitare', jours: 27, h: 22, min: 5, source: 'claude', titre: 'Apprendre la guitare à quarante ans',
    tours: [
      ['personne', 'Je voudrais apprendre la guitare à quarante ans, avec vingt minutes par jour. C\'est réaliste ?'],
      ['ia', 'Oui, tout à fait. Vingt minutes **chaque jour** valent mieux que deux heures le dimanche.\n\n1. Les premières semaines : trois accords (sol, do, ré) et le passage de l\'un à l\'autre.\n2. Ensuite : une chanson que tu aimes, même simplifiée.\n3. Les doigts font mal au début ; la corne vient en deux ou trois semaines.'],
      ['personne', 'Une chanson facile pour commencer ?'],
      ['ia', 'Cherche une chanson à trois accords que tu fredonnes déjà : le plaisir de la reconnaître fera plus pour ta régularité que n\'importe quelle méthode.'],
    ] },
  { uuid: 'visite-loire', jours: 19, h: 19, min: 40, source: 'perplexity', titre: 'Un voyage à vélo le long d\'un fleuve',
    tours: [
      ['personne', 'Je prépare une semaine de vélo le long d\'un fleuve, en sacoches, sans être sportif. Combien de kilomètres par jour ?'],
      ['ia', 'Pour une première fois, compte **40 à 60 km par jour** : assez pour avancer, assez peu pour flâner, visiter et t\'arrêter quand un village te plaît.\n\nGarde une journée sans vélo au milieu de la semaine.'],
    ] },
  { uuid: 'visite-roman', jours: 11, h: 21, min: 30, source: 'claude', titre: 'Un roman pour l\'hiver, lent et lumineux',
    tours: [
      ['personne', 'Je cherche un roman pour l\'hiver : lent, lumineux, où il ne se passe presque rien mais où tout compte.'],
      ['ia', 'Tu cherches peut-être un **roman de saison** : une maison, un jardin, des jours qui passent. Dis-moi deux livres que tu as aimés, et je te proposerai des voisins.'],
      ['personne', 'J\'ai aimé les livres où l\'on suit une famille sur plusieurs générations, et les carnets de jardin.'],
      ['ia', 'Alors cherche du côté des **chroniques familiales** et des **journaux de jardinier** : ils ont la même patience, une saison à la fois.'],
    ] },
  { uuid: 'visite-soupe', jours: 6, h: 17, min: 15, source: 'perplexity', titre: 'Une soupe de potiron pour huit',
    tours: [
      ['personne', 'Une soupe de potiron pour huit personnes, simple, avec ce qui reste du jardin ?'],
      ['ia', '**Pour huit** : 1,5 kg de potiron, 2 oignons, 2 pommes de terre, 1,5 litre de bouillon, un peu de crème.\n\n1. Faire revenir les oignons.\n2. Ajouter le potiron et les pommes de terre en morceaux, puis le bouillon.\n3. Cuire 25 minutes, mixer, ajouter la crème.\n\nQuelques feuilles de basilic du balcon au moment de servir.'],
    ] },
  { uuid: 'visite-basilic', jours: 3, h: 9, min: 5, source: 'perplexity', titre: 'Pourquoi les feuilles du basilic jaunissent',
    tours: [
      ['personne', 'Les feuilles de mon basilic jaunissent par le bas. Trop d\'eau ?'],
      ['ia', 'Le plus souvent, oui : **trop d\'eau, ou un pot qui ne s\'égoutte pas**. Laisse sécher le dessus de la terre entre deux arrosages.\n\nAvec l\'automne, le basilic souffre aussi du froid : rentre-le quand les nuits passent sous 10 °C.'],
    ] },
  { uuid: 'visite-journal', jours: 1, h: 22, min: 45, source: 'claude', titre: 'Tenir un journal chaque soir',
    tours: [
      ['personne', 'J\'aimerais écrire quelques lignes chaque soir, mais je ne sais jamais quoi dire.'],
      ['ia', 'Commence par **trois questions fixes** : qu\'est-ce que j\'ai vu aujourd\'hui ? qu\'est-ce qui m\'a fait du bien ? qu\'est-ce que je veux garder ?\n\nTrois lignes suffisent. Ce qui compte, c\'est de revenir le lendemain.'],
    ] },
];

// ── les écrits : notes, et une fleur (« 🌸 Fleur · AAAA-MM-JJ HH:MM » en tête) ──
const NOTES = [
  { jours: 9, h: 12, min: 40, texte: 'Le morceau entendu au marché, joué à l\'accordéon : en retrouver le nom.' },
  { jours: 4, h: 18, min: 10, texte: 'Rentrer le basilic avant le froid. Garder des graines de tomates cerises pour le printemps.' },
  { jours: 0.2, h: 8, min: 30, texte: 'Trois lignes hier soir. Ça tient.' },
];
const FLEUR = { jours: 2, h: 20, min: 15,
  texte: d => `🌸 Fleur · ${d}\nLe balcon et la cuisine se répondent\n\nCe qu'on sème au printemps finit dans la soupe d'octobre ; le basilic qui jaunit dit l'automne avant le calendrier. Les tomates, le basilic et la soupe de potiron sont une même saison, vue à trois moments.` };

// ── les photos : des scènes dessinées (outils/fabriquer_visite.py), 720 × 960 ──
const PHOTOS = [
  { nom: 'tomates', jours: 38, h: 11, min: 5 },
  { nom: 'guitare', jours: 26, h: 21, min: 50 },
  { nom: 'fleuve', jours: 17, h: 18, min: 20 },
  { nom: 'livre', jours: 10, h: 22, min: 10 },
  { nom: 'marche', jours: 5, h: 10, min: 15 },
  { nom: 'soupe', jours: 6, h: 19, min: 40 },
  { nom: 'basilic', jours: 3, h: 8, min: 50 },
];

// ── l'agenda : quelques rendez-vous autour d'aujourd'hui ──
const AGENDA = [
  { id: 'visite-guitare-1', titre: 'Cours de guitare', jours: 14, h: 18, min: 30, duree: 1, lieu: 'École de musique du quartier' },
  { id: 'visite-guitare-2', titre: 'Cours de guitare', jours: 7, h: 18, min: 30, duree: 1, lieu: 'École de musique du quartier' },
  { id: 'visite-marche', titre: 'Marché du samedi', jours: 5, h: 9, min: 0, duree: 2, lieu: 'Place du marché' },
  { id: 'visite-guitare-3', titre: 'Cours de guitare', jours: 0, h: 18, min: 30, duree: 1, lieu: 'École de musique du quartier' },
  { id: 'visite-diner', titre: 'Dîner chez Camille', jours: -2, h: 19, min: 30, duree: 3, lieu: 'Chez Camille', invites: ['Camille', 'Sam'] },
  { id: 'visite-train', titre: 'Train pour le départ à vélo', jours: -9, h: 7, min: 45, duree: 3, lieu: 'Gare centrale' },
];

const deuxChiffres = n => String(n).padStart(2, '0');
const enTete = t => { const d = new Date(t); return `${d.getFullYear()}-${deuxChiffres(d.getMonth() + 1)}-${deuxChiffres(d.getDate())} ${deuxChiffres(d.getHours())}:${deuxChiffres(d.getMinutes())}`; };

export function contenu(maintenant = Date.now()) {
  const conversations = {
    format: 'florilege-conversations-1', source: 'perplexity', adresse: '',
    conversations: CONVERSATIONS.map(c => {
      const t = heure(maintenant, c.jours, c.h, c.min);
      const premiere = c.tours.find(x => x[0] === 'ia');
      return { uuid: c.uuid, t, maj: t + 10 * 60e3, source: c.source, titre: c.titre, question: c.tours[0][1],
        verso: (premiere ? premiere[1] : '').replace(/[*_#]/g, '').slice(0, 280), n: c.tours.length, modele: '' };
    }),
  };
  const corps = CONVERSATIONS.map(c => ({ uuid: c.uuid, tours: c.tours }));
  const tf = heure(maintenant, FLEUR.jours, FLEUR.h, FLEUR.min);
  const ecrits = NOTES.map(n => ({ t: Math.min(maintenant - 60e3, heure(maintenant, n.jours, n.h, n.min)), texte: n.texte }))
    .concat([{ t: tf, texte: FLEUR.texte(enTete(tf)) }])
    .sort((a, b) => a.t - b.t);
  const agenda = {
    choisis: ['visite'], ecartes: [], lu: maintenant,
    evenements: AGENDA.map(e => {
      const debut = heure(maintenant, e.jours, e.h, e.min);
      return { id: e.id, titre: e.titre, debut, fin: debut + e.duree * H, journee: false, lieu: e.lieu || '',
        description: '', invites: e.invites || [], agenda: 'Mon agenda', agendaId: 'visite' };
    }),
  };
  // des cartes photo comme celles de photos.js, lues à leur adresse (photos.js : source)
  const photos = PHOTOS.map(p => {
    const t = heure(maintenant, p.jours, p.h, p.min);
    return { lien: 'photo:visite-' + p.nom, t, tPlantation: t, fundus: true, photo: true, chemin: `visite/${p.nom}.jpg`,
      url: new URL(`visite/${p.nom}.jpg`, import.meta.url).href, nom: `${p.nom}.jpg`, orientation: 1, sourceDate: 'visite',
      largeur: 720, hauteur: 960, vignette: null };
  });
  return { conversations, corps, ecrits, agenda, photos };
}
