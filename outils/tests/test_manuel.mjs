// node outils/tests/test_manuel.mjs
// Le manuel (docs/app/manuel.md) se lit en groupes et en fonctions, chacune avec
// une couleur connue, des instructions et son état.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lireManuel, COULEURS } from '../../docs/app/manuel.js';

// un petit manuel inventé
const m = lireManuel(`# Manuel

Intro.

- 🟢 **vert** : marche

## Voir

### 🟢 Glisser
Un doigt.

*État : en usage.*

### 🔴 Regarder
En pause.

## Garder
### ⚪ Sans couleur connue
Texte.
`);
assert.equal(m.titre, 'Manuel');
assert.equal(m.intro, 'Intro.\n\n- 🟢 **vert** : marche');
assert.deepEqual(m.sections.map(s => s.titre), ['Voir', 'Garder']);
assert.deepEqual(m.sections[0].entrees.map(e => [e.couleur, e.titre]), [['vert', 'Glisser'], ['rouge', 'Regarder']]);
assert.equal(m.sections[0].entrees[0].corps, 'Un doigt.\n\n*État : en usage.*');
assert.deepEqual(m.sections[1].entrees.map(e => [e.couleur, e.titre]), [[null, '⚪ Sans couleur connue']]);

// le vrai manuel : chaque fonction a une couleur, des instructions et son état ; titres uniques
const vrai = lireManuel(readFileSync(new URL('../../docs/app/manuel.md', import.meta.url), 'utf8'));
const entrees = vrai.sections.flatMap(s => s.entrees);
assert.ok(vrai.sections.length >= 5 && entrees.length >= 30, entrees.length);
for (const e of entrees) {
  assert.ok(Object.values(COULEURS).includes(e.couleur), `couleur de « ${e.titre} »`);
  assert.match(e.corps, /\*État : [^*]+\*\s*$/, `état de « ${e.titre} »`);
  assert.ok(e.corps.replace(/\*État : [^*]+\*/, '').trim().length > 20, `instructions de « ${e.titre} »`);
}
assert.equal(new Set(entrees.map(e => e.titre)).size, entrees.length, 'titres uniques');
// rien de privé dans un dépôt public : ni adresse de machine, ni courriel
assert.doesNotMatch(readFileSync(new URL('../../docs/app/manuel.md', import.meta.url), 'utf8'), /\/home\/|@[\w-]+\.\w+|100\.\d+\.\d+\.\d+/);

const n = c => entrees.filter(e => e.couleur === c).length;
console.log(`manuel : ok (${entrees.length} fonctions : 🟢 ${n('vert')}, 🟡 ${n('jaune')}, 🟠 ${n('orange')}, 🔴 ${n('rouge')})`);
