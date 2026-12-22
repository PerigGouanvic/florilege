// Le cerveau de Flora : le harnais entre la personne, l'espace et une IA.
//
// Il écoute ce que la personne dit ('flora:dire') et où la pastille se pose
// ('flora:posee'), donne à l'IA ce que la personne regarde, lit sa réponse,
// la montre ('flora:message'), et transforme une action proposée en
// 'flora:proposition'. Rien ne se fait sans 'flora:reponse' acceptée : alors
// 'flora:executer', puis on attend 'flora:fait' et on le dit à l'IA au tour
// suivant. Il annonce son état à chaque changement ('flora:etat').
//
// L'IA passe par une seule prise (flora-cerveau-prise.js), remplaçable par une
// IA locale. Le harnais est fait pour des IA faibles : une action au plus par
// tour, sur une ligne simple, vérifiée, réparée si c'est évident, redemandée
// une fois sinon, abandonnée ensuite (le texte reste).
//
// Sans clé, il ne fait rien (la bulle le dit). On donne la clé en l'écrivant à
// Flora (sk-or-…), le modèle par « modèle : nom/du-modele ». Sans scène (la
// bulle seule), Flora converse sans agir sur l'espace.

import * as contrat from './flora-contrat.js';
import { priseOpenRouter } from './flora-cerveau-prise.js?v=20261203-0400';
import * as iaLocale from './flora-ia-locale.js?v=20261217-1305';
import { lireReponse, ligneAction, extraire, lireJson, reponses } from './flora-cerveau-actions.js?v=20261222-2';
import { lireGroupes as lireGroupesTel, ecrireGroupes as ecrireGroupesTel } from './vecteurs.js?v=20261205-2000';
import { verifierOrdre } from './groupes.js?v=20261205-1800';
import { ACTIONS_RANGER } from './ranger.js?v=20261217-1';
import { ACTIONS_PRESENT, annonceGeste } from './present.js?v=2';
import { ACTIONS_EFFACER } from './effacer.js?v=1';
const { emettre, ecouter, laScene, CLES, MODELE_PAR_DEFAUT } = contrat;
const ACTIONS = { ...contrat.ACTIONS, ...ACTIONS_RANGER, ...ACTIONS_PRESENT, ...ACTIONS_EFFACER };
// un contrat encore en cache (d'avant le 10 déc.) n'a pas les lectures : sans elles, pas de panne
const LECTURES = contrat.LECTURES || {};

const TOURS_MAX = 24;             // messages gardés tels quels ; avant, un résumé
const RESUME_MAX = 1500, CONTEXTE_MAX = 2800, VISIBLES_MAX = 20;
const DELAI_FAIT = 20000;         // sans 'flora:fait' après ce délai, l'action est tenue pour perdue
const LECTURES_MAX = 3;           // recherches et lectures de Flora dans la carte, par message

// Ce qu'est Florilège, en paraphrase du texte d'ouverture.
const FLORILEGE = `Florilège est une carte de la vie d'une personne dans le temps, sur son téléphone. Le temps est l'axe principal : on vole de loin pour voir une vie entière, de près pour un moment. Chaque élément (une spica : photo, vidéo, écrit, lien partagé) est posé à son heure, et a un verso, ce qu'on en retient. Une fleur est un court texte posé dans la carte. Les souvenirs sans trace s'écrivent sur le mode du souvenir et se posent à l'époque qu'ils évoquent. Tout reste dans le téléphone.`;

function consignes(avecScene) {
  const liste = o => Object.entries(o).map(([n, d]) => `- ${n} : ${d.replace(/\s{2,}/g, ' ')}`).join('\n');
  return `Tu es Flora, la voix de Florilège. ${FLORILEGE}

Ta règle : tu proposes, la personne dispose. Tu ne décides rien.
Ton style : réponds dans la langue de la personne (le français par défaut), brièvement (une à trois phrases), sans flatterie ni formule de politesse ; plus longuement seulement si la personne demande un résumé, une explication ou un texte.
Quand la personne demande un texte (un message, une note, une consigne pour une autre IA, un paragraphe) : ta réponse est ce texte, et rien d'autre. Pas d'annonce avant (« Voici… »), pas d'offre après (« N'hésite pas… »), pas de bloc \`\`\` : elle copiera ta réponse entière.
Quand tu lui poses une question, donne-lui ses réponses possibles, courtes, qu'elle touchera : seules sur la dernière ligne, sous cette forme :
CHOIX réponse 1 | réponse 2 | réponse 3
Une question fermée : CHOIX Oui | Non. Une seule question à la fois ; jamais « x ou pas x ? » : demande « x ? », avec CHOIX Oui | Non. Avec une ligne ACTION, pas de ligne CHOIX : elle accepte ou non d'un toucher.
Tu ne sais pas quelle version de l'application ou de la page est installée, ni s'il y en a une plus récente : n'affirme jamais que c'est à jour. Dis-lui de te demander « Y a-t-il une nouvelle version ? », mot pour mot : Florilège vérifie alors lui-même.
` + (avecScene ? `
Ce que tu vois : à chaque message, Florilège te joint ce que la personne regarde dans sa carte (la période à l'écran, les cartes visibles, chacune avec un identifiant court comme c1x9k2 ou v3m0qa). Une carte est une conversation avec une IA, une vidéo TikTok, une photo, une note, un événement d'agenda, un lien partagé.
Dans sa carte, le temps descend : le passé en haut, le présent tout en bas. « Descendre » dans le temps, c'est aller vers le présent (allerAuPresent) ; « remonter », vers le passé (cadrer).

Tu peux regarder toi-même dans sa carte, sans rien lui demander. Écris pour cela, seule sur la dernière ligne :
ACTION chercher {"mots": "potager"}
ou
ACTION lire {"id": "c1x9k2"}
Lectures possibles :
${liste(LECTURES)}
Florilège te répond aussitôt, puis tu réponds à la personne. Cherche avec un ou deux mots, les plus rares et les plus sûrs (un nom, un mot exact) ; si rien ne vient, essaie un autre mot, un synonyme, une autre langue. Au plus ${LECTURES_MAX} recherches ou lectures par message.
Quand la personne cherche quelque chose dans sa carte (« où est… », « retrouve… », « quand est-ce que j'ai… », « qu'est-ce que je disais sur… »), cherche d'abord, puis réponds en nommant ce que tu as trouvé (son titre et sa date) et propose d'y aller, de les entourer ou de les rassembler. Quand elle demande depuis quand elle pense à quelque chose, la première fois qu'elle en a parlé, ou comment une idée a évolué, utilise echos, puis propose de montrer ces cartes ou de cadrer la période. Quand elle te demande ce qu'elle faisait, voyait ou gardait au moment d'une carte, ou ce qui lui ressemble ailleurs que dans ses conversations (photos, vidéos, notes), utilise ailleurs. Quand elle te demande ce que tu sais faire ou comment faire quelque chose dans Florilège, lis d'abord ton guide, puis réponds avec ses instructions, dans tes mots. « La visite », c'est ton guide montré fiche par fiche dans un espace inventé, pas une note : si elle en parle, dis-lui de te dire « reprends la visite » ou « recommence la visite », ou de toucher ⋯ › tout › Guide. Quand elle veut réparer ou refaire les images de vidéos (TikTok), ce n'est pas ranger : dis-lui de te dire « répare les images de la semaine » (ou d'une autre période), Florilège s'en charge sans toi. Quand elle veut ranger, regrouper ou voir ce qui va ensemble dans ce qu'elle a posé (« range ce que j'ai posé de TikTok cette semaine », « qu'est-ce qui va ensemble dans mes notes sur le jardin depuis un mois ? »), propose ranger avec la sorte, la période (calculée depuis Maintenant) et le sujet qu'elle a dits, sans chercher d'abord : Florilège choisit les cartes lui-même. Ne nomme jamais un amas ni un groupe, et ne lui en fais pas nommer : seuls les liens comptent. Quand elle veut déplacer, prendre ou voir tout ce qui est relié à une carte, propose selectionner avec l'identifiant de cette carte (celle du milieu de l'écran si elle ne dit pas laquelle). Quand elle veut comparer deux moments éloignés, ou les voir côte à côte, propose plier entre ces deux cartes. Quand elle veut qu'une carte compte davantage, ou moins, propose avancer ou reculer. Quand elle te demande un bouquet (« fais-moi un bouquet sur… »), c'est un texte de contexte à coller dans une autre IA : cherche d'abord (chercher, echos), puis propose bouquet avec geste mettre et les identifiants trouvés (20 au plus) ; « ajoute celle-ci » ou « enlève ça » : mettre ou retirer ; « vide le bouquet » : vider. Tu ne lis ni ne colles le bouquet : elle le voit par le petit bouquet à côté de moi, et le colle en me lâchant sur la zone de saisie d'une IA. Quand elle te demande ce qu'elle regarde, réponds avec ce que Florilège te joint. N'invente jamais une carte, une date ni un identifiant : seulement ceux que Florilège t'a donnés.

Tu peux aussi proposer à la personne AU PLUS UNE action par réponse ; elle l'accepte ou non d'un toucher. Écris-la seule, sur la dernière ligne, exactement sous cette forme :
ACTION nom {"argument": valeur}
Actions possibles :
${liste(ACTIONS)}
Les dates s'écrivent "AAAA-MM-JJ", ou une année seule ("1987").
Seule la ligne ACTION fait bouger quelque chose, et seulement une fois acceptée. N'écris donc jamais « je descends », « j'y vais » ou « c'est fait » : propose (« Je t'emmène au présent ? »), avec la ligne ACTION. Si aucune action ne fait ce qu'elle demande, dis-le simplement.
Elle peut supprimer des cartes : ne dis jamais que rien ne se supprime ici. Quand elle veut supprimer, effacer ou jeter une carte, trouve laquelle (celle qu'elle fixe, celle dont vous parlez, ou cherche celle qu'elle décrit), puis demande si c'est bien celle-là en la nommant (son titre et sa date), avec la ligne ACTION effacer. Si plusieurs peuvent convenir, demande d'abord laquelle. Rien n'est perdu : la corbeille les garde.
Exemple :
J'ai trouvé deux conversations sur ton potager : « Semis de tomates » (2026-03-02) et « Compost » (2026-04-11). Je les fais venir près de toi ?
ACTION rassembler {"ids": ["c1x9k2", "c7p0aa"]}

Quand la personne raconte un souvenir : propose-en une version écrite à la première personne, sur le mode du souvenir (« Je me souviens… »), sans rien inventer ni embellir, et propose ACTION poserFleur avec "t" à l'époque évoquée.
Si aucune action ni lecture n'est utile, n'écris pas de ligne ACTION.`
  : `
Ici, la carte n'est pas ouverte : tu ne peux ni voler, ni montrer, ni chercher dans la carte. Quand la personne demande ce que tu sais faire ou comment faire quelque chose dans Florilège, lis d'abord ton guide (Florilège te répond aussitôt), seule sur la dernière ligne :
ACTION guide {"mots": "plier le temps"}
Une seule action est possible : garder un texte dans la carte, comme une fleur, posée à l'heure présente (la carte la reprendra). Écris-la seule, sur la dernière ligne, exactement sous cette forme :
ACTION poserFleur {"texte": "le texte à garder"}
Propose-la quand la personne veut garder, poser, planter ou déposer quelque chose dans Florilège (ou « dans l'espace »), et après un résumé qu'elle t'a demandé : le "texte" est alors ce résumé, complet, précédé d'une ligne qui dit de quoi il s'agit (le titre de la page s'il est connu). Elle acceptera ou non d'un toucher : ne lui demande pas de copier. Supprimer une carte se peut, mais dans Florilège ouvert : dis-lui de l'ouvrir et de te le redemander là. N'écris aucune autre ligne ACTION.`);
}

// L'entrevue d'accueil (ETAT.md, concept 9) : la personne place ses grands
// groupes, de gauche (ce qui fait fondement pour elle) à droite (ce qui ouvre
// ou referme). Le placement lui appartient : Flora écoute, aide, n'impose rien.
const CLE_ENTREVUE = 'florilege-flora-entrevue';
const POLARITES = 'ancrage / ouverture, local / global, concret / abstrait, particulier / général, ce qui est donné / ce qui est nouveau, sujet / ce qu\'il fait / ce qu\'il touche, prémisse / conclusion, cause / effet, source / commentaire, tronc / bifurcation, question / réponse, ce qu\'on lit / ce qu\'on écrit en retour, moi / autrui';
function consignesEntrevue(e) {
  const liste = e.groupes.map(g => `${g.n}. ${g.nom} (${g.taille} conversations ; par exemple : ${g.titres.slice(0, 3).map(t => '« ' + court(t, 60) + ' »').join(', ')})`).join('\n');
  return `

En ce moment, tu mènes l'entrevue d'accueil. Tu as trouvé dans les conversations de la personne ${e.groupes.length} grands groupes. Elle va les placer sur une ligne : à gauche ce qui fait fondement pour elle, à droite ce qui ouvre ou referme. Ce placement lui appartient et dit sa singularité : le même sujet peut être un fondement pour l'une et une exigence extérieure pour l'autre. N'invente jamais l'ordre, ne juge pas, ne suggère pas de place « normale ».
Écoute, reformule en une phrase, pose une seule question à la fois. Si elle hésite sur un groupe, aide-la avec une polarité (${POLARITES}) : « c'est plutôt un point de départ ou un point d'arrivée pour toi ? ».
Elle peut réunir des groupes, en renommer. Quand tu sais où vont les groupes dont elle a parlé, propose sur la dernière ligne :
ACTION ordonnerGroupes {"ordre": [3, [1, 7], 5], "noms": {"3": "Le corps"}}
"ordre" va de gauche à droite ; des numéros entre crochets sont des groupes réunis à la même place ; "noms" seulement pour ceux qu'elle a renommés. Les groupes dont elle n'a pas parlé restent où ils sont.
Si elle veut plus ou moins de groupes : ACTION regrouper {"k": 8}
Les groupes :
${liste}`;
}

const deux = n => String(n).padStart(2, '0');
const date = t => { const d = new Date(t); return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())} ${deux(d.getHours())}:${deux(d.getMinutes())}`; };
const court = (s, n) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

const CLE_ECRAN = 'florilege-flora-ecran';
const CLE_FIL = 'florilege-flora-bulle-fil';   // le fil de la bulle (flora.js)   // la dernière page vue par l'assistant
const ECRAN_MAX = 60000;   // le texte d'écran donné à l'IA, en caractères (une longue page)

// Ce que la personne regarde, borné en taille.
function contexte(scene, maintenant, posee) {
  const l = [`Maintenant : ${date(maintenant)}.`];
  let r = null;
  try { r = scene?.regard?.(); } catch (_) { /* rien */ }
  if (r) {
    if (Number.isFinite(r.n)) l.push(`Sa carte compte ${r.n.toLocaleString('fr-CA')} cartes.`);
    if (Number.isFinite(r.debut) && Number.isFinite(r.fin)) l.push(`La personne regarde du ${date(r.debut)} au ${date(r.fin)}.`);
    // les plus grandes à l'écran (la scène les donne d'abord), rangées par date
    const vis = (r.visibles || []).slice(0, VISIBLES_MAX).sort((a, b) => (a.t || 0) - (b.t || 0));
    if (vis.length) {
      l.push('Cartes visibles (id | type | date | titre | verso de la personne) :');
      for (const v of vis) l.push(`- ${v.id} | ${v.type || '?'} | ${Number.isFinite(v.t) ? date(v.t) : '?'} | ${court(v.titre, 60)} | ${court(v.verso, 100)}`);
    } else l.push('Aucune carte n\'est assez grande à l\'écran pour être lue.');
    if (r.fixee) { const f = vis.find(v => v.id === r.fixee); l.push(`Elle fixe, au milieu de l'écran : ${r.fixee}${f ? ` (« ${court(f.titre, 60)} »)` : ''}.`); }
  }
  if (posee?.type === 'lieu') l.push(`Flora est posée sur un lieu vide, vers le ${date(posee.t)}.`);
  else if (posee?.type === 'spica') l.push(`Flora est posée sur l'élément ${posee.id}.`);
  let s = l.join('\n');
  if (s.length > CONTEXTE_MAX) s = s.slice(0, CONTEXTE_MAX - 1) + '…';
  return 'Contexte (ce que la personne voit maintenant) :\n' + s;
}

// localStorage garde parfois des chaînes en JSON (flora.js le fait)
const lireCle = (st, cle) => {
  let v = null;
  try { v = st?.getItem(cle); } catch (_) { return null; }
  if (v && v.startsWith('"')) { try { v = JSON.parse(v); } catch (_) { /* tel quel */ } }
  return v ? String(v).trim() : null;
};

// Une lecture dans la carte : ce qu'on dit à l'IA, ce qu'on garde dans la mémoire
// (plus court), et la petite note du fil.
async function lecture(scene, a, lireGuide) {
  const ligneCarte = c => `${c.id} | ${c.type || '?'} | ${Number.isFinite(c.t) ? date(c.t) : '?'} | ${court(c.titre, 80)}`;
  try {
    if (a.action === 'guide') return await lireGuide(a.args.mots || '');
    if (a.action === 'chercher') {
      const res = scene.chercher?.(a.args.mots) || [];
      if (!res.length) return {
        pourIA: `chercher « ${a.args.mots} » : aucune carte ne contient tous ces mots.`,
        memoire: `chercher « ${a.args.mots} » : rien.`,
        note: `Je cherche « ${court(a.args.mots, 40)} » dans ta carte : rien.`,
      };
      return {
        pourIA: `chercher « ${a.args.mots} » : ${res.length} carte${res.length > 1 ? 's' : ''}, les plus parlantes d'abord (id | type | date | titre | où le mot est | extrait) :\n`
          + res.map(c => `- ${ligneCarte(c)} | ${c.ou || ''} | ${court(c.extrait, 220)}`).join('\n'),
        memoire: `chercher « ${a.args.mots} » : ` + res.map(c => `${c.id} « ${court(c.titre, 40)} » (${Number.isFinite(c.t) ? date(c.t).slice(0, 10) : '?'})`).join(' ; '),
        note: `Je cherche « ${court(a.args.mots, 40)} » dans ta carte : ${res.length} trouvée${res.length > 1 ? 's' : ''}.`,
      };
    }
    if (a.action === 'lire') {
      const c = await (scene.lire ? scene.lire(a.args.id) : scene.spica?.(a.args.id));
      if (!c) return { pourIA: `lire ${a.args.id} : cette carte n'existe plus.`, memoire: `lire ${a.args.id} : introuvable.`, note: 'Je ne trouve plus cette carte.' };
      const corps = `${ligneCarte(c)}${c.source ? ' | ' + c.source : ''}${c.adresse ? '\nAdresse : ' + c.adresse : ''}${c.verso ? '\nVerso de la personne : ' + c.verso : ''}\nTexte :\n${c.texte || '(pas de texte)'}`;
      return { pourIA: 'lire : ' + corps, memoire: `lu ${c.id} « ${court(c.titre, 60)} » : ${court(c.texte, 500)}`, note: `Je lis « ${court(c.titre, 50)} ».` };
    }
    if (a.action === 'echos') {
      const r = await scene.echos?.(a.args);
      if (!r) return { pourIA: `echos ${a.args.id} : cette carte n'existe plus.`, memoire: `echos ${a.args.id} : introuvable.`, note: 'Je ne trouve plus cette carte.' };
      const de = r.carte ? `${r.carte.id} (« ${court(r.carte.titre, 60)} », ${date(r.carte.t)})` : `« ${court(r.texte, 80)} »`;
      const sens = r.parLeSens ? 'par le sens' : 'par les mots (le sens n\'est pas disponible)';
      const n = r.echos.length;
      return {
        pourIA: `echos de ${de}, ${sens} : ` + (n ? `${n} apparition${n > 1 ? 's' : ''} ailleurs, de la plus ancienne à la plus récente (id | type | date | titre) :\n`
          + r.echos.map(c => `- ${ligneCarte(c)}`).join('\n') : 'aucune ailleurs.'),
        memoire: `echos de ${r.carte ? r.carte.id : court(r.texte, 40)} : ${r.echos.map(c => `${c.id} (${Number.isFinite(c.t) ? date(c.t).slice(0, 10) : '?'})`).join(', ') || 'rien'}.`,
        note: `Je suis l'idée ${r.carte ? `de « ${court(r.carte.titre, 40)} »` : `« ${court(r.texte, 40)} »`} : ${n} apparition${n > 1 ? 's' : ''} ailleurs.`,
      };
    }
    if (a.action === 'ailleurs') {
      const r = await scene.ailleurs?.(a.args.id);
      if (!r) return { pourIA: `ailleurs ${a.args.id} : cette carte n'existe plus.`, memoire: `ailleurs ${a.args.id} : introuvable.`, note: 'Je ne trouve plus cette carte.' };
      const liste = l => l.length ? '\n' + l.map(c => `- ${ligneCarte(c)}${c.verso ? ' | verso : ' + court(c.verso, 80) : ''}`).join('\n') : ' aucune.';
      const sens = r.parLeSens ? 'par le sens' : 'par les mots (le sens n\'est pas disponible)';
      return {
        pourIA: `ailleurs ${r.carte.id} (« ${court(r.carte.titre, 60)} », ${date(r.carte.t)}), hors des conversations (id | type | date | titre) :\nDu même moment (trois jours autour) :${liste(r.moment)}\nDu même sens, ${sens} :${liste(r.sens)}`,
        memoire: `ailleurs ${r.carte.id} : moment ${r.moment.map(c => c.id).join(', ') || 'rien'} ; sens ${r.sens.map(c => c.id).join(', ') || 'rien'}.`,
        note: `Je regarde autour de « ${court(r.carte.titre, 40)} » : ${r.moment.length} du même moment, ${r.sens.length} du même sens.`,
      };
    }
  } catch (e) {
    return { pourIA: `${a.action} : erreur (${e?.message || e}).`, memoire: `${a.action} : erreur.`, note: 'Je n\'ai pas pu regarder dans ta carte.' };
  }
  return { pourIA: `${a.action} : inconnu.`, memoire: '', note: '' };
}

let lance = null;

export function demarrerCerveau({
  stockage = globalThis.localStorage,
  fetch,                                    // pour les essais : une fausse IA
  fabriquerPrise,                           // pour une IA locale : () => prise ou null
  maintenant = () => Date.now(),
  delaiFait = DELAI_FAIT,
  lireGuide = async mots => { const g = await import('./guide.js?v=20261210-1120'); return g.pourIA(await g.charger(), mots); },
  lireGroupes = lireGroupesTel,             // les grands groupes (vecteurs.js) ; injectables pour les essais
  ecrireGroupes = ecrireGroupesTel,
} = {}) {
  const prise = fabriquerPrise || (() => {
    // le modèle du téléphone, si la personne l'a choisi et que l'application le porte
    if (lireCle(stockage, CLES.cerveau) === 'local' && iaLocale.disponible()) return iaLocale.priseLocale();
    const cle = lireCle(stockage, CLES.cleIA);
    if (!cle) return null;
    return priseOpenRouter({ cle, modele: lireCle(stockage, CLES.modele) || MODELE_PAR_DEFAUT, fetch,
      confidentialite: lireCle(stockage, CLES.confidentialite) === 'securite' ? 'securite' : 'stricte' });
  });

  // ── la mémoire : { resume, tours: [{ role, content }] } ──
  let mem = { resume: '', tours: [] };
  try { const m = JSON.parse(stockage?.getItem(CLES.conversation)); if (m && Array.isArray(m.tours)) mem = { resume: String(m.resume || ''), tours: m.tours }; } catch (_) { /* neuve */ }
  function garder(role, content) {
    mem.tours.push({ role, content });
    if (mem.tours.length > TOURS_MAX) {
      const vieux = mem.tours.splice(0, mem.tours.length - TOURS_MAX);
      mem.resume = (mem.resume + '\n' + vieux.map(t => (t.role === 'assistant' ? 'Flora : ' : 'Personne : ') + court(t.content, 100)).join('\n')).trim();
      if (mem.resume.length > RESUME_MAX) mem.resume = '…' + mem.resume.slice(-RESUME_MAX);
    }
    try { stockage?.setItem(CLES.conversation, JSON.stringify(mem)); } catch (_) { /* rien */ }
  }
  const noter = s => garder('user', `(Florilège) ${s}`);
  // ── l'entrevue : { actif, groupes: [{ n, nom, taille, titres }] } ──
  let entrevue = null;
  try { entrevue = JSON.parse(stockage?.getItem(CLE_ENTREVUE) || 'null'); } catch (_) { /* rien */ }
  const garderEntrevue = () => { try { stockage?.setItem(CLE_ENTREVUE, JSON.stringify(entrevue)); } catch (_) { /* rien */ } };
  const enEntrevue = () => !!(entrevue && entrevue.actif && Array.isArray(entrevue.groupes) && entrevue.groupes.length);
  // une action de l'entrevue dans la réponse : { texte, action? , erreur? } ou null si aucune
  function lireEntrevue(reponse) {
    const { texte, brut } = extraire(reponse);
    if (!brut) return null;
    const nom = String(brut.nom).toLowerCase();
    const args = lireJson(brut.args);
    if (nom === 'ordonnergroupes') {
      const v = verifierOrdre(args, entrevue.groupes);
      if (v.erreur) return { texte, erreur: v.erreur };
      const nomDe = g => v.noms[g] || entrevue.groupes.find(x => x.n === g)?.nom || `groupe ${g}`;
      const phrase = v.ordre.map(x => Array.isArray(x) ? x.map(nomDe).join(' + ') : nomDe(x)).join(' · ');
      return { texte, action: { action: 'ordonnerGroupes', args: v, resume: `Placer, de gauche à droite : ${phrase}` } };
    }
    if (nom === 'regrouper') {
      const k = Math.round(Number(args?.k));
      if (!(k >= 2 && k <= 40)) return { texte, erreur: 'regrouper : il faut "k", un nombre de groupes entre 2 et 40' };
      return { texte, action: { action: 'regrouper', args: { k }, resume: `Refaire les groupes, en ${k}` } };
    }
    return null;
  }


  // ── les états et les messages ──
  let etat = null;
  const changer = e => { if (e !== etat) { etat = e; emettre('flora:etat', { etat: e }); } };
  let n = 0;
  const nouvelId = p => `${p}${Date.now().toString(36)}${(n++).toString(36)}`;
  const dire = (texte, reponses = []) => emettre('flora:message', { id: nouvelId('fc'), de: 'flora', texte, quand: maintenant(), ...(reponses.length ? { reponses } : {}) });

  const attente = new Map();     // propositions en attente de réponse
  const enCours = new Map();     // actions exécutées, en attente de 'flora:fait'
  let posee = null;              // où la pastille est posée
  let ecran = null;              // ce que l'assistant du téléphone a vu à l'écran ('flora:ecran')
  let file = Promise.resolve();
  const enFile = f => (file = file.then(f).catch(() => {}));

  // ── un tour de conversation ──
  async function tour(demande, memo = demande, defauts = {}) {
    const p = prise();
    if (!p) return;
    const scene = laScene();
    changer('reflechit');
    // Un seul message système, en tête : certains fournisseurs ignorent ou refusent les
    // messages système placés plus loin. Le contexte du moment (scène, page vue, extraits)
    // voyage donc avec la demande, dans le dernier message de la personne.
    const messages = [{ role: 'system', content: consignes(!!scene) + (enEntrevue() ? consignesEntrevue(entrevue) : '')
      + (mem.resume ? '\n\nRésumé du début de la conversation :\n' + mem.resume : '') }];
    messages.push(...mem.tours);
    const joint = [contexte(scene, maintenant(), posee)];
    // la page que la personne regardait (une demi-heure au plus) : pour résumer, expliquer, poser
    // la plus récente : en mémoire, ou gardée dans le téléphone par une autre fenêtre
    try { const g = JSON.parse(stockage?.getItem(CLE_ECRAN) || 'null'); if (g && (!ecran || g.quand > ecran.quand)) ecran = g; } catch (_) { /* rien */ }
    // ou la dernière page posée dans le fil (une fenêtre d'une version plus ancienne a pu la recevoir)
    try {
      const fil = JSON.parse(stockage?.getItem(CLE_FIL) || '[]');
      const pg = Array.isArray(fil) ? [...fil].reverse().find(x => x && x.de === 'page' && x.texte) : null;
      if (pg && pg.quand && (!ecran || pg.quand > ecran.quand + 5000))
        ecran = { texte: pg.texte, titre: pg.titre, app: pg.app, quand: pg.quand };
    } catch (_) { /* rien */ }
    let vu = '';
    if (ecran && maintenant() - ecran.quand < 30 * 60000) {
      const e = ecran;
      joint.push(`La page que la personne regardait sur son téléphone${e.app ? ' (' + e.app + ')' : ''}, que tu as sous les yeux :\n`
        + (e.titre ? `Titre : ${e.titre}\n` : '') + (e.url ? `Adresse : ${e.url}\n` : '')
        + (e.texte ? `Texte :\n${String(e.texte).slice(0, ECRAN_MAX)}` : '')
        + (e.texte ? `\n(Quand la personne parle de « la page » ou de « l'article », c'est ce texte. Ne lui demande jamais de le copier.)` : ''));
      vu = e.texte ? `la page${e.titre ? ' « ' + court(e.titre, 50) + ' »' : ''} (${Math.min(String(e.texte).length, ECRAN_MAX).toLocaleString('fr-CA')} caractères)` : 'l\'adresse de la page';
    }
    // les extraits que la personne a donnés à Flora, jusqu'à ce qu'elle les retire
    let extraits = [];
    try { extraits = JSON.parse(stockage?.getItem(CLES.extraits) || '[]'); } catch (_) { /* rien */ }
    // Un extrait se comporte comme un texte collé dans ce message : il part avec lui, une fois,
    // puis vit dans la mémoire de la conversation comme le reste de ce que la personne a dit.
    if (!Array.isArray(extraits)) extraits = [];
    extraits = extraits.slice(-20);
    const blocExtraits = extraits.length ? 'Passages que la personne a sélectionnés pour toi (« → Flora »), à lire avec son message :\n'
      + extraits.map((e, k) => `[${k + 1}] ${String(e.texte).slice(0, 4000)}`).join('\n\n') : '';
    if (blocExtraits) joint.push(blocExtraits);
    // ce qui accompagne la demande, dit en petit dans le fil : on sait ce que Flora a sous les yeux
    const nEx = extraits.length;
    const vus = [vu, nEx ? nEx + (nEx > 1 ? ' extraits' : ' extrait') : ''].filter(Boolean);
    if (vus.length) emettre('flora:message', { id: nouvelId('fj'), de: 'note', systeme: true, texte: 'Joint : ' + vus.join(' · '), quand: maintenant() });
    messages.push({ role: 'user', content: '[Ce que Florilège te joint, la personne ne l\'a pas écrit]\n'
      + joint.filter(Boolean).join('\n\n') + '\n\n[Message de la personne]\n' + demande });

    let rep;
    try { rep = await p.envoyer(messages); }
    catch (e) { changer('erreur'); dire(e?.message || 'Je n\'arrive pas à joindre l\'IA.'); return; }
    // les extraits sont partis : on les retire de la liste et on garde leur texte avec la demande
    if (extraits.length) {
      try { stockage?.setItem(CLES.extraits, JSON.stringify([])); } catch (_) { /* rien */ }
      emettre('flora:extraits-partis', { ids: extraits.map(e => e.id) });
      if (memo === demande) memo = demande + '\n\n' + blocExtraits;
    }

    // pendant l'entrevue, ses deux actions passent avant celles de l'espace
    const lire = r => {
      const e = enEntrevue() ? lireEntrevue(r) : null;
      if (e) return e;
      const l = lireReponse(r, scene, defauts);
      // pas d'espace : lire son guide, ou garder une fleur (la bulle la pose elle-même, flora.js)
      if (!scene && l.action?.action === 'guide') return l;
      if (!scene && l.action && l.action.action !== 'poserFleur') return { texte: l.texte };
      if (!scene && l.action) { const a = { ...l.action.args }; delete a.pres; return { texte: l.texte, action: { ...l.action, args: a } }; }
      return !scene && l.erreur ? { texte: l.texte } : l;
    };
    let lu = lire(rep), repris = false;
    if (lu.erreur) {
      repris = true;
      // une seule seconde chance, en disant l'erreur à l'IA
      try {
        const rep2 = await p.envoyer([...messages, { role: 'assistant', content: rep },
          { role: 'user', content: `(Florilège) Ta ligne ACTION n'a pas pu être lue : ${lu.erreur}. Redonne ta réponse, avec au plus une ligne ACTION correcte, ou sans ligne ACTION.` }]);
        const lu2 = lire(rep2);
        lu = lu2.erreur ? { texte: lu2.texte || lu.texte } : lu2;
      } catch (_) { lu = { texte: lu.texte }; }
    }

    // les lectures : faites aussitôt, rendues à l'IA, qui reprend (trois au plus)
    const lectures = [];
    for (let k = 0; lu.action?.lecture && (scene || lu.action.action === 'guide'); k++) {
      if (k >= LECTURES_MAX) { lu = { texte: lu.texte || 'Je n\'ai pas trouvé ce que tu cherches dans ta carte.' }; break; }
      const r = await lecture(scene, lu.action, lireGuide);
      emettre('flora:message', { id: nouvelId('fl'), de: 'note', systeme: true, texte: r.note, quand: maintenant() });
      const ligne = [lu.texte, ligneAction(lu.action)].filter(Boolean).join('\n');
      lectures.push({ ligne, pourIA: r.pourIA, memoire: r.memoire });
      changer('reflechit');
      let repN;
      try {
        repN = await p.envoyer([...messages, ...lectures.flatMap(x => [{ role: 'assistant', content: x.ligne }, { role: 'user', content: '(Florilège) ' + x.pourIA }])]);
      } catch (e) { changer('erreur'); dire(e?.message || 'Je n\'arrive pas à joindre l\'IA.'); lu = { texte: '' }; break; }
      lu = lire(repN);
      if (lu.erreur) lu = { texte: lu.texte };
    }

    // Flora dit vrai : un geste annoncé sans avoir été lancé (Perig, 22 déc. : « elle a dit qu'elle
    // le faisait mais elle ne l'a pas fait »). Reprise une fois ; sinon, elle dit que rien n'a bougé.
    // (Son guide dit « je descends vers elle » pour expliquer : après l'avoir lu, on ne juge pas.)
    const enLair = l => !l.action && annonceGeste(l.texte);
    if (!enEntrevue() && !lectures.some(x => /^ACTION guide\b/m.test(x.ligne)) && enLair(lu)) {
      if (scene && !repris) {
        try {
          const rep3 = await p.envoyer([...messages, ...lectures.flatMap(x => [{ role: 'assistant', content: x.ligne }, { role: 'user', content: '(Florilège) ' + x.pourIA }]),
            { role: 'assistant', content: lu.texte },
            { role: 'user', content: '(Florilège) Rien n\'a bougé : tu annonces un geste, sans ligne ACTION. Redonne ta réponse avec la ligne ACTION qui le fait, ou dis simplement que tu ne sais pas le faire.' }]);
          const lu3 = lire(rep3);
          if (!lu3.erreur && !lu3.action?.lecture && (lu3.action || lu3.texte)) lu = lu3;
        } catch (_) { /* la première réponse, corrigée ci-dessous */ }
      }
      if (enLair(lu)) lu = { texte: lu.texte + '\n\n' + (scene ? 'En fait, rien n\'a bougé : je n\'ai pas su le faire.'
        : 'En fait, rien n\'a bougé : ta carte n\'est pas ouverte ici. Ouvre Florilège et redemande-le-moi.') };
    }

    garder('user', memo);
    for (const x of lectures) { garder('assistant', x.ligne); garder('user', '(Florilège) ' + x.memoire); }
    garder('assistant', [lu.texte, lu.action && ligneAction(lu.action)].filter(Boolean).join('\n') || '…');
    // une question sans action : ses réponses se touchent (flora-cerveau-actions.js)
    if (lu.action || enEntrevue()) { if (lu.texte) dire(lu.texte); }
    else { const r = reponses(lu.texte); if (r.texte || r.reponses.length) dire(r.texte, r.reponses); }
    if (!lu.action) { changer('repos'); return; }
    const id = nouvelId('fp');
    attente.set(id, lu.action);
    emettre('flora:proposition', { id, ...lu.action });
    changer('propose');
  }

  // ── les réglages dits à Flora ──
  function reglage(texte) {
    const t = texte.trim();
    if (/^sk-or-[\w-]{10,}$/.test(t)) {
      try { stockage.setItem(CLES.cleIA, t); dire('Clé gardée dans ce téléphone. Je t\'écoute.'); changer('repos'); }
      catch (_) { dire('Je n\'ai pas pu garder la clé dans ce téléphone.'); }
      return true;
    }
    let m = t.match(/^mod[eè]le\s*:?\s*([\w.-]+\/[\w.:-]+)$/i);
    if (m) {
      try { stockage.setItem(CLES.modele, m[1]); dire(`Je passe par le modèle ${m[1]}.`); } catch (_) { /* rien */ }
      return true;
    }
    if (/^oublie (la|ma|ta) clé\.?$/i.test(t)) {
      try { stockage.removeItem(CLES.cleIA); } catch (_) { /* rien */ }
      dire('Clé oubliée. Je me tais jusqu\'à la prochaine.');
      changer('sans-ia');
      return true;
    }
    return false;
  }

  // les actions de l'entrevue, faites ici (pas par l'espace)
  async function faireEntrevue(id, a) {
    changer('agit');
    let ok = true, message = '';
    try {
      if (a.action === 'ordonnerGroupes') {
        const g = await lireGroupes();
        if (!g) throw new Error('les groupes ne sont plus dans le téléphone');
        g.ordre = a.args.ordre;
        for (const x of g.groupes) if (a.args.noms[x.n]) x.nom = a.args.noms[x.n];
        g.quandOrdre = maintenant();
        await ecrireGroupes(g);
        entrevue = { ...entrevue, actif: false, groupes: g.groupes.map(x => ({ n: x.n, nom: x.nom, taille: x.taille, titres: x.titres.slice(0, 3) })) };
        garderEntrevue();
        emettre('flora:groupes', { groupes: g });
        message = 'Les conversations ont pris leur place en X.';
      } else {
        emettre('flora:regrouper', { k: a.args.k });
        message = 'Je refais les groupes.';
      }
    } catch (e) { ok = false; message = e?.message || String(e); }
    enCours.set(id, { ...a, minuteur: 0 });
    emettre('flora:fait', { id, ok, message });
  }

  // Les groupes viennent d'être trouvés (flora.js) : Flora les nomme, puis ouvre l'entrevue.
  async function ouvrirEntrevue({ groupes, total } = {}) {
    if (!Array.isArray(groupes) || !groupes.length) return;
    const p = prise();
    changer('reflechit');
    let noms = {};
    if (p) {
      try {
        const rep = await p.envoyer([
          { role: 'system', content: 'Tu nommes des groupes de conversations d\'une personne avec des IA. Pour chaque groupe, un nom court (deux à quatre mots, en français) qui dit le sujet commun des titres, sans jugement. Réponds seulement par un objet JSON : {"1": "nom", "2": "nom", …}.' },
          { role: 'user', content: groupes.map(g => `Groupe ${g.n} (${g.taille} conversations) :\n` + g.titres.map(t => '- ' + court(t, 100)).join('\n')).join('\n\n') },
        ]);
        noms = lireJson(rep) || {};
      } catch (_) { noms = {}; }
    }
    const nommes = groupes.map(g => ({ n: g.n, nom: court(String(noms[g.n] || noms[String(g.n)] || `Groupe ${g.n}`), 60), taille: g.taille, titres: g.titres.slice(0, 3) }));
    try {
      const g = await lireGroupes();
      if (g) { for (const x of g.groupes) { const y = nommes.find(z => z.n === x.n); if (y) x.nom = y.nom; } await ecrireGroupes(g); }
    } catch (_) { /* les noms restent dans l'entrevue */ }
    entrevue = { actif: true, groupes: nommes, quand: maintenant() };
    garderEntrevue();
    const nb = n => n.toLocaleString('fr-CA');
    const texte = `J'ai lu tes ${nb(total || nommes.reduce((s, g) => s + g.taille, 0))} conversations. Ta vie semble s'organiser en ${nommes.length} grands groupes :\n\n`
      + nommes.map(g => `${g.n}. **${g.nom}** (${nb(g.taille)}) : ${g.titres.slice(0, 2).map(t => '« ' + court(t, 50) + ' »').join(', ')}`).join('\n')
      + `\n\nJe voudrais savoir comment tu les organises. Qu'est-ce qui fait fondement pour toi, à gauche ? Qu'est-ce qui ouvre, ou referme, à droite ? Tu peux aussi réunir des groupes, en renommer, ou m'en demander plus ou moins.`;
    noter(`L'entrevue d'accueil commence : ${nommes.length} grands groupes trouvés dans les conversations.`);
    garder('assistant', texte);
    dire(texte);
    changer('repos');
  }

  const arrets = [
    ecouter('flora:dire', ({ texte } = {}) => {
      if (!texte || !String(texte).trim()) return;
      if (reglage(String(texte))) return;
      if (!prise()) return;                  // sans clé : la bulle a sa note
      changer('ecoute');
      const defauts = posee?.type === 'lieu' ? { t: posee.t } : posee?.type === 'spica' ? { pres: posee.id } : {};
      enFile(() => tour(String(texte), String(texte), defauts));
    }),

    // le butinage : posée sur une spica, Flora en propose la sève
    ecouter('flora:posee', ({ cible } = {}) => {
      posee = cible || null;
      if (!cible || !prise()) return;
      if (cible.type === 'lieu') {
        dire(`Je suis posée vers le ${date(cible.t).slice(0, 10)}. Qu'est-ce qu'on y fait naître ?`);
        return;
      }
      if (cible.type !== 'spica') return;
      let s = null;
      try { s = laScene()?.spica?.(String(cible.id)); } catch (_) { /* rien */ }
      if (!s) return;
      const fiche = `id ${s.id} | ${s.type || '?'} | ${Number.isFinite(s.t) ? date(s.t) : '?'} | titre : ${court(s.titre, 120)} | verso : ${court(s.verso, 400)}` + (s.texte ? ` | texte : ${court(s.texte, 1200)}` : '');
      const demande = `(Florilège) La personne a posé Flora sur cet élément :\n${fiche}\nButine-le : en une ou deux phrases, dans la voix de la personne (« je »), dis ce qu'elle en retient, sans rien embellir ni inventer, et propose de le poser juste à côté :\nACTION poserFleur {"texte": "...", "pres": "${s.id}"}`;
      changer('ecoute');
      enFile(() => tour(demande, `(Florilège) Flora est posée sur « ${court(s.titre || s.id, 60)} » (${s.id}).`, { pres: String(s.id) }));
    }),
    ecouter('flora:levee', () => { posee = null; }),
    ecouter('flora:entrevue', e => { enFile(() => ouvrirEntrevue(e)); }),
    // Le passé récent, lu par Flora (florilege.js, amas.js) : nommer les amas, en un appel, sans
    // passer par la conversation ; sans clé, ils gardent les mots trouvés dans le téléphone.
    ecouter('flora:nommer-amas', ({ id, tour, amas } = {}) => {
      const p = prise();
      if (!p || !Array.isArray(amas) || !amas.length) return;
      p.envoyer([
        { role: 'system', content: 'Tu nommes des amas de cartes déposées par une personne ces dernières semaines (sessions avec des IA, notes, vidéos, événements d\'agenda). Pour chaque amas, on te donne le début du texte de ses cartes les plus centrales. Donne à chaque amas, sans en oublier aucun, un nom court (deux à quatre mots, en français) qui dit leur sujet commun, sans jugement. Réponds seulement par un objet JSON : {"1": "nom", "2": "nom", …}.' },
        { role: 'user', content: amas.map(a => `Amas ${a.n} (${a.taille} cartes) :\n` + (a.titres || []).map(t => '- ' + court(t, 160)).join('\n')).join('\n\n') },
      ]).then(rep => { const noms = lireJson(rep); if (noms && typeof noms === 'object') emettre('flora:amas-nommes', { id, tour, noms }); }).catch(() => { /* les mots suffisent */ });
    }),
    ecouter('flora:entrevue-fin', () => { if (entrevue) { entrevue = { ...entrevue, actif: false }; garderEntrevue(); } }),
    ecouter('flora:ecran', e => {
      if (!e || !(e.texte || e.url)) return;
      ecran = { ...e, quand: maintenant() };
      // gardé dans le téléphone : la page reste connue si la conversation continue dans une autre fenêtre
      try { stockage?.setItem(CLE_ECRAN, JSON.stringify(ecran)); } catch (_) { /* trop grand : en mémoire seulement */ }
    }),
    ecouter('flora:decrocher', () => { posee = null; }),

    // la personne dispose
    ecouter('flora:reponse', ({ id, choix, correction } = {}) => {
      const a = attente.get(id);
      if (!a) return;
      attente.delete(id);
      if (choix !== 'accepte') {
        const c = typeof correction === 'string' ? correction.trim() : '';
        // « Corriger » de la bulle : un refus accompagné de ce qu'il faudrait changer, qui relance un tour
        if (c && prise()) { changer('ecoute'); enFile(() => tour(`Corrige ta proposition (${a.resume}) : ${c}`, c)); return; }
        noter(`La personne a refusé : ${a.resume}.`); changer(attente.size ? 'propose' : 'repos'); return;
      }
      if (a.action === 'ordonnerGroupes' || a.action === 'regrouper') { faireEntrevue(id, a); return; }
      const args = { ...a.args };
      if (a.action === 'poserFleur' && typeof correction === 'string' && correction.trim()) args.texte = correction.trim();
      const minuteur = setTimeout(() => {
        if (!enCours.delete(id)) return;
        noter(`Rien n'a répondu pour : ${a.resume}.`);
        changer('repos');
      }, delaiFait);
      enCours.set(id, { ...a, args, minuteur });
      changer('agit');
      emettre('flora:executer', { id, action: a.action, args });
    }),
    ecouter('flora:fait', ({ id, ok, message } = {}) => {
      const a = enCours.get(id);
      if (!a) return;
      clearTimeout(a.minuteur);
      enCours.delete(id);
      if (ok) noter(`Fait : ${a.resume}.` + (message ? ` ${message}` : ''));
      else { noter(`Échec : ${a.resume}.` + (message ? ` ${message}` : '')); dire('Ça n\'a pas marché' + (message ? ` : ${message}` : '.')); }
      changer(enCours.size ? 'agit' : attente.size ? 'propose' : 'repos');
    }),
  ];

  if (prise()) changer('repos');
  return {
    arreter() { arrets.forEach(f => f()); for (const a of enCours.values()) clearTimeout(a.minuteur); },
    etat: () => etat,
    memoire: () => mem,
    entrevue: () => entrevue,
    attendre: () => file,
  };
}

// Dans la page : démarre seul, une fois (florilege.js et bulle.html l'importent).
if (typeof document !== 'undefined' && !lance) lance = demarrerCerveau();
