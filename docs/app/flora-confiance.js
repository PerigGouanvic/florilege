// La confiance (Perig, 25 déc. 2026 : « l'agentivité aussi »). Flora propose, la personne
// dispose : c'est la règle, et elle ne change pas. Mais son accord peut valoir pour la suite :
// « fais-le toujours sans demander », donné geste par geste, repris d'un mot.
//
// Flora ne le demande que pour ce qui se défait (DEFAISABLES, flora-catalogue.js), après
// CONFIANCE_DES accords d'affilée sans un refus, et une fois : si c'est non, elle ne redemande
// pas avant longtemps. Rien ne s'efface, ne s'écrit ni ne s'ouvre jamais sans accord.
// Essai : outils/tests/test_flora_confiance.mjs.

import { DEFAISABLES } from './flora-catalogue.js?v=20261226-2';

export const CLE = 'florilege-flora-confiance-v1';   // { gestes: { nom: { suite, libre?, refuse? } } }
export const CONFIANCE_DES = 6, REDEMANDER = 60 * 864e5;

export function lire(stock = globalThis.localStorage) {
  try { const c = JSON.parse(stock.getItem(CLE) || 'null'); if (c && c.gestes) return c; } catch (_) { /* neuve */ }
  return { gestes: {} };
}
export function garder(c, stock = globalThis.localStorage) { try { stock.setItem(CLE, JSON.stringify(c)); return true; } catch (_) { return false; } }
const avec = (c, nom, plus) => ({ ...c, gestes: { ...c.gestes, [nom]: { suite: 0, ...c.gestes[nom], ...plus } } });
export const pourra = nom => DEFAISABLES.has(nom);

// Peut-elle le faire sans demander ? (enchainer : seulement si chacun des gestes le peut)
export function libre(c, action) {
  if (action.action === 'enchainer') return action.args.etapes.every(e => libre(c, e));
  return pourra(action.action) && !!c.gestes[action.action]?.libre;
}
export function noter(c, nom, oui) { return avec(c, nom, { suite: oui ? (c.gestes[nom]?.suite || 0) + 1 : 0 }); }
// Est-ce le moment de le lui proposer ?
export function aProposer(c, nom, maintenant = Date.now()) {
  const g = c.gestes[nom];
  return pourra(nom) && !!g && !g.libre && g.suite >= CONFIANCE_DES && !(g.refuse && maintenant - g.refuse < REDEMANDER);
}
export const donner = (c, nom) => pourra(nom) ? avec(c, nom, { libre: true, refuse: undefined }) : c;
export const refuser = (c, nom, maintenant = Date.now()) => avec(c, nom, { libre: false, refuse: maintenant, suite: 0 });
export const reprendre = (c, nom = null) => nom ? avec(c, nom, { libre: false, suite: 0 }) : { gestes: Object.fromEntries(Object.entries(c.gestes).map(([n, g]) => [n, { ...g, libre: false, suite: 0 }])) };
export const libres = c => Object.keys(c.gestes).filter(n => c.gestes[n].libre && pourra(n));

// le geste, dit à la personne : « te faire voir une période »
export const EN_MOTS = {
  voler: 't\'emmener à une carte', cadrer: 'te montrer une période', allerAuPresent: 'te descendre au présent', revenir: 'te ramener où tu étais', montrer: 'entourer des cartes',
  rassembler: 'faire venir des cartes près de toi', disperser: 'les renvoyer à leur place', plier: 'plier le temps', deplier: 'le déplier', avancer: 'faire avancer une carte', reculer: 'faire reculer une carte',
  selectionner: 'entourer ce qui est relié', bouquet: 'remplir ton bouquet',
};
