// node outils/tests/test_doi.mjs
// Les DOI confiés à Flora (docs/app/doi.js) : les reconnaître, savoir si c'est une liste, ce qu'on
// lui en dit. Données inventées. La réserve elle-même : essai_reserve.sh.
import assert from 'node:assert/strict';
import * as doi from '../../docs/app/doi.js';

// la ponctuation autour, les parenthèses à lui ou non, les adresses, les doubles
assert.deepEqual(doi.dans('Voir 10.1234/abc.5, (10.1234/def) et https://doi.org/10.1016/0006-2952(75)90405-0. Encore 10.1234/ABC.5 ; `10.5555/x_1`'),
  ['10.1234/abc.5', '10.1234/def', '10.1016/0006-2952(75)90405-0', '10.5555/x_1']);
assert.deepEqual(doi.dans('10.1002/(SICI)1097-0142(1999)85:3<1::AID-X>3.0'), ['10.1002/(SICI)1097-0142(1999)85:3'], 'limite connue : un vieux DOI à chevrons est coupé');
assert.deepEqual(doi.dans('version 10.4/2, 192.168.10.1234/x, rien'), []);
assert.deepEqual(doi.dans(null), []);

const liste = Array.from({ length: 31 }, (_, k) => `10.9999/invente.${k}`);
assert.equal(doi.dans(liste.join('\n')).length, 31);
assert.ok(doi.estListe(liste.join('\n')));
assert.ok(doi.estListe(liste.join(' ')));
assert.ok(doi.estListe(liste.slice(0, 5).map(d => `Un titre inventé\nUne revue\n2001\n${d}\n`).join('\n')), 'chacun avec son titre');
assert.ok(!doi.estListe(liste.slice(0, 2).join('\n')), 'deux : pas une liste');
assert.ok(!doi.estListe(Array(60).fill('Un paragraphe inventé.').join('\n') + liste.slice(0, 4).join('\n')), 'un article qui en cite');

const dit = t => { const c = doi.comprendre(t); return c && [c.geste, c.arg ?? '']; };
assert.deepEqual(dit('où en sont les DOI ?'), ['etat', '']);
assert.deepEqual(dit('mes DOI'), ['etat', '']);
// comme on parle, et comme la dictée l'écrit : les deux premières viennent du téléphone (25 déc.)
for (const t of ['Il y a combien de DOI en tout', 'Où en en sont les doi', 'il reste combien de DOI ?', 'tu en es où avec les DOI', 'combien de DOI il reste', 'as-tu perdu mes DOI ?', 'tu as encore les DOI ?',
  'les DOI sont-ils tous collés', 'c\'est quoi le prochain DOI', 'Flora, tu as combien de DOI à coller', 'est-ce que tu as gardé les DOI', 'les DOI, ça avance ?', 'où sont rendus les DOI, il en reste ?'])
  assert.equal(dit(t)?.[0], 'etat', t);
for (const t of ['montre-moi la liste des DOI', 'quels DOI attendent ?', 'affiche tous les DOI']) assert.deepEqual(dit(t), ['etat', 'tous'], t);
// sans les nommer, seulement quand elle vient d'en parler
for (const t of ['il en reste combien ?', 'et il y en a combien en tout ?', 'tu en es où ?', 'combien ?']) {
  assert.equal(doi.comprendre(t), null, t);
  assert.equal(doi.comprendre(t, { suite: true })?.geste, 'etat', t);
}
for (const t of ['combien de photos en janvier ?', 'quand est mon rendez-vous ?', 'où en est ma conversation sur le piano ?', 'merci']) assert.equal(doi.comprendre(t, { suite: true }), null, t);
// une question de savoir, ou sur les cartes : à l'IA
for (const t of ['c\'est quoi un DOI ?', 'comment je te donne des DOI ?', 'montre-moi mes conversations sur les DOI', 'combien de notes parlent des DOI ?', 'tu dois encore reprendre', 'combien tu me dois ?', 'je dois combien']) assert.equal(dit(t), null, t);
// demandé poliment, ou à l'infinitif
assert.deepEqual(dit('peux-tu arrêter les DOI'), ['pause', '']);
assert.deepEqual(dit('est-ce que tu peux remettre le dernier DOI ?'), ['remettre', '']);
assert.deepEqual(dit('tu peux vider les DOI'), ['vider', '']);
// un ou deux DOI, dits à la main
assert.deepEqual(dit('10.9999/invente.4'), ['ajouter', ['10.9999/invente.4']]);
assert.deepEqual(dit('https://doi.org/10.9999/invente.4, 10.9999/invente.5'), ['ajouter', ['10.9999/invente.4', '10.9999/invente.5']]);
assert.deepEqual(dit('ajoute 10.9999/invente.4'), ['ajouter', ['10.9999/invente.4']]);
assert.deepEqual(dit('as-tu déjà 10.9999/invente.4 ?'), ['un', '10.9999/invente.4']);
assert.deepEqual(dit('remets le dernier DOI'), ['remettre', '']);
assert.deepEqual(dit('remets 10.9999/invente.4'), ['remettre', '10.9999/invente.4']);
assert.deepEqual(dit('remets tous les DOI'), ['toutRemettre', '']);
assert.deepEqual(dit('arrête les doi'), ['pause', '']);
assert.deepEqual(dit('reprends les DOI'), ['reprendre', '']);
assert.deepEqual(dit('vide les DOI'), ['vider', '']);
assert.deepEqual(dit('garde ces DOI'), ['garder', '']);
assert.deepEqual(dit('colle les DOI sur exemple.org/chercher'), ['site', 'https://exemple.org/chercher']);
// le site, dit comme on parle, écrit ou dicté
for (const t of ['Flora, pour la suite, le site sera "https://exemple.org/"', 'Flora, pour la suite, le site sera « exemple.org »', 'pour la suite le site sera exemple.org.',
  'le site sera exemple point org', 'l\'adresse du service devient exemple.org', 'pour les DOI, le site est exemple.org', 'Dis Flora, désormais la page c\'est exemple.org'])
  assert.match(String(dit(t)), /^site,https:\/\/exemple\.org\/?$/, t);
assert.deepEqual(dit('oublie le site des DOI'), ['site', '']);
assert.deepEqual(dit('colle les DOI partout'), ['site', '']);
assert.deepEqual(dit('Flora, où en sont les DOI ?'), ['etat', '']);
for (const t of ['mon site est exemple.org', 'le site sera refait en janvier', 'le site exemple.org sera refait', 'que penses-tu du site exemple.org ?', 'la page sera longue']) assert.equal(dit(t), null, t);
for (const t of ['où dois-je aller ?', 'je dois 10 dollars', 'tu dois reprendre', 'que penses-tu de 10.9999/invente.4 ?', 'explique-moi à quoi sert un DOI', 'remets le bouquet'])
  assert.equal(dit(t), null, t);

// sans l'application, rien n'est promis
assert.equal(doi.possible(), false);
assert.equal(doi.attend(), false);
assert.match(doi.direRecus(null), /dernière version/);
assert.match(doi.direRecus({ ajoutes: 31, deja: 0, dejaColles: 0, acces: true }), /^31 DOI gardés\. J'en colle un/);
assert.match(doi.direRecus({ ajoutes: 31, site: 'exemple.org' }), /un champ est vide, sur exemple\.org\. Si tu l'effaces, je m'arrête\./);
assert.match(doi.direSite({ site: 'exemple.org', attente: [] }), /exemple\.org.*Il me manque la liste/);
assert.match(doi.direSite({ site: '', attente: ['a'] }), /tout champ qui se nomme DOI/);
assert.match(doi.direRecus({ ajoutes: 2, deja: 1, dejaColles: 3, acces: false }), /^2 DOI gardés \(1 y était déjà, 3 sont déjà collés\).*permission/);
assert.match(doi.direRecus({ ajoutes: 0, deja: 2, dejaColles: 0 }), /^Rien de neuf : 2 y étaient déjà\.$/);
assert.match(doi.direRecus({ ajoutes: 4, deja: 0, dejaColles: 0, attente: Array(32).fill('x') }), /^4 DOI gardés, 32 à coller en tout\./, 'le compte entier');
assert.match(doi.direRecus({ ajoutes: 0, deja: 4, attente: Array(32).fill('x') }), /32 à coller en tout/);
assert.match(doi.direEtat({ attente: Array(28).fill('10.1/x'), colles: Array(4).fill('10.1/y') }), /^32 DOI en tout : 28 à coller, 4 déjà collés\.\nLe prochain : 10\.1\/x/);
assert.match(doi.direEtat({ attente: [], colles: ['a', 'b'] }), /^2 DOI en tout : tous collés\./);
assert.match(doi.direEtat({ attente: ['a', 'b'], colles: [] }, true), /À coller :\n- a\n- b/);
assert.match(doi.direUn({ attente: ['a', 'B'], colles: ['c'] }, 'b'), /le 2e des 2/);
assert.match(doi.direUn({ attente: ['a'], colles: ['c'] }, 'c'), /déjà collé/);
assert.match(doi.direUn({ attente: ['a'], colles: [] }, 'z'), /^Non/);
// ce que l'IA sait : des nombres, jamais le nom du site
assert.match(doi.pourIA({ attente: ['a', 'b'], colles: ['c'], site: 'exemple.org' }), /3 DOI reçus en tout, 2 encore à coller, 1 déjà collés\..*déjà dit le site/);
assert.doesNotMatch(doi.pourIA({ attente: ['a'], colles: [], site: 'exemple.org' }), /exemple\.org/);
assert.match(doi.pourIA({ attente: [], colles: [] }), /vide/);
assert.deepEqual(doi.choixEtat({ attente: ['a'], colles: [], pause: false }), [['pause', 'Arrêter']]);
assert.deepEqual(doi.choixEtat({ attente: ['a'], colles: ['b'], pause: true }), [['remettre', 'Remettre le dernier'], ['reprendre', 'Reprendre']]);
// ── l'arrêter, dans n'importe quels mots (26 déc. : « même si je lui disais d'arrêter ») ──
for (const p of ['arrête', 'Arrête de coller', 'arrête ça', 'stop', 'STOP', 'Flora arrête', 'arrête de me coller des choses', 'ne colle plus rien', 'colle pus rien', 'arrête les DOI', 'je veux que tu arrêtes de coller des DOI',
  'peux-tu arrêter de coller ?', 'lâche mes cases', 'cesse de coller', 'c\'est assez', 'ok stop', 'arrête-toi', 'non arrête !', 'laisse-moi écrire', 'touche plus à mes cases', 'je t\'ai dit d\'arrêter', 'arrête tout', 'j\'veux pu que tu colles'])
  assert.ok(doi.veutArreter(p), p);
for (const p of ['arrête la visite', 'arrête ta mission', 'mon chum a arrêté de fumer', 'hier j\'ai arrêté au milieu du livre', 'colle ces trois cartes-là en une pile', 'bonjour', 'où en sont les doi', 'l\'arrêt d\'autobus est loin']) assert.ok(!doi.veutArreter(p), p);
assert.ok(doi.parleDeColler('tu me colles encore des affaires')); assert.ok(!doi.parleDeColler('la colle blanche est finie'));
assert.match(doi.direArret({ attente: ['a', 'b'], colles: [], pause: true }), /^C'est arrêté : je ne colle plus rien, nulle part\. 2 DOI restent de côté\..*Accessibilité/);
assert.match(doi.direArret({ attente: ['a'], colles: [], pause: false }), /pas réussi à m'arrêter.*Accessibilité/, 'jamais « c\'est arrêté » quand ce ne l\'est pas');
assert.match(doi.direArret(null), /Accessibilité/);
// une application qui recolle quand on efface : arrêtée dès qu'on la regarde, et après chaque geste
{
  const etat = { attente: ['10.1/a', '10.1/b'], colles: [], pause: false }, gestes = [];
  globalThis.window = { Florilege: { reserve: (g, a) => { gestes.push(g); if (g === 'pause') etat.pause = true; if (g === 'reprendre' || g === 'ajouter') etat.pause = false; return JSON.stringify({ ...etat, ajoutes: g === 'ajouter' ? 1 : undefined }); } } };
  let r = doi.geste('etat');
  assert.ok(r.ancienne && r.collait && r.pause && etat.pause); assert.ok(!doi.attend(), 'on n\'y propose pas « Coller les DOI ici »');
  r = doi.geste('ajouter', '["10.1/c"]'); assert.ok(etat.pause, 'arrêtée de nouveau'); assert.equal(r.ajoutes, 1);
  doi.geste('reprendre'); assert.ok(etat.pause);
  assert.deepEqual(doi.choixEtat(r).map(c => c[0]), ['version', 'vider']);
  delete globalThis.window;
}

console.log('doi : ok');
