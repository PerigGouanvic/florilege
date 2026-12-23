// node outils/tests/test_aires.mjs
// Les aires de Flora, la logique : la phrase, l'aire et ses versions, le flair, le frein à
// l'avidité. Thèmes et cartes inventés.
import assert from 'node:assert/strict';
import { lirePhrase, uneSeuleLigne, direPhrase, etatVide, garderPhrase, phraseCourante, themesNommes, deplacerTheme, horsPhrase, naitre, prolonger,
  vider, defaire, lesPrises, derniersDepots, cartesDe, repondre, mesure, preparer, flairer, direReponse, direAire, REGLAGES } from '../../docs/app/aires.js';

const essai = (nom, f) => { f(); console.log('ok', nom); };
const geler = (o) => { if (o && typeof o === 'object' && !ArrayBuffer.isView(o)) { Object.freeze(o); Object.values(o).forEach(geler); } return o; };

// ------------------------------------------------------------------ la phrase
const NETTE = 'Jardinage | 10 | la terre où je tiens\nViolon | 50 | ce que je travaille\nMarées | 90 ? | ce qui vient sans moi';

essai('la phrase nette', () => {
  const p = lirePhrase(NETTE);
  assert.deepEqual(p.themes.map((t) => [t.theme, t.place, t.incertain]), [['Jardinage', 10, false], ['Violon', 50, false], ['Marées', 90, true]]);
  assert.equal(p.themes[0].raison, 'la terre où je tiens');
  assert.equal(direPhrase(p), 'De gauche à droite : Jardinage · Violon · Marées ?');
});
essai('la réponse d’une autre IA, telle quelle', () => {
  const p = lirePhrase(`Voici le classement de tes thèmes :

- **Marées** | **90 ?** | *ce qui vient sans moi*
2. Violon | 50/100 | ce que je travaille
• \`Jardinage\` | 10 % | la terre
> Cuisine | ~32,5 | le lundi | et le mardi

Dis-moi si tu veux d'autres thèmes !`);
  assert.deepEqual(p.themes.map((t) => [t.theme, t.place, t.incertain]), [['Jardinage', 10, false], ['Cuisine', 32.5, false], ['Violon', 50, false], ['Marées', 90, true]]);
  assert.equal(p.themes[1].raison, 'le lundi | et le mardi');
  assert.equal(p.rejets.length, 0);
});
essai('un tableau Markdown', () => {
  const p = lirePhrase('| Thème | Place | Raison |\n|:---|:---:|---|\n| Jardinage | 10 | la terre |\n| Violon | 50? | |');
  assert.deepEqual(p.themes.map((t) => [t.theme, t.place, t.incertain]), [['Jardinage', 10, false], ['Violon', 50, true]]);
  assert.equal(p.rejets.length, 0);
});
essai('un tableau copié une fois mis en forme (des tabulations)', () => {
  const p = lirePhrase('Thème\tPlace\tRaison\nJardinage\t10\tla terre\nViolon\t50 ?\t');
  assert.deepEqual(p.themes.map((t) => [t.theme, t.place, t.incertain, t.raison]), [['Jardinage', 10, false, 'la terre'], ['Violon', 50, true, '']]);
  assert.equal(lirePhrase('un\tdeux\ntrois\tquatre'), null);
});
essai('une ligne seule se reconnaît, pour ne pas partir à l’IA', () => {
  assert.equal(uneSeuleLigne('Jardinage | 10 | seul'), true);
  for (const m of [NETTE, 'a | b', 'bonjour', 'Regarde :\nPommes | 3 | kilos']) assert.equal(uneSeuleLigne(m), false, m);
});
essai('ce qui n’est pas lisible est redit, pas deviné', () => {
  const p = lirePhrase(NETTE + '\nCuisine | au milieu | le lundi\nPlongée | 140 | trop loin\nviolon | 70 | en double');
  assert.equal(p.themes.length, 3);
  assert.equal(p.rejets.length, 3);
  assert.match(direPhrase(p), /Je n'ai pas su lire : « Cuisine \| au milieu/);
});
essai('un message ordinaire n’est pas une phrase', () => {
  for (const m of ['', 'montre-moi tous les liens', 'a | b', 'Jardinage | 10 | seul', 'ls | grep 10 | wc\nps | head | tail']) assert.equal(lirePhrase(m), null);
});
essai('recoller garde l’ancienne et déplace les aires', () => {
  let e = garderPhrase(etatVide(), lirePhrase(NETTE), 1);
  e = naitre(e, { theme: 'violon', cartes: ['a', 'b'], t: 2 }).etat;
  const f = garderPhrase(geler(e), lirePhrase('Violon | 70\nJardinage | 5'), 3);
  assert.equal(f.phrases.length, 2);
  assert.equal(f.phrases[0].themes[1].place, 50);
  assert.equal(phraseCourante(f).t, 3);
  assert.equal(f.aires[0].place, 70);
  assert.equal(garderPhrase(f, lirePhrase('Violon | 70\nJardinage | 5'), 4), f);   // la même : rien de neuf
  const g = garderPhrase(f, lirePhrase('Jardinage | 5\nMarées | 90'), 5);
  assert.deepEqual(horsPhrase(g).map((a) => [a.theme, a.place]), [['Violon', 70]]);   // l'aire reste, à sa dernière place
});
essai('déplacer un thème : une version de plus, et l’aire suit', () => {
  let e = garderPhrase(etatVide(), lirePhrase(NETTE), 1);
  e = geler(naitre(e, { theme: 'Marées', cartes: ['a', 'b'], t: 2 }).etat);
  const ordre = (x) => phraseCourante(x).themes.map((t) => t.theme);
  const f = deplacerTheme(e, { theme: 'marées', cote: 'gauche', de: 'Violon' }, 3);
  assert.deepEqual(ordre(f), ['Jardinage', 'Marées', 'Violon']);
  assert.deepEqual(phraseCourante(f).themes.map((t) => t.place), [10, 30, 50]);
  assert.equal(phraseCourante(f).themes[1].incertain, false);   // la personne vient de le dire
  assert.equal(phraseCourante(f).themes[1].raison, 'ce qui vient sans moi');
  assert.equal(f.phrases.length, 2); assert.equal(f.aires[0].place, 30);
  assert.deepEqual(ordre(deplacerTheme(f, { theme: 'Jardinage', cote: 'droite', de: 'Violon' }, 4)), ['Marées', 'Violon', 'Jardinage']);
  assert.deepEqual(ordre(deplacerTheme(f, { theme: 'Violon', cote: 'debut' }, 4)), ['Violon', 'Jardinage', 'Marées']);
  assert.deepEqual(ordre(deplacerTheme(f, { theme: 'Jardinage', cote: 'fin' }, 4)), ['Marées', 'Violon', 'Jardinage']);
  assert.equal(deplacerTheme(f, { theme: 'Violon', cote: 'fin' }, 4), f);   // il y est déjà
  assert.equal(deplacerTheme(f, { theme: 'Plongée', cote: 'fin' }, 4), f);
  // défaire revient à la phrase d'avant, l'aire avec
  const d = defaire(f, 3);
  assert.deepEqual(ordre(d), ['Jardinage', 'Violon', 'Marées']); assert.equal(d.aires[0].place, 90);
});
essai('reconnaître le thème dans ses mots', () => {
  const e = garderPhrase(etatVide(), lirePhrase('Marées | 90\nMarées et lune | 95\nViolon | 50'), 1);
  assert.deepEqual(themesNommes(e, 'marees').map((t) => t.theme), ['Marées']);
  assert.deepEqual(themesNommes(e, 'ces cartes sont mon violon').map((t) => t.theme), ['Violon']);
  assert.deepEqual(themesNommes(e, 'lune').map((t) => t.theme), ['Marées et lune']);
  assert.deepEqual(themesNommes(e, 'mes violons').map((t) => t.theme), ['Violon']);   // singulier, pluriel
  assert.deepEqual(themesNommes(e, 'plongée'), []);
});

// -------------------------------------------------------------------- l'aire
essai('une aire naît, garde ses versions, et une carte n’a qu’une aire', () => {
  let e = garderPhrase(etatVide(), lirePhrase(NETTE), 1);
  assert.equal(naitre(e, { theme: 'Plongée', cartes: ['a', 'b'], t: 2 }).erreur, 'theme');
  assert.equal(naitre(e, { theme: 'Violon', cartes: ['a', 'a'], t: 2 }).erreur, 'cartes');
  e = naitre(e, { theme: 'Violon', cartes: ['a', 'b', 'c'], t: 2 }).etat;
  const r = naitre(geler(e), { theme: 'Jardinage', cartes: ['c', 'd'], t: 3 });
  assert.deepEqual(r.otees, [{ theme: 'Violon', n: 1 }]);
  const [v, j] = r.etat.aires;
  assert.deepEqual(cartesDe(v), ['a', 'b']); assert.deepEqual(cartesDe(v, 1), ['a', 'b', 'c']);   // sa version d'avant
  assert.deepEqual(cartesDe(j), ['c', 'd']); assert.equal(j.place, 10);
  const s = naitre(r.etat, { theme: 'Violon', cartes: ['x', 'y'], t: 4 }).etat;
  assert.deepEqual(cartesDe(s.aires[0]), ['a', 'b', 'x', 'y']);   // un second ensemble s'ajoute
  assert.deepEqual(s.aires[0].versions.at(-1), { t: 4, plus: ['x', 'y'], moins: [] });   // une version ne garde que la différence
  // défaire la naissance de Jardinage rend sa carte à Violon ; vider garde l'histoire
  const d = defaire(r.etat, 3);
  assert.deepEqual(d.aires.map((a) => [a.theme, cartesDe(a)]), [['Violon', ['a', 'b', 'c']]]);
  const w = vider(s, 'violon', 5);
  assert.deepEqual(cartesDe(w.aires[0]), []); assert.deepEqual(cartesDe(w.aires[0], 3), ['a', 'b', 'x', 'y']);
  assert.deepEqual([...lesPrises(w)], ['c', 'd']);
});
essai('une carte n’a qu’un oui, et le geste le plus récent l’emporte', () => {
  let e = garderPhrase(etatVide(), lirePhrase(NETTE), 1);
  e = naitre(e, { theme: 'Violon', cartes: ['a', 'b'], t: 2 }).etat;
  e = naitre(e, { theme: 'Jardinage', cartes: ['c', 'd'], t: 2 }).etat;
  e = repondre(e, { carte: 'n', theme: 'Violon', oui: true, t: 3 });
  assert.ok(lesPrises(e).has('n'));
  const f = repondre(e, { carte: 'n', theme: 'Jardinage', oui: true, t: 4 });
  assert.deepEqual(f.reponses.map((r) => [r.theme, r.oui]), [['Jardinage', true]]);
  const g = prolonger(e, [['c', 'n']], 5).etat;   // reliée à la main au jardin : le oui du violon tombe
  assert.deepEqual(g.reponses, []); assert.deepEqual(cartesDe(g.aires[1]), ['c', 'd', 'n']);
});
essai('les derniers dépôts : ceux qui ont un sens, hors des aires ; les autres comptés à part', () => {
  const c = (id, depose, v = [1]) => ({ id, depose, v });
  const l = [c('vieux', 1), c('agenda', null), c('a', 5), c('b', 6, null), c('pris', 7), c('d', 8), c('demain', 99), c('avant', 0.5, null)];
  const r = derniersDepots(l, new Set(['pris']), { n: 2, maintenant: 10 });
  assert.deepEqual(r.depots.map((x) => x.id), ['d', 'a']);
  assert.deepEqual(r.sans.map((x) => x.id), ['b']); assert.equal(r.depuis, 5);
  assert.deepEqual(derniersDepots([c('b', 6, null)], new Set()), { depots: [], sans: [c('b', 6, null)], depuis: null });
});
essai('les liens faits à la main prolongent, un pont n’entre nulle part', () => {
  let e = garderPhrase(etatVide(), lirePhrase(NETTE), 1);
  e = naitre(e, { theme: 'Violon', cartes: ['a', 'b'], t: 2 }).etat;
  e = naitre(e, { theme: 'Jardinage', cartes: ['c', 'd'], t: 2 }).etat;
  e = repondre(e, { carte: 'n', theme: 'Violon', oui: false, t: 3 });
  const r = prolonger(geler(e), [['b', 'n'], ['n', 'm'], ['a', 'p'], ['p', 'c'], ['loin', 'ailleurs']], 4);
  assert.deepEqual(cartesDe(r.etat.aires[0]).sort(), ['a', 'b', 'm', 'n']);
  assert.deepEqual(cartesDe(r.etat.aires[1]), ['c', 'd']);
  assert.deepEqual(r.ponts, ['p']);
  assert.equal(r.etat.reponses.length, 0);   // relier à la main lève l'ancien non
  const encore = prolonger(r.etat, [['b', 'n']], 5).etat;
  assert.equal(encore.aires[0].versions.length, 2);   // rien de neuf, pas de version
});

// ------------------------------------------------------------------- le flair
let graine = 20261223;
const alea = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
const normal = () => Math.sqrt(-2 * Math.log(alea())) * Math.cos(2 * Math.PI * alea());
const D = 256, vec = (f = () => normal()) => Float32Array.from({ length: D }, (_, k) => f(k));
const COMMUN = { video: vec(), conversation: vec() };
// Une carte : ce que toute sa sorte a en commun, son sujet, et son grain à elle.
const carte = (id, sorte, sujet, force = 1, commun = sorte === 'video' ? 3 : 1) => ({ id, sorte,
  v: vec((k) => commun * COMMUN[sorte][k] + force * (sujet ? sujet[k] : 0) + normal()) });
const SUJET = { violon: vec(), jardin: vec(), marees: vec() };
const SUJETS = Array.from({ length: 40 }, () => vec());
const fond = (n) => Array.from({ length: n }, (_, i) => carte('f' + i, i % 2 ? 'video' : 'conversation', SUJETS[i % 40]));
const serie = (nom, n, sorte, sujet, force) => Array.from({ length: n }, (_, i) => carte(nom + i, sorte, sujet, force));
const ids = (l) => l.map((c) => c.id);
const poser = (themes) => Object.entries(themes).reduce((e, [theme, cartes]) => naitre(e, { theme, cartes, t: 2 }).etat, garderPhrase(etatVide(), lirePhrase(NETTE), 1));

const violon = serie('v', 8, 'video', SUJET.violon), jardin = serie('j', 6, 'conversation', SUJET.jardin);
const neuves = [...serie('nv', 5, 'video', SUJET.violon), ...serie('nj', 5, 'video', SUJET.jardin)];
const entre = carte('entre', 'video', SUJET.violon.map((x, k) => (x + SUJET.jardin[k])), 1);
const aveugle = { id: 'aveugle', sorte: 'video' };
const espace = [...fond(1200), ...violon, ...jardin, ...neuves, entre, aveugle];
const P = preparer(espace);
const base = geler(poser({ Violon: ids(violon), Jardinage: ids(jardin) }));

essai('une seule la réclame, avec sa raison ; d’une sorte à l’autre aussi', () => {
  const f = flairer(P, base, ids(neuves));
  // Elle peut s'abstenir sur une carte, jamais se tromper d'aire.
  const dites = f.reponses.filter((r) => r.reponse === 'reclamee');
  for (const r of dites) assert.equal(r.theme, r.carte.startsWith('nv') ? 'Violon' : 'Jardinage');
  assert.ok(dites.length >= 8, `${dites.length} sur 10`);
  assert.match(direReponse(f.reponses[0], (id) => id), /^\*\*Violon\*\* la réclame : proche de « v\d », que tu y as mise\.$/);
  assert.match(direAire(f.aires[0]), /j'en reconnais 8 sur 8\.$/);
});
essai('deux se la disputent : aucune place n’est calculée entre elles', () => {
  const [r] = flairer(P, base, ['entre']).reponses;
  assert.equal(r.reponse, 'disputee');
  assert.deepEqual(r.entre.map((s) => s.theme).sort(), ['Jardinage', 'Violon']);
  assert.ok(!('place' in r) && !('x' in r));
  assert.match(direReponse(r, (id) => id), /^Deux aires se la disputent : /);
});
essai('aucune n’en veut ; sans vecteur, elle le dit', () => {
  const l = serie('e', 60, 'video', null), Q = preparer([...espace, ...l]);
  const n = flairer(Q, base, ids(l)).reponses.filter((r) => r.reponse !== 'aucune').length;
  assert.ok(n <= 3, `${n} étrangères sur 60 réclamées`);
  assert.equal(flairer(P, base, ['aveugle']).reponses[0].reponse, 'sans vecteur');
});
essai('une aire serrée dont rien ne s’approche ne réclame presque rien', () => {
  const seul = vec(), l = serie('s', 8, 'video', seul, 2), Q = preparer([...fond(1200), ...l]);
  const f = flairer(Q, poser({ Marées: ids(l) }), ids(fond(1200)));
  assert.equal(f.aires[0].muette, undefined);
  assert.ok(f.reponses.filter((r) => r.reponse === 'reclamee').length <= 3);
});
essai('un vecteur d’une autre longueur ne se compare pas', () => {
  const Q = preparer([...espace, { id: 'court', sorte: 'video', v: new Float32Array(64).fill(1) }]);
  assert.equal(flairer(Q, base, ['court']).reponses[0].reponse, 'sans vecteur');
});
essai('les cartes d’une aire ne sont pas des dépôts à flairer', () => {
  assert.equal(flairer(P, base, ids(violon)).reponses.length, 0);
});
essai('flairer n’apprend rien et ne change rien', () => {
  const a = flairer(P, base, ids(neuves)), b = flairer(P, base, ids(neuves));
  assert.deepEqual(a, b);   // `base` est gelé : la moindre écriture aurait échoué
});
essai('un non éloigne ses semblables, un oui les rapproche, et c’est compté', () => {
  const faux = vec(), pres = SUJET.violon.map((x, k) => x + faux[k]);
  const f1 = carte('faux1', 'video', pres), f2 = carte('faux2', 'video', pres);
  const Q = preparer([...espace, f1, f2]);
  assert.equal(flairer(Q, base, ['faux2']).reponses[0].theme, 'Violon');
  let e = repondre(base, { carte: 'faux1', theme: 'Violon', oui: false, part: 0.01, t: 5 });
  const r = flairer(Q, e, ['faux2', 'nv0', 'faux1']).reponses;
  assert.equal(r[0].reponse, 'aucune'); assert.deepEqual(r[0].refus, ['Violon']);
  assert.equal(r[1].theme, 'Violon');       // le non n'a pas éteint l'aire
  assert.equal(r[2].reponse, 'aucune');     // la carte refusée n'est pas reproposée
  e = repondre(e, { carte: 'faux1', theme: 'Violon', oui: true, t: 6 });   // il change d'avis
  const [encore] = flairer(Q, e, ['faux2']).reponses;
  assert.equal(encore.theme, 'Violon');
  assert.match(direReponse(encore, (id) => id), /proche de « faux1 », à qui tu as dit oui\.$/);
  assert.deepEqual(mesure(e), [{ theme: 'Violon', oui: 1, non: 0 }]);
});

// --------------------------------------------------------- le frein à l'avidité
const grand = fond(2000), PG = preparer(grand);
const reclamees = (cartes) => {
  const f = flairer(PG, poser({ Marées: cartes }), ids(grand));
  return { n: f.reponses.filter((r) => r.reponse === 'reclamee').length, aire: f.aires[0] };
};
essai('FREIN : une aire faite de n’importe quoi se tait', () => {
  for (const n of [10, 40, 150, 400]) {
    // Une carte par sujet, puis deux, puis dix : de plus en plus large.
    const pris = ids(grand.slice().sort(() => alea() - 0.5).slice(0, n)), r = reclamees(pris);
    assert.ok(r.n <= REGLAGES.part * 2000, `${n} cartes disparates en réclament ${r.n}`);
    console.log(`   ${n} cartes au hasard : reconnues ${r.aire.reconnues}/${r.aire.lues}, ${r.aire.muette ? 'se tait' : 'réclame ' + r.n}`);
  }
});
essai('FREIN : une aire large mais vraie ne dépasse jamais sa part, là où un seuil fixe avale tout', () => {
  for (const nS of [1, 5, 15, 30]) {
    const pris = [];
    for (let s = 0; s < nS; s++) pris.push(...ids(grand.filter((_, i) => i % 40 === s).slice(0, 12)));
    const r = reclamees(pris), dedans = new Set(pris);
    // Le témoin : « assez proche d'une de ses cartes », seuil réglé pour bien marcher sur un seul sujet.
    const temoin = grand.filter((c) => !dedans.has(c.id) && pris.some((p) => {
      const a = PG.rang.get(c.id) * D, b = PG.rang.get(p) * D; let q = 0; for (let k = 0; k < D; k++) q += PG.M[a + k] * PG.M[b + k]; return q > 0.35;
    })).length;
    console.log(`   ${nS} sujets, ${pris.length} cartes : réclame ${r.n} (seuil fixe : ${temoin})`);
    assert.ok(r.n <= REGLAGES.part * 2000 + 1, `${nS} sujets : ${r.n}`);
    if (nS === 1) assert.ok(r.n >= 10, 'une aire serrée doit garder du flair');
    if (nS === 30) assert.ok(temoin > 800, 'le témoin doit avaler, sinon l’essai ne prouve rien');
  }
});
console.log('aires : ok');
