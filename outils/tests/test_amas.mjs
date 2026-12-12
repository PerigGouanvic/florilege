// node outils/tests/test_amas.mjs
// Les amas du passé récent (amas.js) : l'arbre par la ressemblance moyenne, la coupe,
// le seuil par défaut, la lecture, les noms sans l'IA, le texte à copier.
import assert from 'node:assert/strict';
import { arbre, couper, seuilParDefaut, lireAmas, texteAnalyse, nomParLesMots, frequences, TAILLE_MIN } from '../../docs/app/amas.js';

function hasard(graine = 1) {
  let a = graine >>> 0 || 1;
  return () => { a ^= a << 13; a >>>= 0; a ^= a >>> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; };
}
const unit = v => { const n = Math.hypot(...v) || 1; return Float32Array.from(v, x => x / n); };
const scal = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);

// 1. l'arbre de la chaîne des plus proches voisins = l'algorithme naïf (ressemblance moyenne)
{
  const r = hasard(11), n = 14, d = 6;
  const vs = Array.from({ length: n }, () => unit(Array.from({ length: d }, () => r() - 0.5)));
  const naif = [];
  let grappes = vs.map((_, i) => [i]);
  const moy = (A, B) => { let s = 0; for (const i of A) for (const j of B) s += scal(vs[i], vs[j]); return s / (A.length * B.length); };
  while (grappes.length > 1) {
    let m = -Infinity, a = 0, b = 1;
    for (let i = 0; i < grappes.length; i++) for (let j = i + 1; j < grappes.length; j++) { const s = moy(grappes[i], grappes[j]); if (s > m) { m = s; a = i; b = j; } }
    naif.push(m);
    grappes = [...grappes.filter((_, k) => k !== a && k !== b), [...grappes[a], ...grappes[b]]];
  }
  const fs = arbre(vs);
  assert.equal(fs.length, n - 1);
  const t1 = fs.map(f => f.s).sort((x, y) => y - x), t2 = naif.sort((x, y) => y - x);
  t1.forEach((s, k) => assert.ok(Math.abs(s - t2[k]) < 1e-5, `fusion ${k} : ${s} contre ${t2[k]}`));
  // monotone : un parent n'est jamais plus ressemblant que ses enfants
  const parNoeud = new Map(fs.map(f => [f.id, f]));
  for (const f of fs) for (const e of [f.g, f.d]) if (parNoeud.has(e)) assert.ok(parNoeud.get(e).s >= f.s - 1e-6);
  // tout couper au-dessus de 1 : chaque feuille seule ; tout garder : un seul groupe
  assert.equal(new Set(couper(n, fs, 2)).size, n);
  assert.equal(new Set(couper(n, fs, -2)).size, 1);
}

// 2. trois familles nettes et quelques égarés : trois amas, les égarés isolés
const r = hasard(5), D = 64;
const axes = Array.from({ length: 3 }, () => Array.from({ length: D }, () => r() - 0.5));
const SUJETS = ['théorie des agents et du contexte', 'physique fondamentale, champs quantiques', 'match de soccer, ligue des champions'];
const GENRES = ['session ailleurs', 'note', 'vidéo TikTok'];
const T0 = Date.UTC(2026, 11, 2, 12);
const elements = [];
let k = 0;
for (let f = 0; f < 3; f++) for (let j = 0; j < 8 + 4 * f; j++, k++) {
  elements.push({ cle: `e${k}`, v: unit(axes[f].map(x => x + (r() - 0.5) * 0.25)),
    cartes: [{ i: k, t: T0 + k * 36e5, genre: GENRES[f], titre: `${SUJETS[f]} ${j}`, x: f === 2 ? 40 + j : 10 + (j % 5) * 30 }] });
}
for (let j = 0; j < 4; j++, k++) {
  elements.push({ cle: `e${k}`, v: unit(Array.from({ length: D }, () => r() - 0.5)),
    cartes: [{ i: k, t: T0 + k * 36e5, genre: 'agenda', titre: `Rendez-vous ${j}`, x: 60 }] });
}
// un événement qui se répète : un vecteur, deux cartes
elements[0].cartes.push({ i: 999, t: T0 + 5 * 864e5, genre: 'session ailleurs', titre: elements[0].cartes[0].titre, x: 12 });
const lu = lireAmas(elements);
assert.ok(lu);
assert.equal(lu.amas.length, 3, lu.amas.map(a => a.cartes.length).join(','));
assert.deepEqual(lu.amas.map(a => a.cartes.length), [16, 12, 9], 'du plus gros au plus petit, les cartes répétées comptent');
assert.equal(lu.isolees.length, 4);
assert.ok(lu.isolees.every(x => x.genre === 'agenda'));
assert.deepEqual(lu.amas.map(a => Object.keys(a.genres)), [['vidéo TikTok'], ['note'], ['session ailleurs']]);
assert.equal(lu.vecteurs, elements.length);
assert.equal(lu.cartes, elements.length + 1);
// l'éparpillement en X : le soccer serré (40 à 55), les deux autres étalés et mêlés
const soccer = lu.amas[0];
assert.ok(soccer.x.etendue <= 15 && soccer.x.min >= 40, JSON.stringify(soccer.x));
assert.ok(lu.amas[1].x.etendue >= 90, JSON.stringify(lu.amas[1].x));
assert.ok(lu.amas[1].meles >= 1 && lu.amas[2].meles >= 1);
// des titres centraux, un nom par les mots
assert.ok(soccer.titres.length >= 3 && soccer.titres.every(t => t.startsWith('match de soccer')));
assert.match(soccer.nom, /soccer|match|ligue|champions/);
assert.match(lu.amas[1].nom, /physique|fondamentale|quantiques|champs/);
assert.match(lu.amas[2].nom, /théorie|agents|contexte/);
// chaque carte d'un amas sait sa ressemblance au centre ; une isolée non
assert.ok(soccer.cartes.every(x => x.ressemblance > 0.5));
assert.ok(lu.isolees.every(x => x.ressemblance === undefined));

// 3. plus fin, plus large : le seuil se déplace, l'arbre se réutilise
const large = lireAmas(elements, { seuil: -1, fusions: lu.fusions });
assert.equal(large.amas.length, 1, 'tout réuni');
assert.equal(large.isolees.length, 0);
const fin = lireAmas(elements, { seuil: 0.999, fusions: lu.fusions });
assert.equal(fin.amas.length, 0);
assert.equal(fin.isolees.length, elements.length + 1);
assert.ok(fin.isolees.every(x => x.ressemblance === undefined), 'rien de la lecture précédente');
assert.equal(lireAmas(elements, { fusions: lu.fusions }).seuil, lu.seuilDefaut);

// 4. trop peu : rien à lire
assert.equal(lireAmas(elements.slice(0, 3)), null);
assert.equal(seuilParDefaut(1, []), 1);
assert.ok(TAILLE_MIN === 3);

// 5. le nom sans l'IA : les mots propres à l'amas, rares ailleurs
const textes = ['Jardin : courges le long du mur', 'Les courges du jardin', 'Semer les courges en mai', 'Réunion budget', 'Budget du jardin'];
const df = frequences(textes);
assert.match(nomParLesMots(textes.slice(0, 3), df, textes.length), /^courges/);

// 6. le texte à copier
const t = texteAnalyse(lu, { depuis: Date.UTC(2026, 11, 1, 5), maintenant: Date.UTC(2026, 11, 12, 22), sans: new Map([['photo', 3]]), noms: { 1: 'Le soccer' } });
assert.match(t, /^Florilège · le passé récent, lu par Flora · depuis le 2026-12-01/);
assert.match(t, /Cartes avec un sens lisible : 41 \(/);
assert.match(t, /Sans vecteur : 3 \(photo 3\)/);
assert.match(t, /3 amas · 4 isolées/);
assert.match(t, /\nAmas 1 · Le soccer · 16 cartes \(vidéo TikTok 16\) · X de \+40 à \+55/);
assert.match(t, /mêlé à \d+ autres? amas/);
assert.match(t, /\nIsolées · 4\n {2}2026-12-\d\d \d\d:\d\d · agenda · Rendez-vous 0 · X \+60/);
assert.match(t, / · X \+\d+ · 0,\d\d/, 'la ressemblance au centre');

console.log(`amas : ok (${lu.amas.length} amas, seuil ${lu.seuil.toFixed(2)})`);
