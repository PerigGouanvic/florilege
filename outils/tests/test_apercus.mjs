// node outils/tests/test_apercus.mjs
// L'aperçu des liens notés : ce qu'on tire d'une page (titre, description, image),
// Instagram (page à intégrer, page de connexion), le texte de la carte.
// Pages inventées, adresses d'exemple.
import assert from 'node:assert/strict';
import { aApercevoir, pageALire, lireApercu, depuisMain, avecApercu, generique, legendeInstagram, decoder, metas }
  from '../../docs/app/apercus.js';
import { texteEcrit, elementsEcrits, cleEcrit } from '../../docs/app/vecteurs-elements.js';

// ─── quelles notes ───
const lien = 'https://www.example.org/article/jardins';
assert.equal(aApercevoir({ texte: lien, t: 1 }, lien), true);
assert.equal(aApercevoir({ texte: 'sans lien', t: 1 }, undefined), false);
assert.equal(aApercevoir({ texte: lien, t: 1, apercu: { vide: true } }, lien), false);   // déjà essayé
assert.equal(aApercevoir({ texte: lien, image: 'a.jpg' }, lien), false);
assert.equal(aApercevoir({ texte: 'https://vt.tiktok.com/ZS1/', partage: true }, 'https://vt.tiktok.com/ZS1/'), false);
assert.equal(aApercevoir({ texte: '🌸 Fleur · 2026-12-01 13:40\nvoir ' + lien }, lien), false);   // une fleur

// ─── la page à lire ───
assert.equal(pageALire(lien), lien);
assert.equal(pageALire('https://www.instagram.com/p/AbC_1-x/?igsh=xyz'), 'https://www.instagram.com/p/AbC_1-x/embed/captioned/');
assert.equal(pageALire('https://instagram.com/reel/RrR9/'), 'https://www.instagram.com/p/RrR9/embed/captioned/');
assert.equal(pageALire('https://www.instagram.com/une.personne/p/Zz9/'), 'https://www.instagram.com/p/Zz9/embed/captioned/');

// ─── une page ordinaire ───
assert.equal(decoder('L&#39;été &amp; l&rsquo;hiver &#x2014; &eacute;'), 'L\'été & l’hiver — é');
const article = `<html><head><title>Ignoré</title>
<meta property="og:site_name" content="Le Journal">
<meta content="Les jardins &amp; la pluie" property="og:title">
<meta name="description" content="moins bonne">
<meta property="og:description" content="Comment les jardins > les toits gardent l'eau.">
<meta property="og:image" content="/images/jardin.jpg?l=1&amp;h=2">
</head><body>…</body></html>`;
assert.equal(metas(article)['og:title'], 'Les jardins &amp; la pluie');
const a = lireApercu({ statut: 200, url: 'https://www.example.org/article/jardins', type: 'text/html', html: article }, lien);
assert.deepEqual(a, { site: 'Le Journal', titre: 'Les jardins & la pluie', description: 'Comment les jardins > les toits gardent l\'eau.',
  imageAdresse: 'https://www.example.org/images/jardin.jpg?l=1&h=2' });

// le <title> à défaut, et rien de plus
assert.deepEqual(lireApercu({ statut: 200, html: '<title>Un  titre\n seul</title>' }, lien), { site: 'example.org', titre: 'Un titre seul' });
// hors ligne, refusé, page vide, page qui ne dit que le nom du site : vide
assert.equal(lireApercu({ statut: 0 }, lien).vide, true);
assert.equal(lireApercu({ statut: 404, html: article }, lien).vide, true);
assert.equal(lireApercu({ statut: 200, html: '' }, lien).vide, true);
assert.equal(lireApercu({ statut: 200, html: '<title>Example</title>' }, lien).vide, true);
// le lien est une image : gardée telle quelle par l'application
assert.deepEqual(lireApercu({ statut: 200, type: 'image/jpeg', image: 'abc.jpg' }, lien), { site: 'example.org', image: 'abc.jpg' });

// ─── Instagram ───
assert.equal(generique('Instagram', 'Instagram', 'instagram.com'), true);
assert.equal(generique('Just a moment...', '', 'example.org'), true);
assert.equal(generique('Les jardins', 'Le Journal', 'example.org'), false);
const ig = 'https://www.instagram.com/p/AbC1/?igsh=1';
// la page de connexion : vide (la carte proposera de revoir le lien à la main)
const connexion = '<meta property="og:title" content="Instagram"><meta property="og:description" content="Create an account or log in to Instagram - Share what you\'re into.">';
assert.equal(lireApercu({ statut: 200, url: 'https://www.instagram.com/accounts/login/', html: connexion }, ig).vide, true);
// la page à intégrer : la légende, l'auteur, l'image
const integree = `<div class="EmbedHeader"><img class="EmbeddedMediaImage" alt="Photo" src="https://cdn.example.net/ig/1.jpg?a=1&amp;b=2"></div>
<div class="Caption"><a class="CaptionUsername" href="https://www.instagram.com/une.jardiniere/">une.jardiniere</a><br /><br />Les semis de tomates&nbsp;sont levés&#33;<br />#potager<div class="CaptionComments"><a>Voir les 12 commentaires</a></div></div>`;
assert.deepEqual(lireApercu({ statut: 200, url: pageALire(ig), html: integree }, ig),
  { site: 'instagram.com', titre: '@une.jardiniere', description: 'Les semis de tomates sont levés!\n#potager', imageAdresse: 'https://cdn.example.net/ig/1.jpg?a=1&b=2' });
// la légende dans les données de la page, à défaut
const donnees = `<script>window.__additionalDataLoaded('extra',{"shortcode_media":{"owner":{"id":"1","username":"un.cuisinier"},"display_url":"https:\\/\\/cdn.example.net\\/ig\\/2.jpg","edge_media_to_caption":{"edges":[{"node":{"text":"Pain au levain \\u00e0 la maison\\nrecette"}}]}}});</script>`;
assert.deepEqual(lireApercu({ statut: 200, html: donnees }, ig),
  { site: 'instagram.com', titre: '@un.cuisinier', description: 'Pain au levain à la maison\nrecette', imageAdresse: 'https://cdn.example.net/ig/2.jpg' });
// la description de la page publique
assert.deepEqual(legendeInstagram('1,234 likes, 56 comments - une.marcheuse on December 1, 2026: "La crête au matin". '),
  { auteur: 'une.marcheuse', texte: 'La crête au matin' });
assert.deepEqual(lireApercu({ statut: 200, html: '<meta property="og:title" content="Une Marcheuse on Instagram: &quot;La crête&quot;"><meta property="og:description" content="12 likes, 3 comments - une.marcheuse on December 1, 2026: &quot;La crête au matin&quot;. ">' }, ig),
  { site: 'instagram.com', titre: '@une.marcheuse', description: 'La crête au matin' });

// ─── revu à la main ───
assert.deepEqual(depuisMain({ titre: 'Une Marcheuse on Instagram: "La crête"', description: '12 likes, 3 comments - une.marcheuse on December 1, 2026: "La crête au matin".',
  texte: 'La crête au matin, avant la pluie', site: 'Instagram', image: 'f00.jpg' }, ig),
  { site: 'Instagram', main: true, titre: '@une.marcheuse', description: 'La crête au matin, avant la pluie', image: 'f00.jpg' });
assert.deepEqual(depuisMain({ titre: 'Instagram', description: 'Create an account or log in to Instagram', texte: '' }, ig), { vide: true, site: 'instagram.com', main: true });
assert.deepEqual(depuisMain({ titre: 'Les jardins', description: '', texte: 'Les jardins\nUn long article' }, lien),
  { site: 'example.org', main: true, titre: 'Les jardins', description: 'Les jardins\nUn long article' });

// ─── le texte de la carte, et le sens ───
const note = { t: 10, texte: 'à lire ' + lien, apercu: { site: 'Le Journal', titre: 'Les *jardins*', description: 'La pluie.', image: 'abc.jpg' } };
assert.equal(avecApercu(note, n => 'https://x/__image/' + n), 'à lire ' + lien + '\n![](https://x/__image/abc.jpg)\n**Les jardins**\nLa pluie.');
assert.equal(avecApercu({ texte: lien, apercu: { vide: true } }), lien);
assert.equal(avecApercu({ texte: 'Les jardins\n' + lien, apercu: { titre: 'Les jardins', description: 'La pluie.' } }), 'Les jardins\n' + lien + '\nLa pluie.');   // déjà dans la note
// le vecteur d'une note vient de la note et de son aperçu, pas de l'adresse de l'image
assert.equal(texteEcrit(avecApercu(note, n => 'https://x/__image/' + n)), 'à lire\n**Les jardins**\nLa pluie.');
assert.equal(texteEcrit(avecApercu(note, n => 'https://ailleurs/' + n)), texteEcrit(avecApercu(note, n => 'https://x/__image/' + n)));
// une note qui n'était qu'un lien a maintenant un texte, avec la même clé des deux côtés (flora.js, florilege.js)
const seul = { t: 11, texte: ig, apercu: { site: 'instagram.com', titre: '@une.jardiniere', description: 'Les semis de tomates' } };
assert.equal(texteEcrit(seul.texte), '');
const [el] = elementsEcrits([seul]);
assert.equal(el.texte, '**@une.jardiniere**\nLes semis de tomates');
assert.equal(el.cle, cleEcrit(texteEcrit(avecApercu(seul, n => 'https://x/__image/' + n))));

console.log('apercus : ok');
