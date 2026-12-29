// node outils/tests/test_legendes.mjs
// Les légendes des vidéos TikTok partagées : ce qu'on tire de la réponse d'oEmbed et de
// la page de la vidéo (anglais, français, sans guillemets, page générique), le verso
// qu'on en fait, le stockage et quand redemander. Pages et vidéos inventées.
import assert from 'node:assert/strict';
import { depuisOembed, legendeDeDescription, depuisPage, enVerso, texteLegende, lireLegendes, garderLegende, aDemander,
  adresseVideo, adresseOembed, REESSAI_VIDE, CLE_LEGENDES } from '../../docs/app/legendes.js';

// ─── les adresses ───
assert.equal(adresseVideo('7400000000000000001', '@une.autrice'), 'https://www.tiktok.com/@une.autrice/video/7400000000000000001');
assert.equal(adresseOembed('7400000000000000001', 'une.autrice'),
  'https://www.tiktok.com/oembed?url=' + encodeURIComponent('https://www.tiktok.com/@une.autrice/video/7400000000000000001'));

// ─── oEmbed ───
assert.deepEqual(depuisOembed({ title: 'Les  trous noirs &amp; la chaleur #physique', author_unique_id: 'une.autrice', author_url: 'https://www.tiktok.com/@autre' }),
  { legende: 'Les trous noirs & la chaleur #physique', auteur: 'une.autrice' });
assert.deepEqual(depuisOembed({ title: 'Les réseaux qui apprennent', author_url: 'https://www.tiktok.com/@un.chercheur' }),
  { legende: 'Les réseaux qui apprennent', auteur: 'un.chercheur' });
assert.equal(depuisOembed({ title: '', author_unique_id: 'x' }), null);           // ce qu'on a vu en novembre : sans titre
assert.equal(depuisOembed({ title: 'TikTok - Make Your Day' }), null);
assert.equal(depuisOembed(null), null);
// sans titre, le code à intégrer : la légende sans l'auteur ni le son
assert.deepEqual(depuisOembed({ title: '', author_url: 'https://www.tiktok.com/@une.autrice', html: '<blockquote class="tiktok-embed" cite="x"><section>'
  + '<a target="_blank" title="@une.autrice" href="#">@une.autrice</a> La lumière ralentit <a title="optique" href="#">#optique</a> '
  + '<a target="_blank" title="♬ son original" href="#">♬ son original - Une Autrice</a></section></blockquote>' }),
  { legende: 'La lumière ralentit #optique', auteur: 'une.autrice' });
assert.equal(depuisOembed({ title: '', html: '<iframe src="https://www.tiktok.com/player/v1/7400000000000000001"></iframe>' }), null);   // novembre : un lecteur seul
assert.equal(depuisOembed('pas du json'), null);
const longue = depuisOembed({ title: 'mot '.repeat(400), author_unique_id: 'a' });
assert.ok(longue.legende.length <= 800 && longue.legende.endsWith('…'));

// ─── la description de la page ───
assert.deepEqual(legendeDeDescription('1.2M Likes, 30 Comments. TikTok video from Une Autrice (@une.autrice): "Pourquoi le temps a une flèche #physique". son original - Une Autrice.'),
  { legende: 'Pourquoi le temps a une flèche #physique', auteur: 'une.autrice' });
assert.deepEqual(legendeDeDescription('1,2 M J\'aime, 30 commentaires. Vidéo TikTok de Un Chercheur (@un_chercheur) : « Les machines qui lisent ». son original.'),
  { legende: 'Les machines qui lisent', auteur: 'un_chercheur' });
assert.deepEqual(legendeDeDescription('TikTok video from Quelqu\'un (@q.un): “Une légende avec “des” guillemets”. son.'),
  { legende: 'Une légende avec “des” guillemets', auteur: 'q.un' });
assert.deepEqual(legendeDeDescription('TikTok video from Quelqu\'un (@q.un): une légende sans guillemets. son original'),
  { legende: 'une légende sans guillemets', auteur: 'q.un' });
assert.equal(legendeDeDescription('Regarde les dernières vidéos sur TikTok.'), null);

// ─── la page de la vidéo ───
const page = (tetes, titre = 'TikTok - Make Your Day') => ({ statut: 200, url: 'https://www.tiktok.com/@une.autrice/video/7400000000000000001',
  html: `<html><head><title>${titre}</title>${tetes}</head><body>…</body></html>` });
assert.deepEqual(depuisPage(page('<meta name="description" content="10 Likes. TikTok video from Une Autrice (@une.autrice): &quot;Entropie et information&quot;. son.">')),
  { legende: 'Entropie et information', auteur: 'une.autrice' });
assert.deepEqual(depuisPage(page('<meta property="og:description" content="Vidéo TikTok de Une Autrice (@une.autrice) : « Le vide quantique ».">')),
  { legende: 'Le vide quantique', auteur: 'une.autrice' });
// sans description qui dise la légende : le titre de la page, sans « | TikTok »
assert.deepEqual(depuisPage(page('<meta name="description" content="Regarde plus de vidéos.">', 'La gravité expliquée | TikTok')),
  { legende: 'La gravité expliquée', auteur: 'une.autrice' });
// une page qui ne dit rien de la vidéo (connexion, accueil) : rien
assert.equal(depuisPage(page('<meta name="description" content="TikTok - trends start here.">')), null);
assert.equal(depuisPage(page('', 'TikTok - Make Your Day')), null);
assert.equal(depuisPage(page('', 'Se connecter | TikTok')), null);   // « se connecter » sans rien d'autre
assert.equal(depuisPage({ statut: 404, html: '<html></html>' }), null);
assert.equal(depuisPage({ statut: 0 }), null);
assert.equal(depuisPage(null), null);

// ─── le verso et le texte pour le sens ───
const l = { legende: 'Entropie et information', auteur: 'une.autrice', source: 'page' };
assert.deepEqual(enVerso(l), { description: 'Entropie et information', auteur: 'une.autrice', legende: true });
assert.equal(texteLegende(l), '@une.autrice : Entropie et information');
assert.equal(texteLegende({ legende: 'Sans auteur' }), 'Sans auteur');
assert.equal(enVerso({ vide: true, statut: 404 }), null);
assert.equal(texteLegende({ vide: true }), '');
assert.equal(texteLegende(undefined), '');

// ─── le stockage, et quand redemander ───
const memoire = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const s = memoire();
assert.deepEqual(lireLegendes(s), {});
assert.ok(garderLegende('71', l, s));
assert.ok(garderLegende('72', { vide: true, statut: 403 }, s));
const tout = lireLegendes(s);
assert.equal(tout['71'].legende, 'Entropie et information');
assert.ok(tout['71'].quand > 0 && tout['72'].vide);
assert.equal(aDemander(undefined), true);
assert.equal(aDemander(tout['71']), false);                                   // trouvée : jamais redemandée
assert.equal(aDemander(tout['72'], tout['72'].quand + 1000), false);          // vide, récente
assert.equal(aDemander(tout['72'], tout['72'].quand + REESSAI_VIDE + 1), true); // vide, une semaine après
const casse = { getItem: () => '{pas du json', setItem: () => { throw new Error('plein'); } };
assert.deepEqual(lireLegendes(casse), {});
assert.equal(garderLegende('73', l, casse), false);
assert.equal(CLE_LEGENDES, 'florilege-legendes-tiktok-v1');

// ── la page telle quelle (29 déc.) : TikTok ne met la légende que dans son script ──
{
  const L = await import('../../docs/app/legendes.js');
  const page = (item, cle = 'webapp.reflow.video.detail', code = 0) => `<html><title>TikTok - Make Your Day</title><script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${JSON.stringify({ __DEFAULT_SCOPE__: { [cle]: { statusCode: code, ...(item ? { itemInfo: { itemStruct: item } } : {}) } } })}</script></html>`;
  const item = { id: '741', desc: 'Semer des fèves  #jardin', author: { uniqueId: 'potager' }, video: { originCover: 'https://i.test/o.jpg', cover: 'https://i.test/c.jpg', subtitleInfos: [{ Url: 'https://s.test/mt', Format: 'webvtt', Source: 'MT' }, { Url: 'https://s.test/asr', Format: 'webvtt', Source: 'ASR' }] } };
  for (const cle of ['webapp.reflow.video.detail', 'webapp.video-detail']) assert.deepEqual(L.depuisScript(page(item, cle), '741'), { legende: 'Semer des fèves #jardin', auteur: 'potager', image: 'https://i.test/o.jpg', piste: 'https://s.test/asr' });
  assert.equal(L.depuisScript(page(item), '742'), null, 'une autre vidéo');
  assert.equal(L.depuisScript('<title>Connexion</title>', '741'), null);
  assert.deepEqual(L.depuisScript(page(null, undefined, 10204), '741'), { retiree: true, statut: 10204 });
  const vtt = 'WEBVTT\n\n\n00:00:00.340 --> 00:00:01.820\nOn sème\n\n00:00:01.821 --> 00:00:03.461\nOn sème\nau printemps &amp; en automne\n';
  assert.equal(L.enParoles(vtt), 'On sème au printemps & en automne'); assert.equal(L.enParoles('<html>'), '');
  const chercher = async u => /tiktok/.test(u) ? { statut: 200, texte: page(item) } : { statut: 200, texte: vtt };
  assert.deepEqual((await L.lireVideo('741', '', { chercher, garderImage: async () => 'abc.jpg' })).l, { legende: 'Semer des fèves #jardin', auteur: 'potager', paroles: 'On sème au printemps & en automne', image: 'abc.jpg', source: 'script', lu: 2 });
  assert.equal((await L.lireVideo('741', '', { chercher: async () => ({ statut: 0 }) })).l, undefined, 'hors ligne : rien de gardé');
  assert.equal((await L.lireVideo('741', '', { chercher: async () => ({ statut: 200, texte: page(null, undefined, 10204) }) })).l.vide, true);
  const r = async rep => (await L.lireVideo('741', '', { chercher: async () => rep })).raison;
  assert.equal(await r({ statut: 0 }), 'aucune réponse'); assert.equal(await r({ statut: 403 }), 'réponse 403');
  assert.equal(await r({ statut: 200, url: 'https://www.tiktok.com/@x/video/741000000', texte: '<title>Connexion | TikTok</title>' }), 'page sans la vidéo (réponse 200, 33 caractères, « Connexion | TikTok », sans données, /@/video/N)');
  assert.match(await r({ statut: 200, texte: page(null) }), /vidéo absente/); assert.match(await r({ statut: 200, texte: page({ ...item, id: '9' }) }), /autre vidéo/);
  assert.deepEqual(L.enVerso({ legende: 'a', auteur: 'b', paroles: 'c' }), { description: 'a', auteur: 'b', texte: 'c', legende: true });
  assert.ok(L.aDemander({ legende: 'a', quand: Date.now() }, Date.now(), L.LU), 'une ancienne lecture se refait'); assert.ok(!L.aDemander({ legende: 'a', lu: 2 }, Date.now(), L.LU));
}
console.log('légendes TikTok : oEmbed, page (anglais, français, titre), verso, stockage — ok');
