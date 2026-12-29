// node outils/tests/test_controle.mjs — des cartes inventées
process.env.TZ = 'America/Toronto';
import assert from 'node:assert/strict';
const C = await import('../../docs/app/controle.js');
// le texte : les mots-clics et les noms ne font pas un sens
assert.equal(C.motsDe('Pure magic #football #goals @someone https://x.y/z ![](a.jpg)'), 2);
assert.equal(C.etatTexte({ texte: 'Pessi best highlights 😭 #pessi #messi #argentina #worldcup #fyp #foryou #goat #football #soccer #cup' }), 'mince');
assert.equal(C.etatTexte({ texte: '#synthwave @quelquun' }), 'rien');
assert.equal(C.etatTexte({ texte: 'Voici comment je plante mes fèves au printemps, une par une, dans une terre bien réchauffée par le soleil.' }), 'bon');
assert.equal(C.etatTexte({ texte: 'Pain', mien: 'Pain' }), 'bon', 'ses mots suffisent toujours');
assert.equal(C.etatTexte({ texte: '', conv: true }), 'bon');
// l'image : TikTok, Instagram, Facebook
for (const [a, x] of [['https://www.instagram.com/reel/abc/', 'Instagram'], ['https://instagram.com/p/abc', 'Instagram'], ['https://www.facebook.com/reel/123', 'Facebook'], ['https://www.facebook.com/share/r/xyz/', 'Facebook'], ['https://m.facebook.com/watch/?v=1', 'Facebook'], ['https://fb.watch/abc/', 'Facebook'],
  ['https://www.instagram.com/', null], ['https://exemple.org/reel/1', null], ['', null], [undefined, null]]) assert.equal(C.sourceImage({ adresse: a }), x, a);
assert.equal(C.sourceImage({ tiktok: true }), 'TikTok');
// les bornes : une période, et pas des années
const I = new Date(2026, 11, 29, 2).getTime(), J = 86400000;
assert.equal(C.horsBornes({}, I), 'sans'); assert.equal(C.horsBornes({ debut: I - 3 * J }, I), null); assert.equal(C.horsBornes({ debut: I - 30 * J }, I), null);
assert.equal(C.horsBornes({ debut: I - 400 * J }, I), 'longue'); assert.equal(C.horsBornes({ debut: I - 800 * J, fin: I - 790 * J }, I), null, 'dix jours d\'il y a deux ans');
assert.match(C.refusDe('longue', { debut: new Date(2024, 0, 1).getTime() }, I), /du 1er janvier 2024 au 29 décembre/);
// le compte : chaque carte une fois pour son texte
const r = C.controler([{ id: 1, source: 'TikTok', image: 'absente', texte: 'mince' }, { id: 2, source: 'TikTok', image: 'refus', texte: 'bon', vecteur: true }, { id: 3, source: 'Instagram', image: 'absente', texte: 'rien' },
  { id: 4, texte: 'bon', vecteur: true }, { id: 5, texte: 'bon' }, { id: 6, source: 'TikTok', image: 'bonne', texte: 'bon', vecteur: true }]);
assert.deepEqual([r.pret, r.attente, r.mince, r.rien, r.images.TikTok, r.images.Instagram, r.refus], [[2, 4, 6], [5], [1], [3], [1, 2], [3], 1]);
const t = C.dire(r, 'du 26 au 29 décembre');
assert.match(t, /^\*\*Du 26 au 29 décembre : 6 cartes\.\*\*/); assert.match(t, /À ranger dès maintenant : 3/); assert.match(t, /TikTok 2, Instagram 1 \(dont 1 écran de refus\)/);
assert.deepEqual(C.suites(r).map(x => x[0]), ['images', 'liens', 'lire', 'ranger', 'textes']);
assert.match(C.direCarte({ nom: 'une vidéo', texte: 'Goal', resume: 'Un but.', k: 1, n: 3 }), /sans voir la vidéo : « Un but\. »/);
for (const p of ['contrôle les trois derniers jours', 'fais le contrôle', 'vérifie mes TikTok de la semaine', 'le contrôle', 'contrôle du 3 au 12 décembre']) assert.ok(C.demande(p, /jours|semaine|décembre/.test(p)), p);
for (const p of ['je perds le contrôle de ma vie', 'c\'est sous contrôle', 'vérifie que tu m\'as bien compris', 'range mes notes']) assert.ok(!C.demande(p, false), p);
{
  const t = C.direRecolte({ total: 15, trouvees: 1, reste: 4, sources: { TikTok: { total: 3, trouvees: 0, arret: 4, raisons: { 'réponse 403': 3 } }, Facebook: { total: 7, trouvees: 0, raisons: { 'rien de lisible sur la page': 7 } }, Instagram: { total: 1, trouvees: 1, raisons: {} } } });
  assert.match(t, /1 carte sur 15/); assert.match(t, /TikTok : 0 sur 7\.\*\* 3 fois : réponse 403\. Trois refus de suite, j'ai laissé les 4 autres/); assert.match(t, /Facebook : 0 sur 7/); assert.doesNotMatch(t, /Instagram/);
}
console.log('le contrôle : tout passe');
