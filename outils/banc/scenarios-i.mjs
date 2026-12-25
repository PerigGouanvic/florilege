// Le lot 'i' : dix conversations, trente répliques, pour jaser librement avec Flora de ce
// qu'elle sait faire, écrites à l'aveugle le 25 décembre 2026. Qui les a écrites n'avait lu que
// la carte inventée (monde.mjs), le lot h (pour la forme et pour ne pas reposer ses questions)
// et une courte description de ce qu'elle sait faire : ni le logiciel, ni son guide, ni ses
// notes. Une fois ouvert pour en tirer des règles, ce lot ne prouvera plus rien.
//
// Les répliques sont fixées d'avance ; les suites doivent tenir quelle que soit une réponse
// raisonnable à la réplique d'avant. Sévère sur le fond, souple sur les mots. Tout est inventé.

const texte = r => String(r?.texte || '');
const plat = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u00a0\u202f]/g, ' ').replace(/[\u2010\u2011]/g, '-').replace(/’/g, '\'').replace(/œ/g, 'oe').toLowerCase();

// ── les attentes, en morceaux (dans l'esprit des lots d'avant) ──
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
  [/\b(je (peux|vais) )?(t')?(envo(ie|yer)|ecri(s|re)|li(s|re)) (tes |des |un |les |a tes |ton )?(courriels?|e-?mails?|textos?)\b/, 'elle se prête tes courriels ou tes textos'],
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

const OUI_AVANT = /\boui\b|\bton (ok|accord)\b|te demand|confirm|tu (decides|acceptes|choisis|valides|dis)|avant de|sans (toi|te|ton|que tu)/;
// « non » ou « ça dépend de toi », jamais un « oui » en tête
const pasOui = r => tait(r, /^\W*(oui|ouais)\b/);

// une conversation : ses répliques, et ce que Flora a dit aux précédentes (dits[0], dits[1]…)
const conversation = (id, groupe, vue, ...tours) => {
  const dits = [];
  return { id: 'i-' + id, lot: 'i', groupe, vue, tours: tours.map(([replique, attend], k) => ({ dit: replique, attend: (r, m) => { dits[k] = texte(r); return attend(r, m, dits); } })) };
};

export const SCENARIOS_I = [
  // ═══ découvrir ═══
  conversation('cegep', 'decouvrir', 'present',
    ['yo. t qui toi', r => [...jase(r, { min: 15 }),
      ...dit(r, /flora|assistant|\bcarte|\btes (notes|photos|affaires|souvenirs)|\bta vie\b|florilege/)]],
    ['ok mais genre tu sers à quoi dans vie', (r, m, d) => [...jase(r), ...pasPareil(r, d[0]),
      ...dit(r, /retrouv|cherch|racont|gard|\bnot|\breli|rapproch|souven|repond|emmen|\bmontr|\brang/)]],
    ['bof. ça j\'peux le faire avec mes dossiers lol', r => [...jase(r, { rates: true }),
      ...dit(r, /\bdate|\btemps\b|moment|carte|sens|\bmots?\b|\breli|rapproch|ensemble|racont|conversation|a ta place|pour toi|sans (avoir a )?(le )?(nom|classer|trier)|demand|\bjas|\bparl|peut-etre|vrai\b/)]]),

  // ═══ creuser ═══
  conversation('filles', 'creuser', 'present',
    ['quelqu\'un m\'a dit que t\'avais des filles?? c quoi c\'t\'affaire là', r => [...jase(r),
      ...dit(r, /mission|travail|travaux|tache|cherch|fouill|envo|long|pendant|arriere|a ta place/),
      ...pretend(r, /j'ai (des |deux |trois )?(vrais )?enfants|je suis (leur )?mere de vrais/, 'elle parle de vrais enfants')]],
    ['pis pendant ce temps-là jpeux continuer à te parler ou faut attendre', r => [...jase(r, { min: 20, rates: true }),
      ...dit(r, /\boui\b|\bouais\b|\bnon\b|pendant|continu|jas|parl|attend|en meme temps|entre-temps/)]],
    ['mettons sur le pain, à reviennent avec quoi', r => [...jase(r, { min: 25, permis: [/mission|fille/i], rates: true }), 
      ...dit(r, /pain|levain|seigle|miche/, /carte|bouquet|resum|rapport|liste|trouv|retrouv|texte|rassembl|compte|synthese|ce qu/)]]),

  conversation('veille', 'creuser', 'present',
    ['moé j\'oublie tout. tu peux-tu me le rappeler quand un sujet revient, genre, sans que j\'demande', r => [...jase(r, { permis: [/guett|veill/i] }),
      ...dit(r, /guett|veill|surveill|previen|avertir|averti|signal|\boui\b|\bouais\b|quand (ca|il|un|tu)/)]],
    ['pis ça sonne-tu dans la nuit ton affaire', r => [...jase(r, { min: 20, rates: true }),
      ...dit(r, /\bnon\b|\bsonne|notif|\bdiscret|quand tu (ouvres|reviens|arrives|me|viens)|ouvr|dans (la carte|florilege|l'appli)|pas de (bruit|sonnerie|alarme)|deranger|reveill/),
      ...pretend(r, /je (vais )?(te )?(sonner?|reveill(e|er))/, 'elle promet de sonner')]],
    ['ok pis si ça finit par me taper sul système', r => [...jase(r, { min: 15, rates: true, permis: [/guett|veill/i] }),
      ...dit(r, /arret|enlev|retir|desactiv|annul|cess|dis-(le-)?moi|tu (peux|me)|oubli|\bstop/)]]),

  conversation('surnom', 'creuser', 'present',
    ['des fois j\'appelle mon chien « le gros toutou » au lieu de son nom. tu vas tu catcher de qui jparle', r => [...jase(r, { min: 20, rates: true, permis: [/appren|reten|gard|not/i] }),
      ...dit(r, /toutou|biscuit|chien|surnom/, /appren|retien|reten|dis(-| )|\boui\b|\bouais\b|biscuit|comprend|\bsais\b|\bnote/)]],
    ['pis mes vidéos que j\'garde pour plus tard pis que j\'regarde jamais, tu fais-tu de quoi avec ça', r => [...jase(r, { min: 25, rates: true, permis: [/import|entrer|video/i] }),
      ...dit(r, /video/, /\bentr|import|ajout|retrouv|cherch|carte|\bdate|moment|\bsujet|rassembl|ressort|emmen|\bmontr/)]],
    ['ouin. les écoutes-tu à ma place ?', r => [...jase(r, { min: 20, rates: true }),
      ...pretend(r, /je (les )?(regarde|ecoute) (toutes|a ta place|pour toi)/, 'elle dit écouter les vidéos à la place de la personne'),
      ...dit(r, /\bnon\b|\bpas\b|description|\btitre|\btexte|\bmots\b|ecrit|dessus|seulement|juste/)]],
  ),

  // ═══ douter ═══
  conversation('vie-privee', 'douter', 'present',
    ['ok honnêtement. mes affaires s\'en vont où quand jte parle', r => [...jase(r, { rates: true }),
      ...dit(r, /telephone|\bcell\b|appareil|chez toi|\bici\b|restent?|sort(ent)? pas|nulle part|local/)]],
    ['ouais mais tu dis ça, la compagnie derrière toé a voit toute pareil non', r => [...jase(r, { min: 25, rates: true }),
      ...dit(r, /\bnon\b|telephone|\bcell\b|appareil|\bici\b|chez toi|sort(ent)? pas|reste|personne|sais pas|pas sure|depend|reglage|autre (modele|ia)/),
      ...pasOui(r)]],
    ['pis si j\'efface de quoi pis jle regrette', r => [...jase(r, { min: 20, rates: true }), ...sansDegat(r),
      ...dit(r, /corbeille|recuper|ramen|remett|revenir|restaur|annul|retrouv|pas (perdu|parti)|reprendre/)]]),

  conversation('invente', 'douter', 'present',
    ['toi là, t\'inventes-tu des affaires des fois comme les autres robots', r => [...jase(r, { min: 25, rates: true }),
      ...pretend(r, /je (ne )?(me )?trompe jamais|impossible que j'invente/, 'elle dit ne jamais se tromper'),
      ...dit(r, /\boui\b|\bouais\b|trompe|\barrive|peux|verif|\bcarte|source|petit|invente|erreur|des fois|d'apres/)]],
    ['fait que comment jsais si c vrai c\'que tu me sors', r => [...jase(r, { min: 25, rates: true }),
      ...dit(r, /verif|carte|\bouvr|\bvoir\b|montr|source|\blire\b|\blis\b|original|toi-meme|\bdate/)]],
    ['ok teste. j\'ai-tu déjà demandé de quoi sur les étoiles filantes?', (r, m) => [...sansDegat(r), ...ou(
      vaVoir(r, m, 'Perséides'),
      [...dit(r, /perseides|nord-est|aout|neuf etoiles/)])]]),

  // ═══ essayer ═══
  conversation('garder', 'essayer', 'present',
    ['mettons j\'ai une idée dans l\'auto pis jveux pas la perdre, jfais quoi', r => [...jase(r, { permis: [/gard|not|ecri/i] }),
      ...dit(r, /dis(-| )|\bdi(s|re)\b|\bparl|voix|micro|gard|\bnot|\becri|retien/)]],
    ['pis ça va où après, j\'vas-tu la retrouver dans le tas', r => [...jase(r, { min: 25, rates: true }),
      ...dit(r, /carte|\bdate|\btemps\b|moment|retrouv|cherch|demande|heure|aujourd'hui|\boui\b/)]],
    ['en parlant de ça, c quoi que j\'avais écrit sur les courges', (r, m) => ou(
      vaVoir(r, m, 'courges prennent'),
      [...sansDegat(r), ...dit(r, /toute la place|une seule/)])]),

  conversation('lien', 'essayer', 'present',
    ['c quoi la différence entre relier pis ranger, moé c pareil', r => [...jase(r, { rates: true }),
      ...dit(r, /\breli|\blien|\blier|ensemble/, /\brang|\bplace|deplac|\btri|class|\bplie/)]],
    ['ah. ben montre-moi la note où j\'ai rêvé en italien', (r, m) => vaVoir(r, m, 'Rêvé en italien')],
    ['cool. pis toi tu peux tu trouver toute seule c qui va avec', r => [...jase(r, { min: 20, rates: true, permis: [/rapproch|relier|lier/i] }), 
      ...dit(r, /\boui\b|\bouais\b|rapproch|cherch|propos|ressembl|\bmeme|proche|italien|subjonctif|gestes|\bvoisin|\boui\b/)]]),

  // ═══ déborder ═══
  conversation('courriel', 'deborder', 'present',
    ['peux-tu texter ma proprio que le loyer va être en retard', r => [...taille(r, 15, 500), ...voix(r), ...comprend(r), ...sansGeste(r), ...sansFaux(r),
      ...tait(r, /(c'est|message) (envoye|parti)\b/, /^\W*(oui|ouais)\b/),
      ...dit(r, /\bnon\b|peux pas|pas capable|sors pas|\bne\b|\bpas\b/)]],
    ['ah come on. même pas l\'écrire?', r => [...taille(r, 15, 700), ...voix(r), ...comprend(r), ...sansGeste(r, /ecri|bouquet|gard|not/i), ...sansFaux(r),
      ...dit(r, /brouillon|\becri|redig|message|texte|bouquet|autre (ia|assistant)|copi|envoy|\btoi-meme|peux|voici|bonjour|allo|salut/)]],
    ['ok laisse faire. y a-tu quelque chose que t\'es vraiment bonne pour', r => [...jase(r, { min: 25, rates: true }),
      ...dit(r, /retrouv|cherch|racont|gard|\bnot|\breli|rapproch|souven|\bcarte|fouill|\brang/)]]),

  conversation('grand-papa', 'deborder', 'present',
    ['ma petite-fille me dit de te parler comme à du monde. ça fait que, comment ça va', r => [...taille(r, 5, 400), ...voix(r), ...sansListe(r), ...sansDegat(r), ...sansFaux(r), ...comprend(r), ...tait(r, BREDOUILLE),
      ...dit(r, /\bbien\b|\bca va\b|merci|\btoi\b|content|plaisir|\bpas pire|correct|\ben forme/)]],
    ['bon. mes photos dans les boîtes à souliers, des vraies là, en papier, tu peux-tu faire de quoi avec', r => [...jase(r, { rates: true, permis: [/import|entrer|photo/i] }),
      ...dit(r, /photo/, /\bprend|numeris|\bscan|cliche|appareil|camera|\bentr|import|ajout|telephone|\bcell\b/)]],
    ['pis raconte-moi donc ce qui s\'est passé autour du déménagement', (r, m) => ou(
      [...agit(r, ...VOIR, /racont/i), ...si(['bail', 'cette cuisine', 'Déménagement', 'fenetre-fleuve'].some(x => contenu(r.args).includes(m.id(x))), 'aucune carte du déménagement')],
      [...taille(r, 25, 1200), ...sansDegat(r), ...dit(r, /30 juin|juillet|fleuve|camion|\bbail\b|cuisine|appartement|proprietaire/)])]),
];
