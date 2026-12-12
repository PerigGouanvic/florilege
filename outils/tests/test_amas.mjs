// node outils/tests/test_amas.mjs
// Les amas du passé récent (amas.js) : l'arbre par la ressemblance moyenne, la coupe,
// le seuil par défaut, la lecture, les noms sans l'IA, le texte à copier.
import assert from 'node:assert/strict';
import { arbre, couper, coupes, seuilParDefaut, seuilVoisin, lireAmas, texteAnalyse, nomParLesMots, frequences, TAILLE_MIN } from '../../docs/app/amas.js';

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

// 2b. ce qu'a vu Perig au premier essai (12 déc.) : une ressemblance commune forte (toutes
// les cartes à 0,45–0,8 du centre), l'agenda et les notes un peu à part, des sujets de
// cohésion et de tailles inégales, quelques liens loin de tout. Le plus grand saut coupait
// en haut de l'arbre (un amas presque de tout, et les liens) ; il faut retrouver les sujets.
{
  const r2 = hasard(42), D2 = 128;
  const g = () => { let u = 0; while (!u) u = r2(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r2()); };
  const dir = () => unit(Array.from({ length: D2 }, g));
  const commun = dir(), agenda = dir(), note = dir();
  // [taille, agenda ?, cohésion]
  const sujets = [[40, true, 0.9], [26, false, 0.9], [12, true, 1.1], [8, true, 0.7], [8, false, 0.75], [6, true, 0.7], [5, false, 1.2]];
  const els = [], vrai = [];
  sujets.forEach(([n, ag, coh], f) => {
    const t = dir();
    for (let j = 0; j < n; j++) {
      els.push({ cle: `s${f}-${j}`, v: unit(commun.map((x, i) => 1.8 * x + 0.45 * (ag ? agenda : note)[i] + coh * t[i] + 2.2 * g() / Math.sqrt(D2))),
        cartes: [{ i: els.length, t: T0 + els.length * 36e5, genre: ag ? 'agenda' : 'note', titre: `sujet ${f} ${j}`, x: 0 }] });
      vrai.push(f);
    }
  });
  const centre = new Float64Array(D2);
  for (const e of els) e.v.forEach((x, i) => { centre[i] += x; });
  const nc = Math.hypot(...centre), auCentre = els.map(e => scal(e.v, centre) / nc);
  assert.ok(Math.min(...auCentre) > 0.4, 'une ressemblance commune forte, comme chez Perig : ' + Math.min(...auCentre));
  // l'ancienne règle (le plus grand saut) : presque tout en un seul amas
  const fs = arbre(els.map(e => e.v));
  const sautMax = (() => { const tri = fs.map(f => f.s).sort((a, b) => b - a); let m = null;
    for (const c of coupes(els.length, fs)) if (c.amas >= 2 && c.amas <= 15) { const k = tri.findIndex(s => s < c.seuil); const saut = tri[k - 1] - tri[k]; if (!m || saut > m.saut) m = { saut, c }; } return m.c; })();
  assert.ok(Math.max(...sautMax.tailles) > els.length * 0.6, 'le cas du premier essai : ' + sautMax.tailles);
  const lu2 = lireAmas(els);
  const tailles = lu2.amas.map(a => a.cartes.length);
  assert.ok(lu2.amas.length >= 6 && lu2.amas.length <= 12, 'des amas : ' + tailles);
  assert.ok(tailles[0] <= els.length / 2, 'pas un amas de presque tout : ' + tailles);
  assert.ok(lu2.isolees.length <= els.length * 0.1, 'peu d\'isolées : ' + lu2.isolees.length);
  // chaque sujet net (cohésion 0,9 et plus) : la plupart de ses cartes dans un même amas, et
  // pas le même amas que les autres sujets (les sujets lâches, sous ce bruit, s'effritent)
  const amasDe = new Map(lu2.amas.flatMap(a => a.cartes.map(x => [x.i, a.n])));
  const nets = sujets.map((x, f) => [x, f]).filter(([x]) => x[2] >= 0.9).map(([, f]) => f);
  const majorite = nets.map(f => {
    const c = new Map(); vrai.forEach((v, i) => { if (v === f && amasDe.has(i)) c.set(amasDe.get(i), (c.get(amasDe.get(i)) || 0) + 1); });
    const [n, k] = [...c].sort((a, b) => b[1] - a[1])[0] || [null, 0];
    assert.ok(k >= sujets[f][0] * 0.7, `le sujet ${f} se retrouve : ${k} sur ${sujets[f][0]}`);
    return n;
  });
  assert.equal(new Set(majorite).size, nets.length, 'un amas par sujet : ' + majorite);
}

// 3. plus fin, plus large : le seuil se déplace, l'arbre se réutilise
const large = lireAmas(elements, { seuil: -1, fusions: lu.fusions });
assert.equal(large.amas.length, 1, 'tout réuni');
assert.equal(large.isolees.length, 0);
const fin = lireAmas(elements, { seuil: 0.999, fusions: lu.fusions });
assert.equal(fin.amas.length, 0);
assert.equal(fin.isolees.length, elements.length + 1);
assert.ok(fin.isolees.every(x => x.ressemblance === undefined), 'rien de la lecture précédente');
assert.equal(lireAmas(elements, { fusions: lu.fusions }).seuil, lu.seuilDefaut);
// un amas de plus, un amas de moins (Plus fin, Plus large), jusqu'aux bouts
{
  const n = lu.vecteurs;
  const s1 = seuilVoisin(n, lu.fusions, lu.seuil, +1);
  assert.ok(s1 > lu.seuil);
  const plus = lireAmas(elements, { seuil: s1, fusions: lu.fusions });
  assert.ok(plus.amas.length > lu.amas.length, `plus fin : ${plus.amas.length}`);
  const s2 = seuilVoisin(n, lu.fusions, lu.seuil, -1);
  assert.ok(s2 < lu.seuil);
  assert.ok(lireAmas(elements, { seuil: s2, fusions: lu.fusions }).amas.length < lu.amas.length);
  // en allant toujours plus large : un seul amas, puis plus rien
  let s = lu.seuil, pas = 0;
  for (let x; (x = seuilVoisin(n, lu.fusions, s, -1)) != null && pas < 50; pas++) s = x;
  assert.equal(lireAmas(elements, { seuil: s, fusions: lu.fusions }).amas.length, 1);
  // toujours plus fin : ça finit (plus aucune coupe n'ajoute d'amas)
  s = lu.seuil; pas = 0;
  for (let x; (x = seuilVoisin(n, lu.fusions, s, +1)) != null && pas < 50; pas++) s = x;
  assert.ok(pas < 50 && pas >= 1);
}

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

// 6b. deux mille cartes : un gros amas ne donne que ses plus proches et ses moins proches,
// les isolées les plus récentes (le texte se colle dans la séance, depuis le téléphone)
{
  const carte = (k, r) => ({ t: Date.UTC(2026, 10, 1) + k * 36e5, genre: 'note', titre: 'carte ' + k, x: 0, ressemblance: r });
  const gros = Array.from({ length: 60 }, (_, k) => carte(k, 0.3 + k / 100));
  const seules = Array.from({ length: 50 }, (_, k) => carte(100 + k));
  const r = { seuil: 0.5, seuilDefaut: 0.5, vecteurs: 110, cartes: 110, isolees: seules,
    amas: [{ n: 1, nom: 'gros', cartes: gros, genres: { note: 60 }, x: { min: 0, max: 0, bas: 0, haut: 0, mediane: 0, etendue: 0 }, meles: 0 }] };
  const t2 = texteAnalyse(r, { depuis: Date.UTC(2026, 10, 1), maintenant: Date.UTC(2026, 11, 12) });
  const lignes = t2.split('\n');
  assert.equal(lignes.filter(x => / · carte \d+ · X/.test(x)).length, 20 + 8 + 40);
  assert.ok(t2.includes('  les 20 plus proches du centre :\n') && t2.includes('  … 32 autres …') && t2.includes('  les 8 moins proches :'));
  const i = lignes.indexOf('  les 20 plus proches du centre :');
  assert.match(lignes[i + 1], /carte 59 · X 0 · 0,89$/, 'la plus proche d\'abord');
  assert.match(lignes.at(-41), /^Isolées · 50 \(les 40 plus récentes\)$/);
  assert.match(lignes.at(-1), /carte 149 /);
  // un groupe gardé (la revue) : en tête, avec ce qui pourrait y entrer ; les amas, dans le reste
  const t3 = texteAnalyse(r, { depuis: Date.UTC(2026, 10, 1), maintenant: Date.UTC(2026, 11, 12),
    groupes: [{ nom: 'La physique', membres: [carte(1, 0.9), carte(2, 0.8)], candidats: [carte(3, 0.71)] }] });
  assert.match(t3, /\nGroupe gardé · La physique · 2 cartes · 1 pourraient y entrer\n {2}\S+ \S+ · note · carte 1 · X 0\n/);
  assert.match(t3, /pourraient y entrer \(ressemblance à son centre ; de combien d'écarts elle ressort des cartes de sa sorte\) :\n {2}\S+ \S+ · note · carte 3 · X 0 · 0,71\n\nDans le reste :\n\nAmas 1 · /);
}

console.log(`amas : ok (${lu.amas.length} amas, seuil ${lu.seuil.toFixed(2)})`);
