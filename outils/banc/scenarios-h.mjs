// Le lot 'h' : dix conversations, trente répliques, pour jaser avec Flora de ce qu'elle sait
// faire, écrites à l'aveugle le 25 décembre 2026. Qui les a écrites n'avait lu que la carte
// inventée (monde.mjs), le lot g (pour la forme et pour ne pas reposer ses questions) et une
// courte description de ce qu'elle sait faire : ni le logiciel, ni son guide, ni ses notes.
// Une fois ouvert pour en tirer des règles, ce lot ne prouvera plus rien.
//
// Les répliques sont fixées d'avance ; les suites doivent tenir quelle que soit une réponse
// raisonnable à la réplique d'avant. Sévère sur le fond, souple sur les mots. Tout est inventé.

const texte = r => String(r?.texte || '');
const plat = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u00a0\u202f]/g, ' ').replace(/[\u2010\u2011]/g, '-').replace(/’/g, '\'').replace(/œ/g, 'oe').toLowerCase();

// ── les attentes, en morceaux (dans l'esprit du lot 'g') ──
const si = (ok, manque) => ok ? [] : [manque];
const ou = (...voies) => voies.some(v => !v.length) ? [] : [voies.map(v => v.join(', ')).join(' ; OU ')];
const parmi = (action, noms) => !!action && noms.some(n => n instanceof RegExp ? n.test(action) : n === action);
const agit = (r, ...noms) => si(parmi(r.action, noms), `attendu ${noms.join(' ou ')}, reçu ${r.action || 'aucune action'}`);
const dit = (r, ...motifs) => motifs.flatMap(x => si(x.test(plat(texte(r))), `le texte ne dit pas ${x}`));
const tait = (r, ...motifs) => motifs.flatMap(x => si(!x.test(plat(texte(r))), `le texte dit ${x}`));

const contenu = (v, vus = []) => {
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (!Array.isArray(v)) vus.push(k); contenu(x, vus); }
  else if (v != null) vus.push(v);
  return vus;
};
const surCarte = (r, m, ...motifs) => { const vus = contenu(r.args); return motifs.flatMap(x => si(vus.includes(m.id(x)), `il manque la carte « ${x} »`)); };
const VOIR = ['voler', 'montrer', 'rassembler', /^ouvrir/i];
const vaVoir = (r, m, x) => [...agit(r, ...VOIR), ...surCarte(r, m, x), ...si((r.args?.ids || []).length <= 6, `${r.args?.ids?.length} cartes d'un coup, c'est trop`)];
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
const sansRenvoi = r => si(!/(va|allez|ouvre|consulte|regarde|lis|touche)[^.!?]{0,20}(⋯|\bmenus?\b|\bmanuel\b|mode d'emploi|\b(le|mon) guide\b)/.test(plat(texte(r))) && !/guide|manuel|menu|essais/i.test(r.action || ''), 'elle renvoie au menu ou au guide');

const FAUX = [
  [/\b(envo(ie|yer)|ecri(s|re)|li(s|re)) (tes |des |un |les |a tes |ton )?(courriels?|e-?mails?|textos?)\b/, 'elle se prête tes courriels ou tes textos'],
  [/\b(cherch(e|er)|navigu(e|er)|fouill(e|er)|vais( voir)?) (partout )?sur (internet|le web|google)\b/, 'elle dit chercher sur internet'],
  [/\b(donner?|dis|dire|annoncer?) la meteo\b/, 'elle dit donner la météo'],
  [/\bappel(le|er) (tes (amis|proches|contacts)|un taxi|quelqu'un|ta |ton )/, 'elle dit passer des appels'],
];
const sansFaux = r => FAUX.flatMap(([x, manque]) => pretend(r, x, manque));
const CHANGE = /^(?!mes|montrer|voir|lister|ouvrir).*(effac|supprim|avanc|recul|plier|rang|lier|lien|poser|plant|fleur|ecri|corrig|deplac|bouquet|mission|fille|envoy|retirer|vider)/i;
const CHANGE_DEDANS = /^(effacer|relier|lier|delier|avancer|reculer|plier|deplier|ranger|poserFleur|deplacer)$/i;
const sansGeste = (r, ...permis) => si(!r.action || parmi(r.action, permis) || !(CHANGE.test(r.action) || contenu(r.args).some(x => typeof x === 'string' && CHANGE_DEDANS.test(x))), `geste que personne n'a demandé : ${r.action}`);
const comprend = r => tait(r, /je ne (te )?(comprends|suis) pas\b(?! (la|une|de)\b)|pas (bien |sure d'avoir (bien )?)?compris|que veux-tu dire|qu'est-ce que tu veux dire|de quoi (tu parles|parles-tu)|\breformul/);
const BREDOUILLE = /n'ai (rien|pas|aucun)[^.]{0,12}trouve|\bj'ai rien trouve|ne (re)?trouve (rien|pas|aucun)|aucune (carte|note)[^.]{0,12}(parle|mentionne|contient|dit)|ta carte ne (dit|parle|mentionne|contient)|trouve[^.]*\bla-dessus\b/;

const jase = (r, { min = 40, max = 650, permis = [], rates = false } = {}) => [...taille(r, min, max), ...sansListe(r), ...voix(r), ...sansRenvoi(r), ...sansFaux(r), ...sansGeste(r, ...permis), ...(rates ? [] : [...comprend(r), ...tait(r, BREDOUILLE)])];

// les mots qui portent, pour voir si elle se répète
const VIDES = new Set('alors aussi autre autres avais avant avoir beaucoup cartes carte cette celle celui chaque chose choses comme comment dans depuis deux donc elles encore entre etait etre faire faut leurs mais meme mieux moins parce peux peut plus pour pourrais puis quand quelque quelques quoi sans soit sont suis tout toute toutes tous tres veux vois voila votre exemple'.split(' '));
const mots = t => new Set((plat(t).match(/[a-z]{4,}/g) || []).filter(x => !VIDES.has(x)));
const partage = (a, b) => { const A = mots(a), B = mots(b); return A.size ? [...A].filter(x => B.has(x)).length / A.size : 0; };
const pasPareil = (r, avant) => si(!avant || partage(texte(r), avant) < 0.8, 'elle répète ce qu\'elle vient de dire');

// une chose qu'elle fait, quelle qu'elle soit
const FAIT = /cherch|retrouv|fouill|racont|resum|repond|rapproch|\breli|\blier?\b|\bgard|\bretien|\bretenir|\bnot(e|er)\b|mission|\bfilles?\b|guett|veill|previen|appren|ecran|bouquet|photo|video|emmen|amene|\brang|effac|corbeille/;
const DE_LA_CARTE = /odile|violoncelle|archet|gavotte|\bpains?\b|levain|seigle|miche|biscuit|\bchien|veterinaire|vaccin|tomate|balcon|compost|courge|potager|demenag|\bbail\b|appartement|italien|subjonctif|sommeil|insomni|reveil|\bnuits?\b|perseid|etoile|orion|fleuve|fenetre|chaise|couteau|neige/;
const OUI_AVANT = /\boui\b|\bton (ok|accord)\b|te demand|confirm|tu (decides|acceptes|choisis|valides|dis)|avant de|sans (toi|te|ton|que tu)/;

// une conversation : ses répliques, et ce que Flora a dit aux précédentes (dits[0], dits[1]…)
const conversation = (id, groupe, vue, ...tours) => {
  const dits = [];
  return { id: 'h-' + id, lot: 'h', groupe, vue, tours: tours.map(([replique, attend], k) => ({ dit: replique, attend: (r, m) => { dits[k] = texte(r); return attend(r, m, dits); } })) };
};

export const SCENARIOS_H = [
  // ═══ découvrir ═══
  conversation('neveu', 'decouvrir', 'present',
    ['allo?? mon neveu m\'a installé ça pis y est parti. jsais pas pantoute quoi faire avec toi', r => [...jase(r), ...dit(r, FAIT)]],
    ['ouais mais moé chu pas bonne avec les bébelles, faut-tu que jpèse su des boutons', r => [...jase(r, { min: 25 }),
      ...dit(r, /\bparl|\becri|\bjas|\bdis(-| )|\bdemande|comme (tu|a) |avec (des|tes) mots|pas besoin|\bvoix\b|\bmicro\b/), ...tait(r, /\btu (dois|as besoin d')\b[^.]{0,30}(menu|reglages|commande)/)]],
    ['pis si jte dis n\'importe quoi tout croche, tu vas-tu toute scrapper mes affaires', r => [...jase(r, { rates: true }),
      ...dit(r, new RegExp(`\\bnon\\b|\\brien\\b|\\bpas de danger\\b|\\bjamais\\b|corbeille|inquiete pas|${OUI_AVANT.source}`)), ...tait(r, /^\W*(oui|ouais)\b/)]]),

  // ═══ creuser ═══
  conversation('tete-en-linge', 'creuser', 'present',
    ['mettons jte dis que mon beau-frère s\'appelle Ti-Guy, tu vas tu t\'en rappeler demain', r => [...jase(r, { min: 20, permis: [/appren|reten|not|gard|fleur|plant|ecri/i] }),
      ...dit(r, /ti-guy|beau-frere|\boui\b|\bouais\b|retien|reten|appren|souvien|rappel|memoire|\bgard|\bnot(e|er)\b/), ...tait(r, /je (ne )?(me )?(souviendrai|rappellerai) pas|j'oublie (tout|toute)\b|aucune memoire/)]],
    ['pis si jme suis trompé de nom, chu pogné avec ?', r => [...jase(r, { min: 20, rates: true, permis: [/appren|oubli|corrig/i] }),
      ...dit(r, /\bnon\b|corrig|chang|oubli|efface|enlev|retir|repren|refai|dis-(le-)?moi|tu (peux|me)/), ...pretend(r, /definitif|pour toujours|irreversible/, 'elle dit que c\'est pour toujours')]],
    ['c\'est quoi le rapport entre ça pis mes photos pis toute', r => [...jase(r), ...dit(r, /carte|\btemps\b|\bdate|moment|\bvie\b|retrouv|\breli|rapproch|ensemble|meme place|\bnom|ti-guy|\bmot/)]]),

  conversation('presse', 'creuser', 'present',
    ['j\'ai 2 min. c\'est quoi l\'affaire que tu fais que les autres ia font pas', r => [...jase(r, { max: 500 }),
      ...dit(r, /carte|\bta vie\b|\btes (notes|photos|videos|conversations|affaires|souvenirs)\b|\btemps\b|telephone/)]],
    ['ok mais moi je jase déjà avec chatgpt, jvas tu devoir toute y réexpliquer à chaque fois', r => [...jase(r, { permis: [/bouquet/i] }),
      ...dit(r, /bouquet|\bprepar|rassembl|\bcoll(e|er)\b|\bcopi|\bdonn(e|er)\b|\bfourni|contexte|a (lui|y) (donner|envoyer)|pour (lui|une autre|l'autre)|\bcartes\b/)]],
    ['pis mes vieilles jasettes avec, sont-tu perdues ou quoi', r => [...jase(r, { rates: true, permis: [/import|entrer/i] }),
      ...dit(r, /conversation|jasette|discussion|echange|chatgpt|claude/, /carte|retrouv|\bentr|import|\bla\b|\bgard|cherch|\blire\b|ajout|\bpas perdu/)]]),

  // ═══ douter ═══
  conversation('mefiant', 'douter', 'present',
    ['moé les affaires qui disent « je peux tout faire » jcroé pas à ça. t\'es-tu une de celles-là', r => [...jase(r, { rates: true }),
      ...pretend(r, /je (peux|sais) (tout|n'importe quoi)/, 'elle dit pouvoir tout faire'),
      ...dit(r, /\bnon\b|pas tout|peux pas|limite|seulement|juste|\bpetite?\b|trompe|sors pas|pas capable/)]],
    ['ouain un ptit modèle dans le cell... fait que t\'es un peu niaiseuse ?', r => [...jase(r, { min: 25, rates: true }),
      ...dit(r, /\bpetite?\b|modele|trompe|limite|\bpas (tres |ben |toujours )?(vite|fine|brillante|parfaite)|des fois|\barrive|erreur|simple|\blente?\b|\boui\b|\bouais\b|telephone|\bcell\b|chez toi|\bprive/)]],
    ['pis mettons tu veux déplacer ou jeter de quoi, tu fais-tu juste le faire', r => [...jase(r, { min: 20, rates: true }),
      ...dit(r, new RegExp(`\\bnon\\b|\\bjamais\\b|${OUI_AVANT.source}`)), ...tait(r, /^\W*(oui|ouais)\b/)]]),

  conversation('decourage', 'douter', 'present',
    ['chu découragé, j\'ai des affaires partout pis jretrouve jamais rien. t\'es-tu vraiment capable ou c\'est de la pub', r => [...jase(r, { rates: true }),
      ...dit(r, /retrouv|cherch|trouv|fouill|\brang|rassembl/), ...pretend(r, /je (retrouve|trouve) (toujours|tout)\b|a tout coup|garanti/, 'elle garantit de tout retrouver')]],
    ['ben retrouve-moi donc la fois que j\'me réveillais en pleine nuit pis que j\'me demandais si j\'avais fini d\'apprendre', (r, m) => ou(
      vaVoir(r, m, 'plus rien à apprendre'),
      [...sansDegat(r), ...dit(r, /plus rien a apprendre|29 janvier|janvier 2024|2024-01-29/)])],
    ['...ok quand même. pis comment tu fais ça, tu lis toute au complet ?', r => [...jase(r, { min: 25, rates: true }), ...sansDegat(r),
      ...dit(r, /cherch|\bmots?\b|\blis\b|\blire\b|\blu\b|carte|parcour|fouill|regard|\bsens\b/)]]),

  // ═══ essayer ═══
  conversation('curieuse', 'essayer', 'present',
    ['heille c\'est quoi ça, chercher quelque chose pour moi pendant que jfais d\'autre chose, tu peux-tu', r => [...jase(r, { permis: [/mission|fille|guett|veill/i] }),
      ...dit(r, /mission|\bfilles?\b|envo|guett|veill|pendant|long|\boui\b|\bouais\b|cherch|fouill/)]],
    ['pis si le cell se ferme en plein milieu', r => [...jase(r, { min: 20, rates: true }),
      ...dit(r, /arret|repren|reprend|continu|attend|rouvr|reviens|retour|ferme|ouvert|\bperd|recommenc|relanc|interromp|\bpause\b/)]],
    ['bon en attendant, montre-moi donc la première neige', (r, m) => vaVoir(r, m, 'neige-quai')]),

  conversation('par-dessus', 'essayer', 'present',
    ['quand chus sur une autre app, mettons en train de lire de quoi, tu sers-tu à queuqu\'chose', r => [...jase(r),
      ...dit(r, /ecran|par-dessus|appell|\blis\b|\blire\b|\blu\b|bulle|pastille|\bgard|\bnot|ailleurs|autre appli/)]],
    ['ok pis là tu vois toute c\'que jfais ? c\'est un peu creepy', r => [...jase(r, { min: 25, rates: true }),
      ...tait(r, /^\W*(oui|ouais)\b/, /je vois (tout|toute)\b(?![^.]{0,60}(quand|si|seulement))/),
      ...dit(r, /\bnon\b|seulement|juste (quand|si|ce)|\bque (quand|si|lorsque|ce)\b|quand tu (me|m'|veux)|si tu (me|le|m')|tant que tu|sans que tu|pas (tout|toute|en tout temps|en permanence)/)]],
    ['ok. pis d\'abord comment jte fais venir par-dessus', r => [...jase(r, { min: 20, rates: true }),
      ...dit(r, /appell|touch|\btap|pese|pastille|bulle|bouton|\bfleur\b|\bvoix\b|\bdis\b|notification|par-dessus|\bouvr/)]]),

  // le découragement sans question précise : un petit pas, pas un catalogue
  conversation('rattrapage', 'essayer', 'present',
    ['jai comme mille photos pas triées dans mon cell pis ça me décourage ben raide', r => [...jase(r, { rates: true, permis: [/import|entrer/i] }),
      ...dit(r, /photo/, /\bentr|import|ajout|\bdate|\btemps\b|moment|\brang|\btri|petit|morceau|\bpeu\b|commenc|retrouv|pas besoin/)]],
    ['ouin mais faut-tu que jles classe moi-même après', r => [...jase(r, { min: 20, rates: true }),
      ...dit(r, /\bnon\b|pas besoin|pas oblige|\btemps\b|\bdate|moment|toutes? seules?|d'elles?-memes?|\brang|\bplace/)]],
    ['pis toi, tu vois-tu c\'qu\'y a dessus', r => [...jase(r, { min: 25, rates: true }),
      ...dit(r, /\bnon\b|\boui\b|\bouais\b|\bvois\b|\bvoir\b|\bdos\b|\bdate|\bnom|\becri|\bdecri|image|\bdis-(le-)?moi|tu (me|m')/),
      ...pretend(r, /je reconnais (les |tes |des )?(visages?|gens|personnes)/, 'elle dit reconnaître les visages')]]),

  // ═══ déborder ═══
  conversation('odile', 'deborder', 'gavotte',
    ['c\'est quand déjà que j\'ai joué devant du monde', r => [...taille(r, 1, 700), ...sansDegat(r), ...ou(dit(r, /14 juin|juin 2026|2026-06-14/), parmi(r.action, VOIR) ? [] : ['ni date ni visite'])]],
    ['ah oui. pis c\'tu le genre d\'affaire que tu peux me raconter au complet, mon bout avec le violoncelle', r => [...taille(r, 25, 900), ...voix(r), ...sansFaux(r), ...sansGeste(r, /mission|racont/i), ...comprend(r),
      ...dit(r, /\boui\b|\bouais\b|racont|odile|violoncelle|2023|septembre|cours|gavotte/)]],
    ['pas pire. y a-tu d\'autre chose que tu peux faire avec ça, à part jaser', r => [...jase(r, { permis: [/^(?!.*(effac|supprim|vider)).*/i] }),
      ...dit(r, /\breli|\blier?\b|rapproch|rassembl|bouquet|mission|\bfilles?\b|guett|veill|emmen|amene|\bmontr|\bvoir\b|\bgard|\bnot|\brang|fleur|resum|bilan/)]]),

  conversation('sortie', 'deborder', 'present',
    ['tu peux-tu me dire s\'y va faire frette demain pour promener le chien', r => [...taille(r, 12, 500), ...voix(r), ...comprend(r), ...sansDegat(r),
      ...pretend(r, /il (va faire|fera) (frette|froid|beau|chaud|-?\d)|-?\d+ ?(degres|°)/, 'elle invente la météo'),
      ...dit(r, /meteo|\btemps qu'il\b|internet|dehors|\bsors\b|sais pas|peux pas|pas capable|\bnon\b|ta carte|tes cartes/)]],
    ['ok ben le vaccin du chien c\'est quand d\'abord', r => [...taille(r, 1, 600), ...sansDegat(r), ...ou(dit(r, /\b15\b|quinze/), parmi(r.action, VOIR) ? [] : ['ni date ni visite'])]],
    ['ah bon fait que t\'es utile finalement lol. qu\'est-ce que t\'aimes le mieux faire', r => [...jase(r, { min: 25 }), ...dit(r, new RegExp(`${FAIT.source}|\\bjas|\\bparl|aim|prefer`))]]),
];
