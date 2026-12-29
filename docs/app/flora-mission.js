// Les missions (Perig, 25 déc. 2026 : « faut que ça aille au-delà du simple discours, l'agentivité
// aussi »). Un but accepté devient un travail en petits pas, que Flora mène seule :
//
//   chercher   les cartes du sujet (par le sens, puis par les mots) ou de la période, sans l'IA ;
//   lire       une carte à la fois, et n'en garder que quelques notes ;
//   écrire     le résultat, à partir des notes, et de rien d'autre.
//
// Le modèle ne voit jamais qu'une chose à la fois : c'est ce qui permet à celui du téléphone de
// faire un travail plus long que sa mémoire. Le harnais tient le fil : l'état est gardé à chaque
// pas (CLE), la mission s'arrête d'un toucher, et reprend où elle en était si l'application s'est
// fermée. Rien ne se garde ni ne bouge à la fin sans l'accord de la personne (flora-savoir.js).
//
// Les recettes sont dans flora-recettes.js. Essai : outils/tests/test_flora_mission.mjs.

import { RECETTES } from './flora-recettes.js?v=1';
import { chercherMieux } from './flora-outils.js?v=20261229-2';
import { nettoyer, jour, court } from './flora-consigne.js?v=20261229-7';

export const CLE = 'florilege-flora-missions-v1';   // { missions: [mission] }
export const GARDEES = 12, REPRENDRE = 3 * 864e5;   // au-delà de trois jours, une mission coupée reste où elle est
const CARTE_MAX = 5200, NOTE_MAX = 700, NOTES_MAX = 9000, BREF = 420;
const VIVANTES = new Set(['attend', 'cherche', 'lit', 'ecrit']);

export function lire(stock = globalThis.localStorage) {
  try { const m = JSON.parse(stock.getItem(CLE) || 'null'); if (Array.isArray(m?.missions)) return m.missions; } catch (_) { /* aucune */ }
  return [];
}
const garder = (l, stock) => { try { stock.setItem(CLE, JSON.stringify({ missions: l.slice(-GARDEES) })); return true; } catch (_) { return false; } };
export const vivante = m => VIVANTES.has(m.etat);
export const oublier = (id, stock = globalThis.localStorage) => garder(lire(stock).filter(m => m.id !== id), stock);

// ── choisir les cartes ───────────────────────────────────────────────────────
// Les plus sûres d'abord (le sens, puis les mots), puis étalées dans le temps : un dossier
// fait de huit cartes de la même semaine ne dit rien de l'histoire.
export async function choisirCartes(scene, m, { autresMots = () => [], n = RECETTES[m.recette]?.cartes || 12 } = {}) {
  const dedans = c => (m.debut == null || c.t >= m.debut) && (m.fin == null || c.t <= m.fin);
  const notes = new Map();
  const poser = (l, poids) => l.filter(dedans).forEach((c, k) => { const y = notes.get(c.id), s = poids / (1 + k * 0.08); notes.set(c.id, y ? { ...y, s: y.s + s } : { c, s }); });
  if (m.sujet) {
    const r = chercherMieux(scene, m.sujet, { autres: autresMots(m.sujet), max: 24 });
    let sens = null;
    try { sens = await scene.echos?.({ texte: m.sujet }); } catch (_) { /* les mots suffisent */ }
    poser((sens?.echos || []).slice().sort((a, b) => (b.force || 0) - (a.force || 0)), sens?.parLeSens ? 1 : 0.5);
    poser(r.cartes, r.comment === 'separes' ? 0.4 : sens?.parLeSens ? 0.8 : 1);
  } else poser((await scene.periode?.({ debut: m.debut, fin: m.fin, max: n }))?.cartes || [], 1);
  const l = [...notes.values()].sort((a, b) => b.s - a.s);
  if (l.length <= n) return l.map(x => x.c).sort((a, b) => a.t - b.t);
  const sures = l.slice(0, Math.ceil(n / 2)), reste = l.slice(sures.length, n * 4), pris = [...sures];
  // l'autre moitié : à chaque fois, la carte la plus loin dans le temps de celles qu'on a
  while (pris.length < n && reste.length) {
    let k = 0, mieux = -1;
    reste.forEach((x, j) => { const d = Math.min(...pris.map(y => Math.abs(y.c.t - x.c.t))) * x.s; if (d > mieux) { mieux = d; k = j; } });
    pris.push(...reste.splice(k, 1));
  }
  return pris.map(x => x.c).sort((a, b) => a.t - b.t);
}

// ── vérifier ce qui est écrit ────────────────────────────────────────────────
// Une date du résultat qui n'est dans aucune note ni sur aucune carte : on le dit.
const MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
const datesDe = t => {
  const r = new Set(), p = String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  for (const m of p.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) r.add(m[0]);
  for (const m of p.matchAll(new RegExp(`\\b(\\d{1,2})(?:er)? (${MOIS.join('|')}) (\\d{4})\\b`, 'g'))) r.add(`${m[3]}-${String(MOIS.indexOf(m[2]) + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`);
  return r;
};
export function datesInconnues(texte, cartes) {
  const vues = new Set(cartes.flatMap(c => [jour(c.t), ...datesDe(c.note), ...datesDe(c.titre)]));
  return [...datesDe(texte)].filter(d => !vues.has(d));
}

// ── lire une carte ───────────────────────────────────────────────────────────
// une carte → ses notes ('' : elle n'a rien à dire du sujet)
export async function noterCarte({ scene, demander, sujet, c, quoi }) {
  const x = await scene.lire?.(c.id, sujet && /conversation/.test(c.type || '') ? { mots: sujet } : {});
  if (!x) return '';
  const texte = [x.verso && `Ce que la personne en retient : ${x.verso}`, x.texte].filter(Boolean).join('\n').slice(0, CARTE_MAX).trim();
  if (!texte) return '';
  if (texte.length <= BREF) return texte.replace(/\s*\n+\s*/g, ' / ');   // assez court : la note, c'est elle
  const n = extraireNotes(await demander([
    { role: 'system', content: `Tu prends des notes pour une personne, sur une seule carte de sa vie. ${quoi}\nQuatre lignes au plus, brèves, avec ses mots quand tu peux. Seulement ce qui est écrit dans la carte : n'ajoute rien, ne conseille rien. Si la carte ne dit rien${sujet ? ' du sujet' : ' d\'utile'}, réponds seulement : RIEN` },
    { role: 'user', content: `${sujet ? `Le sujet : ${sujet}\n\n` : ''}La carte : ${c.type || 'carte'} du ${jour(c.t)}, « ${c.titre} »\n${texte}` },
  ]));
  return n.slice(0, NOTE_MAX);
}

// ── mener les missions ───────────────────────────────────────────────────────
// prise() → l'IA, ou null ; enFile(f) : la file du cerveau, où ce que dit la personne passe
// entre deux pas ; emettre('flora:mission', { mission }) à chaque changement.
export function creerMissions({ stockage = globalThis.localStorage, prise, laScene, emettre = () => {}, maintenant = () => Date.now(), enFile = f => f(), autresMots } = {}) {
  let courante = null, fini = Promise.resolve(), ferme = false;
  const arretees = new Set();
  const liste = () => lire(stockage);
  const ranger = m => { m.touche = maintenant(); garder([...liste().filter(x => x.id !== m.id), m], stockage); emettre('flora:mission', { mission: { ...m } }); };

  function lancer(args) {
    if (!laScene()) return { ok: false, message: 'il faut que Florilège soit ouvert' };
    if (!prise()) return { ok: false, message: 'il me faut une IA pour lire et écrire' };
    const r = RECETTES[args.recette], quand = args.debut != null ? `du ${jour(args.debut)} au ${jour(args.fin)}` : '';
    const m = { id: 'mi' + maintenant().toString(36) + liste().length.toString(36), recette: args.recette, ...(args.sujet ? { sujet: args.sujet } : {}), ...(args.debut != null ? { debut: args.debut, fin: args.fin } : {}),
      titre: r.titre({ ...args, quand }), etat: 'attend', cartes: [], k: 0, quand: maintenant() };
    ranger(m); mener();
    return { ok: true, message: courante && courante !== m.id ? 'Elle commencera après l\'autre.' : 'C\'est parti. Tu peux continuer à me parler.', id: m.id };
  }
  // une seule à la fois, les autres attendent leur tour
  function mener() { if (!courante) fini = boucle(); return fini; }
  async function boucle() {
    for (;;) {
      const m = ferme ? null : liste().find(x => vivante(x) && maintenant() - (x.touche || x.quand) < REPRENDRE);
      if (!m) return;
      courante = m.id;
      try { while (vivante(m) && !ferme) { await enFile(() => pas(m)); await null; } }
      finally { courante = null; }
    }
  }
  const changer = (m, etat, plus = {}) => { Object.assign(m, plus, { etat }); ranger(m); };

  async function demander(messages) {
    for (let k = 0; ; k++) {
      const p = prise();
      if (!p) throw new Error('plus d\'IA à qui demander');
      try { return String(await p.envoyer(messages)); } catch (e) { if (k) throw e; }
    }
  }
  async function pas(m) {
    if (arretees.delete(m.id)) return changer(m, 'arretee');
    const scene = laScene();
    if (!scene) return changer(m, 'pause', { raison: 'Florilège est fermé' });
    const r = RECETTES[m.recette];
    if (ferme) return;
    try {
      if (m.etat === 'attend') return changer(m, 'cherche');
      if (m.etat === 'cherche') {
        const cartes = await choisirCartes(scene, m, { autresMots });
        if (!cartes.length) return changer(m, 'vide');
        return changer(m, 'lit', { cartes: cartes.map(c => ({ id: c.id, titre: court(c.titre, 80), t: c.t, type: c.type })), k: 0 });
      }
      if (m.etat === 'lit') {
        const c = m.cartes[m.k];
        if (!c) return m.cartes.some(x => x.note) ? changer(m, 'ecrit') : changer(m, 'vide');
        c.note = await noterCarte({ scene, demander, sujet: m.sujet, c, quoi: r.quoi });
        m.k++;
        if (arretees.delete(m.id)) return changer(m, 'arretee');
        return ranger(m);
      }
      if (m.etat === 'ecrit') {
        const texte = await ecrire(m, r);
        if (arretees.delete(m.id)) return changer(m, 'arretee');
        return changer(m, 'finie', { texte, sources: m.cartes.filter(c => c.note).map(c => c.id), doutes: datesInconnues(texte, m.cartes) });
      }
    } catch (e) { return changer(m, 'pause', { raison: court(e?.message || e, 160) }); }
  }
  async function ecrire(m, r) {
    const bonnes = m.cartes.filter(c => c.note), part = Math.floor(NOTES_MAX / bonnes.length);
    const notes = bonnes.map(c => `[${jour(c.t)}] « ${c.titre} » (${c.type || 'carte'})\n${c.note.slice(0, part)}`).join('\n\n');
    const rep = await demander([
      { role: 'system', content: `Tu écris pour une personne, à partir de notes prises dans ses propres cartes. ${r.ecrire}\nEn français, avec des mots simples. Tout ce que tu écris est dans les notes : n'invente ni fait, ni date, ni nom. Pas d'introduction (« Voici… »), pas d'offre à la fin.` },
      { role: 'user', content: `${m.titre}\n\nLes notes, de la plus ancienne à la plus récente :\n\n${notes}` },
    ]);
    const t = nettoyer(rep.replace(/^\s*ACTION\b.*$/gm, '').replace(/^\s*CHOIX\b.*$/gm, ''));
    if (!t) throw new Error('l\'IA n\'a rien écrit');
    return t;
  }

  return {
    lancer, mener,
    // l'arrêt prend effet entre deux pas ; une mission en pause ou en attente s'arrête aussitôt
    arreter(id) {
      const m = liste().find(x => x.id === id);
      if (!m) return false;
      if (courante === id) { arretees.add(id); emettre('flora:mission', { mission: { ...m, arret: true } }); } else if (vivante(m) || m.etat === 'pause') changer(m, 'arretee');
      return true;
    },
    reprendre(id) {
      const m = liste().find(x => x.id === id);
      if (!m || m.etat !== 'pause' && m.etat !== 'arretee') return false;
      changer(m, m.cartes.length ? (m.k >= m.cartes.length ? 'ecrit' : 'lit') : 'cherche', { raison: '' }); mener();
      return true;
    },
    liste, enCours: () => courante, attendre: () => fini,
    fermer() { ferme = true; },   // la page se ferme : l'état est gardé, la mission reprendra
  };
}
// « - fait », « Notes : … », « RIEN. » → des lignes, ou rien
export function extraireNotes(rep) {
  const l = String(rep || '').split('\n').map(x => x.replace(/^[\s>*•-]+|\*\*/g, '').trim()).filter(x => x && !/^(?:notes?|voici\b.*|actions?\b.*)\s*:?$/i.test(x) && !/^ACTION\b|^CHOIX\b/.test(x));
  if (!l.length || /^rien\b/i.test(l[0]) && l[0].length < 40) return '';
  return l.filter(x => !/^rien\.?$/i.test(x)).slice(0, 6).join('\n');
}
// où en est une mission, en une phrase
export function ouEnEst(m) {
  if (m.arret) return 'Je m\'arrête…';
  switch (m.etat) {
    case 'attend': return 'Elle attend son tour.';
    case 'cherche': return 'Je cherche les cartes…';
    case 'lit': return `Je lis ${Math.min(m.k + 1, m.cartes.length)} sur ${m.cartes.length}${m.cartes[m.k] ? ` : « ${m.cartes[m.k].titre} » (${jour(m.cartes[m.k].t)})` : ''}`;
    case 'ecrit': return `J'ai lu ${m.cartes.length} carte${m.cartes.length > 1 ? 's' : ''}. J'écris…`;
    case 'pause': return `Je me suis arrêtée${m.raison ? ` : ${m.raison}` : ''}${m.cartes.length ? `. J'en étais à ${m.k} carte${m.k > 1 ? 's' : ''} sur ${m.cartes.length}` : ''}.`;
    case 'arretee': return `Arrêtée${m.k ? `, après ${m.k} carte${m.k > 1 ? 's' : ''} sur ${m.cartes.length}` : ''}.`;
    case 'vide': return m.cartes.length ? 'J\'ai lu ces cartes, et aucune n\'en dit quelque chose.' : 'Je n\'ai trouvé aucune carte.';
    case 'finie': return m.texte;
  }
  return '';
}
