// La récolte des filles de Flora (flora-filles.js) : les envoyer en toutes lettres, voir où elles
// en sont, et répondre à ce qu'elles rapportent, une trouvaille à la fois. C'est ici, et seulement
// ici, que la carte change : à chaque oui de la personne.
//
//   « envoie la relieuse », « envoie tes filles au jardin », « envoie une fille lire tout sur le pain »
//   « où en sont tes filles ? », « rappelle tes filles », « montre la récolte »
//
// Pendant la marche, une seule carte du fil se met à jour, sans bruit. Au retour, la nouvelle va
// dans « Les nouvelles de Flora » : personne n'est interrompu.
// Essais : outils/tests/test_flora_recolte.mjs.

import { ecouter, emettre, laScene, CLES } from './flora-contrat.js';
import * as filles from './flora-filles.js?v=20261229-7';
import * as pieces from './flora-pieces.js?v=20261229-1';
import { plat } from './flora-apprend.js?v=20261229-2';
import * as visites from './flora-visites.js?v=20261229-7';
import { periodeDans } from './flora-periodes.js?v=20261229-2';
import { jour, court } from './flora-consigne.js?v=20261229-7';

export const CLE_CARTES = 'florilege-flora-filles-cartes';   // { fille: la carte de la bulle qui la montre }

// ── ce qu'on lui demande ─────────────────────────────────────────────────────
// → { quoi: 'liste' | 'rappeler' | 'recolte' | 'choisir', metier? } ou { quoi: 'envoyer', metiers, sujet?, debut?, fin? }
const NOMS = '(?:relieuse|glaneuse|desherbeuse|lectrice|marcheuse|butineuse|arpenteuse|visiteuse|jardiniere)s?';
export function demandeFille(texte, maintenant = Date.now()) {
  const brut = String(texte || '').replace(/\s+/g, ' ').trim(), p = plat(brut).replace(/^flora /, '').replace(/ (?:stp|svp|s il te plait|merci)$/, '');
  if (new RegExp(`^(?:(?:montre|liste)(?: moi)? |voir )?(?:tes|mes|les) filles$|^(?:ou (?:en )?(?:est|sont)|que (?:fait|font)|qu est ce que (?:fait|font)|comment (?:va|vont)) (?:ta|la|tes|les|mes|l) ?(?:filles?|${NOMS})$|^(?:tes|les|mes) filles ou en sont elles$`).test(p)) return { quoi: 'liste' };
  if (/^(?:(?:montre|voir|ouvre|fais voir)(?: moi)? )?(?:la |ta |leur |sa |les |tes )?recoltes?(?: (?:de |des )?(?:tes |la |l )?\w+)?$|^qu est ce qu (?:elles? (?:ont|a)|ont) (?:rapporte|trouve|recolte)$/.test(p)) return { quoi: 'recolte' };
  let m = p.match(new RegExp(`^(?:rappelle|arrete|fais revenir|fais rentrer) (?:ta|la|tes|les|mes|l|toutes tes) ?(filles?|${NOMS})$`));
  if (m) return { quoi: 'rappeler', metier: /^filles?$/.test(m[1]) ? null : filles.metierDe(m[1]) };
  m = p.match(new RegExp(`^(?:(?:tu )?(?:peux tu |peux |pourrais tu |j aimerais que tu |je veux que tu |je voudrais que tu )?(?:m )?(?:envoies?|envoyer|lances?|lancer|demandes? a|depeches?)) (?:moi )?(une|ta|la|tes|les|des|l|toutes tes|quelques) ?(?:petites? )?(filles?|${NOMS})\\b ?(.*)$`));
  if (!m) return null;
  const nom = m[2], suite = m[3] || '', groupe = /^filles$/.test(nom);
  // la suite, avec ses mots à elle (accents compris) : autant de mots que dans la forme sans accents
  const mots = brut.replace(/[\s.!?]+$/, '').split(/[\s'’-]+/), fin = suite ? mots.slice(-suite.split(' ').length).join(' ') : '';
  const metier = /^filles?$/.test(nom) ? filles.metierDe(suite.split(' ').slice(0, 6).join(' ')) : filles.metierDe(nom) || 'jardin';
  const per = periodeDans(fin, maintenant);
  const s = fin.match(/(?:^| )(?:sur|à propos (?:de|du|des)|dans|autour (?:de|du|des)|au sujet (?:de|du|des)|tout sur|mes cartes (?:de|du|des|sur))\s+(?:tout ce qui (?:parle|touche) (?:de|du|à)\s+)?(?:l[ea]s?\s+|l\s+|mon\s+|ma\s+|mes\s+|du\s+)?(.+)$/i);
  let sujet = s ? s[1] : '';
  if (per?.mots) { const h = plat(per.mots).split(' '); sujet = sujet.split(' ').filter(w => !h.includes(plat(w))).join(' ').replace(/(?:^| )(?:en|de|du|des|depuis|pendant|dans|cette|cet|ce|la|le|l|d|au|à)$/i, '').trim(); }
  if (plat(sujet) === 'jardin' && / dans (?:le |mon |ton )?jardin/.test(' ' + plat(fin))) sujet = '';   // « dans le jardin » : la carte ; « sur le jardin » : son jardin
  if (/^(?:carte|florilege|cartes|espace|toute? (?:ma |la )?carte|tout|mes cartes)$/.test(plat(sujet))) sujet = '';
  const plus = { ...(sujet ? { sujet: sujet.slice(0, 80) } : {}), ...(per ? { debut: per.debut, fin: per.fin } : {}) };
  if (!metier) return { quoi: 'choisir', ...plus };
  return { quoi: 'envoyer', metiers: metier === 'jardin' || groupe && !metier ? filles.JARDIN : [metier], ...plus };
}

// ── une trouvaille, à la fois ────────────────────────────────────────────────
const GESTE = { lien: 'Relier', intention: 'Garder devant moi', jeter: 'Corbeille', texte: 'Garder en fleur', rencontre: 'Garder en fleur', sujet: 'Garder en fleur' };
const dater = t => new Date(t).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ');
export function direTrouvaille(f, r, reste) {
  const c = r.cartes, nom = x => `« ${court(x.titre, 60)} » (${dater(x.t)})`, tete = f.recolte.length > 1 ? `${f.recolte.length - reste + 1} sur ${f.recolte.length} · ` : '';
  switch (r.sorte) {
    case 'lien': return `${tete}**Un lien ?**\n${nom(c[0])}\n${nom(c[1])}\n\n${r.texte}`;
    case 'intention': return `${tete}**Tu voulais**, le ${dater(c[0].t)} :\n« ${r.texte} »${plat(r.texte).includes(plat(c[0].titre).slice(0, 24)) ? '' : `\n\nDans « ${court(c[0].titre, 60)} ».`}${c[1] ? `\n\nÇa a peut-être un peu avancé : ${nom(c[1])}.` : ''}`;
    case 'jeter': return `${tete}**À jeter ?**\n${nom(c[0])}\n${r.texte}`;
    case 'texte': return `**${r.titre || f.titre}**\n${r.texte}${r.doutes?.length ? `\n\n⚠ Je n'ai pas retrouvé dans tes cartes : ${r.doutes.join(', ')}. À vérifier.` : ''}\n\n(${c.length} carte${c.length > 1 ? 's' : ''})`;
    case 'rencontre': return `${tete}**Une rencontre**\n${r.texte}`;
    default: return `${tete}${r.texte}\n${c.slice(0, 3).map(nom).join('\n')}`;
  }
}
// ce qui se plante quand elle garde : son texte, et d'où il vient (la fleur se relie à ses cartes)
export const fleurDe = (f, r) => r.sorte === 'texte' ? `${r.titre || f.titre}\n\n${r.texte}` : r.sorte === 'intention' ? r.texte : r.texte;

export function brancher({ intercepter, direChoix, remplacerChoix, dire, planter, ouvrirVue = () => {}, dernierMot, seule = false, stock = globalThis.localStorage, maintenant = () => Date.now() }) {
  const FERMEE = 'Ta carte n\'est pas ouverte ici. Ouvre Florilège (**↗**, en haut) et redemande-le-moi.', PLEIN = 'Je n\'ai pas pu le garder dans le téléphone (plus de place ?).';
  const local = () => { try { return /local/.test(stock.getItem(CLES.cerveau) || ''); } catch (_) { return false; } };
  const allumee = () => pieces.allumee('filles', { local: local(), stock });
  const laFille = id => filles.lire(stock).filles.find(f => f.id === id), maj = t => t[0].toUpperCase() + t.slice(1);
  const cartes = () => { try { return JSON.parse(stock.getItem(CLE_CARTES) || '{}') || {}; } catch (_) { return {}; } };
  const garderCartes = o => { try { stock.setItem(CLE_CARTES, JSON.stringify(Object.fromEntries(Object.entries(o).slice(-filles.GARDEES)))); } catch (_) { /* une carte de plus, tant pis */ } };
  const vues = new Map();
  // la visiteuse a sa façon de rapporter : un passage, et pourquoi (flora-visites.js)
  const visite = visites.brancher({ intercepter, direChoix, remplacerChoix, dire, planter, ouvrirVue, dernierMot, seule, allumee, stock, maintenant });

  // ── en chemin, et au retour ──
  function montrer(f) {
    if (f.metier === 'visiteuse') return visite.montrer(f);
    const v = filles.vivante(f), etat = filles.ouEnEst(f), n = filles.aVoir(f).length, revenue = f.etat === 'finie' && n > 0;
    if (vues.get(f.id) === etat + n) return;
    vues.set(f.id, etat + n);
    const texte = `**${f.titre}**\n${etat}`, choix = [...(n ? [['recolte:' + f.id, v ? 'Voir déjà' : 'Voir la récolte']] : []), ...(v ? [['rappeler:' + f.id, 'Rappeler']] : /pause|arretee/.test(f.etat) ? [['reprendre:' + f.id, 'Qu\'elle reparte'], ['laisser:' + f.id, 'Laisser']] : n ? [['laisser:' + f.id, 'Laisser']] : [])];
    const o = cartes(), garde = ['recolte:', 'rappeler:'];
    if (!(o[f.id] && remplacerChoix(o[f.id], { texte, choix, garde }, { suivre: false, discret: true }))) { o[f.id] = direChoix({ texte, choix, source: 'fille', garde, annonce: false }); garderCartes(o); }
    if (revenue) direChoix({ texte: `${maj(filles.la(f.metier))}${f.sujet ? ` (« ${f.sujet} »)` : ''} est revenue : ${filles.recolteEnMots(f)}.`, choix: [['recolte:' + f.id, 'Voir la récolte'], ['tard', 'Plus tard']], source: 'fille', garde: ['recolte:'], nouvelle: 'fille:' + f.id });
  }
  function lesFilles(id) {
    const l = [...filles.lire(stock).filles].reverse();
    if (!l.length) return choisir();
    const texte = 'Mes filles, la dernière partie d\'abord. Touche-en une pour voir ce qu\'elle a.', choix = [...l.flatMap(f => [['aller:' + f.id, `${f.titre} · ${filles.ouEnEst(f).replace(/^Elle est revenue avec /, '✓ ').replace(/\.$/, '')}`], ['x:' + f.id, '✕']]), ['pied:choisir', 'En envoyer une']];
    if (!(id && remplacerChoix(id, { texte, choix }, { suivre: true }))) direChoix({ texte, choix, source: 'fille', liste: true, garde: ['aller:', 'x:', 'pied:'] });
  }
  function choisir(plus = {}) {
    if (seule) return dire(FERMEE);
    const a = JSON.stringify(plus), M = filles.METIERS;
    direChoix({ texte: `Qui j'envoie${plus.sujet ? ` sur « ${plus.sujet} »` : ''} ? Chacune part seule, Florilège ouvert, et te rapporte des trouvailles à accepter une à une. Rien ne change sans ton oui.\n\n${Object.keys(M).map(k => `- **${maj(filles.la(k))}** : ${M[k].quoi}.`).join('\n')}`,
      choix: [...Object.keys(M).filter(k => plus.sujet || !M[k].sujet).map(k => [`envoyer:${k}:${a}`, maj(M[k].nom)]), [`envoyer:jardin:${a}`, 'Au jardin (trois)']], source: 'fille' });
  }
  function envoyer(metiers, plus = {}) {
    if (seule || !laScene()) return dire(FERMEE);
    if (metiers.length === 1 && filles.METIERS[metiers[0]].sujet && !plus.sujet && plus.debut == null) return dire('Elle lit au long cours : dis-moi sur quoi. Par exemple : « envoie la lectrice sur le jardin ».');
    emettre('flora:filles-geste', { geste: 'envoyer', metiers, ...plus });
  }

  // ── la récolte ──
  function recolte(f, id) {
    if (f.metier === 'visiteuse') return visite.recolte(f);
    const l = filles.aVoir(f), r = l[0];
    if (!r) {
      const oui = f.recolte.filter(x => x.etat === 'oui'), non = f.recolte.length - oui.length - f.recolte.filter(x => x.etat === 'tard').length, tard = f.recolte.filter(x => x.etat === 'tard').length;
      const ids = [...new Set(oui.flatMap(x => x.sorte === 'jeter' ? [] : x.cartes.map(c => c.id)))];
      const texte = f.recolte.length ? `${maj(filles.la(f.metier))} : ${oui.length ? `tu en as pris ${oui.length}` : 'tu n\'as rien pris'}${non ? `, laissé ${non}` : ''}${tard ? `, et remis ${tard} à plus tard` : ''}. Ce que tu as laissé ne reviendra pas.` : 'Elle n\'a rien trouvé pour l\'instant.';
      const choix = [...(ids.length > 1 ? [['ensemble:' + f.id, 'Les faire venir']] : []), ...(tard ? [['revoir:' + f.id, 'Revoir les autres']] : [])];
      if (!(id && remplacerChoix(id, { texte, choix, garde: [] }, { suivre: true }))) choix.length ? direChoix({ texte, choix, source: 'fille' }) : dire(texte);
      return;
    }
    const cle = `${f.id}:${r.n}`, choix = [['oui:' + cle, GESTE[r.sorte]], ['non:' + cle, r.sorte === 'intention' ? 'C\'est réglé' : 'Non'], ['voir:' + cle, 'Voir'], ['plustard:' + cle, 'Plus tard'], ...(l.length > 1 && r.sorte !== 'texte' ? [['tout:' + f.id, `Tout prendre (${l.length})`]] : [])];
    const texte = direTrouvaille(f, r, l.length), garde = ['voir:', 'oui:', 'non:', 'plustard:', 'tout:'];
    if (!(id && remplacerChoix(id, { texte, choix, garde }, { suivre: true }))) direChoix({ texte, choix, source: 'fille', garde, annonce: false });
  }
  // un oui : la carte change ici → { ok, message }
  async function prendre(f, r, k = 0) {
    const s = laScene(), ids = r.cartes.map(c => c.id);
    if (r.sorte === 'lien' || r.sorte === 'jeter') {
      if (!s) return { ok: false, message: FERMEE };
      const x = await s.executer(r.sorte === 'lien' ? 'relier' : 'effacer', { ids });
      if (x?.ok) filles.repondre(f.id, r.n, 'oui', {}, stock);
      return x || { ok: false };
    }
    const t = maintenant() + k;     // deux fleurs du même instant n'en feraient qu'une
    if (!planter(fleurDe(f, r), t)) return { ok: false, message: PLEIN };
    if (s && ids.length) await s.executer('relierFleur', { t, ids: ids.slice(0, 40) });
    filles.repondre(f.id, r.n, 'oui', { trace: t }, stock);
    return { ok: true };
  }

  ecouter('flora:choix', async ({ id, source, cle } = {}) => {
    if (source !== 'fille') return;
    const [quoi, a, ...b] = String(cle || '').split(':'), f = a && laFille(a), n = +b[0], r = f?.recolte.find(x => x.n === n);
    if (quoi === 'envoyer') { let plus = {}; try { plus = JSON.parse(b.join(':')); } catch (_) { /* sans sujet */ } return envoyer(a === 'jardin' ? filles.JARDIN : [a], plus); }
    if (quoi === 'pied') return choisir();
    if (quoi === 'x') { emettre('flora:filles-geste', { geste: 'rappeler', id: a }); filles.oublier(a, stock); return; }
    if (quoi === 'tard' || quoi === 'laisser') return;
    if (!f) return dire('Je n\'ai plus cette récolte.');
    if (quoi === 'aller') return filles.aVoir(f).length ? recolte(f) : (vues.delete(a), (o => { delete o[a]; garderCartes(o); })(cartes()), montrer(f));
    if (quoi === 'rappeler' || quoi === 'reprendre') { if (seule) dire(FERMEE); else emettre('flora:filles-geste', { geste: quoi, id: a }); return; }
    if (quoi === 'recolte') return recolte(f);
    if (quoi === 'revoir') { for (const x of f.recolte) if (x.etat === 'tard') filles.repondre(a, x.n, 'attend', {}, stock); return recolte(laFille(a), id); }
    if (quoi === 'ensemble' || quoi === 'voir') {
      const s = laScene(), ids = quoi === 'voir' ? [...(r?.cartes || []).map(c => c.id), ...(r?.garde ? [r.garde.id] : [])] : [...new Set(f.recolte.filter(x => x.etat === 'oui' && x.sorte !== 'jeter').flatMap(x => x.cartes.map(c => c.id)))];
      if (!s) return dire(FERMEE);
      ouvrirVue();
      const x = await s.executer(ids.length > 1 ? 'rassembler' : 'voler', ids.length > 1 ? { ids: ids.slice(0, 12) } : { id: ids[0] });
      if (!x?.ok) dire(`Ça n'a pas marché${x?.message ? ' : ' + x.message : '.'}`);
      return;
    }
    if (quoi === 'tout') {
      let k = 0;
      for (const x of filles.aVoir(f)) { const y = await prendre(f, x, k++); if (!y.ok) { dire(`Je me suis arrêtée là${y.message ? ' : ' + y.message : '.'}`); break; } }
      return recolte(laFille(a), id);
    }
    if (!r) return;
    if (quoi === 'oui') { const x = await prendre(f, r); if (!x.ok) dire(`Ça n'a pas marché${x.message ? ' : ' + x.message : '.'}`); return recolte(laFille(a), id); }
    if (quoi === 'non' || quoi === 'plustard') { if (!filles.repondre(a, n, quoi === 'non' ? 'non' : 'tard', {}, stock)) dire(PLEIN); return recolte(laFille(a), id); }
  });
  ecouter('flora:fille', ({ fille } = {}) => { if (fille) montrer(fille); });

  // ── ce qu'on lui dit ──
  intercepter(texte => {
    const x = demandeFille(texte, maintenant());
    if (!x) return false;
    if (x.quoi === 'liste') return lesFilles(), true;
    if (x.quoi === 'recolte') { const f = [...filles.lire(stock).filles].reverse().find(y => filles.aVoir(y).length); if (f) recolte(f); else dire('Rien à te montrer pour l\'instant.'); return true; }
    if (!allumee()) { dire('La pièce « Les filles » est éteinte : dis « allume la pièce filles ».'); return true; }
    if (seule) { dire(FERMEE); return true; }
    if (x.quoi === 'rappeler') { emettre('flora:filles-geste', { geste: 'rappeler', metier: x.metier }); return true; }
    const { quoi, metiers, ...plus } = x;
    if (quoi === 'choisir') choisir(plus); else envoyer(metiers, plus);
    return true;
  }, { premier: true, nom: 'filles' });
  return { montrer, recolte, lesFilles, jour, visiteDuJour: visite.duJour };
}
