// node outils/tests/test_revue.mjs
// La revue des amas : garder un groupe, qui en est, ce qui pourrait y entrer (et pas ce
// qu'on a renvoyé), le reste libre ; l'ordre de la revue. Vecteurs inventés.
import assert from 'node:assert/strict';
import { lireGroupesAmas, ecrireGroupesAmas, nouveauGroupe, nouveauCentre, ajouterAuGroupe, partager, centreEtSeuil, ordreDeRevue,
  sansLaSorte, retirerDuGroupe, effacerGroupe, CLE_GROUPES_AMAS, PROPOSEES } from '../../docs/app/revue.js';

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
// la ressemblance de chaque membre, alignée, du plus central au moins central (pour le nettoyer)
const rm = part2.groupes[0].rMembres;
assert.equal(rm.length, 7);
assert.ok(rm.every((r, k) => !k || r <= rm[k - 1]) && rm[0] > 0.5, 'rMembres : ' + rm);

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

// ─── l'ordre de la revue : la plus centrale d'abord, puis les plus proches (ou, pour
// nettoyer, les plus douteuses) ───
const cartesOrdre = [{ n: 'a', ressemblance: 0.7 }, { n: 'b', ressemblance: 0.95 }, { n: 'c', ressemblance: 0.4 }, { n: 'd', ressemblance: 0.8 }];
const o = ordreDeRevue(cartesOrdre);
assert.equal(o.centrale.n, 'b');
assert.deepEqual(o.suite.map(x => x.n), ['d', 'a', 'c']);
assert.deepEqual(ordreDeRevue(cartesOrdre, { douteuses: true }).suite.map(x => x.n), ['c', 'a', 'd']);
assert.deepEqual(ordreDeRevue([]), { centrale: null, suite: [] });

// ─── un centre d'intérêt : nommé, il cherche les plus proches de son nom ───
const gc = { groupes: [] };
const nomPhysique = vecteur(0, 0.05);   // le vecteur du nom « physique fondamentale »
const c1 = nouveauCentre(gc, { nom: ' Physique fondamentale ', vecteur: nomPhysique, maintenant: 5 });
assert.equal(c1.nom, 'Physique fondamentale');
assert.equal(c1.seuil, null);
assert.deepEqual(c1.cles, []);
assert.equal(c1.requete.length, D);
// sans seuil : ses PROPOSEES libres les plus proches, la physique d'abord
const pc = partager(tous, gc, { proposees: 10 });
assert.equal(pc.groupes[0].cherche, true);
assert.equal(pc.groupes[0].candidats.length, 10);
assert.ok(pc.groupes[0].candidats.slice(0, 8).every(c => c.e.cle.startsWith('ecrit:physique')), pc.groupes[0].candidats.map(c => c.e.cle));
assert.equal(pc.libres.length, tous.length - 10);
assert.equal(PROPOSEES, 30);
// deux cartes vues et gardées, une renvoyée : encore sans seuil ; le centre, le nom et elles
ajouterAuGroupe(gc, c1.id, { elements: physique.slice(0, 2), exclues: [physique[2].cle] });
assert.equal(gc.groupes[0].seuil, null);
const pc2 = partager(tous, gc, { proposees: 10 });
assert.equal(pc2.groupes[0].membres.length, 2);
assert.equal(pc2.groupes[0].cherche, true);
assert.ok(!pc2.groupes[0].candidats.some(c => c.e.cle === physique[2].cle), 'la renvoyée n\'est plus proposée');
assert.ok(pc2.groupes[0].candidats.slice(0, 5).every(c => c.e.cle.startsWith('ecrit:physique')));
// trois de plus : il a un seuil, et ne propose plus que ce qui le dépasse
ajouterAuGroupe(gc, c1.id, { elements: physique.slice(3, 6), membres: physique.slice(0, 2) });
assert.ok(gc.groupes[0].seuil > 0.3, gc.groupes[0].seuil);
const pc3 = partager(tous, gc);
assert.equal(pc3.groupes[0].cherche, false);
assert.equal(pc3.groupes[0].membres.length, 5);
assert.ok(pc3.groupes[0].candidats.length >= 1 && pc3.groupes[0].candidats.every(c => c.e.cle.startsWith('ecrit:physique')), pc3.groupes[0].candidats);
// les membres présents refont le centre : un centre gardé faux ne trompe pas
const faux = JSON.parse(JSON.stringify(gc));
faux.groupes[0].centre = Array.from(vecteur(1, 0));   // celui du jardin
assert.ok(partager(tous, faux).groupes[0].candidats.every(c => c.e.cle.startsWith('ecrit:physique')));

// un groupe trop large (des cartes mêlées : son seuil tombe, il voudrait tout prendre) ne
// cache pas à un nouveau centre ce qui en a le sens (Perig, 12 déc., « astrologie »)
const gl = { groupes: [] };
const astro = Array.from({ length: 6 }, () => element('astro', 7));
const melange = [physique[0], jardin[0], egaree, astro[0]];
const large = nouveauGroupe(gl, { nom: 'Mêlé', elements: melange });
large.seuil = -1;   // (comme celui des 1 622 candidates)
const toutes = [...tous, ...astro];
assert.ok(partager(toutes, gl).groupes[0].candidats.some(c => c.e.cle.startsWith('ecrit:astro')), 'le groupe large prend l\'astrologie');
nouveauCentre(gl, { nom: 'astrologie', vecteur: vecteur(7, 0.05) });
const pl = partager(toutes, gl, { proposees: 5 });
assert.deepEqual(pl.groupes[1].candidats.map(c => c.e.cle).sort(), astro.slice(1).map(e => e.cle).sort(), pl.groupes[1].candidats.map(c => c.e.cle));
assert.ok(!pl.groupes[0].candidats.some(c => c.e.cle.startsWith('ecrit:astro')), 'proposées au centre, plus au groupe large');
assert.ok(!pl.libres.some(e => e.cle.startsWith('ecrit:astro')));
// deux centres : une carte n'est proposée qu'à un
nouveauCentre(gl, { nom: 'astres', vecteur: vecteur(7, 0.05) });
const pl2 = partager(toutes, gl, { proposees: 5 });
assert.ok(!pl2.groupes[2].candidats.some(c => pl2.groupes[1].candidats.some(d => d.e === c.e)));

// ─── nettoyer un groupe : une intruse en sort, et ne lui est plus proposée ; effacer ───
const gn = { groupes: [] };
const intruse = jardin[0];
nouveauGroupe(gn, { nom: 'Physique', elements: [...physique.slice(0, 5), intruse] });
assert.equal(partager(tous, gn).groupes[0].membres.length, 6);
const seuilAvant = gn.groupes[0].seuil;
retirerDuGroupe(gn, 1, { elements: [intruse], restantes: [...physique.slice(0, 5), intruse] });
assert.equal(gn.groupes[0].cles.length, 5);
assert.ok(!gn.groupes[0].liens.includes(intruse.cartes[0].lien));
assert.ok(gn.groupes[0].exclues.includes(intruse.cle));
assert.ok(gn.groupes[0].seuil > seuilAvant, [seuilAvant, gn.groupes[0].seuil]);   // plus net, plus exigeant
const pn = partager(tous, gn);
assert.equal(pn.groupes[0].membres.length, 5);
assert.ok(!pn.groupes[0].candidats.some(c => c.e.cle === intruse.cle));
assert.equal(retirerDuGroupe(gn, 99, { elements: [] }), null);
assert.ok(effacerGroupe(gn, 1));
assert.deepEqual(gn.groupes, []);
assert.equal(effacerGroupe(gn, 1), false);
// sans la sorte : le vecteur d'avant reste (v0), pour chercher le passage d'une conversation
assert.ok(sansLaSorte(tous).every((e, k) => e.v0 && Math.abs(e.v0[0] - tous[k].v[0] / Math.hypot(...tous[k].v)) < 1e-5));

// ─── sans ce que chaque sorte a en commun ───
// des vidéos et des conversations : chaque sorte a son axe commun (fort), le sujet un autre
const D2 = 32, base = (sorte, sujet, j) => { const v = new Float32Array(D2); v[sorte] = 2; v[4 + sujet] = 1; v[10 + (j % 20)] = 0.3; return v; };
const els = [];
for (let j = 0; j < 40; j++) els.push({ cle: 'video' + j, v: base(0, j % 2, j), cartes: [{ genre: 'vidéo TikTok' }] });
for (let j = 0; j < 40; j++) els.push({ cle: 'conv' + j, v: base(1, j % 2, j + 7), cartes: [{ genre: 'conversation' }] });
els.push({ cle: 'note', v: base(2, 0, 3), cartes: [{ genre: 'note' }] });   // une sorte trop petite : la moyenne de toutes
const scal = (a, b) => a.reduce((s, x, j) => s + x * b[j], 0);
const parCle = l => new Map(l.map(e => [e.cle, e.v]));
const brut = parCle(els.map(e => ({ ...e, v: e.v.map(x => x / Math.hypot(...e.v)) }))), net = parCle(sansLaSorte(els));
// avant : une vidéo ressemble plus à une vidéo d'un autre sujet qu'à une conversation du même sujet
assert.ok(scal(brut.get('video0'), brut.get('video1')) > scal(brut.get('video0'), brut.get('conv0')));
// après : le sujet l'emporte sur la sorte
assert.ok(scal(net.get('video0'), net.get('conv0')) > 0.5 && scal(net.get('video0'), net.get('video1')) < 0, [scal(net.get('video0'), net.get('conv0')), scal(net.get('video0'), net.get('video1'))]);
assert.ok(Math.abs(Math.hypot(...net.get('note')) - 1) < 1e-5);
assert.equal(sansLaSorte(els).length, els.length);
// deux cartes qui ne ressemblent à rien ne se mettent pas à se ressembler
const seules = [...els, { cle: 'pain', v: (() => { const v = new Float32Array(D2); v[30] = 1; return v; })(), cartes: [{ genre: 'note' }] },
  { cle: 'garage', v: (() => { const v = new Float32Array(D2); v[31] = 1; return v; })(), cartes: [{ genre: 'note' }] }];
const net2 = parCle(sansLaSorte(seules));
assert.ok(Math.abs(scal(net2.get('pain'), net2.get('garage'))) < 0.05, scal(net2.get('pain'), net2.get('garage')));
assert.equal(sansLaSorte(els)[0].cartes, els[0].cartes, 'les cartes restent les mêmes');

console.log('revue des amas : groupes gardés, membres, candidats, renvoyées, stockage, ordre ; centres d\'intérêt ; sans la sorte — ok');
