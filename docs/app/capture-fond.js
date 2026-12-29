// Lier dès la capture, en arrière-plan (Perig, 20 déc. : le dialogue ouvert par-dessus TikTok
// « a complètement paralysé l'utilisation de TikTok »). Une vidéo gardée par la pastille
// (GardeTikTok.java) : l'application charge capture.html dans une page invisible (Comparaison.java),
// qui la compare aux captures de la même série et rend, s'il y en a une, une phrase courte ; la
// pastille la dit dans une petite bulle à côté d'elle, sans rien bloquer. La toucher ouvre le fil
// avec les choix (flora.js, montrerCapture). Ces fonctions servent aussi au fil, après un mot au verso.

import * as capture from './capture-liens.js?v=4';
import { vectoriserPaquet, normaliserA, DIM, magasinTelephone, ErreurVecteurs } from './vecteurs.js?v=20261205-2000';
import { adresseOembed, depuisOembed, garderLegende, lireLegendes } from './legendes.js?v=20261229-11';
import { empreinte } from './vecteurs-elements.js?v=20261209-7';
import { lire as lireLiens } from './liens.js?v=20261217-1';
import { CLES } from './flora-contrat.js';

const lireEcrits = () => { try { const l = JSON.parse(localStorage.getItem('florilege-ecrits-v1') || '[]'); return Array.isArray(l) ? l : []; } catch (_) { return []; } };

// la légende de la vidéo (oEmbed, 5 s) ; gardée comme celles de la page (legendes.js)
export async function legendeDe(c) {
  const deja = lireLegendes()[c.idv];
  if (deja?.legende) return deja.legende;
  try {
    const ctl = new AbortController(), minuteur = setTimeout(() => ctl.abort(), 5000);
    const r = await fetch(adresseOembed(c.idv, c.auteur), { signal: ctl.signal });
    clearTimeout(minuteur);
    const l = r.ok ? depuisOembed(await r.json()) : null;
    if (l) { garderLegende(c.idv, { ...l, source: 'oembed' }); return l.legende; }
  } catch (_) { /* hors ligne, ou TikTok ne dit rien : le texte lu à l'écran suffira */ }
  return '';
}

// la comparaison d'une capture, avec la clé et le modèle des conversations
export async function comparerIci(idv) {
  let cle = '';
  try { cle = localStorage.getItem(CLES.cleIA) || ''; } catch (_) { /* rien */ }
  if (!cle) throw new ErreurVecteurs('Pour la comparer aux précédentes, il me faut la clé OpenRouter (⋯ › Outils).');
  const meta = await magasinTelephone().meta().catch(() => null);
  if (!meta?.modele) throw new ErreurVecteurs('Pour la comparer aux précédentes, il faut d\'abord vectoriser tes conversations (⋯ › Outils).');
  const vectoriser = async textes => {
    const res = [];
    for (let i = 0; i < textes.length; i += 50) {
      const { vecteurs } = await vectoriserPaquet({ cle, modele: meta.modele, textes: textes.slice(i, i + 50), fetch: globalThis.fetch.bind(globalThis) });
      res.push(...vecteurs.map(v => normaliserA(v, DIM)));
    }
    return res;
  };
  return capture.comparer({ idv, vectoriser, legende: legendeDe, ecrits: lireEcrits(), empreinte });
}

// le lien d'une carte → le numéro de sa vidéo (vidéo de l'export, ou vidéo partagée : un écrit)
export function idDeCarte() {
  const parEcrit = new Map();
  for (const e of lireEcrits()) if (e?.idv) parEcrit.set('ecrit:' + e.t + (e.n ? '-' + e.n : ''), String(e.idv));
  return cle => (String(cle).match(/\/video\/(\d+)/) || [])[1] || parEcrit.get(cle) || null;
}
// la phrase entière d'une proposition (la carte du fil)
export function phraseDe(p) {
  const autre = capture.lireCaptures().find(c => c.idv === p.vers);
  const n = capture.tailleMaillage(p.vers, lireLiens(), capture.lireLiensAttente(), idDeCarte());
  return capture.phrase(p, autre, n);
}
// la phrase courte, dans la petite bulle à côté de la pastille
export function court(p) {
  const autre = capture.lireCaptures().find(c => c.idv === p.vers);
  const quand = capture.ilYa(autre?.t ?? Date.now());
  if (p.par === 'auteur') return `Du même auteur que celle gardée ${quand}. Touche pour voir.`;
  return `Semblable ${p.par === 'mot' ? 'par ton mot ' : ''}à ${autre?.auteur ? '@' + autre.auteur : 'une vidéo'}, gardée ${quand}. Touche pour voir.`;
}

// capture.html : la page invisible
export async function lancer(pont = window.FloraFond) {
  let g = null;
  try { g = JSON.parse(pont?.garde?.() || 'null'); } catch (_) { g = null; }
  if (!g?.idv) { pont?.fini?.(); return; }
  const idv = String(g.idv);
  capture.noterCapture({ idv, t: g.t || Date.now(), auteur: g.auteur || '', ecran: g.ecran || '' });
  try {
    const ps = await comparerIci(idv);
    if (ps.length) pont?.dire?.(court(ps[0]) + (ps.length > 1 ? ` (et ${ps.length - 1} autre${ps.length > 2 ? 's' : ''})` : ''), idv);
  } catch (e) {
    pont?.dire?.(String(e?.message || e).slice(0, 160), idv);
  }
  pont?.fini?.();
}
