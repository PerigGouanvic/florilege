// node outils/tests/test_relief.mjs
// Le relief : le passage coupé en fragments contigus (phrases, puis
// propositions), les fragments proches du meilleur gardés, les voisins réunis.
import assert from 'node:assert/strict';
import { fragments, choisir, reunir, texteDuPassage, reliefs } from '../../docs/app/relief.js';
import { DIM } from '../../docs/app/vecteurs.js';

const texte = "Saturne en maison IV parle des fondations. Elle touche la famille, les racines, et ce qu'on a reçu sans le choisir ; on la vit souvent comme un poids qui oblige à bâtir lentement sa propre maison intérieure. Ok. Le reste du thème est plus léger.";
const f = fragments(texte);
// contigus, dans l'ordre, couvrant tout ce qui compte
for (let k = 1; k < f.length; k++) assert.equal(f[k].debut, f[k - 1].fin, 'contigus');
assert.equal(f[0].debut, 0); assert.equal(f[f.length - 1].fin, texte.length);
const morceaux = f.map(x => texte.slice(x.debut, x.fin).trim());
assert.ok(morceaux[0].startsWith('Saturne en maison IV'), morceaux[0]);
// la longue phrase est coupée en propositions ; « Ok. » (trop court) a rejoint son voisin
assert.ok(morceaux.some(m => m.startsWith('les racines')) || morceaux.some(m => m.includes('les racines,')), morceaux.join(' | '));
assert.ok(!morceaux.includes('Ok.'), 'le fragment trop court a rejoint un voisin');
assert.ok(f.length >= 4, 'plusieurs fragments : ' + f.length);

// choisir : proches du meilleur
assert.deepEqual(choisir([0.30, 0.62, 0.60, 0.40, 0.58]), [1, 2, 4]);
assert.deepEqual(choisir([]), []);
// réunir : 1 et 2 voisins → un seul relief ; 4 à part
const g = [{ debut: 0, fin: 5 }, { debut: 5, fin: 11 }, { debut: 11, fin: 18 }, { debut: 18, fin: 25 }, { debut: 25, fin: 31 }];
assert.deepEqual(reunir('aaaa bbbbb cccccc dddddd eeeeee', g, [1, 2, 4]), ['bbbbb cccccc', 'eeeeee'].map(s => s));

// le passage d'un tour : le groupe demandé, sans la question
const tours = [['personne', 'Une question ?'], ['ia', 'Premier paragraphe.\n\nSecond paragraphe.']];
assert.equal(texteDuPassage(tours, 1, 0), 'Premier paragraphe. Second paragraphe.');
assert.equal(texteDuPassage(tours, 5, 0), '');

// reliefs sans clé : le passage seul ; avec un faux OpenRouter : les fragments du bon sens
const q = new Float32Array(DIM); q[3] = 1;
let r = await reliefs([{ id: 'A', q, texte }], {});
assert.equal(r.get('A').passage, texte); assert.deepEqual(r.get('A').mots, []);
const faux = async (_, o) => {
  const { input } = JSON.parse(o.body);
  const data = input.map((t, index) => { const v = new Array(1024).fill(0.01); if (/racines|famille/.test(t)) v[3] = 1; else v[9] = 1; return { index, embedding: v }; });
  return { ok: true, json: async () => ({ data, usage: {} }) };
};
r = await reliefs([{ id: 'A', q, texte }], { cle: 'k', modele: 'm', fetch: faux });
assert.equal(r.get('A').mots.length, 1, JSON.stringify(r.get('A').mots));
assert.ok(/racines|famille/.test(r.get('A').mots[0]));
assert.ok(!/fondations/.test(r.get('A').mots[0]), 'la première phrase n\'est pas en or');
console.log('ok :', f.length, 'fragments ; en or :', r.get('A').mots[0]);
