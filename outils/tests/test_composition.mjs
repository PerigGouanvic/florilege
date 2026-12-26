// La mise en page commune des cartes écrites (composition.js), avec une mesure inventée :
// chaque lettre fait un demi-em, l'espace un quart.
import assert from 'node:assert/strict';
import { lireBlocs } from '../../docs/app/texte-riche.js';
import { preparer, placer, composer } from '../../docs/app/composition.js';

const mesurer = t => Array.from(t).reduce((l, c) => l + (c === ' ' ? 0.25 : 0.5), 0);
const poser = (md, large, o) => placer(preparer(lireBlocs(md), mesurer, o), large, mesurer);
const textes = p => p.lignes.map(l => l.bouts.map(b => b.t).join(l.bouts.length > 1 ? '|' : ''));

// les paragraphes et les lignes restent ce qu'ils sont ; un paragraphe a sa marge
let p = poser('Un\ndeux\n\ntrois', 20);
assert.deepEqual(textes(p), ['Un', 'deux', 'trois']);
assert.equal(+(p.lignes[1].y - p.lignes[0].y).toFixed(3), 1.3);
assert.equal(+(p.lignes[2].y - p.lignes[1].y).toFixed(3), 1.85);
assert.equal(+p.hauteur.toFixed(3), +(3 * 1.3 + 0.55).toFixed(3), 'pas de marge sous le dernier');

// le gras, l'italique, le lien gardent leur style et se suivent sur la ligne
p = poser('**Claude** · *(titre)* https://a.bc/d', 40);
assert.deepEqual(p.lignes[0].bouts.map(b => [b.t, !!b.style.gras, !!b.style.italique, !!b.style.lien]),
  [['Claude', true, false, false], ['·', false, false, false], ['(titre)', false, true, false], ['https://a.bc/d', false, false, true]]);
assert.equal(p.lignes[0].bouts[1].x, 3.25, 'après « Claude » et une espace');

// un mot trop long pour la ligne qui reste passe à la suivante ; trop long pour une ligne, il se coupe
assert.deepEqual(textes(poser('aaaa bbbb cccc', 5)), ['aaaa bbbb', 'cccc']);
assert.deepEqual(textes(poser('ab https://exemple.org', 5)), ['ab', 'https://ex', 'emple.org']);
assert.ok(poser('x'.repeat(100), 5).lignes.every(l => l.fin <= 5.01), 'rien ne dépasse');
// un trait d'union coupe, un signe moins jamais ; une espace insécable tient
assert.deepEqual(textes(poser('le pré-traduit', 4)), ['le pré-', 'traduit']);
assert.deepEqual(textes(poser('mot 10\u00a0h\u00a045', 4)), ['mot', '10\u00a0h\u00a045']);

// une liste : en retrait, avec sa marque, seulement à la première ligne d'un point
p = poser('- aaaa bbbb\n- c', 4);
assert.deepEqual(p.lignes.map(l => l.marque), ['•', '', '•']);
assert.ok(p.lignes.every(l => l.x === 1.3));
assert.deepEqual(poser('3. a\n4. b', 9).lignes.map(l => l.marque), ['3.', '4.']);
assert.equal(poser('> dit\n> cela', 9).barres.length, 1);
assert.equal(poser('a\n\n---\n\nb', 9).traits.length, 1);

// la taille : la plus grande si le texte tient, plus petite sinon, jamais sous le plancher
const cadre = { max: 0.085, min: 0.035 }, taille = md => composer(preparer(lireBlocs(md), mesurer), 0.82, 1.5, cadre, mesurer);
assert.equal(taille('court').k, 0.085);
const moyen = taille('mot '.repeat(200));
assert.ok(moyen.tient && moyen.k < 0.085 && moyen.k > 0.035 && moyen.hauteur * moyen.k <= 1.5, moyen.k);
assert.ok(moyen.hauteur * moyen.k > 1.5 * 0.85, 'la place est bien remplie');
const long = taille('mot '.repeat(5000));
assert.equal(long.k, 0.035); assert.equal(long.tient, false);
assert.ok(long.lignes.length < 60, 'on ne pose pas ce qui dépasse');
console.log('composition : bon');
