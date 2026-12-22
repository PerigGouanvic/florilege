// Les mises en scène de la visite (Perig, 10 déc. : « Flora le fait », « puis à
// toi »). Dans l'espace inventé (visite-isolement.js), une fiche du guide qui a
// sa scène porte ▶ Montre-moi : la bulle se range, Flora fait le geste en le
// disant dans un bandeau en haut de l'espace, puis invite à le refaire, et
// reconnaît la réussite.
//
// Une scène : { faire(o) : Flora agit ; etapes : [{ texte, reussi(o, depart) }] }.
// reussi est regardé toutes les 300 ms ; depart est ce qu'on a relevé quand
// l'étape commence (o.releve()). o prête la scène de Flora (flora-contrat.js),
// l'état de la carte (window.__essai, florilege.js) et le bandeau.

import { laScene, emettre } from './flora-contrat.js';

const pause = ms => new Promise(ok => setTimeout(ok, ms));
const essai = () => (typeof window !== 'undefined' && window.__essai) || null;

// ── le bandeau : ce que Flora fait, puis ce qui est à toi ──
let bandeau = null;
export function peindre(texte, boutons = []) {
  if (!bandeau) {
    bandeau = document.createElement('div');
    bandeau.id = 'visite-consigne';
    bandeau.style.cssText = 'position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top, 0px) + 42px);z-index:40;'
      + 'background:rgba(18,20,28,0.94);color:#f3ecd9;border:1px solid rgba(255,214,120,0.6);border-radius:14px;'
      + 'padding:10px 14px;font:15px/1.35 system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,0.5)';
    bandeau.addEventListener('click', e => e.stopPropagation());
    document.body.append(bandeau);
  }
  bandeau.replaceChildren();
  const p = document.createElement('div'); p.className = 'texte'; p.style.whiteSpace = 'pre-line'; p.textContent = texte; bandeau.append(p);
  if (boutons.length) {
    const r = document.createElement('div'); r.style.cssText = 'margin-top:8px;display:flex;gap:14px;flex-wrap:wrap';
    for (const [mot, f] of boutons) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = mot;
      b.style.cssText = 'background:none;border:0;color:#ffd678;font:600 14px system-ui,sans-serif;padding:2px 0';
      b.addEventListener('click', e => { e.stopPropagation(); f(); });
      r.append(b);
    }
    bandeau.append(r);
  }
  bandeau.hidden = false;
}
export const effacer = () => { if (bandeau) bandeau.hidden = true; };

// ── trouver les cartes inventées ──
function indiceDe(o, quoi) {
  const e = essai(); if (!e) return -1;
  if (quoi.conv) { const c = e.conversations().find(x => x.uuid === quoi.conv); return c ? c.i : -1; }
  if (quoi.note) { const n = e.notes().find(x => x.texte.startsWith(quoi.note)); return n ? n.i : -1; }
  return -1;
}
const idDe = (o, quoi) => { const i = indiceDe(o, quoi), s = laScene(); return i >= 0 && s ? s.idDe(i) : null; };

// ── les scènes, par titre de fiche (les mêmes que guide.md et manuel.md) ──
export const SCENES = {
  'Glisser et pincer': {
    async faire(o) {
      o.dire('Regarde : le temps descend. Le passé est en haut, le présent en bas. Je remonte d\'un mois…');
      await o.executer('voler', { id: idDe(o, { conv: 'visite-tomates' }) });
      await pause(1200);
      o.dire('… puis je redescends vers aujourd\'hui, et je recule pour voir plus large.');
      await o.executer('voler', { id: idDe(o, { conv: 'visite-journal' }) });
      await pause(800);
      const t = Date.now();
      await o.executer('cadrer', { debut: t - 12 * 864e5, fin: t });
    },
    etapes: [
      { texte: 'À toi : glisse un doigt vers le bas pour remonter dans le passé.',
        reussi: (o, d) => { const v = essai().vue(); return Math.abs(v.y - d.vue.y) > 0.25 * Math.max(1, d.vue.dist); } },
      { texte: 'Bien. Maintenant, écarte deux doigts pour t\'approcher.',
        reussi: (o, d) => essai().vue().dist < 0.8 * d.vue.dist },
    ],
  },
  'Plier le temps avec Flora': {
    async faire(o) {
      o.dire('Regarde : je plie le temps entre le balcon de tomates, il y a plus d\'un mois, et le basilic qui jaunit, cette semaine. Les deux se voient ensemble.');
      await o.executer('plier', { ids: [idDe(o, { conv: 'visite-tomates' }), idDe(o, { conv: 'visite-basilic' })] });
      await pause(3500);
      o.dire('Et je le déplie.');
      await o.executer('deplier');
      await pause(1200);
    },
    etapes: [],   // Flora plie, la personne demande : pas de geste à essayer (Perig, 22 déc.)
    fin: 'Chez toi, dis-moi entre quoi et quoi. Flora › tout › Voir › Déplier défait les plis.',
  },
  'Les fenêtres à roulette': {
    async faire(o) {
      o.dire('Regarde : de près, une conversation devient sa fenêtre. On y lit tout l\'échange.');
      await o.executer('voler', { id: idDe(o, { conv: 'visite-tomates' }) });
      await pause(1500);
    },
    etapes: [
      { texte: 'À toi : fais défiler le texte de la fenêtre du doigt, vers le haut.',
        reussi: (o, d) => essai().fenetres().some(f => Math.abs(f.defilement - (d.defilements[f.i] ?? 0)) > 60) },
    ],
    fin: 'Un appui long sur le texte passe en lecture ; toucher hors de la fenêtre en sort.',
  },
  'Écrire au présent': {
    async faire(o) {
      o.dire('Regarde : je pose un mot dans l\'espace, maintenant. Il se place au présent, tout en bas.');
      emettre('flora:executer', { id: 'visite-ecrire', action: 'poserFleur', args: { texte: 'Un mot posé par Flora, pour la visite.' } });
      await pause(1800);
    },
    etapes: [
      { bulle: true, texte: 'À toi : dans la bulle, touche 💬 à gauche du champ ; il devient ✎. Écris une ligne et envoie-la : elle se pose ici, maintenant.',
        reussi: (o, d) => essai().notes().length > d.notes },
    ],
  },
};
export const aUneScene = titre => !!SCENES[titre];

// ── jouer : Flora fait, puis à toi. Rend 'reussi', 'passe' (la personne a passé),
// 'arrete' (une autre fiche ou une autre scène a pris la place) ou 'impossible'. ──
let enCours = 0, finir = null;
// scene, releve : une scène jouée ailleurs que dans l'espace inventé (visite-bloc.js, sur les cartes du guide)
export async function jouer(titre, { fermerBulle, ouvrirBulle, scene = null, releve = null } = {}) {
  const sc = scene || SCENES[titre];
  if (!sc) return 'impossible';
  const moi = ++enCours;
  const e0 = Date.now();
  while (!scene && !(essai() && laScene() && essai().conversations().length) && Date.now() - e0 < 15000) await pause(300);
  if (moi !== enCours) return 'arrete';
  if (!scene && (!essai() || !laScene())) { effacer(); return 'impossible'; }
  fermerBulle?.();
  const o = {
    encore: () => moi === enCours,
    dire: t => { if (moi === enCours) peindre(t); },
    executer: async (action, args = {}) => { try { return await laScene().executer(action, args); } catch (_) { return { ok: false }; } },
    releve: releve || (() => {
      const e = essai();
      return { vue: e.vue(), plis: e.plis().length, notes: e.notes().length,
        defilements: Object.fromEntries(e.fenetres().map(f => [f.i, f.defilement])) };
    }),
  };
  await sc.faire(o);
  if (moi !== enCours) return 'arrete';
  for (const et of sc.etapes) {
    if (et.bulle) ouvrirBulle?.();
    const depart = o.releve();
    let fini = null;
    const fin = new Promise(ok => { fini = ok; });
    finir = fini;
    peindre(et.texte, [['Revoir', () => { fini('revoir'); }], ['Passer', () => fini('passer')]]);
    const tic = setInterval(() => { try { if (et.reussi(o, depart)) fini('ok'); } catch (_) { /* pas encore */ } }, 300);
    const r = await fin;
    clearInterval(tic);
    if (moi !== enCours || r === 'arrete') return 'arrete';
    if (r === 'revoir') { effacer(); return jouer(titre, { fermerBulle, ouvrirBulle, scene, releve }); }
    if (r === 'passer') { effacer(); ouvrirBulle?.(); return 'passe'; }
  }
  const montre = !sc.etapes.length;   // une scène que Flora montre seulement : rien à réussir
  peindre([montre ? '' : '✓ C\'est ça !', sc.fin].filter(Boolean).join(' '));
  await pause(sc.fin ? 3500 : 1800);
  if (moi !== enCours) return 'arrete';
  effacer(); ouvrirBulle?.();
  return montre ? 'montre' : 'reussi';
}
export function arreter() { enCours++; finir?.('arrete'); finir = null; effacer(); }

// ── l'accueil (Perig, 11 déc. : « je n'ai pas eu l'occasion de voir de quoi ça a l'air ») :
// la bulle se range, Flora fait le tour de l'espace inventé, puis le laisse à la personne.
// Rend quand elle touche « Continuer la visite » (ou qu'une autre scène prend la place).
const idPhoto = nom => { const e = essai(), s = laScene(); const i = e?.chercher(nom)?.[0]; return i != null && s ? s.idDe(i) : null; };
export async function accueillir({ fermerBulle, ouvrirBulle, tour = true } = {}) {
  const moi = ++enCours;
  const e0 = Date.now();
  while (!(essai() && laScene() && essai().conversations().length) && Date.now() - e0 < 15000) await pause(300);
  if (moi !== enCours) return 'arrete';
  fermerBulle?.();
  let saute = false;
  const passer = ['Passer le tour', () => { saute = true; finir?.('passer'); }];
  // un vol peut ne pas rendre la main (un autre l'a interrompu) : on n'attend pas plus de 2,5 s
  const ex = async (action, args) => { try { await Promise.race([laScene()?.executer(action, args), pause(2500)]); } catch (_) { /* rien */ } };
  const attendre = ms => new Promise(ok => { finir = ok; setTimeout(ok, ms); });
  const etapes = !tour ? [] : [
    ['Voici l\'espace inventé : la vie de quelqu\'un qui n\'existe pas. Le temps descend : le passé en haut, aujourd\'hui en bas.',
      () => { const t = Date.now(); return ex('cadrer', { debut: t - 45 * 864e5, fin: t + 864e5 }); }],
    ['Ses conversations avec une IA : ici, un balcon de tomates, il y a un mois.', () => ex('voler', { id: idDe(null, { conv: 'visite-tomates' }) })],
    ['Ses photos : le basilic, cette semaine.', () => ex('voler', { id: idPhoto('basilic.jpg') })],
    ['Ses notes, et une fleur posée au présent.', () => ex('voler', { id: idDe(null, { note: '🌸' }) })],
  ];
  for (const [texte, faire] of etapes) {
    if (saute || moi !== enCours) break;
    peindre(texte, [passer]);
    await faire();
    await attendre(3800);
  }
  if (moi !== enCours) return 'arrete';
  if (tour) { const t = Date.now(); await ex('cadrer', { debut: t - 45 * 864e5, fin: t + 864e5 }); }
  const r = await new Promise(ok => {
    finir = ok;
    peindre('À toi de te promener : glisse, pince, approche-toi. Rien ici n\'est à toi, rien ne touche ton espace. Quand tu veux, la visite continue.',
      [['Continuer la visite ›', () => ok('continuer')]]);
  });
  if (moi !== enCours || r === 'arrete') return 'arrete';
  effacer(); ouvrirBulle?.();
  return 'continuer';
}
