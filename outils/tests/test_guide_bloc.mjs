// node outils/tests/test_guide_bloc.mjs
// Le guide dans l'espace : le bloc fabriqué depuis manuel.md, guide.md et guide-liens.md.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fabriquer, gestes, lireLiens, nom, demande, estGuide, retire, retirer, CLE, Z, PREFIXE } from '../../docs/app/guide-bloc.js';
import * as liens from '../../docs/app/liens.js';

const lire = f => readFileSync(new URL('../../docs/app/' + f, import.meta.url), 'utf8');
const manuel = lire('manuel.md'), guide = lire('guide.md'), liensMd = lire('guide-liens.md');

// noms stables
assert.equal(nom('Le lasso hors de Florilège'), 'le-lasso-hors-de-florilege');
assert.equal(nom('« Qu\'est-ce que tu vois ? »'), 'quest-ce-que-tu-vois');
assert.ok(estGuide('guide:x') && !estGuide('ecrit:1'));

// les gestes (8a) : les points de liste ; sans liste, les phrases avec du gras ; jamais l'état
assert.deepEqual(gestes('Bla.\n\n- Un **A**.\n- Deux.\n\n*État : fait.*'), ['Un **A**.', 'Deux.']);
assert.deepEqual(gestes('Toucher **Lier**. Puis rien. **Voir** montre.\n\n*État : **gras** ici.*'), ['Toucher **Lier**.', '**Voir** montre.']);
assert.deepEqual(gestes('Rien en gras.'), []);

// guide-liens.md
const l = lireLiens('## Liens\n- A → B : parce que.\n- mal formé\n## Exemples\n### A\n- un\n- deux\n<!-- ## Liens\n- X → Y : non -->');
assert.deepEqual(l.liens, [{ de: 'A', vers: 'B', pourquoi: 'parce que.' }]);
assert.deepEqual(l.exemples.get('A'), ['un', 'deux']);

// le vrai bloc
const tFin = Date.UTC(2020, 0, 1);
const b = fabriquer({ manuel, guide, liensMd, tFin });
const fonctions = b.spicae.filter(s => s.sorteGuide === 'fonction');
const groupes = b.spicae.filter(s => s.sorteGuide === 'groupe');
const nTitres = (manuel.match(/^### /gm) || []).length, nGroupes = (manuel.match(/^## /gm) || []).length;
assert.equal(fonctions.length, nTitres, 'une carte par fonction');
assert.equal(b.fonctions, nTitres);
assert.equal(groupes.length, nGroupes, 'une fleur par groupe');
assert.ok(groupes.every(g => g.fleur && g.prof === Z.bloc + Z.fleur), 'les fleurs devant');
assert.ok(fonctions.every(f => f.prof === Z.bloc));
assert.ok(b.spicae.filter(s => s.sorteGuide === 'geste').every(s => s.prof === Z.bloc + Z.geste));
assert.ok(b.spicae.every(s => s.guide && s.ecrit && estGuide(s.lien) && s.t < tFin), 'tout avant la plus ancienne carte');
assert.equal(new Set(b.spicae.map(s => s.lien)).size, b.spicae.length, 'des noms uniques');
// ordre du manuel : groupes de haut (plus ancien) en bas
const tGroupe = groupes.map(g => g.t);
assert.deepEqual([...tGroupe].sort((x, y) => x - y), tGroupe);
assert.ok(fonctions.every(f => Math.abs(f.gx) < 4), 'en x0, au milieu');
// de l'air (Perig, 22 déc.) : les fleurs ne se recouvrent pas, les fiches non plus (une carte : 12 min de haut, 1 de large)
const ech = p => Math.exp(0.45 * p), HAUT = 12 * 60e3;
for (let k = 1; k < groupes.length; k++) assert.ok(groupes[k].t - groupes[k - 1].t >= 1.1 * ech(groupes[k].prof) * HAUT, `la fleur ${groupes[k].titreGuide} sous la précédente`);
for (const [i, f] of fonctions.entries()) for (const g of fonctions.slice(i + 1)) {
  const e = ech(Z.bloc);
  assert.ok(Math.abs(f.gx - g.gx) >= 1.5 * e || Math.abs(f.t - g.t) >= 1.5 * e * HAUT, `${f.titreGuide} et ${g.titreGuide} : trop près`);
}
// recto : la fiche du guide ; verso : les instructions, sans couleur ni état
const lasso = b.spicae.find(s => s.lien === PREFIXE + 'le-lasso-hors-de-florilege');
assert.ok(lasso && lasso.texte.startsWith('Le lasso hors de Florilège'));
const dos = b.versos.get(lasso.lien);
assert.ok(dos.startsWith('Instructions') && !/État\s*:/.test(dos) && !/🟡|🟢|🟠|🔴/.test(dos));
// les floriliens : purs, le pourquoi au dos du départ, l'ancre dessus
const LIENS_MD = readFileSync(new URL('../../docs/app/guide-liens.md', import.meta.url), 'utf8');
const NB_LIENS = LIENS_MD.split('\n').filter(l => /^- .*→/.test(l)).length;
const NB_EXEMPLES = LIENS_MD.split('\n').filter(l => /^- /.test(l) && !/→/.test(l)).length;
assert.equal(b.liens.length, NB_LIENS);
const ll = b.liens.find(x => x.a === lasso.lien);
assert.equal(ll.b, PREFIXE + 'les-lemmes-dehors');
assert.ok(ll.guide && ll.vers === '' && ll.de.face === 'verso');
assert.ok(dos.slice(ll.de.debut, ll.de.fin).startsWith('→ Les lemmes dehors : parce qu'));
// les exemples, plus loin
const ex = b.spicae.filter(s => s.sorteGuide === 'exemple');
assert.equal(ex.length, NB_EXEMPLES);
assert.ok(ex.every(s => s.prof === Z.bloc + Z.exemple));
// les mêmes noms d'une version à l'autre (seul le texte change)
const b2 = fabriquer({ manuel: manuel.replace('Relier deux cartes', 'Relier deux cartes, autrement'), guide, liensMd, tFin: tFin - 5e9 });
assert.deepEqual(b2.spicae.map(s => s.lien), b.spicae.map(s => s.lien));

// en pause : absent tant qu'on ne l'a pas demandé
{
  const m = new Map(), stock = { getItem: c => m.get(c) ?? null, setItem: (c, v) => m.set(c, v) };
  assert.equal(retire(stock), true, 'jamais demandé');
  retirer(false, stock); assert.equal(retire(stock), false, 'remis');
  retirer(true, stock); assert.equal(retire(stock), true, 'retiré');
  m.set(CLE, 'abîmé'); assert.equal(retire(stock), true, 'illisible');
}
// retirer, remettre
for (const t of ['retire le guide', 'Enlève le guide de mon espace', 'cache le guide']) assert.equal(demande(t), 'retirer', t);
for (const t of ['remets le guide', 'Ramène le guide', 'remettre le guide']) assert.equal(demande(t), 'remettre', t);
for (const t of ['le guide', 'qu\'est-ce que tu sais faire ?', 'retire cette carte']) assert.equal(demande(t), null, t);

// liens générés : lus avec les autres, jamais écrits
const stock = new Map();
globalThis.localStorage = { getItem: k => stock.get(k) ?? null, setItem: (k, v) => stock.set(k, String(v)), removeItem: k => stock.delete(k) };
liens.relier('ecrit:1', 'ecrit:2', 1);
liens.poserGeneres(b.liens);
assert.equal(liens.lire().length, 1 + NB_LIENS);
assert.equal(liens.lireGardes().length, 1);
liens.relier('ecrit:2', 'ecrit:3', 2);
assert.equal(JSON.parse(stock.get(liens.CLE)).length, 2, 'les liens du guide ne sont pas gardés');
assert.equal(liens.de(lasso.lien).length, 2, "le lasso part vers les lemmes dehors et reçoit Chercher");
liens.poserGeneres([]);
assert.equal(liens.lire().length, 2);

console.log(`guide-bloc : ${b.spicae.length} cartes (${fonctions.length} fonctions, ${groupes.length} fleurs, ${b.spicae.filter(s => s.sorteGuide === 'geste').length} gestes, ${ex.length} exemples), ${b.liens.length} liens : ok`);
