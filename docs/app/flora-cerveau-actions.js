// Lire l'action que propose l'IA, sans dépendre de l'appel d'outils natif.
//
// L'IA répond en texte ; au plus une action, seule sur sa ligne :
//   ACTION nom {"arg": valeur}
// On la lit, on la vérifie (action connue, arguments valides, identifiants qui
// existent dans la scène), on la répare quand c'est évident ; sinon on rend une
// erreur, que le harnais redit une fois à l'IA avant d'abandonner l'action.
//
// Ce qui est évident, vu avec de petits modèles (outils/banc) : la casse du nom, des
// guillemets simples ou français, des virgules en trop, des clés ou des dates sans
// guillemets, un vrai retour à la ligne dans un texte, une accolade oubliée à la fin, le
// mot ACTION oublié ou au milieu d'une phrase, un titre à la place d'un identifiant, un
// identifiant recopié avec une faute, une période dite en mots.

import { GESTES, LECTURES } from './flora-catalogue.js?v=20261229-2';
import { sorteDuMot, SORTES } from './ranger.js?v=20261229-2';
import { EFFACER_MAX } from './effacer.js?v=1';
import { periodeDe } from './flora-periodes.js?v=20261229-2';
import { RECETTES, recetteDe, rythmeDe } from './flora-recettes.js?v=1';
import { fiche as laFiche, lancables } from './flora-fonctions.js?v=20261229-2';
import { preparer as preparerCommande } from './flora-commandes.js?v=20261229-1';
import './flora-fiches.js?v=20261229-3';
import { METIERS, JARDIN, la, metierDe, plan } from './flora-filles.js?v=20261229-2';

const NOMS = [...Object.keys(GESTES), ...Object.keys(LECTURES), 'ordonnerGroupes', 'regrouper'];
const UN_NOM = '(' + NOMS.join('|') + ')';
const LIGNE = /^[\s>*_`-]*ACTION\b[\s*_`]*:?[\s*_`]*([A-Za-zÀ-ÿ_]+)[*_`]*\s*:?\s*(.*)$/i;
const SANS_LE_MOT = new RegExp(`^[\\s>*_\`-]*(?:call:)?${UN_NOM}\\s*[:(]?\\s*(\\{.*)$`, 'i');          // « chercher {"mots": …} »
const DANS_LA_PHRASE = new RegExp(`^(.*\\S)[\\s*_\`(]+ACTION\\s*:?\\s*${UN_NOM}\\s*(\\{.*)$`, 'i');   // « Je t'y emmène ? ACTION voler {…} »
const EN_JSON = new RegExp(`^\\s*\\{\\s*"?(?:action|name|nom|tool|function)"?\\s*:\\s*"?${UN_NOM}"?\\s*,?\\s*(.*)$`, 'i');   // {"action": "voler", "id": …}

const ID_SEUL = new RegExp(`^[\\s>*_\`-]*${UN_NOM}\\s*[:(]?\\s*["«]?\\s*([acsivnpe][0-9a-z]{4,7}(?:-\\d+)?)\\s*["»]?\\)?\\s*\\.?$`, 'i');   // « lire c1x9k2 »

// Sépare le texte pour la personne de la (première) ligne ACTION ; les suivantes vont dans
// `suite` (plusieurs gestes d'affilée, acceptés d'un seul toucher).
export function extraire(reponse) {
  const lignes = String(reponse ?? '').replace(/<\|?\/?tool_call\|?>/g, '\n').split('\n');
  const garde = [], suite = [];
  const lues = [];
  for (let i = 0; i < lignes.length; i++) {
    const l = lignes[i];
    if (/^\s*```\s*\w*\s*$/.test(l)) continue;           // clôtures de code
    let nom = '', args = '', m, franche = true;
    if ((m = l.match(LIGNE))) { nom = m[1]; args = m[2]; }
    else if ((m = l.match(DANS_LA_PHRASE))) { garde.push(m[1]); nom = m[2]; args = m[3]; }
    else if ((m = l.match(SANS_LE_MOT))) { nom = m[1]; args = m[2]; franche = false; }
    else if ((m = l.match(ID_SEUL))) { nom = m[1]; args = `{"id": "${m[2]}"}`; franche = false; }
    else if ((m = l.match(EN_JSON))) { nom = m[1]; args = '{' + m[2].replace(/^"?(?:args|arguments|parameters|input)"?\s*:\s*\{/i, '').replace(/\}\s*\}\s*$/, '}'); }
    else { garde.push(l); continue; }
    // un json étalé sur plusieurs lignes : on le suit jusqu'à l'accolade fermante
    const solde = s => { const h = s.replace(/"(?:[^"\\]|\\.)*"/g, '""'); return (h.match(/\{/g) || []).length - (h.match(/\}/g) || []).length; };
    while (solde(args) > 0 && i + 1 < lignes.length && !/^\s*ACTION\b/.test(lignes[i + 1])) args += '\n' + lignes[++i];
    lues.push({ nom, args: args.replace(/```\w*/g, '').replace(/`+\s*$/g, '').trim(), franche });
  }
  // les lignes écrites comme il faut d'abord : une petite IA récite parfois la liste de ses gestes
  // avant de répondre. Et la même lecture demandée pour plusieurs cartes n'en est pas une.
  const franches = lues.filter(b => b.franche), bonnes = franches.length ? franches : lues.length > 1 && lues.every(b => b.nom === lues[0].nom) ? [] : lues;
  const [brut = null, ...reste] = bonnes.map(({ nom, args }) => ({ nom, args }));
  suite.push(...reste);
  return { texte: garde.join('\n').replace(/\n{3,}/g, '\n\n').trim(), brut, ...(suite.length ? { suite } : {}) };
}

// Un objet JSON, même abîmé → objet, ou null. D'abord tel quel ; sinon lu à la main, en
// pardonnant ce qui ne laisse aucun doute.
export function lireJson(s) {
  s = String(s ?? '').trim();
  if (!s) return {};
  const debut = s.indexOf('{');
  if (debut < 0) return null;
  const fin = s.lastIndexOf('}');
  if (fin > debut) try { const o = JSON.parse(s.slice(debut, fin + 1)); if (o && typeof o === 'object' && !Array.isArray(o)) return o; } catch (_) { /* à la main */ }
  try { const o = lireSouple(s.slice(debut)); return o && typeof o === 'object' && !Array.isArray(o) ? o : null; } catch (_) { return null; }
}
const OUVRE = '"\'“”«‘’', FERME = { '"': '"”“', '\'': '\'’', '“': '”"“', '”': '”"', '«': '»', '‘': '’\'', '’': '’\'' };
function lireSouple(s) {
  let i = 0;
  const vide = () => { while (i < s.length && /[\s,]/.test(s[i])) i++; };
  const suite = k => { while (k < s.length && /\s/.test(s[k])) k++; return s[k]; };
  function chaine() {
    const f = FERME[s[i++]];
    let r = '';
    for (; i < s.length; i++) {
      const c = s[i];
      if (c === '\\') { const e = s[++i]; r += e === 'n' ? '\n' : e === 't' ? ' ' : e === 'u' && /^[0-9a-f]{4}$/i.test(s.slice(i + 1, i + 5)) ? String.fromCharCode(parseInt(s.slice(i + 1, (i += 4) + 1), 16)) : e ?? ''; continue; }
      // un guillemet ne ferme que devant une virgule, un deux-points, une fermeture ou la fin :
      // les autres sont dans le texte
      if (f.includes(c)) { const n = suite(i + 1); if (n === undefined || /[,:}\]]/.test(n)) { i++; return r.trim(); } }
      r += c;
    }
    return r.replace(/[\s}\]]+$/, '');   // jamais fermée : la réponse a été coupée, ou la fin oubliée
  }
  function valeur() {
    vide();
    const c = s[i];
    if (c === '{') return objet();
    if (c === '[') { i++; const l = []; for (;;) { vide(); if (i >= s.length) return l; if (s[i] === ']') { i++; return l; } if (s[i] === '}') return l; l.push(valeur()); } }
    if (OUVRE.includes(c)) return chaine();
    // sans guillemets : jusqu'à la virgule ou la fermeture (une date, un identifiant, un nombre)
    let k = i; while (k < s.length && !/[,}\]\n]/.test(s[k])) k++;
    const v = s.slice(i, k).trim(); i = Math.max(k, i + 1);
    return /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v === 'true' ? true : v === 'false' ? false : /^(null|none|undefined)?$/i.test(v) ? null : v;
  }
  function objet() {
    const o = {};
    if (s[i] === '{') i++;
    for (;;) {
      vide();
      if (i >= s.length) return o;
      if (s[i] === '}') { i++; return o; }
      let cle;
      if (OUVRE.includes(s[i])) cle = chaine();
      else { const m = s.slice(i).match(/^[\p{L}_]\w*/u); if (!m) throw new Error('clé illisible'); cle = m[0]; i += cle.length; }
      vide();
      if (s[i] !== ':' && s[i] !== '=') throw new Error('deux-points attendus');
      i++;
      o[cle] = valeur();
    }
  }
  return objet();
}

// Une date en ms : nombre (ms, secondes, ou année), « 1987 », « 1987-06 », ISO.
export function enTemps(v) {
  if (typeof v === 'number' && Number.isFinite(v)) {
    if (v >= 1000 && v < 10000) return new Date(v, 6, 1, 12).getTime();
    if (v > 1e11) return v;
    if (v > 1e8) return v * 1000;
    return null;
  }
  if (typeof v !== 'string') return null;
  const s = v.trim().replace(/^vers\s+/i, '');
  let m;
  if ((m = s.match(/^(\d{4})$/))) return new Date(+m[1], 6, 1, 12).getTime();
  if ((m = s.match(/^(\d{4})-(\d{1,2})$/))) return new Date(+m[1], +m[2] - 1, 15, 12).getTime();
  if (/^\d+$/.test(s)) return enTemps(+s);
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/))) return new Date(+m[1], +m[2] - 1, +m[3], 12).getTime();
  const t = Date.parse(s);
  return Number.isFinite(t) ? t : null;
}

// une date, un mois ou une année, en entier : [premier instant, dernier instant], heure locale
export function bornes(v) {
  const s = String(v ?? '').trim();
  let m;
  if ((m = s.match(/^(\d{4})$/))) return [new Date(+m[1], 0, 1).getTime(), new Date(+m[1] + 1, 0, 1).getTime() - 1];
  if ((m = s.match(/^(\d{4})-(\d{1,2})$/))) return [new Date(+m[1], +m[2] - 1, 1).getTime(), new Date(+m[1], +m[2], 1).getTime() - 1];
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/))) return [new Date(+m[1], +m[2] - 1, +m[3]).getTime(), new Date(+m[1], +m[2] - 1, +m[3] + 1).getTime() - 1];
  const t = enTemps(v);
  return t == null ? null : [t, t];
}

const court = (s, n = 60) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const plat = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const jour = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// L'argument qu'une IA faible écrit seul, sans accolades : ACTION voler c1x9k2, ACTION chercher "potager"
const PRINCIPAL = { voler: 'id', lire: 'id', echos: 'id', ailleurs: 'id', relies: 'id', selectionner: 'id', chercher: 'mots', guide: 'mots', page: 'nom',
  cadrer: 'periode', periode: 'periode', montrer: 'ids', rassembler: 'ids', avancer: 'ids', reculer: 'ids', effacer: 'ids', plier: 'ids', poserFleur: 'texte', retenir: 'texte', ranger: 'sujet',
  relier: 'ids', delier: 'ids', ouvrir: 'id', compter: 'mots', calculer: 'calcul', mission: 'sujet', fille: 'metier', veille: 'sujet' };
export function lireArgs(nom, brut) {
  const o = lireJson(brut);
  // « … » : la forme de la liste, recopiée sans la remplir
  if (o) return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? v.filter(x => x !== '…') : v]).filter(([, v]) => v !== '…'));
  const seul = String(brut ?? '').match(/^\{\s*["'«“]?([^"'«»“”{}:]+?)["'»”]?\s*\}/);   // {"levain"}
  if (seul) brut = seul[1];
  const s = String(brut ?? '').trim().replace(/^\(|\)$/g, '').trim();
  if (/^[\p{L}_]+\s*[:=]/u.test(s)) { const p = lireJson(`{${s}}`); if (p && Object.keys(p).length) return p; }
  const cle = Object.entries(PRINCIPAL).find(([n]) => n.toLowerCase() === String(nom).toLowerCase())?.[1];
  const v = s.replace(/^\[|\]$/g, '').replace(/^["'«“\s]+|["'»”\s.]+$/g, '');
  return cle && v && !/[{}]/.test(v) ? { [cle]: v } : null;
}

// distance d'édition, bornée à 2 : une lettre fausse, en trop ou oubliée dans un identifiant
function loin(a, b) {
  if (Math.abs(a.length - b.length) > 1) return 9;
  let l = Array.from({ length: b.length + 1 }, (_, k) => k);
  for (let i = 1; i <= a.length; i++) {
    const n = [i];
    for (let k = 1; k <= b.length; k++) n[k] = Math.min(l[k] + 1, n[k - 1] + 1, l[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1));
    l = n;
  }
  return l[b.length];
}

// Vérifie et répare une action ; rend { action, args, resume } ou { erreur }.
// defauts : { pres?, t? } ajoutés à poserFleur quand l'IA les oublie ; { maintenant } pour
//   compter les périodes ; { connues: [{ id, titre }] } les cartes dont on a déjà parlé (pour
//   retrouver celle qu'elle désigne par son titre, ou avec une faute dans l'identifiant).
// Une lecture (chercher, lire…) rend en plus lecture: true : le harnais la fait aussitôt.
export function verifier(nomBrut, args, scene, defauts = {}) {
  const noms = [...Object.keys(GESTES), ...Object.keys(LECTURES)];
  const action = noms.find(n => n.toLowerCase() === String(nomBrut).toLowerCase());
  if (!action) return { erreur: `action inconnue « ${nomBrut} » ; les actions possibles sont : ${noms.join(', ')}` };
  if (!args) return { erreur: `les arguments de ${action} ne sont pas un objet JSON valide` };
  const maintenant = defauts.maintenant ?? Date.now();
  const exacte = id => { if (id == null || id === '') return null; try { return scene?.spica?.(String(id)) || null; } catch (_) { return null; } };
  let autour = null;   // les cartes dont il peut être question : à l'écran, ou déjà nommées
  const connues = () => {
    if (autour) return autour;
    let vis = [];
    try { vis = scene?.regard?.()?.visibles || []; } catch (_) { /* rien */ }
    const m = new Map();
    for (const c of [...(defauts.connues || []), ...vis]) if (c?.id && !m.has(c.id)) m.set(String(c.id), c);
    return (autour = [...m.values()]);
  };
  // ce que l'IA a écrit → l'identifiant d'une vraie carte, ou null
  const resoudre = v => {
    if (v && typeof v === 'object') v = v.id ?? v.titre;
    const s = String(v ?? '').trim();
    if (!s) return null;
    if (exacte(s)) return s;
    for (const j of s.match(/[a-z][0-9a-z]{3,8}(?:-\d+)?/g) || []) if (exacte(j)) return j;      // « c1x9k2 (Semis) », « id: c1x9k2 »
    const p = plat(s);
    if (p.length >= 4) {
      const memes = connues().filter(c => plat(c.titre) === p), dedans = memes.length ? memes : connues().filter(c => { const t = plat(c.titre); return t && (p.length >= 6 && t.includes(p) || t.length >= 8 && p.includes(t)); });
      if (dedans.length === 1 && exacte(dedans[0].id)) return String(dedans[0].id);
    }
    if (/^[a-z][0-9a-z-]{4,10}$/.test(s)) {
      const proches = connues().filter(c => loin(s, String(c.id)) <= 1);
      if (proches.length === 1 && exacte(proches[0].id)) return String(proches[0].id);
    }
    return null;
  };
  const fiche = id => { const r = resoudre(id); return r ? exacte(r) : null; };
  const titre = id => court(fiche(id)?.titre || id, 40);
  const liste = v => {
    if (v == null) return [];
    if (Array.isArray(v)) return v.filter(x => x != null && x !== '').map(x => typeof x === 'object' ? String(x.id ?? x.titre ?? '') : String(x));
    if (resoudre(v)) return [String(v)];
    return String(v).split(/[\s,;|]+/).filter(Boolean);
  };
  const cartes = () => {
    const demandes = liste(args.ids ?? args.id ?? args.cartes ?? args.carte);
    return { demandes, bons: [...new Set(demandes.map(resoudre).filter(Boolean))] };
  };
  const inconnues = (quoi, d) => ({ erreur: `${quoi} : aucun de ces identifiants n'existe (${d.join(', ') || 'liste vide'})` });
  const uneCarte = () => { const v = args.id ?? args.carte ?? liste(args.ids)[0]; return { v: v ?? '(aucun)', id: resoudre(v) }; };
  const quoiDe = bons => bons.length === 1 ? `« ${titre(bons[0])} »` : `${bons.length} éléments`;
  // une période : { periode: "mars 2025" }, ou debut et fin (dates, mois, années, ou des mots)
  const laPeriode = () => {
    const vide = v => v == null || v === '';
    const p = args.periode ?? args.quand ?? args.date ?? args.annee ?? args.mois;
    const de = v => vide(v) ? null : periodeDe(v, maintenant) || bornes(v);
    const a = de(args.debut), b = de(args.fin), c = de(p);
    if ((!vide(args.debut) && !a) || (!vide(args.fin) && !b) || (!vide(p) && !c && !a && !b)) return { illisible: true };
    if (!a && !b) return c ? { debut: c[0], fin: c[1] } : {};
    if (!a || !b) return { ...(a ? { debut: a[0] } : { fin: b[1] }), seule: a || b };
    return a[0] <= b[1] ? { debut: a[0], fin: b[1] } : { debut: b[0], fin: a[1] };
  };
  const sortesDe = () => {
    const v = args.sorte ?? args.sortes, brut = (Array.isArray(v) ? v : [v]).filter(x => x != null && x !== '');
    return { brut, sortes: [...new Set(brut.map(sorteDuMot).filter(Boolean))] };
  };
  const pluriel = x => x === 'agenda' ? 'l\'agenda' : 'les ' + x.split(' ').map((w, k) => k === 0 || /e$|ée$|ue$/.test(w) ? w + 's' : w).join(' ');
  const mots = (...cles) => { for (const k of cles) if (args[k] != null && args[k] !== '') return (Array.isArray(args[k]) ? args[k].join(' ') : String(args[k])).trim(); return ''; };

  switch (action) {
    case 'voler': {
      const { v, id } = uneCarte();
      if (!id) return { erreur: `voler : l'identifiant « ${v} » n'existe pas` };
      return { action, args: { id }, resume: `Aller voir « ${titre(id)} »` };
    }
    case 'cadrer':
    case 'periode': {
      let { debut, fin, illisible, seule } = laPeriode();
      if (seule) [debut, fin] = action === 'cadrer' ? seule : [debut ?? seule[0], fin ?? (args.debut != null ? maintenant : seule[1])];
      if (illisible || debut == null || fin == null) return { erreur: `${action} : debut et fin doivent être des dates (AAAA-MM-JJ) ou des années, ou "periode" des mots (« mars 2025 », « la semaine dernière »)` };
      if (action === 'cadrer') return { action, args: { debut, fin }, resume: jour(debut) === jour(fin) ? `Montrer la journée du ${jour(debut)}` : `Montrer la période du ${jour(debut)} au ${jour(fin)}` };
      const { sortes } = sortesDe();
      return { action, args: { debut, fin, ...(sortes.length ? { sortes } : {}) }, resume: `Regarder du ${jour(debut)} au ${jour(fin)}`, lecture: true };
    }
    case 'allerAuPresent':
      return { action, args: {}, resume: 'Aller au présent' };
    case 'montrer':
    case 'rassembler':
    case 'avancer':
    case 'reculer': {
      const { demandes, bons } = cartes();
      if (!bons.length) return inconnues(action, demandes);
      return { action, args: { ids: bons }, resume: { montrer: 'Désigner ', rassembler: 'Rassembler près de toi ', avancer: 'Avancer ', reculer: 'Reculer ' }[action] + quoiDe(bons) };
    }
    case 'disperser':
      return { action, args: {}, resume: 'Tout renvoyer à sa place' };
    case 'effacer': {
      const { demandes, bons } = cartes();
      if (!bons.length) return inconnues('effacer', demandes);
      if (bons.length > EFFACER_MAX) return { erreur: `effacer : ${EFFACER_MAX} cartes au plus à la fois` };
      // la personne doit reconnaître la carte : sa sorte, sa date, son titre
      const nom = id => { const c = fiche(id); return `« ${titre(id)} » (${[c.type, Number.isFinite(c.t) ? jour(c.t) : ''].filter(Boolean).join(', ')})`; };
      const plus = bons.length - 6;
      return { action, args: { ids: bons }, resume: bons.length === 1 ? `Mettre à la corbeille ${nom(bons[0])}`
        : `Mettre ces ${bons.length} cartes à la corbeille : ${bons.slice(0, 6).map(nom).join(', ')}${plus > 0 ? ` et ${plus} autre${plus > 1 ? 's' : ''}` : ''}` };
    }
    case 'plier': {
      const demandes = liste(args.ids ?? [args.a, args.b].filter(x => x != null));
      const bons = [...new Set(demandes.map(resoudre).filter(Boolean))];
      if (bons.length !== 2) return { erreur: `plier : il faut exactement deux identifiants existants (reçu : ${demandes.join(', ') || 'rien'})` };
      return { action, args: { ids: bons }, resume: `Plier le temps entre « ${titre(bons[0])} » et « ${titre(bons[1])} »` };
    }
    case 'deplier':
      return { action, args: {}, resume: 'Défaire les plis du temps' };
    case 'revenir':
      return { action, args: {}, resume: 'Revenir où tu étais' };
    case 'ouvrir': {
      const { v, id } = uneCarte();
      if (!id) return { erreur: `ouvrir : l'identifiant « ${v} » n'existe pas` };
      if (!/^https?:/.test(fiche(id).adresse || '')) return { erreur: 'ouvrir : cette carte n\'a pas d\'adresse à ouvrir' };
      return { action, args: { id }, resume: `Ouvrir l'original de « ${titre(id)} »` };
    }
    case 'relier':
    case 'delier': {
      const demandes = liste(args.ids ?? [args.a, args.b, args.de, args.vers].filter(x => x != null));
      const bons = [...new Set(demandes.map(resoudre).filter(Boolean))];
      if (action === 'delier' ? bons.length !== 2 : bons.length < 2) return { erreur: `${action} : il faut ${action === 'delier' ? 'exactement' : 'au moins'} deux identifiants existants (reçu : ${demandes.join(', ') || 'rien'})` };
      if (bons.length > 12) return { erreur: 'relier : douze cartes au plus à la fois' };
      const noms = bons.length <= 3 ? bons.map(x => `« ${titre(x)} »`).join(bons.length === 2 ? ' et ' : ', ') : `${bons.length} cartes, de la plus ancienne à la plus récente`;
      return { action, args: { ids: bons }, resume: action === 'relier' ? `Relier ${noms}` : `Défaire le lien entre ${noms}` };
    }
    case 'mission': {
      const recette = recetteDe(mots('recette', 'quoi', 'type'));
      if (!recette) return { erreur: `mission : "recette" doit être l'une de : ${Object.keys(RECETTES).join(', ')}` };
      const { debut, fin, illisible, seule } = laPeriode();
      const sujet = mots('sujet', 'mots', 'but', 'texte');
      const p = !illisible && (seule || (debut != null && fin != null ? [debut, fin] : null));
      if (!sujet && !p) return { erreur: 'mission : il faut un "sujet" ou une "periode"' };
      const a = { recette, ...(sujet ? { sujet: court(sujet, 80) } : {}), ...(p ? { debut: p[0], fin: p[1] } : {}) };
      return { action, args: a, resume: RECETTES[recette].plan({ ...a, quand: p ? `du ${jour(p[0])} au ${jour(p[1])}` : '' }) };
    }
    case 'fille': {
      const metier = metierDe(mots('metier', 'nom', 'quoi', 'type'));
      if (!metier) return { erreur: `fille : "metier" doit être l'un de : ${Object.keys(METIERS).join(', ')}, jardin` };
      const { debut, fin, illisible, seule } = laPeriode(), sujet = mots('sujet', 'mots', 'texte');
      const p = !illisible && (seule || (debut != null && fin != null ? [debut, fin] : null));
      if (METIERS[metier]?.sujet && !sujet && !p) return { erreur: `fille : la ${metier} a besoin d'un "sujet" ou d'une "periode"` };
      const a = { metier, ...(sujet ? { sujet: court(sujet, 80) } : {}), ...(p ? { debut: p[0], fin: p[1] } : {}) }, quand = p ? `du ${jour(p[0])} au ${jour(p[1])}` : '';
      return { action, args: a, resume: metier === 'jardin' ? `Envoyer trois filles au jardin${a.sujet ? ` (« ${a.sujet} »)` : ''} : ${JARDIN.map(la).join(', ')}. Rien ne change sans ton oui` : plan({ ...a, quand }) };
    }
    case 'lancer': {
      const dit = plat(mots('nom', 'fonction', 'quoi')), f = lancables().find(n => plat(n) === dit) || lancables().find(n => dit && laFiche(n) && (plat(laFiche(n).quoi).includes(dit) || dit.includes(plat(n))));
      if (!f) return { erreur: `lancer : "nom" doit être l'un de ${lancables().join(', ')}` };
      const periode = mots('periode', 'quand');
      return { action, args: { nom: f, ...(periode ? { periode: court(periode, 40) } : {}) }, resume: laFiche(f).bouton || laFiche(f).quoi };
    }
    case 'commande': {
      const c = preparerCommande(args);
      if (c.erreur) return { erreur: c.erreur };
      return { action, args: { nom: c.nom, ...(c.a ? { a: c.a } : {}), ...(c.b ? { b: c.b } : {}) }, resume: c.resume };
    }
    case 'veille': {
      const sujet = mots('sujet', 'mots', 'texte'), rythme = rythmeDe(mots('rythme', 'quand', 'chaque')), recette = recetteDe(mots('recette', 'quoi')) || (rythme ? 'bilan' : null);
      if (rythme) return { action, args: { rythme, recette, ...(sujet ? { sujet: court(sujet, 80) } : {}) }, resume: `Chaque ${rythme}, te proposer ${RECETTES[recette].nom}${sujet ? ` sur « ${court(sujet, 60)} »` : ''}` };
      if (!sujet) return { erreur: 'veille : il faut un "sujet" à guetter, ou un "rythme" ("semaine", "mois")' };
      return { action, args: { sujet: court(sujet, 80) }, resume: `Te le dire quand tu reparles de « ${court(sujet, 60)} »` };
    }
    case 'bouquet': {
      const geste = String(args.geste ?? args.faire ?? args.action ?? '').trim().toLowerCase();
      if (/^(vider|vide)/.test(geste)) return { action, args: { geste: 'vider' }, resume: 'Vider le bouquet' };
      const { demandes, bons: tous } = cartes();
      if (/^(retirer|retire|enlever|enleve|ôter)/.test(geste)) {
        if (!demandes.length) return { erreur: 'bouquet : retirer demande des "ids"' };
        const qui = demandes.map(d => resoudre(d) || d);
        return { action, args: { geste: 'retirer', ids: qui }, resume: qui.length === 1 ? 'Retirer une fleur du bouquet' : `Retirer ${qui.length} fleurs du bouquet` };
      }
      // sans "geste", mais avec des cartes : mettre
      if (!/^(mettre|met|ajouter|ajoute|poser|pose)/.test(geste) && (geste || !tous.length)) return { erreur: 'bouquet : "geste" doit être mettre, retirer ou vider' };
      const bons = tous.slice(0, 20);
      if (!bons.length) return inconnues('bouquet', demandes);
      return { action, args: { geste: 'mettre', ids: bons }, resume: `Mettre ${quoiDe(bons)} dans le bouquet` };
    }
    case 'ranger': {
      const { brut, sortes } = sortesDe();
      if (brut.length && !sortes.length) return { erreur: `ranger : sorte inconnue (${brut.join(', ')}) ; les sortes : ${Object.keys(SORTES).join(', ')}` };
      const { debut = null, fin = null, illisible } = laPeriode();
      if (illisible) return { erreur: 'ranger : debut et fin doivent être des dates (AAAA-MM-JJ) ou des années' };
      const sujet = mots('sujet', 'mots');
      if (!sortes.length && debut == null && fin == null && !sujet) return { erreur: 'ranger : il faut au moins une sorte, une période (debut, fin) ou un sujet' };
      const a = { ...(sortes.length ? { sortes } : {}), ...(debut != null ? { debut } : {}), ...(fin != null ? { fin } : {}), ...(sujet ? { sujet } : {}) };
      const quoi = sortes.length ? sortes.map(pluriel).join(', ') : 'les cartes';
      const quand = debut != null && fin != null ? ` du ${jour(debut)} au ${jour(fin)}` : debut != null ? ` depuis le ${jour(debut)}` : fin != null ? ` jusqu'au ${jour(fin)}` : '';
      return { action, args: a, resume: `Ranger ${quoi}${quand}${sujet ? ` sur « ${court(sujet, 40)} »` : ''}` };
    }
    case 'selectionner': {
      const { v, id } = uneCarte();
      if (!id) return { erreur: `selectionner : l'identifiant « ${v} » n'existe pas` };
      return { action, args: { id }, resume: `Entourer tout ce qui est relié à « ${titre(id)} »` };
    }
    case 'poserFleur': {
      const texte = String(args.texte ?? args.text ?? '').trim();
      if (!texte) return { erreur: 'poserFleur : il faut un "texte" non vide' };
      const a = { texte };
      let t = args.t != null && args.t !== '' ? enTemps(args.t) : null;
      if (t == null && args.t) { const p = periodeDe(args.t, maintenant); if (p) t = Math.round((p[0] + p[1]) / 2); }   // « il y a trente ans »
      if (t != null) a.t = t; else if (defauts.t != null) a.t = defauts.t;
      const pres = resoudre(args.pres) || resoudre(defauts.pres);
      if (pres) a.pres = pres;
      const quand = a.t != null ? ` (${jour(a.t)})` : '';
      return { action, args: a, resume: `Poser une fleur${quand} : « ${court(texte, 80)} »` };
    }
    case 'retenir': {
      const texte = mots('texte', 'fait', 'text');
      if (!texte) return { erreur: 'retenir : il faut un "texte" non vide' };
      if (texte.length > 400) return { erreur: 'retenir : une seule phrase courte, 400 caractères au plus' };
      const sujet = mots('sujet', 'quoi');
      return { action, args: { ...(sujet ? { sujet: court(sujet, 60) } : {}), texte }, resume: `Retenir : ${court(texte, 160)}` };
    }
    case 'chercher': {
      const m = mots('mots', 'q', 'texte', 'mot', 'sujet');
      if (!m) return { erreur: 'chercher : il faut des "mots"' };
      return { action, args: { mots: m }, resume: `Chercher « ${court(m, 40)} »`, lecture: true };
    }
    case 'compter': {
      const m = mots('mots', 'sujet', 'q', 'texte');
      if (!m) return { erreur: 'compter : il faut des "mots"' };
      const { debut, fin, seule } = laPeriode(), p = seule || (debut != null && fin != null ? [debut, fin] : null);
      return { action, args: { mots: m, ...(p ? { debut: p[0], fin: p[1] } : {}) }, resume: `Compter « ${court(m, 40)} »`, lecture: true };
    }
    case 'calculer': {
      const a = { de: args.de ?? args.debut, a: args.a ?? args.fin, jour: args.jour ?? args.date, calcul: args.calcul ?? args.expression };
      for (const k of Object.keys(a)) if (a[k] == null || a[k] === '') delete a[k]; else a[k] = String(a[k]);
      if (!Object.keys(a).length) return { erreur: 'calculer : il faut "de" et "a" (deux dates), un "jour" ou un "calcul"' };
      return { action, args: a, resume: 'Calculer', lecture: true };
    }
    case 'lire':
    case 'ailleurs':
    case 'relies': {
      const { v, id } = uneCarte();
      if (!id) return { erreur: `${action} : l'identifiant « ${v} » n'existe pas` };
      if (action === 'lire') {   // la suite d'une longue conversation, ou les passages où sont ces mots
        const partie = Math.max(1, Math.round(Number(args.partie ?? args.suite) || 1)), m = mots('mots', 'passage');
        return { action, args: { id, ...(partie > 1 ? { partie } : {}), ...(m ? { mots: m } : {}) }, resume: `Lire « ${titre(id)} »`, lecture: true };
      }
      return { action, args: { id }, resume: `${{ ailleurs: 'Chercher autour de', relies: 'Suivre les liens de' }[action]} « ${titre(id)} »`, lecture: true };
    }
    case 'echos': {
      const texte = mots('texte', 'mots');
      const { v, id } = uneCarte();
      if (id) return { action, args: { id }, resume: `Suivre l'idée de « ${titre(id)} »`, lecture: true };
      const idee = texte || (/\s|^[\p{L}]{4,}$/u.test(String(v ?? '').trim()) ? String(v).trim() : '');   // un sujet écrit à la place de l'identifiant
      if (idee) return { action, args: { texte: idee }, resume: `Suivre l'idée « ${court(idee, 40)} »`, lecture: true };
      return { erreur: v != null ? `echos : l'identifiant « ${v} » n'existe pas` : 'echos : il faut un "id" ou un "texte"' };
    }
    case 'guide': {
      const m = mots('mots', 'q', 'texte');
      return { action, args: { mots: m }, resume: m ? `Relire le guide : « ${court(m, 40)} »` : 'Relire le guide', lecture: true };
    }
    case 'page': {
      const nom = mots('nom', 'page', 'titre', 'mots');
      return { action, args: { nom }, resume: nom ? `Ouvrir la page « ${court(nom, 40)} »` : 'Ouvrir le wiki', lecture: true };
    }
  }
  return { erreur: `action ${action} non prise en charge` };
}

// Tout d'un coup : { texte, action?, erreur? }
// Plusieurs gestes à la suite (pas des lectures) : une seule proposition, « enchainer », dont
// args.etapes dit chacun ; ceux qu'on ne sait pas lire sont laissés.
export const ENCHAINER_MAX = 5;
export function lireReponse(reponse, scene, defauts) {
  const { texte, brut, suite } = extraire(reponse);
  if (!brut) return { texte };
  const v = verifier(brut.nom, lireArgs(brut.nom, brut.args), scene, defauts);
  if (v.erreur) return { texte, erreur: v.erreur };
  if (v.lecture || !suite || defauts?.unSeul) return { texte, action: v };
  const etapes = [v], vues = new Set([ligneAction(v)]);
  for (const s of suite) {
    const w = verifier(s.nom, lireArgs(s.nom, s.args), scene, defauts);
    if (w.erreur || w.lecture || vues.has(ligneAction(w)) || etapes.length >= ENCHAINER_MAX) continue;
    vues.add(ligneAction(w)); etapes.push(w);
  }
  return { texte, action: etapes.length === 1 ? v : enchainer(etapes) };
}
export const enchainer = etapes => ({ action: 'enchainer', args: { etapes }, resume: etapes.map((e, k) => `${k + 1}. ${e.resume}`).join('\n') });

// La forme canonique, pour garder dans la mémoire ce que l'IA a proposé.
export const ligneAction = a => a.action === 'enchainer' ? a.args.etapes.map(ligneAction).join('\n') : `ACTION ${a.action} ${JSON.stringify(a.args)}`;

// Les réponses que Flora propose à sa question, à toucher (Perig, 12 déc. : « Flora demande :
// veux-tu x, y ou z, ou veux-tu x ou non x, ce qui ne me permet jamais de dire oui ou non. Il
// faut que les options qu'elle propose soient cliquables, toujours »). L'IA les écrit seules sur
// la dernière ligne : CHOIX Oui | Non, ou CHOIX Les photos | Les vidéos | Les notes. Sans cette
// ligne, une question finale donne les siennes : ses termes (« x, y ou z ? »), sinon Oui | Non.
// Rend { texte (sans la ligne CHOIX), reponses : [] si elle ne finit pas par une question }.
const LIGNE_CHOIX = /^[\s>*_`-]*CHOIX\b[*_`]*\s*:?\s*(.*)$/;
const REPONSES_MAX = 6, REPONSE_MAX = 60;
const propre = r => String(r).replace(/[*_`«»"]/g, '').replace(/^[\s\-–—•·,;:]+|[\s?.!,;:]+$/g, '').replace(/\s+/g, ' ').trim();
const capitale = r => r.charAt(0).toUpperCase() + r.slice(1);
export function reponses(texte) {
  const garde = [];
  let liste = null;
  for (const l of String(texte ?? '').split('\n')) {
    const m = l.match(LIGNE_CHOIX);
    if (m && !liste) { liste = m[1].split(/\s*[|\/]\s*/).map(propre).filter(Boolean); continue; }
    garde.push(l);
  }
  texte = garde.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  // « Oui | Non » sous une phrase qui ne demande rien : une manie, pas une question
  if (liste && liste.length === 2 && /^oui$/i.test(liste[0]) && /^non$/i.test(liste[1]) && texte && !/\?[\s\p{Extended_Pictographic}»"]*$/u.test(texte)) return { texte, reponses: [] };
  if (liste && liste.length >= 2) return { texte, reponses: [...new Set(liste.map(r => capitale(r).slice(0, REPONSE_MAX)))].slice(0, REPONSES_MAX) };
  return { texte, reponses: devinees(texte) };
}
// Flora sait quelle phrase ferait la chose, et la fait redire : « Demande-moi « où en sont les DOI ? » ».
// Perig, 25 déc. : « elle me demande de lui poser la question de la bonne manière, ce qui est vraiment
// ridicule ». La phrase devient une réponse à toucher : elle est dite à sa place. Pas les phrases à
// compléter (« exemple.org », « … »).
export function aToucher(texte) {
  const l = [];
  const t = String(texte ?? '').replace(/(?<!\p{L})(?:re)?(dis|demande)(?:-le)?-moi(?: (?:simplement|seulement|juste|alors|plutôt|donc))?\s*:?\s*«\s*([^«»\n]{3,80}?)\s*»(?:,? mot pour mot)?/giu, (m, _, x) => {
    if (/exemple|…|\.\.\.|[{}<>[\]]/i.test(x)) return m;
    if (!l.includes(x)) { if (l.length >= REPONSES_MAX) return m; l.push(x); }
    return `${/^\p{Lu}/u.test(m) ? 'Touche' : 'touche'} « ${x} »`;
  });
  return { texte: t, reponses: l };
}
// La question finale (« … ? », à la fin) : « x, y ou z ? » → [x, y, z] ; « x ou non ? », ou
// sans « ou » → Oui | Non.
export function devinees(texte) {
  const fin = String(texte ?? '').replace(/[\s\p{Extended_Pictographic}‍️]+$/u, '');
  if (!fin.endsWith('?')) return [];
  const phrases = fin.split(/(?<=[.!?…:])\s+|\n+/);
  const q = phrases[phrases.length - 1].replace(/\?+$/, '').trim();
  const OUI_NON = ['Oui', 'Non'];
  if (!/\sou\s/i.test(q)) return OUI_NON;
  const parts = q.split(/\s*,\s*|\s+ou\s+(?:bien\s+)?/i).map(propre).filter(Boolean);
  if (parts.length < 2 || parts.length > REPONSES_MAX) return OUI_NON;
  if (parts.slice(1).some(p => /^(?:non|pas|rien|autre chose)\b/i.test(p))) return OUI_NON;
  // le cadre de la question (« Veux-tu que je … ») ne reste pas sur le premier terme :
  // on le coupe au premier mot du terme suivant (« que je… », « les… »), sinon à sa longueur
  const premier = parts[0], mots = premier.split(/\s+/), suivant = parts[1].split(/\s+/);
  const k = mots.map(m => m.toLowerCase()).lastIndexOf(suivant[0].toLowerCase());
  parts[0] = k > 0 ? mots.slice(k).join(' ') : mots.length > suivant.length ? mots.slice(-suivant.length).join(' ') : premier;
  if (parts.some(p => p.length > REPONSE_MAX)) return OUI_NON;
  return parts.map(capitale);
}
