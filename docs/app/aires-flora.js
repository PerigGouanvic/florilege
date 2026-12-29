// Les aires de Flora, en conversation (Perig, 23 déc. 2026). La logique est dans aires.js.
//
// Trois gestes, tous dits à Flora, sans l'IA et sans menu :
//   coller la phrase         « thème | place | raison », une ligne par thème : elle la range
//                            et redit l'ordre ; « mets X à gauche de Y » la change ensuite ;
//   « c'est mon <thème> »    devant des cartes reliées : une aire naît de ces cartes ;
//   « qu'est-ce que tu       elle dit, dépôt par dépôt, quelle aire le réclame et pourquoi ;
//    attirerais ? »          oui ou non, c'est gardé, pour mesurer et pour apprendre.
//
//   « place mes cartes dans      les cartes vont chez les thèmes qui les réclament, de gauche à droite
//    mon ordre »                 (placer-ordre.js, 29 déc.) ; le reste attend à part, et elle demande.
//
// Sans ce dernier geste, accepté, rien ne bouge dans l'espace. Les thèmes et les cartes d'une aire
// restent dans le téléphone (CLE, donc dans la sauvegarde), sauf les noms des thèmes, envoyés une
// fois pour en avoir le sens, si elle dit oui. C'est pourquoi ces phrases passent avant toutes les autres (`premier`).
//
// L'espace (florilege.js) prête `espace` ; la bulle seule n'en a pas : elle garde la phrase, et
// renvoie à Florilège pour le reste.

import * as A from './aires.js?v=1';
import * as O from './placer-ordre.js?v=20261229-5';
import { ecouter } from './flora-contrat.js';

export const CLE = 'florilege-aires-v1';
export const RECENTS = 20;   // les derniers dépôts qu'on flaire

export function lireEtat(stock = globalThis.localStorage) {
  try {
    const e = JSON.parse(stock.getItem(CLE) || 'null');
    if (e && e.format === 1 && Array.isArray(e.phrases) && Array.isArray(e.aires) && Array.isArray(e.reponses)) return e;
  } catch (_) { /* illisible : on repart à neuf */ }
  return A.etatVide();
}
export function garderEtat(etat, stock = globalThis.localStorage) {
  try { stock.setItem(CLE, JSON.stringify(etat)); return true; } catch (_) { return false; }
}

// ── Ce qu'on lui dit ─────────────────────────────────────────────────────────
const plat = (t) => String(t || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const AVANT = '(?:(?:ok|bon|alors|et|oui|flora|stp|voila|s il te plait|dis moi|dis) )*';
const APRES = '(?: (?:stp|s il te plait|merci|flora))*';
const enTrop = (mots, t) => mots.split(' ').length - plat(t.theme).split(' ').length;   // les mots dits en plus du thème
const sansArticle = (s) => s.replace(/^(?:(?:mon|ma|mes|le|la|les|l|du|de|des|d|un|une|au|aux|theme|aire|zone) )+/, '').trim();

// « ces cartes », « toute cette zone », « les vidéos reliées ici »…
const ZONE = '(?:toute? |tous |toutes )?(?:ces|cette|cet|ce|les|la|l) (?:cartes?|zone|aire|ensemble|groupe|videos?|notes?|conversations?|elements?|maillage)(?: (?:la|ci|ici|reliee?s?|liee?s?))*|tout ca|tout ce qui est relie(?: ici)?';
const NAITRE = new RegExp(`^${AVANT}(?:(${ZONE}) )?(?:ca |ici )?(?:c est|ce sont|sont|est)(?: tout)? (.+?)${APRES}$`);
const NOMMER = new RegExp(`^${AVANT}(?:(?:appelle|nomme|mets|range|note) (?:moi )?(?:${ZONE}) (?:dans |en |sous )?|(?:fais|cree|ouvre)(?: moi)? (?:une |l )(?:nouvelle )?aire (?:pour |de |avec )?)(.+?)${APRES}$`);
const PAS_UN_THEME = /^(?:pas|plus|quoi|qui|ou|quand|comment|combien|pour|parce|que|qu|bien|bon|super|beau|parfait|vrai|faux|fini|fait|ca|cela|moi|toi|lui|nous|tout)\b/;

// Désigner des cartes reliées comme un thème de sa phrase → { mots, themes, franc } ou null.
// franc : la phrase parle de cartes ou d'une aire, Flora répond même si le thème lui échappe ;
// sinon (« c'est mon violon »), seulement si ces mots sont un thème, à deux mots près.
export function demandeNaitre(texte, etat) {
  if (/\?\s*$/.test(String(texte))) return null;
  const p = plat(texte);
  if (p.split(' ').length > 16 || /\b(?:droite|gauche)\b/.test(p)) return null;   // déplacer des cartes n'est pas les désigner
  const n = p.match(NOMMER), m = n || p.match(NAITRE);
  if (!m) return null;
  const franc = !!(n || m[1]), mots = sansArticle(m[m.length - 1]);
  if (!mots || (!n && PAS_UN_THEME.test(m[2]))) return null;
  const themes = A.themesNommes(etat, mots);
  if (!franc && !themes.some((t) => enTrop(mots, t) <= 2)) return null;
  return { mots, themes, franc };
}

// « qu'est-ce que tu attirerais ? », « quelles cartes attirerais-tu ? », « flaire mes dépôts » ;
// pas « tu attirerais cette carte ? », qui en demande une seule.
const FLAIR = /\b(?:tu|aires?) (?!(?:m|t|l) )(?:\w+ )?attir(?:erais|es|eraient|ent)\b|\battir(?:erais|es) tu\b|\b(?:ton|du) flair\b|^(?:flora )?flaire\b/;
export const demandeFlair = (texte) => { const p = plat(texte); return p.split(' ').length <= 14 && FLAIR.test(p) && !/\b(?:cette|celle)\b/.test(p); };

const AIRES = new RegExp(`^${AVANT}(?:(?:montre|redis|relis|rappelle|affiche|donne|liste|voir|quelles? (?:sont|est)|ou en sont)(?: moi)? )?(?:toutes )?(?:mes|tes|les|ma) (?:aires|phrase)${APRES}$`);
export const demandeAires = (texte) => AIRES.test(plat(texte));

// « mets X à gauche de Y », « X à la fin » → { theme, cote, de } ; { flou } si un des noms en
// désigne plusieurs ; null si ce ne sont pas des thèmes de la phrase.
const PLACE = new RegExp(`^${AVANT}(?:(?:mets|met|place|pose|deplace|range|bouge|passe)(?: moi)? )?(.+?) (?:(?:tout )?a (droite|gauche) (?:de |du |des |d )(.+?)|(tout a gauche|tout au debut|au debut)|(tout a droite|tout a la fin|a la fin))(?: (?:de|dans) (?:la|ma) phrase)?${APRES}$`);
export function demandePlace(texte, etat) {
  const m = plat(texte).match(PLACE);
  if (!m) return null;
  const noms = [m[1], ...(m[2] ? [m[3]] : [])];
  const trouves = noms.map((x) => { const mots = sansArticle(x); return A.themesNommes(etat, mots).filter((t) => enTrop(mots, t) <= 1); });
  if (trouves.some((l) => !l.length)) return null;
  const k = trouves.findIndex((l) => l.length > 1);
  if (k >= 0) return { flou: { mots: sansArticle(noms[k]), themes: trouves[k] } };
  const theme = trouves[0][0].theme;
  if (!m[2]) return { theme, cote: m[4] ? 'debut' : 'fin', de: null };
  return trouves[1][0].theme === theme ? null : { theme, cote: m[2], de: trouves[1][0].theme };
}

// Dans une zone (des cartes reliées), celles qui tiennent par un lien fait à la main : ceux que
// Flora a proposés portent une sorte (liens.js), même acceptés.
export function deLaMain(liens, cartes) {
  const dans = new Set(cartes), main = new Set();
  for (const l of liens) if (!l.sorte && dans.has(l.a) && dans.has(l.b)) { main.add(l.a); main.add(l.b); }
  return cartes.filter((c) => main.has(c));
}

// Les cartes que la personne a mises dans un thème.
export const cartesDuTheme = (etat, theme) => theme ? etat.aires.filter((a) => A.memeTheme(a.theme, theme)).flatMap((a) => A.cartesDe(a)) : [];

// ── La conversation ──────────────────────────────────────────────────────────
const f0 = (n) => n.toLocaleString('fr-CA');
const cartesEnMots = (n) => `${f0(n)} carte${n > 1 ? 's' : ''}`;
const jour = (t) => { const d = new Date(t); return (d.getDate() === 1 ? '1er ' : d.getDate() + ' ') + d.toLocaleDateString('fr-CA', { month: 'long' }); };
const LE_FORMAT = 'Colle-la-moi, une ligne par thème : `thème | place de 0 à 100 | raison`, du début (ce qui te fonde) à la fin (ce vers quoi tu vas).';
const AILLEURS = 'Ta carte n\'est pas ouverte ici. Ouvre Florilège (**↗**, en haut) et redis-le-moi.';
const PLEIN = 'Je n\'ai pas pu le garder dans le téléphone (plus de place ?).';

// intercepter, direChoix, remplacerChoix : ceux de flora.js ; dire(texte) : un mot de Flora ;
// espace, prêté par florilege.js :
//   zone() → { centre, cartes: [id] } (les cartes reliées qu'on regarde) ou { erreur: 'rien' | 'seule' | 'plusieurs' } ;
//   liens() → [{ a, b, sorte? }] ; cartes() → Promise<[{ id, sorte, genre, v, depose, sens? }]> ;
//   nom(id), titre(id), pluriel(genre) ; montrer(ids) ; aller(id).
export function brancher({ intercepter, direChoix, remplacerChoix, dire: leDire, espace = null, stock = globalThis.localStorage, maintenant = () => Date.now() }) {
  const lire = () => lireEtat(stock), garder = (e) => garderEtat(e, stock);
  // un titre ne se sépare pas de ses guillemets en bout de ligne
  const net = (s) => s.replace(/« /g, '«\u00a0').replace(/ »/g, '\u00a0»');
  const dire = (texte) => leDire(net(texte));
  const repeindre = (id, plus) => remplacerChoix(id, { ...plus, texte: net(plus.texte) }, { suivre: true });
  const enCours = new Map();   // carte de Flora → ce que fait chacun de ses choix
  const carte = (texte, choix, faire, plus = {}) => { const id = direChoix({ texte: net(texte), choix, source: 'aires', ...plus }); enCours.set(id, faire); return id; };
  ecouter('flora:choix', ({ id, source, cle } = {}) => {
    if (source !== 'aires') return;
    const faire = enCours.get(id);
    if (faire) faire(String(cle), id);
    else dire(espace ? 'Cette carte est d\'avant le dernier chargement : redemande-le-moi.' : AILLEURS);
  });

  // ── la phrase ──
  function coller(phrase) {
    const avant = lire(), t = maintenant(), etat = A.garderPhrase(avant, phrase, t);
    if (etat === avant) { dire(`C'est déjà ta phrase. ${A.direPhrase(phrase)}`); return; }
    if (!garder(etat)) { dire(PLEIN); return; }
    const hors = A.horsPhrase(etat).map((a) => a.theme);
    carte(A.direPhrase(phrase) + (avant.phrases.length ? '\n\nJ\'ai gardé celle d\'avant.' : '')
      + (hors.length ? ` ${hors.join(', ')} n'y ${hors.length > 1 ? 'sont' : 'est'} plus : je garde ${hors.length > 1 ? 'ces aires' : 'cette aire'}.` : ''),
    [...(espace && !enPause() ? [['placer', 'Placer mes cartes dans cet ordre']] : []), ['oublier', 'Ce n\'est pas ma phrase']], (cle) => {
      if (cle === 'placer') { ordonner().catch(rate); return; }
      dire(garder(A.defaire(lire(), t)) ? (avant.phrases.length ? 'Oubliée. Celle d\'avant est de nouveau la bonne.' : 'Oubliée.') : PLEIN);
    });
  }
  function placer(d) {
    if (d.flou) { dire(`« ${d.flou.mots} » désigne plusieurs thèmes : ${d.flou.themes.map((x) => `« ${x.theme} »`).join(', ')}. Dis-moi son nom entier.`); return; }
    const avant = lire(), etat = A.deplacerTheme(avant, d, maintenant());
    if (etat !== avant && !garder(etat)) { dire(PLEIN); return; }
    dire(`${etat === avant ? 'Il y est déjà. ' : ''}${A.direPhrase(A.phraseCourante(etat))}`);
    if (etat !== avant && espace?.estPlace?.()) espace.refaire().catch(rate);   // les cartes suivent
  }
  const vivantes = (etat) => etat.aires.filter((a) => A.cartesDe(a).length);
  const commentNaitre = (etat) => `Regarde une carte d'une zone que tu as reliée (ou pose-moi dessus), puis dis-moi « c'est ${A.phraseCourante(etat).themes[0].theme} », ou un autre de tes thèmes.`;
  function lesAires() {
    const etat = lire(), ph = A.phraseCourante(etat);
    if (!ph) { dire(`Je n'ai pas encore ta phrase. ${LE_FORMAT}`); return; }
    const l = [...vivantes(etat)].sort((a, b) => a.place - b.place);
    if (!l.length) { dire(`${A.direPhrase(ph)}\n\nAucune aire encore. ${commentNaitre(etat)}`); return; }
    const mesures = new Map(A.mesure(etat).map((m) => [m.theme, m]));
    const choix = l.flatMap((a) => { const m = mesures.get(a.theme); return [
      ['aller:' + a.theme, `${a.theme} · ${cartesEnMots(A.cartesDe(a).length)}${m ? ` · ${m.oui} oui sur ${m.oui + m.non}` : ''}`], ['x:' + a.theme, '✕']]; });
    carte(`${A.direPhrase(ph)}\n\nTes aires, chacune avec ses cartes. ✕ vide l'aire ; les cartes et leurs liens ne bougent pas.`, choix, (cle) => {
      const theme = cle.replace(/^\w+:/, ''), a = lire().aires.find((x) => A.memeTheme(x.theme, theme));
      if (!a) return;
      if (cle.startsWith('x:')) { dire(garder(A.vider(lire(), theme, maintenant())) ? `${theme} est vide. Pour la refaire : « c'est ${theme} », devant ses cartes.` : PLEIN); return; }
      if (espace) espace.montrer(A.cartesDe(a), true); else dire(AILLEURS);
    }, { liste: true });
  }

  // ── une aire naît ──
  function naissance({ mots, themes, franc }) {
    const etat = lire();
    if (!A.phraseCourante(etat)) { dire(`Je n'ai pas encore ta phrase, et une aire porte un de ses thèmes. ${LE_FORMAT}`); return; }
    if (!espace) { dire(AILLEURS); return; }
    const z = espace.zone();
    if (z.erreur) {
      dire({ rien: 'Je ne vois pas de quelles cartes tu parles. ', seule: 'Cette carte n\'est reliée à rien. ', plusieurs: 'Je vois plusieurs zones reliées. ' }[z.erreur]
        + 'Mets une carte de la zone au milieu de l\'écran, ou pose-moi dessus, puis redis-le-moi.');
      return;
    }
    espace.montrer(z.cartes);
    if (themes.length === 1) { confirmer(themes[0].theme, z); return; }
    const liste = themes.length ? themes : A.phraseCourante(etat).themes;
    carte(themes.length ? `« ${mots} » désigne plusieurs thèmes. Lequel ?` : `Je ne vois pas « ${mots} » dans ta phrase. C'est lequel de tes thèmes ?`,
      [...liste.map((x, k) => ['theme:' + k, x.theme]), ['non', 'Laisser']], (cle) => { if (cle !== 'non') confirmer(liste[+cle.slice(6)].theme, z); });
  }
  function confirmer(theme, z) {
    const etat = lire(), main = deLaMain(espace.liens(), z.cartes), n = z.cartes.length;
    const deja = etat.aires.find((a) => A.memeTheme(a.theme, theme)), siennes = new Set(deja ? A.cartesDe(deja) : []);
    if (z.cartes.every((c) => siennes.has(c))) { dire(`Cette zone est déjà **${theme}** : ${cartesEnMots(siennes.size)}.`); return; }
    const ailleurs = vivantes(etat).filter((a) => a !== deja).map((a) => [a.theme, A.cartesDe(a).filter((c) => z.cartes.includes(c)).length]).filter(([, k]) => k);
    let texte = `**${theme}**, c'est cette zone ? ${cartesEnMots(n)} reliées, autour de « ${espace.titre(z.centre)} ». Je les entoure.`;
    if (!main.length) texte += '\n\nAucun de ces liens n\'est de ta main : ce sont ceux que je t\'avais proposés, et que tu as acceptés.';
    else if (main.length < n) texte += `\n\n${f0(main.length)} tiennent par des liens faits de ta main ; ${n - main.length > 1 ? `les ${f0(n - main.length)} autres` : 'l\'autre'}, seulement par des liens que je t'avais proposés.`;
    if (siennes.size) texte += `\n\nL'aire a déjà ${cartesEnMots(siennes.size)} : celles-ci s'y ajoutent.`;
    for (const [autre, k] of ailleurs) texte += `\n\n${cartesEnMots(k)} ${k > 1 ? 'quitteront' : 'quittera'} **${autre}**.`;
    carte(texte, [['tout', main.length > 1 && main.length < n ? `Les ${f0(n)}` : `Oui, les ${f0(n)}`],
      ...(main.length > 1 && main.length < n ? [['main', `Les ${f0(main.length)} de ma main`]] : []), ['non', 'Laisser']], (cle) => {
      if (cle === 'non') return;
      naitre(theme, cle === 'main' ? main : z.cartes).catch(rate);
    });
  }
  async function naitre(theme, cartes) {
    const t = maintenant(), r = A.naitre(lire(), { theme, cartes, t });
    if (r.erreur || !garder(r.etat)) { dire(r.erreur ? 'Ce thème n\'est plus dans ta phrase.' : PLEIN); return; }
    const aire = r.etat.aires.find((a) => A.memeTheme(a.theme, theme));
    const texte = `**${theme}** : ${cartesEnMots(A.cartesDe(aire).length)}. C'est dans ma tête, rien ne change dans l'espace.`;
    const choix = [['defaire', 'Défaire']];
    const id = carte(texte, choix, () => { dire(garder(A.defaire(lire(), t)) ? 'Défait. Tes cartes et tes liens n\'ont pas bougé.' : PLEIN); });
    // ce qu'elle vaut, dit aussitôt : reconnaît-elle ses propres cartes ?
    await attendre(60);
    const P = A.preparer(uneParSens(await espace.cartes(), A.lesPrises(r.etat))), m = A.apprendre(P, r.etat, aire);
    if (lire().aires.some((a) => a.versions.some((v) => v.t === t))) repeindre(id, { texte: `${texte}\n\n${mot(A.direAire(m))}${sansSens(m)}`, choix });
  }
  // « **Violon** : quand je lui cache… » → « Quand je lui cache… » (le thème vient d'être dit)
  const mot = (s) => { const r = s.replace(/^\*\*.*?\*\* : /, ''); return r[0].toUpperCase() + r.slice(1); };
  const sansSens = (m) => (m.total > m.lues && m.muette !== 'cartes' ? ` ${cartesEnMots(m.total - m.lues)} n'${m.total - m.lues > 1 ? 'ont' : 'a'} pas encore de sens pour moi.` : '');

  // ── le flair ──
  async function flair() {
    let etat = lire();
    if (!A.phraseCourante(etat)) { dire(`Rien encore : je n'ai pas ta phrase. ${LE_FORMAT}`); return; }
    if (!vivantes(etat).length) { dire(`Rien encore : je n'ai aucune aire. ${commentNaitre(etat)}`); return; }
    if (!espace) { dire(AILLEURS); return; }
    const id = direChoix({ texte: 'Je flaire tes derniers dépôts…', choix: [], source: 'aires' });
    await attendre(60);
    const toutes = await espace.cartes(), ici = new Set(toutes.map((c) => c.id));
    // ce qu'elle a relié à la main depuis prolonge ses aires ; les liens proposés par Flora, non
    const main = espace.liens().filter((l) => !l.sorte && ici.has(l.a) && ici.has(l.b)).map((l) => [l.a, l.b]);
    const avant = lire(), p = A.prolonger(avant, main, maintenant());
    etat = p.etat.aires.some((a, k) => a !== avant.aires[k]) && garder(p.etat) ? p.etat : avant;
    const prises = A.lesPrises(etat), cartes = uneParSens(toutes, prises);
    const { depots, sans, depuis } = A.derniersDepots(cartes, prises, { n: RECENTS, maintenant: maintenant() });
    const f = A.flairer(A.preparer(cartes), etat, depots.map((c) => c.id));
    const dites = f.reponses.filter((r) => r.reponse === 'reclamee' || r.reponse === 'disputee'), autres = f.reponses.filter((r) => r.reponse === 'aucune');
    const l = [];
    if (depots.length) {
      const rec = dites.filter((r) => r.reponse === 'reclamee').length, dis = dites.length - rec;
      l.push(`${depots.length > 1 ? `Tes ${f0(depots.length)} derniers dépôts` : 'Ton dernier dépôt'} hors des aires, depuis le ${jour(depuis)} : **${rec} réclamé${rec > 1 ? 's' : ''}**, ${dis ? `${dis} disputé${dis > 1 ? 's' : ''}, ` : ''}${autres.length} dont aucune aire ne veut.`);
    } else l.push('Aucun dépôt récent hors des aires dont j\'aie le sens.');
    const parlent = f.aires.filter((a) => !a.muette);
    if (parlent.length) l.push(`Quand je leur cache leurs propres cartes, j'en reconnais : ${parlent.map((a) => `**${a.theme}** ${a.reconnues} sur ${a.lues}`).join(', ')}.`);
    for (const a of f.aires) if (a.muette) l.push(A.direAire(a));
    for (const [k, a] of etat.aires.entries()) if (a !== avant.aires[k]) l.push(`Tes liens ont fait entrer ${cartesEnMots(a.versions[a.versions.length - 1].plus.length)} dans **${a.theme}**.`);
    if (p.ponts.length) l.push(`${cartesEnMots(p.ponts.length)} ${p.ponts.length > 1 ? 'tiennent' : 'tient'} à deux aires par tes liens : ${p.ponts.length > 1 ? 'elles n\'entrent' : 'elle n\'entre'} dans aucune.`);
    if (sans.length) l.push(`${cartesEnMots(sans.length)} de la même période (${parGenre(sans)}) ${sans.length > 1 ? 'n\'ont' : 'n\'a'} pas encore de sens pour moi : je n'en dis rien.${sans.some((c) => !/photo|image/.test(c.genre)) ? ' **⋯ › tout › Outils › Vectoriser…** peut en donner un.' : ''}`);
    const choix = [...(dites.length ? [['suite', dites.length > 1 ? `Voir les ${dites.length}, une par une` : 'La voir']] : []), ...(autres.length ? [['autres', autres.length > 1 ? `Les ${autres.length} dont aucune ne veut` : 'Celui dont aucune ne veut']] : [])];
    repeindre(id, { texte: l.join('\n\n'), choix, garde: ['autres'] });
    enCours.set(id, (cle) => { if (cle === 'suite') uneParUne(dites); else lesAutres(autres); });
  }
  const parGenre = (l) => { const n = new Map(); for (const c of l) n.set(c.genre, (n.get(c.genre) || 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1]).map(([g, k]) => `${f0(k)} ${k > 1 ? espace.pluriel(g) : g}`).join(', '); };

  // carte par carte, dans la même carte de Flora ; chaque réponse est gardée aussitôt
  function uneParUne(dites) {
    let k = 0;
    const faites = new Map();   // rang → 'oui' | 'non'
    const choix = (r) => [...(r.reponse === 'reclamee' ? [['oui:0', 'Oui']] : r.entre.map((s, j) => ['oui:' + j, s.theme])),
      ['non', r.reponse === 'reclamee' ? 'Non' : 'Ni l\'une ni l\'autre'], ['aller:' + r.carte, 'Regarder la carte'], ...(k ? [['avant', '‹ La précédente']] : []), ['fin', 'Arrêter']];
    const texte = (r) => `**${k + 1} sur ${dites.length}** · ${espace.nom(r.carte)}\n\n${A.direReponse(r, espace.titre)}${faites.has(k) ? `\n\n*Tu as dit ${faites.get(k)}.*` : ''}`;
    const id = carte(texte(dites[0]), choix(dites[0]), (cle) => {
      const r = dites[k];
      // le fil se ferme en y allant, et ses cartes se replient : celle-ci attend, dépliée
      if (cle.startsWith('aller:')) { espace.aller(r.carte); repeindre(id, { texte: texte(r), choix: choix(r) }); return; }
      if (cle === 'fin') { bilan(); return; }
      if (cle === 'avant') k--;
      else {
        const t = maintenant(), entre = r.reponse === 'reclamee' ? [r] : r.entre;
        let etat = lire();
        if (cle === 'non') for (const s of entre) etat = A.repondre(etat, { carte: r.carte, theme: s.theme, oui: false, part: s.part, t });
        else { const s = entre[+cle.slice(4)]; etat = A.repondre(etat, { carte: r.carte, theme: s.theme, oui: true, part: s.part, t }); }
        if (!garder(etat)) { dire(PLEIN); return; }
        faites.set(k, cle === 'non' ? 'non' : 'oui');
        k++;
      }
      if (k >= dites.length) bilan(); else repeindre(id, { texte: texte(dites[k]), choix: choix(dites[k]) });
    }, { garde: ['aller:'] });
    function bilan() {
      const oui = [...faites.values()].filter((x) => x === 'oui').length, reste = dites.length - faites.size;
      const m = A.mesure(lire()).map((x) => `**${x.theme}** ${x.oui} oui sur ${x.oui + x.non}`).join(', ');
      repeindre(id, { choix: [], texte: `${faites.size ? `${oui} oui, ${faites.size - oui} non.` : 'On s\'arrête là.'}${reste ? ` ${reste > 1 ? `Les ${reste} autres reviendront` : 'L\'autre reviendra'} la prochaine fois.` : ''}${m ? `\n\nDepuis le début : ${m}.` : ''}` });
    }
  }
  function lesAutres(autres) {
    carte('Aucune aire ne veut de ceux-ci. S\'il y en a un que j\'aurais dû réclamer, relie-le à la main à une carte de sa zone : j\'apprends de tes liens, jamais de mes propositions.',
      autres.map((r) => ['aller:' + r.carte, espace.nom(r.carte) + (r.refus.length ? ` (${r.refus.join(', ')}, sans ton non)` : '')]), (cle) => espace.aller(cle.slice(6)), { liste: true });
  }

  // ── les cartes dans son ordre (placer-ordre.js) ──
  // En pause (Perig, 29 déc. : tout l'espace d'un coup, « c'est bien trop dangereux » ; et un thème ne se
  // reconnaît pas à son nom). Seuls les essais l'ouvrent, en attendant le contrôle des cartes récentes.
  const enPause = () => { try { return stock.getItem('florilege-placement-essai') !== '1'; } catch (_) { return true; } };
  const SOURCE = { phrase: 'ta phrase', jardins: 'tes jardins' };
  async function ordonner() {
    if (enPause()) { dire('C\'est en pause : je ne déplace plus tout ton espace d\'un coup. Ton ordre est gardé.'); return; }
    if (!espace) { dire(AILLEURS); return; }
    const o = espace.ordre();
    if (!o) { dire(`Je n'ai pas encore ton ordre. ${LE_FORMAT} Ou dessine-le : « mes jardins ».`); return; }
    const manque = await espace.nomsSansSens();
    if (!manque.length) { await apercu(); return; }
    carte(`Pour savoir quelles cartes vont à quel thème, il me faut le sens de ${manque.length > 1 ? `ces ${manque.length} noms` : 'ce nom'} : ${manque.join(', ')}.\n\nJe les envoie une fois à OpenRouter, sans rétention, et rien d'autre : ni tes cartes, ni l'ordre.`,
      [['oui', 'Envoyer les noms'], ['non', 'Laisser']], (cle) => { if (cle === 'oui') espace.demanderNoms(manque).then(apercu).catch(rate); });
  }
  // ce que ça donnerait, avant que rien ne bouge
  async function apercu() {
    const id = direChoix({ texte: 'Je regarde où irait chaque carte…', choix: [], source: 'aires' });
    await attendre(60);
    const o = espace.ordre(), j = await espace.juger(), c = O.compter(j.juges, { themes: j.themes }), ex = j.themes.map(() => []);
    for (const x of [...j.cartes].sort((a, b) => (b.depose || 0) - (a.depose || 0))) { const y = j.juges.get(x.id); if (y.e === 'nette' && ex[y.t].length < 2) ex[y.t].push(x.id); }
    const l = j.themes.map((t, k) => t.theme ? `- **${t.theme}** : ${cartesEnMots(c.parTheme[k])}${ex[k].length ? `, dont ${ex[k].map((i) => `« ${espace.titre(i)} »`).join(' et ')}` : ''}` : '- *une place gardée vide*');
    repeindre(id, { texte: `D'après ${SOURCE[o.source]}, de gauche à droite :\n\n${l.join('\n')}\n\nÀ part, à droite, après un vide : ${f0(c.disputee)} que deux thèmes se disputent, ${f0(c.part)} dont aucun ne veut, ${f0(c.sans)} dont je n'ai pas le sens.\n\nCe que tu as déplacé à la main ne bouge pas, ce que tu as relié reste d'un seul tenant, et les dates ne changent pas.`,
      choix: [['oui', 'Les placer'], ['non', 'Laisser comme c\'est']] });
    enCours.set(id, (cle) => { if (cle === 'oui') espace.placer().then((ok) => (ok ? place() : dire(PLEIN))).catch(rate); });
  }
  const place = () => carte('C\'est placé dans ton ordre. Les dernières déposées, on les regarde une par une ? C\'est de tes réponses que j\'apprends.',
    [['trancher', 'Les dernières, une par une'], ['etat', 'Où on en est'], ['revenir', 'Revenir comme avant']], suite, { garde: ['trancher', 'etat', 'revenir'] });
  function suite(cle) {
    if (cle === 'trancher') trancher().catch(rate);
    else if (cle === 'etat') espace.juger().then(etatPlace).catch(rate);
    else if (cle === 'revenir') dire(espace.revenir() ? 'Tout est revenu comme avant, tes déplacements compris. Tes réponses sont gardées.' : 'Tes cartes ne sont pas dans ton ordre.');
  }
  function etatPlace(j) {
    const c = espace.compter(j), reste = c.total - c.toi;
    carte(O.direCompte(c), [...(reste ? [['trancher', 'Les dernières, une par une']] : []), ['revenir', 'Revenir comme avant']], suite, { garde: ['trancher', 'revenir'] });
  }
  // le récent d'abord : chaque dépôt qu'elle n'a pas encore tranché, avec la place proposée
  async function trancher() {
    const j = await espace.juger(), t0 = maintenant(), noms = j.themes.map((x) => x.theme);
    const l = j.cartes.filter((c) => c.depose && c.depose <= t0 && j.juges.get(c.id).e !== 'dite' && !espace.tenue(c.id) && !espace.laissee(c.id)).sort((a, b) => b.depose - a.depose).slice(0, RECENTS);
    if (!l.length) { dire('Tu as tranché tous tes dépôts.'); return; }
    let k = 0, tous = false, faites = 0;
    const texte = () => { const c = l[k], x = j.juges.get(c.id);
      return `**${k + 1} sur ${l.length}** · ${espace.nom(c.id)}\n\n` + (tous ? 'Chez quel thème ?' : x.e === 'nette' ? `Je la vois chez **${noms[x.t]}**.` : x.e === 'disputee' ? `**${noms[x.t]}** et **${noms[x.u]}** se la disputent.`
        : x.e === 'sans' ? 'Je n\'ai pas son sens. Chez quel thème ?' : `Aucun thème ne la réclame ; le plus proche est **${noms[x.t]}**.`); };
    const choix = () => { const x = j.juges.get(l[k].id), th = (i) => ['theme:' + i, noms[i]];
      const vus = tous || x.e === 'sans' ? noms.map((_, i) => i).filter((i) => noms[i]) : x.e === 'nette' ? [x.t] : [x.t, x.u].filter((i) => i !== undefined && noms[i]);
      return [...vus.map(th), ...(tous || x.e === 'sans' ? [] : [['tous', 'Un autre thème']]), ['part', 'À part, pour l\'instant'], ['aller', 'Regarder la carte'], ...(k ? [['avant', '‹ La précédente']] : []), ['fin', 'Arrêter']]; };
    const id = carte(texte(), choix(), (cle) => {
      const c = l[k], x = j.juges.get(c.id);
      if (cle === 'aller') { espace.aller(c.id); repeindre(id, { texte: texte(), choix: choix() }); return; }
      if (cle === 'fin') { bilan(); return; }
      if (cle === 'tous') tous = true;
      else if (cle === 'avant') { k--; tous = false; }
      else {
        const t = maintenant(); let etat = lire();
        // une réponse remplace la précédente : la carte n'est que d'un thème à la fois
        etat = { ...etat, reponses: etat.reponses.filter((r) => r.carte !== c.id) };
        if (cle === 'part') { if (x.e === 'nette') etat = A.repondre(etat, { carte: c.id, theme: noms[x.t], oui: false, t }); espace.laisser(c.id); }
        else {
          const i = +cle.slice(6);
          espace.laisser(c.id, false);
          if (x.e === 'nette' && x.t !== i) etat = A.repondre(etat, { carte: c.id, theme: noms[x.t], oui: false, t });
          etat = A.repondre(etat, { carte: c.id, theme: noms[i], oui: true, t });
        }
        if (!garder(etat)) { dire(PLEIN); return; }
        faites++; k++; tous = false;
      }
      if (k >= l.length) bilan(); else repeindre(id, { texte: texte(), choix: choix() });
    }, { garde: ['aller'] });
    async function bilan() {
      repeindre(id, { choix: [], texte: faites ? 'Je replace, avec ce que tu viens de m\'apprendre…' : 'On s\'arrête là.' });
      if (!faites) return;
      try { const n = await espace.refaire(); repeindre(id, { choix: [], texte: `${f0(faites)} tranchée${faites > 1 ? 's' : ''}. L'espace a suivi.` }); etatPlace(n || await espace.juger()); } catch (e) { rate(e); }
    }
  }

  const rate = (e) => dire('Je n\'ai pas pu : ' + (e?.message || e));
  intercepter((texte) => {
    const phrase = A.lirePhrase(texte);
    if (phrase) { coller(phrase); return true; }
    if (A.uneSeuleLigne(texte)) { dire('Un seul thème : il m\'en faut au moins deux pour un ordre. Colle-moi toute la phrase.'); return true; }
    if (O.demande(texte)) { ordonner().catch(rate); return true; }
    const etat = lire(), d = demandePlace(texte, etat);
    if (d) { placer(d); return true; }
    const n = demandeNaitre(texte, etat);
    if (n) { naissance(n); return true; }
    if (demandeFlair(texte)) { flair().catch(rate); return true; }
    if (demandeAires(texte)) { lesAires(); return true; }
    return false;
  }, { premier: true, nom: 'aires' });
  return { placer: () => ordonner().catch(rate), etat: etatPlace };
}
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
// Un événement qui se répète a une carte par fois, toutes du même sens : une seule compte, avec
// celles qui sont dans une aire. Sinon cent fois le même mardi feraient l'ordinaire.
export function uneParSens(cartes, prises) {
  const vus = new Set(cartes.filter((c) => c.sens && prises.has(c.id)).map((c) => c.sens));
  return cartes.filter((c) => { if (!c.sens || prises.has(c.id)) return true; if (vus.has(c.sens)) return false; vus.add(c.sens); return true; });
}
