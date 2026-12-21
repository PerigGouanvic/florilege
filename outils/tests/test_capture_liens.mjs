// node outils/tests/test_capture_liens.mjs
// Lier dès la capture : le texte lu à l'écran trié, la série, la plus proche, ce qui attend la page.
import assert from 'node:assert/strict';
import * as c from '../../docs/app/capture-liens.js';

const stock = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };

// le texte de l'écran : ni onglets, ni compteurs, ni doublons
const ecran = ['Pour toi', 'Suivis', '12,3K', '458', 'Partager', '@inventee', 'Une recette de pain au levain #pain #levain', 'son original - inventee', '3 j', 'Une recette de pain au levain #pain #levain', 'Ajouter un commentaire...'].join('\n');
assert.deepEqual(c.nettoyerEcran(ecran).split('\n'), ['@inventee', 'Une recette de pain au levain #pain #levain', 'son original - inventee']);
assert.ok(!c.texteBase({ legende: 'Pain au levain', ecran }).includes('son original'), 'le son est partout : pas pour le sens');
assert.ok(!c.texteBase({ mot: 'à refaire dimanche', legende: 'Pain' }).includes('dimanche'), 'le mot a sa propre recherche');

// après l'essai : les onglets d'en bas, le lieu, les étiquettes des boutons ne sont pas cités
const ecran2 = ['Créer', 'Messages', 'Communauté', 'Montréal', 'Vidéo', 'Attribuer un « J\'aime » à la vidéo. 22 034', 'Ouvrir les commentaires 312',
  'Trois exercices pour les genoux #mobilité', 'If this was helpful share this post'].join('\n');
assert.deepEqual(c.nettoyerEcran(ecran2).split('\n'), ['Trois exercices pour les genoux #mobilité', 'If this was helpful share this post']);
assert.equal(c.extrait({ ecran: ecran2 }), 'Trois exercices pour les genoux #mobilité', 'la plus longue ligne : la description');

// la série : on remonte tant que rien d'autre n'a été déposé entre deux captures
const h = 36e5;
const caps = [{ idv: '1', t: 0 }, { idv: '2', t: 30 * h }, { idv: '3', t: 31 * h }, { idv: '4', t: 32 * h }];
assert.deepEqual(c.serie(caps, caps[3], []).map(x => x.idv), ['3', '2', '1'], 'sans limite d\'heures');
assert.deepEqual(c.serie(caps, caps[3], [10 * h]).map(x => x.idv), ['3', '2'], 'une note entre 1 et 2 coupe la série');
assert.deepEqual(c.serie(caps, caps[3], [31.5 * h]).map(x => x.idv), [], 'une note juste avant : la série commence ici');
assert.deepEqual(c.heuresAutres([{ t: 5, pastille: true }, { t: 7 }, { t: 9, recu: 11 }]), [7, 11]);

// ressortir : contre les autres captures, pas au-dessus d'un chiffre fixe
const vec = (...x) => [...x, ...new Array(6 - x.length).fill(0)];
const refs = Array.from({ length: 12 }, (_, i) => ({ idv: 'r' + i, vb: vec(0.5, 0.5, Math.cos(i), Math.sin(i)) }));
const sim = { idv: 's', vb: vec(0.5, 0.5, 0, 0, 1) }, cour = { idv: 'q', vb: vec(0.5, 0.5, 0, 0, 1, 0.1) };
const tout = [...refs, sim, cour];
const ps = c.propositions(cour, tout, [sim, refs[0]]);
assert.equal(ps.length, 1); assert.equal(ps[0].capture.idv, 's'); assert.equal(ps[0].par, 'contenu');
assert.ok(ps[0].ecarts >= c.ECARTS);
// ce que toutes ont en commun ne compte pas : sans la part qui les distingue, rien ne ressort
const bruit = i => [1, 0.05 * Math.sin(i), 0.05 * Math.cos(2 * i), 0.05 * Math.sin(3 * i + 1), 0.05 * Math.cos(5 * i), 0.05 * Math.sin(7 * i + 2)];
const pareilles = Array.from({ length: 12 }, (_, i) => ({ idv: 'p' + i, vb: bruit(i) }));
const q2 = { idv: 'q2', vb: bruit(20) };
assert.ok(pareilles.every(x => c.cosinus(x.vb, q2.vb) > 0.98));
assert.equal(c.propositions(q2, [...pareilles, q2], pareilles.slice(0, 3)).length, 0, 'cosinus brut proche de 1 partout, mais rien ne ressort');
// le mot : par analogie, une autre vidéo
const motCour = { ...cour, vm: vec(0, 0, 0, 0, 0, 1) };
const r3 = { ...refs[3], vm: vec(0, 0, 0, 0, 0, 1) };   // son mot à elle ressemble au mien
const autresRefs = refs.map(r => (r.idv === 'r3' ? r3 : r));
const ps2 = c.propositions(motCour, [...autresRefs, sim, motCour], [sim, ...autresRefs]);
assert.deepEqual(ps2.map(p => [p.par, p.capture.idv]), [['contenu', 's'], ['mot', 'r3']]);
// peu de captures : un seuil fixe, haut
assert.equal(c.ressortante([{ idv: 'a' }], [{ idv: 'a' }], () => 0.5), null);
assert.equal(c.ressortante([{ idv: 'a' }], [{ idv: 'a' }], () => 0.6).capture.idv, 'a');

// les captures gardées : mise à jour par numéro, l'heure de la première garde reste
const s = stock();
c.noterCapture({ idv: '5', t: 100, ecran: 'x' }, s);
c.noterCapture({ idv: '5', t: 200, ecran: 'y' }, s);
assert.deepEqual(c.lireCaptures(s), [{ idv: '5', t: 100, ecran: 'y' }]);
c.changerCapture('5', { mot: 'beau' }, s);
assert.equal(c.lireCaptures(s)[0].mot, 'beau');
for (let i = 0; i < c.CAPTURES_MAX + 10; i++) c.noterCapture({ idv: 'n' + i, t: 1000 + i }, s);
assert.equal(c.lireCaptures(s).length, c.CAPTURES_MAX, 'les plus récentes seulement');

// ce qui attend la page : posé quand les deux cartes sont là
const s2 = stock();
assert.ok(c.lierEnAttente('1', '2', 50, s2));
c.lierEnAttente('2', '1', 60, s2);
c.lierEnAttente('2', '3', 70, s2);
assert.equal(c.lireLiensAttente(s2).length, 2, 'pas deux fois la même paire');
c.versoEnAttente('1', 'mon mot', s2); c.versoEnAttente('1', 'mon mot', s2); c.versoEnAttente('1', 'encore', s2);
assert.equal(c.lireVersosAttente(s2)['1'], 'mon mot\nencore');
assert.equal(c.tailleMaillage('1', [{ a: 'ecrit:9', b: 'https://x/video/7' }, { a: 'ecrit:3', b: 'ecrit:9' }], c.lireLiensAttente(s2),
  k => ({ 'ecrit:3': '3' })[k] || (k.match(/video\/(\d+)/) || [])[1] || null), 5, '1-2-3 en attente, 3-9-7 posés');
const poses = [], versos = [];
const r = c.resoudre({ lienDe: id => ({ 1: 'ecrit:1', 2: 'ecrit:2' })[id] || null, relier: (p, q) => poses.push([...p[0], q]), verso: (l, t) => versos.push([l, t]), stock: s2 });
assert.deepEqual(r, { liens: 1, versos: 1 });
assert.deepEqual(poses, [['ecrit:1', 'ecrit:2', 50]]);
assert.deepEqual(versos, [['ecrit:1', 'mon mot\nencore']]);
assert.deepEqual(c.lireLiensAttente(s2).map(l => l.a + l.b), ['23'], 'la 3 n\'est pas encore là : le lien attend');
assert.deepEqual(c.lireVersosAttente(s2), {});

assert.equal(c.ilYa(0, 12 * 6e4), 'il y a 12 min');
assert.equal(c.ilYa(0, 3 * 36e5), 'il y a 3 h');
assert.ok(c.extrait({ legende: 'x'.repeat(200) }).endsWith('…'));
assert.ok(c.phrase({ par: 'mot', score: 0.6, ecarts: 3.14 }, { auteur: 'a', t: 0 }, 3, 12 * 6e4).includes('par ton mot, ressort de 3,1 écarts'));

// le même auteur, quel que soit le sens ; la plus récente de la série
const sa = [{ idv: 'u1', t: 1, auteur: 'Boulange' }, { idv: 'u2', t: 2, auteur: 'boulange' }, { idv: 'u3', t: 3, auteur: 'autre' }];
const pa = c.propositions({ idv: 'u4', auteur: 'boulange' }, sa, sa);
assert.deepEqual(pa.map(p => [p.par, p.capture.idv]), [['auteur', 'u2']]);
assert.equal(c.propositions({ idv: 'u4', auteur: 'boulange' }, sa, sa, new Set(['u2'])).map(p => p.capture.idv)[0], 'u1');
assert.ok(c.phrase(pa[0], sa[1], 1, 6e4 * 10).startsWith('Du même auteur, @boulange'));
// la générosité : 3 par défaut, 5 la plus généreuse
assert.deepEqual(c.reglages(3), { ecarts: c.ECARTS, seuilSeul: c.SEUIL_SEUL, scoreMin: c.SCORE_MIN });
assert.ok(c.reglages(5).ecarts < c.reglages(3).ecarts && c.reglages(1).ecarts > c.reglages(3).ecarts);
const sg = stock();
assert.equal(c.lireGenerosite(sg), 3); c.ecrireGenerosite(4.5, sg); assert.equal(c.lireGenerosite(sg), 4.5);
assert.equal(c.ressortante([{ idv: 'a' }], [{ idv: 'a' }], () => 0.4, { reglage: c.reglages(5) }).capture.idv, 'a', 'généreuse : 0,4 suffit avec peu de captures');

// toute la comparaison, vecteurs simulés
const s3 = stock();
const T = 1e12;
for (let i = 0; i < 10; i++) c.noterCapture({ idv: 'x' + i, t: T + i * 1000, ecran: 'Autre chose ' + i }, s3);
c.noterCapture({ idv: 'pain1', t: T + 20000, ecran: 'levain du matin' }, s3);
c.noterCapture({ idv: 'pain2', t: T + 30000, ecran: 'mon levain du dimanche' }, s3);
const empreinte = t => 'h' + t.length + t;
const vectoriser = async textes => textes.map(t => /levain/.test(t) ? vec(1, 0, 0.3, 0, 0, 0) : vec(0, 1, Math.cos(t.length), Math.sin(t.length), 0, 0));
const neuves = await c.comparer({ idv: 'pain2', vectoriser, legende: async () => '', empreinte, stock: s3, maintenant: T + 31000 });
assert.deepEqual(neuves.map(p => [p.vers, p.par]), [['pain1', 'contenu']]);
assert.equal((await c.comparer({ idv: 'pain2', vectoriser, legende: async () => '', empreinte, stock: s3 })).length, 0, 'pas reproposée');
assert.equal(c.lirePropositions(s3).length, 1);
console.log('capture-liens : ok');
