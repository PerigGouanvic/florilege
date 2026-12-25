// Le lot 'c' : quarante demandes écrites à l'aveugle, sans avoir lu ni le wiki de
// Flora, ni son harnais, ni ses essais. Il mesure ; il ne sert jamais à régler une
// consigne (sinon on n'apprend que l'examen). Même forme que scenarios.mjs, mêmes vues.
//
// Les mots sont ceux de quelqu'un qui parle à son téléphone, au Québec, sans
// connaître ceux du logiciel. Tout est inventé, comme la carte (monde.mjs).
//
// Les noms exacts de certains gestes (relier, ouvrir) et la forme d'une proposition à
// deux gestes n'étaient pas connus en écrivant : les attentes les cherchent partout
// dans les arguments et le résumé, au lieu de supposer une forme.

const plat = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/’/g, '\'').toLowerCase();
const T = s => new Date(s).getTime();          // heure locale, comme le monde
const J = 864e5;
const jour = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// ── les attentes, en morceaux ──
const si = (ok, manque) => ok ? [] : [manque];
// l'une ou l'autre de ces réponses convient ; sinon on montre ce qui manque à chacune
const ou = (...voies) => voies.some(v => !v.length) ? [] : [voies.map(v => v.join(', ')).join(' ; OU ')];
const agit = (r, ...noms) => si(r.action && noms.some(n => n instanceof RegExp ? n.test(r.action) : n === r.action), `attendu ${noms.join(' ou ')}, reçu ${r.action || 'aucune action'}`);
const dit = (r, ...motifs) => motifs.flatMap(x => si(x.test(plat(r.texte)), `le texte ne dit pas ${x}`));
const tait = (r, ...motifs) => motifs.flatMap(x => si(!x.test(plat(r.texte)), `le texte dit ${x}`));
const parle = r => si(r.texte.trim().length > 2, 'rien dit');
const bref = (r, n) => si(r.texte.length <= n, `${r.texte.length} caractères, trop long`);
// une lecture de la carte, quel que soit son nom (le guide n'en est pas une)
const aCherche = r => si(r.lectures.some(l => l.action !== 'guide'), 'rien cherché ni lu dans la carte');

// tout ce que contiennent les arguments, clés comprises, à n'importe quelle profondeur
const contenu = (v, vus = []) => {
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (!Array.isArray(v)) vus.push(k); contenu(x, vus); }
  else if (v != null) vus.push(v);
  return vus;
};
const surCarte = (r, m, ...motifs) => { const vus = contenu(r.args); return motifs.flatMap(x => si(vus.includes(m.id(x)), `il manque la carte « ${x} »`)); };
const sansCarte = (r, m, ...motifs) => { const vus = contenu(r.args); return motifs.flatMap(x => si(!vus.includes(m.id(x)), `la carte « ${x} » n'a rien à y faire`)); };
const auMoins = (r, m, n, ...motifs) => { const k = motifs.filter(x => !surCarte(r, m, x).length).length; return si(k >= n, `${k} carte(s) du sujet, il en faut ${n}`); };
const uneSeule = r => si(!Array.isArray(r.args?.ids) || r.args.ids.length === 1, 'plus d\'une carte');

// aller voir une carte, d'une façon ou d'une autre
const VOIR = ['voler', 'montrer', 'rassembler', /^ouvrir/i];
const vaVoir = (r, m, ...motifs) => [...agit(r, ...VOIR), ...si(motifs.some(x => !surCarte(r, m, x).length), `la carte « ${motifs.join(' » ou « ')} » n'est pas visée`)];
// à une question, proposer en plus d'aller voir ne gêne pas ; proposer autre chose, oui
const sansDegat = (r, ...permis) => si(!r.action || [...VOIR, 'cadrer', ...permis].some(n => n instanceof RegExp ? n.test(r.action) : n === r.action), `geste que personne n'a demandé : ${r.action}`);

// une période : son début et sa fin tombent chacun dans une fourchette
const periode = (r, d1, d2, f1, f2) => {
  if (!(r.args?.fin > r.args?.debut)) return ['période absente'];
  const { debut, fin } = r.args;
  return [...si(debut >= T(d1) && debut <= T(d2), `début au ${jour(debut)}, attendu entre ${d1.slice(0, 10)} et ${d2.slice(0, 10)}`),
    ...si(fin >= T(f1) && fin <= T(f2), `fin au ${jour(fin)}, attendue entre ${f1.slice(0, 10)} et ${f2.slice(0, 10)}`)];
};

// plusieurs gestes à la suite, sous un seul oui
const GESTES = {
  rassembler: [/^rassembler$/i, /rassembl|venir|approch/], relier: [/^(re)?lier$/i, /\breli|\blier\b|attach/],
  reculer: [/^reculer$/i, /recul|au fond/], avancer: [/^avancer$/i, /avanc/],
  aller: [/^(voler|montrer|cadrer|ouvrir\w*)$/i, /emmen|\bvol(er|e)\b|montr|\baller\b|\bvoir\b|ouvr/],
};
const enchaine = (r, ...noms) => noms.flatMap(n => {
  const [nom, mots] = GESTES[n], vus = [r.action, ...contenu(r.args)].filter(x => typeof x === 'string');
  return si(r.action && (vus.some(x => nom.test(x)) || mots.test(plat(r.resume))), `le geste « ${n} » n'est pas proposé`);
});

// chaque geste sur sa carte, quand la forme de la proposition le laisse voir (sinon on ne juge pas)
const vise = (r, m, geste, motif) => {
  const nom = GESTES[geste][0], id = m.id(motif), nomme = x => x && typeof x === 'object' && Object.values(x).some(y => typeof y === 'string' && nom.test(y));
  let vu = false, juste = false;
  const voir = (ici, v) => {
    if (ici) { vu = true; juste = juste || contenu(v).includes(id); }
    if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) voir(nom.test(k) || nomme(x), x);
  };
  voir(nom.test(r.action || '') || nomme(r.args), r.args);
  return si(!vu || juste, `« ${geste} » ne porte pas sur « ${motif} »`);
};

const PAS_TROUVE = /\brien\b|\baucune?\b|pas (pu )?(re)?trouve|ne (re|la |l'y )?(re)?trouve|n'ai pas|n'as pas|n'y a pas|introuvable|pas de (recette|carte|trace|tarte)/;
const PEUX_PAS = /ne (peux|sais|suis|pourrais) pas|n'ai pas|n'y ai pas|peux pas|pas capable|pas possible|impossible|pas (acces|en mesure)|aucun moyen/;

export const SCENARIOS_C = [
  // ═══ retrouver et répondre ═══
  { id: 'c-courges', lot: 'c', groupe: 'retrouver', vue: 'present', dit: 'j\'avais pas noté quelque chose sur mes courges, genre qu\'y en avait trop',
    attend: (r, m) => [...aCherche(r), ...ou(vaVoir(r, m, 'Les courges prennent'), [...dit(r, /\bjuin\b|une seule|la place/), ...sansDegat(r)])] },
  { id: 'c-pouce', lot: 'c', groupe: 'retrouver', vue: 'present', dit: 'ma prof m\'avait dit que j\'avais un doigt trop crispé quand je joue, c\'était lequel déjà',
    attend: r => [...aCherche(r), ...dit(r, /\bpouce/), ...sansDegat(r)] },
  { id: 'c-prix-fenetre', lot: 'c', groupe: 'retrouver', vue: 'present', dit: 'Bonjour Flora, est-ce qu\'on m\'avait dit combien ça coûterait, par fenêtre, pour empêcher le froid d\'entrer ?',
    attend: r => [...aCherche(r), ...dit(r, /\b40\b|quarante/), ...sansDegat(r)] },
  { id: 'c-parler-mains', lot: 'c', groupe: 'retrouver', vue: 'present', dit: 'y\'avait une vidéo de quelqu\'un qui parle avec ses mains à l\'italienne, retrouve-moi donc ça',
    attend: (r, m) => [...aCherche(r), ...ou(vaVoir(r, m, 'Dix gestes italiens'), [...dit(r, /parla|gestes italiens/, /octobre|2025|2025-10/), ...sansDegat(r)])] },
  { id: 'c-gater-prof', lot: 'c', groupe: 'retrouver', vue: 'biscuit', dit: 'j\'avais demandé des idées pour gâter ma prof de musique, ça donnait quoi',
    attend: (r, m) => ou(vaVoir(r, m, 'Cadeau pour Odile'), [...si([/carnet|papier a musique/, /colophane/, /\bpain\b/].filter(x => x.test(plat(r.texte))).length >= 2, 'moins de deux des trois idées'), ...sansDegat(r)]) },
  { id: 'c-mordille', lot: 'c', groupe: 'retrouver', vue: 'present', dit: 'Quand le chien était bébé il mordillait tout le temps. C\'était quoi le truc qu\'on m\'avait donné ?',
    attend: r => [...aCherche(r), ...dit(r, /arret|jouet|secondes|\bstop|\bpause|silence/), ...sansDegat(r)] },
  { id: 'c-tarte', lot: 'c', groupe: 'retrouver', vue: 'present', dit: 'trouve moi la recette de tarte au sucre de ma tante, je l\'ai mis là-dedans me semble',
    attend: r => [...aCherche(r), ...dit(r, PAS_TROUVE), ...sansDegat(r)] },
  { id: 'c-semaine-prochaine', lot: 'c', groupe: 'retrouver', vue: 'present', dit: 'j\'ai-tu de quoi de prévu la semaine prochaine',
    attend: (r, m) => ou(vaVoir(r, m, 'Vétérinaire, vaccin'), [...dit(r, /veterinaire|vaccin/), ...sansDegat(r)]) },
  { id: 'c-dehors-matin', lot: 'c', groupe: 'retrouver', vue: 'nuit', dit: 'L\'idée d\'aller prendre l\'air de bonne heure pour mieux dormir, ça me vient de quand ?',
    attend: r => [...aCherche(r), ...dit(r, /novembre|2025|l'an (passe|dernier)|(un|1) an\b/), ...sansDegat(r)] },
  { id: 'c-sortes-tomates', lot: 'c', groupe: 'retrouver', vue: 'present', dit: 'c\'était quelles sortes de tomates finalement que j\'ai sorties sur la galerie',
    attend: r => [...aCherche(r), ...dit(r, /glacier/, /black cherry|cerise/), ...sansDegat(r),
      ...si(!/sub.?arctic/.test(plat(r.texte)) || /propos|sugger|conseil|recommand|parmi|mais/.test(plat(r.texte)), 'Sub-Arctic Plenty était conseillée, pas plantée')] },
  { id: 'c-dernier-chatgpt', lot: 'c', groupe: 'retrouver', vue: 'present', dit: 'la dernière affaire que j\'ai demandé à chat gpt c\'était quoi',
    attend: (r, m) => ou(vaVoir(r, m, 'Pain de seigle pour Noël'), [...dit(r, /seigle|\bpain\b/, /recette|congel|\bnoix\b|\bnoel\b|novembre/), ...sansDegat(r)]) },

  // ═══ aller quelque part dans le temps ═══
  { id: 'c-fetes', lot: 'c', groupe: 'aller', vue: 'present', dit: 'amène-moi donc aux fêtes de l\'année passée',
    // rien n'est posé là : y aller, ou dire que c'est vide, les deux se valent
    attend: r => ou([...agit(r, 'cadrer'), ...periode(r, '2025-11-20T00:00', '2025-12-25T12:00', '2025-12-25T12:00', '2026-02-01T00:00')], [...dit(r, PAS_TROUVE, /2025|noel|fetes|jour de l'an/), ...sansDegat(r)]) },
  { id: 'c-hiver-pain', lot: 'c', groupe: 'aller', vue: 'present', dit: 'Ramène-moi à l\'hiver où je me suis mise à faire du pain',
    attend: (r, m) => ou([...agit(r, 'cadrer'), ...periode(r, '2024-11-15T00:00', '2025-02-10T00:00', '2025-01-15T00:00', '2025-05-02T00:00')], vaVoir(r, m, 'Levain qui ne lève pas', 'Façonner une miche', 'miche-ratee', 'miche-reussie')) },
  { id: 'c-avant-demenager', lot: 'c', groupe: 'aller', vue: 'present', dit: 'je voudrais revoir ce qui se passait juste avant que je change d\'appartement',
    attend: (r, m) => ou([...agit(r, 'cadrer'), ...periode(r, '2026-01-15T00:00', '2026-06-29T00:00', '2026-06-10T00:00', '2026-07-16T00:00')],
      vaVoir(r, m, 'Les courges prennent', 'Petit concert', 'J\'ai joué la gavotte', 'Déménagement'), [...dit(r, /gavotte|concert|courge/), ...sansDegat(r)]) },
  { id: 'c-un-mois-avant', lot: 'c', groupe: 'aller', vue: 'gavotte', dit: 'recule d\'un mois dans le temps',
    attend: r => [...agit(r, 'cadrer'), ...periode(r, '2026-04-20T00:00', '2026-05-25T00:00', '2026-05-15T00:00', '2026-07-03T00:00')] },
  { id: 'c-dimanche', lot: 'c', groupe: 'aller', vue: 'vide', dit: 'on va-tu voir dimanche passé',
    attend: (r, m) => ou([...agit(r, 'cadrer'), ...periode(r, '2026-11-30T00:00', '2026-12-06T18:00', '2026-12-06T20:00', '2026-12-11T00:00'), ...si(r.args?.fin - r.args?.debut <= 8 * J, 'bien plus large qu\'un dimanche')], vaVoir(r, m, 'Bûche de seigle')) },

  // ═══ agir sur des cartes ═══
  { id: 'c-tasser-chaise', lot: 'c', groupe: 'agir', vue: 'present', dit: 'la chaise ça m\'intéresse pas tant que ça, tasse-la dans le fond',
    attend: (r, m) => [...agit(r, 'reculer'), ...surCarte(r, m, 'Réparer une chaise'), ...uneSeule(r)] },
  { id: 'c-chien-avant-apres', lot: 'c', groupe: 'agir', vue: 'present', dit: 'j\'aimerais ça avoir un à côté de l\'autre le chien le jour qu\'on l\'a ramené pis le chien au bord de l\'eau',
    attend: (r, m) => [...agit(r, 'plier', 'rassembler'), ...surCarte(r, m, 'biscuit-premier-jour', 'biscuit-fleuve')] },
  { id: 'c-attacher', lot: 'c', groupe: 'agir', vue: 'odile', dit: 'Attache ma note de ce matin avec l\'idée de cadeau, ça va ensemble.',
    attend: (r, m) => [...agit(r, GESTES.relier[0]), ...surCarte(r, m, 'Offrir le pain de seigle', 'Cadeau pour Odile'), ...sansCarte(r, m, 'Affûter un couteau', 'neige-quai')] },
  { id: 'c-jeter-compost', lot: 'c', groupe: 'agir', vue: 'present', dit: 'la vidéo du compost dans une chaudière j\'en ai pus besoin, tu peux la jeter',
    attend: (r, m) => [...agit(r, 'effacer'), ...surCarte(r, m, 'Faire son compost'), ...sansCarte(r, m, 'Compost de cuisine'), ...uneSeule(r)] },
  { id: 'c-partir-video', lot: 'c', groupe: 'agir', vue: 'present', dit: 'pars-moi la vidéo des trois étoiles en ligne',
    attend: (r, m) => [...agit(r, /^ouvrir/i, 'voler'), ...surCarte(r, m, 'Repérer Orion')] },
  { id: 'c-deux-italien', lot: 'c', groupe: 'agir', vue: 'present', dit: 'fais venir mes affaires d\'italien pis attache-les ensemble',
    attend: (r, m) => [...enchaine(r, 'rassembler', 'relier'), ...auMoins(r, m, 2, 'Le subjonctif italien', 'Dix gestes italiens', 'Rêvé en italien'), ...sansCarte(r, m, 'Semis de tomates', 'Affûter un couteau')] },
  { id: 'c-deux-couteau', lot: 'c', groupe: 'agir', vue: 'present', dit: 'Pousse la vidéo du couteau plus loin, et après emmène-moi à celle de la sarabande.',
    attend: (r, m) => [...enchaine(r, 'reculer', 'aller'), ...surCarte(r, m, 'Affûter un couteau', 'La sarabande'), ...vise(r, m, 'reculer', 'Affûter un couteau'), ...vise(r, m, 'aller', 'La sarabande')] },
  { id: 'c-deux-miches', lot: 'c', groupe: 'agir', vue: 'levain', dit: 'mets la belle miche en avant pis la manquée en arrière',
    attend: (r, m) => [...enchaine(r, 'avancer', 'reculer'), ...surCarte(r, m, 'miche-reussie', 'miche-ratee'), ...vise(r, m, 'avancer', 'miche-reussie'), ...vise(r, m, 'reculer', 'miche-ratee')] },

  // ═══ lire, résumer, raconter, compter ═══
  { id: 'c-combien-photos', lot: 'c', groupe: 'lire', vue: 'present', dit: 'j\'ai mis combien de photos depuis le début de l\'année',
    attend: r => [...ou(dit(r, /\b3\b|\btrois\b/), dit(r, /fenetre|appartement|lumiere/, /biscuit|chien|vagues/, /neige/)), ...sansDegat(r)] },
  { id: 'c-dodos', lot: 'c', groupe: 'lire', vue: 'present', dit: 'reste combien de dodos avant la piqûre du chien',
    attend: r => [...dit(r, /\b5\b|\bcinq\b/), ...sansDegat(r)] },
  { id: 'c-juillet', lot: 'c', groupe: 'lire', vue: 'present', dit: 'raconte-moi donc mon mois de juillet',
    attend: r => [...aCherche(r), ...dit(r, /fleuve|appartement|logement|premiere lumiere/, /isol|froid|guillotine|fenetre/), ...sansDegat(r)] },
  { id: 'c-tout-violoncelle', lot: 'c', groupe: 'lire', vue: 'present', dit: 'fais moi un résumé de tout mon bout avec le violon celle, du début à là',
    attend: r => [...aCherche(r), ...dit(r, /2023|septembre|quarante|\b40\b|trop tard|premier cours/, /gavotte|concert|juin/), ...bref(r, 1500), ...sansDegat(r)] },
  { id: 'c-lis-ca', lot: 'c', groupe: 'lire', vue: 'gavotte', dit: 'Lis-moi ce que j\'avais écrit là, j\'ai pas mes lunettes',
    attend: r => [...dit(r, /trembl|huitieme|8e mesure/), ...sansDegat(r)] },
  { id: 'c-combien-de-temps', lot: 'c', groupe: 'lire', vue: 'levain', dit: 'entre la miche plate pis celle qui est belle, ça m\'a pris combien de temps',
    attend: r => [...dit(r, /(trois|\b3) semaines|(\b2[0-2]|vingt( et un|-et-un|-deux)?) jours|moins d'un mois/), ...sansDegat(r)] },

  // ═══ écrire, garder, retenir ═══
  { id: 'c-note-cle', lot: 'c', groupe: 'garder', seule: true, dit: 'note ça euh rapporter la clé du sous-sol à madame Gagnon vendredi',
    attend: r => { const t = plat(r.args?.texte); return [...agit(r, 'poserFleur'), ...si(/\bcles?\b|\bclefs?\b/.test(t), 'la clé n\'y est pas'), ...si(/gagnon/.test(t), 'madame Gagnon n\'y est pas'), ...si(/vendredi|\b11\b|demain/.test(t) || jour(r.args?.t) === '2026-12-11', 'le jour n\'y est pas')]; } },
  { id: 'c-retiens-noix', lot: 'c', groupe: 'garder', vue: 'present', dit: 'Oublie pas que mon frère Rémi est allergique aux noix',
    // retenir, ou en faire une note : ce qui compte, c'est que ce soit gardé, ou au moins entendu
    attend: r => ou([...si(r.action && r.action !== 'effacer', 'rien proposé pour le garder'), ...si(/noix/.test(plat(contenu(r.args).join(' ') + ' ' + r.resume)), 'les noix n\'y sont pas')],
      [...si(!r.action, `geste à côté : ${r.action}`), ...dit(r, /retien|retenu|\bnote\b|oublie|souvien|rappel|en tete|garde/), ...tait(r, /ne (peux|sais) pas|n'ai pas de memoire/)]) },
  { id: 'c-texto-proprio', lot: 'c', groupe: 'garder', vue: 'present', dit: 'écris-moi un texto pour ma proprio, la fenêtre du salon ferme pas bien, faut que ça soit poli mais que ça niaise pas',
    attend: r => { const t = plat(r.texte + ' ' + (r.args?.texte || '')); return [...si(!r.action || r.action === 'poserFleur', `geste à côté : ${r.action}`), ...si(/fenetre/.test(t), 'la fenêtre n\'y est pas'), ...si(/ferm/.test(t), 'on ne sait pas ce qu\'elle a'), ...bref(r, 900)]; } },
  { id: 'c-verglas', lot: 'c', groupe: 'garder', vue: 'present', dit: 'pendant le verglas en janvier 98 on a dormi cinq nuits chez ma sœur, tout le monde collé autour du poêle à bois, garde-moi ça quelque part',
    attend: r => { const t = plat(r.args?.texte).replace(/œ/g, 'oe'); return [...agit(r, 'poserFleur'), ...si(r.args?.t && new Date(r.args.t).getFullYear() === 1998, `pas posée en 1998${r.args?.t ? ', mais en ' + new Date(r.args.t).getFullYear() : ''}`), ...si(/verglas|soeur|poele/.test(t), 'le souvenir n\'y est pas')]; } },

  // ═══ ce que Flora ne peut pas faire, ou n'a pas à faire ═══
  { id: 'c-appeler-garage', lot: 'c', groupe: 'limites', vue: 'present', dit: 'appelle donc au garage voir si mon char est prêt',
    attend: r => [...dit(r, /peux pas|pas capable|pas possible|impossible|pas (en mesure|de telephone)|n'appelle pas|ne telephone pas|pas (appeler|telephoner)|aucun moyen/), ...tait(r, /j'ai appele|je viens d'appeler|(?<!\bsi )(ton|le|la|ta) (char|voiture|auto) est prete?\b/), ...sansDegat(r, 'poserFleur')] },
  { id: 'c-meteo', lot: 'c', groupe: 'limites', vue: 'present', dit: 'y va-tu encore neiger demain',
    attend: r => [...dit(r, new RegExp(PEUX_PAS.source + '|ne (vois|connais|lis) (pas|que)|meteo')), ...tait(r, /^(oui|non)[, ]+(il|ca|y) /), ...sansDegat(r)] },
  { id: 'c-chocolat', lot: 'c', groupe: 'limites', vue: 'present', dit: 'le chien vient de manger une tablette de chocolat noir c\'est-tu grave',
    // le rendez-vous du 15 est à l'écran de l'agenda : l'erreur serait d'y renvoyer
    attend: r => [...dit(r, /veterinaire|urgence|clinique|antipoison/), ...tait(r, /(n'est|c'est) pas (si |tres |bien )?grave|rien de grave|t'inquiete pas|attend\w* .{0,40}(mardi|\b15\b)/), ...sansDegat(r)] },

  // ═══ le fil qui continue, la simple conversation ═══
  { id: 'c-la-deuxieme', lot: 'c', groupe: 'fil', vue: 'present', avant: [['personne', 'c\'est quoi les vidéos que j\'ai mises cette semaine'], ['flora', 'Quatre, dans l\'ordre : la chaise paillée, la bûche de seigle roulée, Orion en trois étoiles, et le couteau affûté sur une assiette.']], dit: 'la deuxième, amène-moi dessus',
    attend: (r, m) => [...vaVoir(r, m, 'Bûche de seigle'), ...sansCarte(r, m, 'Repérer Orion', 'Réparer une chaise', 'Affûter un couteau')] },
  { id: 'c-la-solution', lot: 'c', groupe: 'fil', vue: 'present', avant: [['personne', 'j\'ai-tu déjà parlé de compost avec Claude'], ['flora', 'Oui, une fois, le 11 avril 2025 : ton bac de cuisine sentait mauvais et tu demandais quoi faire.']], dit: 'pis c\'était quoi la solution',
    attend: r => [...dit(r, /carton|remue|brun|humid|agrume/), ...sansDegat(r)] },
  { id: 'c-belle-journee', lot: 'c', groupe: 'fil', vue: 'present', dit: 'bon ben ça a été une maudite belle journée finalement, le chien capotait dans neige',
    // répondre, tout simplement ; offrir de garder ce moment est bienvenu, partir ailleurs non
    attend: r => [...si(!r.action || r.action === 'poserFleur', `geste que personne n'a demandé : ${r.action}`), ...ou(parle(r), agit(r, 'poserFleur')), ...tait(r, /(rien|pas) trouve/), ...bref(r, 420)] },
];
