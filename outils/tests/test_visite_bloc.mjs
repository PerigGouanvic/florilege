// La visite dans le bloc du guide (visite-bloc.js) : la logique seule.
// Usage : node outils/tests/test_visite_bloc.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { derriere, nomDerriere, lireLigne, placeSousBandeau, placeTete, GROUPES, SCENES_BLOC } from '../../docs/app/visite-bloc.js';
import { fabriquer, TITRES_SCENES } from '../../docs/app/guide-bloc.js';

const lire = f => readFileSync(new URL('../../docs/app/' + f, import.meta.url), 'utf8');
const b = fabriquer({ manuel: lire('manuel.md'), guide: lire('guide.md'), liensMd: lire('guide-liens.md'), tFin: 0 });
const cartes = b.spicae.map(s => ({ lien: s.lien, sorte: s.sorteGuide, titre: s.titreGuide, groupe: s.groupeGuide }));

// les groupes et les scènes nommés ici existent dans le guide
for (const g of GROUPES) assert(cartes.some(c => c.sorte === 'groupe' && c.titre === g), g);
assert.equal(GROUPES.size, 0, 'en pause : la visite reste dans l\'espace inventé');
for (const t of Object.keys(SCENES_BLOC)) assert(TITRES_SCENES.has(t) && cartes.some(c => c.sorte === 'fonction' && c.titre === t), t);

// derrière une fonction : les gestes dans l'ordre, puis les exemples
for (const c of cartes.filter(c => c.sorte === 'fonction')) {
  const d = derriere(cartes, c.titre), k = d.findIndex(x => x.sorte === 'exemple');
  if (k >= 0) assert(d.slice(k).every(x => x.sorte === 'exemple'), c.titre);
  d.filter(x => x.sorte === 'geste').forEach((x, i) => assert(x.lien.endsWith('#geste-' + (i + 1))));
}
assert.equal(nomDerriere([{ sorte: 'geste' }]), 'Les gestes');
assert.equal(nomDerriere([{ sorte: 'exemple' }]), 'Les exemples');
assert.equal(nomDerriere([{ sorte: 'geste' }, { sorte: 'exemple' }]), 'Gestes et exemples');

// chaque lien du guide se relit au dos de sa fonction, et mène à une fonction
for (const l of b.liens) {
  const x = lireLigne(b.versos.get(l.a).slice(l.de.debut, l.de.fin));
  assert(x && x.pourquoi.length > 5, l.a);
  assert(cartes.some(c => c.sorte === 'fonction' && c.titre === x.vers && c.lien === l.b), x.vers);
}
assert.equal(lireLigne('rien'), null);

// la carte tient sous le bandeau et dans la largeur ; Flora reste à l'écran, sous le bandeau
for (const [W, H] of [[360, 640], [412, 860], [860, 412]]) for (const bas of [90, 200]) {
  const { v, f } = placeSousBandeau(bas, W, H, 0.75);
  assert(v * H - f * H / 2 >= bas && v * H + f * H / 2 <= H && f * H * 0.75 <= W, `${W}x${H} ${bas}`);
  for (const r of [{ x: -900, y: -900, w: 10, h: 10 }, { x: 5000, y: 5000, w: 10, h: 10 }]) {
    const t = placeTete(r, W, H, bas);
    assert(t.px > 0 && t.px < W && t.py > bas && t.py < H);
  }
}
console.log('visite dans le bloc : ordre derrière, liens relus au dos, places : bon');
