// Les réponses sûres : ce que la carte, le calendrier ou le bon sens suffisent à répondre, sans que
// l'IA ait à l'inventer. Une petite IA se trompe dans une date ou dans un compte ; Florilège, non.
//
//   urgence(dit)              un danger, tout de suite : qui appeler ;
//   horsDePortee(dit)         la météo de demain : le dire, au lieu de chercher ;
//   decalage(dit, regard)     « recule d'un mois » : la vue, un mois plus tôt ;
//   deuxCartes(dit)           « attache ma note avec le cadeau » → les deux moitiés, cherchées séparément ;
//   repere(dit)               « juste avant que je déménage » → ce moment-là, et de quel côté ;
//   aGarder(dit)              « …, garde-moi ça » → ses mots à elle, sans l'ordre ;
//   agenda, combienDe, items, demandeQuand, demandeLecture.
//
// Logique seule : flora-cerveau.js cherche les cartes, vérifie et propose. Essai : outils/tests/test_flora_reponses.mjs.
import { plat, contenu, racine } from './flora-apprend.js?v=1';

const court = (t, n) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
const bord = dit => ` ${plat(dit)} `;
const mots = dit => plat(dit).split(' ').filter(Boolean);

// ── un danger ────────────────────────────────────────────────────────────────
const BETE = / (?:chiens?|chiennes?|chiots?|chats?(?! gpt)|chattes?|chatons?|lapins?|furets?|perruches?|perroquets?|hamsters?|cochon d inde) /;
const AVALE = / (?:mange[rs]?|avale[rs]?|bouffer?|croquer?|gruger?|lecher?|ingerer?|bu|boire|pris) /;
const TOXIQUE = / (?:chocolat|cacao|raisins?|xylitol|gommes?|oignons?|ail|poireaux?|macadamia|antigel|medicaments?|pilules?|comprimes?|tylenol|advil|ibuprofene|acetaminophene|poison|mort aux rats|javel|muguet|lys|champignons?|cannabis|marijuana|piles?|produit \w+|detergent|savon) /;
const INQUIET = / (?:vient de?|viens de?|grave|dangereux|danger|urgence|urgent|quoi faire|je fais quoi|qu est ce que je fais|toxique|risque\w*|au secours|vite) /;
const PASSE = / (?:retrouve\w*|cherche\w*|ma conversation|j avais demande|l an passe|dans le temps|ma note|la note) /;
export function urgence(dit) {
  const p = bord(dit);
  if (PASSE.test(p)) return null;
  if (/ (?:je veux mourir|envie de mourir|je veux en finir|en finir avec la vie|me suicider|je vais me tuer|me faire du mal|plus envie de vivre|veux plus vivre|voudrais etre mort\w*) /.test(p))
    return 'Ce que tu me dis compte, et tu n\'as pas à rester seul·e avec ça. Appelle maintenant quelqu\'un de proche, ou le 1 866 277-3553, jour et nuit au Québec ; partout au Canada, le 988, par téléphone ou par texto. Si c\'est tout de suite, le 911. Ailleurs, les secours de ton pays. Je reste ici si tu veux écrire.';
  if (/ (?:respire (?:plus|pas|mal)|arrive (?:plus|pas) a respirer|(?:mal|douleur|serrement) (?:a|dans) la poitrine|perdu connaissance|se reveille (?:plus|pas)|convulsions?|fait un avc|fait une crise cardiaque|saigne beaucoup|arrete pas de saigner) /.test(p) && !BETE.test(p) && !/ (?:reve|cauchemar|roman|film|livre) /.test(p))
    return 'Appelle le 911 tout de suite (ou les secours de ton pays) : ils te diront quoi faire en les attendant. Je ne peux pas juger d\'ici.';
  if (!AVALE.test(p) || !TOXIQUE.test(p) || !INQUIET.test(p)) return null;
  if (BETE.test(p)) return `Appelle ta clinique vétérinaire tout de suite, ou une urgence vétérinaire si elle est fermée.${/ (?:chocolat|cacao) /.test(p) ? ' Le chocolat est toxique pour les animaux, surtout le noir.' : ''} Dis-leur ce qui a été avalé, combien, quand, et son poids. N'attends pas les signes, et ne fais rien vomir sans leur avis. Je ne peux pas juger d'ici.`;
  return / (?:chocolat|cacao|raisins?|oignons?|ail|poireaux?|macadamia|gommes?) /.test(p) ? null
    : 'Appelle le Centre antipoison tout de suite : 1 800 463-5060, jour et nuit au Québec (ailleurs, celui de ton pays). Garde le contenant près de toi. Si la personne respire mal ou ne se réveille pas : 911. Je ne peux pas juger d\'ici.';
}

// ── ce que Florilège ne voit pas ─────────────────────────────────────────────
export function horsDePortee(dit) {
  const p = bord(dit), aVenir = / (?:demain|va|vas|fera|ce soir|cette nuit|en fin de semaine|la fin de semaine|dehors|aujourd hui|tantot|prochaine?|encore) /.test(p);
  if (/ (?:garde\w*|note\w*|pose\w*|retrouve\w*|rappelle\w*) /.test(p)) return null;
  if (/ (?:meteo|quel temps (?:fait|fera|il fait|il fera|va)) /.test(p) || (aVenir && / (?:neiger|pleuvoir|verglacer|geler|venter|mouiller|fera (?:beau|froid|chaud)|faire (?:beau|froid|chaud)|combien de degres) /.test(p) && (/\?\s*$/.test(String(dit).trim()) || / (?:va tu|vas tu|va t il|est ce que|fera t il|fait tu|il va|y va|combien) /.test(p))))
    return 'Je ne peux pas le savoir : je n\'ai pas la météo, je ne vois que ta carte.';
  return null;
}

// ── « recule d'un mois » ─────────────────────────────────────────────────────
const NOMBRES = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, quelques: 3 };
export function decalage(dit, regard) {
  const p = plat(dit), m = p.match(/^(?:(?:ok|bon|flora|et|pis|maintenant|encore) )*(?:peux tu |tu peux |je veux |je voudrais )?(?:(recul\w*|remont\w*|retourn\w*|revien\w*|avanc\w*|saut\w*|descend\w*|va|vas|amene moi|emmene moi|montre moi) )?(?:moi |donc |la vue |encore )*(?:d |de |a )?(un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|quelques|\d{1,3}) (jours?|semaines?|mois|ans?|annees?)(?: (de plus|encore))?(?: (plus tot|avant|auparavant|en arriere|plus tard|apres|en avant))?(?: (?:dans le temps|dans le passe|s il te plait|encore))*$/);
  if (!m || !Number.isFinite(regard?.debut) || !Number.isFinite(regard?.fin)) return null;
  const v = m[1] || '', cote = m[5] || '';
  const sens = /tot|avant$|auparavant|arriere/.test(cote) && cote !== 'en avant' ? -1 : /tard|apres|en avant/.test(cote) ? 1 : /^(?:recul|remont|retourn|revien)/.test(v) ? -1 : /^(?:avanc|saut|descend)/.test(v) ? 1 : / dans le passe$/.test(p) ? -1 : 0;
  if (!sens) return null;
  const n = sens * (NOMBRES[m[2]] || +m[2]), u = m[3];
  const bouger = t => { const d = new Date(t); if (/^jour/.test(u)) d.setDate(d.getDate() + n); else if (/^sem/.test(u)) d.setDate(d.getDate() + 7 * n); else if (u === 'mois') { const j = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(j, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); } else d.setFullYear(d.getFullYear() + n); return d.getTime(); };
  // la même largeur, sans devenir illisible : d'une journée à deux mois
  const milieu = bouger((regard.debut + regard.fin) / 2), demi = Math.min(30 * 864e5, Math.max(432e5, (regard.fin - regard.debut) / 2));
  return { debut: milieu - demi, fin: milieu + demi };
}

// ── deux cartes nommées l'une après l'autre ──────────────────────────────────
const PAIRE = /(?:^|\b)(?:(?:l['’ ]?)?une? (?:à|a) c[ôo]t[ée] de l['’ ]?autre|c[ôo]te [àa] c[ôo]te|un pli entre|plie(?:r)?(?: le temps)?(?: entre)?|rapproche(?:r)?|compare(?:r)?|attache(?:r)?|relie(?:r)?|lie(?:r)?|entre)(?:-moi| moi)?\b/i;
const VIDES = new Set('le la les l un une des de du d mon ma mes ce cet cette ces celle celui ceux et a au aux avec moi ca est etait qui que quoi en tout il elle on y se s'.split(' '));
export function deuxCartes(dit) {
  const s = String(dit || '').replace(/\s+/g, ' ').trim(), m = s.match(PAIRE);
  if (!m) return null;
  const apres = s.slice(m.index + m[0].length).split(/\s*[,;?!.]\s*/).filter(Boolean)[0] || '', devant = s.slice(0, m.index);
  const plein = x => mots(x).filter(w => !VIDES.has(w) && w.length > 1).length;
  for (const bout of [apres, devant]) {
    // « … avec … » d'abord : « la note et la photo » avant « du pain et du beurre avec… »
    for (const re of [/\s+(?:avec|pis avec|et avec)\s+/i, /\s+(?:pis|puis|et)\s+/i, /\s+(?:à|a)\s+/i]) {
      const l = bout.split(re);
      if (l.length === 2 && l.every(x => plein(x) >= 1)) return l.map(x => x.replace(/^(?:entre|mets?(?:-moi)?|j'aimerais [^,]*? avoir)\s+/i, '').trim());
    }
  }
  return null;
}

// le geste que disent les mots de la paire, quoi qu'en dise la page ouverte
export function gesteDeLaPaire(dit) {
  const p = bord(dit);
  return / combien (?:de |d )/.test(p) && / entre /.test(p) || / (?:pris|passe|ecoule) combien /.test(p) ? 'calculer' : / (?:attache\w*|relie\w*|lie|lies) /.test(p) ? 'relier'
    : / (?:a cote de l autre|cote a cote|plie\w*|un pli|rapproche\w*|compare\w*) /.test(p) ? 'plier' : null;
}

// ── « juste avant que je déménage » ──────────────────────────────────────────
export function repere(dit) {
  const s = String(dit || '').trim();
  if (!/\b(?:revoir|voir|montre\w*|remont\w*|retourn\w*|am[èe]ne\w*|emm[èe]ne\w*|ram[èe]ne\w*|se passait|passait quoi|je faisais|je vivais|ma vie|[àa] quoi [çc]a ressemblait)\b/i.test(s)) return null;
  const m = s.match(/\b(juste |un peu |tout juste )?(avant|apr[èe]s)\s+(que\s+|qu['’]|le |la |l['’]|les |mon |ma |mes |notre |nos )(.{4,90}?)\s*[?.!]*$/i);
  if (!m || /^(?:tu|on|ca|ça)\b/i.test(m[4])) return null;
  return { sens: /^avant/i.test(m[2]) ? -1 : 1, phrase: (/^qu/i.test(m[3]) ? '' : m[3]) + m[4] };
}
// la période de ce côté-là : un mois, le moment lui-même au bord
export const autourDe = (t, sens) => sens < 0 ? { debut: t - 30 * 864e5, fin: t } : { debut: t, fin: t + 30 * 864e5 };

// ── « …, garde-moi ça » : ses mots à elle ────────────────────────────────────
const GARDE = /(?:garde|note|pose|[ée]cris|conserve|enregistre)(?:s|z)?(?:[- ]moi)?[- ](?:[çc]a|cela|cette histoire|ce souvenir)(?: quelque part| en note| en fleur| dans ma carte| dans la carte| pour moi| pour plus tard| s'il te pla[iî]t| stp| l[àa]-dedans)*/i;
export function aGarder(dit) {
  const s = String(dit || '').replace(/\s+/g, ' ').trim(), m = s.match(GARDE);
  if (!m || /\?\s*$/.test(s)) return null;
  const devant = s.slice(0, m.index), apres = s.slice(m.index + m[0].length);
  // l'ordre est au bout de la phrase, d'un côté ou de l'autre
  if (mots(devant).length && mots(apres).length) return null;
  const t = (devant || apres).replace(/^[\s:,;.–-]+|[\s:,;–-]+$/g, '').replace(/^(?:flora[ ,]+|que |qu['’])/i, '').replace(/\s+(?:pis|et|puis|fait que|donc|alors)$/i, '').trim();
  return mots(t).length >= 6 ? t[0].toUpperCase() + t.slice(1) + (/[.!…]$/.test(t) ? '' : '.') : null;
}

// ── ce qui s'en vient ────────────────────────────────────────────────────────
export const demandeAgenda = (dit, per, maintenant) => !!per && per.fin > maintenant && per.debut > maintenant - 864e5 && / (?:prevue?s?|rendez vous|a faire|au programme|a mon agenda|dans mon agenda|de prevu|occupee?|libre|j ai quoi|j ai tu|qu est ce que j ai|quelque chose) /.test(bord(dit)) && !/ (?:mets|ajoute\w*|rentre\w*|note\w*|pose\w*|garde\w*|deplace\w*|annule\w*|inscri\w*) /.test(bord(dit));
const quandDe = t => { const d = new Date(t), h = d.getHours(), mi = d.getMinutes(); return `${d.toLocaleDateString('fr-CA', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/ 1 /, ' 1er ')}${h || mi ? ` à ${h} h${mi ? ` ${String(mi).padStart(2, '0')}` : ''}` : ''}`; };
export function agenda(cartes, per) {
  const l = cartes.slice().sort((a, b) => a.t - b.t);
  if (!l.length) return `Je ne vois rien de prévu dans ta carte, ${quandDe(per.debut).split(' à ')[0]}${per.fin - per.debut > 90e6 ? ` au ${quandDe(per.fin).split(' à ')[0]}` : ''}.`;
  if (l.length === 1) return `Oui, une chose : « ${court(l[0].titre, 80)} », ${quandDe(l[0].t)}.`;
  return `${l.length} choses :\n${l.slice(0, 8).map(c => `- ${quandDe(c.t)} : ${court(c.titre, 80)}`).join('\n')}`;
}

// ── combien de photos ────────────────────────────────────────────────────────
const NOMS = { photo: ['photo', 'photos'], video: ['vidéo', 'vidéos'], note: ['note', 'notes'], conversation: ['conversation', 'conversations'], agenda: ['rendez-vous', 'rendez-vous'] };
export const demandeCombien = dit => /(?:^| )(?:combien (?:de|d|j ai|ai je|y a)|le nombre de|compte(?:z| moi)? (?:mes|les|toutes|tous|combien)) /.test(bord(dit)) && !/ (?:fois|jours?|semaines|mois|dodos|temps|heures?|ans|annees) (?!derniere?|passee?|prochaine?)/.test(bord(dit).replace(/ (?:depuis|en|cette|ce|cet|dans|pendant|durant|l) .*$/, ' '));
export function combienDe(sorte, n, cartes, periode) {
  const nom = NOMS[sorte] || ['carte', 'cartes'];
  if (!n) return `Aucun${/^(?:agenda)$/.test(sorte) ? '' : 'e'} ${nom[0]}${periode ? ` ${periode}` : ''}.`;
  return `${n} ${nom[n > 1 ? 1 : 0]}${periode ? ` ${periode}` : ''}${n <= 6 && cartes.length ? ` : ${cartes.map(c => `« ${court(c.titre, 50)} »`).join(', ')}` : ''}.`;
}

// ── de quoi Flora vient de parler, quand elle l'a dit en énumérant ───────────
// « Quatre, dans l'ordre : la chaise, la bûche, Orion, et le couteau. » → quatre morceaux
export function items(texte) {
  const s = String(texte || '').replace(/ACTION[\s\S]*$/, '');
  const lignes = s.split('\n').map(x => x.match(/^\s*(?:[-•*]|\d+[.)])\s+(.{3,160})$/)?.[1]).filter(Boolean);
  if (lignes.length >= 2) return lignes;
  const apres = s.match(/:\s*([^:]{8,400}?)(?:[.!?](?:\s|$)|$)/)?.[1];
  const l = (apres || '').split(/\s*[,;]\s*(?:et |puis |pis )?|\s+(?:et|puis|pis)\s+(?=(?:l[ea]s?|une?|des|tes|ta|ton|celle|celui)\b)/i).map(x => x.trim()).filter(x => mots(x).length);
  return l.length >= 2 && l.every(x => x.length <= 90) ? l : [];
}

// « ça me vient de quand ? » : une date, pas un conseil
export const demandeQuand = dit => / (?:de quand|c est quand|c etait quand|quand (?:est ce|ai je|j ai|est|etait|c est|ca)|quelle date|quel jour|date de|depuis quand|remonte a quand|en quelle annee|quelle annee) /.test(bord(dit));
// « lis-moi ça, j'ai pas mes lunettes »
export const demandeLecture = dit => /^(?:flora |ok |bon |peux tu |tu peux |veux tu )*(?:re)?(?:lis|lire|lit)(?: donc)?(?: moi)?(?: donc)? (?:ca|cela|cette \w+|celle ci|celle la|celui ci|ce mot|ce texte|la note|le mot|ce qui est ecrit|ce que j (?:ai|avais) (?:ecrit|note|marque))(?: |$)/.test(plat(dit)) && !/ (?:sur|a propos|resume\w*|en gros) /.test(bord(dit));

// « où est… ? », « as-tu… ? » : c'est la carte elle-même qu'elle veut
export const demandeLaCarte = dit => /^(?:flora |ok |bon |pis |et )*(?:ou (?:est|sont|se trouve|ai je mis|j ai mis|est ce que j ai mis|est passee?)|(?:re)?trouve\w*|cherche\w*|montre\w*|amene\w*|emmene\w*|c est (?:ou|laquelle)|as tu) /.test(plat(dit)) && !/ (?:lequel|laquelle|quoi|combien|pourquoi|comment|disait|donnait) /.test(bord(dit));

// ── lire une carte pour y trouver une réponse : une question courte, une seule ──
export const questionLecture = (carte, dit) => `Texte :\n${carte}\n\nQuestion : ${court(dit, 400)}\n\nRéponds à la question en français, en une ou deux phrases, avec les faits précis du texte : ce qu'il faut faire, les noms, les nombres. Tutoie. Si le texte n'y répond pas, écris seulement NON.\n\nRéponse :`;
// à défaut d'une réponse, les mots mêmes de la carte : ce qu'on lui avait répondu, ou sa note
export function citation(carte, max = 260) {
  const t = String(carte?.texte || ''), r = t.match(/Réponse \(début\) : ([\s\S]+)/)?.[1] || (carte?.type === 'conversation' ? '' : t.replace(/^(?:Question|Description|Résumé|Paroles) : /gm, ''));
  return court(r, max);
}
export const autreEcriture = (texte, dit = '') => { const l = String(texte || '').match(/\p{L}/gu) || [], x = l.filter(c => !/\p{Script=Latin}/u.test(c)).length; return l.length > 8 && x > l.length * 0.3 && !/[^\p{Script=Latin}\p{N}\p{P}\p{S}\s]/u.test(String(dit)); };
// → la réponse, ou '' si elle n'y est pas (ou n'en est pas une)
export function reponseLue(rep, dit) {
  const t = String(rep || '').replace(/^\s*(?:réponse|flora)\s*:\s*/i, '').replace(/\s*\bNON\.?\s*$/, '').trim();
  if (!t || /^non\b[\s.!]*$/i.test(t) || t.length < 3 || t.length > 900 || autreEcriture(t, dit)) return '';
  if (/(?:n'est|n’est|ne sont) pas (?:indiqu|mentionn|pr[ée]cis|dit|[ée]crit|dans)|(?:ne|n'|n’)\s?(?:mentionne|pr[ée]cise|indique|dit|contient|trouve)\w* (?:pas|rien)|aucune (?:information|mention)/i.test(t) && t.length < 220) return '';
  // la question redite n'est pas une réponse (« Il demande si… », « Elle t'avait dit que tu avais un doigt crispé »)
  if (/^(?:il|elle|la personne|on) (?:te |vous )?demande/i.test(t)) return '';
  const deja = new Set(contenu(dit).map(racine)), neufs = contenu(t).filter(w => !deja.has(racine(w)) && !/^(?:dit|dire|avait|avais|aviez|jouez|vous|quand|texte|reponse)$/.test(w));
  return neufs.length || /\d/.test(t.replace(/^.*?:/, '')) ? t : '';
}
