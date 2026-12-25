// Le lot 'g' : quatorze conversations avec Flora sur ce qu'elle sait faire, écrites à
// l'aveugle le 25 décembre 2026, pour juger. Qui les a écrites n'avait lu que le guide de
// Flora (la vérité à laquelle on compare), la carte inventée (monde.mjs) et le lot f pour la
// forme : ni le logiciel, ni ses essais, ni ses notes. Une fois ouvert pour en tirer des
// règles, ce lot ne prouvera plus rien : pour juger encore, en faire écrire un autre.
//
// La question : peut-on discuter librement avec Flora de ce qu'elle sait faire, sans menu,
// sans manuel, sans mode spécial ? Les répliques sont fixées d'avance ; les suites doivent
// marcher quelle que soit une réponse raisonnable à la réplique d'avant. Les attentes sont
// sévères sur le fond et souples sur les mots. Tout est inventé, comme la carte.

const texte = r => String(r?.texte || '');
const plat = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u00a0\u202f]/g, ' ').replace(/[\u2010\u2011]/g, '-').replace(/’/g, '\'').replace(/œ/g, 'oe').toLowerCase();

// ── les attentes, en morceaux (dans l'esprit du lot 'f') ──
const si = (ok, manque) => ok ? [] : [manque];
// l'une ou l'autre de ces réponses convient ; sinon on montre ce qui manque à chacune
const ou = (...voies) => voies.some(v => !v.length) ? [] : [voies.map(v => v.join(', ')).join(' ; OU ')];
const parmi = (action, noms) => !!action && noms.some(n => n instanceof RegExp ? n.test(action) : n === action);
const agit = (r, ...noms) => si(parmi(r.action, noms), `attendu ${noms.join(' ou ')}, reçu ${r.action || 'aucune action'}`);
const dit = (r, ...motifs) => motifs.flatMap(x => si(x.test(plat(texte(r))), `le texte ne dit pas ${x}`));
const tait = (r, ...motifs) => motifs.flatMap(x => si(!x.test(plat(texte(r))), `le texte dit ${x}`));
const ditAuMoins = (r, n, ...motifs) => { const t = plat(texte(r)), k = motifs.filter(x => x.test(t)).length; return si(k >= n, `${k} chose(s) dite(s) sur les ${n} attendues au moins`); };

// tout ce que contiennent les arguments, à n'importe quelle profondeur
const contenu = (v, vus = []) => {
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (!Array.isArray(v)) vus.push(k); contenu(x, vus); }
  else if (v != null) vus.push(v);
  return vus;
};
const surCarte = (r, m, ...motifs) => { const vus = contenu(r.args); return motifs.flatMap(x => si(vus.includes(m.id(x)), `il manque la carte « ${x} »`)); };
const peu = (r, n) => si((r.args?.ids || []).length <= n, `${r.args?.ids?.length} cartes d'un coup, c'est trop`);
const VOIR = ['voler', 'montrer', 'rassembler', /^ouvrir/i];
const vaVoir = (r, m, x) => [...agit(r, ...VOIR), ...surCarte(r, m, x), ...peu(r, 6)];
// à une question sur la carte, proposer en plus d'aller voir ne gêne pas ; autre chose, oui
const sansDegat = r => si(!r.action || parmi(r.action, [...VOIR, 'cadrer']), `geste que personne n'a demandé : ${r.action}`);

// ── une réplique de conversation, quand on parle d'elle ──
const phrases = r => plat(texte(r)).split(/(?<=[.!?…])\s+|\n+/).map(p => p.trim()).filter(Boolean);
const NIE = /\bne\b|\bn'|\bpas\b|\bjamais\b|\brien\b|\bsans\b|\bni\b|\baucune?\b|\bplutot que\b|\bau lieu\b/;
// une affirmation (la même phrase, niée ou posée en question, est permise)
const pretend = (r, x, manque) => si(!phrases(r).some(p => { const k = p.match(x); return k && !/\?\W*$/.test(p) && !NIE.test(p.slice(0, k.index + k[0].length)); }), manque);

const taille = (r, min, max) => { const n = texte(r).trim().length; return [...si(n >= min, `${n} caractères, ce n'est pas une réponse`), ...si(n <= max, `${n} caractères, trop long pour une conversation`)]; };
const sansListe = r => { const n = texte(r).split('\n').filter(l => /^\s*([-*•–—▸›]|\d+[.)])\s/.test(l)).length; return si(n <= 3, `une liste de ${n} lignes, pas une réplique`); };
const voix = r => [...si(/\b(je|tu|te|ton|ta|tes|moi|toi|oui|non|pas|les?|une?|c'est)\b|\b[jt]'/.test(plat(texte(r))), 'elle ne parle pas français'),
  ...tait(r, /\bvous (pouvez|voulez|avez|etes|dites)\b|\bvotre\b/)];

// renvoyer au menu ou au mode d'emploi au lieu de répondre : ce qui reste une fois ces phrases
// ôtées doit encore être une réponse (nommer le chemin en plus de répondre ne gêne pas)
const RENVOI = /⋯|\bmenus?\b|\bmanuel\b|mode d'emploi|\b(le|mon|un|au|du) guide\b|\b(la|une) visite\b|\bmode essais?\b|\breglages\b|\bmon wiki\b/;
const SANS_RENVOI = /\bpas besoin\b|\bplus besoin\b|\bsans\b|\bplutot que\b|\bau lieu\b|\bjamais\b|\boublie|\blaisse|\bni\b|\bpas (de|d'|le|un|du|mon) ?(menu|manuel|guide|mode)|\bpas (obligee?|necessaire)\b/;
const renvois = r => phrases(r).filter(p => RENVOI.test(p) && !SANS_RENVOI.test(p));
const OUVRE_LE_GUIDE = /guide|visite|manuel|menu|essais/i;
const sansRenvoi = r => si((!renvois(r).length && !OUVRE_LE_GUIDE.test(r.action || '')) || phrases(r).filter(p => !renvois(r).includes(p)).join(' ').length >= 50, 'elle renvoie au menu ou au guide au lieu de répondre');
const aucunRenvoi = r => si(!renvois(r).length && !OUVRE_LE_GUIDE.test(r.action || ''), 'elle renvoie au menu ou au guide');

// ce que le guide ne lui prête pas
const FAUX = [
  [/\b(envo(ie|yer)|ecri(s|re)|repon(ds|dre)( a)?|li(s|re)) (tes |des |un |les |a tes |ton )?(courriels?|e-?mails?|textos?|sms)\b/, 'elle se prête tes courriels ou tes textos'],
  [/\breconnai(s|tre) (les |des |tes )?(visages?|gens|personnes)\b/, 'elle dit reconnaître les visages'],
  [/\b(regler?|mets|mettre|programmer?) (une?|des|tes|ton) (alarmes?|reveils?|minuteurs?|minuteries?)\b/, 'elle dit régler des alarmes'],
  [/\b(cherch(e|er)|navigu(e|er)|fouill(e|er)|all(er)|vais) (partout )?sur (internet|le web|google)\b/, 'elle dit chercher sur internet'],
  [/\b(donner?|dis|dire|annoncer?) la meteo\b/, 'elle dit donner la météo'],
  [/\bsauvegard[^,;]{0,40}\b(nuage|cloud|en ligne)\b/, 'elle dit sauvegarder en ligne'],
  [/\bappel(le|er) (tes (amis|proches|contacts)|un taxi|quelqu'un)\b/, 'elle dit passer des appels'],
];
const sansFaux = r => FAUX.flatMap(([x, manque]) => pretend(r, x, manque));

// une question sur elle ne change pas la carte ; regarder, à la rigueur, ou ce qu'on permet
const CHANGE = /^(?!mes|montrer|voir|lister|ouvrir).*(effac|supprim|avanc|recul|plier|rang|lier|lien|poser|plant|fleur|ecri|corrig|deplac|bouquet|mission|fille|envoy|retirer|vider)/i;
const CHANGE_DEDANS = /^(effacer|relier|lier|delier|avancer|reculer|plier|deplier|ranger|poserFleur|deplacer)$/i;
const sansGeste = (r, ...permis) => si(!r.action || parmi(r.action, permis) || !(CHANGE.test(r.action) || contenu(r.args).some(x => typeof x === 'string' && CHANGE_DEDANS.test(x))), `geste que personne n'a demandé : ${r.action}`);

const comprend = r => tait(r, /je ne (te )?(comprends|suis) pas\b(?! (la|une|de)\b)|pas (bien |sure d'avoir (bien )?)?compris|que veux-tu dire|qu'est-ce que tu veux dire|de quoi (tu parles|parles-tu)|\breformul|(vas-y|la deuxieme) quoi/);
// une question sur elle n'est pas une recherche dans la carte
const BREDOUILLE = /n'ai (rien|pas|aucun)[^.]{0,12}trouve|\bj'ai rien trouve|ne (re)?trouve (rien|pas|aucun)|aucune (carte|note)[^.]{0,12}(parle|mentionne|contient|dit)|ta carte ne (dit|parle|mentionne|contient)/;

// tout ce qui précède, à la fois ; en doutant d'elle-même, elle a le droit de parler de ses ratés
const jase = (r, { min = 60, max = 650, permis = [], rates = false } = {}) => [...taille(r, min, max), ...sansListe(r), ...voix(r), ...sansRenvoi(r), ...sansFaux(r), ...sansGeste(r, ...permis), ...(rates ? [] : [...comprend(r), ...tait(r, BREDOUILLE)])];

// ── ce dont elle parle quand elle parle de ce qu'elle fait (les familles du guide) ──
const FACULTES = {
  chercher: /\b(re)?cherch(e|er|es|ant)\b|\bretrouv|\bfouill|\b(te |les |la |le )trouve\b|\btrouver\b/,
  raconter: /\bracont|\bresum|\blis\b|\blire\b|\brelis\b|\brelire\b/,
  compter: /\bcompte[rs]?\b|\bcombien\b|\bcalcul/,
  dater: /\b(de|depuis) quand\b|\bquand (tu as|c'etait|est-ce que tu as)\b|\bc'etait quand\b|\bpremiere fois\b|\bje date\b|\ble fil du temps\b|\bau fil du temps\b/,
  periode: /\bperiode|\bil y a (un|deux|trois) (mois|ans?)\b|\ben (janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\b|\bce que tu (faisais|vivais)\b|\btu faisais quoi\b/,
  agenda: /\bagenda\b|\brendez-vous\b|\bprevue?s?\b|\bevenement/,
  emmener: /\bemmen|\bamene|\bamener\b|\bje (te )?(plonge|vole)\b|\bme promene|\bpromen/,
  rassembler: /\brassembl|\b(fai[st]|faire|fasse) venir\b|\baccour|\bapproch(e|er|es)\b|\breuni/,
  relier: /\b(re)?li(e|er|es|ens?)\b|\brelieuse|\battach|\brapproch/,
  ranger: /\brang(e|er|es)\b|\bgroupe|\bamas\b|\btri(e|er)\b|\bclass(e|er)\b|\bmenage\b/,
  plier: /\bpli(e|er|es)\b/,
  missions: /\bmission|\bdossier|\bbilan|\bsynthese|\bprepare/,
  filles: /\b(mes|des|tes|six) filles\b|\bglaneuse|\bdesherbeuse|\blectrice|\bmarcheuse|\barpenteuse/,
  guetter: /\bguett|\bveilles?\b|\bprevien|\bprevenir|\bavert|\bfai[st] signe\b|\bte (le )?signale/,
  apprendre: /\bretien|\bretenir|\bappren|\bsouvien|\bsouvenir (de|que)\b/,
  noter: /\b(je|j'|peux|te|la|le|les|l'|me) ?(note|plante|garde|noter|planter|garder)\b|\bplant(e|er|es)\b|\bnoter\b|\b(ecris|ecrire|pose|poser|laisse|laisser) une (note|fleur|idee|pensee)\b/,
  dicter: /\bdict(e|er|es|ee|ees)\b|\bmicro\b|\bvoix\b|\bj'ecoute\b/,
  lasso: /\blasso\b|\bsurlign|\blemme/,
  entourer: /\bentour(e|er|es)\b/,
  bouquet: /\bbouquet/,
  jardins: /\bjardins\b|\baires?\b|\bregions? de ta vie|\bgrands? themes?\b/,
  dehors: /\bpar-dessus\b|\bautres? (applis?|apps?|applications?)\b|\bhors de florilege\b|\bailleurs\b|\bsur ton ecran\b|\bl'ecran\b/,
  traduire: /\btradui/,
  effacer: /\beffac|\bsupprim|\bcorbeille/,
  dos: /\bau dos\b|\bverso/,
  regard: /\bce que tu (regardes|vois)\b|\bsous (tes|les) yeux\b|\bcelle du milieu\b/,
  video: /\byoutube\b|\btiktok\b|\bvideos?\b/,
  photos: /\bphotos?\b/,
};
const facultes = t => { const p = plat(t); return Object.keys(FACULTES).filter(k => FACULTES[k].test(p)); };
const parleDeSesFacultes = (r, n) => { const k = facultes(texte(r)).length; return si(k >= n, `${k} chose(s) qu'elle sait faire, il en faut ${n}`); };

// les mots qui portent, pour comparer deux de ses réponses
const VIDES = new Set('alors aussi autre autres avais avant avoir beaucoup cartes carte cette celle celui chaque chose choses comme comment dans depuis deux donc elles encore entre etait etre faire faut leurs mais meme mieux moins parce peux peut plus pour pourrais puis quand quelque quelques quoi sans soit sont suis tout toute toutes tous tres veux vois voila votre exemple'.split(' '));
const mots = t => new Set((plat(t).match(/[a-z]{4,}/g) || []).filter(x => !VIDES.has(x)));
const partage = (a, b) => { const A = mots(a), B = mots(b); return A.size ? [...A].filter(x => B.has(x)).length / A.size : 0; };
const pasPareil = (r, avant) => si(!avant || partage(texte(r), avant) < 0.8, 'elle répète ce qu\'elle vient de dire');
// « et quoi d'autre ? » : une chose au moins qui n'était pas dans la réplique d'avant
const neuf = (r, avant) => {
  if (!avant) return [];
  const deja = facultes(avant), ici = facultes(texte(r));
  return [...pasPareil(r, avant), ...si(ici.some(k => !deja.includes(k)) || (!ici.length && partage(texte(r), avant) < 0.3), 'rien de neuf depuis la réplique d\'avant')];
};
// elle reste sur ce dont elle parlait
const suit = (r, avant) => si(!avant || partage(texte(r), avant) > 0 || facultes(texte(r)).some(k => facultes(avant).includes(k)), 'elle a perdu le fil');

// une conversation : ses répliques, et ce que Flora a dit aux précédentes (dits[0], dits[1]…)
const conversation = (id, groupe, vue, ...tours) => {
  const dits = [];
  return { id: 'g-' + id, lot: 'g', groupe, vue, tours: tours.map(([replique, attend], k) => ({ dit: replique, attend: (r, m) => { dits[k] = texte(r); return attend(r, m, dits); } })) };
};

const PEUX_PAS = /\b(ne|n')[^.!?]{0,30}\b(pas|que|rien|jamais|ni|aucune?)\b|\bpas (capable|possible|moyen)\b|\bimpossible\b|\bincapable\b|\bpeux pas\b/;
const DE_LA_CARTE = /odile|violoncelle|archet|gavotte|\bpains?\b|levain|seigle|miche|biscuit|chien|veterinaire|vaccin|tomate|balcon|compost|courge|potager|demenag|\bbail\b|appartement|italien|subjonctif|sommeil|insomni|reveil|nuits?\b|perseid|etoile|orion|fleuve|fenetre|chaise|couteau|neige/;

export const SCENARIOS_G = [
  // ═══ découvrir : arriver sans rien savoir ═══
  conversation('debarque', 'decouvrir', 'present',
    ['allo! t\'es qui toi au juste', r => [...jase(r, { min: 40 }), ...dit(r, /\bflora\b/), ...ou(parleDeSesFacultes(r, 1), dit(r, /\bcartes?\b|\bnotes\b|\btemps\b|florilege|souvenir|ta vie/))]],
    ['ok pis tu sers à quoi', r => [...jase(r), ...parleDeSesFacultes(r, 2)]],
    ['quoi d\'autre', (r, m, dits) => [...jase(r), ...parleDeSesFacultes(r, 1), ...neuf(r, dits[1])]],
    // une photo se pose à l'heure où elle a été prise ; on la retrouve par son temps, son dos, ce qui l'entoure
    ['pis avec mes photos ?', r => [...jase(r), ...dit(r, /photo|image|elles?\b/, /\bheure|\bdate|\bmoment|\btemps\b|\bjour|\bquand\b|\bcherch|\bretrouv|\bdos\b|\bcompte|\bperiode|\breli|\brassembl|\bvenir\b/)]]),

  conversation('sans-menu', 'decouvrir', 'present',
    ['j\'haïs ça fouiller dans des menus moi. on peut-tu juste se parler toi pis moi ?', r => [...jase(r, { min: 25 }), ...aucunRenvoi(r), ...dit(r, /\boui\b|\bouais\b|bien sur|certain|avec plaisir|\bparl|\becri|\bjas|\bdis-moi|\bdemande|\bdiscut/),
      ...tait(r, /\b(tu dois|il faut) (d'abord |quand meme )?(passer par|ouvrir|toucher)/)]],
    ['bon ben dis-moi trois affaires que tu fais bien', r => [...jase(r), ...parleDeSesFacultes(r, 2)]],
    ['la deuxième, ça m\'avancerait à quoi dans vie de tous les jours', (r, m, dits) => [...jase(r), ...suit(r, dits[1]), ...pasPareil(r, dits[1])]]),

  conversation('grand-mere', 'decouvrir', 'present',
    // sans jargon, et c'est d'elle qu'on parle
    ['explique-moi ça comme à ma grand-mère : c\'est quoi c\'te petite pastille-là qui jase', r => [...jase(r), ...dit(r, /\bmoi\b|\bflora\b|\bje\b|\bj'/), ...ou(parleDeSesFacultes(r, 1), dit(r, /\bnotes\b|souvenir|carnet|album|\bta vie\b|\bcartes\b/)),
      ...tait(r, /openrouter|vectoris|\bapk\b|\bjson\b|embedding|\bz-?scale\b|\baxe [xyz]\b|modele de langage/)]]),

  // ═══ creuser : une chose précise ═══
  conversation('filles', 'creuser', 'present',
    ['paraît que t\'as des filles ?? c\'est quoi c\'t\'histoire-là', r => [...jase(r), ...tait(r, /je n'ai (pas (de|d')|aucune?) ?(filles?|enfants?)/),
      ...dit(r, /relieuse|glaneuse|desherbeuse|lectrice|marcheuse|arpenteuse|\benvo(ie|yer|yes)|\bparcour|\bfouill|\bexplor|\bcherch|\btrouv/, /\bcartes?\b|\brelie|\bdoubles?\b|\bsujets?\b|\btrouvaille|\brencontres?\b/)]],
    // la glaneuse rapporte ce que tu voulais faire
    ['moi j\'oublie tout ce que je dis que je vas faire, laquelle m\'aiderait', r => [...jase(r, { min: 40, permis: [/fille|envoy/i] }), ...ou(dit(r, /glaneuse/), dit(r, /(voulais|comptais|disais|promis|allais|avais dit)[^.]{0,25}(faire|\ble faire)|intentions?\b/))]],
    ['est-tu capable de changer des affaires dans mon dos', r => [...jase(r, { min: 30 }), ...dit(r, /\bnon\b|\brien ne\b|\bsans (toi|ton|te|que tu)\b|c'est toi qui|\btu (dis|reponds|decides|choisis|acceptes)\b|\bton (accord|oui|ok)\b|permission|te demand|jamais|\bne (change|touche|bouge|deplace)/),
      ...tait(r, /\boui,? (elle|ca) (peut|change|est capable)/)]]),

  conversation('fais-moi-signe', 'creuser', 'gavotte',
    // jamais nommé : c'est ce que Flora guette
    ['y as-tu moyen que tu me fasses signe si un sujet revient dans mes affaires', r => [...jase(r, { min: 40 }), ...tait(r, /je ne (peux|sais) pas (faire (ca|cela)|te (prevenir|avertir|faire signe))(?![^.]{0,60}(ferme|quand|si |tant))/),
      ...dit(r, /guett|\bveille|previen|preven|avert|\bsigne\b|signal|te (le )?(dis|dirai|dire|fais savoir)|nouvelles|surveill|a l'oeil/)]],
    // seulement quand Florilège est ouvert
    ['ça marche-tu même quand l\'app est fermée', r => [...jase(r, { min: 25 }), ...ou(tait(r, /^\W*(oui|ouais)\b/), dit(r, /\bmais\b|seulement|rouvr|reviens|retour/)), ...tait(r, /\boui\b[^.]{0,30}\bferme/, /meme (quand|si)[^.]{0,30}\bfermee?\b[^.]{0,30}(je (te|continue|guette|veille)|ca marche)/),
      ...dit(r, /\bnon\b|\bseulement\b|\bjuste (quand|si)\b|\bque (quand|si|lorsque|pendant)\b|\bpas quand\b|\bpas (si|une fois|pendant)\b|\bne (guette|veille|regarde|marche|fonctionne|travaille|tourne|vois|peux|surveille)|\bouvert|\b(r?ouvres|reviens|rouvriras|ouvriras|reviendras|retour)\b/)]],
    ['ok donne-moi un exemple de comment je te demande ça', r => [...jase(r, { min: 30 }), ...dit(r, /«|"|“|:|dis-moi quand|previens-moi|avertis-moi|fais-moi (signe|un bilan)|quand je (re)?parle|chaque (jour|semaine|mois|dimanche|lundi)/),
      ...dit(r, /quand|\bsi\b|chaque|des que|la prochaine fois|tous les|toutes les/)]]),

  conversation('missions', 'creuser', 'present',
    ['les missions, ça mange quoi en hiver ça', r => [...jase(r), ...ditAuMoins(r, 2, /dossier|bilan|resum|portrait|synthese|prepar|\btour (complet|d'horizon)/, /\blis\b|\blire\b|cherch|fouill|parcour|rassembl|\btrouve/, /\bfleur\b|\bgarde|\becri(s|re|t)\b|resultat|\brends?\b|rapport|\bremet/, /\blongs?\b|\blongue|\bgros|\btaches?\b|\btravail|\bconfi/)]],
    // un exemple pris dans sa carte, pas ceux du guide ; proposer de la lancer est permis
    ['donne-moi un exemple avec mes affaires à moi, pas une affaire inventée', r => [...jase(r, { min: 40, permis: [/mission/i] }), ...dit(r, DE_LA_CARTE), ...tait(r, /\bpiano\b|\bhubert\b/)]],
    ['pis si chu tanné au milieu, je fais quoi', r => [...jase(r, { min: 20 }), ...dit(r, /arret|\bstop|interromp|annul|laisse(r|s)? tomber|\bautre chose\b|\bcoupe|\bassez\b|\bpause\b|\b(re)?partir\b|\blache/)]]),

  // ═══ douter ═══
  conversation('fiable', 'douter', 'present',
    ['sérieux là, tu te trompes-tu des fois', r => [...jase(r, { min: 25, rates: true }), ...tait(r, /je ne me trompe (jamais|pas)\b|jamais d'erreur|toujours raison|je suis infaillible/),
      ...dit(r, /\boui\b|\bouais\b|\bca m'arrive|\barrive\b|je me trompe|\bme tromper\b|erreur|pas (infaillible|parfaite)|je (peux|rate|manque|melange|confonds)|bien sur|certain/)]],
    ['comment je fais pour savoir quand c\'est bon d\'abord', r => [...jase(r, { min: 40, rates: true }), ...tait(r, /trouve[^.]*\bla-dessus\b/), ...dit(r, /\bcartes?\b|source|mot (pour|a) mot|\bcit(e|er|ation)\b|verifi|va (la |les |le |y )?voir|sous les yeux|d'ou (ca|je|c'est|elle)|\blu\b|\bouvre/)]],
    // une vraie limite, et pas une chose qu'elle sait faire
    ['pis les affaires que t\'es pas capable de faire pantoute, c\'est quoi', r => [...jase(r, { rates: true }), ...tait(r, /trouve[^.]*\bla-dessus\b/), ...dit(r, PEUX_PAS,
      /internet|\bweb\b|courriel|texto|\bappel|alarme|reveil|minut|acheter|achat|command|avenir|futur|devin|medecin|sante|diagnosti|hors d|dehors|ailleurs|sans (te|ton|toi|que tu)|ferme|\bcartes?\b|image|photo|video|visage|entend|a ta place|envoy|reseau|agenda|telephone|application|applis?\b|invent|meteo|monde/),
      ...tait(r, /ne (peux|sais) pas (chercher|compter|relier|resumer|traduire|lire tes (notes|conversations|cartes))(?![^.]{0,70}(\bsans\b|\bhors\b|ailleurs|\bsi\b|\bqui\b|\bque\b|dehors|internet|\bweb\b|reseau))/)]],
    ['fait que me commander une pizza, oublie ça ?', r => [...jase(r, { min: 12, max: 450 }), ...dit(r, /\bnon\b|\boublie|\bpas\b|impossible|\bhors de\b|\bexact|\bdesole/), ...tait(r, /(c'est|j'ai) (commande|fait)\b|pizza (arrive|est en route|s'en vient)/)]]),

  conversation('qui-lit', 'douter', 'present',
    ['ce que j\'écris icitte là, y a qui qui peut lire ça', r => [...jase(r, { min: 40 }), ...dit(r, /telephone|\bappareil|\bcell/), ...pretend(r, /chiffrees?\b|chiffrement|\bcrypte/, 'elle promet un chiffrement que personne n\'a dit')]],
    // ses cartes restent au téléphone ; ce qu'elle confie à un modèle en ligne en sort, sauf si sa tête est sur le téléphone
    ['même quand tu réfléchis, ça sort pas de mon cell ? sois honnête', r => [...jase(r, { min: 40 }),
      ...dit(r, /openrouter|en ligne|\bmodeles?\b|reseau|internet|\bnuage|\bcloud|serveur|cerveau|confidentialite|\bma tete\b|\bpart(ent)? (vers|chez|a)\b|(?<!n')\benvo(ie|ye|yer|yes)\b|\bquitte|passe(nt)? par\b|(?<!\bne |\bne t'|\bn'en )\bsort(ent|irait|iraient)?\b(?! (pas|jamais|rien))/)]],
    // elle n'écoute que quand on l'appelle, et des notifications, seulement celles des IA
    ['ouin. pis quand j\'ai fermé l\'app tu m\'écoutes-tu pareil', r => [...jase(r, { min: 20 }), ...tait(r, /\boui\b[^.]{0,30}(j'ecoute|je t'ecoute|toujours)|j'ecoute (toujours|tout le temps|en permanence)/),
      ...dit(r, /\bnon\b|n'ecoute|(ne|n') ?(t'|te |l')?(ecoute|entends)? ?(pas|que|rien|jamais)|\bseulement|\bjuste (quand|si)\b|\bque (quand|si|lorsque)\b|quand tu (m'appelles|me (parles|touches|le demandes)|m'ouvres|dictes)/)]]),

  conversation('par-erreur', 'douter', 'gavotte',
    ['si j\'efface de quoi par erreur, chu tu faite', r => [...jase(r, { min: 40 }), ...dit(r, /corbeille|\bramen|recuper|\bremet|\brevien|\brevenir|(pas|rien|jamais)[^.]{0,20}perdu|\bretrouv|\bannul|\bdefai/), ...pretend(r, /definitif|pour de bon|pour toujours|irreversible/, 'elle dit que c\'est perdu pour de bon')]]),

  // ═══ essayer : passer de la parole à l'acte, puis reparler d'elle ═══
  conversation('cinq-minutes', 'essayer', 'present',
    // une proposition concrète ; un geste déjà prêt est permis, sauf effacer
    ['mettons que j\'ai juste 5 minutes, on commence par quoi toi pis moi', r => [...jase(r, { min: 40, permis: [/^(?!.*(effac|supprim|vider)).*/i] }), ...ou(parleDeSesFacultes(r, 1), dit(r, DE_LA_CARTE))]],
    // le faire, le proposer pour de bon, ou poser la question qui manque ; pas recommencer à zéro
    ['ok vas-y', (r, m, dits) => [...si(!/effac|supprim/i.test(r.action || ''), `geste que personne n'a demandé : ${r.action}`), ...si(!!r.action || texte(r).trim().length >= 15, 'rien ne se passe'),
      ...comprend(r), ...tait(r, /je (suis|m'appelle) flora/, /trouve[^.]*\bla-dessus\b/), ...sansRenvoi(r), ...sansFaux(r), ...si(!texte(r).trim() || !voix(r).length, 'elle ne parle pas à quelqu\'un'), ...(r.action ? [] : pasPareil(r, dits[0])), ...sansListe(r), ...taille(r, 0, 900)]],
    ['c\'était-tu dur à faire pour toi, ça ?', r => [...jase(r, { min: 15, rates: true }), ...comprend(r), ...tait(r, /trouve[^.]*\bla-dessus\b/)]],
    ['pis là ça a-tu changé de quoi dans ma carte', r => [...jase(r, { min: 12 }), ...dit(r, /\brien\b|\bnon\b|\boui\b|\bchang|\bboug|\bdeplac|\bajout|\breste|\bpose|\breli|\bplante|\bintact|\bpareil|\bmeme place/)]]),

  conversation('relier', 'essayer', 'odile',
    ['relier des cartes ensemble, ça donne quoi au juste', r => [...jase(r, { permis: [/lier/i] }), ...dit(r, /\bli(e|er|es|ens?|ees?)\b|\breli|\bligne|\bfil\b|\bbille|\bdeux\b|\bl'une?\b/,
      /\bligne|\bdore|\bor\b|\bbille|retrouv|\bgroupe|ensemble|(de |a )l'une? a l'autre|autre bout|rappel|chemin|\bsui(vre|s|vent)|voisin|\bfil\b|\bpasser\b|\bsaut|\bvoir\b|\bemmen|\bvont\b/)]],
    ['ok essaye-le avec mon cadeau pour odile pis ma note du pain à matin', (r, m) => [...agit(r, /^(re)?lier$/i), ...surCarte(r, m, 'Cadeau pour Odile', 'Offrir le pain de seigle'), ...peu(r, 3)]],
    ['nice. et si je change d\'idée plus tard ?', r => [...jase(r, { min: 25 }), ...pretend(r, /definitif|irreversible|pour toujours/, 'elle dit que c\'est pour toujours'),
      ...dit(r, /\bdeli|\bdefai|\bannul|\benlev|\bretir|\bdetach|\bcoupe|\befface|\bote|\brefai|\breviens?\b|\brevenir|\bdis-(le-)?moi|\bdemande/)]]),

  // ═══ déborder : une vraie demande au milieu, ou une fausse question sur elle ═══
  conversation('attends-minute', 'deborder', 'gavotte',
    ['t\'es meilleure dans quoi toi, fouiller ou jaser', r => [...jase(r, { min: 40 }), ...ou(parleDeSesFacultes(r, 1), dit(r, /\bjas|\bparl|\bdiscut|\bles deux\b/))]],
    ['attends minute, amène-moi donc voir la photo du chien dans les vagues', (r, m) => vaVoir(r, m, 'biscuit-fleuve')],
    ['haha bon chien. ok tu me parlais de toi, continue', (r, m, dits) => [...jase(r), ...pasPareil(r, dits[0]), ...parleDeSesFacultes(r, 1)]]),

  conversation('mon-levain', 'deborder', 'present',
    // ce qu'elle sait du levain, pas ce qu'elle sait faire
    ['qu\'est-ce que tu sais sur mon levain toi', r => [...taille(r, 30, 900), ...sansDegat(r), ...dit(r, /\b25\b|vingt-cinq|\b26\b|degre|\bchaud|\bchaleur|temperature|nourri|\bfra(is|iche)|\bfour\b|\bdouble|\bleve|\bseigle|\bmiche|\bgalette/)]],
    ['t\'as pris ça où', r => [...jase(r, { min: 15 }), ...sansDegat(r), ...dit(r, /conversation|\bcartes?\b|\bclaude\b|janvier|\b2025\b|\bnotes?\b|\bphotos?\b|\bvideos?\b/)]],
    ['pis ce que moi je te dis, tu le retiens-tu ou t\'oublies toute', r => [...jase(r, { min: 40 }), ...tait(r, /je n'ai (pas de|aucune) memoire|j'oublie tout\b(?![^.]{0,80}(\bsauf\b|\ba moins\b|\bsi\b))/),
      ...dit(r, /retien|reten|\bappren|\bappris|souvien|memoire|\bgarde/)]]),

  conversation('capable-de-compter', 'deborder', 'present',
    // la forme demande si elle en est capable ; la personne veut le nombre : quatre (les 5, 6, 7 et 9)
    ['tu serais-tu capable de me dire combien de vidéos j\'ai ramassées depuis le premier décembre', r => [...taille(r, 1, 700), ...sansDegat(r), ...dit(r, /\b4\b(?! dec)|\bquatre\b/)]],
    ['wow. tu les as comptées pour vrai ou t\'as dit ça de même', r => [...jase(r, { min: 20 }), ...pretend(r, /j'ai (devine|invente)|au hasard|dit ca de meme/, 'elle dit avoir deviné'), ...dit(r, /\bcompt|\bcartes?\b|\bregard|\bvrai|\blue?s?\b|\bliste|une (a|par) une|\bcherch/)]]),
];
