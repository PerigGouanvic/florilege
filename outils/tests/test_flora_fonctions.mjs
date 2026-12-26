// Une fiche par fonction (docs/app/flora-fiches.js) : ce qu'elle fait, où elle en est, ses gestes, ce qui ne
// part jamais à l'IA. Cet essai refuse une fonction incomplète : un titre du manuel sans fiche ni raison,
// une commande prise avant l'IA qui n'a pas de nom, un état privé qui sort.
// node outils/tests/test_flora_fonctions.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
const APP = new URL('../../docs/app/', import.meta.url), lire = f => fs.readFileSync(new URL(f, APP), 'utf8');
const casier = new Map();
globalThis.localStorage = { getItem: k => (casier.has(k) ? casier.get(k) : null), setItem: (k, v) => casier.set(k, String(v)), removeItem: k => casier.delete(k) };
const F = await import(new URL('flora-fonctions.js?v=' + lire('flora-fiches.js').match(/flora-fonctions\.js\?v=([\w-]+)/)[1], APP));
await import(new URL('flora-fiches.js', APP));
const { mesurer, lots } = await import('../soi/mesurer.mjs');

// ── ce que les titres du manuel n'ont pas à suivre, et pourquoi ──
// Une fonction nouvelle va dans flora-fiches.js, ou ici avec sa raison.
const RIEN_A_SUIVRE = (await import('../soi/rien-a-suivre.mjs')).default;
const titres = [...lire('manuel.md').matchAll(/^### (.+)$/gm)].map(m => m[1].trim().replace(/^[🟢🟡🟠🔴]\s*/u, '')), guide = lire('guide.md');
const deFiche = new Map(F.toutes().flatMap(f => F.lesTitres(f).map(t => [t, f.nom])));
for (const t of titres) {
  assert.ok(deFiche.has(t) || RIEN_A_SUIVRE[t], `« ${t} » est au manuel : lui faire une fiche dans docs/app/flora-fiches.js, ou dire dans outils/soi/rien-a-suivre.mjs pourquoi il n'y a rien à suivre`);
}
for (const t of Object.keys(RIEN_A_SUIVRE)) assert.ok(titres.includes(t), `« ${t} » (rien-a-suivre.mjs) n'est plus au manuel`);
for (const [t, nom] of deFiche) { assert.ok(titres.includes(t), `la fiche ${nom} : « ${t} » n'est pas au manuel`); assert.ok(guide.includes(`### ${t}`), `« ${t} » n'est pas au guide`); }

// ── une fiche entière ──
for (const f of F.toutes()) {
  const qui = `la fiche « ${f.nom} »`;
  assert.ok(f.quoi, `${qui} ne dit pas ce que c'est`);
  assert.ok(f.etat || f.deLaCarte || f.sansEtat, `${qui} ne dit ni où elle en est, ni pourquoi elle n'a rien à dire`);
  assert.ok(f.phrase || f.sansGeste, `${qui} ne se lance pas, et ne dit pas pourquoi`);
  assert.ok(!f.phrase || f.bouton, `${qui} se lance, mais n'a pas de bouton`);
  assert.ok(['mots', 'etat', 'rien'].includes(f.memoire), `${qui} ne dit pas ce qui en reste avec l'IA`);
  if (f.prive) assert.equal(f.memoire, 'rien', `${qui} est privée : rien n'en reste`);
  if (!f.sansEtat) {
    assert.ok(f.forts?.length, `${qui} n'a pas de mots pour la nommer`);
    const c = F.comprendre(f.question);
    assert.ok(c?.sur && c.nom === f.nom && c.veut === 'etat', `${qui} : on ne la reconnaît pas à sa propre question (${JSON.stringify(c)})`);
  }
}
// ce que seule la carte voit, la page le dit
const page = lire('florilege.js') + lire('flora.js');
for (const f of F.toutes()) if (f.deLaCarte) assert.match(page, new RegExp(`declarer\\(\\{ nom: '${f.nom}', etat:`), `personne ne dit où en est « ${f.nom} »`);

// ── chaque commande prise avant l'IA porte le nom de sa fiche ──
for (const fichier of fs.readdirSync(APP).filter(x => x.endsWith('.js'))) {
  const t = lire(fichier), n = [...t.matchAll(/(?<![\w.]|function )(?:flora\.|a\.|o\.)?intercepter(?:\?\.)?\((?!f, |texte\))/g)];
  for (const m of n) {
    // l'étiquette ferme l'appel : la première, avant la commande suivante
    const suite = t.slice(m.index + m[0].length), fin = suite.search(/intercepter(?:\?\.)?\(/);
    const nom = (fin < 0 ? suite : suite.slice(0, fin)).match(/\{[^{}\n]*\bnom: '([\w-]+)'[^{}\n]*\}\)/)?.[1];
    assert.ok(nom, `${fichier} : une commande sans nom (${t.slice(m.index, m.index + 90).replace(/\s+/g, ' ')}…)`);
    assert.ok(F.fiche(nom), `${fichier} : la commande « ${nom} » n'a pas de fiche`);
  }
}

// ── ce qui est privé ne sort pas ──
casier.set((await import(new URL('jardins.js' + (lire('flora-fiches.js').match(/jardins\.js(\?v=[\w-]+)/)?.[1] || ''), APP))).CLE, JSON.stringify([{ id: 'j1', nom: 'Le secret', mots: ['secret'], quand: 1 }]));
const prives = F.toutes().filter(f => f.prive).map(f => f.nom);
assert.deepEqual(prives.sort(), ['aires', 'jardins']);
const tout = await F.pourIA(F.toutes().map(f => f.nom));
assert.doesNotMatch(tout, /jardin|secret|\baires?\b/i, 'rien des jardins ni des aires');
for (const n of prives) { assert.equal(await F.memoire(n, 'Le secret'), ''); assert.ok(!F.lancables().includes(n)); assert.ok(!F.suivies().includes(n)); }
assert.match(tout, /ACTION lancer \{"nom": "images"\}/);

// ── la dictée double des mots ──
for (const [a, b] of [['Où en en sont les doi', 'Où en sont les doi'], ['mes mes sessions', 'mes sessions'], ['où en où en est la la sauvegarde', 'où en est la sauvegarde'], ['nous nous sommes vus', 'nous nous sommes vus'], ['un deux trois', 'un deux trois']]) assert.equal(F.net(a), b);
assert.equal(F.net('très très\nbon'), 'très très\nbon');

// ── les phrases mêmes de la panne ──
for (const p of ['Il y a combien de DOI en tout', 'Où en en sont les doi']) { const c = F.comprendre(p); assert.ok(c.sur && c.nom === 'doi' && c.veut === 'etat', p); }
assert.equal(F.comprendre('il en reste combien ?', { dernier: 'liens' }).nom, 'liens');
assert.equal(F.comprendre('il en reste combien ?'), null);
for (const p of ['où en sont tes visites ?', 'quand est passée ta dernière visite ?', 'pourquoi il n\'y a pas eu de visite du passé ?', 'la visiteuse est où']) assert.equal(F.comprendre(p)?.nom, 'visites', p);
// la vie n'est pas une fonction
for (const p of ['j\'ai mis des fleurs dans mon jardin', 'ma fille a combien d\'années', 'mon rendez-vous chez le dentiste, c\'est quand', 'retrouve la photo du lac', 'le gardien a fait une belle sauvegarde', 'on refait la visite', 'reprends la visite', 'refais-moi visiter', 'c\'était quand la visite chez ma tante', 'ta visite m\'a fait plaisir, maman']) assert.ok(!F.comprendre(p)?.sur, p);

// ── ne sait pas, ou invente ──
assert.ok(F.ignore('Je ne sais pas où en est ta sauvegarde.')); assert.ok(!F.ignore('Ta sauvegarde date d\'hier.'));
assert.ok(F.inventeNombre('Il y en a 12.', '32 DOI reçus')); assert.ok(!F.inventeNombre('Il y en a 32.', '32 DOI reçus')); assert.ok(!F.inventeNombre('Aucun.', '32'));
assert.ok(F.veutExplication('comment je plie le temps ?')); assert.ok(!F.veutExplication('où en est la corbeille ?'));

// ── une page qui ne se lit pas d'ici : le dernier état vu, avec sa date ──
F.declarer({ nom: 'images', etat: () => '3 de tes 10 vidéos n\'ont pas encore d\'image.' });
await F.noterEtats({ maintenant: Date.UTC(2026, 11, 20, 15) });
F.declarer({ nom: 'images', etat: () => null });
assert.match((await F.etatDe('images')).dit, /^Quand Florilège s'est ouvert pour la dernière fois \(.+\) : 3 de tes 10 vidéos/);

// ── la mesure : deux lots écrits par quelqu'un qui n'avait pas vu le code (outils/soi/) ──
for (const f of lots()) {
  const { etat: e, faire: g, autre: o } = mesurer(JSON.parse(fs.readFileSync(f)));
  assert.ok(e.dite + e.jointe >= 0.95 * e.n, `où en est-elle : ${e.dite} dites + ${e.jointe} jointes sur ${e.n}`);
  assert.ok(g.dite + g.jointe >= 0.95 * g.n, `fais-le : ${g.dite} + ${g.jointe} sur ${g.n}`);
  assert.equal(o.prise, 0, 'une phrase de la vie prise pour une fonction');
}
assert.equal(lots().length, 2);
console.log(`ok : ${F.toutes().length} fiches, ${titres.length} titres du manuel`);
