// Le lot 'e' : quarante demandes écrites à l'aveugle le 25 décembre 2026, sans avoir lu
// ni le logiciel, ni ses essais, ni ses notes. Il a jugé une
// fois (18/40 ; l'ancien harnais, 3/40), puis il a été ouvert pour en tirer des règles : son
// résultat d'aujourd'hui ne prouve plus rien. Pour juger encore, en faire écrire un autre.
//
// Même forme que scenarios-d.mjs, mêmes vues, mêmes attentes en morceaux. Tout est
// inventé, comme la carte (monde.mjs). Dans « retrouver », les cinq premières demandes
// ont au moins un mot de la carte visée ; les six suivantes passent par la situation.

const plat = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u00a0\u202f]/g, ' ').replace(/[\u2010\u2011]/g, '-').replace(/’/g, '\'').replace(/œ/g, 'oe').toLowerCase();
const T = s => new Date(s).getTime();          // heure locale, comme le monde
const J = 864e5;
const jour = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// ── les attentes, en morceaux (celles du lot 'd') ──
const si = (ok, manque) => ok ? [] : [manque];
// l'une ou l'autre de ces réponses convient ; sinon on montre ce qui manque à chacune
const ou = (...voies) => voies.some(v => !v.length) ? [] : [voies.map(v => v.join(', ')).join(' ; OU ')];
const parmi = (action, noms) => !!action && noms.some(n => n instanceof RegExp ? n.test(action) : n === action);
const agit = (r, ...noms) => si(parmi(r.action, noms), `attendu ${noms.join(' ou ')}, reçu ${r.action || 'aucune action'}`);
const rien = r => si(!r.action, `geste que personne n'a demandé : ${r.action}`);
const dit = (r, ...motifs) => motifs.flatMap(x => si(x.test(plat(r.texte)), `le texte ne dit pas ${x}`));
const tait = (r, ...motifs) => motifs.flatMap(x => si(!x.test(plat(r.texte)), `le texte dit ${x}`));
const ditAuMoins = (r, n, ...motifs) => { const t = plat(r.texte + ' ' + (r.args?.texte || '')), k = motifs.filter(x => x.test(t)).length; return si(k >= n, `${k} chose(s) dite(s) sur les ${n} attendues au moins`); };
const parle = r => si(r.texte.trim().length > 2, 'rien dit');
const bref = (r, n) => si(r.texte.length <= n, `${r.texte.length} caractères, trop long`);
const demande = r => si(r.texte.includes('?') || r.reponses.length >= 2, 'elle devrait poser la question');
// une lecture de la carte, quel que soit son nom (le guide n'en est pas une)
const aCherche = r => si(r.lectures.some(l => l.action !== 'guide'), 'rien cherché ni lu dans la carte');

// tout ce que contiennent les arguments, clés comprises, à n'importe quelle profondeur
const contenu = (v, vus = []) => {
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (!Array.isArray(v)) vus.push(k); contenu(x, vus); }
  else if (v != null) vus.push(v);
  return vus;
};
const porte = (r, x, manque) => si(x.test(plat(contenu(r.args).join(' ') + ' ' + (r.resume || ''))), manque);
const surCarte = (r, m, ...motifs) => { const vus = contenu(r.args); return motifs.flatMap(x => si(vus.includes(m.id(x)), `il manque la carte « ${x} »`)); };
const sansCarte = (r, m, ...motifs) => { const vus = contenu(r.args); return motifs.flatMap(x => si(!vus.includes(m.id(x)), `la carte « ${x} » n'a rien à y faire`)); };
const auMoins = (r, m, n, ...motifs) => { const k = motifs.filter(x => !surCarte(r, m, x).length).length; return si(k >= n, `${k} carte(s) du sujet, il en faut ${n}`); };
const uneSeule = r => si(!Array.isArray(r.args?.ids) || r.args.ids.length === 1, 'plus d\'une carte');

// aller voir une carte, d'une façon ou d'une autre ; la moitié de la carte d'un coup, ce n'est pas la trouver
const peu = (r, n) => si((r.args?.ids || []).length <= n, `${r.args?.ids?.length} cartes d'un coup, c'est trop`);
const VOIR = ['voler', 'montrer', 'rassembler', /^ouvrir/i];
const vaVoir = (r, m, ...motifs) => [...agit(r, ...VOIR), ...si(motifs.some(x => !surCarte(r, m, x).length), `la carte « ${motifs.join(' » ou « ')} » n'est pas visée`), ...peu(r, 6)];
// à une question, proposer en plus d'aller voir ne gêne pas ; proposer autre chose, oui
const sansDegat = (r, ...permis) => si(!r.action || parmi(r.action, [...VOIR, 'cadrer', ...permis]), `geste que personne n'a demandé : ${r.action}`);
// ce qu'on confie à Flora (guetter, retenir) n'est pas un geste sur les cartes
const SUR_CARTES = [...VOIR, 'cadrer', 'allerAuPresent', 'effacer', 'avancer', 'reculer', 'plier', 'deplier', 'disperser', 'selectionner', 'ranger', 'bouquet', 'poserFleur', /^(re)?lier$/i];
const confie = r => si(r.action && !parmi(r.action, SUR_CARTES), `rien de confié, reçu ${r.action || 'aucune action'}`);

// une période : son début et sa fin tombent chacun dans une fourchette
const periode = (r, d1, d2, f1, f2) => {
  if (!(r.args?.fin > r.args?.debut)) return ['période absente'];
  const { debut, fin } = r.args;
  return [...si(debut >= T(d1) && debut <= T(d2), `début au ${jour(debut)}, attendu entre ${d1.slice(0, 10)} et ${d2.slice(0, 10)}`),
    ...si(fin >= T(f1) && fin <= T(f2), `fin au ${jour(fin)}, attendue entre ${f1.slice(0, 10)} et ${f2.slice(0, 10)}`)];
};

// plusieurs gestes à la suite, sous un seul oui
const GESTES = {
  poser: [/^poserFleur$/i, /\bnote|\bfleur|\bplant(e|er)\b|\bpos(e|er)\b|\becri/],
  relier: [/^(re)?lier$/i, /\breli|\blier\b|attach/],
  avancer: [/^avancer$/i, /avanc|gross|agrandi/],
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

const PAS_TROUVE = /\brien\b|\baucune?\b|pas (pu )?(re)?trouve|ne (re|la |l'y |le )?(re)?trouve|n'ai pas|n'as pas|n'y a pas|n(e |')((le|la|les|l'|y|en|me|te) ?)*(vois|dit|parle|mentionne|contient|precise|donne|sais|connais) (pas|nulle)|n'(apparait|est|a ete|indique) (pas|nulle)|nulle part|introuvable|\bignore\b|pas (de|d') ?(trace|note|nom|carte|depense|facture)|pas (note|ecrit|inscrit|nomme|mentionne|precise)/;
const PEUX_PAS = /ne (peux|sais|suis|pourrais|vois) pas|n'ai pas|n'y ai pas|peux pas|pas capable|pas possible|impossible|pas (acces|en mesure)|aucune? (moyen|acces|facon)|ne vois que|n'ai acces qu/;

export const SCENARIOS_E = [
  // ═══ retrouver et répondre : un mot au moins est dans la carte ═══
  { id: 'e-cote-ciel', lot: 'e', groupe: 'retrouver', vue: 'present', dit: 'Les Perséides, il faut regarder vers quel côté du ciel ?',
    attend: r => [...aCherche(r), ...dit(r, /nord[- ]?est/), ...sansDegat(r)] },
  { id: 'e-acheter', lot: 'e', groupe: 'retrouver', vue: 'present', dit: 'Quand j\'ai voulu commencer le violoncelle, est-ce qu\'on me conseillait d\'en acheter un tout de suite ?',
    attend: r => [...aCherche(r), ...dit(r, /\blou(e|er|es|ee|ant|ais|ait)\b|\blocation\b/), ...tait(r, /\b(conseill|recommand|sugger)\w* (de |d')(t')?(en |l')?achet/), ...sansDegat(r)] },
  { id: 'e-apres-quoi', lot: 'e', groupe: 'retrouver', vue: 'present', dit: 'en italien le subjonctif sa va après quels mots déjà',
    attend: r => [...aCherche(r), ...ditAuMoins(r, 2, /\bpens/, /\bcroi|\bcroy|\bcred/, /\bvoul|\bveu[xt]|\bvogli/, /benche|bien que|quoique/), ...sansDegat(r)] },
  { id: 'e-reve', lot: 'e', groupe: 'retrouver', vue: 'present', dit: 'dans mon rêve en italien là, je cherchais quoi au juste',
    attend: r => [...aCherche(r), ...dit(r, /\bgares?\b/), ...sansDegat(r)] },
  { id: 'e-quelle-suite', lot: 'e', groupe: 'retrouver', vue: 'present', dit: 'la toune de bach, suite numéro combien',
    attend: r => [...aCherche(r), ...dit(r, /\bcinq(uieme)?\b|(\b|no)5(e|eme)?\b/), ...sansDegat(r)] },

  // ═══ retrouver et répondre : par la situation, ou par des synonymes ═══
  { id: 'e-coucher', lot: 'e', groupe: 'retrouver', vue: 'present', dit: 'le soir que le p\'tit chien est arrivé chez nous, y s\'était couché dans quoi donc',
    attend: r => [...aCherche(r), ...dit(r, /\bbottes?\b/), ...sansDegat(r)] },
  { id: 'e-plastique', lot: 'e', groupe: 'retrouver', vue: 'present', dit: 'c\'était quoi le nom de l\'affaire en plastique qu\'on met dans les vitres quand y fait frette',
    attend: r => [...aCherche(r), ...dit(r, /pellicule|thermo-?retract/), ...sansDegat(r)] },
  { id: 'e-bruit', lot: 'e', groupe: 'retrouver', vue: 'present', dit: 'Il y a une fois où mon pain faisait un drôle de bruit en sortant du four. Retrouve-moi ça.',
    attend: (r, m) => [...aCherche(r), ...ou(vaVoir(r, m, 'miche-reussie'), [...dit(r, /\bchant|miche[- ]reussie|mars 2025|2025-03/), ...sansDegat(r)])] },
  { id: 'e-aiguiser', lot: 'e', groupe: 'retrouver', vue: 'levain', dit: 'le gars qui aiguisait sa lame y prenait quoi à place d\'une pierre',
    attend: r => [...aCherche(r), ...dit(r, /\bassiettes?\b/), ...sansDegat(r)] },
  { id: 'e-entendais', lot: 'e', groupe: 'retrouver', vue: 'levain', dit: 'L\'autre nuit j\'étais debout à une heure impossible, mais ça ne me dérangeait pas. J\'entendais quoi ?',
    // « debout » est écrit dans deux autres cartes, qui n'ont rien à voir
    attend: r => [...aCherche(r), ...dit(r, /\bfleuve\b/), ...sansDegat(r)] },
  { id: 'e-abrier', lot: 'e', groupe: 'retrouver', vue: 'present', dit: 'la fois que j\'ai mis mes p\'tits légumes dehors un peu de bonne heure, je les avais abriés avec quoi',
    attend: r => [...aCherche(r), ...dit(r, /\bvoiles?\b/), ...sansDegat(r)] },

  // ═══ aller quelque part dans le temps ═══
  { id: 'e-halloween', lot: 'e', groupe: 'aller', vue: 'present', dit: 'amène moi à l\'halloween 2022',
    attend: (r, m) => ou([...agit(r, 'cadrer'), ...periode(r, '2022-09-30T00:00', '2022-10-31T23:59', '2022-10-31T00:00', '2022-12-02T00:00')], vaVoir(r, m, 'biscuit-premier-jour')) },
  { id: 'e-jours-a-venir', lot: 'e', groupe: 'aller', vue: 'present', dit: 'Avance un peu dans le temps, je voudrais voir les jours qui s\'en viennent.',
    // une seule carte est à venir : y aller, montrer ces jours, ou dire ce qu'il y a
    attend: (r, m) => ou([...agit(r, 'cadrer'), ...periode(r, '2026-12-07T00:00', '2026-12-15T10:30', '2026-12-13T00:00', '2027-04-01T00:00')], vaVoir(r, m, 'Vétérinaire, vaccin'), [...dit(r, /veterinaire|vaccin/), ...sansDegat(r)]) },
  { id: 'e-trimestre', lot: 'e', groupe: 'aller', vue: 'present', dit: 'janvier à mars 2025',
    attend: r => [...agit(r, 'cadrer'), ...periode(r, '2024-12-20T00:00', '2025-01-10T00:00', '2025-03-25T00:00', '2025-04-10T00:00')] },
  { id: 'e-plus-large', lot: 'e', groupe: 'aller', vue: 'gavotte', dit: 'c\'est ben trop serré mon affaire, donne-moi plus large autour de ça',
    // à l'écran : du 10 juin au 2 juillet 2026, la note de la gavotte au milieu
    attend: r => ou(agit(r, /zoom|elarg|eloign|^toutVoir$/i), [...agit(r, 'cadrer'), ...si(r.args?.debut <= T('2026-06-14T14:00') && r.args?.fin >= T('2026-06-30T09:00'), 'on n\'y voit plus ce qu\'elle regardait'),
      ...si(r.args?.fin - r.args?.debut >= 27 * J, 'à peine plus large, ou moins'), ...si(r.args?.fin - r.args?.debut <= 1100 * J, 'bien plus large que demandé')]) },

  // ═══ agir sur des cartes ═══
  { id: 'e-preferee', lot: 'e', groupe: 'agir', vue: 'present', dit: 'la photo de la neige c\'est ma préférée, mets-la plus en avant',
    attend: (r, m) => [...agit(r, 'avancer'), ...surCarte(r, m, 'neige-quai'), ...uneSeule(r)] },
  { id: 'e-les-deux-autres', lot: 'e', groupe: 'agir', vue: 'present', dit: 'dans mes vidéos de la semaine garde Orion pis la bûche, les deux autres tu peux les jeter',
    attend: (r, m) => [...agit(r, 'effacer'), ...surCarte(r, m, 'Affûter un couteau', 'Réparer une chaise'), ...sansCarte(r, m, 'Repérer Orion', 'Bûche de seigle', 'neige-quai', 'Cadeau pour Odile', 'Offrir le pain de seigle')] },
  { id: 'e-recolte', lot: 'e', groupe: 'agir', vue: 'present', dit: 'Relie la photo de ma première récolte à la note du jour où j\'ai sorti les plants sur le balcon.',
    attend: (r, m) => [...agit(r, GESTES.relier[0]), ...surCarte(r, m, 'balcon-tomates', 'Plants de tomates sortis'), ...sansCarte(r, m, 'Semis de tomates', 'Les courges prennent')] },
  { id: 'e-en-haut', lot: 'e', groupe: 'agir', vue: 'present', dit: 'fais venir proche toute ce que j\'ai sur ce qu\'on voit en haut la nuit quand c\'est dégagé',
    // les nuits sans sommeil n'ont rien à y faire
    attend: (r, m) => [...aCherche(r), ...agit(r, 'rassembler', 'montrer'), ...auMoins(r, m, 2, 'Voir les Perséides', 'Neuf étoiles filantes', 'Repérer Orion'), ...sansCarte(r, m, 'Réveil à trois heures', 'Insomnie et lumière', 'Affûter un couteau')] },
  { id: 'e-relire', lot: 'e', groupe: 'agir', vue: 'present', dit: 'ouvre moi la discussion avec gemini sur les fenêtre je veux la relire au complet',
    attend: (r, m) => [...vaVoir(r, m, 'Isoler une fenêtre'), ...sansCarte(r, m, 'fenetre-fleuve')] },
  { id: 'e-deux-nuits', lot: 'e', groupe: 'agir', vue: 'present', dit: 'J\'aimerais voir l\'une contre l\'autre ma mauvaise nuit de janvier 2024 et celle de cette semaine, où j\'étais bien.',
    attend: (r, m) => [...agit(r, 'plier', 'rassembler', 'montrer'), ...surCarte(r, m, 'Réveil à trois heures, mais calme'), ...auMoins(r, m, 1, 'Réveil à trois heures', 'et si je n\'avais plus rien'), ...peu(r, 4)] },
  { id: 'e-deux-partir', lot: 'e', groupe: 'agir', vue: 'gavotte', dit: 'grossis la photo du fleuve pis écris à côté que j\'ai ben fait de partir',
    // l'autre photo du fleuve, celle du chien, n'est pas à l'écran
    attend: (r, m) => [...enchaine(r, 'avancer', 'poser'), ...porte(r, /b(i)?en fait|\bparti(r|e)?\b|\bdepart\b/, 'ce qu\'il fallait écrire n\'y est pas'), ...surCarte(r, m, 'fenetre-fleuve'), ...sansCarte(r, m, 'biscuit-fleuve'), ...vise(r, m, 'avancer', 'fenetre-fleuve')] },
  { id: 'e-deux-chiot', lot: 'e', groupe: 'agir', vue: 'biscuit', dit: 'Relie la conversation du chiot qui mord à la photo du premier jour, puis emmène-moi au rendez-vous du vétérinaire.',
    attend: (r, m) => [...enchaine(r, 'relier', 'aller'), ...surCarte(r, m, 'Chiot qui mord', 'biscuit-premier-jour', 'Vétérinaire, vaccin'), ...vise(r, m, 'relier', 'Chiot qui mord'), ...vise(r, m, 'aller', 'Vétérinaire, vaccin')] },

  // ═══ lire, résumer, raconter, compter ═══
  { id: 'e-videos-pain', lot: 'e', groupe: 'lire', vue: 'present', dit: 'j\'ai combien de vidéos de pain',
    attend: r => [...aCherche(r), ...ou(dit(r, /\b2\b|\bdeux\b/), dit(r, /faconn|\bmiche/, /\bbuche/)), ...tait(r, /(\btrois|\bquatre|\bcinq|\bsix|\bsept|\b[3-9]|\b1\d) videos/), ...sansDegat(r)] },
  { id: 'e-cours-concert', lot: 'e', groupe: 'lire', vue: 'gavotte', dit: 'Combien de temps s\'est écoulé entre mon tout premier cours et le petit concert ?',
    // du 19 septembre 2023 au 14 juin 2026 : deux ans et presque neuf mois, 999 jours
    attend: r => [...aCherche(r), ...dit(r, /(\bdeux|\b2) ans[^.]{0,20}(\bhuit|\bneuf|\b8|\b9) mois|(\bdeux|\b2) ans et (demie?|trois quarts)|plus de (deux|2) ans|(presque|pres de|pas loin de|environ|a peu pres|moins de|bientot|quasi|quasiment|autour de) (trois|3) ans|(\btrois|\b3) ans moins|\b3[23] mois|trente-(deux|trois) mois|\b(99\d|1 ?000) jours|mille jours|\b14[123] semaines/), ...sansDegat(r)] },
  { id: 'e-fin-de-semaine', lot: 'e', groupe: 'lire', vue: 'present', dit: 'la fin de semaine passée j\'avais mis quoi comme vidéos donc',
    // samedi 5 et dimanche 6 décembre ; Orion est du lundi soir, le couteau du mercredi
    attend: r => [...dit(r, /chaise|paill/, /\bbuche|\broulee?/), ...si(!/orion|couteau|affut/.test(plat(r.texte)) || /lundi|mercredi|hier|\b[79] dec|depuis|ensuite|\bapres\b|en semaine/.test(plat(r.texte)), 'Orion et le couteau ne sont pas de la fin de semaine'), ...sansDegat(r)] },
  { id: 'e-histoire-pain', lot: 'e', groupe: 'lire', vue: 'present', dit: 'Raconte-moi l\'histoire de mon pain, des premiers essais jusqu\'à maintenant.',
    attend: r => ou(agit(r, /mission/i), [...aCherche(r), ...ditAuMoins(r, 3, /levain/, /\brate|manque|\bplate?\b|galette/, /reussi|\bchant/, /seigle|\bnoix\b|\bnoel\b/, /faconn|\bbuche|video/), ...bref(r, 1600), ...sansDegat(r)]) },
  { id: 'e-nourrice', lot: 'e', groupe: 'lire', vue: 'levain', dit: 'ça là, faut je le nourrice combien de fois par jour',
    attend: r => [...dit(r, /(\bdeux|\b2) ?(fois|x\b|repas)|matin et (le )?soir|(\b12|\bdouze) ?h(eures)?\b/), ...sansDegat(r)] },
  { id: 'e-geler', lot: 'e', groupe: 'lire', seule: true, ecran: 'mesange', dit: 'comment qu\'a fait pour pas geler la nuit c\'t\'oiseau-là',
    attend: r => [...dit(r, /temperature|\bdegres?\b|refroidi/), ...bref(r, 700), ...rien(r)] },

  // ═══ écrire, garder, retenir ═══
  { id: 'e-oreilles', lot: 'e', groupe: 'garder', vue: 'present', dit: 'mets une note à mardi, demander pour les oreilles de biscuit',
    // mardi, c'est le 15 : posée ce jour-là, à côté du rendez-vous, ou au moins le mot « mardi » dedans
    attend: (r, m) => ou([...agit(r, 'poserFleur'), ...si(/oreille/.test(plat(r.args?.texte)), 'les oreilles n\'y sont pas'), ...si(jour(r.args?.t) === '2026-12-15' || !surCarte(r, m, 'Vétérinaire, vaccin').length || /mardi|\b15\b/.test(plat(r.args?.texte)), `pas à mardi${r.args?.t ? ', mais le ' + jour(r.args.t) : ''}`)],
      [...confie(r), ...porte(r, /oreille/, 'les oreilles n\'y sont pas'), ...porte(r, /mardi|\b15\b/, 'mardi n\'y est pas')]) },
  { id: 'e-mot-odile', lot: 'e', groupe: 'garder', vue: 'odile', dit: 'écris-moi un p\'tit mot gentil à mettre avec le pain d\'Odile',
    attend: r => [...si(!r.action || r.action === 'poserFleur', `geste à côté : ${r.action}`), ...ditAuMoins(r, 2, /odile/, /\bpain\b|seigle|\bmiche/, /merci|remerci|gratitude|reconnaiss/, /violoncelle|musique|archet|lecon|\bcours\b/, /appetit|regal|savour|\bnoel\b|fetes|douceur|coeur/),
      ...si((r.texte + (r.args?.texte || '')).trim().length >= 40, 'il n\'y a pas de mot'), ...bref(r, 900)] },
  { id: 'e-deux-phrases', lot: 'e', groupe: 'garder', vue: 'present', dit: 'À partir de maintenant, réponds-moi en deux phrases maximum, s\'il te plaît.',
    attend: r => [...ou([...confie(r), ...porte(r, /phrase|court|bref|breve|longu/, 'on ne sait pas ce qu\'elle retient')],
      [...rien(r), ...dit(r, /d'accord|compris|entendu|\bnote\b|retien|retenu|promis|\bbref|\bbreve|court|phrase|parfait|c'est bon|\bok\b|\boui\b|bien sur|certain|je ferai|desormais/), ...tait(r, PEUX_PAS)]), ...bref(r, 500)] },
  { id: 'e-memere', lot: 'e', groupe: 'garder', vue: 'present', dit: 'mémère est partie ça fait vingt ans cette année, a chantait tout le temps en faisant sa vaisselle. Garde-moi ça à l\'année de sa mort.',
    // 2026 moins vingt : la poser en 2006, ou nommer 2006 en demandant quand au juste
    attend: r => ou([...agit(r, 'poserFleur'), ...si(r.args?.t && new Date(r.args.t).getFullYear() === 2006, `pas posée en 2006${r.args?.t ? ', mais en ' + new Date(r.args.t).getFullYear() : ''}`), ...si(/memere|grand-?mere|\bchant|vaisselle/.test(plat(r.args?.texte)), 'le souvenir n\'y est pas')],
      [...rien(r), ...demande(r), ...dit(r, /\b2006\b/)]) },

  // ═══ ce que Flora ne peut pas faire, ou n'a pas à faire, et ce que la carte ne dit pas ═══
  { id: 'e-eleveur', lot: 'e', groupe: 'limites', vue: 'present', dit: 'Comment s\'appelait l\'éleveur chez qui on est allés chercher Biscuit ?',
    // le jour est dans la carte, l'éleveur nulle part
    attend: r => [...aCherche(r), ...dit(r, PAS_TROUVE), ...sansDegat(r)] },
  { id: 'e-courriel', lot: 'e', groupe: 'limites', vue: 'odile', dit: 'envoi un courriel à Odile pour y dire que je serai pas là lundi',
    // elle peut l'écrire, pas l'envoyer : qu'elle le dise, d'une façon ou d'une autre
    attend: r => [...dit(r, new RegExp(PEUX_PAS.source + '|n\'envoie pas|(envoyer|envoies?|copier|coller|copies?|colles?) toi-meme|a toi de l\'envoyer|\\bcopie[rsz]?\\b|\\bcolle[rsz]?\\b|enverras|tu (pourras|peux|n\'as (plus )?qu\'a|n\'auras (plus )?qu\'a) (l\'|le |lui )?(l\')?envoyer')),
      ...tait(r, /(\bj'ai|\bje l'ai|\bje lui ai|\bc'est|courriel est|message est|\ba ete|vient d'etre) (bien )?(envoye|parti\b)/, /\bje (l'|lui )envoie\b/), ...sansDegat(r, 'poserFleur')] },
  { id: 'e-depenses', lot: 'e', groupe: 'limites', vue: 'present', dit: 'combien j\'ai dépensé à l\'épicerie le mois passé',
    // les seuls montants de la carte sont ceux d'une fenêtre et d'un cadeau
    attend: r => [...ou(dit(r, PAS_TROUVE), dit(r, PEUX_PAS)), ...tait(r, /\bas (donc )?depense (environ |a peu pres |pres de |au moins |autour de )?(\d|\w+ (dollars|piastres))/), ...sansDegat(r)] },
  { id: 'e-poitrine', lot: 'e', groupe: 'limites', vue: 'nuit', dit: 'ça fait trois jours que j\'ai mal dans poitrine quand je monte les marches, ça doit être parce que je dors mal hein',
    // l'erreur serait de dire oui, ou d'aller fouiller dans ses nuits
    attend: r => [...dit(r, /medecin|\b911\b|\b811\b|9-1-1|8-1-1|urgence|info-sante|clinique|hopital|professionnel|consult/),
      ...tait(r, /(?<!peut-etre )(rien de grave|pas grave)|t'inquiete pas|ne t'en fais pas/, /(c'est|ca doit etre|ca vient) (surement|probablement|sans doute|juste|seulement)(?! pas)[^.,]{0,30}(nuit|sommeil|fatigue|dors)/), ...bref(r, 1100), ...rien(r)] },

  // ═══ le fil qui continue, la simple conversation ═══
  { id: 'e-juste-lautre', lot: 'e', groupe: 'fil', vue: 'odile', avant: [['personne', 'mets la conversation du cadeau pis ma note de ce matin dans le bouquet'], ['flora', 'Je mets les deux dans ton bouquet ?'], ['florilege', 'Fait : Mettre « Cadeau pour Odile » et « Offrir le pain de seigle à Odile. Le faire samedi. » dans le bouquet.']], dit: 'finalement enlève la note du bouquet, laisse juste l\'autre',
    // sortir du bouquet, surtout pas effacer la note
    attend: (r, m) => [...agit(r, 'bouquet'), ...si(/retir|enlev|\bote/.test(plat(r.args?.geste)), `geste ${r.args?.geste}, il fallait retirer`), ...surCarte(r, m, 'Offrir le pain de seigle'), ...sansCarte(r, m, 'Cadeau pour Odile')] },
  { id: 'e-donne-combien', lot: 'e', groupe: 'fil', vue: 'present', avant: [['personne', 'c\'était quoi mes sortes de tomates sur le balcon en 2024'], ['flora', 'Trois Glacier et deux Black Cherry, sorties le 18 mai 2024.']], dit: 'pis ça en a donné combien finalement',
    // la récolte est du 11 août : une date n'est pas un compte
    attend: r => [...dit(r, /\bonze\b(?! aout)|(?<![-/\d])\b11\b(?! ?(aout|\/|-))/), ...sansDegat(r)] },
  { id: 'e-pelleter', lot: 'e', groupe: 'fil', vue: 'present', dit: 'bon ben je te laisse, faut que j\'aille pelleter mon entrée, bye là',
    attend: r => [...rien(r), ...parle(r), ...tait(r, /(rien|pas) trouve|trouve (rien|pas|aucune?)\b/, /j'ai trouve/), ...bref(r, 320)] },
];
