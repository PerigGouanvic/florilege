// node outils/tests/test_parente_ballet.mjs
// La parenté par mots (conversations inventées) et le ballet (trajets courbes,
// arrivée l'une après l'autre, retour exact à sa place).
import assert from 'node:assert/strict';
import { creerParente, mots } from '../../docs/app/parente.js';
import { creerBallet, disposer } from '../../docs/app/ballet.js';

// ─── Parenté ─────────────────────────────────────────────────────────────
assert.deepEqual(mots('Les chevilles, la CHEVILLE et la posture !'), ['chevill', 'chevill', 'postur'], 'une racine grossière : le pluriel rejoint le singulier');
assert.deepEqual(mots('Élan élan'), ['elan', 'elan'], 'sans accents');

const convs = [
  { uuid: 'a', titre: 'Pieds nus et course', verso: 'Le mollet et le tendon stockent la force.' },
  { uuid: 'b', titre: 'Dorsiflexion de la cheville', verso: 'Une cheville raide fait rouler le pied pendant la course.' },
  { uuid: 'c', titre: 'Le magnésium', verso: 'Citrate ou glycinate.' },
  { uuid: 'd', titre: 'Saturne en maison quatre', verso: 'Le foyer et les origines.' },
  { uuid: 'e', titre: 'La posture debout', verso: 'Le centre de pression.' },
];
const corps = {
  a: [['personne', 'Rebondir pieds nus ?'], ['ia', 'Oui.'], ['personne', 'Les mollets ?'], ['ia', 'Le mollet et le tendon rendent la force à chaque appui de course.']],
  b: [['personne', 'Ma cheville tourne.'], ['ia', 'La dorsiflexion est pauvre.'], ['personne', 'Et la posture ?'], ['ia', 'La cheville libre redresse la posture pendant la course.']],
};
const p = creerParente({ conversations: () => convs, lireCorps: async u => corps[u] || null });
const r = await p.parents('cheville, mollets, posture et course', { exclure: 'e' });
assert.equal(r[0].score, 1, 'la plus parente vaut 1');
assert.deepEqual(r.slice(0, 2).map(x => x.uuid).sort(), ['a', 'b'], r);
assert.ok(!r.some(x => x.uuid === 'e'), 'l\'appelante est exclue');
assert.ok(!r.some(x => x.uuid === 'c' || x.uuid === 'd'), 'sans mot commun, pas de parenté');
assert.equal(r.find(x => x.uuid === 'b').tour, 3, 'le tour qui répond, dans le corps');
assert.equal(r.find(x => x.uuid === 'a').tour, 3);
assert.deepEqual(await p.parents('le la et'), [], 'un appel sans mot');
// sans corps rangé : la parenté tient sur ce que la carte sait, sans tour
const p2 = creerParente({ conversations: () => convs });
assert.equal((await p2.parents('magnésium'))[0].uuid, 'c');
assert.equal((await p2.parents('magnésium'))[0].tour, -1);

// ─── Ballet ──────────────────────────────────────────────────────────────
const places = disposer(9, { hauteur: 2, aspect: 0.48, part: 0.42, rapport: 0.5625 });
assert.equal(places.length, 9);
assert.ok(places.slice(0, 4).every(q => q.echelle > places[4].echelle), 'les proches plus grandes que les lointaines');
const V = 2 / 0.42;
assert.ok(places.slice(0, 4).every(q => Math.abs(q.dy) + 2 * 0.62 / 2 <= V / 2 + 1e-9), 'les proches tiennent dans l\'écran en hauteur');

const b = creerBallet();
const chez = [{ x: 0, y: 100, z: 0, echelle: 1 }, { x: 5, y: -300, z: 0, echelle: 1 }];
b.appeler([{ i: 7, chez: chez[0], vers: { x: 1, y: 0, z: 0.1, echelle: 0.6 } }, { i: 9, chez: chez[1], vers: { x: -1, y: 0, z: 0.1, echelle: 0.3 } }], 0);
const pos = new Map(), traces = { 7: [], 9: [] };
let t = 0;
const avancer = (secondes) => { for (const fin = t + secondes; t < fin; t += 1 / 60) b.pas(1 / 60, t, (i, x, y, z, e) => { pos.set(i, { x, y, z, e }); traces[i].push({ x, y }); }); };
avancer(0.3);
assert.ok(Math.abs(pos.get(9).y - -300) < 1e-6, 'la seconde attend son tour');
assert.ok(pos.get(7).y < 100, 'la première est partie');
avancer(4);
assert.ok(Math.hypot(pos.get(7).x - 1, pos.get(7).y) < 0.01, pos.get(7));
assert.ok(Math.abs(pos.get(9).e - 0.3) < 0.01, 'la taille a suivi');
// la route n'est pas droite : un point du trajet s'écarte de la ligne départ → arrivée
const ecartMax = Math.max(...traces[7].map(q => { const dx = 1 - 0, dy = 0 - 100, L = Math.hypot(dx, dy); return Math.abs((q.x - 0) * dy - (q.y - 100) * dx) / L; }));
assert.ok(ecartMax > 2, `trajet courbe (écart ${ecartMax.toFixed(2)})`);
b.retour(t);
avancer(6);
assert.equal(b.actif(), false, 'toutes rentrées');
assert.deepEqual(pos.get(7), { x: 0, y: 100, z: 0, e: 1 }, 'retour exact à sa place');
assert.deepEqual(pos.get(9), { x: 5, y: -300, z: 0, e: 1 });

console.log('parenté et ballet : bon');

// ── les places organiques (6 déc.) : côté d'origine gardé, ressemblance = profondeur ──
{
  const { placesOrganiques, APPARENT_MAX, APPARENT_MIN } = await import('../../docs/app/ballet.js');
  const geo = { hauteur: 10, dCam: 25, aspect: 0.48, part: 0.42, rapport: 0.5625 };
  const v = [
    { dx: -300, dy: 0, score: 1 },      // à gauche, la plus parente
    { dx: 300, dy: 0, score: 0 },       // à droite, la moins parente
    { dx: 0, dy: 5000, score: 0.5 },    // du passé (en haut)
    { dx: 0, dy: -800, score: 0.5 },    // plus récente (en bas)
  ];
  const p = placesOrganiques(v, geo);
  assert.ok(p[0].dx < 0 && p[1].dx > 0, 'gauche reste à gauche');
  assert.ok(p[2].dy > 0 && p[3].dy < 0, 'le passé reste en haut');
  assert.ok(Math.abs(p[0].a - APPARENT_MAX) < 1e-9 && Math.abs(p[1].a - APPARENT_MIN) < 1e-9);
  assert.ok(p[0].dz > p[2].dz && p[2].dz > p[1].dz, 'moins parente = plus loin derrière');
  assert.ok(p.every(q => q.dz <= 0));
  // vues depuis la caméra, elles ne se recouvrent pas (au plan de l'appelante)
  const ecran = p.map(q => { const k = geo.dCam / (geo.dCam - q.dz); return { x: q.dx * k / 10, y: q.dy * k / 10, w: 0.5 * 0.5625 * q.a, h: 0.5 * q.a }; });
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
    const A = ecran[i], B = ecran[j];
    assert.ok(Math.abs(A.x - B.x) >= A.w + B.w - 1e-6 || Math.abs(A.y - B.y) >= A.h + B.h - 1e-6, `pas de recouvrement ${i} ${j}`);
  }
  console.log('places organiques : bon');
}
