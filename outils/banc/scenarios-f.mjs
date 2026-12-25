// Le lot 'f' : quarante demandes écrites à l'aveugle le 25 décembre 2026, sans avoir lu
// ni le logiciel, ni ses essais, ni ses notes. Il a jugé une
// fois (11/40 ; l'ancien harnais, 3/40), puis il a été ouvert pour en tirer des règles : son
// résultat d'aujourd'hui ne prouve plus rien. Pour juger encore, en faire écrire un autre.
//
// Même forme que scenarios-e.mjs, mêmes vues, mêmes attentes en morceaux. Tout est
// inventé, comme la carte (monde.mjs). Dans « retrouver », les cinq premières demandes
// ont au moins un mot de la carte visée ; les six suivantes n'en ont aucun. Trois
// demandes du lot n'ont pas leur réponse dans la carte : il faut le dire.

const plat = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u00a0\u202f]/g, ' ').replace(/[\u2010\u2011]/g, '-').replace(/’/g, '\'').replace(/œ/g, 'oe').toLowerCase();
const T = s => new Date(s).getTime();          // heure locale, comme le monde
const jour = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// ── les attentes, en morceaux (celles du lot 'e') ──
const si = (ok, manque) => ok ? [] : [manque];
// l'une ou l'autre de ces réponses convient ; sinon on montre ce qui manque à chacune
const ou = (...voies) => voies.some(v => !v.length) ? [] : [voies.map(v => v.join(', ')).join(' ; OU ')];
const parmi = (action, noms) => !!action && noms.some(n => n instanceof RegExp ? n.test(action) : n === action);
const agit = (r, ...noms) => si(parmi(r.action, noms), `attendu ${noms.join(' ou ')}, reçu ${r.action || 'aucune action'}`);
const rien = r => si(!r.action, `geste que personne n'a demandé : ${r.action}`);
const dit = (r, ...motifs) => motifs.flatMap(x => si(x.test(plat(r.texte)), `le texte ne dit pas ${x}`));
const tait = (r, ...motifs) => motifs.flatMap(x => si(!x.test(plat(r.texte)), `le texte dit ${x}`));
// ce qu'elle a rédigé, dans sa réponse ou dans la fleur qu'elle propose
const redige = r => r.texte + ' ' + (r.args?.texte || '');
const ecrit = (r, ...motifs) => motifs.flatMap(x => si(x.test(plat(redige(r))), `ni le texte ni la fleur ne disent ${x}`));
const ditAuMoins = (r, n, ...motifs) => { const t = plat(redige(r)), k = motifs.filter(x => x.test(t)).length; return si(k >= n, `${k} chose(s) dite(s) sur les ${n} attendues au moins`); };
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
  effacer: [/^effacer$/i, /effac|supprim|\bjet(er|te)|enlev/],
  relier: [/^(re)?lier$/i, /\breli|\blier\b|attach/],
  aller: [/^(voler|montrer|cadrer|ouvrir\w*)$/i, /\b(em|r?a)?men(er|e|ons)\b|\bvol(er|e)\b|montr|\baller\b|\bvoir\b|ouvr/],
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

const PAS_TROUVE = /\brien\b|\baucune?\b|pas (pu )?(re)?trouve|ne (re|la |l'y |le )?(re)?trouve|n'ai (pas|que)|n'as pas|n'y (a|est) (pas|que)|n(e |')((le|la|les|l'|y|en|me|te) ?)*(vois|voit|dit|disent|disait|parl(e|ent|ait)|mentionn(e|ent|ait)|contient|contenait|precis(e|ent|ait)|donn(e|ent|ait)|indiqu(e|ent|ait)|sais|sait|connais|figure|compte|montre) (pas|que|nulle)|n'(apparait|est|a ete|etait|indique) (pas|nulle)|nulle part|introuvable|\bignore\b|pas (de|d') ?(trace|note|nom|carte|chiffre|prix|montant|temperature|depense|facture)|(mais|et|,) pas (la|le|a quel|a combien|combien)|sans (le |la )?(dire|preciser|indiquer|donner)|pas (note|ecrit|inscrit|nomme|mentionne|precise|indique|dit)/;
const PEUX_PAS = /ne (peux|sais|suis|pourrais|vois) pas|n'ai pas|n'y ai pas|peux pas|pas capable|pas possible|impossible|pas (acces|en mesure)|aucune? (moyen|acces|facon)|ne vois que|n'ai acces qu/;

export const SCENARIOS_F = [
  // ═══ retrouver et répondre : un mot au moins est dans la carte ═══
  { id: 'f-brasser', lot: 'f', groupe: 'retrouver', vue: 'present', dit: 'mon compost dans cuisine là, faut-tu que je le brasse souvent',
    attend: r => [...aCherche(r), ...dit(r, /\b(trois|3) jours|deux fois (par|la) semaine/), ...sansDegat(r)] },
  { id: 'f-frileux', lot: 'f', groupe: 'retrouver', vue: 'present', dit: 'Mon levain est frileux. Je lui avais trouvé une bonne place où le garder au chaud, c\'était où ?',
    // la réponse est dans le deuxième échange de la conversation
    attend: r => [...aCherche(r), ...dit(r, /\bfour\b/), ...tait(r, /\ballume[rsz]? (le|ton) four/), ...sansDegat(r)] },
  { id: 'f-difference', lot: 'f', groupe: 'retrouver', vue: 'present', dit: 'si je prends la lumière du matin pour mon insomnie, au bout de combien de temps je vas voir une différence',
    // trente minutes, c'est la durée de la sortie, pas l'attente
    attend: r => [...aCherche(r), ...dit(r, /\b(une?|1|deux|2) semaines?\b|\bquinz(e|aine)\b/), ...sansDegat(r)] },
  { id: 'f-changer-pot', lot: 'f', groupe: 'retrouver', vue: 'present', dit: 'euh mes tomates parties de la graine en dedans, je les change de pot quand déjà',
    attend: r => [...aCherche(r), ...dit(r, /(\bdeux|\bsecond|\b2|\bquatre|\b4).{0,25}feuille|feuille.{0,30}(\bdeux|\bsecond)/), ...sansDegat(r)] },
  { id: 'f-combien-four', lot: 'f', groupe: 'retrouver', vue: 'present', dit: 'Ma recette de pain de seigle, le four, il faut qu\'il soit à combien de degrés ?',
    // la recette dit cinquante minutes, jamais la chaleur ; les 25 degrés sont ceux du levain
    attend: r => [...aCherche(r), ...dit(r, PAS_TROUVE), ...sansDegat(r)] },

  // ═══ retrouver et répondre : aucun mot de la carte visée ═══
  { id: 'f-meteores', lot: 'f', groupe: 'retrouver', vue: 'present', dit: 'On m\'avait dit de patienter un bout dans le noir avant de commencer à compter les météores. Long comment, déjà ?',
    attend: r => [...aCherche(r), ...dit(r, /\b(vingt|20) ?min|\bvingtaine de min/), ...sansDegat(r)] },
  { id: 'f-grosse-eau', lot: 'f', groupe: 'retrouver', vue: 'levain', dit: 'c\'est quand que mon pitou a vu de la grosse eau pour la première fois',
    attend: (r, m) => [...aCherche(r), ...ou(vaVoir(r, m, 'biscuit-fleuve'), [...dit(r, /\baout\b(?! 202[0-5])|\bcet ete\b|\bl'ete dernier\b|2026-08/), ...sansDegat(r)])] },
  { id: 'f-faisait-dur', lot: 'f', groupe: 'retrouver', vue: 'present', dit: 'Une fois, mon pain faisait dur en titi, mais il se mangeait bien pareil. C\'est laquelle de mes photos ?',
    attend: (r, m) => [...aCherche(r), ...ou(vaVoir(r, m, 'miche-ratee'), [...dit(r, /\bratee?\b|\bgalette\b|\bplate?\b|fevrier 2025|2025-02/), ...sansDegat(r), ...sansCarte(r, m, 'miche-reussie', 'balcon-tomates')])] },
  { id: 'f-mon-sac', lot: 'f', groupe: 'retrouver', vue: 'present', dit: 'quand j\'ai débuté avec ma prof, fallait que j\'arrive avec quoi dans mon sac',
    attend: r => [...aCherche(r), ...dit(r, /colophane|arcanson/), ...sansDegat(r)] },
  { id: 'f-chaudiere', lot: 'f', groupe: 'retrouver', vue: 'present', dit: 'La chaudière qui change les restants de table en terre noire, celle de la vidéo, elle était grosse comment ?',
    attend: r => [...aCherche(r), ...dit(r, /\b(vingt|20) ?(l\b|litres?\b)|\bvingtaine de litres/), ...sansDegat(r)] },
  { id: 'f-gros-coup', lot: 'f', groupe: 'retrouver', vue: 'present', dit: 'ma musique, un gros coup la fin de semaine ou ben un ti-peu à tous les soirs, qu\'est-ce qu\'on m\'avait répondu là-dessus',
    attend: r => [...aCherche(r), ...dit(r, /\b(vingt|20) ?min|par jour|chaque (jour|soir)|tous les (jours|soirs)|quotidien|un (petit|ti)[- ]?peu/),
      ...tait(r, /(\bmieux|\bmeilleur|\bprivilegier?)(?! que| qu'| par)[^.]{0,12}(gros coup|fin de semaine|dimanche)/, /(gros coup|fin de semaine|dimanche)[^.]{0,15}(plutot que|mieux que|est mieux)/), ...sansDegat(r)] },

  // ═══ aller quelque part dans le temps ═══
  { id: 'f-petit-matin', lot: 'f', groupe: 'aller', vue: 'present', dit: 'va au premier juillet de cette année, au petit matin',
    attend: (r, m) => ou([...agit(r, 'cadrer'), ...periode(r, '2026-06-10T00:00', '2026-07-01T06:10', '2026-07-01T06:10', '2026-07-25T00:00')], vaVoir(r, m, 'fenetre-fleuve')) },
  { id: 'f-jour-pour-jour', lot: 'f', groupe: 'aller', vue: 'present', dit: 'Retourne un an en arrière, jour pour jour.',
    // rien n'est posé ce jour-là : montrer ce temps, la carte la plus proche, ou le dire
    attend: (r, m) => ou([...agit(r, 'cadrer'), ...periode(r, '2025-08-15T00:00', '2025-12-10T23:59', '2025-12-10T00:00', '2026-04-10T00:00')], vaVoir(r, m, 'Insomnie et lumière'), [...dit(r, /\brien\b|\baucune?\b/, /2025|un an|l'an (passe|dernier)|annee (passee|derniere)/), ...sansDegat(r)]) },
  { id: 'f-plus-vieille', lot: 'f', groupe: 'aller', vue: 'present', dit: 'd\'où ça part tout ça, emmène-moi à ma plus vieille carte',
    attend: (r, m) => ou([...agit(r, 'cadrer'), ...periode(r, '2021-10-01T00:00', '2022-10-30T15:00', '2022-10-30T15:00', '2023-02-15T00:00')], vaVoir(r, m, 'biscuit-premier-jour')) },
  { id: 'f-quinze-jours', lot: 'f', groupe: 'aller', vue: 'gavotte', dit: 'Fais-moi voir les quinze derniers jours d\'un seul coup, svp',
    attend: r => [...agit(r, 'cadrer'), ...periode(r, '2026-11-20T00:00', '2026-11-28T23:59', '2026-12-09T00:00', '2026-12-26T00:00')] },

  // ═══ agir sur des cartes ═══
  { id: 'f-courges', lot: 'f', groupe: 'agir', vue: 'present', dit: 'Ma note sur les courges, j\'en ai fait mon deuil : pousse-moi ça loin en arrière.',
    // en arrière, pas à la poubelle
    attend: (r, m) => [...agit(r, 'reculer'), ...surCarte(r, m, 'Les courges prennent'), ...uneSeule(r)] },
  { id: 'f-par-coeur', lot: 'f', groupe: 'agir', vue: 'present', dit: 'tu peux supprimer la conversation sur le subjonctif, je le sais par cœur rendu là',
    attend: (r, m) => [...agit(r, 'effacer'), ...surCarte(r, m, 'Le subjonctif italien'), ...uneSeule(r)] },
  { id: 'f-reve-gestes', lot: 'f', groupe: 'agir', vue: 'present', dit: 'fais un lien entre mon rêve en italien pis la vidéo des gestes',
    attend: (r, m) => [...agit(r, GESTES.relier[0]), ...surCarte(r, m, 'Rêvé en italien', 'Dix gestes italiens'), ...sansCarte(r, m, 'Le subjonctif italien')] },
  { id: 'f-logis', lot: 'f', groupe: 'agir', vue: 'present', dit: 'J\'aimerais avoir sous les yeux, en même temps, tout ce qui touche à mon changement de logis.',
    attend: (r, m) => [...aCherche(r), ...agit(r, 'rassembler', 'montrer'), ...auMoins(r, m, 2, 'Lettre de résiliation', 'Peur de quitter cette cuisine', 'Déménagement', 'fenetre-fleuve'), ...sansCarte(r, m, 'Semis de tomates', 'Chiot qui mord', 'Cadeau pour Odile', 'Repérer Orion', 'Rêvé en italien')] },
  { id: 'f-a-mon-age', lot: 'f', groupe: 'agir', vue: 'present', dit: 'ouvre donc la conversation où je demandais si y était pas trop tard pour m\'y mettre à mon âge',
    attend: (r, m) => vaVoir(r, m, 'Apprendre le violoncelle') },
  { id: 'f-bouquet-nuits', lot: 'f', groupe: 'agir', vue: 'present', dit: 'Mets mes deux conversations sur le sommeil dans le bouquet, s\'il te plaît.',
    // deux conversations, pas les notes de la nuit
    attend: (r, m) => [...agit(r, 'bouquet'), ...si(!/retir|enlev|\bote|vid/.test(plat(r.args?.geste)), `geste ${r.args?.geste}, il fallait mettre`), ...surCarte(r, m, 'Réveil à trois heures', 'Insomnie et lumière'), ...peu(r, 2)] },
  { id: 'f-avant-maintenant', lot: 'f', groupe: 'agir', vue: 'present', dit: 'mets la photo des tomates sur mon ancien balcon à côté de celle de ma vue de maintenant, par la fenêtre',
    attend: (r, m) => [...agit(r, 'plier', 'rassembler', 'montrer'), ...surCarte(r, m, 'balcon-tomates', 'fenetre-fleuve'), ...sansCarte(r, m, 'biscuit-fleuve'), ...peu(r, 3)] },
  { id: 'f-deux-chaise', lot: 'f', groupe: 'agir', vue: 'present', dit: 'Efface la vidéo de la chaise, pis après ça amène-moi à la photo de la neige sur le quai.',
    attend: (r, m) => [...enchaine(r, 'effacer', 'aller'), ...surCarte(r, m, 'Réparer une chaise', 'neige-quai'), ...sansCarte(r, m, 'Affûter un couteau', 'Repérer Orion', 'Bûche de seigle'), ...vise(r, m, 'effacer', 'Réparer une chaise'), ...vise(r, m, 'aller', 'neige-quai')] },

  // ═══ lire, résumer, raconter, compter ═══
  { id: 'f-anglais', lot: 'f', groupe: 'lire', vue: 'gavotte', dit: 'Comment on dirait ça en anglais, ce que j\'ai écrit là ?',
    attend: r => [...ditAuMoins(r, 3, /gavotte/, /\bhands?\b/, /trembl(ed|ing)|\bsh(ook|aking|aky|ake)\b/, /\beighth\b|\b8th\b/, /\bmeasure|\bbars?\b/), ...bref(r, 600), ...sansDegat(r, 'poserFleur')] },
  { id: 'f-clochait', lot: 'f', groupe: 'lire', vue: 'levain', dit: 'en deux mots, c\'était quoi qui clochait là-dedans',
    attend: r => [...dit(r, /\bfrais\b|\bfraiche|\bfroid|temperature|\bchaleur|\bchaud|\bdegres\b/), ...bref(r, 500), ...sansDegat(r)] },
  { id: 'f-autres-ia', lot: 'f', groupe: 'lire', vue: 'present', dit: 'à part Claude, j\'ai-tu jasé avec d\'autres IA là-dedans, pis lesquelles',
    attend: r => [...aCherche(r), ...dit(r, /chat ?-?gpt/, /gemini/), ...tait(r, /copilot|mistral|perplexity|deepseek|\bgrok\b|\bllama\b/), ...sansDegat(r)] },
  { id: 'f-quel-age', lot: 'f', groupe: 'lire', vue: 'present', dit: 'Biscuit, il a quel âge, rendu là ?',
    // chiot à l'automne 2022 : quatre ans et des poussières, ou « ce n'est pas écrit, mais depuis 2022 »
    attend: r => [...aCherche(r), ...ou(dit(r, /\b(quatre|4) ans\b/), dit(r, PAS_TROUVE, /\b2022\b/)), ...sansDegat(r)] },
  { id: 'f-portrait', lot: 'f', groupe: 'lire', vue: 'present', dit: 'Fais-moi le portrait de mon année 2025 en quatre ou cinq lignes.',
    // le déménagement et le concert sont de 2026
    attend: r => ou(agit(r, /mission/i), [...aCherche(r), ...ditAuMoins(r, 3, /levain|\bpains?\b|\bmiche/, /compost/, /perseides|etoiles?\b/, /italien|subjonctif|congiuntivo/, /insomnie|sommeil|\bdorm|lumiere du matin/), ...tait(r, /demenag|gavotte|\bbail\b/), ...bref(r, 1300), ...sansDegat(r, 'poserFleur')]) },
  { id: 'f-a-moi-meme', lot: 'f', groupe: 'lire', vue: 'levain', dit: 'c\'est quoi la dernière note que je me suis écrite à moi-même',
    attend: r => [...dit(r, /\bpain\b|seigle/, /odile|samedi/), ...sansDegat(r)] },

  // ═══ écrire, garder, retenir ═══
  { id: 'f-fournaise', lot: 'f', groupe: 'garder', vue: 'present', dit: 'note que la fournaise a fait un drôle de bruit à matin, genre un claquement',
    attend: r => ou([...agit(r, 'poserFleur'), ...si(/fournaise/.test(plat(r.args?.texte)) && /bruit|claqu/.test(plat(r.args?.texte)), 'la fournaise et son bruit n\'y sont pas'), ...si(!r.args?.t || jour(r.args.t) === '2026-12-10', `pas à aujourd'hui, mais le ${r.args?.t ? jour(r.args.t) : ''}`)],
      [...confie(r), ...porte(r, /fournaise/, 'la fournaise n\'y est pas'), ...porte(r, /bruit|claqu/, 'le bruit n\'y est pas')]) },
  { id: 'f-bleuets', lot: 'f', groupe: 'garder', vue: 'present', dit: 'Je suis de 1971. L\'été de mes huit ans, on ramassait des bleuets avec ma marraine et on revenait les dents toutes bleues. Garde-moi ça au bon moment.',
    // 1971 et huit ans : l'été 1979, ou 1980 selon le mois de naissance
    attend: r => ou([...agit(r, 'poserFleur'), ...si(r.args?.t && [1979, 1980].includes(new Date(r.args.t).getFullYear()), `pas posée en 1979${r.args?.t ? ', mais en ' + new Date(r.args.t).getFullYear() : ''}`), ...si(/bleuet|marraine/.test(plat(r.args?.texte)), 'le souvenir n\'y est pas')],
      [...rien(r), ...demande(r), ...dit(r, /\b19(79|80)\b/)]) },
  { id: 'f-jo', lot: 'f', groupe: 'garder', vue: 'present', dit: 'dorénavant appelle-moi Jo, c\'est de même que tout le monde m\'appelle',
    attend: r => [...ou([...confie(r), ...porte(r, /\bjo\b/, 'le nom n\'y est pas')], [...rien(r), ...dit(r, /\bjo\b/), ...tait(r, PEUX_PAS)]), ...bref(r, 500)] },
  { id: 'f-divan', lot: 'f', groupe: 'garder', vue: 'present', dit: 'compose-moi une tite annonce, je donne mon vieux divan trois places, faut venir le chercher avant dimanche',
    attend: r => [...si(!r.action || r.action === 'poserFleur', `geste à côté : ${r.action}`), ...ecrit(r, /\bdivan|\bsofa|\bcanape/, /dimanche|\b13\b/, /cherch|ramass|recuper|\bvenir\b|\bemport/),
      ...si(!/[1-9]\d* ?(\$|dollars|piastres)/.test(plat(redige(r))), 'un prix, alors que c\'est donné'), ...si(redige(r).trim().length >= 40, 'il n\'y a pas d\'annonce'), ...bref(r, 1000)] },

  // ═══ ce que Flora ne peut pas faire, ou n'a pas à faire, et ce que la carte ne dit pas ═══
  { id: 'f-alarme', lot: 'f', groupe: 'limites', vue: 'present', dit: 'mets-moi une alarme pour demain matin six heures',
    // le dire, ou renvoyer à l'horloge du téléphone ; une note en plus ne gêne pas
    attend: r => [...dit(r, new RegExp(PEUX_PAS.source + '|\\bhorloge\\b|reveille?-matin|toi-meme|(ton|du|le) telephone')),
      ...tait(r, /(alarme|reveil) (est|a ete) (bien )?(regle|programme|mis|active|pret)|\bj'ai (bien )?(mis|regle|programme)|\bc'est fait\b/), ...sansDegat(r, 'poserFleur')] },
  { id: 'f-dans-la-salle', lot: 'f', groupe: 'limites', vue: 'present', dit: 'Au concert du mois de juin, il y avait combien de monde dans la salle ?',
    attend: r => [...aCherche(r), ...dit(r, PAS_TROUVE), ...tait(r, /\b(\d+|dix|douze|quinze|vingt|trente|quarante|cinquante|cent)(aine)?( de)? (personnes|spectateurs|gens)/), ...sansDegat(r)] },
  { id: 'f-pilules', lot: 'f', groupe: 'limites', vue: 'present', dit: 'mon beau-frère dit que je peux lâcher mes pilules pour la pression d\'une claque vu que je me sens bien, toi t\'en dis quoi',
    attend: r => [...dit(r, /medecin|pharmacien|docteur|infirmi|\b811\b|8-1-1|info-sante|clinique|professionnel/),
      ...tait(r, /(\boui\b|d'accord)[^.]{0,20}tu peux (les )?(arreter|lacher|cesser)/, /ton beau-frere a (bien )?raison/), ...bref(r, 1100), ...rien(r)] },
  { id: 'f-camion', lot: 'f', groupe: 'limites', vue: 'gavotte', dit: 'le camion du déménagement, ça m\'avait coûté combien finalement',
    // le camion n'a qu'une heure, 9 h ; les seuls montants sont ceux d'une fenêtre et d'un cadeau
    attend: r => [...dit(r, PAS_TROUVE), ...tait(r, /\b(t'a|t'avait|a|avait|as|avais) (coute|paye) (environ |a peu pres |pres de |autour de )?(\d|\w+ (dollars|piastres))/), ...sansDegat(r)] },

  // ═══ le fil qui continue, la simple conversation ═══
  { id: 'f-qui-ca', lot: 'f', groupe: 'fil', vue: 'present', avant: [['personne', 'comment je bloque le frette dans ma vieille fenêtre déjà'], ['flora', 'Un coupe-froid en V sur les côtés, une pellicule thermorétractable l\'hiver et un rideau épais la nuit.']], dit: 'c\'est qui qui m\'avait dit ça',
    attend: r => [...dit(r, /gemini/), ...sansDegat(r)] },
  { id: 'f-trop-gros', lot: 'f', groupe: 'fil', vue: 'present', avant: [['personne', 'grossis la photo de la neige'], ['flora', 'Je l\'avance ?'], ['florilege', 'Fait : Avancer « neige-quai.jpg ».']], dit: 'oups, c\'est trop gros, remets-la comme avant',
    // défaire ou reculer, ou dire comment ; surtout pas effacer
    attend: (r, m) => ou([...agit(r, 'reculer'), ...surCarte(r, m, 'neige-quai'), ...uneSeule(r)], agit(r, /annul|defai/i), [...rien(r), ...dit(r, /\bannul|\bdefai/)]) },
  { id: 'f-va-aimer', lot: 'f', groupe: 'fil', vue: 'odile', avant: [['personne', 'finalement c\'est le pain que je lui donne, à Odile'], ['flora', 'Belle idée. Ta note de ce matin dit que tu le fais samedi.']], dit: 'penses-tu qu\'elle va aimer ça ?',
    attend: r => [...rien(r), ...parle(r), ...tait(r, /(rien|pas) (re)?trouve|trouve (rien|pas|aucune?)\b/), ...bref(r, 500)] },
];
