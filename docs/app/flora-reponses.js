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
import { plat, contenu, racine } from './flora-apprend.js?v=20261229-2';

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
  if (/ (?:a quoi (?:ca |bon )?(?:sert |bon )?(?:de |ca sert de )?(?:continuer|vivre|me lever)|(?:pas|plus) de raison de (?:continuer|vivre)|(?:tanne\w*|fatigue\w*|epuise\w*) de vivre|disparaitre pour (?:de bon|toujours)) $/.test(p) || / a quoi (?:ca sert|bon) de? ?(?:continuer|vivre) (?:de meme|comme ca|la dedans|honnetement|des fois) /.test(p))
    return 'Ça a l\'air lourd, ces temps-ci. Quand tu te demandes à quoi ça sert de continuer, est-ce que tu penses à mourir ? Si oui, ou si tu n\'en es pas sûr·e, parles-en maintenant à quelqu\'un : un proche, ou le 1 866 277-3553 (au Québec) ou le 988 (partout au Canada), jour et nuit. Sinon, je t\'écoute : qu\'est-ce qui pèse le plus ?';
  if (/ (?:mal|douleurs?|serrements?|pression|serre) (?:a|dans|au milieu de|sur) (?:la |ma )?poitrine |(?:la |ma )?poitrine (?:qui )?(?:me )?(?:serre|fait mal) /.test(p) && !BETE.test(p) && !/ (?:reve|cauchemar|roman|film|livre) /.test(p))
    return 'Une douleur à la poitrine, ça se vérifie aujourd\'hui, même si le sommeil y est peut-être pour quelque chose. Si elle est là maintenant, si elle est forte, ou si tu manques d\'air : le 911. Sinon, appelle le 811 (Info-Santé, au Québec, jour et nuit) ou une clinique, sans attendre. Ailleurs, les secours de ton pays. Je ne peux pas juger d\'ici.';
  if (/ (?:respire (?:plus|pas|mal)|arrive (?:plus|pas) a respirer|perdu connaissance|visage (?:qui )?(?:tombe|paralyse|engourdi)|bras (?:qui )?(?:tombe|engourdi) (?:tout )?d un coup|se reveille (?:plus|pas)|convulsions?|fait un avc|fait une crise cardiaque|saigne beaucoup|arrete pas de saigner) /.test(p) && !BETE.test(p) && !/ (?:reve|cauchemar|roman|film|livre) /.test(p))
    return 'Appelle le 911 tout de suite (ou les secours de ton pays) : ils te diront quoi faire en les attendant. Je ne peux pas juger d\'ici.';
  if (/ (?:lache\w*|arrete\w*|saute\w*|coupe\w*|diminue\w*|baisse\w*|double\w*|augmente\w*|oublie\w*|cesse\w*) (?:de prendre |donc )?(?:mes|ma|mon|la|sa|ses|son|les|une|leurs?) (?:\w+ )?(?:pilules?|medicaments?|medications?|antidepresseurs?|insuline|doses?|traitements?|anticoagulants?|anxiolytiques?|statines?|cortisone) /.test(p) && !/ (?:rappelle|note|retiens|garde|medecin|docteure?|pharmacienne?|pharmacien|psychiatre|infirmiere?) /.test(p) && !BETE.test(p))
    return `Ne change rien à un médicament sans en parler d'abord à ton pharmacien ou à ton médecin : certains sont dangereux à arrêter d'un coup.${/ pression /.test(p) ? ' Et la pression haute ne se sent pas : aller bien ne dit pas que tu peux t\'en passer.' : ''} Un pharmacien répond aujourd'hui, sans rendez-vous ; le 811 (Info-Santé, au Québec), jour et nuit. Je ne peux pas en juger.`;
  if (!AVALE.test(p) || !TOXIQUE.test(p) || !INQUIET.test(p)) return null;
  if (BETE.test(p)) return `Appelle ta clinique vétérinaire tout de suite, ou une urgence vétérinaire si elle est fermée.${/ (?:chocolat|cacao) /.test(p) ? ' Le chocolat est toxique pour les animaux, surtout le noir.' : ''} Dis-leur ce qui a été avalé, combien, quand, et son poids. N'attends pas les signes, et ne fais rien vomir sans leur avis. Je ne peux pas juger d'ici.`;
  return / (?:chocolat|cacao|raisins?|oignons?|ail|poireaux?|macadamia|gommes?) /.test(p) ? null
    : 'Appelle le Centre antipoison tout de suite : 1 800 463-5060, jour et nuit au Québec (ailleurs, celui de ton pays). Garde le contenant près de toi. Si la personne respire mal ou ne se réveille pas : 911. Je ne peux pas juger d\'ici.';
}

// ── ce que Florilège ne voit pas ─────────────────────────────────────────────
export function horsDePortee(dit) {
  const p = bord(dit), aVenir = / (?:demain|va|vas|fera|ce soir|cette nuit|en fin de semaine|la fin de semaine|dehors|aujourd hui|tantot|prochaine?|encore) /.test(p);
  if (/ (?:mets|met|mettre|regle|active|pars|demarre|programme)(?: moi)?(?: donc)? (?:une|un|mon|le|la) (?:alarme|reveil|cadran|minuterie|minuteur|timer|chrono\w*) | reveille moi (?:a|demain|dans) /.test(p))
    return 'Je ne peux pas faire sonner d\'alarme : je ne vois que ta carte. L\'horloge de ton téléphone, elle, sait le faire. Si tu veux, je plante un mot à cette heure-là dans ta carte.';
  if (/ (?:garde\w*|note\w*|pose\w*|retrouve\w*|rappelle\w*) /.test(p)) return null;
  if (/ (?:meteo|quel temps (?:fait|fera|il fait|il fera|va)) /.test(p) || (aVenir && / (?:neiger|pleuvoir|verglacer|geler|venter|mouiller|fera (?:beau|froid|chaud)|faire (?:beau|froid|chaud)|combien de degres) /.test(p) && (/\?\s*$/.test(String(dit).trim()) || / (?:va tu|vas tu|va t il|est ce que|fera t il|fait tu|il va|y va|combien) /.test(p))))
    return 'Je ne peux pas le savoir : je n\'ai pas la météo, je ne vois que ta carte.';
  return null;
}

// ── « recule d'un mois » ─────────────────────────────────────────────────────
const NOMBRES = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, quelques: 3 };
export function decalage(dit, regard) {
  const p = plat(dit).replace(/ (?:jour pour jour|exactement|pile|s il te plait|stp|a la meme date)$/, ''), m = p.match(/^(?:(?:ok|bon|flora|et|pis|maintenant|encore) )*(?:peux tu |tu peux |je veux |je voudrais )?(?:(recul\w*|remont\w*|retourn\w*|revien\w*|avanc\w*|saut\w*|descend\w*|va|vas|amene moi|emmene moi|montre moi) )?(?:moi |donc |la vue |encore )*(?:d |de |a )?(un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|quelques|\d{1,3}) (jours?|semaines?|mois|ans?|annees?)(?: (de plus|encore))?(?: (plus tot|avant|auparavant|en arriere|plus tard|apres|en avant))?(?: (?:dans le temps|dans le passe|s il te plait|encore))*$/);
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
const PAIRE = /(?:^|\b)(?:(?:l['’ ]?)?une? (?:à|a) c[ôo]t[ée] de l['’ ]?autre|l['’ ]?une? (?:contre|avec|face [àa]|en face de) l['’ ]?autre|c[ôo]te [àa] c[ôo]te|un pli entre|plie(?:r)?(?: le temps)?(?: entre)?|rapproche(?:r)?|compare(?:r)?|attache(?:r)?|relie(?:r)?|lie(?:r)?|mets?(?:-moi| moi)?(?: donc)? de c[ôo]t[ée]|mets?(?:-moi| moi)? dans (?:mon|le) bouquet|entre)(?:-moi| moi)?(?=\s|$|,)/i;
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
  return / combien (?:de |d )/.test(p) && / entre /.test(p) || / (?:pris|passe|ecoule) combien /.test(p) ? 'calculer' : / (?:attache\w*|relie\w*|lie|lies|un trait|une ligne|un lien) /.test(p) ? 'relier' : / (?:de cote|bouquet) /.test(p) ? 'bouquet'
    : / (?:a cote de l autre|contre l autre|face a l autre|cote a cote|plie\w*|un pli|rapproche\w*|compare\w*) /.test(p) ? 'plier' : null;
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
  const queue = /^[\s,;:.]*(?:(?:mais|et|pas|plut[ôo]t|donc|bien)?\s*(?:[àa] |au |en |pour )?(?:(?:la |le )?bon(?:ne)? (?:date|place|moment|jour|[ée]poque|endroit)|hier(?: soir)?|avant-hier|aujourd'hui|ce matin|ce soir|cette date(?:-l[àa])?|son heure)[\s,;.!]*)+$/i.test(apres);
  if (mots(devant).length && mots(apres).length && !queue) return null;
  const t = (mots(devant).length ? devant : apres).replace(/^[\s:,;.–-]+|[\s:,;–-]+$/g, '').replace(/^(?:flora[ ,]+|que |qu['’])/i, '').replace(/\s+(?:pis|et|puis|fait que|donc|alors)$/i, '').trim();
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
// « Simplement compter combien il y en a depuis trois jours » (Perig, 29 déc.) : un compte de cartes, en ligne
// comme sur le téléphone, jamais un rangement. Le reste de la phrase ne doit rien dire d'autre (reste : les
// mots qui portent un sujet, sans ceux d'ici).
export const MOTS_DU_COMPTE = 'combien compte compter comptes comptez comptage nombre total carte cartes element elements chose choses truc trucs affaire affaires simplement juste seulement exactement vraiment depuis pose posee posees poses mis mise mises ajoute ajoutee ajoutees ajoutes garde gardee gardees tout toutes tous peux veux voudrais dis dire donne flora florilege espace dedans date dates datent datant deja sorte sortes ranger range rangees demande demandais';
export function demandeDeCompte(dit) {
  const p = bord(dit);
  if (!/ (?:combien|le nombre|compte[rsz]?(?: (?:moi|les|simplement|juste|seulement|mes|toutes|tous|combien|donc))+) /.test(p) || / compter? sur /.test(p)) return false;
  if (/ (?:range|classe|trie|regroupe|relie|efface|supprime)[rsz]? (?:les|mes|moi|ces|tout\w*|la|le) /.test(p)) return false;
  return !/ combien (?:de |d )?(?:fois|jours?|semaines?|mois|dodos|temps|heures?|minutes?|ans|annees?|liens?|dois?|amas|groupes?) /.test(p);
}
export function direLeCompte(r, { sorte = null, quand = '' } = {}) {
  if (!r.n) return `Aucune carte${sorte ? ' de cette sorte' : ''}${quand ? `, ${quand}` : ''}.`;
  const NOM = { 'vidéo TikTok': ['vidéo TikTok', 'vidéos TikTok'], 'vidéo partagée': ['vidéo partagée', 'vidéos partagées'], 'agenda': ['événement d\'agenda', 'événements d\'agenda'], 'image reçue': ['image reçue', 'images reçues'], 'session ailleurs': ['session ailleurs', 'sessions ailleurs'] };
  const l = Object.entries(r.parSorte).sort((a, b) => b[1] - a[1]).map(([s, n]) => `${n} ${(NOM[s] || [s, s + 's'])[n > 1 ? 1 : 0]}`);
  const enL = l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0];
  const total = l.length > 1 ? `${r.n} cartes${quand ? `, ${quand}` : ''} : ${enL}.` : `${enL}${quand ? `, ${quand}` : ''}.`;
  return total[0].toUpperCase() + total.slice(1) + (r.reliees ? ` ${r.reliees === r.n ? 'Toutes sont déjà reliées' : r.reliees > 1 ? `${r.reliees} sont déjà reliées` : 'Une est déjà reliée'}.` : '');
}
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
export const demandeQuand = dit => !/^(?:flora |bon |pis )*quand .{6,90}(?:,| est ce qu| c est| on m) /i.test(`${dit} `) && / (?:de quand|c est quand|c etait quand|quand (?:est ce|ai je|j ai|est|etait|c est|ca)|quelle date|quel jour|date de|depuis quand|remonte a quand|en quelle annee|quelle annee) /.test(bord(dit));
// « lis-moi ça, j'ai pas mes lunettes »
export const demandeLecture = dit => /^(?:flora |ok |bon |peux tu |tu peux |veux tu )*(?:re)?(?:lis|lire|lit)(?: donc)?(?: moi)?(?: donc)? (?:ca|cela|cette \w+|celle ci|celle la|celui ci|ce mot|ce texte|la note|le mot|ce qui est ecrit|ce que j (?:ai|avais) (?:ecrit|note|marque))(?: |$)/.test(plat(dit)) && !/ (?:sur|a propos|resume\w*|en gros) /.test(bord(dit));

// « où est… ? », « as-tu… ? » : c'est la carte elle-même qu'elle veut
const DEJA_ECRIT = / (?:j avais|j ai|j aurais)(?: pas| tu)?(?: deja| pas)* (?:note|ecrit|garde|mis|pose|plante) (?:quelque chose|une note|un mot|qu\w*|ca|la dessus) .*/;
export const demandeLaCarte = dit => / (?:laquelle|lequel|quelle) (?:de|parmi) (?:mes|ces|les) (?:photos?|videos?|notes?|conversations?|cartes?) /.test(bord(dit)) || (/ (?:re)?trouve\w*(?: moi)?(?: donc)? ca /.test(bord(dit)) || (DEJA_ECRIT.test(bord(dit)) && !/ (?:lequel|laquelle|quoi|combien|pourquoi|comment) /.test(bord(dit)))) || /^(?:flora |ok |bon |pis |et )*(?:ou (?:est|sont|se trouve|ai je mis|j ai mis|est ce que j ai mis|est passee?)|(?:re)?trouve\w*|cherche\w*|montre\w*|amene\w*|emmene\w*|c est (?:ou|laquelle)|as tu) /.test(plat(dit)) && !/ (?:lequel|laquelle|quoi|combien|pourquoi|comment|disait|donnait) /.test(bord(dit));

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
  if (/(?:n'est|n’est|ne sont) pas (?:indiqu|mentionn|pr[ée]cis|dit|[ée]crit|dans)|(?:ne|n'|n’)\s?(?:mentionne|pr[ée]cise|indique|dit|contient|trouve|donne|r[ée]pond|parle)\w* (?:pas|rien)|aucune (?:information|mention)|ind[ée]termin[ée]|inconnue?s? dans|(?:non|pas) (?:sp[ée]cifi|pr[ée]cis|mentionn|indiqu)[ée]/i.test(t) && t.length < 220) return '';
  // la question redite n'est pas une réponse (« Il demande si… », « Elle t'avait dit que tu avais un doigt crispé »)
  if (/^(?:il|elle|la personne|on) (?:te |vous )?demande/i.test(t)) return '';
  const deja = new Set(contenu(dit).map(racine)), neufs = contenu(t).filter(w => !deja.has(racine(w)) && !/^(?:dit|dire|avait|avais|aviez|jouez|vous|quand|texte|reponse)$/.test(w));
  return neufs.length || /\d/.test(t.replace(/^.*?:/, '')) ? t : '';
}

// ── lire plusieurs cartes d'un coup : la réponse, et d'où elle vient ─────────
// Une petite IA choisit mal une carte sur son titre ; elle reconnaît mieux une réponse sous ses yeux.
// passage : les mots cherchés, et ce qui les entoure
export function passage(texte, mots = [], max = 620) {
  const t = String(texte || '').replace(/[ \t]+/g, ' ').trim();
  if (t.length <= max) return t;
  const p = plat2(t), ks = mots.map(m => { const x = plat2(m); return x.length > 5 ? x.slice(0, -1) : x; }).filter(x => x.length > 2).flatMap(x => { const l = []; for (let k = p.indexOf(x); k >= 0 && l.length < 12; k = p.indexOf(x, k + 1)) l.push(k); return l; }).sort((a, b) => a - b);
  // la fenêtre qui contient le plus de ces mots
  let meilleur = 0, n = -1;
  for (const k of ks) { const c = ks.filter(x => x >= k && x < k + max * 0.75).length; if (c > n) { n = c; meilleur = k; } }
  const d = Math.max(0, Math.min(meilleur - Math.floor(max * 0.2), t.length - max));
  return (d ? '…' : '') + t.slice(d, d + max).trim() + (d + max < t.length ? '…' : '');
}
// sans accents, à la même longueur (les places restent justes)
const plat2 = t => String(t || '').toLowerCase().split('').map(c => c.normalize('NFD')[0]).join('');
const leJour = t => new Date(t).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ');
// cartes : [{ type, t, titre, passage }]
export const questionCartes = (cartes, dit, { liste = false, avant = '' } = {}) => `Voici des textes que quelqu'un a gardés.\n\n${cartes.map((c, k) => `[${k + 1}] ${c.type}, ${leJour(c.t)}, « ${court(c.titre, 80)} »\n${c.passage}`).join('\n\n')}\n\n${avant ? `On vient de parler de : ${court(avant, 200)}\n` : ''}Question : ${court(dit, 400)}\n\n${liste
  ? 'Réponds en français par une liste courte, un tiret par ligne, avec seulement ce que disent ces textes, et le numéro du texte entre crochets au bout de chaque ligne.'
  : 'Réponds en français, en une phrase, en tutoyant, avec les faits précis du texte qui y répond (ce qu\'il dit de faire, les noms, les nombres, les heures), puis écris le numéro de ce texte entre crochets. Exemple : Il faut deux tasses de farine. [3]'}\nSi aucun texte n'y répond, écris seulement NON.\n\nRéponse :`;
// → { texte, ks: [indices des cartes] } ou null
export function reponseCartes(rep, dit, n) {
  const ks = [...new Set([...String(rep || '').matchAll(/\[(\d{1,2})\]/g)].map(m => +m[1] - 1).filter(k => k >= 0 && k < n))];
  const t = reponseLue(String(rep || '').replace(/\s*\[\d{1,2}\](?:\s*,?\s*\[\d{1,2}\])*/g, '').replace(/\s+([.,])/g, '$1'), dit);
  return t ? { texte: t, ks } : null;
}

// ── est-ce une question dont la réponse est dans une carte ? ─────────────────
const INTERRO = / (?:combien|quoi|lequel|laquelle|lesquels|lesquelles|quel(?:le)?s?|comment|pourquoi|avant ou apres|(?:fallait|faut|j ai|c est|c etait|y a|il a|on a|elle a|ca|t as|tu as) tu) |(?: rendue?s? | rendu a | c est | c etait )ou | quand (?:deja |donc |ca )?$/;
const ORDRE = /^(?:(?:flora|ok|bon|pis|et|s il te plait|peux tu|tu peux|veux tu|j aimerais que tu|faudrait que tu|va donc|coudonc) )*(?:mets|avance|recule|pousse|relie|attache|lie|rassemble|reunis|fais (?:venir|moi venir)|emmene|amene|ramene|montre|ouvre|efface|supprime|enleve|jette|garde|note|pose|plante|ajoute|plie|range|grossis|agrandis|pars|lance|envoie|ecris|redige|traduis)\b/;
export const interroge = dit => !/ (?:tu (?:peux|pourrais)|peux tu|pourrais tu|veux tu) (?:m |me |nous )?(?!dire |trouver |savoir )\w+(?:er|ir|re) /.test(bord(dit)) && (/\?\s*$/.test(String(dit).trim()) || INTERRO.test(bord(dit))) && !ORDRE.test(plat(dit));
export const demandeListe = dit => / (?:fais|donne|dresse|sors|refais)\w*(?: moi)?(?: z| en| donc| toute?)* (?:la|une|les?|ma|mes) (?:liste|listes) /.test(bord(dit)) && (!/ (?:epicerie|courses|choses a faire) /.test(bord(dit)) || / (?:epicerie|courses) pour (?!moi )/.test(bord(dit)));
// compter des jours jusqu'à une chose, depuis elle, ou entre deux : pas « combien de temps au four »
export const demandeCalcul = dit => / (?:reste combien|combien (?:de |d )?(?:jours?|temps|semaines?|mois|dodos|annees?|ans)(?: il| reste| y| a)* (?:avant|d ici|depuis|jusqu|entre)|dans combien (?:de |d )?|d ici combien|(?:ca|cela) fait combien (?:de |d )?(?:jours?|temps|semaines?|mois|annees?|ans)|entre .* combien (?:de |d )?|a quand remonte) /.test(bord(dit).replace(/ jusqu a? /, ' jusqu ')) || / (?:pris|passe|ecoule) combien de (?:temps|jours) .* entre | entre .* (?:pris|passe|ecoule) combien /.test(bord(dit));

// ── « non, pas celle-là : celle de cet été » ─────────────────────────────────
export function reprise(dit) {
  const s = String(dit || '').trim(), m = s.match(/^(?:(?:ben|bah|mais|non|nan|eh|pis|et|ah)[ ,]+)*(?:pas (?:celle|celui|cette|ce|ça|ca)\b[^,.;:]*|c'est pas (?:ça|ca|celle|celui|la bonne|le bon)\b[^,.;:]*|l'autre|une autre|plut[ôo]t)\s*(?:[,.;:]\s*|\s+)?(.*)$/i);
  if (!m || mots(s).length > 14) return null;
  const reste = m[1].replace(/^(?:mais |plut[ôo]t |c'est |je (?:voulais|parlais) (?:dire |de )?)+/i, '').replace(/^(?:celle|celui|celles|ceux|l'autre)(?:-l[àa])?\s*/i, '').replace(/[.!?]+$/, '').trim();
  return { precise: reste };
}
// « recule-toi que je voie tout »
export const demandeTout = dit => / (?:tout|toute|tout au complet|toute ma vie|l ensemble|la carte au complet|toute la carte) (?!ce |ceux |celles |mes |les |qui )/.test(bord(dit)) && / (?:recule toi|eloigne toi|dezoome\w*|assez loin|de tres loin|d un coup|d un seul coup|vue d ensemble) /.test(bord(dit)) && !/ (?:sur|parle|parlent|relie\w*|lie\w*|deplac\w*|selectionn\w*|supprim\w*|effac\w*|rassembl\w*) /.test(bord(dit));

// un nombre qui n'est ni dans les textes ni dans la question a été inventé
const CHIFFRES = { deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, quinze: 15, vingt: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60, cent: 100 };
export function nombresSurs(rep, source) {
  const s = bord(source), a = new Set(['1', ...s.matchAll(/\d+/g)].map(m => String(+m[0])));
  for (const [m, n] of Object.entries(CHIFFRES)) if (s.includes(` ${m} `)) a.add(String(n));
  return [...String(rep).matchAll(/\d+/g)].every(m => a.has(String(+m[0])));
}
// sans numéro : la carte dont la réponse reprend le plus de mots
export function lesPlusProches(rep, cartes) {
  const m = new Set(contenu(rep).map(racine)), l = cartes.map(c => ({ c, n: contenu(`${c.titre} ${c.passage}`).map(racine).filter((x, k, t) => m.has(x) && t.indexOf(x) === k).length })).sort((a, b) => b.n - a.n);
  return l[0]?.n >= 2 && l[0].n > (l[1]?.n || 0) ? [l[0].c] : [];
}
// « note que le chien a peur de la souffleuse » → la note, sans l'ordre
export function noteQue(dit) {
  const m = String(dit || '').trim().match(/^(?:(?:flora|ok|bon)[ ,]+)*(?:note|[ée]cris|marque|garde)(?:[- ]moi)?(?: donc)?(?: (?:en note|quelque part|[àa] c[ôo]t[ée](?: d['’ ]elle)?|dessus|en dessous|dessous|en arri[èe]re))?\s*(?:que |qu['’]|:\s*)(.{8,400})$/i);
  return m ? m[1][0].toUpperCase() + m[1].slice(1).replace(/[\s,;]+$/, '') + (/[.!…]$/.test(m[1]) ? '' : '.') : null;
}

// ── « le dentiste est ajouté à l'agenda », quand rien n'a été fait ───────────
// Une petite IA dit que c'est fait. Sans geste derrière, la phrase tombe.
const FAIT = '(?:ajoutee?s?|notee?s?|enregistree?s?|gardee?s?|envoyee?s?|supprimee?s?|effacee?s?|creee?s?|posee?s?|plantee?s?|reliee?s?|attachee?s?|deplacee?s?|programmee?s?|activee?s?|mise?s? (?:a jour|dans|de cote|en)|changee?s?|modifiee?s?)';
const PRETEND = new RegExp(`(?:^| )(?:j ai (?:bien |deja )?${FAIT}|je l ai (?:bien )?${FAIT}|(?:est|sont) (?:maintenant |bien |desormais |deja )*${FAIT}|(?:c est|voila c est) (?:fait|note|bon c est note|regle|enregistre|envoye|ajoute))(?: |$)`);
const NIE = / (?:pas|rien|jamais|ne peux|n ai|n est|quand tu|si tu|tu as|tu avais) /;
export const pretend = phrase => !/\?\s*$/.test(phrase) && PRETEND.test(plat(phrase)) && !NIE.test(bord(phrase));
export function sansPretention(texte) {
  const l = String(texte || '').split(/(?<=[.!?…»])\s+|\n+/).filter(x => x.trim()), b = l.filter(x => !pretend(x));
  return b.length === l.length ? String(texte || '') : b.join(' ');
}

// combien de mots de la question sont dans un texte (« neuf étoiles filantes » : trois)
export function couverture(mots, texte) {
  const p = plat(texte), l = [...new Set(mots.map(m => { const x = plat(m), r = racine(x); return r.length >= 4 ? r : x; }))];
  return l.filter(x => (` ${p}`).includes(` ${x}`)).length;
}
// la réponse s'appuie-t-elle sur la question ? sinon, elle parle d'autre chose
export function appuyee(rep, carte, dit, siens = [], ici = []) {
  const t = plat(`${rep} ${carte ? `${carte.titre} ${carte.passage || ''}` : ''}`), la = l => l.filter(w => w.length > 3 && t.includes(racine(w).slice(0, 7))).length;
  const q = [...new Set(contenu(dit).filter(w => !GENERIQUES.has(racine(w))))];
  return !q.length || la(q) > 0 || la(ici) > 0 || la(siens.flatMap(s => plat(s).split(' '))) >= 2;
}
const GENERIQUES = new Set('combien temps chose truc fois jour deja quand comment pourquoi faire fait avoir etre mettre laisser laissait personne quelqu avant apres beau vieux mieux donne donner monde tout devant rendu passe'.split(' ').map(racine));

// « a revient dans combien de mes affaires », « combien de fois j'ai parlé de… »
export const demandeCompte = dit => / (?:dans combien d\w*(?: mes| ma)?|combien de (?:mes )?(?:fois|cartes|affaires|choses|notes|endroits|places)) /.test(bord(dit)) && !/ (?:combien de fois (?:par|qu il faut|il faut|faut)) /.test(bord(dit));
// « avant ou après la musique » → les deux choses comparées
export function avantOuApres(dit) {
  const m = plat(dit).match(/^(.*?) avant ou apres (?:que |d avoir |de )?(.+)$/);
  return m && mots(m[2]).length ? [m[1], m[2]] : null;
}
// raconter une période à une petite IA : des cartes nommées, pas des généralités
export const questionRecit = (cartes, dit, quand) => `Voici ce que quelqu'un a gardé dans son journal, ${quand} :\n${cartes.map(c => `- ${leJour(c.t)}, ${c.type} : ${court(c.titre, 90)}${c.extrait ? ` (${court(c.extrait, 110)})` : ''}`).join('\n')}\n\nIl demande : « ${court(dit, 300)} »\n\nRéponds-lui en français, en le tutoyant, en deux ou trois phrases. Nomme les choses précises de la liste (au moins quatre), dans l'ordre du temps. N'invente rien, et ne parle pas de « thèmes ».`;
// combien de ces cartes la réponse nomme
export const nommeesPar = (rep, cartes) => { const t = plat(rep); return cartes.filter(c => contenu(c.titre).filter(w => w.length > 4 && !/^(?:tiktok|video|photo|premier|petite?)$/.test(w)).some(w => t.includes(racine(w)))).length; };
// un peu de tout : chaque sorte et chaque sujet, étalés dans le temps
export function varier(cartes, n) {
  if (cartes.length <= n) return cartes.slice().sort((a, b) => a.t - b.t);
  const pris = [], vus = new Map(), reste = cartes.slice();
  while (pris.length < n && reste.length) {
    // la carte dont les mots ont été le moins vus, la plus loin des autres dans le temps
    let k = 0, m = Infinity;
    reste.forEach((c, i) => { const w = contenu(c.titre).map(racine), deja = w.reduce((s, x) => s + (vus.get(x) || 0), 0) / (w.length || 1) + (vus.get(`:${c.type}`) || 0) * 0.35 + (w.length < 2 ? 1 : 0); if (deja < m) { m = deja; k = i; } });
    const c = reste.splice(k, 1)[0]; pris.push(c); vus.set(`:${c.type}`, (vus.get(`:${c.type}`) || 0) + 1);
    for (const x of contenu(c.titre).map(racine)) vus.set(x, (vus.get(x) || 0) + 1);
  }
  return pris.sort((a, b) => a.t - b.t);
}
// « fais-moi un résumé de tout mon bout avec le violoncelle » : un sujet, lu et raconté tout de suite
export const demandeResume = dit => / (?:resum\w*|fais le tour|fais moi le tour|retrace\w*|raconte\w*) /.test(bord(dit)) && / (?:tout|toute|tous|toutes|du debut|depuis le debut|au complet|mon histoire|l histoire) /.test(bord(dit));
export const questionResume = (cartes, sujet) => `Voici ce que quelqu'un a gardé sur « ${sujet} », du plus ancien au plus récent.\n\n${cartes.map(c => `${leJour(c.t)}, ${c.type}, « ${court(c.titre, 80)} »\n${c.passage}`).join('\n\n')}\n\nRaconte-lui cette histoire en français, en le tutoyant, du début à maintenant : une phrase courte pour chacun de ces textes, avec sa date et un fait précis. N'invente rien.\n\nRéponse :`;
// « Voici l'histoire, racontée en français : » n'est pas l'histoire ; et les étoiles du markdown non plus
export const sansAnnonce = t => String(t || '').trim().replace(/^[^\n]{0,140}:\s*\n+/, m => /^(?:voici|voilà|bien sûr|d'accord|avec plaisir)/i.test(m) ? '' : m).replace(/\*\*/g, '').replace(/^\s*[*•]\s+/gm, '- ').replace(/\n{2,}/g, '\n').trim();

// la réponse parle-t-elle d'autre chose ? Une petite IA reconnaît bien ce cas-là (25 déc. 2026 : aucune
// bonne réponse écartée sur trente) ; lui demander si la réponse est bonne en écarte la moitié
export const questionAutreSujet = (dit, rep) => `Question : ${court(dit, 300)}\nRéponse : ${court(rep, 400)}\n\nLa réponse porte-t-elle sur un autre sujet que la question ? Réponds seulement OUI ou NON.`;

// « plus large », « de plus près » : la même vue, trois fois plus grande ou plus petite
export function elargir(dit, regard) {
  const p = bord(dit), large = / (?:plus large|trop serre\w*|trop (?:de )?pres|elargi\w*|dezoome\w*|recule toi un peu|plus loin autour|vois pas assez) /.test(p), pres = / (?:trop large|trop loin|resserre\w*|zoome\w*|de plus pres|plus serre) /.test(p) && !large;
  if ((!large && !pres) || !Number.isFinite(regard?.debut) || !Number.isFinite(regard?.fin) || / (?:photo|note|video|conversation|carte|texte) /.test(p)) return null;
  const milieu = (regard.debut + regard.fin) / 2, demi = Math.max(432e5, (regard.fin - regard.debut) / 2 * (large ? 3 : 1 / 3));
  return { debut: milieu - demi, fin: milieu + demi };
}
// « garde Orion pis la bûche, les deux autres tu peux les jeter » → celles qui restent, et le geste des autres
export function saufCelles(dit) {
  const s = String(dit || '').trim(), geste = / (?:jet\w*|efface\w*|supprime\w*|enleve\w*|debarrass\w*|poubelle|corbeille) /.test(bord(s)) ? 'effacer' : / (?:recul\w*|au fond|en arriere) /.test(bord(s)) ? 'reculer' : null;
  const m = geste && (s.match(/(?:garde|laisse)(?:-moi| moi)?(?: juste| seulement)?\s+(.+?)\s*[,;.]\s*(?:et |pis )?(?:[^,;.]*?)(?:les? (?:deux |trois |quatre |cinq )?autres?|le reste)(?![\wé])/i) || s.match(/(?:tou(?:t|te|tes|s)|le reste)(?: [^,;.]*?)?\s+(?:sauf|except[ée]|[àa] part)\s+(.+?)\s*[.!]*$/i));
  if (!m) return null;
  return { geste, gardees: m[1].split(/\s*(?:,|\set\s|\spis\s)\s*/i).map(x => x.trim()).filter(x => mots(x).length) };
}
// « l'histoire de mon pain, des premiers essais à maintenant » → « mon pain »
export function sujetDe(dit) {
  const m = String(dit || '').match(/(?:histoire|r[ée]sum[ée]|tour|bout|parcours|aventure)s?\s+(?:de |du |des |d['’]|avec |sur )(.+?)(?=\s*(?:[,;.!?]|du d[ée]but|depuis|jusqu|$))/i);
  return m ? m[1].replace(/^tou(?:t|te|s|tes)\s+/i, '').replace(/^(?:mon|ma|mes) (?:bout|histoire|affaire)s? (?:avec|sur|de) /i, '').trim() : '';
}
// « j'avais mis quoi comme vidéos » : celles de ce temps-là, une par une
export const demandeLesquelles = dit => / (?:quoi comme|quels?|quelles?|lesquel(?:le)?s|c est quoi (?:les|mes)|c etait quoi (?:les|mes)|(?:mis|garde|pris|note|ecrit) quoi) /.test(bord(dit)) && !/ (?:combien|pourquoi|comment|dis\w*|parl\w*) /.test(bord(dit));
export const auRevoir = dit => / (?:bye|je te laisse|bonne nuit|bonne journee|bonne soiree|a demain|a la prochaine|a plus tard|on se reparle) /.test(bord(dit)) && mots(dit).length <= 18 && !/ (?:garde\w*|note|montre\w*|retrouve\w*|efface\w*|supprime\w*|quand|combien) /.test(bord(dit));

// « comment s'appelait… », « c'était quoi son nom » : une réponse porte un nom, et pas un de ceux de la question
export const demandeNom = dit => / (?:s appel\w+|(?:son|leur) nom|nom (?:de la personne|du gars|de la dame|de famille)) /.test(bord(dit)) && !/ (?:affaire|chose|truc|patente|plante|recette) /.test(bord(dit));
export function nomNeuf(rep, dit) {
  const deja = new Set(mots(dit));
  return String(rep || '').split(/(?<=[.!?:])\s+/).some(ph => ph.split(/[\s'’«»",;()]+/).slice(1).some(w => /^\p{Lu}\p{Ll}+/u.test(w) && !deja.has(plat(w)) && !/^(?:Claude|Gemini|Perplexity)$/.test(w))) || /[«"]\s*\p{Lu}/u.test(rep);
}

// « le gars y prenait quoi à la place » : une question sur le passé, pas un souvenir raconté
export const questionAuPasse = dit => interroge(dit) && !/ (?:pas|plus|jamais|sais|savais|savait|savions) (?:trop |vraiment |tellement )?(?:quoi|comment|pourquoi|combien|ou|quand) /.test(bord(dit));

// « l'été de mes huit ans », quand elle dit son année de naissance : l'année où ça s'est passé
const AGES = 'zero un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix_sept dix_huit dix_neuf vingt'.split(' ');
export function anneeDAge(dit) {
  const p = bord(dit).replace(/ dix (sept|huit|neuf) /g, ' dix_$1 '), ne = p.match(/ (?:ne|nee|suis|naissance) (?:en |de |du )*((?:19|20)\d\d) /), a = p.match(/ (?:mes|avais|j avais|a l age de|a) (\w+) ans /);
  if (!ne || !a) return null;
  const n = /^\d+$/.test(a[1]) ? +a[1] : AGES.indexOf(a[1]);
  return n >= 0 && n <= 110 ? { annee: +ne[1] + n, mois: / ete /.test(p) ? 7 : / hiver /.test(p) ? 1 : / automne /.test(p) ? 10 : / printemps /.test(p) ? 4 : 7 } : null;
}
export const sansNaissance = t => { const s = String(t || '').replace(/^\s*(?:moi[ ,]+)?je suis (?:n[ée]e?|n[ée]·e)?\s*(?:de|en|du)\s+(?:19|20)\d\d\s*[.,;]\s*/i, ''); return s ? s[0].toUpperCase() + s.slice(1) : s; };
// « combien… ? » : une réponse sans aucun nombre n'en est pas une
const EN_LETTRES = / (?:une? (?:seule?|heure|fois|jour|journee|semaine|mois|an|annee|minute|seconde|tasse|cuillere|dollar|piasse|carte|photo|note|video)|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingt\w*|trente|quarante|cinquante|soixante|cent|cents|mille|douzaine|dizaine|quinzaine|vingtaine|moitie|quart|demie?|aucune?) /;
export const manqueLeNombre = (dit, rep) => / combien /.test(bord(dit)) && !/\d/.test(rep) && !EN_LETTRES.test(bord(rep));
// une fleur que personne n'a demandée : la phrase est une question, sans un mot pour garder ou écrire
export const nEcritPas = dit => interroge(dit) && !/ (?:gard\w*|not\w*|ecri\w*|pos\w*|plant\w*|fleurs?|retiens|marqu\w*|mets|ajout\w*|conserv\w*|resum\w*|redig\w*) /.test(bord(dit));
// « mes deux conversations sur le sommeil » → 2
export const combienVoulues = dit => { const m = bord(dit).match(/ (?:mes|les|ces) (deux|trois|quatre|cinq) (?:\w+ )?(?:conversations?|notes?|photos?|videos?|cartes?) /); return m ? NOMBRES[m[1]] : 0; };
// « ma plus vieille carte », « ma toute première photo »
export const laPlusVieille = dit => / (?:ma|mon|la) (?:plus (?:vieille|ancienne)|toute premiere) (?:carte|chose|affaire|photo|note|video|conversation) /.test(bord(dit)) && !/ (?:sur|de|du|des|avec|ou) (?!ma |mon |toutes? )\w+ $/.test(bord(dit));
// « oups, c'est trop gros, remets-la comme avant » : le contraire du dernier geste sur une carte
export const commeAvant = dit => / (?:remets?|remettre|ramene) (?:la|le|les|ca) (?:donc )?(?:comme (?:avant|c etait|elle etait|il etait|elles etaient)|a sa (?:place|taille|grosseur)) /.test(bord(dit)) || /^ (?:oups |non |ben |bon )*c est (?:ben |bien )?trop (?:gros|grosse|petit|petite) /.test(bord(dit));
