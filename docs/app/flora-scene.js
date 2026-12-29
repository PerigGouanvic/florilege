// La scène : l'espace se prête à Flora (Perig, 10 déc. : « rendre Flora un peu
// plus compétente »). C'est l'objet du contrat (flora-contrat.js) par lequel le
// cerveau sait ce que la personne regarde, lit et cherche dans la carte, et par
// lequel les actions acceptées s'exécutent : voler, cadrer, montrer, rassembler,
// disperser. Planter une fleur reste à la bulle (flora.js), qui sait le faire
// avec ou sans espace.
//
// La carte (florilege.js) prête ce qu'il faut par brancherScene(m) et appelle
// image() à chaque image (les anneaux de ce que Flora montre suivent les cartes).
//
// Identifiant d'une carte pour Flora : court et stable d'une ouverture à l'autre
// (une lettre pour la sorte, puis un hachage de son lien), pour qu'une IA faible
// le recopie sans faute et que la mémoire de la conversation reste juste.

import { emettre, ecouter, enregistrerScene } from './flora-contrat.js';
import * as bouquet from './bouquet.js?v=20261214-1600';
import { groupes, passages, nettoyer } from './passages.js?v=20261205-2000';
import { estLemme } from './lemmes-dehors.js?v=2';

export const DUREE_MONTRER = 12000;   // ms : les anneaux de « montrer »
const VISIBLES_MAX = 50, RESULTATS_MAX = 12, RASSEMBLER_MAX = 12;
const TEXTE_MAX = 6000;               // ce que « lire » rend d'une carte, en caractères
// « ailleurs » (lasso 3, 10 déc.) : hors des conversations, le même moment et le même sens
const MOMENT_JOURS = 3, MOMENT_MAX = 5, SENS_MAX = 6;
// les échos d'une idée (lasso 4 et 5) : ses apparitions dans toute la carte
const ECHOS_MAX = 30;

const court = (s, n) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const plier = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// FNV-1a 32 bits, en base 36
function hacher(s) {
  let h = 0x811c9dc5;
  for (let k = 0; k < s.length; k++) { h ^= s.charCodeAt(k); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}

// Les mots d'un passage qui disent quelque chose : longs, hors des mots-outils, les plus longs d'abord.
const VIDES = new Set(('aussi alors apres autre autres avant avoir avait cela celle celles celui ceux cette chaque chez comme comment '
  + 'contre dans depuis donc encore entre etait etre faire fait faut leurs lorsque mais meme moins notre nous parce pendant peut '
  + 'peuvent plus pour pourquoi quand quelque sans selon seulement sont sous tous tout toute toutes tres vers votre vous deja '
  + 'about after also because been before being could from have just more most only other over really should some such than '
  + 'that their them then there these they this those very what when where which while with would your').split(' '));
export function motsRares(texte, n = 8) {
  const vus = new Set();
  for (const w of plier(texte).split(/[^a-z0-9]+/)) if (w.length >= 5 && !VIDES.has(w) && !/^\d+$/.test(w)) vus.add(w);
  return [...vus].sort((a, b) => b.length - a.length).slice(0, n);
}

// La sorte d'une carte, dite à l'IA, et sa lettre d'identifiant.
export function sorteDe(s) {
  if (s.conv) return ['conversation', 'c'];
  if (s.agenda) return ['agenda', 'a'];
  if (s.session) return ['session ailleurs', 's'];
  if (s.imageRecue) return ['image reçue', 'i'];
  if (s.videoPartagee) return ['vidéo partagée', 'v'];
  if (s.ecrit) return [s.partage ? 'partage' : 'note', 'n'];
  if (s.photo) return ['photo', 'p'];
  if (s.tiktok) return ['vidéo TikTok', 'v'];
  return ['élément', 'e'];
}

// m : ce que la carte prête (voir florilege.js) ; rend la scène, déjà enregistrée.
export function brancherScene(m) {
  // ── les identifiants : refaits quand les cartes changent ──
  let pour = null, versId = new Map(), versI = new Map();
  function index() {
    const S = m.S();
    if (pour === S) return;
    pour = S; versId = new Map(); versI = new Map();
    for (let i = 0; i < S.length; i++) {
      const s = S[i];
      let id = sorteDe(s)[1] + hacher(String(s.lien || i));
      for (let k = 2; versI.has(id); k++) id = sorteDe(s)[1] + hacher(String(s.lien || i)) + '-' + k;   // collision : rare
      versId.set(i, id); versI.set(id, i);
    }
  }
  const idDe = i => { index(); return versId.get(i); };
  const indiceDe = id => { index(); const i = versI.get(String(id ?? '').trim()); return i === undefined ? -1 : i; };

  // ce que l'IA sait d'une carte ; complet : avec son texte
  function decrire(i, complet = false) {
    const s = m.S()[i];
    const [type] = sorteDe(s);
    const mv = m.machineDe(s);
    let titre = '', texte = '';
    if (s.conv) { titre = s.titre || court(s.question, 80); texte = [s.question && 'Question : ' + s.question, s.verso && 'Réponse (début) : ' + s.verso].filter(Boolean).join('\n'); }
    else if (s.agenda) { titre = s.titre || court(s.texte, 80); texte = s.texte || ''; }
    else if (s.ecrit) { titre = court(String(s.note ?? s.texte ?? '').split('\n').find(l => l.trim()) || '', 80); texte = s.texte || ''; }
    else if (s.photo || s.imageRecue) { titre = s.nom || s.chemin || 'photo'; texte = s.texte || ''; }
    else if (s.tiktok) {
      titre = (mv && (mv.resume || mv.description)) || (s.auteur ? '@' + s.auteur : '') || 'vidéo';
      texte = mv ? [mv.auteur && '@' + mv.auteur, mv.description && 'Description : ' + mv.description, mv.resume && 'Résumé : ' + mv.resume, mv.texte && 'Paroles : ' + mv.texte].filter(Boolean).join('\n') : '';
    }
    const d = { id: idDe(i), type, t: s.t, titre: court(titre, 120), verso: court(m.versoDe(s.lien), 300) };
    if (s.conv && s.source) d.source = s.source;
    if ((s.tiktok || s.videoPartagee) && !(mv && (mv.texte || mv.resume))) d.legende = true;   // une vidéo dont on n'a que la légende
    if (s.adresse) d.adresse = s.adresse;
    if (complet) d.texte = String(texte).slice(0, TEXTE_MAX);
    return d;
  }

  // ce que la personne regarde : la tranche de temps à l'écran, les cartes les plus grandes
  function regard() {
    const v = m.visibles();
    const ks = [];
    for (let k = 0; k < v.n; k++) ks.push(k);
    ks.sort((a, b) => v.rects[b].h - v.rects[a].h);
    // les plus grandes à l'écran d'abord (le cerveau en garde les premières)
    const visibles = ks.slice(0, VISIBLES_MAX).map(k => decrire(v.i[k]));
    let debut = NaN, fin = NaN;
    const h = m.pointDuPlan(innerWidth / 2, 0), b = m.pointDuPlan(innerWidth / 2, innerHeight);
    if (h && b && m.incl() < 0.05) { const a = m.tDe(h.y), c = m.tDe(b.y); debut = Math.min(a, c); fin = Math.max(a, c); }
    else if (visibles.length) { const ts = visibles.map(x => x.t); debut = Math.min(...ts); fin = Math.max(...ts); }
    // la carte au milieu de l'écran, la plus grande : ce que la personne fixe
    let fixee = null, meilleur = 0;
    for (let k = 0; k < v.n; k++) {
      const r = v.rects[k], cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      if (cx < innerWidth * 0.2 || cx > innerWidth * 0.8 || cy < innerHeight * 0.15 || cy > innerHeight * 0.85) continue;
      if (r.h > meilleur && r.h > innerHeight * 0.18) { meilleur = r.h; fixee = v.i[k]; }
    }
    return { debut, fin, visibles, fixee: fixee == null ? null : idDe(fixee), n: m.N() };
  }

  function chercher(mots) {
    const q = String(mots || '');
    const ms = plier(q).split(/\s+/).filter(x => x.length > 1 || /\d/.test(x));
    return m.chercherMots(q).slice(0, RESULTATS_MAX).map(r => {
      const c = r.champ, p = c ? c.p : '';
      let k = Infinity;
      for (const w of ms) { const j = p.indexOf(w); if (j >= 0 && j < k) k = j; }
      const d0 = Math.max(0, (k === Infinity ? 0 : k) - 60);
      const extrait = c ? (d0 ? '…' : '') + c.t.slice(d0, d0 + 200).replace(/\s+/g, ' ') + (c.t.length > d0 + 200 ? '…' : '') : '';
      return { ...decrire(r.i), ou: c ? c.nom : '', extrait };
    });
  }

  // Hors des conversations (photos, vidéos, notes, agenda) : ce qui est du même moment
  // qu'une carte, puis ce qui a le même sens qu'un texte, par les vecteurs si le téléphone
  // les a (m.parLeSens), sinon par ses mots rares. → { moment: [i], sens: [i], parLeSens }
  async function ailleursDe(i0, texte) {
    const S = m.S(), t0 = S[i0].t, autre = i => i !== i0 && S[i] && !S[i].conv;
    const moment = [];
    for (let i = 0; i < S.length; i++) if (autre(i) && Math.abs(S[i].t - t0) <= MOMENT_JOURS * 864e5) moment.push(i);
    moment.sort((a, b) => Math.abs(S[a].t - t0) - Math.abs(S[b].t - t0));
    moment.length = Math.min(moment.length, MOMENT_MAX);
    let sens = null, parLeSens = false;
    if (m.parLeSens) {
      try { sens = await m.parLeSens(texte, { t: t0 }); parLeSens = !!sens; } catch (_) { sens = null; }   // sans clé ni vecteurs : les mots
    }
    if (!sens) sens = parLesMots(texte).filter(x => !S[x.i].conv);
    const pris = new Set(moment);
    sens = sens.map(x => x.i).filter(i => autre(i) && !pris.has(i)).slice(0, SENS_MAX);
    return { moment, sens, parLeSens };
  }
  // chaque mot rare cherché seul ; un mot que beaucoup de cartes ont compte moins
  function parLesMots(texte) {
    const mots = motsRares(texte), score = new Map(), nb = new Map();
    for (const w of mots) {
      const r = m.chercherMots(w), poids = 1 / Math.log(2 + r.length);
      for (const x of r) { score.set(x.i, (score.get(x.i) || 0) + poids); nb.set(x.i, (nb.get(x.i) || 0) + 1); }
    }
    const min = mots.length >= 3 ? 2 : 1;   // un seul mot en commun ne suffit pas, s'il y en avait plusieurs
    return [...score].filter(([i]) => nb.get(i) >= min).sort((a, b) => b[1] - a[1]).map(([i, sc]) => ({ i, score: sc }));
  }
  // Les apparitions d'une idée dans toute la carte (conversations : le passage qui résonne ;
  // les autres cartes aussi), par le sens si le téléphone a de quoi (m.echosParLeSens), sinon
  // par les mots rares ; les plus fortes, rangées de la plus ancienne à la plus récente.
  // exclure : l'indice de la carte d'où l'on part. → { echos: [{ i, t, score, tour? }], parLeSens }
  // rares : ajouter ce que seuls les mots rares trouvent (quand Flora cherche ; au lasso, le sens décide seul).
  async function echosDe(texte, { exclure = -1, rares = false } = {}) {
    const S = m.S();
    let r = null, parLeSens = false;
    if (m.echosParLeSens) {
      try { r = await m.echosParLeSens(texte, { exclure: S[exclure]?.conv ? S[exclure].uuid : null, t: S[exclure]?.t ?? Date.now() }); parLeSens = !!r; }
      catch (_) { r = null; }   // sans clé ni vecteurs : les mots
    }
    if (!r) r = parLesMots(texte);
    else if (rares) {
      // le sens passe à côté des noms propres et des mots rares : ceux-là comptent aussi
      const vus = new Map(r.map(x => [x.i, x])), haut = Math.max(...r.map(x => x.score), 0) || 1, mots = parLesMots(texte), plusHaut = mots[0]?.score || 1;
      for (const x of mots.slice(0, 12)) { const y = vus.get(x.i), plus = haut * 0.35 * x.score / plusHaut; if (y) y.score += plus; else vus.set(x.i, { ...x, score: haut * 0.5 + plus }); }
      r = [...vus.values()];
    }
    const echos = r.filter(x => x.i !== exclure && S[x.i]).sort((a, b) => b.score - a.score).slice(0, ECHOS_MAX)
      .map(x => ({ ...x, t: S[x.i].t })).sort((a, b) => a.t - b.t);
    return { echos, parLeSens };
  }
  // le texte d'une carte, pour en chercher le sens (sans les étiquettes de decrire)
  function texteDe(i) {
    const d = decrire(i, true);
    return [d.titre, d.verso, String(d.texte || '').replace(/^(Question|Réponse \(début\)|Description|Résumé|Paroles) : /gm, '')].filter(Boolean).join('\n');
  }
  // pour Flora : la même chose, décrite
  async function ailleurs(id) {
    const i = indiceDe(id);
    if (i < 0) return null;
    const r = await ailleursDe(i, texteDe(i));
    return { carte: decrire(i), moment: r.moment.map(k => decrire(k)), sens: r.sens.map(k => decrire(k)), parLeSens: r.parLeSens };
  }
  // { id } : les échos de cette carte ; { texte } : ceux d'un texte quelconque
  async function echos({ id, texte } = {}) {
    const i = id != null ? indiceDe(id) : -1;
    if (id != null && i < 0) return null;
    const r = await echosDe(i >= 0 ? texteDe(i) : String(texte || ''), { exclure: i, rares: true });
    // le passage qui a répondu, pour les plus proches : sans lui, d'une conversation on ne verrait que le titre
    const S = m.S(), extraits = new Map(), bout = t => court(nettoyer(t), 220);
    if (r.parLeSens && m.lireConversation) await Promise.all(r.echos.filter(e => S[e.i].conv && e.tour >= 0).sort((a, b) => b.score - a.score).slice(0, 8).map(async e => {
      try { const t = (await m.lireConversation(S[e.i].uuid))?.[e.tour]?.[1]; if (t) extraits.set(e.i, bout(groupes(t)[e.part || 0] || t)); } catch (_) { /* le titre suffit */ }
    }));
    return { carte: i >= 0 ? decrire(i) : null, texte: i >= 0 ? '' : String(texte || ''), echos: r.echos.map(e => ({ ...decrire(e.i), ...(extraits.has(e.i) ? { extrait: extraits.get(e.i) } : {}), force: e.score })), parLeSens: r.parLeSens };
  }

  // ── le passé qui répond (la visiteuse, flora-visiteuse.js) ──
  // Les passages d'avant une date (avant) qui répondent à un texte, dans les conversations et les notes
  // de la personne, mot pour mot, avec ce qui les entoure : le plus proche d'abord. Par le sens si le
  // téléphone a de quoi ; sinon par les mots, si parMots. id : la carte d'où l'on part, qu'on laisse.
  // → { parLeSens, lien, passages: [{ id, t, titre, type, lien, source, tour, part, role, passage, question, avant, apres, force }] }
  const aElle = s => s && !s.guide && (s.conv || (s.ecrit && !s.partage && !s.agenda && !s.imageRecue && !s.videoPartagee && !estLemme(s.note ?? s.texte)));
  async function passe({ id, texte, avant = Infinity, parMots = true, n = 8 } = {}) {
    const de = id != null ? indiceDe(id) : -1, r = [];
    let l = null, parLeSens = false;
    if (m.passeParLeSens) { try { l = await m.passeParLeSens(texte, { exclure: de, avant }); parLeSens = !!l; } catch (_) { l = null; } }
    if (!l) l = parMots ? parLesMots(texte) : [];
    const S = m.S(), mots = motsRares(texte, 12).map(w => w.slice(0, 6));
    const compte = t => { const p = plier(t); return mots.filter(w => p.includes(w)).length; };
    for (const x of l) {
      const s = S[x.i];
      if (r.length >= n) break;
      if (!aElle(s) || x.i === de || s.t > avant) continue;
      const d = decrire(x.i), base = { id: d.id, t: s.t, titre: d.titre, type: d.type, lien: s.lien, force: x.score };
      if (!s.conv) {
        const g = groupes(String(s.note ?? s.texte ?? '')), k = g.reduce((b, y, j) => compte(y) > compte(g[b]) ? j : b, 0);
        if (g[k]) r.push({ ...base, tour: -1, part: k, role: 'personne', passage: g[k], question: '', avant: g[k - 1] || '', apres: g[k + 1] || '' });
        continue;
      }
      const tours = await Promise.resolve(m.lireConversation?.(s.uuid)).catch(() => null);
      if (!Array.isArray(tours) || !tours.length) continue;
      let { tour, part = 0 } = x;
      if (!(tour >= 0)) { const p = passages(tours).map(y => ({ ...y, k: compte(y.texte) })).sort((a, b) => b.k - a.k)[0]; if (!p) continue; tour = p.tour; part = p.part; }
      const role = tours[tour]?.[0] === 'personne' ? 'personne' : 'ia', g = groupes(tours[tour]?.[1]), passage = g[part] || g[0];
      if (!passage) continue;
      const tete = j => court(groupes(tours[j]?.[1])[0], 400), queue = j => { const y = groupes(tours[j]?.[1]).at(-1) || ''; return y.length > 400 ? y.slice(y.indexOf(' ', y.length - 400) + 1) : y; };
      r.push({ ...base, source: m.nomSource?.(s.source) || '', tour, part, role, passage, question: role === 'ia' && tours[tour - 1]?.[0] === 'personne' ? court(nettoyer(tours[tour - 1][1]), 300) : '',
        avant: part > 0 && g[part - 1] || role === 'personne' && tour > 0 && queue(tour - 1) || '', apres: g[part + 1] || (tour + 1 < tours.length ? tete(tour + 1) : '') });
    }
    return { parLeSens, lien: de >= 0 ? S[de]?.lien : '', passages: r };
  }

  // une carte en entier ; une conversation : ses tours, lus dans le téléphone.
  // partie : la suite d'un long texte (1, 2, 3…) ; mots : seulement les passages où ils sont
  async function lire(id, { partie = 1, mots = '' } = {}) {
    const i = indiceDe(id);
    if (i < 0) return null;
    const d = decrire(i, true), s = m.S()[i];
    let t = null;
    if (s.conv && m.lireConversation) {
      try {
        const tours = await m.lireConversation(s.uuid);
        if (Array.isArray(tours) && tours.length) t = tours.map(([role, md]) => `## ${role || 'tour'}\n${md || ''}`).join('\n\n').trim();
      } catch (_) { /* le début suffit */ }
    }
    if (t == null) {
      if (partie === 1 && !mots) return d;
      t = texteEntier(i);
    }
    const ps = mots ? passagesDe(t, mots) : null;
    if (ps && ps.length) { d.texte = ps.join('\n[…]\n').slice(0, TEXTE_MAX); d.passages = ps.length; return d; }
    const parties = Math.max(1, Math.ceil(t.length / TEXTE_MAX)), k = Math.min(Math.max(1, partie), parties);
    d.texte = t.slice((k - 1) * TEXTE_MAX, k * TEXTE_MAX) + (k < parties ? `\n[…la suite est coupée : partie ${k} sur ${parties}]` : '');
    d.partie = k; d.parties = parties;
    return d;
  }
  const texteEntier = i => { const s = m.S()[i], mv = m.machineDe(s); return String(s.texte || (mv && [mv.description, mv.resume, mv.texte].filter(Boolean).join('\n')) || decrire(i, true).texte || ''); };
  // les passages d'un texte où l'un des mots apparaît, avec ce qui les entoure
  function passagesDe(t, mots) {
    const p = plier(t), ms = motsRares(mots, 6).concat(plier(mots).split(/[^a-z0-9]+/).filter(w => w.length >= 3)).map(w => w.replace(/(?:es|s|x)$/, ''));
    if (p.length !== t.length) return [];   // des signes que le pliage allonge : les places ne tombent plus juste
    const lieux = [];
    for (const w of new Set(ms)) for (let j = p.indexOf(w); j >= 0 && lieux.length < 60; j = p.indexOf(w, j + 400)) lieux.push(j);
    lieux.sort((a, b) => a - b);
    const r = [];
    let bout = -1;
    for (const j of lieux) {
      if (j < bout) continue;
      const a = Math.max(0, t.lastIndexOf('\n', Math.max(0, j - 250))), z = t.indexOf('\n', j + 450);
      bout = z < 0 || z > j + 900 ? Math.min(t.length, j + 700) : z;
      r.push(t.slice(Math.max(a, j - 500), bout).trim());
      if (r.length >= 7) break;
    }
    return r;
  }

  // ── regarder une période, les liens, compter ──
  // Une période : combien de cartes, de quelles sortes, dans quels mois, et les plus parlantes
  // (celles que la personne a annotées ou avancées, celles qui sont reliées, puis les plus longues),
  // prises tout au long de la période, pas toutes le même jour.
  const poidsParlant = (i, lies) => { const s = m.S()[i]; return (m.versoDe(s.lien) ? 3 : 0) + (lies.get(s.lien) || 0) + (s.ecrit ? 1.5 : 0) + (s.conv ? 1 : 0) + Math.min(1.5, String(s.texte || s.verso || '').length / 800); };
  const liensParCarte = () => { const n = new Map(); for (const l of m.liens?.() || []) for (const x of [l.a, l.b]) n.set(x, Math.min(3, (n.get(x) || 0) + 1)); return n; };
  function periode({ debut, fin, sortes = [], max = 12 } = {}) {
    const S = m.S(), dedans = [], parSorte = {}, parMois = {};
    for (let i = 0; i < S.length; i++) {
      const t = S[i].t;
      if (!(t >= debut && t <= fin) || S[i].guide) continue;
      const g = sorteDe(S[i])[0];
      if (sortes.length && !sortes.includes(g)) continue;
      dedans.push(i); parSorte[g] = (parSorte[g] || 0) + 1;
      const d = new Date(t), cle = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      parMois[cle] = (parMois[cle] || 0) + 1;
    }
    // un tiroir par part égale de la période : la meilleure de chacun, puis les autres
    const lies = liensParCarte(), notees = dedans.map(i => ({ i, p: poidsParlant(i, lies), k: Math.min(max - 1, Math.floor((S[i].t - debut) / Math.max(1, fin - debut) * max)) })).sort((a, b) => b.p - a.p);
    const pris = [], vus = new Set(), titres = new Set();
    const prendre = x => { const t = plier(decrire(x.i).titre).slice(0, 60); if (titres.has(t)) return false; titres.add(t); pris.push(x.i); return true; };   // le même rendez-vous, chaque semaine : une fois
    for (const x of notees) if (!vus.has(x.k) && prendre(x)) vus.add(x.k);
    for (const x of notees) if (pris.length < max && !pris.includes(x.i)) prendre(x);
    return { n: dedans.length, reliees: dedans.filter(i => lies.has(S[i].lien)).length, parSorte, parMois, cartes: pris.slice(0, max).sort((a, b) => S[a].t - S[b].t).map(i => decrire(i)) };
  }
  // ce qui est relié à une carte, de proche en proche : { carte, cartes: [{ …, pas }], n }
  function relies(id, max = 20) {
    const i0 = indiceDe(id);
    if (i0 < 0) return null;
    const S = m.S(), parLien = new Map(S.map((s, i) => [s.lien, i])), ls = m.liens?.() || [], pas = new Map([[S[i0].lien, 0]]);
    let bord = [S[i0].lien];
    for (let d = 1; bord.length && pas.size < 400; d++) {
      const n = [];
      for (const l of ls) for (const [x, y] of [[l.a, l.b], [l.b, l.a]]) if (pas.get(x) === d - 1 && bord.includes(x) && !pas.has(y)) { pas.set(y, d); n.push(y); }
      bord = n;
    }
    const autres = [...pas].filter(([l, d]) => d && parLien.has(l)).sort((a, b) => a[1] - b[1]);
    return { carte: decrire(i0), n: autres.length, cartes: autres.slice(0, max).map(([l, d]) => ({ ...decrire(parLien.get(l)), pas: d })) };
  }
  // combien de cartes parlent de ces mots, mois par mois (toutes, pas seulement les meilleures)
  function compter(mots, { debut = -Infinity, fin = Infinity } = {}) {
    const S = m.S(), is = m.chercherMots(String(mots || '')).map(r => r.i).filter(i => S[i] && S[i].t >= debut && S[i].t <= fin).sort((a, b) => S[a].t - S[b].t);
    const parMois = {}, parSorte = {};
    for (const i of is) { const d = new Date(S[i].t), cle = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; parMois[cle] = (parMois[cle] || 0) + 1; const g = sorteDe(S[i])[0]; parSorte[g] = (parSorte[g] || 0) + 1; }
    return { n: is.length, parMois, parSorte, premiere: is.length ? decrire(is[0]) : null, derniere: is.length ? decrire(is[is.length - 1]) : null };
  }
  // les cartes posées depuis un moment (les veilles) ; t : l'heure où la carte est arrivée, sinon la sienne
  function depuis(t0, max = 200) {
    const S = m.S(), r = [];
    for (let i = 0; i < S.length; i++) if ((S[i].recu || S[i].t) > t0 && S[i].t <= Date.now() + 6e4) r.push(i);
    return r.sort((a, b) => S[a].t - S[b].t).slice(-max).map(i => ({ ...decrire(i, true) }));
  }

  // Pour les filles de Flora (flora-filles.js) : toute la carte par paquets (k, n), sans tout décrire
  // d'un coup ; et des cartes au hasard, une par tranche de temps, celles qui ont des mots.
  const combien = () => m.S().length;
  function lot(k, n) { const r = []; for (let i = k; i < Math.min(k + n, m.S().length); i++) r.push(decrire(i, true)); return r; }
  function piocher({ n = 12, debut = -Infinity, fin = Date.now(), hasard = Math.random, sauf = new Set(), mots = 40 } = {}) {
    const S = m.S(), l = [];
    for (let i = 0; i < S.length; i++) if (S[i].t >= debut && S[i].t <= fin && !S[i].agenda && !sauf.has(idDe(i))) l.push(i);
    l.sort((a, b) => S[a].t - S[b].t);
    const pris = [], part = l.length / n;
    for (let k = 0; k < Math.min(n, l.length); k++) {
      // dans sa tranche, quelques essais pour tomber sur une carte qui dit quelque chose
      const de = Math.floor(k * part), a = Math.max(de + 1, Math.floor((k + 1) * part));
      let bon = -1;
      for (let e = 0; e < 8 && bon < 0; e++) { const i = l[de + Math.min(a - de - 1, Math.floor(hasard() * (a - de)))]; if (!pris.includes(i) && texteDe(i).length >= mots) bon = i; }
      if (bon >= 0) pris.push(bon);
    }
    return pris.map(i => decrire(i, true));
  }

  // les dernières cartes d'une sorte (« ma dernière note », « la dernière chose demandée à ChatGPT »)
  function dernieres({ sorte = '', source = '', max = 1, avant = Date.now() } = {}) {
    const S = m.S(), l = [], g = plier(sorte), q = plier(source);
    for (let i = 0; i < S.length; i++) if (S[i].t <= avant && (!g || plier(sorteDe(S[i])[0]).startsWith(g)) && (!q || plier(S[i].source || S[i].service || '').includes(q))) l.push(i);
    return l.sort((a, b) => S[b].t - S[a].t).slice(0, max).map(i => decrire(i, true));
  }

  // Une carte pour le bouquet (bouquet.js) : son heure, sa source, son texte court (le sommaire d'une
  // session, la fleur, le lemme, le verso, la note) ; sans texte court, ce que la carte dit d'elle.
  function pourBouquet(i) {
    const s = m.S()[i], d = decrire(i, true), [type] = sorteDe(s);
    const sommaire = s.session && s.sommaires?.length ? s.sommaires[s.sommaires.length - 1].texte : '';
    let texte = bouquet.texteCourt({ sommaire, ecrit: s.ecrit && !s.session ? s.texte : '', verso: m.versoDe(s.lien) });
    if (!texte && (s.conv || s.tiktok || s.agenda)) texte = String(d.texte || '').replace(/^(Question|Réponse \(début\)|Description|Résumé|Paroles) : /gm, '').slice(0, 1200).trim();
    return { id: d.id, t: s.t, source: s.session ? (s.service || 'session ailleurs') : type, titre: d.titre, texte, adresse: s.session ? (s.adresse || '') : (d.adresse || '') };
  }

  // ── ce que Flora montre : des anneaux qui suivent les cartes ──
  let montres = [], jusqua = 0;
  const anneaux = [];
  function image(maintenant = performance.now()) {
    if (montres.length && maintenant > jusqua) montres = [];
    let k = 0;
    for (const i of montres) {
      const r = m.rectEcran(i);
      if (!r || r.x > innerWidth || r.y > innerHeight || r.x + r.w < 0 || r.y + r.h < 0) continue;
      if (!anneaux[k]) {
        const d = document.createElement('div');
        d.className = 'flora-montre';
        d.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;z-index:4;border:2px solid rgba(255,214,120,0.95);box-shadow:0 0 16px rgba(255,200,100,0.6);display:none';
        document.body.appendChild(d); anneaux.push(d);
      }
      const d = anneaux[k++];
      // petite à l'écran : un cercle autour ; grande : un cadre juste autour
      const petit = r.h < 40, diam = Math.max(26, Math.hypot(r.w, r.h) * 1.2);
      const w = petit ? diam : r.w + 10, h = petit ? diam : r.h + 10;
      const x = r.x + r.w / 2 - w / 2, y = r.y + r.h / 2 - h / 2;
      d.style.display = 'block';
      d.style.borderRadius = petit ? '50%' : '6px';
      d.style.width = w.toFixed(1) + 'px'; d.style.height = h.toFixed(1) + 'px';
      d.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      d.style.opacity = String(Math.min(1, (jusqua - maintenant) / 1500));
    }
    for (; k < anneaux.length; k++) anneaux[k].style.display = 'none';
  }
  // max : 40 d'ordinaire ; plus pour faire voir un amas entier (le passé récent, florilege.js)
  function montrer(is, duree = DUREE_MONTRER, max = 40) { montres = is.slice(0, max); jusqua = performance.now() + duree; }
  const aLEcran = i => { const r = m.rectEcran(i); return !!(r && r.x < innerWidth && r.y < innerHeight && r.x + r.w > 0 && r.y + r.h > 0 && r.h >= 1); };

  // ── les actions acceptées ──
  let avantMoi = null;   // où elle était avant que Flora l'emmène (« revenir »)
  async function executer(action, args = {}) {
    const S = m.S();
    if (['voler', 'cadrer', 'allerAuPresent', 'rassembler', 'plier'].includes(action) && m.laVue) avantMoi = m.laVue();
    const indices = ids => (Array.isArray(ids) ? ids : [ids]).map(indiceDe).filter(i => i >= 0);
    switch (action) {
      case 'voler': {
        const i = indiceDe(args.id);
        if (i < 0) return { ok: false, message: 'cette carte n\'est plus dans l\'espace' };
        // entourée pendant l'approche, puis encore un moment une fois arrivée
        montrer([i], 5000);
        await m.volerVers(m.cadrerSpica(i, 0.55));
        montrer([i], 5000);
        return { ok: true };
      }
      case 'cadrer': {
        if (!(args.fin > args.debut)) return { ok: false, message: 'période vide' };
        await m.volerVers(m.cadrerPeriode(args.debut, args.fin));
        return { ok: true };
      }
      case 'allerAuPresent':
        return m.allerAuPresent ? m.allerAuPresent() : { ok: false, message: 'aller au présent n\'est pas prêt dans cet espace' };
      case 'montrer': {
        const is = indices(args.ids);
        if (!is.length) return { ok: false, message: 'aucune de ces cartes n\'est dans l\'espace' };
        montrer(is);
        const vus = is.filter(aLEcran).length;
        return { ok: true, message: vus === is.length ? '' : vus ? `${vus} sur ${is.length} sont à l'écran.` : 'Aucune n\'est à l\'écran en ce moment.' };
      }
      case 'rassembler': {
        const is = [...new Set(indices(args.ids))].slice(0, RASSEMBLER_MAX);
        if (!is.length) return { ok: false, message: 'aucune de ces cartes n\'est dans l\'espace' };
        // autour de la carte fixée, sinon de la première
        const r = regard(), ancre = r.fixee != null ? indiceDe(r.fixee) : is[0];
        const venues = is.filter(i => i !== ancre);
        if (!venues.length) { await m.volerVers(m.cadrerSpica(ancre, 0.55)); return { ok: true }; }
        m.rassembler(ancre, venues);
        return { ok: true, message: `${venues.length} carte${venues.length > 1 ? 's viennent' : ' vient'} près de « ${court(decrire(ancre).titre, 40)} ». Touche deux fois le vide pour les renvoyer.` };
      }
      case 'disperser':
        m.disperser();
        return { ok: true };
      case 'avancer':
      case 'reculer': {
        const is = [...new Set(indices(args.ids))];
        if (!is.length) return { ok: false, message: 'aucune de ces cartes n\'est dans l\'espace' };
        montrer(is, 4000);
        const n = m.avancer(is, action === 'avancer' ? 1 : -1);
        return { ok: true, message: n === is.length ? '' : n ? `${is.length - n} étai${is.length - n > 1 ? 'ent' : 't'} déjà au bout.`
          : (action === 'avancer' ? 'Déjà tout devant.' : 'Déjà tout au fond.') };
      }
      case 'effacer': {
        const is = [...new Set(indices(args.ids))];
        if (!is.length) return { ok: false, message: 'aucune de ces cartes n\'est dans l\'espace' };
        return m.effacer ? m.effacer(is) : { ok: false, message: 'effacer n\'est pas prêt dans cet espace' };
      }
      case 'plier': {
        const is = [...new Set(indices(args.ids))];
        if (is.length !== 2) return { ok: false, message: 'il faut deux cartes, ni plus ni moins' };
        montrer(is, 6000);
        const r = m.plier(is[0], is[1]);
        return { ok: r.ok, message: r.message };
      }
      case 'bouquet': {
        let b = bouquet.lire();
        if (args.geste === 'vider') {
          if (bouquet.estVide(b)) return { ok: false, message: 'le bouquet est déjà vide' };
          bouquet.garder(bouquet.vide());
          emettre('bouquet:change', {});
          return { ok: true, message: 'Le bouquet est vidé.' };
        }
        if (args.geste === 'retirer') {
          const avant = bouquet.taille(b);
          b = bouquet.retirer(b, args.ids || []);
          if (bouquet.taille(b) === avant) return { ok: false, message: 'ces fleurs ne sont pas dans le bouquet' };
          bouquet.garder(b);
          emettre('bouquet:change', {});
          return { ok: true, message: bouquet.estVide(b) ? 'Le bouquet est vide.' : `Il reste ${bouquet.taille(b)} fleur${bouquet.taille(b) > 1 ? 's' : ''} dans le bouquet.` };
        }
        const is = [...new Set(indices(args.ids))];
        if (!is.length) return { ok: false, message: 'aucune de ces cartes n\'est dans l\'espace' };
        const r = bouquet.mettre(b, is.map(pourBouquet));
        if (!r.mises && !r.refusees) return { ok: true, message: 'Elles étaient déjà dans le bouquet.' };
        if (!r.mises) return { ok: false, message: `le bouquet est plein (${bouquet.FLEURS_MAX} fleurs au plus)` };
        bouquet.garder(r.bouquet);
        emettre('bouquet:change', {});
        const sans = is.map(pourBouquet).filter(f => !f.texte).length;
        return { ok: true, message: `${bouquet.taille(r.bouquet)} fleur${bouquet.taille(r.bouquet) > 1 ? 's' : ''} dans le bouquet.`
          + (sans ? ` ${sans === 1 ? 'Une n\'a' : sans + ' n\'ont'} pas de texte court : ${sans === 1 ? 'elle y entre' : 'elles y entrent'} avec le titre et l'adresse.` : '')
          + (r.refusees ? ` ${r.refusees} de trop pour le bouquet.` : '') };
      }
      case 'ranger':
        return m.ranger ? m.ranger(args) : { ok: false, message: 'ranger n\'est pas prêt dans cet espace' };
      case 'selectionner': {
        const i = indiceDe(args.id);
        if (i < 0) return { ok: false, message: 'cette carte n\'est plus dans l\'espace' };
        return m.selectionner ? m.selectionner(i) : { ok: false, message: 'selectionner n\'est pas prêt dans cet espace' };
      }
      case 'relier': {
        const is = [...new Set(indices(args.ids))].sort((a, b) => S[a].t - S[b].t);
        if (is.length < 2) return { ok: false, message: 'il faut au moins deux cartes' };
        if (!m.relier) return { ok: false, message: 'relier n\'est pas prêt dans cet espace' };
        montrer(is, 5000);
        const r = m.relier(is.slice(1).map((i, k) => [is[k], i]));
        if (r == null) return { ok: false, message: 'le lien n\'a pas pu être gardé (plus de place ?)' };
        return { ok: true, message: r ? `${r} lien${r > 1 ? 's' : ''} de plus.` : 'Elles étaient déjà liées.' };
      }
      // la fleur qu'on vient de planter (à l'heure t), reliée aux cartes d'où elle vient
      case 'relierFleur': {
        const is = indices(args.ids);
        return is.length && m.relierLiens?.(is.map(i => ['ecrit:' + args.t, S[i].lien])) ? { ok: true } : { ok: false };
      }
      // les deux lemmes d'une visite : l'un à l'autre, et chacun à sa carte
      case 'relierLiens':
        return m.relierLiens?.(args.paires || []) ? { ok: true } : { ok: false };
      // une carte d'autrefois traverse l'espace jusqu'à celle d'aujourd'hui (pres), ouverte au passage ;
      // sans carte d'aujourd'hui, c'est la vue qui va la voir chez elle
      case 'visite': {
        const i = indiceDe(args.id), j = args.pres != null ? indiceDe(args.pres) : -1;
        if (i < 0) return { ok: false, message: 'cette carte n\'est plus dans l\'espace' };
        await m.visite(i, j, { tour: args.tour, part: args.part, dit: args.dit, cle: args.cle });
        return { ok: true };
      }
      case 'delier': {
        const is = [...new Set(indices(args.ids))];
        if (is.length !== 2) return { ok: false, message: 'il faut deux cartes, ni plus ni moins' };
        return m.delier?.(is[0], is[1]) ? { ok: true } : { ok: false, message: 'ces deux cartes ne sont pas liées par toi' };
      }
      case 'ouvrir': {
        const i = indiceDe(args.id);
        if (i < 0) return { ok: false, message: 'cette carte n\'est plus dans l\'espace' };
        return m.ouvrir?.(i) ? { ok: true } : { ok: false, message: 'cette carte n\'a pas d\'adresse à ouvrir' };
      }
      case 'revenir': {
        if (!avantMoi) return { ok: false, message: 'je n\'ai pas bougé ta vue' };
        const v = avantMoi; avantMoi = null;
        await m.volerVers(v);
        return { ok: true };
      }
      case 'deplier':
        return m.deplier() ? { ok: true } : { ok: false, message: 'il n\'y a aucun pli' };
      default:
        return { ok: false, message: 'action inconnue : ' + action };
    }
  }

  const scene = { regard, spica: id => { const i = indiceDe(id); return i < 0 ? null : decrire(i, true); }, lire, chercher, ailleurs, echos, periode, relies, compter, depuis, dernieres, combien, lot, piocher, passe, executer, idDe, indiceDe, image, montrer: ids => montrer(ids.map(indiceDe).filter(i => i >= 0)) };

  // l'espace exécute ce que la personne a accepté (poserFleur : flora.js)
  ecouter('flora:executer', ({ id, action, args = {} } = {}) => {
    if (action === 'poserFleur') return;
    executer(action, args)
      .then(r => emettre('flora:fait', { id, ok: !!r.ok, message: r.message || '' }))
      .catch(e => emettre('flora:fait', { id, ok: false, message: e?.message || String(e) }));
  });
  enregistrerScene(scene);
  return { ...scene, ailleursDe, echosDe, decrire, montrerIndices: montrer };
}
