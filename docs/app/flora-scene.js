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
  async function echosDe(texte, { exclure = -1 } = {}) {
    const S = m.S();
    let r = null, parLeSens = false;
    if (m.echosParLeSens) {
      try { r = await m.echosParLeSens(texte, { exclure: S[exclure]?.conv ? S[exclure].uuid : null, t: S[exclure]?.t ?? Date.now() }); parLeSens = !!r; }
      catch (_) { r = null; }   // sans clé ni vecteurs : les mots
    }
    if (!r) r = parLesMots(texte);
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
    const r = await echosDe(i >= 0 ? texteDe(i) : String(texte || ''), { exclure: i });
    return { carte: i >= 0 ? decrire(i) : null, texte: i >= 0 ? '' : String(texte || ''), echos: r.echos.map(e => decrire(e.i)), parLeSens: r.parLeSens };
  }

  // une carte en entier ; une conversation : ses tours, lus dans le téléphone
  async function lire(id) {
    const i = indiceDe(id);
    if (i < 0) return null;
    const d = decrire(i, true), s = m.S()[i];
    if (s.conv && m.lireConversation) {
      try {
        const tours = await m.lireConversation(s.uuid);
        if (Array.isArray(tours) && tours.length) {
          let t = '';
          for (const [role, md] of tours) {
            t += `\n\n## ${role || 'tour'}\n${md || ''}`;
            if (t.length > TEXTE_MAX) break;
          }
          d.texte = t.trim().slice(0, TEXTE_MAX) + (t.length > TEXTE_MAX ? '\n[…la suite est coupée]' : '');
        }
      } catch (_) { /* le début suffit */ }
    }
    return d;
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
  async function executer(action, args = {}) {
    const S = m.S();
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
      case 'deplier':
        return m.deplier() ? { ok: true } : { ok: false, message: 'il n\'y a aucun pli' };
      default:
        return { ok: false, message: 'action inconnue : ' + action };
    }
  }

  const scene = { regard, spica: id => { const i = indiceDe(id); return i < 0 ? null : decrire(i, true); }, lire, chercher, ailleurs, echos, executer, idDe, indiceDe, image, montrer: ids => montrer(ids.map(indiceDe).filter(i => i >= 0)) };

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
