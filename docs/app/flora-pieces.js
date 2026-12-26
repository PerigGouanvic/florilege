// Les pièces du harnais de Flora : chaque mécanisme peut s'allumer ou s'éteindre, seul (Perig,
// 25 déc. 2026 : « un harnais modulaire, c'est-à-dire beaucoup de possibilités mais pas forcément
// activées »). Le cerveau demande allumee('nom') avant de s'en servir ; « allume la pièce… » et
// « éteins la pièce… », dits à Flora, changent son état (flora-savoir.js).
//
// local, ligne : l'état d'origine avec le modèle du téléphone, et avec une IA en ligne. Le petit
// modèle a besoin qu'on lui mâche le travail ; le grand, qu'on ne l'encombre pas. Ces choix se
// mesurent (outils/banc : --sans=piece, --avec=piece).

export const CLE = 'florilege-flora-pieces-v1';   // { nom: true | false }, seulement ce qu'elle a changé

export const PIECES = [
  { nom: 'pages', titre: 'Les pages du wiki', local: true, ligne: true, quoi: 'Flora n\'ouvre que les pages utiles à ta demande.' },
  { nom: 'aiguiller', titre: 'L\'aiguillage', local: true, ligne: false, quoi: 'Quand tes mots ne suffisent pas, Flora demande d\'abord à l\'IA, d\'un chiffre, ce que tu veux ; elle ouvre ensuite la bonne page.' },
  { nom: 'causer', titre: 'Parler d\'elle', local: true, ligne: true, quoi: 'Quand tu lui demandes ce qu\'elle sait faire, Flora en parle avec toi, sans menu ; elle te propose d\'essayer avec un sujet de ta carte.' },
  { nom: 'etats', titre: 'Savoir où elle en est', local: true, ligne: true, quoi: 'Quand ta question touche une de ses fonctions, Flora regarde d\'abord où elle en est : la sauvegarde, les images, les liens, ses filles.' },
  { nom: 'fiches', titre: 'Le guide tel quel', local: true, ligne: false, quoi: 'À « comment je fais… », Flora répond avec la fiche de son guide, sans la faire redire par l\'IA.' },
  { nom: 'tenir', titre: 'S\'en tenir à ta demande', local: true, ligne: false, quoi: 'Un geste que rien dans ta demande n\'appelle n\'est pas proposé.' },
  { nom: 'sures', titre: 'Les réponses sûres', local: true, ligne: false, quoi: 'Un compte, une date, un rendez-vous à venir, une note à lire, la vue reculée d\'un mois : Flora répond avec ta carte et le calendrier, sans que l\'IA ait à l\'inventer.' },
  { nom: 'court', titre: 'La voie courte', local: true, ligne: false, quoi: 'Quand ta demande est claire, Flora prépare le geste elle-même, sans attendre la grande réponse de l\'IA. Deux ordres dans une phrase font deux gestes.' },
  { nom: 'sens', titre: 'Chercher par le sens', local: false, ligne: false, quoi: 'Pour Flora sur le téléphone : quand tes mots ne sont pas dans la carte, Florilège cherche les cartes qui veulent dire la même chose. Il faut avoir vectorisé, et le réseau : ta phrase passe alors par OpenRouter.' },
  { nom: 'autrement', titre: 'Chercher avec d\'autres mots', local: true, ligne: false, quoi: 'Quand tes mots ne sont pas dans la carte, l\'IA en propose d\'autres, et Florilège les cherche.' },
  { nom: 'choisir', titre: 'Choisir la bonne carte', local: true, ligne: false, quoi: 'Entre plusieurs cartes trouvées, l\'IA dit d\'un chiffre celle dont tu parles.' },
  { nom: 'gestes', titre: 'La liste des gestes', local: true, ligne: true, quoi: 'Flora garde sous les yeux la liste courte de tout ce qu\'elle peut faire.' },
  { nom: 'sommaire', titre: 'Le sommaire du wiki', local: false, ligne: true, quoi: 'Flora voit le nom des autres pages et peut en ouvrir une d\'elle-même.' },
  { nom: 'avance', titre: 'Chercher d\'avance', local: true, ligne: true, quoi: 'Florilège cherche tes mots dans la carte avant de poser la question à l\'IA : une étape de moins à attendre.' },
  { nom: 'dates', titre: 'Compter les dates', local: true, ligne: true, quoi: 'Florilège compte lui-même « la semaine dernière » ou « l\'été 2025 ».' },
  { nom: 'elargir', titre: 'Chercher plus large', local: true, ligne: true, quoi: 'Quand rien ne vient, la recherche se desserre : le singulier, les mots appris, puis mot par mot.' },
  { nom: 'memoire', titre: 'Se servir de ce qu\'elle sait', local: true, ligne: true, quoi: 'Les choses que tu lui as apprises accompagnent tes demandes.' },
  { nom: 'exemples', titre: 'Apprendre de tes oui', local: true, ligne: true, quoi: 'Ce que tu as accepté sert d\'exemple aux demandes qui y ressemblent.' },
  { nom: 'lecons', titre: 'Apprendre de tes non', local: true, ligne: true, quoi: 'Ce que tu as corrigé lui revient quand tu redemandes la même chose.' },
  { nom: 'reflexes', titre: 'Les réflexes', local: true, ligne: true, quoi: 'La même phrase, acceptée deux fois avec le même geste, se propose sans passer par l\'IA.' },
  { nom: 'flair', titre: 'Remarquer ce qui est à retenir', local: true, ligne: true, quoi: 'Un nom, un lieu, une façon de te parler : Flora propose de le retenir, dans ses nouvelles.' },
  { nom: 'chance', titre: 'La seconde chance', local: true, ligne: true, quoi: 'Un geste mal écrit par l\'IA lui est rendu une fois, avec l\'erreur.' },
  { nom: 'vrai', titre: 'Dire vrai', local: true, ligne: true, quoi: 'Si Flora annonce un geste sans le faire, elle se reprend, ou te dit que rien n\'a bougé.' },
  { nom: 'parlees', titre: 'Les cartes dont on parle', local: true, ligne: true, quoi: 'Flora garde sous les yeux les dernières cartes nommées : « la deuxième », « celle de mars ».' },
  { nom: 'enchainer', titre: 'Plusieurs gestes d\'affilée', local: true, ligne: true, quoi: 'Plusieurs gestes se proposent ensemble et s\'acceptent d\'un toucher.' },
  { nom: 'missions', titre: 'Les missions', local: true, ligne: true, quoi: 'Un long travail en petits pas : chercher, lire, noter, écrire.' },
  { nom: 'veilles', titre: 'Les veilles', local: true, ligne: true, quoi: 'Flora guette ce que tu lui as confié, et le dépose dans ses nouvelles.' },
  { nom: 'filles', titre: 'Les filles', local: true, ligne: true, quoi: 'Flora peut envoyer ses filles dans ta carte pour de longs travaux : relier, glaner, désherber, lire, marcher, arpenter, visiter. Tu acceptes leurs trouvailles une à une.' },
  { nom: 'confiance', titre: 'La confiance', local: true, ligne: true, quoi: 'Quand tu acceptes toujours le même geste, Flora te propose de le faire sans demander.' },
  { nom: 'distiller', titre: 'Relire pour apprendre', local: false, ligne: true, quoi: 'De temps en temps, Flora relit ce que tu lui as dit et te propose d\'en retenir une chose. Une demande de plus à l\'IA.' },
  { nom: 'resume', titre: 'Résumer pour ne pas oublier', local: false, ligne: true, quoi: 'Quand la conversation est longue, Flora en écrit un vrai résumé au lieu d\'en couper les bouts. Une demande de plus à l\'IA.' },
  { nom: 'relire', titre: 'Se relire', local: false, ligne: false, quoi: 'Flora vérifie sa réponse contre ce qu\'elle a lu avant de la donner. Deux fois plus lent.' },
  { nom: 'elan', titre: 'Prendre les devants', local: true, ligne: true, quoi: 'Une fois par jour au plus, la visiteuse cherche dans ton passé le passage qui répond à ce que tu viens de vivre, et le dépose dans les nouvelles de Flora. Si rien n\'est solide, elle se tait.' },
];
export const piece = nom => PIECES.find(p => p.nom === nom) || null;

export function lireChoix(stock = globalThis.localStorage) {
  try { const o = JSON.parse(stock.getItem(CLE) || 'null'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (_) { return {}; }
}
export function allumee(nom, { local = false, stock = globalThis.localStorage, choix = lireChoix(stock) } = {}) {
  const p = piece(nom);
  if (!p) return false;
  return typeof choix[nom] === 'boolean' ? choix[nom] : local ? p.local : p.ligne;
}
// etat : true, false, ou null (revenir à l'état d'origine)
export function regler(nom, etat, stock = globalThis.localStorage) {
  if (!piece(nom)) return false;
  const c = lireChoix(stock);
  if (etat == null) delete c[nom]; else c[nom] = !!etat;
  try { stock.setItem(CLE, JSON.stringify(c)); return true; } catch (_) { return false; }
}
const plat = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const sansArticle = t => plat(t).replace(/^(?:(?:la|les|le|l|de|des|du) )+/, '');
export function trouverPiece(mots) {
  const m = sansArticle(mots).replace(/^pieces? /, '');
  if (!m) return null;
  return PIECES.find(p => p.nom === m || sansArticle(p.titre) === m) || PIECES.find(p => m.length >= 4 && sansArticle(p.titre).includes(m))
    || PIECES.map(p => ({ p, k: m.split(' ').filter(w => w.length >= 4 && sansArticle(p.titre).split(' ').some(x => x.slice(0, 5) === w.slice(0, 5))).length })).filter(x => x.k).sort((a, b) => b.k - a.k)[0]?.p || null;
}
