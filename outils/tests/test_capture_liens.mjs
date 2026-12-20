// node outils/tests/test_capture_liens.mjs
// Lier dès la capture : le texte lu à l'écran trié, la série, la plus proche, ce qui attend la page.
import assert from 'node:assert/strict';
import * as c from '../../docs/app/capture-liens.js';

const stock = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };

// le texte de l'écran : ni onglets, ni compteurs, ni doublons
const ecran = ['Pour toi', 'Suivis', '12,3K', '458', 'Partager', '@inventee', 'Une recette de pain au levain #pain #levain', 'son original - inventee', '3 j', 'Une recette de pain au levain #pain #levain', 'Ajouter un commentaire...'].join('\n');
assert.deepEqual(c.nettoyerEcran(ecran).split('\n'), ['@inventee', 'Une recette de pain au levain #pain #levain', 'son original - inventee']);
assert.equal(c.texteCapture({ mot: 'à refaire dimanche', legende: 'Pain au levain', ecran }).split('\n')[0], 'à refaire dimanche', 'le mot de la personne d\'abord');

// la série : on remonte tant que rien d'autre n'a été déposé entre deux captures
const h = 36e5;
const caps = [{ idv: '1', t: 0 }, { idv: '2', t: 30 * h }, { idv: '3', t: 31 * h }, { idv: '4', t: 32 * h }];
assert.deepEqual(c.serie(caps, caps[3], []).map(x => x.idv), ['3', '2', '1'], 'sans limite d\'heures');
assert.deepEqual(c.serie(caps, caps[3], [10 * h]).map(x => x.idv), ['3', '2'], 'une note entre 1 et 2 coupe la série');
assert.deepEqual(c.serie(caps, caps[3], [31.5 * h]).map(x => x.idv), [], 'une note juste avant : la série commence ici');
assert.deepEqual(c.heuresAutres([{ t: 5, pastille: true }, { t: 7 }, { t: 9, recu: 11 }]), [7, 11]);

// la plus proche, au-dessus du seuil, sauf les refusées
const cour = { idv: '9', v: [1, 0, 0] };
const cand = [{ idv: 'a', v: [0.9, 0.1, 0] }, { idv: 'b', v: [0.6, 0.8, 0] }, { idv: 'c', v: [0, 0, 1] }, { idv: 'd' }];
assert.equal(c.plusProche(cour, cand).capture.idv, 'a');
assert.equal(c.plusProche(cour, cand, { sauf: new Set(['a']) }).capture.idv, 'b');
assert.equal(c.plusProche(cour, cand, { sauf: new Set(['a', 'b']) }), null, 'c est trop loin, d n\'a pas de vecteur');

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
console.log('capture-liens : ok');
