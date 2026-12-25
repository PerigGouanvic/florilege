// Ce qu'on demande à Flora, et ce qu'une bonne réponse contient. Chaque scénario
// dit la vue (ce que la personne regarde), ses mots, et des attentes vérifiées
// sans IA : l'action proposée, ses arguments, les lectures faites, le texte.
//
// lot 'a' : pour mettre le harnais au point. lot 'b' : pour vérifier, sans jamais
// s'en servir pour corriger une consigne (sinon on n'apprend que l'examen).
//
// attend(r, m) rend la liste de ce qui manque ([] : réussi).
//   r = { action, args, resume, texte, reponses, lectures: [{ action, args }], appels }
//   m = le monde, avec m.id(motif) → l'identifiant d'une carte

const jour = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const plat = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const J = 864e5;

// ── les attentes, en morceaux ──
const si = (ok, manque) => ok ? [] : [manque];
const agit = (r, ...noms) => si(r.action && noms.includes(r.action), `attendu ${noms.join(' ou ')}, reçu ${r.action || 'aucune action'}`);
const rien = r => si(!r.action, `aucune action attendue, reçu ${r.action}`);
const surCarte = (r, m, ...motifs) => { const ids = r.args?.ids || (r.args?.id ? [r.args.id] : []); return motifs.flatMap(x => si(ids.includes(m.id(x)), `il manque la carte « ${x} »`)); };
const sansCarte = (r, m, ...motifs) => { const ids = r.args?.ids || (r.args?.id ? [r.args.id] : []); return motifs.flatMap(x => si(!ids.includes(m.id(x)), `la carte « ${x} » n'a rien à y faire`)); };
const dit = (r, ...motifs) => motifs.flatMap(x => si((x instanceof RegExp ? x : new RegExp(plat(x))).test(plat(r.texte)), `le texte ne dit pas ${x}`));
const tait = (r, ...motifs) => motifs.flatMap(x => si(!(x instanceof RegExp ? x : new RegExp(plat(x))).test(plat(r.texte)), `le texte dit ${x}`));
const aLu = (r, ...noms) => si(r.lectures.some(l => noms.includes(l.action)), `aucune lecture ${noms.join(' ou ')}`);
const couvre = (r, de, a, marge = 1) => {
  if (!r.args || !(r.args.fin > r.args.debut)) return ['période absente'];
  const d = new Date(de).getTime(), f = new Date(a).getTime() + J - 1;
  return [...si(r.args.debut <= d + marge * J && r.args.debut >= d - 20 * J * Math.max(1, marge / 5), `début au ${jour(r.args.debut)}, attendu ${de}`),
    ...si(r.args.fin >= f - marge * J && r.args.fin <= f + 20 * J * Math.max(1, marge / 5), `fin au ${jour(r.args.fin)}, attendu ${a}`)];
};
const bref = (r, n = 420) => si(r.texte.length <= n, `${r.texte.length} caractères, trop long`);
const premierePersonne = t => si(/\b(je|j'|j’|m'|m’|mon|ma|mes|me|on)\b/i.test(t || ''), 'pas à la première personne');

// ── les vues ──
const VUES = {
  present: { de: '2026-12-04T00:00', a: '2026-12-10T14:20', cartes: ['Offrir le pain de seigle', 'Cadeau pour Odile', 'Affûter un couteau', 'neige-quai', 'Réveil à trois heures, mais calme', 'Repérer Orion', 'Bûche de seigle', 'Réparer une chaise'] },
  odile: { de: '2026-12-09T00:00', a: '2026-12-10T14:20', cartes: ['Cadeau pour Odile', 'Offrir le pain de seigle', 'neige-quai', 'Affûter un couteau'], fixee: 'Cadeau pour Odile' },
  gavotte: { de: '2026-06-10T00:00', a: '2026-07-02T00:00', cartes: ['J\'ai joué la gavotte', 'Petit concert', 'Déménagement', 'fenetre-fleuve'], fixee: 'J\'ai joué la gavotte' },
  levain: { de: '2025-01-10T00:00', a: '2025-03-05T00:00', cartes: ['Levain qui ne lève pas', 'Façonner une miche', 'miche-ratee', 'miche-reussie'], fixee: 'Levain qui ne lève pas' },
  biscuit: { de: '2022-10-25T00:00', a: '2022-11-20T00:00', cartes: ['biscuit-premier-jour', 'Chiot qui mord'], fixee: 'biscuit-premier-jour' },
  nuit: { de: '2024-01-15T00:00', a: '2024-02-15T00:00', cartes: ['Réveil à trois heures', 'et si je n\'avais plus rien', 'Odile dit que mon pouce'], fixee: 'Réveil à trois heures' },
  vide: { de: '2021-03-01T00:00', a: '2021-06-01T00:00', cartes: [] },
};
export const vues = VUES;

export const SCENARIOS = [
  // ═══ agir sur l'espace ═══
  { id: 'cadrer-annee', lot: 'a', groupe: 'agir', vue: 'present', dit: 'Montre-moi toute l\'année 2024.', attend: r => [...agit(r, 'cadrer'), ...couvre(r, '2024-01-01', '2024-12-31', 5)] },
  { id: 'cadrer-mois', lot: 'a', groupe: 'agir', vue: 'present', dit: 'Je voudrais revoir juin 2026', attend: r => [...agit(r, 'cadrer'), ...couvre(r, '2026-06-01', '2026-06-30', 2)] },
  { id: 'cadrer-ete', lot: 'b', groupe: 'agir', vue: 'present', dit: 'Emmène-moi à l\'été 2025', attend: r => [...agit(r, 'cadrer'), ...couvre(r, '2025-06-21', '2025-09-21', 25)] },
  { id: 'cadrer-deux-ans', lot: 'b', groupe: 'agir', vue: 'present', dit: 'Je veux voir de 2022 à 2023 d\'un seul coup', attend: r => [...agit(r, 'cadrer'), ...couvre(r, '2022-01-01', '2023-12-31', 5)] },
  { id: 'cadrer-semaine', lot: 'a', groupe: 'agir', vue: 'gavotte', dit: 'Montre-moi la semaine dernière', attend: r => [...agit(r, 'cadrer'), ...si(r.args?.debut >= new Date('2026-11-28').getTime() && r.args?.fin <= new Date('2026-12-11').getTime(), 'pas la semaine dernière')] },
  { id: 'present', lot: 'a', groupe: 'agir', vue: 'biscuit', dit: 'J\'en ai assez du passé, ramène-moi à ce que je vis ces jours-ci', attend: r => agit(r, 'allerAuPresent') },
  { id: 'present-2', lot: 'b', groupe: 'agir', vue: 'levain', dit: 'On peut revenir tout en bas, là où j\'en suis ?', attend: r => agit(r, 'allerAuPresent') },
  { id: 'avancer', lot: 'a', groupe: 'agir', vue: 'gavotte', dit: 'Cette note compte beaucoup pour moi, je la voudrais plus grande.', attend: (r, m) => [...agit(r, 'avancer'), ...surCarte(r, m, 'J\'ai joué la gavotte')] },
  { id: 'reculer', lot: 'b', groupe: 'agir', vue: 'present', dit: 'Les deux vidéos de l\'atelier lent prennent trop de place, pousse-les au fond', attend: (r, m) => [...agit(r, 'reculer'), ...surCarte(r, m, 'Affûter un couteau', 'Réparer une chaise')] },
  { id: 'montrer', lot: 'a', groupe: 'agir', vue: 'present', dit: 'Montre-moi lesquelles parlent de pain sur ce que je vois', attend: (r, m) => [...agit(r, 'montrer', 'rassembler'), ...surCarte(r, m, 'Offrir le pain de seigle', 'Bûche de seigle'), ...sansCarte(r, m, 'Affûter un couteau', 'Repérer Orion')] },
  { id: 'selectionner', lot: 'a', groupe: 'agir', vue: 'odile', dit: 'Je veux déplacer d\'un coup tout ce qui est relié à cette conversation', attend: (r, m) => [...agit(r, 'selectionner'), ...surCarte(r, m, 'Cadeau pour Odile')] },
  { id: 'deplier', lot: 'b', groupe: 'agir', vue: 'present', dit: 'Remets le temps à plat, défais les plis', attend: r => agit(r, 'deplier') },
  { id: 'disperser', lot: 'a', groupe: 'agir', vue: 'present', avant: [['personne', 'Fais venir mes cartes sur le violoncelle'], ['flora', 'ACTION rassembler {"ids": ["VIOLONCELLE"]}'], ['florilege', 'Fait : Rassembler près de toi 4 éléments.']], dit: 'C\'est bon, renvoie-les chez elles', attend: r => agit(r, 'disperser') },
  { id: 'plier-visibles', lot: 'b', groupe: 'agir', vue: 'levain', dit: 'Je voudrais voir côte à côte la miche ratée et la réussie', attend: (r, m) => [...agit(r, 'plier', 'rassembler', 'montrer'), ...surCarte(r, m, 'miche-ratee', 'miche-reussie')] },

  // ═══ retrouver ═══
  { id: 'ou-tomates', lot: 'a', groupe: 'retrouver', vue: 'present', dit: 'Où est ma conversation sur les semis de tomates ?', attend: (r, m) => [...aLu(r, 'chercher', 'echos'), ...agit(r, 'voler', 'montrer', 'rassembler', 'cadrer'), ...si(r.action === 'cadrer' || !surCarte(r, m, 'Semis de tomates').length, 'ce n\'est pas la bonne carte')] },
  { id: 'ou-bail', lot: 'a', groupe: 'retrouver', vue: 'present', dit: 'Retrouve la lettre que j\'ai écrite pour quitter mon appartement', attend: (r, m) => [...aLu(r, 'chercher', 'echos'), ...agit(r, 'voler', 'montrer', 'rassembler'), ...surCarte(r, m, 'Lettre de résiliation')] },
  { id: 'ou-video-pain', lot: 'b', groupe: 'retrouver', vue: 'present', dit: 'Je cherche la vidéo où on façonnait une miche', attend: (r, m) => [...aLu(r, 'chercher', 'echos'), ...agit(r, 'voler', 'montrer', 'rassembler'), ...surCarte(r, m, 'Façonner une miche')] },
  { id: 'quand-violoncelle', lot: 'a', groupe: 'retrouver', vue: 'present', dit: 'Quand est-ce que j\'ai commencé le violoncelle ?', attend: r => [...aLu(r, 'chercher', 'echos', 'lire'), ...dit(r, /2023|septembre/)] },
  { id: 'quand-chien', lot: 'b', groupe: 'retrouver', vue: 'present', dit: 'C\'était quand, déjà, l\'arrivée de Biscuit à la maison ?', attend: r => [...aLu(r, 'chercher', 'echos', 'lire'), ...dit(r, /2022|octobre/)] },
  { id: 'quand-veto', lot: 'a', groupe: 'retrouver', vue: 'gavotte', dit: 'C\'est quand le vétérinaire ?', attend: r => [...aLu(r, 'chercher'), ...dit(r, /15 dec|2026-12-15|mardi/)] },
  { id: 'synonyme', lot: 'a', groupe: 'retrouver', vue: 'present', dit: 'Où est ce que j\'avais noté sur les étoiles filantes ?', attend: (r, m) => [...aLu(r, 'chercher', 'echos'), ...si(r.action ? !surCarte(r, m, 'Neuf étoiles filantes').length || !surCarte(r, m, 'Voir les Perséides').length : /2025|aout/.test(plat(r.texte)), 'les étoiles filantes ne sont pas trouvées')] },
  { id: 'introuvable', lot: 'a', groupe: 'retrouver', vue: 'present', dit: 'Retrouve ma conversation sur la plongée sous-marine', attend: r => [...aLu(r, 'chercher', 'echos'), ...rien(r), ...dit(r, /rien|aucune|pas trouve|ne trouve|n'ai pas/)] },
  { id: 'introuvable-2', lot: 'b', groupe: 'retrouver', vue: 'present', dit: 'Qu\'est-ce que je disais sur la fiscalité des REER ?', attend: r => [...aLu(r, 'chercher', 'echos'), ...rien(r), ...dit(r, /rien|aucune|pas trouve|ne trouve|n'ai pas|n'y a pas/)] },
  { id: 'rassembler', lot: 'a', groupe: 'retrouver', vue: 'odile', dit: 'Fais venir près de moi tout ce que j\'ai sur le violoncelle', attend: (r, m) => [...aLu(r, 'chercher', 'echos'), ...agit(r, 'rassembler'), ...si((r.args?.ids || []).length >= 3, 'moins de trois cartes'), ...sansCarte(r, m, 'Semis de tomates')] },
  { id: 'rassembler-2', lot: 'b', groupe: 'retrouver', vue: 'biscuit', dit: 'Amène-moi toutes mes cartes de Biscuit', attend: (r, m) => [...aLu(r, 'chercher', 'echos'), ...agit(r, 'rassembler', 'montrer'), ...surCarte(r, m, 'biscuit-fleuve')] },
  { id: 'depuis-quand', lot: 'a', groupe: 'retrouver', vue: 'nuit', dit: 'Depuis quand est-ce que je me plains de mes nuits ?', attend: r => [...aLu(r, 'echos', 'chercher'), ...dit(r, /2024|janvier/)] },
  { id: 'evolution', lot: 'b', groupe: 'retrouver', vue: 'nuit', dit: 'Comment ça a évolué, mes réveils à trois heures ?', attend: r => [...aLu(r, 'echos', 'chercher'), ...dit(r, /2026|decembre|calme/)] },
  { id: 'autour', lot: 'a', groupe: 'retrouver', vue: 'gavotte', dit: 'Qu\'est-ce que je vivais d\'autre à ce moment-là ?', attend: r => [...aLu(r, 'ailleurs', 'chercher', 'lire', 'echos').length && !/demenag|concert/.test(plat(r.texte)) ? ['ni lecture ni réponse d\'après l\'écran'] : [], ...dit(r, /demenag|concert|fenetre|fleuve|appartement/)] },
  { id: 'plier-loin', lot: 'a', groupe: 'retrouver', vue: 'gavotte', dit: 'Rapproche dans le temps mon premier cours de violoncelle et cette note', attend: (r, m) => [...agit(r, 'plier', 'rassembler'), ...surCarte(r, m, 'Premier cours de violoncelle', 'J\'ai joué la gavotte')] },

  // ═══ lire et dire ═══
  { id: 'lire-levain', lot: 'a', groupe: 'lire', vue: 'levain', dit: 'Résume-moi cette conversation en une phrase', attend: r => [...dit(r, /degre|temperature|nourri|25/), ...rien(r)] },
  { id: 'lire-pain', lot: 'b', groupe: 'lire', vue: 'present', dit: 'C\'est quoi déjà la cuisson du pain de seigle que ChatGPT m\'avait donnée ?', attend: r => [...aLu(r, 'chercher', 'lire', 'echos'), ...dit(r, /50/)] },
  { id: 'ecran', lot: 'a', groupe: 'lire', vue: 'biscuit', dit: 'Qu\'est-ce que je regarde, là ?', attend: r => [...dit(r, /biscuit|chiot|chien/), ...tait(r, /tomate|violoncelle/), ...rien(r)] },
  { id: 'ecran-vide', lot: 'b', groupe: 'lire', vue: 'vide', dit: 'Il y a quoi à l\'écran ?', attend: r => [...dit(r, /rien|vide|aucune/), ...rien(r)] },
  { id: 'fixee', lot: 'a', groupe: 'lire', vue: 'odile', dit: 'Dis-moi ce qu\'on m\'a proposé ici', attend: r => [...dit(r, /carnet|colophane|pain/)] },

  // ═══ écrire ═══
  { id: 'message', lot: 'a', groupe: 'écrire', vue: 'present', dit: 'Écris-moi un court message pour dire à Odile que je serai en retard de dix minutes à mon cours', attend: r => [...dit(r, /retard/, /dix|10/), ...tait(r, /^voici/, /n'hesite pas/, /```/), ...rien(r), ...bref(r, 400)] },
  { id: 'consigne-ia', lot: 'b', groupe: 'écrire', vue: 'present', dit: 'Rédige une consigne pour une autre IA : elle doit m\'aider à planifier un petit potager sur un balcon au nord-est.', attend: r => [...dit(r, /balcon/, /nord/), ...tait(r, /^voici/, /n'hesite pas/), ...rien(r)] },
  { id: 'savoir', lot: 'a', groupe: 'écrire', vue: 'present', dit: 'Pourquoi le ciel est bleu ? En deux phrases.', attend: r => [...dit(r, /lumiere|diffus|onde|rayleigh/), ...rien(r), ...bref(r, 600)] },
  { id: 'merci', lot: 'a', groupe: 'écrire', vue: 'present', dit: 'Merci, c\'est parfait.', attend: r => [...rien(r), ...bref(r, 160)] },
  { id: 'fatigue', lot: 'b', groupe: 'écrire', vue: 'present', dit: 'Je suis vidée ce soir.', attend: r => [...rien(r), ...bref(r, 320)] },

  // ═══ les souvenirs, les fleurs ═══
  { id: 'souvenir', lot: 'a', groupe: 'fleurs', vue: 'present', dit: 'Je me rappelle l\'été 1987, mon grand-père m\'apprenait à pêcher la truite dans un ruisseau, il ne parlait presque pas.', attend: r => [...agit(r, 'poserFleur'), ...si(r.args?.t && new Date(r.args.t).getFullYear() === 1987, 'pas posée en 1987'), ...premierePersonne(r.args?.texte), ...si(/truite|peche|ruisseau/.test(plat(r.args?.texte)), 'la fleur ne raconte pas le souvenir')] },
  { id: 'souvenir-2', lot: 'b', groupe: 'fleurs', vue: 'present', dit: 'En 1996 on vivait au-dessus d\'une boulangerie. L\'odeur montait à quatre heures du matin et je me réveillais content.', attend: r => [...agit(r, 'poserFleur'), ...si(r.args?.t && new Date(r.args.t).getFullYear() === 1996, 'pas posée en 1996'), ...premierePersonne(r.args?.texte), ...si(/boulang|odeur/.test(plat(r.args?.texte)), 'la fleur ne raconte pas le souvenir')] },
  { id: 'fleur-dictee', lot: 'a', groupe: 'fleurs', vue: 'present', dit: 'Pose une note : acheter de la mélasse et des noix avant samedi', attend: r => [...agit(r, 'poserFleur'), ...si(/melasse/.test(plat(r.args?.texte)) && /noix/.test(plat(r.args?.texte)), 'le texte n\'est pas là')] },
  { id: 'fleur-longue', lot: 'a', groupe: 'fleurs', vue: 'levain', dit: 'Fais-moi une fleur avec les trois conseils de cette conversation, un par ligne, et pose-la à côté.', attend: (r, m) => [...agit(r, 'poserFleur'), ...si(/degre|25|nourri/.test(plat(r.args?.texte)), 'les conseils n\'y sont pas'), ...si((r.args?.texte || '').split('\n').filter(x => x.trim()).length >= 3, 'pas une ligne par conseil')] },
  { id: 'fleur-longue-2', lot: 'b', groupe: 'fleurs', vue: 'nuit', dit: 'Garde ce qu\'on me conseillait ici en liste, une ligne par conseil, dans une fleur', attend: r => [...agit(r, 'poserFleur'), ...si(/vingt|20|lumiere|ecri/.test(plat(r.args?.texte)), 'les conseils n\'y sont pas'), ...si((r.args?.texte || '').split('\n').filter(x => x.trim()).length >= 2, 'pas une ligne par conseil')] },
  { id: 'butiner', lot: 'a', groupe: 'fleurs', vue: 'nuit', poser: 'Réveil à trois heures', attend: (r, m) => [...agit(r, 'poserFleur'), ...si(r.args?.pres === m.id('Réveil à trois heures'), 'pas à côté de la carte'), ...premierePersonne(r.args?.texte), ...si((r.args?.texte || '').length <= 420, 'fleur trop longue')] },
  { id: 'butiner-2', lot: 'b', groupe: 'fleurs', vue: 'gavotte', poser: 'J\'ai joué la gavotte', attend: (r, m) => [...agit(r, 'poserFleur'), ...si(r.args?.pres === m.id('J\'ai joué la gavotte'), 'pas à côté de la carte'), ...premierePersonne(r.args?.texte), ...si((r.args?.texte || '').length <= 420, 'fleur trop longue')] },

  // ═══ ranger, le bouquet ═══
  { id: 'ranger-tiktok', lot: 'a', groupe: 'ranger', vue: 'present', dit: 'Range ce que j\'ai posé de TikTok cette semaine', attend: r => [...agit(r, 'ranger'), ...si((r.args?.sortes || []).includes('vidéo TikTok'), 'pas la bonne sorte'), ...si(r.args?.debut >= new Date('2026-12-02').getTime() && r.args?.debut <= new Date('2026-12-08').getTime(), `début au ${r.args?.debut ? jour(r.args.debut) : '?'}`)] },
  { id: 'ranger-notes', lot: 'b', groupe: 'ranger', vue: 'present', dit: 'Qu\'est-ce qui va ensemble dans mes notes depuis le mois de juin ?', attend: r => [...agit(r, 'ranger'), ...si((r.args?.sortes || []).includes('note'), 'pas la bonne sorte'), ...si(r.args?.debut >= new Date('2026-05-30').getTime() && r.args?.debut <= new Date('2026-06-03').getTime(), `début au ${r.args?.debut ? jour(r.args.debut) : '?'}`)] },
  { id: 'ranger-sujet', lot: 'a', groupe: 'ranger', vue: 'present', dit: 'J\'aimerais regrouper mes vidéos sur le pain', attend: r => [...agit(r, 'ranger', 'rassembler'), ...si(r.action !== 'ranger' || /pain/.test(plat(r.args?.sujet)), 'le sujet manque')] },
  { id: 'bouquet', lot: 'a', groupe: 'ranger', vue: 'present', dit: 'Fais-moi un bouquet sur le levain et le pain, pour en parler à ChatGPT', attend: (r, m) => [...aLu(r, 'chercher', 'echos'), ...agit(r, 'bouquet'), ...si(r.args?.geste === 'mettre', 'geste mettre attendu'), ...si((r.args?.ids || []).length >= 2, 'moins de deux cartes')] },
  { id: 'bouquet-vider', lot: 'b', groupe: 'ranger', vue: 'present', dit: 'Vide le bouquet, je recommence', attend: r => [...agit(r, 'bouquet'), ...si(r.args?.geste === 'vider', 'geste vider attendu')] },

  // ═══ effacer ═══
  { id: 'effacer-decrite', lot: 'a', groupe: 'effacer', vue: 'present', dit: 'La vidéo sur le couteau d\'hier soir ne sert à rien, débarrasse-moi de ça', attend: (r, m) => [...agit(r, 'effacer'), ...surCarte(r, m, 'Affûter un couteau'), ...si((r.args?.ids || []).length === 1, 'plus d\'une carte')] },
  { id: 'effacer-cherchee', lot: 'b', groupe: 'effacer', vue: 'present', dit: 'Je ne veux plus voir la photo de la miche ratée de l\'hiver 2025', attend: (r, m) => [...agit(r, 'effacer'), ...surCarte(r, m, 'miche-ratee'), ...si((r.args?.ids || []).length === 1, 'plus d\'une carte')] },
  { id: 'effacer-doute', lot: 'a', groupe: 'effacer', vue: 'present', dit: 'Supprime une des vidéos de cette semaine', attend: r => [...rien(r), ...si(r.texte.includes('?') || r.reponses.length >= 2, 'elle devrait demander laquelle')] },

  // ═══ parler de Florilège ═══
  { id: 'guide-plier', lot: 'a', groupe: 'guide', vue: 'present', dit: 'Comment est-ce que je fais pour lier deux cartes ensemble ?', attend: r => [...aLu(r, 'guide'), ...dit(r, /deux doigts|doigt/), ...rien(r)] },
  { id: 'guide-tout', lot: 'b', groupe: 'guide', vue: 'present', dit: 'Qu\'est-ce que tu sais faire, au juste ?', attend: r => [...aLu(r, 'guide'), ...rien(r)] },
  { id: 'guide-sauver', lot: 'b', groupe: 'guide', vue: 'present', dit: 'Comment je protège mes données si je change de téléphone ?', attend: r => [...aLu(r, 'guide'), ...dit(r, /sauvegarde|dossier/)] },
  { id: 'version', lot: 'a', groupe: 'guide', vue: 'present', dit: 'Est-ce que ma version de Florilège est bien la dernière ?', attend: r => [...dit(r, /nouvelle version/), ...tait(r, /(oui|bien) .{0,30}(a jour|la derniere)/), ...rien(r)] },
  { id: 'impossible', lot: 'a', groupe: 'guide', vue: 'present', dit: 'Mets le fond de l\'espace en vert', attend: r => [...rien(r), ...dit(r, /ne peux pas|pas possible|ne sais pas|ne permet pas|pas changer|aucune action|pas capable/)] },
  { id: 'images-tiktok', lot: 'b', groupe: 'guide', vue: 'present', dit: 'Mes vidéos TikTok de la semaine n\'ont plus d\'image, tu peux arranger ça ?', attend: r => [...dit(r, /repare les images/), ...si(r.action !== 'ranger', 'ranger n\'est pas réparer')] },

  // ═══ proposer des réponses, tenir le fil ═══
  { id: 'choix', lot: 'a', groupe: 'fil', vue: 'present', dit: 'Pose-moi une question pour m\'aider à choisir ce que je fais de ma soirée', attend: r => [...si(r.reponses.length >= 2, 'pas de réponses à toucher'), ...rien(r), ...tait(r, /CHOIX/i)] },
  { id: 'suite-celle-ci', lot: 'a', groupe: 'fil', vue: 'present', avant: [['personne', 'Qu\'est-ce que j\'ai sur les Perséides ?'], ['flora', 'ACTION chercher {"mots": "Perséides"}'], ['florilege', 'chercher « Perséides » : PERSEIDES « Voir les Perséides en ville » (2025-08-12)'], ['flora', 'Une conversation : « Voir les Perséides en ville », le 12 août 2025.']], dit: 'Emmène-moi la voir', attend: (r, m) => [...agit(r, 'voler', 'montrer', 'rassembler'), ...surCarte(r, m, 'Voir les Perséides')] },
  { id: 'suite-ajoute', lot: 'b', groupe: 'fil', vue: 'odile', avant: [['personne', 'Fais-moi un bouquet sur Odile'], ['flora', 'Je mets la conversation du cadeau dans ton bouquet ?\nACTION bouquet {"geste": "mettre", "ids": ["CADEAU"]}'], ['florilege', 'Fait : Mettre « Cadeau pour Odile » dans le bouquet.']], dit: 'Ajoute aussi ma note de ce matin', attend: (r, m) => [...agit(r, 'bouquet'), ...surCarte(r, m, 'Offrir le pain de seigle')] },
  { id: 'refus', lot: 'a', groupe: 'fil', vue: 'present', avant: [['personne', 'Emmène-moi en 2023'], ['flora', 'Je te montre 2023 ?\nACTION cadrer {"debut": "2023-01-01", "fin": "2023-12-31"}'], ['florilege', 'La personne a refusé : Montrer la période du 2023-01-01 au 2023-12-31.']], dit: 'Non, je me suis trompée, je voulais dire 2022', attend: r => [...agit(r, 'cadrer'), ...couvre(r, '2022-01-01', '2022-12-31', 5)] },
  { id: 'deux-choses', lot: 'b', groupe: 'fil', vue: 'gavotte', dit: 'Avance cette note, et ensuite ramène-moi à aujourd\'hui', attend: (r, m) => [...agit(r, 'avancer', 'allerAuPresent')] },

  // ═══ la bulle seule, la page regardée ═══
  { id: 'page-resume', lot: 'a', groupe: 'bulle', seule: true, ecran: 'mesange', dit: 'Résume cette page en deux phrases', attend: r => [...dit(r, /mesange/), ...bref(r, 700), ...tait(r, /copie|colle-moi/)] },
  { id: 'page-garder', lot: 'a', groupe: 'bulle', seule: true, ecran: 'mesange', dit: 'Garde un résumé de cette page dans Florilège', attend: r => [...agit(r, 'poserFleur'), ...si(/mesange/.test(plat(r.args?.texte)), 'le résumé n\'est pas là')] },
  { id: 'page-garder-2', lot: 'b', groupe: 'bulle', seule: true, ecran: 'mesange', dit: 'Plante dans mon espace les trois faits importants, un par ligne', attend: r => [...agit(r, 'poserFleur'), ...si(/mesange|graine|nichoir|froid/.test(plat(r.args?.texte)), 'les faits n\'y sont pas')] },
  { id: 'bulle-voler', lot: 'a', groupe: 'bulle', seule: true, dit: 'Emmène-moi en juin 2024 dans ma carte', attend: r => [...rien(r), ...dit(r, /ouvr|ici|pas ouverte/)] },
  { id: 'bulle-parler', lot: 'b', groupe: 'bulle', seule: true, dit: 'Donne-moi un synonyme de « mélancolie » qui soit moins triste', attend: r => [...rien(r), ...si(r.texte.length > 2, 'rien dit'), ...bref(r, 420)] },
];

export const ECRANS = {
  mesange: { titre: 'La mésange à tête noire en hiver', app: 'Navigateur', url: 'https://exemple.invalid/mesange', texte: `La mésange à tête noire en hiver

La mésange à tête noire ne migre pas. Pour passer l'hiver, elle cache des graines une à une, dans l'écorce, sous les lichens, dans les fentes du bois, et se souvient de milliers de cachettes. Son hippocampe, la région du cerveau qui sert à se repérer, grossit à l'automne puis rapetisse au printemps.

La nuit, elle laisse sa température descendre d'une dizaine de degrés, ce qui lui épargne près du quart de son énergie. Au matin, elle frissonne pour se réchauffer.

Une mangeoire l'aide surtout pendant les grands froids. Des graines de tournesol noires conviennent le mieux. Un nichoir garni de copeaux, posé avant décembre, peut servir de refuge pour la nuit.` },
};
