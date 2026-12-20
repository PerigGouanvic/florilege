// Essai de serie.js : les demandes dites à Flora, la période, les vidéos à réparer (jamais
// une bonne image), l'annonce et le bilan. Vidéos inventées. Usage : node outils/tests/test_serie.mjs
import assert from 'node:assert/strict';
import * as serie from '../../docs/app/serie.js';

// les demandes
for (const t of ['Répare les images de la semaine', 'répare les vidéos de novembre', 'refais toutes les images TikTok du mois',
  'reprends la réparation', 'continue la série', 'répare mes tiktoks du passé récent', 'réparation en série',
  'Répare les tik Tok des deux derniers jours', 'réparer ces tiktok', 'répare l\'image des tik tok d\'hier', 'Peux-tu réparer les TikTok de la semaine ?'])
  assert.ok(serie.estDemande(t), t);
for (const t of ['répare son image', 'change l\'image', 'reprends la visite', 'passé récent', 'range ce que j\'ai posé de TikTok cette semaine'])
  assert.ok(!serie.estDemande(t), t);
assert.ok(serie.estReprise('reprends la réparation'));
assert.ok(!serie.estReprise('répare les images de la semaine'));

// la période
const maintenant = +new Date(2026, 11, 20, 15, 0);   // 20 déc. 2026, 15 h
const J = 86400000;
let p = serie.periodeDe('répare les images', maintenant);
assert.equal(p.nom, 'la dernière semaine');
assert.equal(p.fin - p.debut, 7 * J);
p = serie.periodeDe('répare les vidéos de novembre', maintenant);
assert.equal(p.nom, 'novembre 2026');
assert.equal(p.debut, +new Date(2026, 10, 1));
assert.equal(p.fin, +new Date(2026, 11, 1));
p = serie.periodeDe('répare les vidéos de décembre', +new Date(2027, 0, 5));
assert.equal(p.nom, 'décembre 2026');   // en janvier, « décembre » est celui d'avant
p = serie.periodeDe('les images des 3 derniers jours', maintenant);
assert.equal(p.fin - p.debut, 3 * J);
p = serie.periodeDe('répare les tik tok des deux derniers jours', maintenant);
assert.equal(p.fin - p.debut, 2 * J);
assert.equal(p.nom, 'les 2 derniers jours');
p = serie.periodeDe('répare les images du mois', maintenant);
assert.equal(p.nom, 'le dernier mois');
assert.ok(serie.periodeDe('les images du passé récent', maintenant).recent);
p = serie.periodeDe('répare les images d\'hier', maintenant);
assert.equal(p.fin - p.debut, J);

// les vidéos à réparer
const t = maintenant;
const cartes = [
  { idv: '1', t: t - 1 * J, capturee: false },                        // sans image
  { idv: '2', t: t - 2 * J, capturee: true, refus: true },            // écran de refus
  { idv: '3', t: t - 3 * J, capturee: true, refus: false },           // bonne image : jamais
  { idv: '4', t: t - 30 * J, capturee: false },                       // hors de la période
  { idv: '1', t: t - 5 * J, capturee: false },                        // partagée deux fois : une seule
  { idv: '5', t: t - 4 * J, capturee: true, refus: null },            // illisible : laissée
  { idv: '6', t: t - 0.5 * J, capturee: false, auteur: 'x' },         // la plus récente
  { idv: '7', t: t - 6 * J, capturee: false },                        // a échoué la dernière fois : à la fin
];
const liste = serie.aReparer(cartes, { debut: t - 7 * J, fin: t }, ['7']);
assert.deepEqual(liste.map(v => v.id), ['6', '1', '2', '7']);
assert.equal(liste.find(v => v.id === '2').sorte, 'refus');
assert.equal(liste[0].auteur, 'x');
assert.deepEqual(serie.compte(liste), { sans: 3, refus: 1 });

// l'annonce et le bilan
assert.match(serie.annonce(liste, 'la dernière semaine'), /4 vidéos à réparer \(3 sans image, 1 avec l'écran de refus/);
assert.match(serie.annonce([], 'hier'), /rien à réparer/);
const beaucoup = Array.from({ length: 40 }, (_, k) => ({ id: String(k), sorte: 'sans' }));
assert.match(serie.annonce(beaucoup, 'novembre'), new RegExp(`J'en fais ${serie.LOT} maintenant`));
let b = serie.bilan({ faites: ['1', '2'], echecs: ['3'], arret: 'l\'écran de refus de TikTok', refus: true }, 5);
assert.match(b, /2 images réparées, 1 sans succès/);
assert.match(b, /arrêté net/);
assert.doesNotMatch(b, /Il en reste/);   // après un refus, on ne propose pas la suite
b = serie.bilan({ faites: ['1'], echecs: [], arret: null }, 4);
assert.match(b, /Il en reste 4/);
assert.match(serie.bilan({ faites: [], arret: 'toi' }), /à ta demande/);

// la série guidée dans TikTok
const g = serie.annonceTikTok([{ id: '1', sorte: 'sans' }, { id: '2', sorte: 'refus' }], 'la semaine');
assert.match(g, /application TikTok/);
assert.match(g, /Effacer l'affichage/);
assert.match(g, /Deux touchers : passer/);
assert.match(serie.bilan({ faites: ['1'], echecs: ['2', '3'] }, 0, { guidee: true }), /1 image réparée, 2 passées\./);

// l'état gardé
const m = new Map();
const magasin = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
assert.deepEqual(serie.lireEtat(magasin), { echecs: [] });
serie.ecrireEtat({ echecs: ['1', '1', '2'], periode: { nom: 'x' } }, magasin);
assert.deepEqual(serie.lireEtat(magasin).echecs, ['1', '2']);

console.log('serie : tout va bien');
