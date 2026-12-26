// Les veilles : ce que Flora guette pour la personne, une fois Florilège ouvert.
//
//   un sujet     « dis-moi quand je reparle du piano » : dès que des cartes plus récentes en
//                parlent, elle le dépose dans ses nouvelles, avec la dernière fois d'avant ;
//   un rythme    « chaque dimanche, fais-moi un bilan » : quand le temps est venu, elle propose
//                de lancer le travail (une mission, flora-mission.js) ; elle ne le fait pas seule.
//
// Une veille n'interrompt jamais : tout va dans « Les nouvelles de Flora » (Perig, 14 déc. : « ce
// que personne n'a demandé sort du fil »), une fois par ESPACE au plus. Et l'élan, endormi
// d'origine (flora-pieces.js) : une rencontre par jour entre une carte récente et une ancienne.
//
// Logique seule ; essai : outils/tests/test_flora_veilles.mjs.

import { RECETTES } from './flora-recettes.js?v=1';
import { racines, plat } from './flora-apprend.js?v=2';
import { jour, court } from './flora-consigne.js?v=20261226-1';

export const CLE = 'florilege-flora-veilles-v1';   // { veilles: [{ id, sujet?, rythme?, recette?, quand, vu, derniere? }], elan? }
export const VEILLES_MAX = 20, ESPACE = 12 * 3600e3, ELAN_ESPACE = 20 * 3600e3;
const J = 864e5, RYTHMES = { semaine: 7 * J, mois: 30 * J };

export function lire(stock = globalThis.localStorage) {
  try { const v = JSON.parse(stock.getItem(CLE) || 'null'); if (Array.isArray(v?.veilles)) return v; } catch (_) { /* aucune */ }
  return { veilles: [] };
}
export const garder = (v, stock = globalThis.localStorage) => { try { stock.setItem(CLE, JSON.stringify(v)); return true; } catch (_) { return false; } };

export function ajouterVeille(args, { stock = globalThis.localStorage, maintenant = Date.now() } = {}) {
  const v = lire(stock), meme = x => plat(x.sujet) === plat(args.sujet) && x.rythme === args.rythme && x.recette === args.recette;
  if (v.veilles.some(meme)) return { ok: true, message: 'Je le guettais déjà.' };
  if (v.veilles.length >= VEILLES_MAX) return { ok: false, message: 'je guette déjà vingt choses ; dis « mes veilles » pour en retirer' };
  const n = { id: 'v' + maintenant.toString(36) + v.veilles.length, ...args, quand: maintenant, vu: maintenant };
  return garder({ ...v, veilles: [...v.veilles, n] }, stock)
    ? { ok: true, message: args.rythme ? `Je te le proposerai dans mes nouvelles, une fois par ${args.rythme}.` : 'Je te le dirai dans mes nouvelles. « Mes veilles » te les montre toutes.' }
    : { ok: false, message: 'plus de place dans le téléphone' };
}
export function retirer(id, stock = globalThis.localStorage) { const v = lire(stock); return garder({ ...v, veilles: v.veilles.filter(x => x.id !== id) }, stock); }
// ce que fait une veille, en une ligne
export const enMots = v => v.rythme ? `Chaque ${v.rythme} : ${RECETTES[v.recette]?.nom || 'un bilan'}${v.sujet ? ` sur « ${v.sujet} »` : ''}` : `Quand tu reparles de « ${v.sujet} »`;

// Une carte parle-t-elle du sujet ? Tous ses mots, au singulier comme au pluriel, accents compris.
export function parleDe(c, sujet) {
  const w = racines(sujet);
  if (!w.length) return false;
  const mots = new Set(racines([c.titre, c.verso, c.texte].filter(Boolean).join(' ')));
  return w.every(x => mots.has(x));
}

// À l'ouverture : ce qui est arrivé depuis la dernière fois → [{ cle, veille, texte, cartes, choix }]
// et les veilles mises à jour. scene.depuis(t), scene.chercher(mots).
export function verifier(scene, { stock = globalThis.localStorage, maintenant = Date.now() } = {}) {
  const v = lire(stock), nouvelles = [];
  if (!v.veilles.length || !scene) return nouvelles;
  const veilles = v.veilles.map(x => {
    if (x.rythme) {
      if (maintenant - (x.derniere || x.quand) < RYTHMES[x.rythme]) return x;
      const fin = maintenant, debut = maintenant - RYTHMES[x.rythme];
      nouvelles.push({ cle: 'veille:' + x.id, veille: x, cartes: [], mission: { recette: x.recette || 'bilan', ...(x.sujet ? { sujet: x.sujet } : {}), debut, fin },
        texte: `${x.rythme === 'semaine' ? 'Une semaine a passé' : 'Un mois a passé'}. Je te prépare ${RECETTES[x.recette]?.nom || 'un bilan'}${x.sujet ? ` sur « ${x.sujet} »` : ''} ?`, choix: [['mission', 'Le faire'], ['plus-tard', 'Pas cette fois'], ['arreter', 'Ne plus le proposer']] });
      return { ...x, derniere: maintenant };
    }
    if (x.derniere && maintenant - x.derniere < ESPACE) return x;
    const neuves = (scene.depuis?.(x.vu) || []).filter(c => c.t > x.vu - J && parleDe(c, x.sujet));
    if (!neuves.length) return x;   // vu reste : une carte arrivée plus tard d'un import se verra
    const ids = new Set(neuves.map(c => c.id));
    let avant = null;
    try { avant = (scene.chercher?.(x.sujet) || []).filter(c => !ids.has(c.id) && c.t < neuves[0].t).sort((a, b) => b.t - a.t)[0] || null; } catch (_) { /* rien */ }
    const quoi = neuves.slice(-3).map(c => `« ${court(c.titre, 50)} » (${jour(c.t)})`).join(', ');
    nouvelles.push({ cle: 'veille:' + x.id, veille: x, cartes: [...(avant ? [avant.id] : []), ...neuves.slice(-6).map(c => c.id)],
      texte: `Tu as reparlé de « ${x.sujet} » : ${quoi}.${avant ? ` La fois d'avant, c'était « ${court(avant.titre, 50)} », le ${jour(avant.t)}.` : ''}`,
      choix: [['voir', neuves.length + (avant ? 1 : 0) > 1 ? 'Les faire venir' : 'Aller voir'], ['arreter', 'Ne plus guetter']] });
    return { ...x, vu: maintenant, derniere: maintenant };
  });
  if (nouvelles.length) garder({ ...v, veilles }, stock);
  return nouvelles;
}

// L'élan : la carte récente dont une ancienne (plus de 90 jours) parle le mieux, par le sens.
// Sans le sens, rien : les mots seuls rapprochent trop de choses qui n'ont rien à voir.
export async function elan(scene, { stock = globalThis.localStorage, maintenant = Date.now() } = {}) {
  const v = lire(stock);
  if (!scene?.depuis || !scene.echos || maintenant - (v.elan || 0) < ELAN_ESPACE) return null;
  const deja = new Set(v.rencontres || []);
  for (const c of scene.depuis(maintenant - 2 * J).reverse().slice(0, 6)) {
    if (/agenda/.test(c.type || '') || deja.has(c.id)) continue;
    let r = null;
    try { r = await scene.echos({ id: c.id }); } catch (_) { /* rien */ }
    if (!r?.parLeSens) return null;
    const vieille = r.echos.filter(e => c.t - e.t > 90 * J).sort((a, b) => a.t - b.t)[0];
    if (!vieille) continue;
    garder({ ...v, elan: maintenant, rencontres: [...deja, c.id].slice(-60) }, stock);
    return { cle: 'elan', cartes: [vieille.id, c.id], texte: `« ${court(c.titre, 60)} », que tu viens de poser, m'a fait penser à « ${court(vieille.titre, 60)} », du ${jour(vieille.t)}.`, choix: [['voir', 'Les voir ensemble'], ['non', 'Rien à voir']] };
  }
  return null;
}
