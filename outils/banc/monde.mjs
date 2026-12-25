// La carte inventée du banc de Flora : une vie qui n'existe pas (tout est faux :
// noms, lieux, conversations), assez fournie pour qu'on puisse y chercher, s'y
// tromper, y confondre deux cartes voisines. Les cartes ont la forme que lit
// docs/app/flora-scene.js, qui sert ici telle quelle : le banc éprouve le vrai
// chemin, identifiants compris.

const T = s => new Date(s).getTime();       // heure locale (le banc fixe le fuseau)
export const MAINTENANT = T('2026-12-10T14:20:00');

// sorte, date, titre ou texte, puis ce que la carte contient
const conv = (quand, titre, question, verso, tours, source = 'Claude') => ({ conv: true, t: T(quand), titre, question, verso, source, uuid: 'u' + T(quand).toString(36), lien: 'conv:' + T(quand), tours });
const note = (quand, texte) => ({ ecrit: true, t: T(quand), texte, lien: 'ecrit:' + T(quand) });
const video = (quand, auteur, description, texte = '') => ({ tiktok: true, t: T(quand), auteur, lien: 'https://exemple.invalid/v/' + T(quand), machine: { auteur, description, texte } });
const photo = (quand, nom, verso = '') => ({ photo: true, t: T(quand), nom, lien: 'photo:' + nom, dos: verso });
const agenda = (quand, titre, texte = '') => ({ agenda: true, t: T(quand), titre, texte, lien: 'agenda:' + T(quand) });

const CARTES = [
  // ── le potager ──
  conv('2024-03-02T09:10', 'Semis de tomates à l\'intérieur', 'Quand semer mes tomates pour un balcon au nord-est ?', 'Six à huit semaines avant la dernière gelée, donc fin mars. Lumière 14 heures par jour, terreau léger.',
    [['Personne', 'Quand semer mes tomates pour un balcon au nord-est ?'], ['Claude', 'Six à huit semaines avant la dernière gelée, donc fin mars. Donne-leur 14 heures de lumière, un terreau léger, et repique quand la deuxième paire de feuilles sort.'], ['Personne', 'Et les variétés ?'], ['Claude', 'Pour un balcon frais : Sub-Arctic Plenty, Glacier, ou des tomates cerises comme Black Cherry.']]),
  note('2024-05-18T18:40', 'Plants de tomates sortis sur le balcon.\nIl faisait encore frais, j\'ai mis un voile. Trois Glacier, deux Black Cherry.'),
  photo('2024-08-11T10:05', 'balcon-tomates.jpg', 'Première récolte. Onze tomates cerises, mangées debout.'),
  conv('2025-04-11T20:30', 'Compost de cuisine sans odeur', 'Mon bac à compost sent mauvais, que faire ?', 'Trop d\'humide : ajoute du carton brun déchiré et remue tous les trois jours.',
    [['Personne', 'Mon bac à compost sent mauvais, que faire ?'], ['Claude', 'Trop d\'humide. Ajoute du carton brun déchiré, remue tous les trois jours, évite les agrumes en quantité.']]),
  video('2025-04-20T22:15', 'jardin.de.poche', 'Faire son compost en appartement avec un seau #compost #balcon', 'Aujourd\'hui on fabrique un composteur avec un seau de vingt litres.'),
  note('2026-06-02T07:50', 'Les courges prennent toute la place. L\'an prochain, une seule.'),

  // ── le pain ──
  conv('2025-01-14T19:00', 'Levain qui ne lève pas', 'Mon levain a trois semaines et ne double jamais. Pourquoi ?', 'Température trop basse. Vise 25 degrés et nourris-le à parts égales deux fois par jour pendant quatre jours.',
    [['Personne', 'Mon levain a trois semaines et ne double jamais. Pourquoi ?'], ['Claude', 'Ta cuisine est sans doute trop fraîche. Vise 25 degrés, nourris-le à parts égales deux fois par jour pendant quatre jours, avec un peu de farine de seigle.'], ['Personne', 'Au four éteint, lumière allumée ?'], ['Claude', 'Oui, c\'est parfait : environ 26 degrés.']]),
  video('2025-01-20T23:02', 'fournil.du.coin', 'Façonner une miche en 40 secondes #pain #levain', 'On replie vers le centre, on tourne, on resserre.'),
  photo('2025-02-08T12:30', 'miche-ratee.jpg', 'Plate comme une galette. Le goût y était.'),
  photo('2025-03-01T11:45', 'miche-reussie.jpg', 'Elle chante en refroidissant.'),
  conv('2026-11-29T10:15', 'Pain de seigle pour Noël', 'Une recette de pain de seigle aux noix que je peux congeler ?', 'Seigle 60 %, levain, noix grillées, mélasse. Se congèle tranché, deux mois.',
    [['Personne', 'Une recette de pain de seigle aux noix que je peux congeler ?'], ['ChatGPT', 'Seigle 60 %, blé 40 %, levain, noix grillées, une cuillère de mélasse. Cuis 50 minutes. Il se congèle tranché, deux mois.']], 'ChatGPT'),

  // ── le violoncelle ──
  conv('2023-09-05T21:20', 'Apprendre le violoncelle à quarante ans', 'Est-ce trop tard pour commencer le violoncelle ?', 'Non. Vingt minutes par jour valent mieux que deux heures le dimanche. Loue l\'instrument la première année.',
    [['Personne', 'Est-ce trop tard pour commencer le violoncelle à quarante ans ?'], ['Claude', 'Non. Vingt minutes par jour valent mieux que deux heures le dimanche. Loue l\'instrument la première année, et prends un professeur au moins pour la tenue de l\'archet.']]),
  agenda('2023-09-19T17:30', 'Premier cours de violoncelle', 'Chez Odile, apporter la colophane'),
  note('2024-02-10T21:55', 'Odile dit que mon pouce serre. Relâcher le pouce, tout le bras suit.\nC\'est vrai aussi hors du violoncelle.'),
  video('2024-11-03T22:40', 'cordes.graves', 'La sarabande de la suite no 5, lente #violoncelle #bach', ''),
  agenda('2026-06-14T14:00', 'Petit concert des élèves d\'Odile', 'Jouer la gavotte'),
  note('2026-06-14T19:20', 'J\'ai joué la gavotte. Les mains tremblaient jusqu\'à la huitième mesure, puis plus du tout.'),

  // ── le chien ──
  photo('2022-10-30T15:00', 'biscuit-premier-jour.jpg', 'Biscuit, le jour où on est allés le chercher. Il a dormi dans ma botte.'),
  conv('2022-11-12T08:15', 'Chiot qui mord les mains', 'Mon chiot me mord les mains quand on joue, comment arrêter ça ?', 'Arrête le jeu net à chaque morsure, dix secondes, et propose un jouet.',
    [['Personne', 'Mon chiot me mord les mains quand on joue, comment arrêter ça ?'], ['Claude', 'Arrête le jeu net à chaque morsure, dix secondes de silence, puis propose un jouet à mâcher. Tout le monde à la maison doit faire pareil.']]),
  agenda('2026-12-15T10:30', 'Vétérinaire, vaccin de Biscuit', 'Apporter le carnet'),
  photo('2026-08-02T18:25', 'biscuit-fleuve.jpg', 'Biscuit a découvert les vagues.'),

  // ── le déménagement ──
  conv('2026-02-03T12:00', 'Lettre de résiliation de bail', 'Aide-moi à écrire une lettre pour quitter mon appartement au 30 juin.', 'Lettre courte, date de fin, demande d\'accusé de réception, à envoyer en recommandé.',
    [['Personne', 'Aide-moi à écrire une lettre pour quitter mon appartement au 30 juin.'], ['Claude', 'Madame, je vous informe que je ne renouvellerai pas mon bail, qui prend fin le 30 juin 2026. Merci d\'accuser réception de cette lettre. Envoie-la en recommandé.']]),
  note('2026-02-20T23:10', 'Peur de quitter cette cuisine. Tout ce que j\'ai compris, je l\'ai compris debout devant cet évier.'),
  agenda('2026-06-30T09:00', 'Déménagement', 'Camion à 9 h, clés chez la propriétaire à 16 h'),
  photo('2026-07-01T06:10', 'fenetre-fleuve.jpg', 'Première lumière dans le nouvel appartement. On voit le fleuve.'),
  conv('2026-07-09T20:45', 'Isoler une fenêtre ancienne', 'Comment isoler une fenêtre à guillotine sans la remplacer ?', 'Coupe-froid en V, pellicule thermorétractable, et rideau épais la nuit.',
    [['Personne', 'Comment isoler une fenêtre à guillotine sans la remplacer ?'], ['Gemini', 'Un coupe-froid en V sur les côtés, une pellicule thermorétractable l\'hiver, un rideau épais la nuit. Compte quarante dollars par fenêtre.']], 'Gemini'),

  // ── l'italien ──
  conv('2025-10-06T07:30', 'Le subjonctif italien', 'Explique-moi quand utiliser le congiuntivo.', 'Après penser, croire, vouloir, et après « benché ». Dans la langue parlée, beaucoup l\'évitent.',
    [['Personne', 'Explique-moi quand utiliser le congiuntivo.'], ['Claude', 'Après penso che, credo che, voglio che, et après benché. Dans la langue parlée, beaucoup de gens l\'évitent.']]),
  video('2025-10-19T21:33', 'parla.piano', 'Dix gestes italiens et leur sens #italiano', 'Ma che vuoi, avec la main comme une poire.'),
  note('2026-12-04T22:05', 'Rêvé en italien pour la première fois. Je cherchais une gare et je savais demander.'),

  // ── le sommeil, l'inquiétude ──
  conv('2024-01-22T03:40', 'Réveil à trois heures', 'Je me réveille à trois heures toutes les nuits, l\'esprit en feu.', 'Sors du lit après vingt minutes, lumière basse, écris la pensée qui tourne, et recouche-toi quand le sommeil revient.',
    [['Personne', 'Je me réveille à trois heures toutes les nuits, l\'esprit en feu.'], ['Claude', 'Sors du lit après vingt minutes. Lumière basse, écris la pensée qui tourne, recouche-toi quand le sommeil revient. Tiens la même heure de lever.']]),
  note('2024-01-29T03:25', 'Trois heures encore. La pensée de cette nuit : et si je n\'avais plus rien à apprendre.'),
  conv('2025-11-17T04:05', 'Insomnie et lumière du matin', 'Est-ce que la lumière du matin aide vraiment l\'insomnie ?', 'Oui, trente minutes dehors avant neuf heures avancent l\'horloge interne.',
    [['Personne', 'Est-ce que la lumière du matin aide vraiment l\'insomnie ?'], ['Claude', 'Oui. Trente minutes dehors avant neuf heures avancent l\'horloge interne ; l\'effet se voit au bout d\'une à deux semaines.']]),
  note('2026-12-08T03:50', 'Réveil à trois heures, mais calme. J\'ai écouté le fleuve.'),

  // ── les étoiles ──
  conv('2025-08-12T23:50', 'Voir les Perséides en ville', 'Où regarder pour voir les Perséides ?', 'Vers le nord-est après minuit, dos au lampadaire, vingt minutes pour habituer les yeux.',
    [['Personne', 'Où regarder pour voir les Perséides ?'], ['Claude', 'Vers le nord-est après minuit, dos aux lampadaires. Laisse vingt minutes à tes yeux.']]),
  note('2025-08-13T01:30', 'Neuf étoiles filantes. La septième a laissé une trace.'),

  // ── cette semaine ──
  video('2026-12-05T21:10', 'atelier.lent', 'Réparer une chaise paillée #reparation #chaise', 'On trempe le jonc une heure.'),
  video('2026-12-06T20:44', 'fournil.du.coin', 'Bûche de seigle roulée #noel #pain', 'On roule tant que c\'est tiède.'),
  video('2026-12-07T23:18', 'nuit.claire', 'Repérer Orion en trois étoiles #astronomie', 'Trois étoiles en ligne, c\'est la ceinture.'),
  video('2026-12-09T22:02', 'atelier.lent', 'Affûter un couteau sur une assiette #couteau', 'Le dessous de l\'assiette n\'est pas émaillé.'),
  photo('2026-12-09T16:35', 'neige-quai.jpg', 'Première neige qui reste.'),
  conv('2026-12-09T19:40', 'Cadeau pour Odile', 'Une idée de cadeau pour ma prof de violoncelle, moins de cinquante dollars ?', 'Un carnet de papier à musique relié, une colophane de qualité, ou un pain de seigle fait maison.',
    [['Personne', 'Une idée de cadeau pour ma prof de violoncelle, moins de cinquante dollars ?'], ['Claude', 'Un carnet de papier à musique relié, une bonne colophane, ou ton pain de seigle dans un linge.']]),
  note('2026-12-10T08:10', 'Offrir le pain de seigle à Odile. Le faire samedi.'),
];

const plier = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Ce que la carte (florilege.js) prête à flora-scene.js, sans écran.
// regard : { ids: indices visibles, fixee: indice } ; les plus grandes d'abord.
export function fabriquerMonde() {
  const S = [...CARTES].sort((a, b) => a.t - b.t).map((s, i) => ({ ...s, i }));
  const champs = s => [
    { nom: 'titre', poids: 5, t: s.titre || s.nom || '' },
    { nom: 'texte', poids: 3, t: s.texte || '' },
    { nom: 'verso', poids: 4, t: s.dos || s.verso || '' },
    { nom: 'question', poids: 3, t: s.question || '' },
    { nom: 'conversation', poids: 2, t: (s.tours || []).map(x => x[1]).join('\n') },
    { nom: 'description', poids: 3, t: s.machine ? [s.machine.auteur, s.machine.description, s.machine.texte].join(' ') : '' },
  ].filter(c => c.t).map(c => ({ ...c, p: plier(c.t) }));
  const index = S.map(champs);
  // la même règle que florilege.js, chercherMots : tous les mots, les plus parlantes d'abord
  function chercherMots(question) {
    const mots = plier(question).split(/\s+/).filter(m => m.length > 1 || /\d/.test(m));
    if (!mots.length) return [];
    const r = [];
    index.forEach((cs, i) => {
      let score = 0, meilleur = null;
      for (const m of mots) {
        let vu = false;
        for (const c of cs) if (c.p.includes(m)) { vu = true; score += c.poids; if (!meilleur || c.poids > meilleur.poids) meilleur = c; }
        if (!vu) return;
      }
      r.push({ i, score: score + S[i].t / 1e13, champ: meilleur });
    });
    return r.sort((a, b) => b.score - a.score).slice(0, 60);
  }
  const indice = motif => { const k = S.findIndex(s => plier([s.titre, s.texte, s.nom, s.machine?.description].join(' ')).includes(plier(motif))); if (k < 0) throw new Error('carte introuvable au monde : ' + motif); return k; };
  const parUuid = new Map(S.filter(s => s.uuid).map(s => [s.uuid, s]));
  return { S, chercherMots, indice, versoDe: lien => S.find(s => s.lien === lien)?.dos || '', machineDe: s => s.machine || null, lireConversation: async u => parUuid.get(u)?.tours || null };
}
