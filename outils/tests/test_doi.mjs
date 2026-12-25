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
assert.match(doi.direRecus({ ajoutes: 31, site: 'exemple.org' }), /un champ vide sur exemple\.org\./);
assert.match(doi.direSite({ site: 'exemple.org', attente: [] }), /exemple\.org.*Il me manque la liste/);
assert.match(doi.direSite({ site: '', attente: ['a'] }), /tout champ qui se nomme DOI/);
assert.match(doi.direRecus({ ajoutes: 2, deja: 1, dejaColles: 3, acces: false }), /^2 DOI gardés \(1 y était déjà, 3 sont déjà collés\).*permission/);
assert.match(doi.direRecus({ ajoutes: 0, deja: 2, dejaColles: 0 }), /^Rien de neuf : 2 y étaient déjà\.$/);
assert.deepEqual(doi.choixEtat({ attente: ['a'], colles: [], pause: false }), [['pause', 'Arrêter']]);
assert.deepEqual(doi.choixEtat({ attente: ['a'], colles: ['b'], pause: true }), [['remettre', 'Remettre le dernier'], ['reprendre', 'Reprendre']]);
console.log('doi : ok');
