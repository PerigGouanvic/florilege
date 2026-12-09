// node outils/tests/test_sens_x.mjs
// Le placement des conversations en X par le sens (sens-x.js), sur des
// vecteurs inventés : quatre familles, dont deux presque pareilles.
import assert from 'node:assert/strict';
import { sensDesConversations, etendue, couloirsParSens, parLeTemps } from '../../docs/app/sens-x.js';
import { hasard } from '../../docs/app/groupes.js';

const a = hasard(9), D = 64;
const unit = v => { const n = Math.hypot(...v) || 1; return Float32Array.from(v, x => x / n); };
const base = () => Array.from({ length: D }, () => a() - 0.5);
const musique = base(), lecture = base();
const chant = musique.map(x => x + (a() - 0.5) * 0.25);            // presque la musique
const jardin = base();
const axes = { musique, chant, lecture, jardin };
const groupeDe = { musique: 1, chant: 2, lecture: 3, jardin: 4 };
const tailles = { musique: 120, chant: 40, lecture: 60, jardin: 5 };   // un amas, et une famille presque seule

const vecteurs = new Map(), membres = {}, famille = {};
for (const [f, n] of Object.entries(tailles)) for (let i = 0; i < n; i++) {
  const u = `${f}-${i}`;
  vecteurs.set(u, unit(axes[f].map(x => x + (a() - 0.5) * 0.3)));
  membres[u] = [groupeDe[f], 0, 0.9, 0.5];
  famille[u] = f;
}
// une conversation entre la lecture et le jardin
vecteurs.set('entre', unit(lecture.map((x, i) => x + jardin[i])));
membres.entre = [3, 4, 0.7, 0.7];

// l'ordre de la personne : la lecture à gauche, puis la musique, le chant, le jardin
const r = sensDesConversations({ vecteurs, membres, ordre: [3, 1, 2, 4] });
assert.ok(r, 'un résultat');
assert.equal(r.places.length, 4);
assert.deepEqual(r.places.map(p => p.groupes[0]), [3, 1, 2, 4], "dans l'ordre de la personne");
// l'écart entre places voisines est leur différence de sens
const [lecMus, musChant, chantJar] = r.ecarts;
assert.ok(musChant < lecMus / 3 && musChant < chantJar / 3, `deux groupes presque pareils se touchent (${r.ecarts.map(e => e.toFixed(3))})`);
assert.ok(r.douceur > 0);

const moyenne = f => { const l = [...r.x].filter(([u]) => famille[u] === f).map(([, x]) => x); return l.reduce((s, x) => s + x, 0) / l.length; };
const m = Object.fromEntries(Object.keys(tailles).map(f => [f, moyenne(f)]));
assert.ok(m.lecture < m.musique && m.musique < m.chant && m.chant < m.jardin, JSON.stringify(m));
// pas d'étalement : la musique et le chant restent proches, le jardin part loin
assert.ok(m.chant - m.musique < (m.jardin - m.chant) / 3, JSON.stringify(m));
// la conversation entre deux familles se pose entre elles
const xe = r.x.get('entre');
assert.ok(xe > m.lecture + 0.1 * (m.jardin - m.lecture) && xe < m.jardin - 0.1 * (m.jardin - m.lecture), `entre : ${xe}`);
// deux conversations qui se ressemblent sont voisines : chaque musique est plus près des autres musiques que du jardin
const xs = [...r.x].filter(([u]) => famille[u] === 'musique').map(([, x]) => x);
assert.ok(etendue(xs) < (m.jardin - m.musique) / 2, 'un amas reste un amas');

// des groupes réunis partagent une place
const r2 = sensDesConversations({ vecteurs, membres, ordre: [3, [1, 2], 4] });
assert.equal(r2.places.length, 3);
assert.deepEqual(r2.places[1].groupes, [1, 2]);
// un groupe absent de l'ordre : ses conversations sont quand même placées, tirées vers ce qui leur ressemble
const r3 = sensDesConversations({ vecteurs, membres, ordre: [3, 1, 4] });
assert.ok(r3.x.has('chant-0'), 'le chant, sans place, est placé quand même');
const mc = [...r3.x].filter(([u]) => famille[u] === 'chant').map(([, x]) => x);
assert.ok(Math.abs(mc.reduce((s, x) => s + x, 0) / mc.length - r3.places[1].position) < 0.02, 'le chant va près de la musique');
// les autres éléments (vidéos) : tirés vers les mêmes places, sans les changer ; une
// vidéo qui ne ressemble à aucun groupe est comptée « loin »
const autres = new Map();
for (let i = 0; i < 20; i++) autres.set(`video-jardin-${i}`, unit(jardin.map(x => x + (a() - 0.5) * 0.6)));   // un texte court : plus bruité
for (let i = 0; i < 20; i++) autres.set(`video-lecture-${i}`, unit(lecture.map(x => x + (a() - 0.5) * 0.6)));
for (let i = 0; i < 5; i++) autres.set(`video-chat-${i}`, unit(base()));   // des sujets sans rapport
// des passages de conversations, de la longueur d'un texte de vidéo (aussi bruités)
const reference = [];
for (const [f, n] of Object.entries(tailles)) for (let i = 0; i < n; i++) reference.push(unit(axes[f].map(x => x + (a() - 0.5) * 0.6)));
const r4 = sensDesConversations({ vecteurs, membres, ordre: [3, 1, 2, 4], autres, reference });
assert.deepEqual(r4.places, r.places, 'les places ne bougent pas');
assert.equal(r4.x.get('musique-0'), r.x.get('musique-0'), 'les conversations non plus');
const mv = p => { const l = [...r4.x].filter(([u]) => u.startsWith(p)).map(([, x]) => x); return l.reduce((s, x) => s + x, 0) / l.length; };
assert.ok(Math.abs(mv('video-jardin') - m.jardin) < Math.abs(mv('video-jardin') - m.lecture), `vidéos de jardin près du jardin (${mv('video-jardin')})`);
assert.ok(Math.abs(mv('video-lecture') - m.lecture) < Math.abs(mv('video-lecture') - m.musique), `vidéos de lecture près de la lecture (${mv('video-lecture')})`);
assert.ok(r4.douceurAutres > 0, 'leur propre douceur');
const sansChats = new Map([...autres].filter(([k]) => !k.startsWith('video-chat')));
const r5 = sensDesConversations({ vecteurs, membres, ordre: [3, 1, 2, 4], autres: sansChats, reference });
assert.equal(r4.loin - r5.loin, 5, `les cinq sujets sans rapport sont loin de tous les groupes (${r4.loin}, ${r5.loin})`);
assert.ok(r5.loin <= 0.15 * sansChats.size, `peu de vidéos de jardin ou de lecture le sont (${r5.loin})`);
assert.equal(sensDesConversations({ vecteurs, membres, ordre: [3, 1, 2, 4], autres }).loin, null, 'sans passages pour comparer : on ne sait pas');
assert.equal(r.douceurAutres, null);
// deux genres (le mot avant « : ») : chacun sa douceur et son compte loin ; les mêmes positions
// pour un genre seul ou avec un autre
const genres = new Map([...[...sansChats].map(([k, v]) => ['tiktok:' + k, v]),
  ...[...autres].filter(([k]) => k.startsWith('video-chat')).map(([k, v]) => ['agenda:' + k, v])]);
const r6 = sensDesConversations({ vecteurs, membres, ordre: [3, 1, 2, 4], autres: genres, reference });
assert.deepEqual(Object.keys(r6.familles).sort(), ['agenda', 'tiktok']);
assert.equal(r6.familles.tiktok.n, sansChats.size);
assert.equal(r6.familles.agenda.loin, 5, 'les sujets sans rapport, tous loin');
assert.equal(r6.familles.tiktok.loin, r5.loin);
assert.equal(r6.loin, r5.loin + 5);
assert.equal(r6.douceurAutres, r6.familles.tiktok.douceur);
assert.equal(r6.x.get('tiktok:video-jardin-3'), r5.x.get('video-jardin-3'), 'les vidéos ne bougent pas quand l\'agenda arrive');
// rien à placer
assert.equal(sensDesConversations({ vecteurs, membres, ordre: null }), null);
assert.equal(sensDesConversations({ vecteurs: new Map(), membres, ordre: [1] }), null);

// la densité de départ : 45 cartes par couloir, bornée
assert.equal(couloirsParSens(9000, 1), 200);
assert.equal(couloirsParSens(100, 1), 40, 'au moins 40 couloirs par unité');
assert.equal(couloirsParSens(1e6, 0.01), 4000, 'au plus 4 000');

// sans vecteur : près de ce qui l'entoure dans le temps
const connues = [{ t: 0, x: 1 }, { t: 10, x: 1 }, { t: 20, x: 5 }, { t: 30, x: 5 }, { t: 40, x: 5 }];
assert.equal(parLeTemps(connues, 35, 2), 5);
assert.equal(parLeTemps(connues, 2, 2), 1);
assert.equal(parLeTemps([], 5), null);
console.log('sens-x : bon');
