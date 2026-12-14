// node outils/tests/test_lemmes_dehors.mjs
// Les lemmes dehors (lemmes-dehors.js) : l'ancre d'après le lasso, le texte de l'écrit,
// sa tête reconnue, le commentaire relu, ce que l'application reçoit pour retrouver le passage.
import assert from 'node:assert/strict';
import { ancre, texteLemme, estLemme, commentaire, pourAndroid, idEcrit, hote, fleurSVG, FLEUR_DEHORS, FLEUR_DEDANS } from '../../docs/app/lemmes-dehors.js';

// un lasso précis (Chrome donne la place des lettres) sur une page inventée
const lasso = {
  lasso: true, app: 'Chrome', paquet: 'com.android.chrome', url: 'https://www.exemple.org/essai/page.html', titre: 'Un essai  inventé',
  texte: 'Tout le paragraphe touché par la boucle, plus long que le passage.',
  passage: { texte: 'touché par la\n boucle', avant: 'Tout le paragraphe ', apres: ', plus long que le passage.', fin: 'touché par la boucle', precis: true },
};
const a = ancre(lasso);
assert.equal(a.citation, 'touché par la boucle', 'les blancs remis au propre');
assert.equal(a.fin, 'touché par la boucle');
assert.equal(a.avant, 'Tout le paragraphe');
assert.equal(a.apres, ', plus long que le passage.');
assert.equal(a.hote, 'exemple.org', 'le site sans www');
assert.equal(a.titre, 'Un essai inventé');
assert.ok(a.precis);
assert.equal(a.paquet, 'com.android.chrome');

// sans le passage précis : les textes touchés, la fin en est le bout
const b = ancre({ texte: 'Un texte entier qui sert de citation quand rien de plus fin ne vient de l\'application.', paquet: 'org.exemple.lecteur', app: 'Lecteur' });
assert.ok(!b.precis);
assert.equal(b.fin, b.citation.slice(-48));
assert.equal(b.hote, '', 'pas d\'adresse : pas de site');
assert.equal(ancre({ texte: '   ' }), null, 'rien d\'entouré : pas d\'ancre');
// le surligneur : la fin par son indice dans le texte du nœud, jusqu'à l'application
const s = ancre({ texte: 'Un passage surligné, inventé.', paquet: 'com.android.chrome', passage: { texte: 'Un passage surligné, inventé.', fin: 'surligné, inventé.', indice: 241, precis: true } });
assert.equal(s.indice, 241, 'l\'indice de la fin est gardé');
assert.equal(pourAndroid([{ t: 1, texte: '✿ Lemme', dehors: s }])[0].indice, 241, 'et passe à l\'application');
assert.equal('indice' in b, false, 'sans surligneur, pas d\'indice');

// le texte de l'écrit : la tête, le commentaire, la citation, l'adresse
const t = texteLemme('  Mon commentaire.\nSur deux lignes. ', a);
assert.equal(t.split('\n')[0], '✿ Lemme · Un essai inventé');
assert.ok(estLemme(t));
assert.ok(!estLemme('🌸 Fleur · 2026-12-14 03:00\nune fleur'));
assert.ok(!estLemme('Un lemme dans le texte, pas en tête'));
assert.equal(commentaire(t), 'Mon commentaire.\nSur deux lignes.');
assert.ok(t.includes('> « touché par la boucle »'));
assert.ok(t.trim().endsWith('https://www.exemple.org/essai/page.html'), 'la page s\'ouvre depuis la carte');
assert.ok(texteLemme('x', { ...a, citation: 'y'.repeat(900) }).includes('y'.repeat(600) + '…'), 'citation longue coupée dans le texte');
assert.equal(texteLemme('x', { ...a, titre: '' }).split('\n')[0], '✿ Lemme · exemple.org', 'sans titre : le site');

// ce que l'application reçoit : les seuls écrits qui portent une ancre
const ecrits = [
  { t: 1000, texte: 'une note' },
  { t: 2000, texte: t, dehors: a },
  { t: 2000, n: 1, texte: texteLemme('autre', b), dehors: b },
];
const l = pourAndroid(ecrits);
assert.equal(l.length, 2);
assert.equal(l[0].id, 'ecrit:2000');
assert.equal(l[1].id, 'ecrit:2000-1', 'le même identifiant que la carte (corbeille comprise)');
assert.equal(idEcrit(ecrits[2]), 'ecrit:2000-1');
assert.equal(l[0].fin, 'touché par la boucle');
assert.equal(l[0].apres, ', plus long que le passage.');
assert.equal(l[0].paquet, 'com.android.chrome');
assert.equal(l[0].hote, 'exemple.org');
assert.equal(l[1].fin.length, 48);
assert.equal(l[0].longueur, a.citation.length);
assert.deepEqual(pourAndroid([]), []);

// les deux fleurs : rose au cœur d'or dehors, or au cœur rose dedans
assert.notEqual(FLEUR_DEHORS.petale, FLEUR_DEDANS.petale);
assert.equal(FLEUR_DEHORS.petale, FLEUR_DEDANS.coeur, 'le rose passe au cœur dedans');
const svg = fleurSVG(FLEUR_DEDANS, 11);
assert.equal((svg.match(/<circle/g) || []).length, 6, 'cinq pétales, un cœur');

console.log('lemmes dehors : tout passe');
