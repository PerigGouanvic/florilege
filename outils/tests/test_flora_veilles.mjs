// node outils/tests/test_flora_veilles.mjs
// Ce que Flora guette, et ce qu'on lui laisse faire sans demander : des données inventées.
process.env.TZ = 'America/Toronto';
import assert from 'node:assert/strict';
const V = await import('../../docs/app/flora-veilles.js');
const C = await import('../../docs/app/flora-confiance.js');
const magasin = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
const T = s => new Date(s).getTime(), J = 864e5;

const CARTES = [];
const scene = { depuis: t => CARTES.filter(c => c.t > t), chercher: m => CARTES.filter(c => c.titre.toLowerCase().includes(m)), echos: async ({ id }) => ({ parLeSens: true, echos: CARTES.filter(c => c.id !== id && c.titre.includes('ruche')) }) };
const poser = (id, j, titre) => CARTES.push({ id, t: T(j), titre, type: 'note' });

{ // un sujet : une nouvelle quand il revient, avec la fois d'avant ; pas deux fois
  const stock = magasin(), t0 = T('2026-12-01T10:00');
  poser('a', '2025-05-01T10:00', 'Les ruches du voisin');
  assert.equal(V.ajouterVeille({ sujet: 'ruche' }, { stock, maintenant: t0 }).ok, true);
  assert.match(V.ajouterVeille({ sujet: 'Ruche' }, { stock, maintenant: t0 }).message, /déjà/);
  assert.equal(V.verifier(scene, { stock, maintenant: t0 + J }).length, 0, 'rien de neuf');
  poser('b', '2026-12-03T09:00', 'Repeindre la ruche'); poser('c', '2026-12-03T10:00', 'Peindre le salon');
  const [n] = V.verifier(scene, { stock, maintenant: T('2026-12-03T18:00') });
  assert.match(n.texte, /Repeindre la ruche/); assert.match(n.texte, /La fois d'avant.*Les ruches du voisin/); assert.deepEqual(n.cartes, ['a', 'b']);
  assert.equal(V.verifier(scene, { stock, maintenant: T('2026-12-03T19:00') }).length, 0, 'une fois suffit');
  poser('d', '2026-12-05T09:00', 'Ruche : commander des cadres');
  assert.equal(V.verifier(scene, { stock, maintenant: T('2026-12-05T18:00') }).length, 1);
}
{ // un rythme : proposé, jamais fait seul
  const stock = magasin(), t0 = T('2026-12-01T10:00');
  V.ajouterVeille({ rythme: 'semaine', recette: 'bilan' }, { stock, maintenant: t0 });
  assert.equal(V.verifier(scene, { stock, maintenant: t0 + 6 * J }).length, 0);
  const [n] = V.verifier(scene, { stock, maintenant: t0 + 7 * J });
  assert.deepEqual([n.mission.recette, n.mission.fin - n.mission.debut], ['bilan', 7 * J]);
  assert.equal(n.choix.some(([c]) => c === 'arreter'), true);
  assert.equal(V.verifier(scene, { stock, maintenant: t0 + 8 * J }).length, 0);
  assert.equal(V.enMots(V.lire(stock).veilles[0]), 'Chaque semaine : un bilan');
  V.retirer(V.lire(stock).veilles[0].id, stock); assert.equal(V.lire(stock).veilles.length, 0);
}
{ // tous les mots du sujet, au pluriel aussi ; pas un seul
  assert.equal(V.parleDe({ titre: 'Les cuisines du voisin' }, 'cuisine du chalet'), false);
  assert.equal(V.parleDe({ titre: 'Les cuisines du chalet' }, 'cuisine du chalet'), true);
}
{ // l'élan : une rencontre par jour, jamais la même, et rien sans le sens
  const stock = magasin(), t = T('2026-12-05T18:00');
  const e = await V.elan(scene, { stock, maintenant: t });
  assert.equal(e.cartes[0], 'a'); assert.equal(await V.elan(scene, { stock, maintenant: t + 3600e3 }), null);
  assert.equal(await V.elan({ ...scene, echos: async () => ({ parLeSens: false, echos: CARTES }) }, { stock: magasin(), maintenant: t }), null);
}
{ // la confiance : six oui d'affilée, seulement ce qui se défait, et cela se reprend
  let c = C.lire(magasin());
  for (let k = 0; k < C.CONFIANCE_DES; k++) { assert.equal(C.aProposer(c, 'voler'), false); c = C.noter(c, 'voler', true); }
  assert.equal(C.aProposer(c, 'voler'), true); assert.equal(C.libre(c, { action: 'voler', args: {} }), false, 'proposer n\'est pas l\'accord');
  const non = C.refuser(c, 'voler', 1000); assert.equal(C.aProposer(C.noter(non, 'voler', true), 'voler', 2000), false);
  const oui = C.donner(c, 'voler'); assert.equal(C.libre(oui, { action: 'voler', args: {} }), true);
  assert.equal(C.libre(oui, { action: 'enchainer', args: { etapes: [{ action: 'voler' }, { action: 'effacer' }] } }), false, 'un seul geste interdit bloque la suite');
  for (const g of ['effacer', 'poserFleur', 'ouvrir', 'ranger', 'relier', 'mission']) { assert.equal(C.pourra(g), false, g); assert.equal(C.libre(C.donner(oui, g), { action: g, args: {} }), false, g); }
  assert.equal(C.libre(C.reprendre(oui, 'voler'), { action: 'voler', args: {} }), false); assert.deepEqual(C.libres(C.reprendre(oui)), []);
  assert.equal(C.noter(c, 'voler', false).gestes.voler.suite, 0, 'un refus remet à zéro');
  const { DEFAISABLES } = await import('../../docs/app/flora-catalogue.js'); for (const g of DEFAISABLES) assert.ok(C.EN_MOTS[g], `« ${g} » n'a pas de mots`);
}
console.log('flora-veilles et flora-confiance : tout passe');
