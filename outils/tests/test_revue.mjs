// node outils/tests/test_revue.mjs
// La revue des amas : garder un groupe, qui en est, ce qui pourrait y entrer (et pas ce
// qu'on a renvoyé), le reste libre ; l'ordre de la revue. Vecteurs inventés.
import assert from 'node:assert/strict';
import { lireGroupesAmas, ecrireGroupesAmas, nouveauGroupe, ajouterAuGroupe, partager, centreEtSeuil, ordreDeRevue,
  CLE_GROUPES_AMAS } from '../../docs/app/revue.js';

// des sujets : un axe chacun, un peu de bruit (déterministe)
let graine = 7;
const hasard = () => ((graine = (graine * 16807) % 2147483647) / 2147483647) - 0.5;
const D = 64;
const vecteur = (axe, bruit = 0.25) => { const v = new Float32Array(D); v[axe] = 1; for (let j = 0; j < D; j++) v[j] += bruit * hasard(); return v; };
let k = 0;
const element = (sujet, axe, bruit) => { k++; return { cle: `ecrit:${sujet}${k}`, v: vecteur(axe, bruit), cartes: [{ lien: `ecrit:${k}`, t: k, titre: `${sujet} ${k}` }] }; };
const physique = Array.from({ length: 8 }, () => element('physique', 0));
const jardin = Array.from({ length: 6 }, () => element('jardin', 1));
const egaree = element('pain', 5);

// ─── garder un groupe ───
const g = { groupes: [] };
const p1 = nouveauGroupe(g, { nom: '  La physique ', elements: physique.slice(0, 5), exclues: [jardin[0].cle], maintenant: 1 });
assert.equal(p1.id, 1);
assert.equal(p1.nom, 'La physique');
assert.equal(p1.cles.length, 5);
assert.deepEqual(p1.liens, physique.slice(0, 5).map(e => e.cartes[0].lien));
assert.equal(p1.centre.length, D);   // tronqué à 256 au plus
assert.ok(p1.seuil > 0.5 && p1.seuil < 1, p1.seuil);

// ─── partager : les membres, les candidats (les autres de physique), le reste libre ───
const tous = [...physique, ...jardin, egaree];
const part = partager(tous, g);
assert.equal(part.groupes.length, 1);
assert.equal(part.groupes[0].membres.length, 5);
assert.deepEqual(part.groupes[0].candidats.map(c => c.e.cle).sort(), physique.slice(5).map(e => e.cle).sort());
assert.ok(part.groupes[0].candidats.every((c, j, l) => !j || l[j - 1].ressemblance >= c.ressemblance), 'du plus proche au moins proche');
assert.equal(part.libres.length, 7);   // le jardin et l'égarée
assert.ok(!('centre' in part.groupes[0]));

// renvoyée pendant la revue des candidats : jamais reproposée à ce groupe, libre
ajouterAuGroupe(g, 1, { elements: physique.slice(5, 7), exclues: [physique[7].cle], membres: physique.slice(0, 5) });
const part2 = partager(tous, g);
assert.equal(part2.groupes[0].membres.length, 7);
assert.equal(part2.groupes[0].candidats.length, 0);
assert.ok(part2.libres.some(e => e.cle === physique[7].cle));

// un second groupe : un candidat va à celui dont il est le plus proche
const j2 = nouveauGroupe(g, { nom: 'Le jardin', elements: jardin.slice(0, 4) });
assert.equal(j2.id, 2);
const part3 = partager([...tous, element('jardin', 1)], g);
assert.equal(part3.groupes[1].candidats.length, 3);   // deux du jardin, et le nouveau
assert.ok(part3.groupes[0].candidats.every(c => c.e.cle.startsWith('ecrit:physique')));
assert.ok(part3.libres.some(e => e.cle === egaree.cle) && !part3.libres.some(e => e.cle.startsWith('ecrit:jardin')));

// une carte reconnue par son lien, même si sa clé a changé (un verso écrit change le texte)
const change = { ...physique[0], cle: 'ecrit:autre-texte' };
assert.equal(partager([change], g).groupes[0].membres.length, 1);

// ─── le stockage ───
const memoire = () => { const m = new Map(); return { getItem: x => m.get(x) ?? null, setItem: (x, v) => m.set(x, String(v)) }; };
const s = memoire();
assert.deepEqual(lireGroupesAmas(s), { groupes: [] });
assert.ok(ecrireGroupesAmas(g, s));
const relu = lireGroupesAmas(s);
assert.equal(relu.groupes.length, 2);
assert.equal(partager(tous, relu).groupes[0].membres.length, 7, 'relu du téléphone, il reconnaît les siens');
assert.deepEqual(lireGroupesAmas({ getItem: () => '{oups' }), { groupes: [] });
assert.equal(CLE_GROUPES_AMAS, 'florilege-groupes-amas-v1');

// ─── centre et seuil ───
assert.equal(centreEtSeuil([]), null);
const seul = centreEtSeuil([vecteur(3, 0)]);
assert.ok(Math.abs(seul.seuil - 0.9) < 1e-6);

// ─── l'ordre de la revue : la plus centrale d'abord, puis les plus douteuses ───
const o = ordreDeRevue([{ n: 'a', ressemblance: 0.7 }, { n: 'b', ressemblance: 0.95 }, { n: 'c', ressemblance: 0.4 }, { n: 'd', ressemblance: 0.8 }]);
assert.equal(o.centrale.n, 'b');
assert.deepEqual(o.suite.map(x => x.n), ['c', 'a', 'd']);
assert.deepEqual(ordreDeRevue([]), { centrale: null, suite: [] });

console.log('revue des amas : groupes gardés, membres, candidats, renvoyées, stockage, ordre — ok');
