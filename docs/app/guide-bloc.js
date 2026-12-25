// Le guide dans l'espace (Perig, 21 déc. 2026) : le guide de Flora devient un bloc de la carte
// de la personne, posé juste avant sa plus ancienne carte, en x0, loin en Z−.
//
// Fabriqué, jamais écrit à la main : lu dans manuel.md, guide.md et guide-liens.md, refait à
// chaque nouvelle version. Hors de la sauvegarde et de la corbeille : il se refait. Chaque carte a
// un nom stable, tiré du titre de sa fonction (« guide:le-lasso-hors-de-florilege »), pour que les
// liens, la visite et les favoris tiennent d'une version à l'autre.
//
// Dans le bloc, de l'avant vers le fond (Z ne se calcule pas : des valeurs de départ, à revoir à
// l'œil) :
//  - les groupes du manuel, en fleurs (texte blanc sur la nuit), en Z+, qui couvrent leurs fonctions ;
//  - une carte par fonction, au plan du bloc : au recto la fiche du guide (la voix de Flora), au
//    verso les instructions du manuel (sans la couleur), puis le pourquoi de ses liens ;
//  - juste derrière, ses gestes : une carte par point de liste des instructions ; sans liste, une
//    par phrase qui nomme un bouton ou une commande (en gras) (choix 8a de Perig) ;
//  - plus loin, ses exemples d'usage (guide-liens.md).
// Les floriliens du guide (guide-liens.md) sont des liens purs, générés à part de ceux de la
// personne (liens.js, generes) ; leur pourquoi est un lemme au dos de la fonction de départ, où
// le lien s'accroche par une ancre ({ face: 'verso', debut, fin }), comme « Flora apprend des liens ».
//
// En pause (Perig, 22 déc. 2026) : il ne se pose plus de lui-même. « Remets le guide » à Flora le
// pose, « retire le guide » l'enlève, sans l'IA ; retiré, il ne revient pas. Pas dans l'espace inventé de la visite, qui reste à part.
// Logique seule : essai outils/tests/test_guide_bloc.mjs.

import { lireManuel } from './manuel.js?v=3';

export const CLE = 'florilege-guide-bloc-v1';   // { retire: false } quand la personne l'a demandé
export const PREFIXE = 'guide:';
// les fonctions qui ont leur mise en scène (visite-scenes.js) : ▶ Montre-moi, aussi sur leur carte
export const TITRES_SCENES = new Set(['Glisser et pincer', 'Plier le temps avec Flora', 'Les fenêtres à roulette', 'Écrire au présent']);

// Les profondeurs de départ (crans de Z, la distorsion d'echelleDe s'y applique), à régler à l'œil
export const Z = { bloc: -4, fleur: 3.5, geste: -1.5, exemple: -3 };   // fleur, geste, exemple : par rapport au bloc
export const PAR_RANG = 4;                  // fonctions par rangée
export const MARGE = 864e5;                 // le bloc finit un jour avant la plus ancienne carte
const K_PROF = 0.45;                        // celui de florilege.js (echelleDe)
const ech = p => Math.exp(K_PROF * p);
const MIN = 60e3, CARTE = 12 * MIN;         // une carte est haute de 12 min (4 unités par heure, H = 0,8)

// ── noms stables ──
export function nom(titre) {
  return String(titre || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[«»"'’`]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'sans-titre';
}
export const estGuide = lien => typeof lien === 'string' && lien.startsWith(PREFIXE);

// ── les gestes d'une fonction (8a) ──
const sansEtat = corps => String(corps || '').split('\n').filter(l => !/^\*État\s*:/.test(l.trim())).join('\n').trim();
export function gestes(corps, max = 9) {
  const t = sansEtat(corps);
  const puces = t.split('\n').filter(l => /^\s*[-*]\s+/.test(l)).map(l => l.replace(/^\s*[-*]\s+/, '').trim()).filter(Boolean);
  if (puces.length) return puces.slice(0, max);
  const phrases = t.replace(/\n+/g, ' ').split(/(?<=[.!?])\s+(?=[«*A-ZÀ-ÖØ-Ý(])/u);
  return phrases.map(p => p.trim()).filter(p => /\*\*[^*]+\*\*/.test(p)).slice(0, max);
}

// ── guide-liens.md : « - Fonction → Fonction : pourquoi » sous « ## Liens » ;
//    « ### Fonction » puis « - exemple » sous « ## Exemples » ──
export function lireLiens(md) {
  const liens = [], exemples = new Map();
  let partie = '', fn = null;
  for (const brute of String(md || '').replace(/\r\n?/g, '\n').replace(/<!--[\s\S]*?-->\n?/g, '').split('\n')) {
    const l = brute.trim();
    let r;
    if ((r = /^##\s+(.+)$/.exec(l))) { partie = nom(r[1]); fn = null; continue; }
    if ((r = /^###\s+(.+)$/.exec(l))) { fn = r[1].trim(); continue; }
    if (!(r = /^[-*]\s+(.+)$/.exec(l))) continue;
    if (partie === 'liens') {
      const m = /^(.+?)\s*(?:→|->)\s*(.+?)\s*:\s*(.+)$/.exec(r[1]);
      if (m) liens.push({ de: m[1].trim(), vers: m[2].trim(), pourquoi: m[3].trim() });
    } else if (partie === 'exemples' && fn) {
      if (!exemples.has(fn)) exemples.set(fn, []);
      exemples.get(fn).push(r[1].trim());
    }
  }
  return { liens, exemples };
}

// ── le bloc ──
// tFin : le bloc finit là (au plus tard un jour avant la plus ancienne carte).
// Rend { spicae, liens, versos: Map lien → texte du verso, fonctions: n }.
// Chaque spica : { lien, t, ecrit, guide, texte, note, gx (en largeurs de carte, depuis x0), prof, fleur?, sorteGuide }
export function fabriquer({ manuel = '', guide = '', liensMd = '', tFin = Date.now() - MARGE } = {}) {
  const m = lireManuel(manuel), g = lireManuel(guide);
  const fiches = new Map(g.sections.flatMap(s => s.entrees).map(e => [e.titre, e.corps]));
  const { liens: lus, exemples } = lireLiens(liensMd);
  const parTitre = new Map();
  for (const s of m.sections) for (const e of s.entrees) parTitre.set(e.titre, nom(e.titre));
  const lienDe = titre => parTitre.has(titre) ? PREFIXE + parTitre.get(titre) : null;

  // le pourquoi de chaque lien, au dos de sa fonction de départ
  const pourquois = new Map();   // titre de départ → [{ vers, pourquoi }]
  const liensOk = [];
  for (const l of lus) {
    if (!lienDe(l.de) || !lienDe(l.vers) || l.de === l.vers) continue;
    if (!pourquois.has(l.de)) pourquois.set(l.de, []);
    pourquois.get(l.de).push(l);
    liensOk.push(l);
  }

  const zF = Z.bloc, eF = ech(zF);
  // De l'air entre les cartes (Perig, 22 déc. : « sans le moindre espace entre elles »), assez pour que
  // les gestes d'une fonction, derrière elle, n'aillent pas sous ses voisines.
  const pasX = 1.7 * eF;                     // en largeurs de carte : les fonctions côte à côte, à leur échelle
  const pasRang = Math.round(1.6 * eF * CARTE);
  const ecartGroupe = pasRang;
  // les fleurs, à leur échelle, ne se recouvrent pas : chaque groupe a au moins la hauteur de la sienne
  const place = n => Math.max(n * pasRang + ecartGroupe, Math.round(1.15 * ech(zF + Z.fleur) * CARTE));
  // de haut (le plus ancien) en bas : d'abord les durées, pour finir à tFin
  const sections = m.sections.filter(s => s.entrees.length);
  const rangs = sections.map(s => Math.ceil(s.entrees.length / PAR_RANG));
  const duree = rangs.reduce((a, n) => a + place(n), 0);
  let t = tFin - duree;
  const spicae = [], versos = new Map(), ancres = new Map();
  sections.forEach((s, gi) => {
    const tGroupe = t + Math.round((place(rangs[gi]) - rangs[gi] * pasRang) / 2);   // au milieu de sa place
    s.entrees.forEach((e, k) => {
      const rang = Math.floor(k / PAR_RANG), col = k % PAR_RANG;
      const nRang = Math.min(PAR_RANG, s.entrees.length - rang * PAR_RANG);
      const tf = tGroupe + rang * pasRang, gx = (col - (nRang - 1) / 2) * pasX;
      const lien = PREFIXE + nom(e.titre);
      const fiche = fiches.get(e.titre) || '';
      spicae.push({ lien, t: tf, gx, prof: zF, sorteGuide: 'fonction', titreGuide: e.titre, groupeGuide: s.titre,
        texte: `${e.titre}\n\n${fiche}`.trim() });
      // le verso : les instructions du manuel, sans la couleur ni l'état, puis le pourquoi de ses liens
      let v = `Instructions\n\n${sansEtat(e.corps)}`;
      for (const p of pourquois.get(e.titre) || []) {
        const ligne = `→ ${p.vers} : ${p.pourquoi}`;
        v += '\n\n';
        ancres.set(e.titre + '→' + p.vers, { face: 'verso', debut: v.length, fin: v.length + ligne.length });
        v += ligne;
      }
      versos.set(lien, v);
      // ses gestes, juste derrière ; ses exemples, plus loin (en petite grille, à leur échelle)
      const derriere = (liste, sorte, dz) => {
        const e2 = ech(zF + dz), n = liste.length, cols = n > 6 ? 3 : Math.min(2, n), rangees = Math.ceil(n / cols);
        liste.forEach((x, j) => {
          const c = j % cols, r = Math.floor(j / cols);
          spicae.push({ lien: `${lien}#${sorte}-${j + 1}`, t: tf + Math.round((r - (rangees - 1) / 2) * 1.04 * e2 * CARTE), gx: gx + (c - (cols - 1) / 2) * 1.04 * e2,
            prof: zF + dz, sorteGuide: sorte, titreGuide: e.titre, groupeGuide: s.titre,
            texte: `${e.titre} · ${sorte === 'geste' ? 'geste' : 'exemple'} ${j + 1}\n\n${x}` });
        });
      };
      derriere(gestes(e.corps), 'geste', Z.geste);
      derriere(exemples.get(e.titre) || [], 'exemple', Z.exemple);
    });
    t += place(rangs[gi]);
    // la fleur du groupe, au milieu de ses rangées, devant
    const tMilieu = tGroupe + Math.round((rangs[gi] - 1) * pasRang / 2);
    spicae.push({ lien: PREFIXE + 'groupe:' + nom(s.titre), t: tMilieu, gx: 0, prof: zF + Z.fleur, fleur: true, sorteGuide: 'groupe',
      titreGuide: s.titre, groupeGuide: s.titre,
      texte: `✿ Le guide de Flora\n${s.titre}\n${s.entrees.map(e => e.titre).join(' · ')}` });
  });
  for (const sp of spicae) { sp.ecrit = true; sp.guide = true; sp.note = sp.texte; sp.fundus = false; sp.tPlantation = sp.t; }
  const liens = liensOk.map(l => ({ a: lienDe(l.de), b: lienDe(l.vers), quand: tFin, de: ancres.get(l.de + '→' + l.vers) || '', vers: '', guide: true }));
  return { spicae, liens, versos, fonctions: spicae.filter(s => s.sorteGuide === 'fonction').length };
}

// ── retirer, remettre ── absent tant qu'on ne l'a pas demandé
export function retire(stock = globalThis.localStorage) {
  try { return JSON.parse(stock.getItem(CLE) || '{}')?.retire !== false; } catch (_) { return true; }
}
export function retirer(oui, stock = globalThis.localStorage) {
  try { stock.setItem(CLE, JSON.stringify({ retire: !!oui, quand: Date.now() })); return true; } catch (_) { return false; }
}
// « retire le guide », « enlève le guide de l'espace » → 'retirer' ; « remets le guide » → 'remettre'
export function demande(texte) {
  const t = String(texte || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  if (!/\bguide\b/.test(t) || t.length > 60) return null;
  if (/\b(retire|retirer|enleve|enlever|ote|oter|cache|cacher|supprime|supprimer)\b/.test(t)) return 'retirer';
  if (/\b(remets|remettre|ramene|ramener|reinstalle|reinstaller|affiche|afficher|rends|rendre)\b/.test(t)) return 'remettre';
  return null;
}

// ── les textes : relus à chaque ouverture ; la dernière copie sert hors ligne ──
async function lireTexte(fichier, cle) {
  try {
    const r = await fetch(new URL(fichier + '?r=' + Date.now().toString(36), import.meta.url));
    if (!r.ok) throw new Error(r.status);
    const t = await r.text();
    try { localStorage.setItem(cle, t); } catch (_) { /* plein */ }
    return t;
  } catch (_) { try { return localStorage.getItem(cle) || ''; } catch (__) { return ''; } }
}
let textes = null;
export function charger() {
  if (!textes) textes = Promise.all([
    lireTexte('manuel.md', 'florilege-manuel'), lireTexte('guide.md', 'florilege-guide'), lireTexte('guide-liens.md', 'florilege-guide-liens'),
  ]).then(([manuel, guide, liensMd]) => ({ manuel, guide, liensMd }));
  return textes;
}
