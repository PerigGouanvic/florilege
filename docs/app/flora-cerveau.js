// Le cerveau de Flora : le harnais entre la personne, l'espace et une IA.
//
// Il écoute ce que la personne dit ('flora:dire') et où la pastille se pose
// ('flora:posee'), donne à l'IA ce que la personne regarde, lit sa réponse,
// la montre ('flora:message'), et transforme une action proposée en
// 'flora:proposition'. Rien ne se fait sans 'flora:reponse' acceptée : alors
// 'flora:executer', puis on attend 'flora:fait' et on le dit à l'IA au tour
// suivant. Il annonce son état à chaque changement ('flora:etat').
//
// L'IA passe par une seule prise (flora-cerveau-prise.js, flora-ia-locale.js),
// remplaçable. Le harnais est fait pour des IA faibles (25 déc. 2026, refait en
// pièces) : à chaque demande, il n'ouvre que les pages utiles du wiki
// (flora-wiki.md), cherche d'avance dans la carte, compte les dates, joint ce
// que Flora a appris, lit la réponse avec indulgence, et la reprend une fois.
//
//   flora-consigne.js        ce que l'IA lit            flora-wiki.js      les pages
//   flora-cerveau-actions.js lire et vérifier un geste  flora-apprend.js   ce qu'elle apprend
//   flora-outils.js          chercher mieux, calculer   flora-pieces.js    ce qui est allumé
//   flora-mission.js         les longs travaux          flora-confiance.js ce qu'elle fait sans demander
//
// Sans clé, il ne fait rien (la bulle le dit). On donne la clé en l'écrivant à
// Flora (sk-or-…), le modèle par « modèle : nom/du-modele ». Sans scène (la
// bulle seule), Flora converse sans agir sur l'espace.

import * as contrat from './flora-contrat.js';
import { priseOpenRouter } from './flora-cerveau-prise.js?v=20261225-1';
import * as iaLocale from './flora-ia-locale.js?v=20261225-1';
import { lireReponse, ligneAction, extraire, lireJson, reponses, verifier, enchainer } from './flora-cerveau-actions.js?v=20261225-1';
import { lireGroupes as lireGroupesTel, ecrireGroupes as ecrireGroupesTel } from './vecteurs.js?v=20261205-2000';
import { verifierOrdre } from './groupes.js?v=20261205-1800';
import { annonceGeste } from './present.js?v=2';
import { SANS_CARTE, DU_HARNAIS } from './flora-catalogue.js?v=1';
import { consigne, contexte, lecture, nettoyer, date, jour, court, ligneCarte } from './flora-consigne.js?v=1';
import * as wiki from './flora-wiki.js?v=1';
import * as apprend from './flora-apprend.js?v=1';
import * as confiance from './flora-confiance.js?v=1';
import { allumee, lireChoix as lirePieces } from './flora-pieces.js?v=1';
import { calculer, chercherMieux, motsDAvance, nomsPropres } from './flora-outils.js?v=1';
import { trouver } from './flora-trouver.js?v=1';
import * as voie from './flora-court.js?v=1';
import * as sures from './flora-reponses.js?v=1';
import { periodeDans } from './flora-periodes.js?v=1';
import { creerMissions } from './flora-mission.js?v=1';
import { creerFilles, JARDIN } from './flora-filles.js?v=1';
import { ajouterVeille } from './flora-veilles.js?v=1';
const { emettre, ecouter, laScene, CLES, MODELE_PAR_DEFAUT } = contrat;

const TOURS_MAX = 24, TOURS_LOCAL = 10;   // messages gardés tels quels (le modèle du téléphone en lit moins) ; avant, un résumé
const RESUME_MAX = 1500;
const DELAI_FAIT = 20000;         // sans 'flora:fait' après ce délai, l'action est tenue pour perdue
const LECTURES_MAX = 3;           // recherches et lectures de Flora dans la carte, par message
const SUR = 2.4;                  // une page que ses mots appellent autant n'a pas besoin de l'aiguillage
const PARLEES_MAX = 8;            // les cartes dont on vient de parler, gardées sous les yeux
const CALME = 12000;
const REPOS = 25000;              // ce qui peut attendre (résumer, relire pour apprendre) attend ce silence
const DISTILLER_TOUS = 8;         // tous les tant de messages d'elle
export const CLE_TRACE = 'florilege-flora-trace';   // ce que Flora avait sous les yeux, la dernière fois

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

const CLE_ECRAN = 'florilege-flora-ecran';      // la dernière page vue par l'assistant
const CLE_FIL = 'florilege-flora-bulle-fil';   // le fil de la bulle (flora.js)
const ECRAN_MAX = 60000;   // le texte d'écran donné à l'IA, en caractères (une longue page)

// localStorage garde parfois des chaînes en JSON (flora.js le fait)
const lireCle = (st, cle) => {
  let v = null;
  try { v = st?.getItem(cle); } catch (_) { return null; }
  if (v && v.startsWith('"')) { try { v = JSON.parse(v); } catch (_) { /* tel quel */ } }
  return v ? String(v).trim() : null;
};

// Répond-elle d'un mot à ce que Flora vient de dire ? (« oui », « la deuxième », « plutôt en mai »)
export function repondCourt(dit, dernier) {
  const w = apprend.plat(dit).split(' ').filter(Boolean);
  if (!dernier || dernier.role !== 'assistant' || w.length > 12) return false;
  return w.length <= 6 && /\?\s*$|^CHOIX\b|^ACTION\b/m.test(dernier.content) && !/^(?:ou est|retrouve|cherche|montre moi|emmene|amene|comment|quand|depuis quand|combien|range|rassemble|resume|ecris|fais)\b/.test(w.join(' '))
    || /^(?:non|plutot|je voulais dire|je parlais|pas celle|pas celui)\b/.test(w.join(' ')) && w.length <= 12
    || /^(?:oui|non|ok|d accord|vas y|la|le|les|celle|celui|celles|plutot|aussi|et|l autre|toutes?|aucune)\b/.test(w.join(' ')) && w.length <= 4;
}
const REGARDER = ['voler', 'montrer', 'rassembler', 'cadrer', 'plier'];   // aller voir : l'un vaut souvent l'autre
// une question, pas un ordre : « emmène-moi en juin » n'attend pas un mode d'emploi
const DEMANDE = / (?:\?|comment|pourquoi|a quoi|c est quoi|qu est ce|explique\w*|apprends moi|je n arrive pas|j arrive pas|je sais pas|je ne sais pas) /;
const NE_PEUT = /\bne (?:peux|sais|pourrais) pas\b|\bpas possible\b/i;
const SAVOIR_FAIRE = /\b(?:tu sais faire|sais tu faire|tu peux faire|peux tu faire|tu sers|sers tu|qui es tu|c est quoi florilege)\b/;
const CECI = / (?:cette|cet|celle ci|celui ci|celles ci|ici|ce moment|ce jour|cette epoque|a ce moment la) /;
const OUI = /^(?:(?:oui|ok|d accord|vas y|go|allez|bien sur|parfait|s il te plait|stp|volontiers|fais le|on y va|allons y|merci|accepte|exactement|c est ca)(?: |$))+$/;
const NON = /^(?:(?:non|pas ca|laisse|laisse faire|annule|merci|pas maintenant|refuse|non merci)(?: |$))+$/;

// Flora offre un geste en question (« Je t'y emmène ? », « Veux-tu que je les rassemble ? ») sans
// la ligne ACTION : la personne ne pourrait pas l'accepter d'un toucher.
const OFFRE = /(?:^| )(?:je|que je) (?:(?:te|t|y|les|la|le|l|vous|nous) )*(?:emmene|amene|montre|rassemble|entoure|fais venir|plie|deplie|avance|recule|range|garde|pose|plante|depose|mets|jette|supprime|efface|relie|cadre|ouvre|ramene)\b/;
export function offreGeste(texte) {
  const s = String(texte || '').split('\n').filter(l => !/^\s*CHOIX\b/.test(l)).join('\n').trim(), choix = String(texte || '').match(/^\s*CHOIX\s*:?\s*(.*)$/m);
  if (!s.endsWith('?') || choix && !/^\s*oui\s*[|\/]\s*non\s*$/i.test(choix[1])) return false;
  const q = apprend.plat(s.split(/(?<=[.!?…:])\s+|\n+/).pop());
  return OFFRE.test(q) && !/\b(?:laquelle|lequel|lesquel\w*|quand|ou bien|ou plutot|quel\w*|comment|combien)\b/.test(q);
}

// les cartes que ce texte nomme, par leur titre (ou son début, coupé à un mot)
export function nommeesDans(texte, cartes) {
  const p = ` ${apprend.plat(texte)} `, l = [...new Map((cartes || []).map(c => [c.id, c])).values()];
  return l.filter(c => {
    if (String(texte).includes(c.id)) return true;
    const w = apprend.plat(String(c.titre || '').replace(/#\S+/g, ' ')).split(' ').filter(Boolean);
    return w.length && (w.length > 1 || w[0].length > 5) && p.includes(` ${w.slice(0, 5).join(' ')} `);
  });
}
// Le geste est offert, sa ligne ACTION manque, mais tout est dit (le verbe, la carte nommée, la
// période) : Florilège écrit la ligne, sans redemander à l'IA. Jamais pour effacer ni pour écrire.
export function completer(texte, cartes, scene, maintenant) {
  if (!scene || !offreGeste(texte)) return null;
  const s = String(texte).split('\n').filter(l => !/^\s*CHOIX\b/.test(l)).join('\n').trim();
  const q = apprend.plat(s.split(/(?<=[.!?…:])\s+|\n+/).pop()), ici = nommeesDans(s, cartes), ids = ici.map(c => c.id), per = periodeDans(q, maintenant);
  const a = /\b(?:efface|jette|supprime|garde|pose|plante|depose|mets|range|ouvre)\b/.test(q) ? null
    : /\b(?:emmene|amene|montre|cadre)\b/.test(q) && per ? ['cadrer', { debut: jour(per.debut), fin: jour(per.fin) }]
    : /\b(?:emmene|amene|ramene)\b/.test(q) && /\b(?:present|maintenant|en bas)\b/.test(q) ? ['allerAuPresent', {}]
    : /\b(?:rassemble|fais venir)\b/.test(q) && ids.length ? ['rassembler', { ids }]
    : /\brelie\b/.test(q) && ids.length > 1 ? ['relier', { ids }]
    : /\b(?:entoure|montre)\b/.test(q) && ids.length > 1 ? ['montrer', { ids }]
    : /\b(?:emmene|amene|montre)\b/.test(q) && ids.length === 1 ? ['voler', { id: ids[0] }] : null;
  const v = a && verifier(a[0], a[1], scene, { maintenant });
  return v && !v.erreur ? v : null;
}

// Une période dite en toutes lettres se compte ici, pas dans l'IA : si la phrase n'en contient
// qu'une, elle remplace celle que l'IA a calculée. (« avant 2024 », « de 2023 à 2025 » : on lui laisse.)
export function recaler(a, per, dit, scene, maintenant) {
  if (a.action === 'enchainer' || !per || !['cadrer', 'periode', 'ranger', 'mission', 'compter'].includes(a.action)) return a;
  const p = ` ${apprend.plat(dit)} `, mots = apprend.plat(per.mots), k = p.indexOf(` ${mots} `);
  if (/\b(?:avant|apres|jusqu|autour d|environ|vers|compare\w*)\b/.test(p) || k < 0 || periodeDans(p.replace(` ${mots} `, ' … '), maintenant)) return a;
  const v = verifier(a.action, { ...a.args, periode: undefined, debut: jour(per.debut), fin: jour(per.fin) }, scene, { maintenant });
  return v.erreur ? a : v;
}

// Le geste doit répondre à la demande, pas seulement être bien écrit. Une petite IA :
//  - joint un geste à un « comment je fais… », qui ne demande qu'une explication ;
//  - recopie dans une fleur ce que Florilège lui disait, ou fait trois fleurs d'une seule ;
//  - va voir une carte quand on demandait « lesquelles, à l'écran » ;
//  - écrit une fleur, carte fermée, quand on demandait d'aller quelque part ;
//  - se trompe de verbe voisin (« ramène-moi à aujourd'hui » : allerAuPresent, pas revenir) ;
//  - à court d'idées, propose un geste que rien n'appelait (permis : ceux des pages de la demande).
// Rend le geste, corrigé s'il le faut, ou null.
const COMMENT = /^(?:(?:flora|dis moi|explique moi) )*comment (?:est ce que? )?(?:je|on|faire|fait on|puis je|peut on)\b/;
const RECOPIE = /\(Florilège\)|Réponds avec cela|ne cherche de nouveau|ligne ACTION|Florilège (?:te joint|a déjà regardé)/;
const UNE_FLEUR = / (?:une|la|cette) (?:seule )?(?:fleur|note) /;
const PRESENT = / (?:aujourd hui|maintenant|present|ces jours ci) /;
export function accorder(a, { dit = '', page = null, voulue = null, permis = null, aLecran = [], scene = null, maintenant = Date.now() } = {}) {
  if (!a || a.lecture || !dit) return a;
  const p = ` ${apprend.plat(dit)} `, refaire = (action, args) => { const v = verifier(action, args, scene, { maintenant }); return v.erreur ? null : v; };
  if (COMMENT.test(p.trim()) && page?.lectures[0] === 'guide' && !page.gestes.length) return null;
  let l = a.action === 'enchainer' ? a.args.etapes : [a];
  l = l.map(e => e.action === 'revenir' && PRESENT.test(p) ? refaire('allerAuPresent', {}) || e : e);
  l = l.map(e => e.action === 'bouquet' && e.args.geste === 'retirer' && !/ (?:retir\w*|enlev\w*|ote\w*|sors|sans) /.test(p) ? refaire('bouquet', { ...e.args, geste: 'mettre' }) || e : e);
  if (permis) l = l.filter(e => permis.has(e.action));
  const fleur = e => e.action === 'poserFleur';
  // elle cherche à se rappeler : lui poser une note n'est pas une réponse
  if (wiki.seRappelle(dit)) l = l.filter(e => !fleur(e));
  // un long travail porte sur ce qu'elle a dit, pas sur ce que l'IA en a rêvé
  l = l.map(e => {
    if (!/^(?:mission|fille|veille)$/.test(e.action) || !e.args.sujet) return e;
    const siens = new Set(apprend.contenu(dit).map(apprend.racine)), m = motsDAvance(dit, { ignorer: page ? wiki.motsDeTournure([page], dit) : '' }).join(' ');
    return m && !apprend.contenu(e.args.sujet).some(x => siens.has(apprend.racine(x))) ? refaire(e.action, { ...e.args, sujet: m }) || e : e;
  });
  if (l.some(fleur)) {
    l = l.filter(e => !fleur(e) || !RECOPIE.test(e.args.texte));
    const f = l.filter(fleur);
    if (f.length > 1 && UNE_FLEUR.test(p)) {
      const une = refaire('poserFleur', { ...f[0].args, texte: f.map(e => e.args.texte.trim()).join('\n') });
      if (une) l = l.filter(e => e === f[0] || !fleur(e)).map(e => e === f[0] ? une : e);
    }
    if (!scene && voulue && !voulue.gestes.some(g => SANS_CARTE.has(g))) l = l.filter(e => !fleur(e));
  }
  if (!l.length) return null;
  if (page?.gestes[0] === 'montrer' && aLecran.length && l.length === 1 && ['voler', 'rassembler', 'montrer'].includes(l[0].action)) return refaire('montrer', { ids: aLecran.slice(0, 12) }) || l[0];
  if (l.length === 1) return l[0];
  return l.length === (a.args.etapes || []).length && l.every((e, k) => e === a.args.etapes[k]) ? a : enchainer(l);
}

// « Garde ce qu'on me conseillait ici en liste » recopié tel quel dans la fleur
const A_TIRER = /\b(?:faits?|conseils?|etapes?|points?|idees?|resume|essentiel|ingredients?|citations?|passages?|reponse)\b/;
export function recopie(texte, dit) {
  const a = apprend.plat(texte), b = apprend.plat(dit), mb = new Set(b.split(' '));
  if (A_TIRER.test(a) && a.split(' ').length <= 8 && !/[:«"]/.test(dit) && a.split(' ').every(m => mb.has(m))) return true;   // « Trois faits importants. »
  if (/^(?:je|j) (?:garde|note|pose|plante|mets|prends|ajoute|depose|fais)\b/.test(a) && a.split(' ').length > 5 && !b.includes(a)) return true;   // « Je garde les conseils en liste. »
  return a.length > 12 && b.startsWith(a.split(' ').slice(0, 5).join(' ')) && /^(?:(?:flora|s il te plait) )*(?:garde|note|pose|plante|fais|ecris|mets|prends|resume|traduis|retiens) (?!que )/.test(b) && a.split(' ').length > b.split(' ').length * 0.6;
}
// le texte, sans la phrase qui annonce ou propose un geste
export const sansGeste = t => String(t || '').split(/(?<=[.!?…»])\s+|\n+/).filter(x => x.trim() && !annonceGeste(x) && !offreGeste(x)).join(' ');
// Une question sur ce qui était dit, conseillé, écrit (et non « où est… », « quand… ») ;
// les cartes de la sorte qu'elle nomme (« que ChatGPT m'avait donnée », « la vidéo où… ») d'abord.
const QUESTION = / (?:c est quoi|c etait quoi|qu est ce qu\w*|quel|quelle|quels|quelles|combien de|de quoi|conseill\w*|recommand\w*|propos\w*|m avait dit|m a dit|disait|donne[er]?s?) /;
const SORTES = [[/ (?:chatgpt|claude|gemini|perplexity|conversations?|l ia|une ia|discut\w*|demande[er]?) /, 'conversation'], [/ (?:videos?|tiktok|youtube) /, 'video'], [/ (?:photos?|images?) /, 'photo'], [/ (?:notes?|note|ecrit|fleurs?) /, 'note'], [/ (?:rendez vous|agenda) /, 'agenda']];
function lirePeriode(per, sorte, scene, maintenant) {
  const v = verifier('periode', { debut: jour(per.debut), fin: jour(per.fin), ...(sorte ? { sorte } : {}) }, scene, { maintenant });
  return v.erreur ? null : { action: v.action, args: v.args };
}
// le nom que la scène donne à une sorte (sorteDe, flora-scene.js)
const lesSortes = s => s === 'video' ? ['vidéo TikTok', 'vidéo partagée'] : [s];
const enMots = t => new Date(t).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ');
const NOMS_DES_SORTES = 'photo photos image images video videos note notes fleur fleurs conversation conversations rendez vous agenda';
const laSorte = dit => SORTES.find(([re]) => re.test(` ${apprend.plat(dit)} `))?.[1] || null;
export function preferer(cartes, dit) {
  const p = ` ${apprend.plat(dit)} `, s = SORTES.filter(([re]) => re.test(p)).map(x => x[1]), va = c => s.some(x => apprend.plat(c.type).startsWith(x)) ? 0 : 1;
  // « l'arrivée de », « la première fois » : la plus ancienne ; « la dernière fois » : la plus récente
  const sens = / (?:arrivee?s?|premiere?s?|debuts?|commenc\w*|naissance|depuis quand|au depart) /.test(p) ? 1 : / (?:derniere?s?|recemment|en dernier) /.test(p) ? -1 : 0;
  return s.length || sens ? cartes.map((c, k) => ({ c, k })).sort((a, b) => va(a.c) - va(b.c) || (sens && Number.isFinite(a.c.t) && Number.isFinite(b.c.t) ? sens * (a.c.t - b.c.t) : 0) || a.k - b.k).map(x => x.c) : cartes;
}

// L'IA n'a rien dit d'utilisable : Florilège répond lui-même, avec le geste évident de la page
// ouverte, ou ce qui a été trouvé.
export function aDefaut(nommees, essais, { page = null, per = null, dit = '', scene = null, loin = false, maintenant = Date.now() } = {}) {
  // ce que la page, la phrase et une carte trouvée à coup sûr suffisent à dire (flora-court.js)
  const e1 = essais.at(-1), sures = page?.gestes?.[0] !== 'voler' && e1?.comment === 'exact' && e1.n === 1 ? nommees.filter(c => c.id === e1.ids[0]).slice(0, 1) : [];
  const faire = scene && page?.gestes?.[0] !== 'voler' && (page?.gestes?.[0] !== 'rassembler' || sures.length > 1) && voie.geste(page, { dit, per, cartes: sures, sorte: laSorte(dit) || '' });
  const v = faire && verifier(faire[1], faire[2], scene, { maintenant });
  if (v && !v.erreur) return { texte: faire[0], action: v };
  // des mots trouvés un à un, pour une page qui sert à autre chose qu'à regarder : ce n'est pas une réponse
  if (page?.gestes?.length && !REGARDER.includes(page.gestes[0]) && essais.length && essais.every(e => !e.n || e.comment === 'separes')) return { texte: 'Je n\'ai pas su répondre. Dis-le-moi autrement ?' };
  const venir = page?.gestes?.[0] === 'rassembler', l = [...new Map(nommees.map(c => [c.id, c])).values()].slice(0, venir ? 12 : 4);
  if (!l.length) return { texte: essais.length ? 'Je n\'ai pas trouvé ce que tu cherches dans ta carte. Dis-le-moi avec un autre mot ?' : 'Je n\'ai pas su répondre. Dis-le-moi autrement ?' };
  const dites = l.slice(0, 4).map(c => `« ${court(c.titre, 60)} »${Number.isFinite(c.t) ? ` (${jour(c.t)})` : ''}`).join(', ');
  const texte = `${loin ? 'Je ne trouve pas ça avec tes mots. Le plus proche :' : 'Voici ce que j\'ai trouvé :'} ${dites}${l.length > 4 ? `, et ${l.length - 4} de plus` : ''}.`;
  return { texte, action: l.length === 1 ? { action: 'voler', args: { id: l[0].id }, resume: `Aller voir « ${court(l[0].titre, 40)} »` } : { action: 'rassembler', args: { ids: l.map(c => c.id) }, resume: `Rassembler près de toi ${l.length} éléments` } };
}

let lance = null;

export function demarrerCerveau({
  stockage = globalThis.localStorage,
  fetch,                                    // pour les essais : une fausse IA
  fabriquerPrise,                           // pour une IA locale : () => prise ou null
  maintenant = () => Date.now(),
  delaiFait = DELAI_FAIT,
  guideEntier = async () => { const g = await import('./guide.js?v=20261225-1'); return g.charger(); },
  lireGuide = async mots => { const g = await import('./guide.js?v=20261225-1'); return g.pourIA(await g.charger(), mots); },
  lireGroupes = lireGroupesTel,             // les grands groupes (vecteurs.js) ; injectables pour les essais
  ecrireGroupes = ecrireGroupesTel,
  lirePages = () => wiki.charger({ stock: stockage }),   // les pages de la maison (flora-wiki.md)
  repos = REPOS,
  calme = CALME,                            // les filles attendent ce silence avant un pas
} = {}) {
  const prise = fabriquerPrise || (() => {
    // le modèle du téléphone, si la personne l'a choisi et que l'application le porte
    if (lireCle(stockage, CLES.cerveau) === 'local' && iaLocale.disponible()) return iaLocale.priseLocale();
    const cle = lireCle(stockage, CLES.cleIA);
    if (!cle) return null;
    return priseOpenRouter({ cle, modele: lireCle(stockage, CLES.modele) || MODELE_PAR_DEFAUT, fetch,
      confidentialite: lireCle(stockage, CLES.confidentialite) === 'securite' ? 'securite' : 'stricte' });
  });

  // une pièce du harnais est-elle allumée ? (flora-pieces.js ; l'état d'origine dépend du modèle)
  let choixPieces = lirePieces(stockage), local = false;
  const piece = nom => allumee(nom, { local, choix: choixPieces });

  // ── la mémoire de la conversation : { resume, tours: [{ role, content }], parlees, pages, vieux, depuis } ──
  //   parlees : les dernières cartes nommées ; pages : celles du wiki ouvertes au tour d'avant ;
  //   vieux : ce qui attend un vrai résumé ; depuis : les messages d'elle pas encore relus
  let mem = { resume: '', tours: [] };
  try { const m = JSON.parse(stockage?.getItem(CLES.conversation)); if (m && Array.isArray(m.tours)) mem = { ...m, resume: String(m.resume || ''), tours: m.tours }; } catch (_) { /* neuve */ }
  const garderMem = () => { try { stockage?.setItem(CLES.conversation, JSON.stringify(mem)); } catch (_) { /* rien */ } };
  function garder(role, content) {
    mem.tours.push({ role, content });
    if (mem.tours.length > TOURS_MAX) {
      const vieux = mem.tours.splice(0, mem.tours.length - TOURS_MAX).map(t => (t.role === 'assistant' ? 'Flora : ' : 'Personne : ') + court(t.content, 300));
      // tout de suite, des bouts ; un vrai résumé viendra au repos, si une IA peut l'écrire (auRepos)
      mem.resume = (mem.resume + '\n' + vieux.map(t => court(t, 110)).join('\n')).trim();
      if (mem.resume.length > RESUME_MAX) mem.resume = '…' + mem.resume.slice(-RESUME_MAX);
      mem.vieux = [...(mem.vieux || []), ...vieux].slice(-40);
    }
    garderMem();
  }
  const noter = s => garder('user', `(Florilège) ${s}`);
  const garderTrace = t => { try { stockage?.setItem(CLE_TRACE, JSON.stringify(t)); } catch (_) { /* rien */ } };
  // la fiche qui répond : choisie par la petite IA, et seulement si ses mots y sont aussi
  async function ficheDuGuide(p, dit) {
    try {
      const [g, m] = [await guideEntier(), await import('./guide.js?v=20261225-1')], q = m.aiguillage(g);
      const f = q?.lire(await p.envoyer([{ role: 'user', content: q.question(dit) }], {}));
      return f && f.couleur !== 'rouge' && m.parente(f, dit) ? f : null;
    } catch (_) { return null; }
  }

  // ── ce que Flora a appris (flora-apprend.js) et ce qu'elle peut faire sans demander ──
  // relus à chaque fois : une autre fenêtre (la bulle seule) a pu les changer
  const appris = () => apprend.lire(stockage);
  const apprendre = f => { const m = f(appris()); if (m) apprend.garder(m, stockage); return m; };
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
  const enCours = new Map();     // gestes confiés à l'espace, en attente de 'flora:fait'
  let derniere = null;           // la dernière proposition, tant que la conversation n'a pas repris
  let agissent = 0;              // gestes acceptés, pas encore finis
  let posee = null;              // où la pastille est posée
  let ecran = null;              // ce que l'assistant du téléphone a vu à l'écran ('flora:ecran')
  let file = Promise.resolve();
  const enFile = f => (file = file.then(f).catch(() => {}));

  // ── un tour de conversation ──
  // demande : ce que l'IA lit ; memo : ce que la mémoire en garde ; dit : la phrase de la personne
  // (rien quand Flora est seulement posée sur une carte) ; correction : ce qu'elle a changé
  async function tour(demande, memo = demande, defauts = {}, { dit = '', correction = '' } = {}) {
    const p = prise();
    if (!p) return;
    const scene = laScene(), quand = maintenant(), debutTour = Date.now(), entretien = enEntrevue();
    local = !!p.local; choixPieces = lirePieces(stockage);
    changer('reflechit');
    const sait = appris();

    // la même phrase, déjà acceptée deux fois avec le même geste : proposée sans attendre l'IA
    if (dit && scene && !entretien && !correction && piece('reflexes')) {
      const r = apprend.reflexe(sait, dit, quand), v = r && verifier(r.action, r.args, scene, { maintenant: quand });
      if (v && !v.erreur) {
        garder('user', memo); garder('assistant', ligneAction(v));
        proposer(v, { dit, pages: [], lectures: [], reflexe: true });
        return;
      }
    }

    // un danger, ou ce que Florilège ne voit pas : dit tout de suite, sans l'IA
    const surLeChamp = dit && !entretien && (sures.urgence(dit) || (piece('sures') && !correction && sures.horsDePortee(dit)));
    if (surLeChamp) {
      garder('user', memo); garder('assistant', surLeChamp); mem.pages = []; garderMem();
      garderTrace({ quand, dit: court(dit, 200), pages: [], lectures: [], cartes: 0, appels: 0, courte: true, taille: 0, ms: Date.now() - debutTour, modele: '' });
      dire(surLeChamp); changer('repos'); return;
    }

    // ── les pages du wiki, et ce qui sert à cette demande ──
    joindreEcran();
    const pageVue = ecran && quand - ecran.quand < 30 * 60000 ? ecran : null;
    let regard = null;
    try { regard = scene?.regard?.(); } catch (_) { /* rien */ }
    const per = dit && piece('dates') ? periodeDans(dit, quand) : null;
    const avant = [...mem.tours].reverse().find(t => t.role === 'user' && !/^\(Florilège\)/.test(t.content))?.content || '';
    const enReponse = dit && repondCourt(dit, mem.tours.at(-1)), continuer = !!(dit && avant && wiki.poursuit(dit));
    const drapeaux = new Set([per && 'periode', regard?.fixee && 'fixee', pageVue?.texte && 'page', !scene && 'bulle', enReponse && 'reponse', dit && wiki.raconte(dit, { passe: per && per.fin < quand - 300 * 864e5 }) && 'recit', dit && !per && wiki.seRappelle(dit) && 'rappel'].filter(Boolean));
    let toutes = [], choisies = [], aiguille = '';
    if (!entretien && piece('pages')) {
      try { toutes = wiki.assembler(await lirePages(), wiki.lireReglages(stockage)); } catch (_) { /* sans le wiki, la liste des gestes suffit */ }
      const plus = dit && piece('exemples') ? { ...apprend.pagesPour(sait, dit) } : {}, o = { message: dit || demande.slice(0, 300), avant: court(avant, 300), drapeaux, appris: plus, suite: mem.pages || [], continuer, ...(local ? { max: 3, budget: 2400 } : { max: 5, budget: 5000 }) };
      choisies = wiki.choisir(toutes, o);
      // les mots ne suffisent pas à dire ce qu'elle veut : un chiffre, demandé à la petite IA
      if (dit && piece('aiguiller') && !enReponse && !continuer && !correction && !pageVue && (choisies.find(x => !x.page.toujours && !x.repli)?.score || 0) < SUR) {
        const q = wiki.aiguillage(scene ? toutes : toutes.filter(x => !x.gestes.length || x.gestes.some(g => SANS_CARTE.has(g))));
        try { const x = q?.lire(await p.envoyer([{ role: 'user', content: q.question(dit) }], {})); if (x) { aiguille = x.nom; plus[x.cle] = (plus[x.cle] || 0) + 1.5; choisies = wiki.choisir(toutes, o); } } catch (_) { /* les mots, alors */ }
      }
    }
    const pages = choisies.map(x => x.page), cles = pages.filter(x => !x.toujours).map(x => x.cle);

    // ── chercher, choisir ──
    const lectures = [], essais = [], nommees = [], mini = { n: 0 };
    const demanderCourt = q => { mini.n++; return p.envoyer([{ role: 'user', content: q }], {}); };
    const parlees = piece('parlees') ? (mem.parlees?.length ? mem.parlees : dernieresDites(scene)) : [];
    // les cartes dont parle une phrase : celle qu'elle fixe, la dernière d'une sorte, ou celles que ses mots
    // (puis d'autres mots) trouvent, et que l'IA choisit d'un chiffre
    const trouverPour = async (phrase, page, periode, { seule = false, entre = null, parmi = [] } = {}) => {
      const mots = motsDAvance(phrase, { ignorer: `${periode?.mots || ''} ${wiki.motsDeTournure(page ? [page] : [], phrase)}` }), m = mots.join(' '), f = ` ${apprend.plat(phrase)} `, sorte = laSorte(phrase) || '';
      const une = c => { nommees.push(c); essais.push({ mots: m, n: 1, comment: 'exact', ids: [c.id] }); return { cartes: [c], choisies: [c.id], comment: 'exact', avec: m, mots: m }; };
      // « ma note de ce matin » : la seule de ce temps-là
      if (!mots.length && periode && sorte && scene.periode) { const x = scene.periode({ debut: periode.debut, fin: periode.fin, sortes: lesSortes(sorte), max: 3 }); if (x.n === 1) return une(x.cartes[0]); }
      if (regard?.fixee && (CECI.test(f) || !mots.length)) { const c = scene.spica?.(regard.fixee); if (c) return une(c); }
      const source = f.match(/ (chat ?gpt|claude|gemini|perplexity) /)?.[1]?.replace(' ', '') || '';
      if (scene.dernieres && (sorte || source) && / derniere?s? /.test(f) && !mots.filter(x => !/^(?:chat|gpt|chatgpt|claude|gemini|perplexity)$/.test(x)).length) { const [c] = scene.dernieres({ sorte, source, avant: quand }); if (c) return une(c); }
      if (!mots.length) return null;
      const r = await trouver({ dit: phrase, mots: m, scene, envoyer: demanderCourt, autres: apprend.autresMots(sait, m), propres: nomsPropres(phrase), sorte, entre: entre || (periode ? [periode.debut, periode.fin] : null), parmi,
        autrement: piece('autrement'), choisir: piece('choisir'), plusieurs: !seule && voie.plusieurs(page, phrase) });
      nommees.push(...r.cartes); essais.push({ mots: m, n: r.cartes.length, comment: r.comment, ids: r.cartes.map(c => c.id) });
      emettre('flora:message', { id: nouvelId('fl'), de: 'note', systeme: true, texte: `Je cherche « ${court(m, 40)} » dans ta carte : ${r.cartes.length ? `${r.cartes.length} trouvée${r.cartes.length > 1 ? 's' : ''}` : 'rien'}.`, quand: maintenant() });
      return { ...r, mots: m };
    };
    const premiere = choisies.find(x => !x.page.toujours && !x.repli)?.page || null;
    let trouvaille = null;

    // ── la voie courte : la page et les cartes suffisent, le geste se prépare sans la grande question ──
    if (dit && local && piece('court') && !entretien && !enReponse && !correction && !pageVue) {
      const finir = (texte, v, choix = []) => {
        garder('user', memo); garder('assistant', [texte, v && ligneAction(v)].filter(Boolean).join('\n')); mem.pages = cles; retenirParlees(texte, nommees);
        mem.depuis = [...(mem.depuis || []), court(dit, 600)].slice(-20); garderMem();
        garderTrace({ quand, dit: court(dit, 200), pages: pages.map(x => x.nom), aiguille, lectures: essais.map(e => ({ action: 'chercher', args: { mots: e.mots }, avance: true })), cartes: regard?.visibles?.length || 0, appels: mini.n, courte: true, taille: 0, ms: Date.now() - debutTour, modele: p.nom });
        const libre = v && scene && piece('confiance') && confiance.libre(confiance.lire(stockage), v);
        const t = libre ? texte.replace(/(?:^|(?<=[.!?…»]\s|\n))[^.!?\n]*\?\s*$/, '').trim() : texte;
        if (t) dire(t, choix);
        if (v) proposer(v, { dit, correction, pages: cles, lectures: [], essais, libre }); else changer('repos');
      };
      const sur = (g, s = scene) => { if (!g) return null; const v = verifier(g[1], g[2], s, { maintenant: quand }); return v.erreur ? null : v; };
      const aRetenir = voie.memoire(dit), vr = aRetenir && sur(['', 'retenir', { texte: aRetenir }]);
      if (vr) { finir('Je le retiens ?', vr); return; }
      if (scene && piece('sures')) {
        const aelle = sures.aGarder(dit), ancien = per && per.fin < quand - 864e5;
        if (aelle) { const v = sur(['', 'poserFleur', { texte: aelle, ...(ancien ? { t: jour(per.debut) } : {}) }]); if (v) { finir(ancien ? 'Je garde ça à cette époque, avec tes mots ?' : 'Je garde ça, avec tes mots ?', v); return; } }
        const la = sures.decalage(dit, regard), vl = la && sur(['', 'cadrer', { debut: jour(la.debut), fin: jour(la.fin) }]);
        if (vl) { finir(`Du ${enMots(la.debut)} au ${enMots(la.fin)} : je t'y emmène ?`, vl); return; }
        if (regard?.fixee && sures.demandeLecture(dit)) {
          let c = null;
          try { c = await scene.lire(regard.fixee); } catch (_) { /* l'IA essaiera */ }
          const t = String(c?.texte || '').trim();
          if (t && c.type !== 'conversation' && t.length <= 1500) { nommees.push(c); finir(`${enMots(c.t)} :\n${t}`, null); return; }
        }
        if (scene.periode && sures.demandeAgenda(dit, per, quand)) {
          const debut = Math.max(per.debut, quand), x = scene.periode({ debut, fin: per.fin, max: 8 });
          nommees.push(...x.cartes);
          finir(sures.agenda(x.cartes, { debut, fin: per.fin }) + (x.cartes.length === 1 ? ' Je t\'y emmène ?' : ''), x.cartes.length === 1 ? sur(['', 'voler', { id: x.cartes[0].id }]) : null); return;
        }
        const s0 = laSorte(dit);
        // « supprime une des vidéos de la semaine » : laquelle ? jamais au hasard
        if (/ (?:supprim|effac|jett?|enlev|debarrass)\w* (?:moi )?(?:de )?une? (?:des|de (?:mes|ces|tes)) /.test(` ${apprend.plat(dit)} `) && scene.periode && (per || regard?.visibles?.length)) {
          const l = (per ? scene.periode({ debut: per.debut, fin: per.fin, sortes: s0 ? lesSortes(s0) : [], max: 6 }).cartes : regard.visibles.filter(c => !s0 || apprend.plat(c.type).startsWith(s0))).slice(0, 6);
          if (l.length > 1) { nommees.push(...l); finir(`Laquelle ?\n${l.map(c => `- « ${court(c.titre, 60)} » (${enMots(c.t)})`).join('\n')}`, null); return; }
        }
        // rien à l'écran : le dire, au lieu de décrire ce qui n'y est pas
        if (/^ce qu.elle regarde$/i.test(premiere?.nom || '') && regard && !regard.visibles?.length) { finir(`Rien : aucune carte à l'écran.${Number.isFinite(regard.debut) ? ` Tu regardes autour du ${enMots((regard.debut + regard.fin) / 2)}.` : ''}`, null); return; }
        if (scene.periode && s0 && sures.demandeCombien(dit) && !motsDAvance(dit, { ignorer: `${per?.mots || ''} ${NOMS_DES_SORTES} mis mise mets ai as` }).length) {
          const x = scene.periode({ debut: per?.debut ?? 0, fin: per?.fin ?? 9e12, sortes: lesSortes(s0), max: 6 });
          nommees.push(...x.cartes);
          finir(sures.combienDe(s0, x.n, x.cartes, per ? `du ${enMots(per.debut)} au ${enMots(Math.min(per.fin, Math.max(quand, per.debut)))}` : 'dans ta carte'), null); return;
        }
        // deux cartes nommées l'une après l'autre : chacune se cherche à part
        const deux = sures.deuxCartes(dit), gd = deux && sures.gesteDeLaPaire(dit) || (premiere?.lectures[0] === 'calculer' ? 'calculer' : premiere?.gestes[0]);
        if (deux && !per?.mots?.includes(' et ') && !(gd === 'calculer' && per) && /^(?:relier|plier|rassembler|calculer)$/.test(gd || '')) {
          const l = [];
          for (const x of deux) { const r = await trouverPour(x, premiere, piece('dates') ? periodeDans(x, quand) : null, { seule: true }), c = r?.choisies?.length ? r.cartes.find(c => c.id === r.choisies[0]) : r?.comment === 'exact' ? r.cartes[0] : null; if (c && !l.some(y => y.id === c.id)) l.push(c); }
          if (l.length === 2) {
            const [a, b] = l.slice().sort((x, y) => x.t - y.t), g = gd === 'calculer' ? null : voie.geste({ gestes: [gd] }, { dit, cartes: [a, b] }), v = sur(g);
            if (gd === 'calculer') { finir(`Entre « ${court(a.titre, 60)} » et « ${court(b.titre, 60)} » : ${calculer({ de: jour(a.t), a: jour(b.t) }, quand).replace(/^calculer : (?:.*?, c'est )?/, '')}`, null); return; }
            if (v) { finir(g[0], v); return; }
          }
          nommees.length = 0; essais.length = 0;
        }
        // « juste avant que je déménage » : ce moment-là, et le mois d'à côté
        const rp = !per && sures.repere(dit);
        if (rp) {
          const r = await trouverPour(rp.phrase, null, null, { seule: true }), c = r?.choisies?.length ? r.cartes.find(c => c.id === r.choisies[0]) : r?.comment === 'exact' ? r.cartes[0] : null;
          if (c) { const e = sures.autourDe(c.t, rp.sens), v = sur(['', 'cadrer', { debut: jour(e.debut), fin: jour(e.fin) }]); if (v) { finir(`« ${court(c.titre, 60)} », c'est le ${enMots(c.t)}. Je te montre le mois ${rp.sens < 0 ? 'd\'avant' : 'd\'après'} ?`, v); return; } }
          nommees.length = 0; essais.length = 0;
        }
      }
      if (scene) {
        // « la deuxième », dans ce que Flora vient d'énumérer
        if (piece('sures') && !parlees.length) {
          const l = sures.items([...mem.tours].reverse().find(t => t.role === 'assistant')?.content), k = voie.rang(dit, l.length);
          const r = k >= 0 && await trouverPour(l[k], null, null, { seule: true }), c = r && (r.choisies?.length ? r.cartes.find(c => c.id === r.choisies[0]) : r.comment === 'exact' ? r.cartes[0] : null);
          if (c) { const g = voie.geste({ gestes: ['voler'] }, { cartes: [c] }), v = sur(g); if (v) { finir(g[0], v); return; } }
        }
        // « la deuxième »
        const k = voie.rang(dit, parlees.length), c0 = k >= 0 && scene.spica?.(parlees[k].id);
        if (c0) { nommees.push(c0); const g = voie.geste(premiere?.gestes.length ? premiere : { gestes: ['voler'] }, { dit, cartes: [c0] }) || voie.geste({ gestes: ['voler'] }, { dit, cartes: [c0] }), v = sur(g); if (v) { finir(g[0], v); return; } }
        // deux ordres dans une phrase : un à un, puis proposés ensemble
        const l = piece('enchainer') && !voie.estQuestion(dit) ? voie.morceaux(dit) : null;
        if (l) {
          const faits = [];
          let avantCartes = [], avantMots = '', page = null;
          for (const m of l) {
            const pm = piece('dates') ? periodeDans(m, quand) : null, x = wiki.choisir(toutes, { message: m, drapeaux: new Set(pm ? ['periode'] : []), max: 1, budget: 5000 }).find(y => !y.page.toujours && !y.repli);
            page = x && x.score >= 1.2 ? x.page : page;
            if (!page?.gestes.length || page.lectures[0] === 'periode') break;
            const memes = voie.parleDesMemes(m) && avantCartes.length, sansCarte = memes || /^(?:cadrer|ranger|retenir)$/.test(page.gestes[0]);
            let r = sansCarte ? null : await trouverPour(m, page, pm);
            // « … pis la manquée en arrière » : la manquée de quoi ? de ce que disait l'ordre d'avant
            if (!sansCarte && avantMots && (!r?.cartes.length || (r.comment !== 'exact' && r.loin))) r = await trouverPour(`${m} ${avantMots}`, page, pm) || r;
            avantMots = motsDAvance(m, { ignorer: wiki.motsDeTournure([page], m) }).slice(-1).join(' ');
            const cartes = memes ? avantCartes : r?.choisies?.length ? r.cartes.filter(c => r.choisies.includes(c.id)) : r?.comment === 'exact' ? r.cartes : [];
            const v = sur(voie.geste(page, { dit: m, per: pm, cartes, sorte: laSorte(m) || '' }));
            if (!v) break;
            faits.push(v); if (cartes.length) avantCartes = cartes;
          }
          if (faits.length === l.length) { finir('Je fais les deux, l\'un après l\'autre ?'.replace('les deux, l\'un après l\'autre', faits.length === 2 ? 'les deux, l\'un après l\'autre' : 'les trois, l\'un après l\'autre'), enchainer(faits)); return; }
          nommees.length = 0; essais.length = 0;
        }
        const g0 = premiere?.gestes[0];
        if (g0 && premiere.lectures[0] !== 'guide' && premiere.lectures[0] !== 'periode' && !/^(?:echos|ailleurs|relies)$/.test(premiere.lectures[0] || '') && !(premiere.gestes.includes('poserFleur') && !per)) {
          const sans = voie.geste(premiere, { dit, per, sorte: laSorte(dit) || '' });
          if (sans && !voie.estQuestion(dit)) { const v = sur(sans); if (v) { finir(sans[0], v); return; } }
          // à l'écran, « lesquelles… ? » : elle choisit parmi celles qu'on voit (plus bas)
          if (!sans && /^(?:voler|rassembler|relier|bouquet|avancer|reculer|effacer|ouvrir|plier)$/.test(g0)) {
            trouvaille = await trouverPour(dit, premiere, per);
            // « pis c'était quoi la solution » : de ce dont on parlait à l'instant
            if (avant && dit.split(/\s+/).length <= 9 && trouvaille && (!trouvaille.cartes.length || trouvaille.loin)) {
              const flora = [...mem.tours].reverse().find(t => t.role === 'assistant')?.content || '', r = await trouverPour(avant, premiere, piece('dates') ? periodeDans(flora, quand) : null, { seule: true });
              if (r?.choisies?.length) trouvaille = { ...r, mots: trouvaille.mots };
            }
            if (trouvaille && !trouvaille.cartes.length) { finir('Je ne trouve rien là-dessus dans ta carte. Tu te souviens d\'un autre mot, ou d\'à peu près quand c\'était ?', null); return; }
            const cartes = trouvaille?.choisies?.length ? trouvaille.cartes.filter(c => trouvaille.choisies.includes(c.id)) : trouvaille && voie.plusieurs(premiere, dit) && trouvaille.comment === 'exact' ? trouvaille.cartes : [];
            const cherchee = cartes.length === 1 && g0 === 'voler' && piece('sures') ? cartes[0] : null, elle = cherchee && voie.geste(premiere, { dit, per, cartes, loin: trouvaille.loin });
            // « où est… ? » : c'est la carte qu'elle veut
            if (cherchee && sures.demandeLaCarte(dit)) { const v = sur(elle); if (v) { finir(elle[0], v); return; } }
            // « ça me vient de quand ? » : la date, puis le chemin
            if (cartes.length === 1 && g0 === 'voler' && piece('sures') && sures.demandeQuand(dit)) { const c = cartes[0]; finir(`« ${court(c.titre, 60)} », c'est ${calculer({ jour: jour(c.t) }, quand).replace(/^calculer : (?:.*?, c'est )?/, '')}`, sur(['', 'voler', { id: c.id }])); return; }
            // « c'était quoi le truc qu'on m'avait donné ? » : la réponse est dans la carte, et une question courte suffit
            if (cherchee && (voie.estQuestion(dit) || drapeaux.has('rappel'))) {
              const l = await lecture(scene, { action: 'lire', args: { id: cherchee.id, ...(trouvaille.comment === 'exact' ? { mots: trouvaille.mots } : {}) } }, { maintenant: quand }), tient = String(l.pourIA || '').slice(0, 3600);
              let rep = '';
              try { rep = tient && nettoyer(extraire(await demanderCourt(sures.questionLecture(tient, dit))).texte, new Set([String(cherchee.id)])); } catch (_) { rep = ''; }
              const bonne = sures.reponseLue(rep, dit), v = sur(['', 'voler', { id: cherchee.id }]);
              if (bonne) { finir(`${bonne}\nC'est dans « ${court(cherchee.titre, 60)} » (${enMots(cherchee.t)}).`, v); return; }
              let dedans = ''; try { dedans = sures.citation(await scene.lire(cherchee.id)); } catch (_) { /* le titre suffira */ }
              if (rep && v) { finir(dedans && !trouvaille.loin ? `Dans « ${court(cherchee.titre, 60)} » (${enMots(cherchee.t)}) : « ${dedans} » Je t'y emmène ?` : elle[0].replace(/^C'est/, 'La réponse n\'y est pas telle quelle, mais regarde'), v); return; }
            }
            if (cartes.length && !(g0 === 'voler' && voie.estQuestion(dit))) { const g = voie.geste(premiere, { dit, per, cartes, loin: trouvaille.loin }), v = sur(g); if (v) { finir(g[0], v); return; } }
          }
        }
        // « reste combien de jours avant… », « combien de temps entre… » : la carte donne la date, Florilège compte
        if (premiere?.lectures[0] === 'calculer' && !per && !/\d/.test(dit)) {
          // « avant la piqûre du chien » : une chose qui s'en vient, si la phrase attend
          const attend = / (?:reste|dodos|dans combien|d ici|avant) /.test(` ${apprend.plat(dit)} `) && scene.periode?.({ debut: quand, fin: 9e12, max: 12 });
          trouvaille = await trouverPour(dit, premiere, null, attend?.n ? { entre: [quand, 9e12], parmi: attend.cartes } : {});
          const l2 = trouvaille?.choisies?.length ? trouvaille.cartes.filter(c => trouvaille.choisies.includes(c.id)).sort((a, b) => a.t - b.t) : [];
          const nom = c => `« ${court(c.titre, 60)} »`, ditCalcul = a => calculer(a, quand).replace(/^calculer : (?:.*?, c'est )?/, '');
          if (l2.length === 2) { finir(`Entre ${nom(l2[0])} et ${nom(l2[1])} : ${ditCalcul({ de: jour(l2[0].t), a: jour(l2[1].t) })}`, null); return; }
          if (l2.length === 1) { finir(`${nom(l2[0])}, c'est ${ditCalcul({ jour: jour(l2[0].t) })}`, sur(['', 'voler', { id: l2[0].id }])); return; }
        }
      }
    }

    // ── la carte n'est pas ouverte ici, et c'est un geste dans la carte qu'elle demande : le dire, sans l'IA ──
    if (!scene && dit && !entretien && !enReponse && !correction && piece('vrai')) {
      const x = wiki.choisir(toutes, { message: dit, drapeaux: new Set(per ? ['periode'] : []), max: 1, budget: 5000 }).find(x => !x.page.toujours && !x.repli);
      if (x && x.score >= SUR && x.page.gestes.length && x.page.gestes[0] !== 'voler' && !x.page.gestes.some(g => SANS_CARTE.has(g))) {
        const t = 'Ta carte n\'est pas ouverte ici. Ouvre Florilège, et redemande-le-moi là.';
        garder('user', memo); garder('assistant', t); mem.pages = []; garderMem();
        garderTrace({ quand, dit: court(dit, 200), pages: [x.page.nom], lectures: [], cartes: 0, appels: 0, taille: 0, ms: Date.now() - debutTour, modele: '' });
        dire(t); changer('repos'); return;
      }
    }

    // ── « comment je fais… » : la fiche du guide, déjà écrite dans la voix de Flora ──
    if (dit && !entretien && !enReponse && !correction && piece('fiches') && pages.find(x => !x.toujours)?.lectures[0] === 'guide' && !pages.find(x => !x.toujours).gestes.length && !SAVOIR_FAIRE.test(apprend.plat(dit)) && DEMANDE.test(` ${apprend.plat(dit)} ${/\?\s*$/.test(dit) ? '? ' : ''}`)) {
      const f = await ficheDuGuide(p, dit);
      if (f) {
        emettre('flora:message', { id: nouvelId('fl'), de: 'note', systeme: true, texte: `Je relis mon guide : « ${f.titre} ».`, quand: maintenant() });
        garder('user', memo); garder('assistant', `(mon guide, « ${f.titre} ») ${court(f.texte, 600)}`); mem.pages = cles; garderMem();
        garderTrace({ quand, dit: court(dit, 200), pages: pages.map(x => x.nom), aiguille, lectures: [{ action: 'guide', args: { mots: f.titre }, avance: true }], cartes: 0, appels: 1, taille: f.texte.length, ms: Date.now() - debutTour, modele: p.nom });
        dire(f.texte); changer('repos');
        return;
      }
    }

    // ── chercher d'avance : ce qu'elle demande est souvent dans ses mots ──
    let aLecran = [];
    const lireLa = async (a, trouvees) => {
      const r = await lecture(scene, a, { lireGuide, lireWiki: async nom => wiki.pourIA(toutes, nom), elargir: piece('elargir'), autresMots: m => apprend.autresMots(appris(), m), propres: nomsPropres(dit), trouvees, maintenant: quand });
      if (a.action === 'chercher') essais.push({ mots: a.args.mots, n: (r.cartes || []).length, comment: r.comment, ids: (r.cartes || []).map(c => c.id) });
      nommees.push(...(r.cartes || []));
      if (r.note) emettre('flora:message', { id: nouvelId('fl'), de: 'note', systeme: true, texte: r.note, quand: maintenant() });
      return r;
    };
    let davance = null;
    if (dit && !entretien && !enReponse && !correction && premiere && piece('avance')) {
      const mots = motsDAvance(dit, { ignorer: `${per?.mots || ''} ${wiki.motsDeTournure(pages, dit)}` }), m = mots.join(' '), L = premiere.lectures;
      // « cette conversation », « ce moment-là » : la carte qu'elle fixe, si elle ne nomme rien d'autre
      const ceci = CECI.test(` ${apprend.plat(dit)} `), celle = scene && regard?.fixee && (!mots.length || ceci) ? regard.fixee : null;
      // « traduis-le », « résume ça » : c'est la page qu'elle lit, il n'y a rien à chercher ailleurs
      const surSaPage = pageVue?.texte && premiere.quand?.some(l => l.some(c => c.drapeau === 'page'));
      const a = L[0] === 'guide' ? { action: 'guide', args: { mots: m || dit } }
        : !scene ? null
        : L.includes('periode') && per ? { action: 'periode', args: { debut: per.debut, fin: per.fin } }
        : L[0] === 'compter' && m ? { action: 'compter', args: { mots: m } }
        : ['lire', 'ailleurs', 'relies'].includes(L[0]) && celle ? { action: L[0], args: { id: celle } }
        : L.includes('lire') && celle && ceci ? { action: 'lire', args: { id: celle } }
        : L[0] === 'echos' && celle && !m ? { action: 'echos', args: { id: celle } }
        : L[0] === 'echos' && m ? { action: 'echos', args: { texte: m } }
        : surSaPage ? null
        : pages.some(x => x.avance) && m ? { action: 'chercher', args: { mots: m } }
        : pages.some(x => x.avance) && per ? lirePeriode(per, laSorte(dit), scene, quand) : null;
      if (a) {
        // une petite IA : d'autres mots s'il le faut, et la bonne carte choisie d'un chiffre
        if (a.action === 'chercher' && local && !trouvaille && premiere.gestes[0] !== 'montrer' && (piece('autrement') || piece('choisir'))) trouvaille = await trouverPour(dit, premiere, per);
        let t = a.action === 'chercher' && trouvaille ? trouvaille : a.action === 'chercher' && piece('elargir') ? chercherMieux(scene, m, { autres: apprend.autresMots(sait, m), propres: nomsPropres(dit), max: local ? 8 : 12 }) : undefined;
        // « lesquelles, à l'écran ? » : seulement parmi celles qu'elle voit
        if (a.action === 'chercher' && premiere.gestes[0] === 'montrer' && regard?.visibles?.length) {
          const la = new Set(regard.visibles.map(c => String(c.id))), l = chercherMieux(scene, m, { autres: apprend.autresMots(sait, m), max: 400 });
          const ici = l.cartes.filter(c => la.has(String(c.id)));
          if (ici.length) { t = { ...l, cartes: ici }; aLecran = ici.map(c => c.id); }
        }
        if (t?.cartes && !t.choisies?.length) t = { ...t, cartes: preferer(t.cartes, dit) };
        davance = { a, r: await lireLa(a, t) };
        // « c'est quoi, déjà, la cuisson… ? » : la réponse est dans la carte, pas dans son titre
        const elue = trouvaille?.choisies?.length ? davance.r.cartes?.[0] : null, x = a.action === 'chercher' && (elue || (premiere.lectures.includes('lire') && QUESTION.test(` ${apprend.plat(dit)} `) && preferer(davance.r.cartes || [], dit)[0]));
        if (x) {
          // ses mots n'y sont pas forcément : la carte choisie se lit du début, et la suivante un peu
          const b = { action: 'lire', args: { id: x.id, ...(elue && trouvaille.comment !== 'exact' ? {} : { mots: m }) } }, l = await lireLa(b), n = local ? 1500 : 4000;
          const y = elue && davance.r.cartes.find(c => c.id !== x.id && c.type === 'conversation'), l2 = y && x.type !== 'conversation' ? await lireLa({ action: 'lire', args: { id: y.id } }) : null;
          lectures.push({ action: a.action, args: a.args, avance: true });
          if (l.cartes?.length) davance = { a: b, r: { ...l, pourIA: `${davance.r.pourIA}\n\n${elue ? trouvaille.loin ? 'La plus proche, sans tous ses mots (si ce n\'est pas de cela qu\'elle parle, dis que tu ne trouves pas)' : 'Celle dont elle parle sûrement' : 'Dans la première qui convient'} :\n${l.pourIA.slice(0, n)}${l2 ? `\n\nPeut-être aussi :\n${l2.pourIA.slice(0, 1100)}` : ''}`, memoire: davance.r.memoire + ' ' + l.memoire, cartes: davance.r.cartes } };
        }
      }
      if (davance) lectures.push({ action: davance.a.action, args: davance.a.args, avance: true });
    }

    // ── les messages ──
    // Un seul message système, en tête : certains fournisseurs ignorent ou refusent les
    // messages système placés plus loin. Le contexte du moment (scène, page vue, extraits)
    // voyage donc avec la demande, dans le dernier message de la personne.
    const ceQuElleSait = !entretien && dit ? apprend.pourIA(sait, dit, { faits: piece('memoire'), exemples: piece('exemples'), lecons: piece('lecons'), budget: local ? 600 : 1800 }) : '';
    const messages = [{ role: 'system', content: consigne({
      carte: !!scene, pages, lu: !davance ? '' : davance.r.rien || !davance.r.cartes?.length && davance.a.action !== 'guide' ? 'rien' : 'trouvé', pieces: piece, sans: new Set([!piece('missions') && 'mission', !piece('filles') && 'fille', !piece('veilles') && 'veille'].filter(Boolean)),
      sommaire: !entretien && piece('sommaire') ? wiki.sommaire(toutes, pages) : [], plus: ceQuElleSait, resume: mem.resume,
    }) + (entretien ? consignesEntrevue(entrevue) : '') }];
    messages.push(...mem.tours.slice(local ? -TOURS_LOCAL : -TOURS_MAX));
    const vu = contexte(scene, quand, posee, local ? { max: 1900, visiblesMax: 12 } : {});
    const joint = [vu.texte];
    if (per) joint.push(`Dans ce qu'elle dit, « ${per.mots} » : du ${jour(per.debut)} au ${jour(per.fin)}.`);
    if (parlees.length && !davance?.r.cartes?.length) joint.push('Les cartes dont vous venez de parler, dans l\'ordre (« la première », « la deuxième »…) :\n' + parlees.map((c, k) => `${k + 1}. ${ligneCarte(c)}`).join('\n'));
    if (davance) joint.push((davance.a.action === 'guide' ? 'Florilège a ouvert ton guide pour toi :\n' : 'Florilège a déjà regardé dans sa carte pour toi :\n') + davance.r.pourIA + (davance.r.cartes?.length || davance.a.action === 'guide' ? '\nRéponds avec cela ; ne cherche de nouveau que si la réponse n\'y est pas.' : ''));
    let joints = '';
    if (pageVue) {
      const e = pageVue;
      joint.push(`La page que la personne regardait sur son téléphone${e.app ? ' (' + e.app + ')' : ''}, que tu as sous les yeux :\n`
        + (e.titre ? `Titre : ${e.titre}\n` : '') + (e.url ? `Adresse : ${e.url}\n` : '')
        + (e.texte ? `Texte :\n${String(e.texte).slice(0, ECRAN_MAX)}` : '')
        + (e.texte ? `\n(Quand la personne parle de « la page » ou de « l'article », c'est ce texte. Ne lui demande jamais de le copier.)` : ''));
      joints = e.texte ? `la page${e.titre ? ' « ' + court(e.titre, 50) + ' »' : ''} (${Math.min(String(e.texte).length, ECRAN_MAX).toLocaleString('fr-CA')} caractères)` : 'l\'adresse de la page';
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
    const vus = [joints, nEx ? nEx + (nEx > 1 ? ' extraits' : ' extrait') : ''].filter(Boolean);
    if (vus.length) emettre('flora:message', { id: nouvelId('fj'), de: 'note', systeme: true, texte: 'Joint : ' + vus.join(' · '), quand: maintenant() });
    messages.push({ role: 'user', content: '[Ce que Florilège te joint, la personne ne l\'a pas écrit]\n'
      + joint.filter(Boolean).join('\n\n') + '\n\n[Message de la personne]\n' + demande });

    // ── lire une réponse ──
    const connues = () => [...nommees, ...parlees, ...vu.cartes];
    const lire = r => {
      // pendant l'entrevue, ses deux actions passent avant celles de l'espace
      const e = entretien ? lireEntrevue(r) : null;
      if (e) return e;
      const l = lireReponse(r, scene, { maintenant: quand, connues: connues(), unSeul: !piece('enchainer'), ...defauts });
      if (!scene) {   // pas d'espace : son guide, garder une fleur (la bulle la pose elle-même, flora.js), retenir
        const permis = a => SANS_CARTE.has(a.action);
        if (l.erreur || !l.action) return { texte: l.texte };
        const a = l.action.action === 'enchainer' ? l.action.args.etapes.find(permis) : l.action;
        if (!a || !permis(a)) return { texte: l.texte };
        if (a.action !== 'poserFleur') return { texte: l.texte, action: a };
        const args = { ...a.args }; delete args.pres;
        return { texte: l.texte, action: { ...a, args } };
      }
      return l.action ? { ...l, action: recaler(l.action, per, dit, scene, quand) } : l;
    };

    // ── demander, regarder, reprendre ──
    const echange = [], trace = { appels: 0, taille: messages.reduce((n, m) => n + m.content.length, 0) };
    const demander = () => { trace.appels++; return p.envoyer([...messages, ...echange], trace); };
    const redire = (rep, quoi) => echange.push({ role: 'assistant', content: rep || '…' }, { role: 'user', content: '(Florilège) ' + quoi });
    // la même recherche, dite à peine autrement, est la même
    const cleLecture = x => x.args.mots || x.args.texte ? `${x.action} ${apprend.racines(x.args.mots || x.args.texte).sort().join(' ')}` : ligneAction(x);
    const faites = new Set(lectures.map(cleLecture)), memoLectures = davance ? [{ ligne: ligneAction(davance.a), memoire: davance.r.memoire }] : [];
    let lu = null, dernierTexte = '', erreurs = 0, corrections = 0, lues = 0;
    for (;;) {
      let rep;
      try { rep = await demander(); }
      catch (e) {
        if (trace.appels > 1 && lues === 0) { lu = { texte: dernierTexte }; break; }   // une reprise coupée : la première réponse suffit
        changer('erreur'); dire(e?.message || 'Je n\'arrive pas à joindre l\'IA.');
        if (trace.appels > 1) lu = { texte: '' }; else return;
        break;
      }
      // les extraits sont partis : on les retire de la liste et on garde leur texte avec la demande
      if (trace.appels === 1 && extraits.length) {
        try { stockage?.setItem(CLES.extraits, JSON.stringify([])); } catch (_) { /* rien */ }
        emettre('flora:extraits-partis', { ids: extraits.map(e => e.id) });
        memo = memo + '\n\n' + blocExtraits;
      }
      lu = lire(rep);
      // après une reprise, une petite IA ne redonne souvent que la fin : on garde ce qu'elle avait dit de mieux
      if (erreurs && !lu.erreur && !lu.action?.lecture && dernierTexte.length > lu.texte.length * 1.6 + 20 && !annonceGeste(dernierTexte)) lu = { ...lu, texte: dernierTexte };
      if (lu.texte) dernierTexte = lu.texte;
      // un geste mal écrit : une seule seconde chance, en disant l'erreur à l'IA
      if (lu.erreur) {
        if (piece('chance') && !erreurs++) { redire(rep, `Ta ligne ACTION n'a pas pu être lue : ${lu.erreur}. Redonne ta réponse, avec au plus une ligne ACTION correcte, ou sans ligne ACTION.`); continue; }
        lu = { texte: lu.texte || dernierTexte }; break;
      }
      // la fleur redit la commande au lieu de ce qu'elle demandait d'écrire : écrire est alors
      // demandé à part, avec le texte seul sous les yeux (une petite IA ne fait bien qu'une chose)
      const vide = dit && !corrections && piece('vrai') && [lu.action, ...(lu.action?.args.etapes || [])].find(e => e?.action === 'poserFleur' && (RECOPIE.test(e.args.texte) || recopie(e.args.texte, dit)));
      if (vide) {
        corrections++;
        const source = [...davance ? [davance.r.pourIA] : [], ...memoLectures.map(x => x.pourIA).filter(Boolean)].reverse().find(t => /^lire : /m.test(t)) || (pageVue?.texte ? String(pageVue.texte) : '') || [...mem.tours].reverse().find(t => t.role === 'assistant' && t.content.length > 120)?.content || '';
        let ecrit = '';
        if (source) try { trace.appels++; ecrit = nettoyer(extraire(await p.envoyer([{ role: 'user', content: `Texte :\n${source.slice(0, local ? 5000 : 20000)}\n\nOn te demande : « ${dit} »\n\nÉcris seulement ce qu'il faut garder, tiré de ce texte. Pas de titre, pas de phrase d'introduction. Une ligne par chose, s'il y en a plusieurs.` }], trace)).texte, new Set()); } catch (_) { /* on reprend autrement */ }
        ecrit = ecrit.split('\n').map(l => l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim()).filter(l => l && !/^CHOIX\b/.test(l)).join('\n');
        if (ecrit && !recopie(ecrit, dit)) { lu = { ...lu, action: { ...vide, args: { ...vide.args, texte: ecrit }, resume: `Poser une fleur : « ${court(ecrit, 80)} »` } }; break; }
        redire(rep, 'Tu as recopié sa demande dans "texte". Écris-y ce qu\'elle veut garder : les choses elles-mêmes, tirées de ce que tu as lu, une par ligne si elle le demande.'); continue;
      }
      // une lecture : faite aussitôt, rendue à l'IA, qui reprend (trois au plus)
      if (lu.action?.lecture && (scene || SANS_CARTE.has(lu.action.action))) {
        const ligne = ligneAction(lu.action), cle = cleLecture(lu.action);
        if (lues >= LECTURES_MAX) { lu = { texte: '' }; break; }
        // déjà faite, et la réponse est là quand même : on la garde, sans redemander
        if (faites.has(cle) && nommeesDans(lu.texte, nommees).length) lu = { texte: lu.texte };
        else if (++lues && faites.has(cle)) { redire(rep, 'Tu viens de le faire : le résultat est plus haut. Réponds maintenant à la personne avec ce que tu as.'); continue; }
        else {
          faites.add(cle);
          const r = await lireLa(lu.action);
          lectures.push({ action: lu.action.action, args: lu.action.args });
          memoLectures.push({ ligne, memoire: r.memoire, pourIA: r.pourIA });
          redire([lu.texte, ligne].filter(Boolean).join('\n'), r.pourIA + (lues >= LECTURES_MAX ? '\nC\'était ta dernière recherche : réponds maintenant à la personne avec ce que tu as.' : ''));
          changer('reflechit');
          continue;
        }
      }
      if (!lu.action && !entretien && scene && piece('vrai')) { const c = completer(lu.texte, connues(), scene, quand); if (c) lu = { texte: lu.texte, action: c }; }
      // Flora dit vrai : un geste annoncé sans avoir été lancé (Perig, 22 déc. : « elle a dit qu'elle
      // le faisait mais elle ne l'a pas fait »). Reprise une fois ; sinon, elle dit que rien n'a bougé.
      // (Son guide dit « je descends vers elle » pour expliquer : après l'avoir lu, on ne juge pas.)
      const aLuLeGuide = lectures.some(x => x.action === 'guide');
      if (!entretien && !aLuLeGuide && scene && !lu.action && !erreurs && !corrections && piece('vrai')) {
        if (annonceGeste(lu.texte)) { corrections++; redire(rep, 'Rien n\'a bougé : tu annonces un geste, sans ligne ACTION. Redonne ta réponse avec la ligne ACTION qui le fait, ou dis simplement que tu ne sais pas le faire.'); continue; }
        if (offreGeste(lu.texte)) { corrections++; redire(rep, 'Tu proposes un geste sans sa ligne ACTION : elle ne pourra pas l\'accepter. Redonne ta réponse avec, à la fin, la ligne ACTION de ce geste.'); continue; }
      }
      break;
    }
    if (!entretien && !lu.action && annonceGeste(lu.texte) && !lectures.some(x => x.action === 'guide'))
      lu = { texte: lu.texte + '\n\n' + (scene ? 'En fait, rien n\'a bougé : je n\'ai pas su le faire.'
        : 'En fait, rien n\'a bougé : ta carte n\'est pas ouverte ici. Ouvre Florilège et redemande-le-moi.') };

    // se relire contre ce qu'elle a lu (une pièce endormie : deux fois plus lent)
    if (piece('relire') && lectures.length && lu.texte && etat !== 'erreur') {
      try {
        const rep = await p.envoyer([...messages, ...echange, { role: 'assistant', content: lu.texte }, { role: 'user', content: '(Florilège) Relis ta réponse contre ce que tu as lu. Redonne-la en retirant ou en corrigeant ce qui n\'y est pas ; si tout y est, redonne-la telle quelle. Sans ligne ACTION.' }], trace);
        const t = extraire(rep).texte; if (t) lu = { ...lu, texte: t };
      } catch (_) { /* la première suffit */ }
    }

    // ── répondre ──
    if (lu.action && dit && !entretien && !enReponse && piece('vrai')) {
      // carte fermée : ce qu'elle voulait, si la carte était là
      const voulue = scene ? null : wiki.choisir(toutes, { message: dit, drapeaux: new Set([per && 'periode', pageVue?.texte && 'page'].filter(Boolean)), max: 1, budget: 5000 }).find(x => !x.page.toujours && !x.repli)?.page || toutes.find(x => x.nom === aiguille) || null;
      const permis = piece('tenir') && toutes.length ? wiki.gestesPour(toutes, { message: dit, drapeaux, choisies: pages }) : null;
      if (permis && (!premiere?.gestes.length || REGARDER.includes(premiere.gestes[0]))) for (const g of REGARDER) if (permis.size) permis.add(g);
      const a = accorder(lu.action, { dit, page: premiere, voulue, permis, aLecran, scene, maintenant: quand });
      // le geste tombe : ce que Flora en disait tombe aussi
      if (!a) lu = { texte: !scene && voulue?.gestes.length ? 'Ta carte n\'est pas ouverte ici. Ouvre Florilège, et redemande-le-moi là.' : sansGeste(lu.texte) };
      else if (a && a !== lu.action) lu = { texte: a.action === lu.action.action || lu.action.action === 'enchainer' ? lu.texte : sansGeste(lu.texte), action: a };
    }
    const ids = new Set(connues().map(c => String(c.id)));
    let texte = nettoyer(lu.texte, ids);
    if (sures.autreEcriture(texte, dit)) texte = '';   // une petite IA qui part en japonais n'a rien dit
    // un texte à copier tel quel : l'annonce qui le précède (« Voici la consigne : ») n'en fait pas partie
    if (premiere?.nu) texte = texte.replace(/^(?:voici|voilà|bien sûr|d'accord|avec plaisir|bonjour[ .!]+je peux)\b[^\n.:!]{0,160}[:.!]\s+(?=\S)/i, '').trim();
    // une page qui n'attend que des mots, et rien n'est venu : la demande seule, sans rien autour
    if (!reponses(texte).texte && !lu.action && etat !== 'erreur' && dit && !entretien && premiere && !premiere.gestes.length && premiere.lectures[0] !== 'guide' && piece('vrai')) {
      const su = [davance?.r.cartes?.length && davance.r.pourIA, pageVue?.texte].filter(Boolean).join('\n\n').slice(0, local ? 5000 : 20000);
      try { trace.appels++; texte = nettoyer(extraire(await p.envoyer([{ role: 'user', content: `${su ? `Ce qu'on sait déjà :\n${su}\n\n` : ''}${dit}\n\n(Réponds en français, directement, sans annonce.)` }], trace)).texte, ids); } catch (_) { /* la réponse par défaut */ }
      if (recopie(texte, dit)) texte = '';
    }
    if (!reponses(texte).texte && !lu.action && etat !== 'erreur') ({ texte, action: lu.action } = aDefaut(nommees, essais, { page: premiere, per, dit, scene, loin: !!trouvaille?.loin, maintenant: quand }));
    // dire « l'espace est maintenant vert » sans rien pouvoir y faire serait mentir
    if (dit && !entretien && !lu.action && piece('vrai') && texte && !NE_PEUT.test(texte) && /^ce que tu ne sais pas faire$/i.test(premiere?.nom || '')) texte = local ? 'Ça, je ne peux pas le faire : je ne sors pas de ta carte, et je ne change pas ses couleurs.' : texte;
    // l'IA l'emmène ailleurs que sur la carte choisie : la choisie l'emporte
    if (trouvaille?.choisies?.length === 1 && lu.action?.action === 'voler' && lu.action.args.id !== trouvaille.choisies[0]) { const v = verifier('voler', { id: trouvaille.choisies[0] }, scene, { maintenant: quand }); if (!v.erreur) lu = { ...lu, action: v }; }
    // la page ouverte sert à faire quelque chose, et l'IA ne l'a pas proposé : c'est cela qu'elle attend
    if (!NE_PEUT.test(texte) && scene && dit && !entretien && !enReponse && !lu.action && etat !== 'erreur' && piece('tenir') && premiere?.gestes.length && premiere.gestes[0] !== 'voler' && !texte.trim().endsWith('?')) {
      const d = aDefaut(nommees, essais, { page: premiere, per, dit, scene, loin: !!trouvaille?.loin, maintenant: quand });
      if (d.action && (d.action.action === premiere.gestes[0] || !nommeesDans(texte, nommees).length)) { texte = d.texte; lu = { ...lu, action: d.action }; }
    }
    // la réponse nomme ce qu'elle a trouvé sans offrir d'y aller : le geste de la page l'accompagne
    if (scene && !entretien && !lu.action && etat !== 'erreur' && piece('vrai') && /^(?:voler|rassembler|montrer)$/.test(premiere?.gestes[0] || '') && !texte.trim().endsWith('?')) {
      const l0 = nommeesDans(lu.texte, nommees).slice(0, 12), l = l0.length || !trouvaille?.choisies?.length || NE_PEUT.test(lu.texte) ? l0 : nommees.filter(c => c.id === trouvaille.choisies[0]).slice(0, 1), v = l.length && verifier(...(premiere.gestes[0] === 'montrer' ? ['montrer', { ids: aLecran.length ? aLecran.slice(0, 12) : l.map(c => c.id) }] : l.length === 1 ? ['voler', { id: l[0].id }] : ['rassembler', { ids: l.map(c => c.id) }]), scene, { maintenant: quand });
      if (v && !v.erreur) lu = { ...lu, action: v };
    }
    garder('user', memo);
    for (const x of memoLectures) { garder('assistant', x.ligne); garder('user', '(Florilège) ' + x.memoire); }
    garder('assistant', [texte, lu.action && ligneAction(lu.action)].filter(Boolean).join('\n') || '…');
    mem.pages = cles; retenirParlees(texte, nommees);
    garderTrace({ quand, dit: court(dit, 200), pages: pages.map(x => x.nom), aiguille, appris: ceQuElleSait, avance: davance ? davance.r.memoire : '', lectures, cartes: vu.cartes.length, parlees: parlees.length, resume: !!mem.resume, page: !!pageVue, ...trace, ms: Date.now() - debutTour, modele: trace.modele || p.nom });
    if (dit) { mem.depuis = [...(mem.depuis || []), court(dit, 600)].slice(-20); garderMem(); }

    const libre = lu.action && scene && piece('confiance') && confiance.libre(confiance.lire(stockage), lu.action);
    if (libre) texte = texte.replace(/(?:^|(?<=[.!?…»]\s|\n))[^.!?\n]*\?\s*$/, '').trim();   // « Je t'y emmène ? » : elle a déjà dit oui
    // une question sans action : ses réponses se touchent (flora-cerveau-actions.js)
    if (lu.action || entretien) { const t = reponses(texte).texte; if (t) dire(t); }
    else { const r = reponses(texte); if (r.texte || r.reponses.length) dire(r.texte, r.reponses); }
    if (dit && piece('flair') && lu.action?.action !== 'retenir') for (const f of apprend.flairer(dit, appris())) emettre('flora:a-retenir', f);
    if (!lu.action) { if (etat !== 'erreur') changer('repos'); return; }
    proposer(lu.action, { dit, correction, pages: cles, lectures: lectures.map(x => x.action), essais, libre });
  }

  // Une action, à accepter ; ou faite aussitôt, si la personne l'a permis pour ce geste.
  function proposer(a, { libre = false, ...d } = {}) {
    const id = nouvelId('fp');
    attente.set(id, { ...a, ...d }); derniere = id;
    const vue = a.action === 'enchainer' && a.args.etapes.some(e => !DU_HARNAIS.has(e.action) && e.action !== 'poserFleur');
    emettre('flora:proposition', { id, action: a.action, args: a.args, resume: a.resume, ...(a.lecture ? { lecture: true } : {}), ...(vue ? { vue } : {}), ...(libre ? { libre } : {}) });
    changer('propose');
    if (libre) emettre('flora:reponse', { id, choix: 'accepte', libre: true });
  }

  // La dernière page que la personne regardait : en mémoire, gardée par une autre fenêtre, ou
  // posée dans le fil (une fenêtre d'une version plus ancienne a pu la recevoir)
  function joindreEcran() {
    try { const g = JSON.parse(stockage?.getItem(CLE_ECRAN) || 'null'); if (g && (!ecran || g.quand > ecran.quand)) ecran = g; } catch (_) { /* rien */ }
    try {
      const fil = JSON.parse(stockage?.getItem(CLE_FIL) || '[]');
      const pg = Array.isArray(fil) ? [...fil].reverse().find(x => x && x.de === 'page' && x.texte) : null;
      if (pg && pg.quand && (!ecran || pg.quand > ecran.quand + 5000)) ecran = { texte: pg.texte, titre: pg.titre, app: pg.app, quand: pg.quand };
    } catch (_) { /* rien */ }
  }

  // Les cartes dont on parle : celles que Flora vient de nommer, dans l'ordre où elle les dit,
  // puis les autres qu'elle a trouvées. Un tour sans carte garde les précédentes.
  // la mémoire n'en a pas gardé (une ancienne conversation) : les titres entre guillemets de son dernier message
  function dernieresDites(scene) {
    const t = [...mem.tours].reverse().find(x => x.role === 'assistant')?.content || '', l = [];
    if (scene?.chercher) for (const m of t.matchAll(/«\s*([^»]{4,90}?)\s*…?\s*»/g)) { const c = (scene.chercher(m[1]) || []).find(x => apprend.plat(x.titre).startsWith(apprend.plat(m[1]).slice(0, 30))); if (c && !l.some(x => x.id === c.id)) l.push({ id: c.id, type: c.type, t: c.t, titre: court(c.titre, 80) }); }
    return l.slice(0, PARLEES_MAX);
  }
  function retenirParlees(texte, nommees) {
    if (!nommees.length) return;
    const p = apprend.plat(texte), uniques = [...new Map(nommees.map(c => [c.id, c])).values()];
    const place = c => { const t = apprend.plat(c.titre).slice(0, 40), k = t ? p.indexOf(t) : -1; return k < 0 ? 1e9 : k; };
    mem.parlees = uniques.map((c, k) => ({ c, k, p: place(c) })).sort((a, b) => a.p - b.p || a.k - b.k).slice(0, PARLEES_MAX).map(({ c }) => ({ id: c.id, type: c.type, t: c.t, titre: court(c.titre, 80) }));
    garderMem();
  }

  // ── au repos : ce qui peut attendre qu'elle ait fini de parler ──
  let minuteurRepos = 0;
  function remettreRepos() {
    clearTimeout(minuteurRepos);
    minuteurRepos = setTimeout(() => enFile(auRepos), repos);
    minuteurRepos?.unref?.();
  }
  async function auRepos() {
    const p = prise();
    if (!p) return;
    local = !!p.local; choixPieces = lirePieces(stockage);
    // un vrai résumé du début de la conversation, à la place de bouts coupés
    if (piece('resume') && (mem.vieux || []).length >= 6) {
      const vieux = mem.vieux;
      try {
        const r = await p.envoyer([{ role: 'system', content: 'Tu tiens la mémoire d\'une conversation entre une personne et Flora, son assistante. Résume en une dizaine de lignes ce qui servira pour la suite : ce que la personne cherche, ce qu\'elle a décidé, ce qui reste en suspens, les cartes dont on a parlé (avec leurs identifiants). N\'invente rien. Rien d\'autre que le résumé.' },
          { role: 'user', content: (mem.resumeVrai ? 'Résumé jusque-là :\n' + mem.resumeVrai + '\n\nLa suite :\n' : '') + vieux.join('\n') }]);
        const t = extraire(r).texte.slice(0, RESUME_MAX);
        if (t) { mem.resume = mem.resumeVrai = t; mem.vieux = (mem.vieux || []).filter(x => !vieux.includes(x)); garderMem(); }
      } catch (_) { /* une autre fois */ }
    }
    // relire ce qu'elle a dit, et proposer d'en retenir une chose
    if (piece('distiller') && (mem.depuis || []).length >= DISTILLER_TOUS) {
      const siens = mem.depuis; mem.depuis = []; garderMem();
      try {
        const r = await p.envoyer([{ role: 'system', content: 'Voici ce qu\'une personne a écrit à son assistante. Relève les choses durables qu\'elle dit d\'elle-même : ses proches, ses lieux, son travail, ses goûts, la manière dont elle veut qu\'on l\'aide. Avec ses mots à elle, à la première personne, une phrase courte chacune. Ni une demande d\'un jour, ni une supposition. Trois au plus ; souvent, aucune. Réponds seulement par un objet JSON : {"faits": [{"sujet": "ma sœur", "texte": "Ma sœur s\'appelle Léa."}]}, ou {"faits": []}.' },
          { role: 'user', content: siens.map(x => '- ' + x).join('\n') }]);
        for (const f of apprend.filtrerDistille(lireJson(r)?.faits, siens, appris()).slice(0, 1)) emettre('flora:a-retenir', f);
      } catch (_) { /* une autre fois */ }
    }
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

  // ── faire ce qui a été accepté ──
  // l'espace (ou la bulle, pour une fleur) : 'flora:executer', puis on attend 'flora:fait'
  function parLEspace(id, a, args = a.args) {
    return new Promise(fini => {
      const minuteur = setTimeout(() => { if (enCours.delete(id)) fini({ perdue: true }); }, delaiFait);
      enCours.set(id, { minuteur, fini });
      emettre('flora:executer', { id, action: a.action, args });
    });
  }
  // le harnais : retenir, lancer une mission, garder une veille, placer les groupes de l'entrevue
  async function parLeHarnais(a) {
    if (a.action === 'retenir') {
      let r;
      apprendre(m => (r = apprend.ajouterFait(m, { ...a.args, de: 'accepte' }, maintenant())).m);
      return r.fait ? { ok: true, message: r.remplace ? `Je le savais autrement : « ${court(r.remplace.texte, 80)} ». C'est remplacé.` : '' } : { ok: false, message: r.plein ? 'ma mémoire est pleine ; demande-moi ce que j\'ai appris, pour en effacer' : 'rien à retenir' };
    }
    if (a.action === 'mission') return missions.lancer(a.args);
    if (a.action === 'fille') return envoyerFilles(a.args.metier === 'jardin' ? JARDIN : [a.args.metier], a.args);
    if (a.action === 'veille') return ajouterVeille(a.args, { stock: stockage, maintenant: maintenant() });
    return faireEntrevue(a);
  }
  async function faireEntrevue(a) {
    if (a.action !== 'ordonnerGroupes') { emettre('flora:regrouper', { k: a.args.k }); return { ok: true, message: 'Je refais les groupes.' }; }
    const g = await lireGroupes();
    if (!g) throw new Error('les groupes ne sont plus dans le téléphone');
    g.ordre = a.args.ordre;
    for (const x of g.groupes) if (a.args.noms[x.n]) x.nom = a.args.noms[x.n];
    g.quandOrdre = maintenant();
    await ecrireGroupes(g);
    entrevue = { ...entrevue, actif: false, groupes: g.groupes.map(x => ({ n: x.n, nom: x.nom, taille: x.taille, titres: x.titres.slice(0, 3) })) };
    garderEntrevue();
    emettre('flora:groupes', { groupes: g });
    return { ok: true, message: 'Les conversations ont pris leur place en X.' };
  }
  const faireUn = async (id, a) => { try { return DU_HARNAIS.has(a.action) ? await parLeHarnais(a) : await parLEspace(id, a); } catch (e) { return { ok: false, message: e?.message || String(e) }; } };

  async function faire(id, a) {
    changer('agit'); agissent++;
    let r;
    if (a.action === 'enchainer') {   // l'un après l'autre ; le premier qui rate arrête la suite
      const etapes = a.args.etapes;
      let k = 0;
      for (; k < etapes.length; k++) { r = await faireUn(`${id}~${k + 1}`, etapes[k]); if (!r.ok) break; }
      r = k === etapes.length ? { ok: true, message: r.message } : { ok: false, message: `« ${etapes[k].resume} »${r.message ? ', ' + r.message : r.perdue ? ', rien n\'a répondu' : ''}${k ? `. Avant cela, ${k === 1 ? 'le premier geste a été fait' : `${k} gestes ont été faits`}` : ''}` };
    } else r = await faireUn(id, a);
    agissent--;
    if (r.perdue) noter(`Rien n'a répondu pour : ${a.resume}.`);
    else {
      const m = r.message || '';
      if (r.ok) noter(`Fait : ${a.resume.replace(/\n/g, ' ')}.` + (m ? ` ${m}` : ''));
      else { noter(`Échec : ${a.resume.replace(/\n/g, ' ')}.` + (m ? ` ${m}` : '')); dire('Ça n\'a pas marché' + (m ? ` : ${m}` : '.')); }
      // l'espace l'a déjà dit à la bulle ; ce que le harnais fait, il le dit lui-même
      if (a.action === 'enchainer' || DU_HARNAIS.has(a.action)) emettre('flora:fait', { id, ok: !!r.ok, message: m });
      if (r.ok) apprendreDuOui(a);
    }
    if (!agissent) changer(attente.size ? 'propose' : 'repos');
  }

  // ── apprendre de ses oui et de ses non ──
  function apprendreDuOui(a) {
    const gestes = a.action === 'enchainer' ? [] : [a];
    if (a.dit && piece('exemples')) apprendre(m => {
      for (const g of gestes) m = apprend.reussite(m, { dit: a.dit, action: g.action, args: g.args, lectures: [...new Set(a.lectures || [])], pages: a.pages || [] }, maintenant());
      if (a.correction) m = apprend.corrige(m, { dit: a.dit, action: a.action });
      // rien avec ses mots, trouvé avec d'autres, et c'était bien ça : ces mots se valent
      const vus = new Set([].concat(a.args.ids || a.args.id || []).map(String)), e = a.essais || [];
      const bon = [...e].reverse().find(x => x.n && x.comment !== 'separes' && x.ids.some(i => vus.has(String(i)))), vide = bon && e.slice(0, e.indexOf(bon)).find(x => !x.n || x.comment === 'separes');
      if (bon && vide && bon.mots.split(/\s+/).length <= 3 && vide.mots.split(/\s+/).length <= 3) m = apprend.ajouterMots(m, vide.mots, bon.mots, {}, maintenant());
      return m;
    });
    if (piece('confiance') && !a.libre && !DU_HARNAIS.has(a.action)) {
      const c = confiance.noter(confiance.lire(stockage), a.action, true);
      confiance.garder(c, stockage);
      if (confiance.aProposer(c, a.action, maintenant())) emettre('flora:confiance', { geste: a.action, fois: c.gestes[a.action].suite });
    }
  }
  function apprendreDuNon(a, correction = '') {
    if (a.dit && piece('lecons')) apprendre(m => apprend.refus(m, { dit: a.dit, action: a.action, resume: a.resume, correction }, maintenant()));
    const c = confiance.lire(stockage);
    if (c.gestes[a.action]) confiance.garder(confiance.noter(c, a.action, false), stockage);
  }

  // ── les missions : leurs pas passent dans la même file que la conversation, un à la fois ──
  const missions = creerMissions({ stockage, prise, laScene, emettre, maintenant, enFile, autresMots: m => apprend.autresMots(appris(), m) });

  // ── les filles : de même, un pas à la fois, et seulement quand la personne a fini de parler ──
  let dernierDit = 0;
  const dormir = ms => new Promise(r => { setTimeout(r, ms)?.unref?.(); });
  const auCalme = async () => { for (let d; calme && (d = calme - (Date.now() - dernierDit)) > 0;) await dormir(Math.min(d, 2000)); };
  const filles = creerFilles({ stockage, prise, laScene, emettre, maintenant, enFile, auCalme });
  function envoyerFilles(metiers, { sujet, debut, fin } = {}) {
    const l = metiers.map(metier => filles.envoyer({ metier, sujet, debut, fin })), rate = l.find(r => !r.ok);
    return rate && l.every(r => !r.ok) ? rate : { ok: true, message: l.length > 1 ? 'Elles sont parties. Tu peux continuer à me parler.' : l[0].message };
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
      dernierDit = Date.now(); remettreRepos();
      // « oui », « vas-y », écrit plutôt que touché : c'est la réponse à ce qu'elle vient de proposer
      const mot = apprend.plat(texte);
      if (derniere && attente.has(derniere) && OUI.test(mot)) { emettre('flora:repondue', { id: derniere, choix: 'accepte' }); emettre('flora:reponse', { id: derniere, choix: 'accepte' }); return; }
      if (derniere && attente.has(derniere) && NON.test(mot)) { emettre('flora:repondue', { id: derniere, choix: 'refuse' }); emettre('flora:reponse', { id: derniere, choix: 'refuse' }); return; }
      derniere = null;
      changer('ecoute');
      const defauts = posee?.type === 'lieu' ? { t: posee.t } : posee?.type === 'spica' ? { pres: posee.id } : {};
      enFile(() => tour(String(texte), String(texte), defauts, { dit: String(texte) }));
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
    // ce que la personne a demandé en toutes lettres, sans passer par l'IA (flora-savoir.js) :
    // proposé comme le reste ; accepte : elle vient déjà de dire oui (une veille)
    ecouter('flora:proposer', ({ action, args, dit = '', accepte = false } = {}) => {
      const v = verifier(action, { ...args, ...(Number.isFinite(args?.debut) ? { debut: jour(args.debut), fin: jour(args.fin) } : {}) }, laScene(), { maintenant: maintenant() });
      if (v.erreur || v.lecture) { dire('Je n\'ai pas su le préparer. Dis-le-moi autrement ?'); return; }
      if (!prise()) { dire('Il me faut une IA pour cela : ⋯ › Outils.'); return; }
      if (dit) { garder('user', dit); garder('assistant', ligneAction(v)); }
      if (accepte) faire(nouvelId('fp'), v); else proposer(v, { dit });
    }),
    ecouter('flora:mission-geste', ({ id, geste } = {}) => { if (geste === 'arreter') missions.arreter(id); else if (geste === 'reprendre') missions.reprendre(id); }),
    ecouter('flora:filles-geste', ({ geste, id, metier, metiers, ...plus } = {}) => {
      if (geste === 'envoyer') { const r = envoyerFilles(metiers, plus); if (!r.ok) dire(`Je n'ai pas pu : ${r.message}.`); }
      else if (geste === 'reprendre') filles.reprendre(id);
      else if (geste === 'rappeler') { const n = metier ? filles.liste().filter(f => f.metier === metier).reduce((s, f) => s + filles.rappeler(f.id), 0) : filles.rappeler(id); if (!id) dire(n ? n > 1 ? 'Elles rentrent.' : 'Elle rentre.' : 'Aucune n\'est dehors.'); }
    }),
    // une mission ou une fille coupée (l'application s'est fermée) reprend quand la carte est là
    ecouter('flora:scene', () => { if (laScene()) setTimeout(() => { if (prise()) missions.mener(); filles.mener(); }, 3000)?.unref?.(); }),
    ecouter('flora:oublier-conversation', () => { mem = { resume: '', tours: [] }; derniere = null; garderMem(); }),

    // la personne dispose
    ecouter('flora:reponse', ({ id, choix, correction, libre } = {}) => {
      const a = attente.get(id);
      if (!a) return;
      attente.delete(id);
      if (choix !== 'accepte') {
        const c = typeof correction === 'string' ? correction.trim() : '';
        apprendreDuNon(a, c);
        // « Corriger » de la bulle : un refus accompagné de ce qu'il faudrait changer, qui relance un tour
        if (c && prise()) { changer('ecoute'); enFile(() => tour(`Corrige ta proposition (${a.resume}) : ${c}`, c, {}, { dit: a.dit || c, correction: c })); return; }
        noter(`La personne a refusé : ${a.resume}.`); changer(attente.size ? 'propose' : 'repos'); return;
      }
      const args = { ...a.args };
      if (a.action === 'poserFleur' && typeof correction === 'string' && correction.trim()) args.texte = correction.trim();
      faire(id, { ...a, args, libre });
    }),
    ecouter('flora:fait', ({ id, ok, message } = {}) => {
      const a = enCours.get(id);
      if (!a) return;
      clearTimeout(a.minuteur);
      enCours.delete(id);
      a.fini({ ok: !!ok, message: message || '' });
    }),
  ];

  if (prise()) changer('repos');
  return {
    arreter() { arrets.forEach(f => f()); clearTimeout(minuteurRepos); missions.fermer(); filles.fermer(); for (const a of enCours.values()) clearTimeout(a.minuteur); },
    missions, filles, auRepos: () => enFile(auRepos),
    etat: () => etat,
    memoire: () => mem,
    entrevue: () => entrevue,
    attendre: () => file,
  };
}

// Dans la page : démarre seul, une fois (florilege.js et bulle.html l'importent).
if (typeof document !== 'undefined' && !lance) lance = demarrerCerveau();
