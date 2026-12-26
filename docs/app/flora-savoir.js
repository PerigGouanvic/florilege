// Ce que Flora sait, fait et guette, en conversation (Perig, 25 déc. 2026).
//
// Tout ce que le harnais garde se voit et se change en le disant à Flora, sans l'IA :
//   « retiens que… », « qu'est-ce que tu as appris ? », « oublie que… »      flora-apprend.js
//   « quand je dis X, fais Y », « char veut dire voiture »                    flora-apprend.js
//   « ton wiki », « endors la page… », « ajoute une page : … »                flora-wiki.js
//   « tes pièces », « allume la pièce… »                                      flora-pieces.js
//   « fais-moi un dossier sur… », « mes missions »                            flora-mission.js
//   « guette… », « chaque semaine, fais-moi un bilan », « mes veilles »       flora-veilles.js
//   « qu'est-ce que tu fais sans demander ? »                                 flora-confiance.js
//   « qu'est-ce que tu avais sous les yeux ? »                                la trace du cerveau
//
// Et ce que Flora propose d'elle-même (retenir une chose, faire sans demander, une veille) va
// dans ses nouvelles : ce que personne n'a demandé sort du fil.
//
// Les phrases se lisent par des fonctions pures (essai : outils/tests/test_flora_savoir.mjs) ;
// brancher() les relie à la bulle, avec ou sans la carte.

import { emettre, ecouter, laScene, CLES } from './flora-contrat.js';
import * as apprend from './flora-apprend.js?v=2';
import { EN_MOTS } from './flora-pouvoirs.js?v=20261226-3';
import * as wiki from './flora-wiki.js?v=20261226-2';
import * as pieces from './flora-pieces.js?v=20261226-2';
import * as confiance from './flora-confiance.js?v=20261226-2';
import * as veilles from './flora-veilles.js?v=20261226-2';
import * as missions from './flora-mission.js?v=20261226-2';
import { RECETTES, recetteDe, rythmeDe } from './flora-recettes.js?v=1';
import { periodeDans } from './flora-periodes.js?v=1';
import { jour, court } from './flora-consigne.js?v=20261226-2';

const plat = apprend.plat;
const CLE_CARTES = 'florilege-flora-missions-cartes';   // { mission: la carte de la bulle qui la montre }
const CLE_TRACE = 'florilege-flora-trace';

// ── les phrases ──────────────────────────────────────────────────────────────
const AVANT = '^(?:(?:ok|bon|alors|et|oui|flora|stp|svp|s\'il te pla[iî]t|dis[- ]moi|dis)[ ,]+)*';
const net = t => String(t || '').replace(/[’]/g, '\'').replace(/\s+/g, ' ').trim();
const sansFin = t => t.replace(/[\s.!…]+$/, '').replace(/(?:,? (?:stp|svp|s'il te pla[iî]t|merci|flora))+$/i, '').trim();
const guillemets = t => t.replace(/^[«"“'\s]+|[»"”'\s]+$/g, '').trim();
const re = (s, f = 'iu') => new RegExp(AVANT + s, f);

// « retiens que ma sœur s'appelle Léa » → « Ma sœur s'appelle Léa. »
const RETENIR = re('(?:(?:peux-tu |tu peux |je veux que tu )?(?:retiens|retenir|retiennes|note|noter|souviens-toi|te souvenir|rappelle-toi|apprends|n\'oublie (?:pas|jamais))(?: bien)?(?: une chose)?(?: :| que| qu\')) ?(.+)$');
export function demandeRetenir(texte) {
  const t = net(texte), m = t.match(RETENIR);
  if (!m || /→|->|=>|\bs'écrit\b|\bdevient\b/.test(t) || /\?$/.test(t)) return null;
  if (/^(?:ok|bon|alors|et|oui|flora)?[ ,]*(?:note|noter) :/i.test(t)) return null;   // « note : … » est une note à poser
  const x = sansFin(m[1]);
  return x.split(' ').length < 2 || x.length > 400 ? null : x.replace(/^\p{L}/u, c => c.toUpperCase()) + '.';
}
const SAVOIR = /^(?:flora )?(?:(?:qu est ce que|qu|que|ce que|montre(?: moi)?(?: tout)? ce que|dis moi ce que) (?:tu )?(?:as (?:tu )?(?:appris|retenu)|sais(?: tu)?|retiens(?: tu)?|te rappelles)(?: (?:de|sur) moi)?|(?:montre(?: moi)? )?(?:ta memoire|tes souvenirs de moi)|ce que tu sais de moi)$/;
export const demandeSavoir = t => { const p = plat(t); return SAVOIR.test(p) && !/^(?:que|qu est ce que) (?:tu )?sais(?: tu)?$/.test(p); };   // « qu'est-ce que tu sais faire » est au guide
const OUBLIER = re('(?:peux-tu |tu peux |je veux que tu )?oublie[rs]?(?: donc)?(?: ce que je t\'ai dit (?:sur|de)| que| qu\'| :)? ?(.+)$');
export function demandeOublier(texte) {
  const m = net(texte).match(OUBLIER), x = m && guillemets(sansFin(m[1]));
  return !x || /^(?:ça|cela|ce|pas|la clé|ma clé|ta clé|le|la|les|tout)$/i.test(x) || /\?$/.test(texte) ? null : x;
}
// « quand je dis « la routine », rassemble mes notes du matin »
export function demandeRegle(texte) {
  const m = net(texte).match(re('(?:quand|lorsque|si) je (?:te )?dis (?:[«"“] ?(.+?) ?[»"”]|([^,:]{1,60}?)) ?[,:]? ?(?:alors |ça veut dire |c\'est (?:que|pour) |je veux |tu )?(?<=[,:»"” ])(\\S.{3,})$'));
  if (!m || /\?$/.test(net(texte))) return null;
  const dis = guillemets(m[1] || m[2]), fais = sansFin(m[3]);
  return !m[1] && !/[,:]/.test(net(texte)) ? null : { dis, fais };
}
export function demandeMots(texte) {
  const t = net(texte);
  if (/\?$/.test(t) || t.split(' ').length > 14) return null;
  const m = t.match(re('(?:pour moi,? |chez moi,? )?[«"“]? ?([^«»"“”]{2,40}?) ?[»"”]?,? (?:(?:ça )?veut dire|c\'est (?:la même chose|pareil) que|c\'est comme dire|signifie) (?:aussi )?[«"“]? ?([^«»"“”]{2,40}?) ?[»"”]?$'));
  const sans = x => guillemets(sansFin(x)).replace(/^(?:l[ea]s?|un|une|des|du|mon|ma|mes) |^l'/i, '');
  if (!m || /^(?:ça|cela|ce|qu.*|est|je|tu|il|elle)$/i.test(m[1])) return null;
  const a = sans(m[1]), b = sans(m[2]);
  return a && b && plat(a) !== plat(b) && a.split(' ').length <= 4 && b.split(' ').length <= 4 ? { a, b } : null;
}
export function demandeWiki(texte) {
  const t = net(texte), p = plat(t);
  if (/^(?:flora )?(?:(?:montre|ouvre|voir|dis|liste)(?: moi)? )?(?:ton wiki|(?:toutes )?(?:les|tes) pages(?: (?:de|du) (?:ton )?wiki)?)$/.test(p)) return { quoi: 'liste' };
  let m = t.match(re('(?:ajoute|écris|crée|fais)(?:-moi)? (?:une |la )?(?:nouvelle )?page(?: (?:à|dans|de) (?:ton|le) wiki)? ?:? ?([\\s\\S]+)$'));
  if (m) {   // le nom, puis le texte : à la ligne, après « : » ou après un point
    const brut = String(texte).slice(String(texte).search(/page/i)).replace(/^page(?:s)?(?: (?:à|dans|de) (?:ton|le) wiki)?\s*:?\s*/i, ''), k = brut.search(/\n|\s?:\s|\.\s/);
    // « écris une page sur mon jardin » demande un texte, pas une page du wiki
    if (!/wiki/i.test(t) && (k < 0 || !/^\S.*page(?:s)? ?:/i.test(t) && /^(?:sur|de|du|des|qui|à)\b/i.test(brut))) return null;
    return k < 0 ? { quoi: 'ajouter', nom: guillemets(brut) } : { quoi: 'ajouter', nom: guillemets(brut.slice(0, k)), texte: brut.slice(k + 1).replace(/^[\s:.]+/, '').trim() };
  }
  m = p.match(/^(?:flora )?(reveille|active|allume|endors|desactive|eteins|retire|enleve|supprime|montre(?: moi)?|ouvre|lis)(?: moi)? (?:la |ta |cette )?page (.+)$/);
  return m ? { quoi: /^(?:reveille|active|allume)$/.test(m[1]) ? 'reveiller' : /^(?:endors|desactive|eteins)$/.test(m[1]) ? 'endormir' : /^(?:montre|ouvre|lis)/.test(m[1]) ? 'voir' : 'retirer', nom: m[2] } : null;
}
export function demandePieces(texte) {
  const p = plat(texte);
  if (/^(?:flora )?(?:(?:montre|liste|voir)(?: moi)? )?(?:(?:tes|les) pieces(?: (?:de|du) (?:ton |ta )?(?:harnais|cerveau|tete))?|ton harnais)$/.test(p)) return { quoi: 'liste' };
  const m = p.match(/^(?:flora )?(allume|active|reveille|eteins|desactive|endors|remets) (?:la |ta )?piece (.+)$/);
  return m ? { quoi: /^(?:allume|active|reveille)$/.test(m[1]) ? 'allumer' : m[1] === 'remets' ? 'origine' : 'eteindre', nom: m[2] } : null;
}
export function demandeVeille(texte) {
  const t = net(texte), p = plat(t);
  if (/^(?:flora )?(?:(?:montre|liste)(?: moi)? )?(?:(?:mes|tes|les) veilles|(?:qu est ce que|que) (?:tu guettes|guettes tu)|ce que tu guettes)$/.test(p)) return { quoi: 'liste' };
  if (/\?$/.test(t)) return null;
  let m = t.match(re('(?:guette|surveille)(?:-moi)? (?:quand je (?:re)?parle (?:de |du |des |d\')|tout ce qui (?:parle|touche) (?:de |du |des |d\'|à |au )|le sujet (?:de |du )?)?(.+)$'))
    || t.match(re('(?:dis-(?:le-)?moi|préviens-moi|avertis-moi|fais-moi signe|dis-le-moi) (?:quand|dès que|si|chaque fois que|la prochaine fois que) je (?:re)?parle(?:rai)? (?:de |du |des |d\')(.+)$'));
  if (m) { const s = guillemets(sansFin(m[1])).replace(/^(?:l[ea]s? |l'|mon |ma |mes )/i, ''); return s && s.length <= 80 ? { quoi: 'ajouter', args: { sujet: s } } : null; }
  const debut = t.match(re('(?:(?:chaque|tous les|toutes les) (semaines?|mois|lundis?|mardis?|mercredis?|jeudis?|vendredis?|samedis?|dimanches?)(?: soirs?| matins?)?)[ ,]+(.+)$'));
  m = debut || t.match(re('(.+?) (?:chaque|tous les|toutes les) (semaines?|mois|lundis?|mardis?|mercredis?|jeudis?|vendredis?|samedis?|dimanches?)(?: soirs?| matins?)?$'));
  if (!m) return null;
  const rythme = rythmeDe(debut ? m[1] : m[2]), quoi = debut ? m[2] : m[1];
  if (!/\b(?:fais|prépare|propose|écris|donne|rappelle|résume)/i.test(quoi)) return null;   // « chaque dimanche, je vois ma mère » n'est pas une demande
  const sujet = (sansFin(quoi).match(/ (?:sur|à propos de) (.+)$/i) || [])[1];
  return { quoi: 'ajouter', args: { rythme, recette: recetteDe(quoi) || 'bilan', ...(sujet ? { sujet: guillemets(sujet).slice(0, 80) } : {}) } };
}
// Une mission demandée en toutes lettres → { recette, sujet?, debut?, fin? }, ou { quoi: 'liste' }
const FAIS = '(?:(?:peux-tu |tu peux |pourrais-tu |j\'aimerais que tu |je veux que tu |je voudrais (?:que tu )?)?(?:me )?(?:fais|faire|fasses|prépare[rs]?|écri(?:s|re|ves)|monte[rs]?|rassemble)(?:-moi|-le-moi)?|je (?:veux|voudrais)|mission :?|il me faut) ';
export function demandeMission(texte, maintenant = Date.now()) {
  const t = sansFin(net(texte).replace(/\s*\?$/, '')), p = plat(t);
  if (/^(?:flora )?(?:(?:montre|liste)(?: moi)? )?(?:mes|tes|les) missions$|^(?:flora )?ou en (?:es tu|est (?:ma|ta|la) mission|sont (?:mes|tes|les) missions)$/.test(p)) return { quoi: 'liste' };
  const essais = [
    ['dossier', re(FAIS + '(?:un |le |mon |petit )*dossier(?: complet)? (?:sur |de |du |à propos (?:de |du |d\')|d\')(.+)$')],
    ['bilan', re(FAIS + '(?:un |le |mon |petit )*(?:bilan|point) (?:de |du |des |sur |d\')(.+)$')],
    ['chronologie', re('(?:' + FAIS + '(?:la |une |ma )?(?:chronologie|ligne de temps) (?:de |du |des |sur |d\')|retrace(?:-moi)? (?:l\'histoire (?:de |du |des |d\')|les étapes (?:de |du |des |d\'))?)(.+)$')],
    ['questions', re('(?:(?:relève|retrouve|liste|cherche|montre)(?:-moi)? |quelles sont )(?:les |mes |toutes les )?questions (?:que j\'ai laissées )?(?:restées )?(?:encore )?(?:ouvertes|en suspens|sans réponse)(?: (?:sur |dans |de |du |à propos de )(.+))?$')],
    ['preparer', re('(?:prépare(?:-moi)?|aide-moi à préparer|je veux préparer|je prépare) (?:pour )?(?:mon |ma |le |la |un |une )?((?:prochain |prochaine )?(?:rendez-vous|rencontre|réunion|visite|entretien|séance)\\b.+)$')],
    ['croiser', re('(?:croise|recoupe)(?:-moi)? (?:les voix|ce que (?:les ia|mes conversations|chaque ia|elles) (?:en )?disent|mes conversations) (?:sur |de |du |à propos de )(.+)$')],
  ];
  for (const [recette, r] of essais) {
    const m = t.match(r);
    if (!m) continue;
    const reste = guillemets(m[1] || ''), per = periodeDans(reste, maintenant) || (recette === 'questions' && !reste ? { debut: maintenant - 30 * 864e5, fin: maintenant, mots: '' } : null);
    let sujet = reste;
    if (per?.mots) {   // la période sort du sujet : « mon jardin en 2025 » → « mon jardin »
      const w = plat(reste).split(' '), hors = plat(per.mots).split(' '), k = w.findIndex((_, i) => hors.every((h, j) => w[i + j] === h));
      const bruts = reste.split(/[\s'-]+/);
      sujet = k >= 0 && bruts.length === w.length ? [...bruts.slice(0, k), ...bruts.slice(k + hors.length)].join(' ') : reste;
      sujet = sujet.replace(/(?:^| )(?:en|de|du|des|depuis|pendant|dans|pour|cette|cet|ce|la|le|l|d|sur|au|aux|à)$/i, '').trim();
      if (!apprend.contenu(sujet).filter(x => !hors.includes(x)).length) sujet = '';
    }
    sujet = sujet.replace(/^(?:l[ea]s? |l'|mon |ma |mes )/i, '').slice(0, 80);
    if (recette === 'preparer') sujet = (sujet.match(/(?:avec|chez|pour|sur) (?:l[ea]s? |l'|mon |ma |mes )?(.+)$/i) || [, sujet])[1];
    if (!sujet && !per) return null;
    return { recette, ...(sujet ? { sujet } : {}), ...(per ? { debut: per.debut, fin: per.fin } : {}) };
  }
  return null;
}
export const demandeConfiance = t => /^(?:flora )?(?:(?:montre(?: moi)?|dis moi) )?(?:qu est ce que|ce que|que) (?:tu )?(?:fais|peux faire)(?: tu)? sans (?:me )?demander(?: la permission)?$|^(?:flora )?(?:redemande|demande) moi (?:toujours|chaque fois|avant)(?: avant)?$|^(?:flora )?(?:ne fais (?:plus )?rien|arrete de faire) (?:quoi que ce soit )?sans (?:me )?demander$/.test(plat(t));
export const demandeTrace = t => /^(?:flora )?(?:qu est ce que tu (?:avais|as)(?: eu)? sous les yeux|qu avais tu sous les yeux|pourquoi (?:tu as|as tu) (?:repondu|dit|fait) ca|qu est ce que tu as (?:lu|regarde|en tete)|(?:montre(?: moi)?|dis moi) ce que tu as (?:lu|regarde|en tete|sous les yeux))$/.test(plat(t));
export const demandeNeuf = t => /^(?:flora )?(?:(?:on )?(?:repart|recommence|repartons|recommencons) (?:a neuf|a zero)|nouvelle conversation|oublie (?:notre|cette|la) conversation|(?:on )?change de sujet)$/.test(plat(t));

// le meilleur fait pour « oublie que… » : assez de mots en commun
export function faitsVises(m, mots) {
  const r = new Set(apprend.racines(mots));
  return m.faits.map(f => ({ f, s: apprend.racines(f.texte + ' ' + (f.sujet || '')).filter(x => r.has(x)).length / Math.max(1, r.size) })).filter(x => x.s >= 0.5).sort((a, b) => b.s - a.s).map(x => x.f).slice(0, 5);
}

// ── la conversation ──────────────────────────────────────────────────────────
const n0 = (n, un, plus = un + 's') => `${n.toLocaleString('fr-CA')} ${n > 1 ? plus : un}`;
// intercepter, direChoix, remplacerChoix : ceux de flora.js ; dire(texte) ; planter(texte, t) ;
// ouvrirVue() : refermer la bulle pour regarder l'espace ; seule : sans la carte.
export function brancher({ intercepter, direChoix, remplacerChoix, dire, planter, ouvrirVue = () => {}, seule = false, stock = globalThis.localStorage, maintenant = () => Date.now(), delaiVeilles = 6000 }) {
  const PLEIN = 'Je n\'ai pas pu le garder dans le téléphone (plus de place ?).';
  const FERMEE = 'Ta carte n\'est pas ouverte ici. Ouvre Florilège (**↗**, en haut) et redemande-le-moi.';
  const local = () => { try { return /local/.test(stock.getItem(CLES.cerveau) || ''); } catch (_) { return false; } };
  const piece = nom => pieces.allumee(nom, { local: local(), stock });
  const lire = () => apprend.lire(stock), garder = m => apprend.garder(m, stock);
  const liste = (texte, choix, source, suivre) => suivre && remplacerChoix(suivre, { texte, choix }, { suivre: true }) ? suivre : direChoix({ texte, choix, source, liste: true, garde: ['aller:', 'x:', 'pied:'] });
  const faireVenir = ids => {   // une ou plusieurs cartes, sous les yeux
    const s = laScene();
    if (!s) { dire(FERMEE); return; }
    ouvrirVue();
    s.executer(ids.length > 1 ? 'rassembler' : 'voler', ids.length > 1 ? { ids } : { id: ids[0] }).then(r => { if (!r?.ok) dire(`Ça n'a pas marché${r?.message ? ' : ' + r.message : '.'}`); });
  };

  // ── ce qu'elle sait ──
  function retenir(texte, sujet) {
    const r = apprend.ajouterFait(lire(), { texte, sujet }, maintenant());
    if (!r.fait) return dire(r.plein ? 'Ma mémoire est pleine. « Qu\'est-ce que tu as appris ? » te la montre, pour en effacer.' : 'Je n\'ai rien trouvé à retenir.');
    if (!garder(r.m)) return dire(PLEIN);
    direChoix({ texte: `Retenu : « ${r.fait.texte} »${r.remplace ? `\nÀ la place de : « ${r.remplace.texte} »` : ''}`, choix: [['x:' + r.fait.id, 'Oublie-le']], source: 'savoir' });
  }
  function leSavoir(id) {
    const m = lire(), c = apprend.combien(m);
    if (!c.faits && !c.regles && !c.mots && !c.gestes && !m.tournures?.length) return dire('Rien encore. Dis-moi « retiens que… », et je le garderai avec tes mots. J\'apprends aussi de ce que tu acceptes et de ce que tu refuses.');
    const l = [...m.faits].reverse().map(f => [f.id, f.texte]).concat(m.regles.map(r => [r.id, `Quand tu dis « ${r.dis} » : ${r.fais}`]), m.mots.map(x => [x.id, `« ${x.a} » = « ${x.b} »`]), (m.tournures || []).map(x => [x.id, `Quand tu dis « ${court(x.dit, 80)} », tu me demandes ${EN_MOTS[x.sujet] || 'de parler de moi'}`]));
    liste(`${l.length ? 'Voici ce que je sais de toi, avec tes mots. ✕ : je l\'oublie, et je ne le repropose pas.' : 'Tu ne m\'as encore rien dit de toi.'}${c.gestes ? `\n\nJ'ai aussi appris de ${n0(c.gestes, 'demande')} que tu as acceptée${c.gestes > 1 ? 's' : ''}${c.reflexes ? `, dont ${n0(c.reflexes, 'réflexe')} (je te le propose sans attendre)` : ''}.` : ''} Tout reste dans ton téléphone.`,
      [...l.slice(0, 40).flatMap(([i, t]) => [['aller:' + i, court(t, 140)], ['x:' + i, '✕']]), ...(c.gestes ? [['pied:gestes', 'Ce que tu acceptes']] : []), ['pied:tout', 'Tout oublier']], 'savoir', id);
  }
  function lesGestes(id) {
    const m = lire(), l = [...m.gestes].sort((a, b) => b.n - a.n || b.quand - a.quand).slice(0, 40);
    if (!l.length) return leSavoir(id);
    liste('Quand tu me demandes cela, voici ce que tu acceptes d\'habitude. ✕ : je l\'oublie.',
      [...l.flatMap(g => [['aller:' + g.id, `« ${court(g.dit, 70)} » : ${confiance.EN_MOTS[g.action] || g.action}${g.n > 1 ? `, ${g.n} fois` : ''}`], ['x:' + g.id, '✕']]), ['pied:savoir', 'Revenir']], 'savoir', id);
  }

  // ── le wiki ──
  let pagesMaison = null;
  const lesPages = async () => { pagesMaison = await wiki.charger({ stock }); return wiki.assembler(pagesMaison, wiki.lireReglages(stock)); };
  async function leWiki(id) {
    const p = await lesPages();
    if (!p.length) return dire('Je n\'arrive pas à lire mon wiki (pas de réseau ?).');
    const v = p.filter(wiki.eveillee), d = p.filter(x => !wiki.eveillee(x)), ligne = x => ['aller:' + x.cle, x.nom + (x.maison ? '' : ' (à toi)')];
    liste(`Mon wiki : ${n0(v.length, 'page éveillée', 'pages éveillées')}, ${n0(d.length, 'endormie')}. Je n'ouvre que celles qui servent à ce que tu me dis. Touche une page pour la lire, l'endormir ou la réveiller. Pour en ajouter une : « ajoute une page : son nom. Ce que je dois faire. »`,
      [...v.map(ligne), ...d.map(x => ['aller:' + x.cle, '💤 ' + x.nom + (x.maison ? '' : ' (à toi)')])], 'savoir-wiki', id);
  }
  function unePage(x) {
    const e = wiki.eveillee(x);
    direChoix({ texte: `**${x.nom}**${e ? '' : ' (endormie)'}\n${x.texte}${x.exemples.length ? `\n\nPar exemple : « ${x.exemples[0].dit} »` : ''}`,
      choix: [[(e ? 'endormir:' : 'reveiller:') + x.cle, e ? 'Endormir' : 'Réveiller'], ...(x.maison ? [] : [['retirer:' + x.cle, 'Retirer']])], source: 'savoir-page' });
  }
  async function wikiDit(d) {
    if (d.quoi === 'liste') return leWiki();
    if (d.quoi === 'ajouter') {
      if (!d.nom || !d.texte) return dire('Dis-moi son nom, puis ce que je dois faire : « ajoute une page : Le matin. Quand je te parle de ma routine, cherche mes notes du matin. »');
      const x = wiki.ajouterPage({ nom: d.nom, texte: d.texte }, stock);
      return x ? direChoix({ texte: `Une page de plus dans mon wiki : **${x.nom}**. Elle s'ouvre quand tu dis : ${x.quand.replace(/\*/g, '…')}.`, choix: [['retirer:' + x.cle, 'Retirer']], source: 'savoir-page' }) : dire(PLEIN);
    }
    const x = wiki.trouver(await lesPages(), d.nom);
    if (!x) return dire(`Je n'ai pas de page « ${d.nom} ». Dis « ton wiki » pour les voir toutes.`);
    if (d.quoi === 'voir') return unePage(x);
    return pageGeste(d.quoi, x);
  }
  function pageGeste(quoi, x) {
    if (quoi === 'retirer') return dire(x.maison ? `« ${x.nom} » est une page de la maison : je peux l'endormir, pas la retirer.` : wiki.retirerPage(x.cle, stock) ? `La page « ${x.nom} » est retirée.` : PLEIN);
    const e = quoi === 'reveiller' ? 'éveillée' : 'endormie';
    dire(wiki.changerEtat(x.cle, e, stock) ? `La page « ${x.nom} » est ${e}.` : PLEIN);
  }

  // ── les pièces ──
  function lesPieces(id) {
    const c = pieces.lireChoix(stock), l = local();
    liste(`Mes pièces, avec ${l ? 'le modèle du téléphone' : 'l\'IA en ligne'}. ● allumée, ○ éteinte. Touche une pièce pour la changer.`,
      [...pieces.PIECES.map(p => ['aller:' + p.nom, `${pieces.allumee(p.nom, { local: l, choix: c }) ? '●' : '○'} ${p.titre} · ${p.quoi}`]), ...(Object.keys(c).length ? [['pied:origine', 'Tout remettre comme au départ']] : [])], 'savoir-pieces', id);
  }

  // ── les missions ──
  const cartesM = () => { try { return JSON.parse(stock.getItem(CLE_CARTES) || '{}') || {}; } catch (_) { return {}; } };
  const vivantes = new Map();   // ce que la bulle montre, pour ne pas la repeindre sans raison
  function montrerMission(m) {
    const finie = m.etat === 'finie', etat = missions.ouEnEst(m);
    if (vivantes.get(m.id) === etat + m.etat) return;
    vivantes.set(m.id, etat + m.etat);
    const doutes = (m.doutes || []).length ? `\n\n⚠ Je n'ai pas retrouvé dans tes cartes : ${m.doutes.join(', ')}. À vérifier.` : '';
    const n = (m.sources || []).length;
    const texte = finie ? `**${m.titre}**\n${m.texte}${doutes}\n\n(${n0(n, 'carte')} ${n > 1 ? 'lues' : 'lue'})` : `**${m.titre}**\n${etat}`;
    const choix = finie ? [['garder:' + m.id, 'Garder en fleur'], ['voir:' + m.id, 'Voir ses cartes'], ['bouquet:' + m.id, 'Au bouquet'], ['jeter:' + m.id, 'Laisser']]
      : m.arret ? [] : missions.vivante(m) ? [['arreter:' + m.id, 'Arrêter']] : /pause|arretee/.test(m.etat) ? [['reprendre:' + m.id, 'Reprendre'], ['jeter:' + m.id, 'Laisser']] : [];
    const o = cartesM(), garde = ['voir:', 'bouquet:'], fini = !missions.vivante(m);
    if (o[m.id] && remplacerChoix(o[m.id], { texte, choix, garde }, { suivre: fini, discret: !fini })) return;
    o[m.id] = direChoix({ texte, choix, source: 'savoir-mission', garde, annonce: fini });
    try { stock.setItem(CLE_CARTES, JSON.stringify(Object.fromEntries(Object.entries(o).slice(-missions.GARDEES)))); } catch (_) { /* une carte de plus, tant pis */ }
  }
  function lesMissions(id) {
    const l = [...missions.lire(stock)].reverse();
    if (!l.length) return dire('Aucune mission. Demande-moi par exemple « fais-moi un dossier sur le jardin » ou « fais le bilan de la semaine » : je cherche, je lis, je prends des notes, et je t\'écris le résultat.');
    const mot = { finie: '✓', arretee: 'arrêtée', pause: 'en pause', vide: 'rien trouvé' };
    liste('Tes missions, la plus récente d\'abord. Touche-en une pour la revoir.', l.flatMap(m => [['aller:' + m.id, `${m.titre} · ${mot[m.etat] || 'en cours'} · ${jour(m.quand)}`], ['x:' + m.id, '✕']]), 'savoir-missions', id);
  }
  function missionGeste(quoi, id) {
    const m = missions.lire(stock).find(x => x.id === id);
    if (!m) return dire('Je n\'ai plus cette mission.');
    if (quoi === 'arreter' || quoi === 'reprendre') { if (seule) dire(FERMEE); else emettre('flora:mission-geste', { id, geste: quoi }); return; }
    if (quoi === 'voir') return m.sources?.length ? faireVenir(m.sources.slice(0, 12)) : dire('Elle n\'a gardé aucune carte.');
    if (quoi === 'garder') {
      const t = maintenant(), ok = planter(`${m.titre}\n\n${m.texte}`, t);
      if (!ok) return dire(PLEIN);
      // la fleur, reliée aux cartes d'où elle vient : on remonte d'un toucher
      const s = laScene();
      if (s && m.sources?.length) s.executer('relierFleur', { t, ids: m.sources }).then(r => dire(r?.ok ? `Gardé, et relié aux ${n0(m.sources.length, 'carte')} d'où ça vient.` : 'Gardé dans ta carte.'));
      else dire('Gardé dans ta carte.');
      return;
    }
    if (quoi === 'bouquet') {
      const s = laScene();
      if (!s) return dire(FERMEE);
      s.executer('bouquet', { geste: 'mettre', ids: m.sources.slice(0, 20) }).then(r => dire(r?.ok ? 'Ses cartes sont dans ton bouquet.' : `Ça n'a pas marché${r?.message ? ' : ' + r.message : '.'}`));
    }
  }

  // ── les veilles ──
  function lesVeilles(id) {
    const l = veilles.lire(stock).veilles;
    if (!l.length) return dire('Je ne guette rien. Dis-moi « dis-moi quand je reparle de… », ou « chaque semaine, fais-moi un bilan ».');
    liste('Voici ce que je guette. ✕ : j\'arrête. Je dépose ce que je trouve dans mes nouvelles.', l.flatMap(v => [['aller:' + v.id, veilles.enMots(v) + (v.derniere ? ` · la dernière fois, le ${jour(v.derniere)}` : '')], ['x:' + v.id, '✕']]), 'savoir-veilles', id);
  }
  function guetter(args) {
    const r = veilles.ajouterVeille(args, { stock, maintenant: maintenant() });
    dire(r.ok ? `D'accord. ${veilles.enMots(args)}. ${r.message}` : `Non : ${r.message}.`);
    if (r.ok && !piece('veilles')) dire('Mais la pièce « Les veilles » est éteinte : dis « allume la pièce veilles ».');
  }
  async function passerLesVeilles() {
    const s = laScene();
    if (!s) return;
    if (piece('veilles')) for (const v of veilles.verifier(s, { stock, maintenant: maintenant() }))
      direChoix({ texte: v.texte, choix: v.choix.map(([c, mot]) => [c === 'voir' ? 'voir:' + v.cartes.join(',') : c === 'mission' ? 'mission:' + JSON.stringify(v.mission) : c === 'arreter' ? 'arreter:' + v.veille.id : c, mot]), source: 'savoir-veille', garde: ['voir:'], nouvelle: v.cle });
    if (piece('elan')) { const e = await veilles.elan(s, { stock, maintenant: maintenant() }); if (e) direChoix({ texte: e.texte, choix: [['voir:' + e.cartes.join(','), 'Les voir ensemble'], ['non', 'Rien à voir']], source: 'savoir-veille', nouvelle: e.cle }); }
  }

  // ── la confiance ──
  function laConfiance(id) {
    const c = confiance.lire(stock), l = confiance.libres(c);
    if (!l.length) return dire('Rien : je te demande toujours. Quand tu acceptes souvent le même geste, je te propose de le faire sans demander, et seulement si ça se défait.');
    liste('Ce que je fais sans te demander. ✕ : je te redemande.', [...l.flatMap(g => [['aller:' + g, confiance.EN_MOTS[g] || g], ['x:' + g, '✕']]), ['pied:tout', 'Redemande-moi toujours']], 'savoir-confiance', id);
  }

  // ── ce qu'elle avait sous les yeux ──
  function laTrace() {
    let t = null;
    try { t = JSON.parse(stock.getItem(CLE_TRACE) || 'null'); } catch (_) { /* rien */ }
    if (!t) return dire('Je n\'ai encore rien lu pour toi.');
    const l = [`Pour « ${court(t.dit || 'la carte où tu m\'as posée', 80)} », j'avais sous les yeux :`];
    l.push(`- ce que je suis et mes gestes${t.pages?.length ? `, et de mon wiki : ${t.pages.join(', ')}` : ''} ;`);
    l.push(`- ${n0(t.cartes || 0, 'carte')} de ton écran${t.parlees ? `, et ${t.parlees} dont on venait de parler` : ''}${t.page ? ', et la page que tu lisais' : ''}${t.resume ? ', et un résumé du début de notre conversation' : ''} ;`);
    if (t.avance) l.push(`- ce que Florilège a cherché d'avance : ${court(t.avance, 200)} ;`);
    const lues = (t.lectures || []).filter(x => !x.avance);
    if (lues.length) l.push(`- ce que j'ai regardé ensuite : ${lues.map(x => `${x.action}${x.args?.mots ? ` « ${x.args.mots} »` : x.args?.texte ? ` « ${court(x.args.texte, 40)} »` : ''}`).join(', ')} ;`);
    if (t.appris) l.push(`- ce que tu m'as appris :\n${t.appris}`);
    l.push(`\n${n0(t.appels || 1, 'demande')} à l'IA (${t.modele || '?'}), ${n0(Math.round((t.taille || 0) / 1000), 'millier')} de caractères, ${Math.round((t.ms || 0) / 1000)} secondes.`);
    dire(l.join('\n'));
  }

  // ── ce qui se touche ──
  const enJson = s => { try { return JSON.parse(s); } catch (_) { return null; } };
  ecouter('flora:choix', ({ id, source, cle } = {}) => {
    if (!/^savoir(?:$|-)/.test(source || '')) return;
    const c = String(cle || ''), k = c.indexOf(':'), quoi = k < 0 ? c : c.slice(0, k), v = k < 0 ? '' : c.slice(k + 1);
    if (source === 'savoir') {
      if (quoi === 'x') { const avant = lire(); garder(apprend.oublier(avant, v)); return; }
      if (quoi === 'aller') { const m = lire(), f = [...m.faits, ...m.regles, ...m.mots, ...m.gestes, ...(m.tournures || [])].find(x => x.id === v); if (f) dire(`Gardé le ${jour(f.quand)}${f.de === 'accepte' ? ', quand je te l\'ai proposé' : ''}.`); return; }
      if (c === 'pied:gestes') return lesGestes(id);
      if (c === 'pied:savoir') return leSavoir(id);
      if (c === 'pied:tout') { direChoix({ texte: 'Oublier tout ce que j\'ai appris de toi ? Ça ne se défait pas.', choix: [['effacer', 'Tout oublier'], ['non', 'Non']], source: 'savoir' }); return; }
      if (c === 'effacer') { garder(apprend.vide()); dire('J\'ai tout oublié.'); }
    } else if (source === 'savoir-fait') {
      const f = quoi === 'retenir' || quoi === 'non' ? enJson(v) : null;
      if (!f) return;
      if (quoi === 'non') { garder(apprend.ecarter(lire(), f.texte)); return; }
      const r = apprend.ajouterFait(lire(), { ...f, de: 'accepte' }, maintenant());
      if (!r.fait || !garder(r.m)) dire(PLEIN);
    } else if (source === 'savoir-wiki') lesPages().then(p => { const x = p.find(y => y.cle === v); if (x) unePage(x); });
    else if (source === 'savoir-page') lesPages().then(p => { const x = p.find(y => y.cle === v); if (x) pageGeste(quoi, x); });
    else if (source === 'savoir-pieces') {
      if (c === 'pied:origine') for (const p of pieces.PIECES) pieces.regler(p.nom, null, stock);
      else pieces.regler(v, !pieces.allumee(v, { local: local(), stock }), stock);
      lesPieces(id);
    } else if (source === 'savoir-mission') missionGeste(quoi, v);
    else if (source === 'savoir-missions') {
      if (quoi === 'x') { missions.oublier(v, stock); return; }
      const m = missions.lire(stock).find(x => x.id === v), o = cartesM();
      if (!m) return;
      delete o[v]; vivantes.delete(v); try { stock.setItem(CLE_CARTES, JSON.stringify(o)); } catch (_) { /* rien */ }
      montrerMission(m);
    } else if (source === 'savoir-veilles') { if (quoi === 'x') veilles.retirer(v, stock); }
    else if (source === 'savoir-veille') {
      if (quoi === 'voir') faireVenir(v.split(',').filter(Boolean));
      else if (quoi === 'arreter') { veilles.retirer(v, stock); dire('D\'accord, je ne le guette plus.'); }
      else if (quoi === 'mission') { if (seule) dire(FERMEE); else emettre('flora:proposer', { action: 'mission', args: enJson(v), accepte: true }); }
    } else if (source === 'savoir-confiance') {
      const x = confiance.lire(stock);
      if (quoi === 'x') confiance.garder(confiance.reprendre(x, v), stock);
      else if (c === 'pied:tout') { confiance.garder(confiance.reprendre(x), stock); dire('D\'accord, je te redemanderai toujours.'); }
      else if (quoi === 'libre') { confiance.garder(confiance.donner(x, v), stock); dire(`D'accord. Pour ${confiance.EN_MOTS[v] || v}, je ne te demanderai plus. « Qu'est-ce que tu fais sans demander ? » te permet de reprendre.`); }
      else if (quoi === 'demande') confiance.garder(confiance.refuser(x, v, maintenant()), stock);
    }
  });

  // ── ce que le cerveau lui passe ──
  ecouter('flora:mission', ({ mission } = {}) => { if (mission) montrerMission(mission); });
  ecouter('flora:a-retenir', f => {
    if (!f?.texte) return;
    direChoix({ texte: `Je le retiens ? « ${f.texte} »`, choix: [['retenir:' + JSON.stringify(f), 'Retiens-le'], ['non:' + JSON.stringify(f), 'Non']], source: 'savoir-fait', nouvelle: 'retenir:' + plat(f.sujet || f.texte).slice(0, 60) });
  });
  ecouter('flora:confiance', ({ geste, fois } = {}) => {
    direChoix({ texte: `Tu m'as dit oui ${fois} fois de suite pour ${confiance.EN_MOTS[geste] || geste}. La prochaine fois, je le fais sans te demander ? Ça se défait toujours, et tu peux changer d'avis.`,
      choix: [['libre:' + geste, 'Oui, sans demander'], ['demande:' + geste, 'Non, demande-moi']], source: 'savoir-confiance', nouvelle: 'confiance:' + geste });
  });
  let minuteur = 0;
  const bientot = () => { if (!laScene()) return; clearTimeout(minuteur); minuteur = setTimeout(() => { passerLesVeilles().catch(() => {}); }, delaiVeilles); minuteur?.unref?.(); };
  ecouter('flora:scene', bientot);
  if (laScene()) bientot();

  // ── ce qu'on lui dit ──
  intercepter(texte => {
    let x;
    if ((x = demandeRetenir(texte))) return retenir(x), true;
    if (demandeSavoir(texte)) return leSavoir(), true;
    if (demandeNeuf(texte)) { emettre('flora:oublier-conversation', {}); dire('On repart à neuf. Ce que tu m\'as appris, je le garde.'); return true; }
    if (demandeTrace(texte)) return laTrace(), true;
    if (demandeConfiance(texte)) { if (/toujours|chaque fois|ne fais|arrete/.test(plat(texte))) { confiance.garder(confiance.reprendre(confiance.lire(stock)), stock); dire('D\'accord, je te redemanderai toujours.'); } else laConfiance(); return true; }
    if ((x = demandeRegle(texte))) { const r = apprend.ajouterRegle(lire(), x, maintenant()); if (!r.regle || !garder(r.m)) dire(PLEIN); else direChoix({ texte: `D'accord. Quand tu diras « ${r.regle.dis} » : ${r.regle.fais}.`, choix: [['x:' + r.regle.id, 'Oublie-le']], source: 'savoir' }); return true; }
    if ((x = demandeWiki(texte))) { wikiDit(x); return true; }
    if ((x = demandePieces(texte))) {
      if (x.quoi === 'liste') return lesPieces(), true;
      const p = pieces.trouverPiece(x.nom);
      if (!p) dire(`Je n'ai pas de pièce « ${x.nom} ». Dis « tes pièces » pour les voir.`);
      else { pieces.regler(p.nom, x.quoi === 'origine' ? null : x.quoi === 'allumer', stock); dire(`${p.titre} : ${pieces.allumee(p.nom, { local: local(), stock }) ? 'allumée' : 'éteinte'}. ${p.quoi}`); }
      return true;
    }
    if ((x = demandeVeille(texte))) { if (x.quoi === 'liste') lesVeilles(); else guetter(x.args); return true; }
    if ((x = demandeMission(texte, maintenant()))) {
      if (x.quoi === 'liste') return lesMissions(), true;
      if (seule) { dire(FERMEE); return true; }
      if (!piece('missions')) return false;
      emettre('flora:proposer', { action: 'mission', args: x, dit: String(texte) });
      return true;
    }
    if ((x = demandeOublier(texte))) {
      const m = lire(), f = faitsVises(m, x);
      if (!f.length) return false;
      if (f.length === 1) { garder(apprend.oublier(m, f[0].id)); dire(`Oublié : « ${f[0].texte} »`); return true; }
      liste('Lequel j\'oublie ? ✕ sur celui-là.', f.flatMap(y => [['aller:' + y.id, court(y.texte, 140)], ['x:' + y.id, '✕']]), 'savoir');
      return true;
    }
    if ((x = demandeMots(texte))) {
      const avant = lire(), m = apprend.ajouterMots(avant, x.a, x.b, { dit: true }, maintenant());
      if (m === avant) return false;
      if (!garder(m)) dire(PLEIN); else direChoix({ texte: `Retenu : quand je cherche « ${x.a} », je cherche aussi « ${x.b} ».`, choix: [['x:' + m.mots.at(-1).id, 'Oublie-le']], source: 'savoir' });
      return true;
    }
    return false;
  }, { premier: true, nom: 'savoir' });
  return { passerLesVeilles, montrerMission };
}
