// La voie courte : quand la page est claire et les cartes choisies, le geste se prépare sans la
// grande question à l'IA. Trois fois plus vite sur le téléphone, et plus sûr avec une petite IA.
//
//   morceaux(dit)   « avance la belle miche puis recule l'autre » → deux ordres, traités un à un ;
//   geste(page, …)  la page, la phrase et les cartes suffisent-elles ? → [phrase, geste, arguments] ;
//   memoire(dit)    « oublie pas que mon frère est allergique » → ce qu'il faut retenir, avec ses mots.
//
// Logique seule : flora-cerveau.js vérifie le geste (verifier) et le propose comme les autres.
// Essai : outils/tests/test_flora_court.mjs.
import { plat } from './flora-apprend.js?v=20261229-2';
import { raconte } from './flora-wiki.js?v=20261226-2';

const court = (t, n) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
const jourDe = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const enMots = t => new Date(t).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ');
const nomme = c => `« ${court(c.titre, 60)} »${Number.isFinite(c.t) ? ` (${enMots(c.t)})` : ''}`;
const nommees = l => l.length <= 3 ? l.map(nomme).join(l.length === 2 ? ' et ' : ', ') : `${l.length} cartes, de ${enMots(Math.min(...l.map(c => c.t)))} à ${enMots(Math.max(...l.map(c => c.t)))}`;

// une question attend des mots, pas un geste
const QUESTION = /\?\s*$|^(?:flora )?(?:est ce|es tu|as tu|peux tu me dire|quel|quelle|quand|combien|pourquoi|comment|qui|que|qu|c est quoi|c etait|ca fait|il y a t il|y a t il)\b| (?:c est quoi|c etait quoi|c etait quand|ca donnait quoi|lequel deja|laquelle deja) /;
export const estQuestion = dit => QUESTION.test(String(dit || '').trim()) || QUESTION.test(` ${plat(dit)} `) || QUESTION.test(plat(dit));

// ── plusieurs ordres dans une phrase ─────────────────────────────────────────
const VERBE = /\b(?:avance\w*|recule\w*|gross\w*|agrandi\w*|rapetiss\w*|pousse\w*|tasse\w*|mets|met|range\w*|relie\w*|attache\w*|lie|lies|rassembl\w*|reunis\w*|fais|emmene\w*|amene\w*|ramene\w*|montre\w*|ouvre\w*|efface\w*|supprime\w*|jette\w*|garde\w*|note\w*|ecri[st]?|pose\w*|plante\w*|ajoute\w*|plie\w*|deplie\w*|retiens|cherche\w*|trouve\w*|va|vas|reviens|vide\w*|entoure\w*|approche\w*|resume\w*|lis|raconte\w*)\b/;
export function morceaux(dit) {
  const l = String(dit || '').split(/\s*(?:[,;.]\s*)?\b(?:et (?:puis|apr[eè]s|ensuite)|puis (?:apr[eè]s|ensuite)|puis|pis (?:apr[eè]s|ensuite)|pis|ensuite|apr[eè]s ça|et)\b\s*,?\s*/i).map(x => x.trim()).filter(Boolean);
  if (l.length < 2 || l.length > 3) return null;
  // chaque morceau a son verbe ; « recule l'autre » garde celui d'avant (« en avant » … « en arrière »)
  const bons = l.map((x, k) => VERBE.test(plat(x)) ? x : k && /\ben (?:avant|arriere)\b/.test(plat(x)) ? `mets ${x}` : null);
  return bons.every(Boolean) ? bons : null;
}
// « attache-les ensemble », « mets-les dans mon bouquet » : ce morceau parle des cartes du précédent
export const parleDesMemes = dit => { const p = ` ${plat(dit)} `; return / (?:les|la|le|ca|l) (?:ensemble|au|dans|a|en|tous|toutes) | (?:attache|relie|lie|mets|garde|ajoute|range|avance|recule|ouvre|efface|jette|rassemble)s? (?:les|la|le|ca|l) (?:$|ensemble|dans|au|en|tous|toutes|aussi)/.test(p) && p.trim().split(' ').length <= 7; };

// ── retenir ──────────────────────────────────────────────────────────────────
const RETENIR = /^\s*(?:flora[ ,]+)?(?:s'il te pla[iî]t[ ,]+)?(?:retiens|souviens[- ]toi|rappelle[- ]toi|(?:n')?oublie (?:pas|jamais)|sache|garde en t[êe]te|faut que tu (?:saches|retiennes)|mets[- ]toi dans la t[êe]te)(?: bien)?(?: de ça| ça)?\s*[:,]?\s*(?:que |qu'|qu’)/i;
export function memoire(dit) {
  const s = String(dit || '').trim();
  if (!RETENIR.test(s) || /\?\s*$/.test(s)) return null;
  const t = s.replace(RETENIR, '').trim();
  return t.length >= 6 && t.length <= 300 ? t[0].toUpperCase() + t.slice(1) + (/[.!…]$/.test(t) ? '' : '.') : null;
}

// ── « la deuxième », « la dernière » : celles dont on vient de parler ────────
const RANGS = [['premiere', 'premier', '1re', '1er'], ['deuxieme', 'seconde', 'second', '2e'], ['troisieme', '3e'], ['quatrieme', '4e'], ['cinquieme', '5e'], ['sixieme', '6e']];
export function rang(dit, n) {
  const w = plat(dit).split(' ');
  if (!n || w.length > 9 || / (?:fois|annee|semaine|note|video|photo|conversation) /.test(` ${w.join(' ')} `)) return -1;
  if (/\b(?:la|le) derni(?:er|ere)\b/.test(w.join(' '))) return n - 1;
  const k = RANGS.findIndex(l => l.some(x => w.includes(x)));
  return k >= 0 && k < n ? k : -1;
}

// ── le geste ─────────────────────────────────────────────────────────────────
const SEULS = { disperser: 'Je les renvoie à leur place ?', allerAuPresent: 'Je t\'emmène au présent ?', revenir: 'Je te ramène où tu étais ?', deplier: 'Je déplie le temps ?' };
const RECUL = / (?:rapetiss\w*|plus petite?s?|recul\w*|arriere|fond|loin|derriere|pousse\w*|tasse\w*|moins (?:visible|present\w*)) /, AVANCE = / (?:gross\w*|agrandi\w*|plus gros\w*|plus grande?s?|avanc\w*|avant|devant|pres|proche|important\w*|ressort\w*) /;
// cartes : celles qui ont été choisies (ou trouvées à coup sûr) ; sorte : « mes photos »
export function geste(page, { dit = '', per = null, cartes = [], sorte = '', loin = false } = {}) {
  const G = page?.gestes || [], p = ` ${plat(dit)} `, n = cartes.length, ids = cartes.map(c => c.id), dates = per && { debut: jourDe(per.debut), fin: jourDe(per.fin) };
  const g = G[0];
  if (!g) return null;
  if (SEULS[g]) return [SEULS[g], g, {}];
  if (g === 'cadrer') return per ? ['Je t\'y emmène ?', g, dates] : null;
  if (g === 'retenir') { const t = memoire(dit); return t ? ['Je le retiens ?', g, { texte: t }] : null; }
  if (g === 'ranger') return sorte || per ? ['Je te les montre en tas, et tu me dis ce qui va ensemble ?', g, { ...(sorte ? { sorte } : {}), ...dates }] : null;
  // un souvenir : ses mots à elle, à leur époque
  if (g === 'poserFleur') return per && raconte(dit, { passe: true }) ? ['Je garde ça à cette époque, avec tes mots ?', g, { texte: String(dit).trim(), t: jourDe(per.debut) }] : null;
  if (g === 'bouquet') {
    if (/ (?:vide\w*|recommence\w*) /.test(p)) return ['Je vide le bouquet ?', g, { geste: 'vider' }];
    const geste = / (?:retir\w*|enlev\w*|ote\w*|sors) /.test(p) ? 'retirer' : 'mettre';
    return n ? [`${geste === 'mettre' ? 'Je mets dans ton bouquet' : 'Je retire de ton bouquet'} ${nommees(cartes)} ?`, g, { geste, ids: ids.slice(0, 20) }] : null;
  }
  if (g === 'avancer' || g === 'reculer') {
    const vers = RECUL.test(p) ? 'reculer' : AVANCE.test(p) ? 'avancer' : null;
    return n && vers ? [`${vers === 'avancer' ? 'J\'avance' : 'Je recule'} ${nommees(cartes)} ?`, vers, { ids: ids.slice(0, 12) }] : null;
  }
  if (g === 'effacer') return n === 1 ? [`C'est ${nomme(cartes[0])}. Je la mets à la corbeille ?`, g, { ids }] : null;
  if (g === 'ouvrir') return n === 1 ? [`J'ouvre l'original de ${nomme(cartes[0])} ?`, g, { id: ids[0] }] : null;
  if (g === 'relier') return n >= 2 && !/ (?:deli\w*|defai\w*|enlev\w*|retir\w*) /.test(p) ? [`Je relie ${nommees(cartes)} ?`, g, { ids: ids.slice(0, 12) }] : null;
  if (g === 'plier') return n === 2 ? [`Je plie le temps entre ${nommees(cartes)} ?`, g, { ids }] : null;
  if (g === 'rassembler') return n > 1 ? [`Je rassemble près de toi ${nommees(cartes)} ?`, g, { ids: ids.slice(0, 40) }] : n ? [`Il n'y en a qu'une : ${nomme(cartes[0])}. Je t'y emmène ?`, 'voler', { id: ids[0] }] : null;
  if (g === 'montrer') return n ? [`Je les entoure : ${nommees(cartes)} ?`, g, { ids: ids.slice(0, 12) }] : null;
  if (g === 'voler') return n === 1 ? [`${loin ? 'Je ne trouve pas ça avec tes mots. Le plus proche :' : 'C\'est'} ${nomme(cartes[0])}. Je t'y emmène ?`, g, { id: ids[0] }] : null;
  return null;
}
// les gestes qui demandent plusieurs cartes à la fois
export const plusieurs = (page, dit = '') => / (?:les|mes|ces|tes) (?:deux|trois|quatre|cinq|six) /.test(` ${plat(dit)} `) || ['rassembler', 'relier', 'bouquet', 'montrer', 'plier'].includes(page?.gestes?.[0]) || (/ entre /.test(` ${plat(dit)} `) && page?.lectures?.[0] === 'calculer');
