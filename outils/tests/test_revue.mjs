// node outils/tests/test_revue.mjs
// La revue des amas : garder un groupe, qui en est, ce qui pourrait y entrer (et pas ce
// qu'on a renvoyé), le reste libre ; l'ordre de la revue. Vecteurs inventés.
import assert from 'node:assert/strict';
import { lireGroupesAmas, ecrireGroupesAmas, nouveauGroupe, nouveauCentre, ajouterAuGroupe, partager, centreEtSeuil, ordreDeRevue,
  sansLaSorte, baseSansSorte, projeter, retirerDuGroupe, effacerGroupe, CLE_GROUPES_AMAS, PROPOSEES, SEUIL_MIN, demandeDeRevue, noter, choisir, affiner, FOND_ECARTS } from '../../docs/app/revue.js';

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
assert.equal(part.libres.length, 10);   // les cartes d'aucun groupe, candidates comprises (elles restent aux amas : « 4c »)
assert.equal(typeof part.groupes[0].w, 'function', 'le vecteur d\'une carte pour ce groupe, pour affiner pendant la revue');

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
assert.ok(part3.libres.some(e => e.cle === egaree.cle) && part3.libres.length === tous.length + 1 - 7 - 4, part3.libres.length);   // moins les membres des deux groupes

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
assert.deepEqual(pc.groupes[0].candidats.map(c => c.e.cle).sort(), physique.map(e => e.cle).sort(), 'ce qui ressort du fond seulement, pas dix pour faire le compte');
assert.equal(pc.libres.length, tous.length);   // proposées, pas prises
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
// cache pas à un nouveau centre ce qui en a le sens (Perig, 12 déc.)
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
assert.ok(pl.libres.some(e => e.cle.startsWith('ecrit:astro')));   // proposées, elles restent aux amas
// deux centres : une carte n'est proposée qu'à un
nouveauCentre(gl, { nom: 'astres', vecteur: vecteur(7, 0.05) });
const pl2 = partager(toutes, gl, { proposees: 5 });
assert.ok(!pl2.groupes[2].candidats.some(c => pl2.groupes[1].candidats.some(d => d.e === c.e)));

// le plancher : un seuil effondré ne descend pas sous SEUIL_MIN (même gardé avant le plancher)
assert.ok(centreEtSeuil([vecteur(0, 0), vecteur(1, 0), vecteur(2, 0), vecteur(3, 0)]).seuil >= SEUIL_MIN);
const gp = { groupes: [] };
nouveauGroupe(gp, { nom: 'Mêlé', elements: [physique[0], jardin[0]] }).seuil = -1;
assert.ok(partager([physique[0], jardin[0], egaree], gp).groupes[0].candidats.length === 0, 'l\'égarée ne lui ressemble pas assez');

// une conversation, pour un groupe, est représentée par son passage le plus proche
// (« 4a ») : sa moyenne parle d'autre chose, un de ses passages du sujet du groupe
const convMelee = { cle: 'uuid-conv', v: vecteur(9, 0.05), cartes: [{ lien: 'conv:1', t: 1, genre: 'conversation' }] };
const gv = { groupes: [] };
nouveauGroupe(gv, { nom: 'Physique', elements: physique.slice(0, 5) });
assert.ok(!partager([...tous, convMelee], gv).groupes[0].candidats.some(c => c.e === convMelee), 'par sa moyenne, elle n\'en est pas');
const parPassage = new Map([[gv.groupes[0].id, new Map([['uuid-conv', vecteur(0, 0.1)]])]]);
const pv = partager([...tous, convMelee], gv, { vecteurs: parPassage });
assert.ok(pv.groupes[0].candidats.some(c => c.e === convMelee), 'par son passage, elle pourrait y entrer');

// la base des sortes, et un vecteur projeté hors d'elle (pour les passages des conversations)
const sortes = [...Array.from({ length: 40 }, (_, j) => ({ v: (() => { const v = vecteur(j % 3, 0.1); v[20] += 2; return v; })(), cartes: [{ genre: 'vidéo' }] }))];
const baseS = baseSansSorte(sortes, { min: 30 });
assert.equal(baseS.length, 1);
assert.ok(Math.abs(projeter((() => { const v = new Float32Array(D); v[20] = 1; v[0] = 1; return v; })(), baseS)[20]) < 0.3, 'la direction de la sorte, ôtée');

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

// ressortir du fond : un millier de cartes à peine plus proches que les autres ne sont pas
// proposées ; les conversations (jugées par leur meilleur passage, toutes plus proches) sont
// comparées entre elles
{
  const axe = (a, b) => { const v = new Float32Array(D); v[a] = 1; v[b] += 0; return v; };
  const centreX = axe(10);
  const carte = (genre, r, n) => { const v = new Float32Array(D); v[10] = r; v[11 + (n % 40)] = Math.sqrt(1 - r * r); return { cle: `${genre}:${n}`, v, cartes: [{ lien: `${genre}:${n}`, genre }] }; };
  const pool = [];
  for (let n = 0; n < 1000; n++) pool.push(carte('vidéo', 0.1 + 0.12 * hasard(), n));            // le fond des vidéos : 0,1 ± 0,06
  for (let n = 0; n < 300; n++) pool.push(carte('conversation', 0.35 + 0.1 * hasard(), n));       // le fond des conversations, plus haut
  const vraies = [carte('vidéo', 0.6, 5001), carte('vidéo', 0.65, 5002), carte('conversation', 0.85, 5003), carte('conversation', 0.9, 5004)];
  pool.push(...vraies);
  const w = e => e.v, notes = noter(pool, centreX, w);
  const prises = choisir(notes, { seuil: 0.2 });
  assert.deepEqual(prises.map(c => c.e.cle).sort(), vraies.map(e => e.cle).sort(), prises.length + ' : ' + prises.slice(0, 8).map(c => c.e.cle + ' ' + c.ecart));
  assert.ok(notes.filter(n => n.r >= 0.2).length > 300, 'au seul seuil, des centaines');
  assert.ok(prises.every(c => c.ecart >= FOND_ECARTS) && prises[0].ecart >= prises.at(-1).ecart);
  // un centre qui cherche : au plus ses proposées, seulement ce qui ressort
  assert.ok(choisir(notes, { proposees: 30 }).length < 30);
  // affiner : avec les cartes gardées, le centre se refait ; ce qui est vu ne revient pas
  const f = affiner({ requete: Array.from(centreX), cartes: [vraies[0]], pool, w, vues: new Set([vraies[0].cle]), proposees: 10 });
  assert.equal(f.seuil, null, 'moins de trois cartes : il cherche encore');
  assert.ok(!f.suite.some(c => c.e === vraies[0]) && f.suite.length <= 10 && f.suite.some(c => c.e === vraies[1]));
  const f3 = affiner({ cartes: vraies.slice(0, 3), pool, w, vues: new Set(vraies.slice(0, 3).map(e => e.cle)) });
  assert.ok(f3.seuil != null && f3.suite.some(c => c.e === vraies[3]), 'dès trois, ses cartes et leur seuil');
}

// par lots (Perig : « une batch récente, puis la précédente ») : le lot qu'on traite d'abord,
// puis ceux d'avant ; jamais les plus récents
{
  const c = (lot, ecart, n) => ({ e: { cle: 'k' + n, lot, cartes: [{ lien: 'l' + n }] }, r: 0.9, ecart });
  const notes = [c(1, 20, 1), c(0, 5, 2), c(0, 9, 3), c(2, 30, 4), c(1, 6, 5)];
  assert.deepEqual(choisir(notes, { seuil: 0.2 }).map(x => x.e.cle), ['k3', 'k2', 'k1', 'k5', 'k4']);
  assert.deepEqual(choisir(notes, { seuil: 0.2, lot: 1 }).map(x => x.e.cle), ['k1', 'k5', 'k4']);
  assert.deepEqual(choisir(notes, { proposees: 2 }).map(x => x.e.cle), ['k3', 'k2'], 'un centre : ses 30, le récent d\'abord');
  assert.deepEqual(ordreDeRevue(choisir(notes, { seuil: 0.2 })).suite.map(x => x.e.cle), ['k2', 'k1', 'k5', 'k4']);
  // partager : les candidates du lot 1 et d'avant seulement
  const gp = { groupes: [] };
  nouveauGroupe(gp, { nom: 'La physique', elements: physique.slice(0, 5) });
  const parLots = tous.map((e, k) => ({ ...e, lot: physique.indexOf(e) === 5 ? 0 : 1 }));
  const pp = partager(parLots, gp, { lot: 1 });
  assert.deepEqual(pp.groupes[0].candidats.map(x => x.e.cle).sort(), physique.slice(6).map(e => e.cle).sort());
  assert.deepEqual(partager(parLots, gp).groupes[0].candidats.map(x => x.e.cle)[0], physique[5].cle, 'au lot 0 : la récente d\'abord');
}

// la revue demandée en mots
{
  const gs = [{ id: 'a', nom: 'Jardin' }, { id: 'p', nom: 'Physique fondamentale' }, { id: 'pf', nom: 'Physique' }];
  const d = t => demandeDeRevue(t, gs);
  for (const t of ['revue', 'Passe en revue les groupes', 'passer en revue mes groupes', 'montre mes groupes', 'la revue des amas'])
    assert.deepEqual(d(t), { id: null, quoi: 'lecture' }, t);
  assert.deepEqual(d('revois jardin'), { id: 'a', quoi: 'menu' });
  assert.deepEqual(d('groupe physique'), { id: 'pf', quoi: 'menu' });
  assert.deepEqual(d('nettoie le groupe jardin'), { id: 'a', quoi: 'nettoyer' });
  assert.deepEqual(d('ajoute des cartes à physique fondamentale'), { id: 'p', quoi: 'ajouter' }, 'le nom le plus long');
  for (const t of ['jardin', 'où est mon jardin ?', 'au revoir', 'refais les groupes en 8', 'centre d\'intérêt : jardin', 'ajoute une fleur', 'revue de presse sur le climat ou les élections, tu peux chercher ?'])
    assert.equal(d(t), null, t);
}

console.log('revue des amas : groupes gardés, membres, candidats, renvoyées, stockage, ordre ; centres d\'intérêt ; sans la sorte ; la revue demandée en mots — ok');
