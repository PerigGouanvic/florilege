// node outils/tests/test_guide.mjs
// Le guide de Flora (docs/app/guide.md) : une fiche par fonction du manuel, dans
// les mêmes groupes et le même ordre, dite par Flora ; sa recherche, ce qu'elle
// donne à l'IA, le bilan des essais.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lireManuel } from '../../docs/app/manuel.js';
import { assembler, chercher, pourIA, bilan, empreinte } from '../../docs/app/guide.js';

const lu = nom => readFileSync(new URL('../../docs/app/' + nom, import.meta.url), 'utf8');
const guideMd = lu('guide.md'), manuelMd = lu('manuel.md');

// le lecteur du manuel lit aussi les titres sans couleur, d'un seul mot, et ignore les commentaires
const p = lireManuel('# G\n\nBonjour.\n<!-- note\nde travail -->\n\n## A\n\n### Mesures\nUn.\n\n### 🟢 Glisser vite\nDeux.\n');
assert.equal(p.intro, 'Bonjour.');
assert.deepEqual(p.sections[0].entrees.map(e => [e.couleur, e.titre, e.corps]), [[null, 'Mesures', 'Un.'], ['vert', 'Glisser vite', 'Deux.']]);

// le vrai guide : les mêmes groupes et les mêmes fonctions que le manuel, dans le même ordre
const g = lireManuel(guideMd), m = lireManuel(manuelMd);
assert.deepEqual(g.sections.map(s => s.titre), m.sections.map(s => s.titre), 'les mêmes groupes');
for (const [k, s] of m.sections.entries()) {
  const titres = s.entrees.map(e => e.titre), aGuide = g.sections[k].entrees.map(e => e.titre);
  const manque = titres.filter(t => !aGuide.includes(t)), deTrop = aGuide.filter(t => !titres.includes(t));
  assert.deepEqual([manque, deTrop], [[], []], `« ${s.titre} » : fiches manquantes au guide, ou en trop`);
  assert.deepEqual(aGuide, titres, `« ${s.titre} » : le même ordre`);
}
for (const e of g.sections.flatMap(s => s.entrees)) {
  assert.equal(e.couleur, null, `« ${e.titre} » : pas de couleur dans le guide (elle vient du manuel)`);
  assert.ok(e.corps.length > 40 && e.corps.length < 800, `« ${e.titre} » : une fiche courte (${e.corps.length})`);
  assert.doesNotMatch(e.corps, /\*État|Perig|séance|\b(?:fait|faite|essayé) le \d/, `« ${e.titre} » : la voix de Flora, pas le journal du développement`);
}
assert.match(g.intro, /^Bonjour, je suis Flora\./);
assert.doesNotMatch(g.intro, /<!--/);
// rien de privé dans un dépôt public
assert.doesNotMatch(guideMd, /\/home\/|@[\w-]+\.\w+|100\.\d+\.\d+\.\d+/);

// assemblé : la couleur vient du manuel ; l'empreinte change avec le texte
const a = assembler(guideMd, manuelMd);
assert.equal(a.fiches.length, m.sections.flatMap(s => s.entrees).length);
assert.equal(a.fiches.find(f => f.titre === 'Glisser et pincer').couleur, 'vert');
assert.equal(a.fiches.find(f => f.titre === 'Flora regarde une vidéo').couleur, 'rouge');
assert.ok(a.fiches.every(f => f.couleur), 'chaque fiche a sa couleur');
assert.notEqual(empreinte('a'), empreinte('b'));

// chercher : par les mots, le titre d'abord
const premier = q => (chercher(a, q, 1)[0] || {}).titre;
assert.equal(premier('Comment je plie le temps ?'), 'Plier le temps à la main');
assert.equal(premier('comment partager une page vers Florilège ?'), 'Partager vers Florilège');
assert.equal(premier('Où est la sauvegarde ?'), 'La sauvegarde');
assert.equal(premier('je voudrais réparer une image TikTok'), 'Réparer l\'image d\'une vidéo');
assert.deepEqual(chercher(a, 'bonjour toi'), []);

// pour l'IA : les sujets, ou les fiches qui touchent la question
const tout = pourIA(a, '');
assert.match(tout.pourIA, /^guide : ce que tu sais faire, par groupes/);
assert.match(tout.pourIA, /- Lire : S'approcher d'une carte ; /);
const pli = pourIA(a, 'plier le temps');
assert.match(pli.pourIA, /### Plier le temps à la main \(C'est tout neuf\.\)\nPour rapprocher deux moments/);
assert.match(pli.note, /Je relis mon guide : « Plier le temps à la main »/);
assert.match(pourIA(a, 'zzzz').pourIA, /aucune fiche ne correspond/);

// le bilan des essais : ✓ ½ ✗ dans l'ordre, puis ce qui est remis à plus tard
const res = { 'Le relief': { r: 'oui' }, 'De dos': { r: 'partie', mot: 'désoriente' }, 'Chercher': { r: 'non', mot: 'rien' }, 'Debout': { r: 'tard' } };
const b = bilan(a, { res }, Date.UTC(2026, 11, 11, 15)).split('\n');
assert.match(b[0], /^Essais du guide \(11 décembre/);
assert.deepEqual(b.slice(1), ['✓ Le relief', '½ De dos : désoriente', '✗ Chercher : rien', 'Plus tard : Debout']);

// les mises en scène de la visite : guide.js connaît les titres de visite-scenes.js, chacun est une fiche
const titresGuide = [...lu('guide.js').match(/TITRES_SCENES = new Set\((\[[^\]]*\])\)/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]).sort();
const titresScenes = [...lu('visite-scenes.js').matchAll(/^  '([^']+)': \{/gm)].map(m => m[1]).sort();
assert.deepEqual(titresGuide, titresScenes, 'guide.js et visite-scenes.js : les mêmes scènes');
for (const t of titresScenes) assert.ok(a.fiches.some(f => f.titre === t), `la scène « ${t} » a sa fiche`);

console.log(`guide : ok (${a.fiches.length} fiches, une par fonction du manuel)`);
