// Essai de youtube.js, avec des réponses inventées (de la forme de celles de YouTube) :
// node outils/tests/test_youtube.mjs
import assert from 'node:assert/strict';
import * as y from '../../docs/app/youtube.js';

// ── l'adresse, le lasso ──
assert.equal(y.idDe('https://www.youtube.com/watch?v=abcdefghijk&t=3'), 'abcdefghijk');
assert.equal(y.idDe('voir https://m.youtube.com/watch?feature=x&v=ABCDEFGHIJ_ ici'), 'ABCDEFGHIJ_');
assert.equal(y.idDe('https://youtu.be/abc-efghijk'), 'abc-efghijk');
assert.equal(y.idDe('https://www.youtube.com/shorts/abcdefghijk'), 'abcdefghijk');
assert.equal(y.idDe('https://www.youtube.com/watch?v=trop-court'), null);
assert.equal(y.idDe('rien ici'), null);
assert.ok(y.estYouTube({ app: 'YouTube' }));
assert.ok(y.estYouTube({ app: 'Chrome', url: 'https://m.youtube.com/' }));
assert.ok(y.estYouTube({ app: 'Messages', texte: 'regarde https://youtu.be/abcdefghijk' }));
assert.ok(!y.estYouTube({ app: 'Chrome', url: 'https://exemple.org/youtube-et-moi' }));
assert.ok(!y.estYouTube({ app: 'Notes', texte: 'youtube en général' }));
assert.ok(y.estYouTube({ app: 'Chrome', texte: 'Un titre\nUne chaîne · 4,5 k vues · il y a 2 ans' }));   // les marques d'une vidéo
assert.ok(y.estYouTube({ app: 'Brave', texte: '12:03\nUn titre\n2 M de vues' }));
assert.ok(!y.estYouTube({ app: 'Notes', texte: 'Une note sur les courges, 3 vues' }));
assert.ok(!y.estYouTube({ app: 'Agenda', texte: 'Réunion à 10:30 demain' }));

assert.equal(y.nettoyer('Pourquoi les mésanges chantent - Chaîne Inventée - 1,2 k vues - il y a 3 jours - 12 minutes et 3 secondes - lire la vidéo'),
  'Pourquoi les mésanges chantent - Chaîne Inventée');
assert.equal(y.nettoyer('12:03\nPourquoi les mésanges chantent\nChaîne Inventée • 4,5 k vues • il y a 2 semaines\nPlus d\'options'), 'Pourquoi les mésanges chantent');
assert.equal(y.nettoyer('Les vues du jardin, saison par saison'), 'Les vues du jardin, saison par saison');
assert.equal(y.nettoyer('Lire la vidéo\n2 M de vues'), '');

// ── la recherche ──
const q = y.requeteRecherche('mésanges');
assert.ok(q.url.startsWith('https://www.youtube.com/youtubei/v1/search'));
assert.equal(JSON.parse(q.corps).query, 'mésanges');
const RECHERCHE = { contents: { twoColumnSearchResultsRenderer: { primaryContents: { sectionListRenderer: { contents: [{ itemSectionRenderer: { contents: [
  { adSlotRenderer: { title: 'pub' } },
  { videoRenderer: { videoId: 'aaaaaaaaaaa', title: { runs: [{ text: 'Les mésanges ' }, { text: 'du matin' }] }, ownerText: { runs: [{ text: 'Autre Chaîne' }] }, lengthText: { simpleText: '3:10' } } },
  { videoRenderer: { videoId: 'bbbbbbbbbbb', title: { runs: [{ text: 'Pourquoi les mésanges chantent' }] }, ownerText: { runs: [{ text: 'Chaîne Inventée' }] },
    lengthText: { simpleText: '12:03' }, viewCountText: { simpleText: '4 512 vues' }, publishedTimeText: { simpleText: 'il y a 2 semaines' } } },
  { shelfRenderer: { content: { verticalListRenderer: { items: [{ videoRenderer: { videoId: 'bbbbbbbbbbb', title: { simpleText: 'doublon' } } }] } } } },
] } }] } } } } };
const res = y.resultatsRecherche(RECHERCHE);
assert.deepEqual(res.map(r => r.id), ['aaaaaaaaaaa', 'bbbbbbbbbbb']);
assert.equal(res[1].chaine, 'Chaîne Inventée');
assert.equal(res[1].vues, '4 512 vues');
const lasso = 'Pourquoi les mésanges chantent\nChaîne Inventée • 4,5 k vues';
assert.equal(y.meilleur(res, lasso).id, 'bbbbbbbbbbb');
assert.equal(y.meilleur(res, 'Une tout autre chose sur les volcans'), null);
assert.equal(y.meilleur(res, 'Pourquoi les mésanges chantent', lasso).id, 'bbbbbbbbbbb');
// un titre court contenu dans un long lasso (d'autres vidéos autour) n'est pas pris pour lui
const COURT = [{ id: 'ddddddddddd', titre: 'Les mésanges' }];
assert.equal(y.meilleur(COURT, 'Pourquoi les mésanges chantent au printemps', 'Pourquoi les mésanges chantent au printemps\nLes volcans d\'Islande\nUne recette de courges'), null);

// ── la vidéo, ses pistes ──
const pistes = [
  { baseUrl: 'https://www.youtube.com/api/timedtext?v=bbbbbbbbbbb&lang=en&kind=asr&fmt=srv3', languageCode: 'en', kind: 'asr', name: { runs: [{ text: 'Anglais (auto)' }] } },
  { baseUrl: 'https://www.youtube.com/api/timedtext?v=bbbbbbbbbbb&lang=de&fmt=srv3&x=1', languageCode: 'de', name: { simpleText: 'Allemand' } },
];
const PLAYER = { playabilityStatus: { status: 'OK' }, videoDetails: { videoId: 'bbbbbbbbbbb', title: 'Pourquoi les mésanges chantent', author: 'Chaîne Inventée',
  lengthSeconds: '723', viewCount: '4512', shortDescription: 'Une description inventée.' }, captions: { playerCaptionsTracklistRenderer: { captionTracks: pistes } } };
const v = y.lirePlayer(PLAYER);
assert.equal(v.titre, 'Pourquoi les mésanges chantent');
assert.equal(v.secondes, 723);
assert.equal(v.vues, 4512);
assert.equal(v.pistes.length, 2);
assert.equal(y.lirePlayer({ playabilityStatus: { status: 'ERROR' } }), null);
assert.equal(y.choisirPiste(v.pistes).langue, 'en');   // l'automatique (la langue parlée) avant une traduction allemande
assert.equal(y.choisirPiste([...v.pistes, { url: 'u', langue: 'fr-CA', auto: false }]).langue, 'fr-CA');
assert.equal(y.urlTranscription(v.pistes[0]), 'https://www.youtube.com/api/timedtext?v=bbbbbbbbbbb&lang=en&kind=asr');
assert.equal(y.urlTranscription(v.pistes[1]), 'https://www.youtube.com/api/timedtext?v=bbbbbbbbbbb&lang=de&x=1');
const rq = y.requetePlayer('bbbbbbbbbbb');
assert.equal(JSON.parse(rq.corps).context.client.clientName, 'ANDROID');
assert.equal(rq.entetes['X-YouTube-Client-Name'], '3');

// la page de la vidéo : ytInitialPlayerResponse (avec des accolades dans les chaînes) et la clé
const PAGE = `<html><script>var ytcfg={"INNERTUBE_API_KEY":"cle-inventee"};</script><script>var ytInitialPlayerResponse = ${JSON.stringify({ ...PLAYER, videoDetails: { ...PLAYER.videoDetails, shortDescription: 'avec { et } et "guillemets"' } })};var autre = {"x":1};</script>`;
assert.equal(y.lirePlayer(y.playerDansPage(PAGE)).description, 'avec { et } et "guillemets"');
assert.equal(y.playerDansPage('<html>rien</html>'), null);

// ── la transcription : XML simple, srv3, json3 ──
const XML = '<?xml version="1.0" encoding="utf-8" ?><transcript><text start="0.5" dur="2">Bonjour &amp;amp; bienvenue</text>'
  + '<text start="3" dur="2">les mésanges &#39;chantent&#39;</text><text start="40.2" dur="1">à l&#x27;aube</text><text start="41" dur="1"></text></transcript>';
const segs = y.lireTranscription(XML);
assert.deepEqual(segs.map(s => s.texte), ['Bonjour & bienvenue', "les mésanges 'chantent'", "à l'aube"]);
assert.equal(segs[2].t, 40.2);
const SRV3 = '<timedtext format="3"><body><p t="1000" d="2000"><s>des</s><s t="300"> mots</s></p><p t="65000" d="1000">plus loin</p></body></timedtext>';
assert.deepEqual(y.lireTranscription(SRV3), [{ t: 1, texte: 'des mots' }, { t: 65, texte: 'plus loin' }]);
assert.deepEqual(y.lireTranscription(JSON.stringify({ events: [{ tStartMs: 2000, segs: [{ utf8: 'un' }, { utf8: ' deux' }] }, { tStartMs: 3000 }] })), [{ t: 2, texte: 'un deux' }]);
assert.equal(y.texteTranscription(segs), '[0:00] Bonjour & bienvenue les mésanges \'chantent\'\n[0:40] à l\'aube');
assert.equal(y.minutage(3725), '1:02:05');
assert.equal(y.dureeLisible(723), '12 min');
assert.equal(y.dureeLisible(5400), '1 h 30');
const long = 'x'.repeat(100000);
const serre = y.resserrer(long, 48000);
assert.ok(serre.length < 48100 && serre.split('[…]').length === 3);

// ── ce que Flora reçoit ──
const pf = y.pourFlora({ video: v, piste: y.choisirPiste(v.pistes), segments: segs });
assert.ok(pf.startsWith('Vidéo YouTube : « Pourquoi les mésanges chantent »'));
assert.ok(pf.includes('Chaîne : Chaîne Inventée · Durée : 12 min'));
assert.ok(pf.includes('Transcription (automatique, en) :\n[0:00] Bonjour'));
assert.ok(y.pourFlora({ video: v, segments: [] }).includes('Pas de transcription'));

// ── du lasso à la vidéo lue, avec un faux réseau ──
function reseau(reponses) {
  const vues = [];
  const f = async (url, o = {}) => {
    vues.push({ url, corps: o.corps || '', entetes: o.entetes || null });
    for (const [motif, r] of reponses) if (url.includes(motif)) return typeof r === 'function' ? r(url, o) : r;
    return { statut: 404, texte: '' };
  };
  f.vues = vues;
  return f;
}
const ok = t => ({ statut: 200, texte: typeof t === 'string' ? t : JSON.stringify(t) });

let net = reseau([['/search', ok(RECHERCHE)], ['/player', ok(PLAYER)], ['/timedtext', ok(XML)]]);
let r = await y.regarder({ texte: lasso }, net);
assert.equal(r.video.id, 'bbbbbbbbbbb');
assert.equal(r.segments.length, 3);
assert.equal(r.trouvee.vues, '4 512 vues');
assert.deepEqual(net.vues.map(x => x.url.split('?')[0].split('/').pop()), ['search', 'player', 'timedtext']);
assert.ok(!net.vues[2].url.includes('fmt='));

// par l'adresse : pas de recherche
net = reseau([['/player', ok(PLAYER)], ['/timedtext', ok(XML)]]);
r = await y.regarder({ texte: 'n\'importe', url: 'https://m.youtube.com/watch?v=bbbbbbbbbbb' }, net);
assert.equal(r.video.titre, 'Pourquoi les mésanges chantent');
assert.equal(net.vues[0].url.includes('/player'), true);

// le lecteur se tait : la page de la vidéo prend le relais ; ses pistes aussi
net = reseau([['/player', { statut: 400, texte: '{}' }], ['watch?v=', ok(PAGE)], ['/timedtext', ok(XML)]]);
r = await y.regarder({ url: 'https://youtu.be/bbbbbbbbbbb' }, net);
assert.equal(r.video.description, 'avec { et } et "guillemets"');
assert.equal(r.segments.length, 3);

// des pistes, mais la transcription ne répond pas : la vidéo, sans transcription
net = reseau([['/player', ok(PLAYER)], ['watch?v=', ok('<html></html>')], ['/timedtext', ok('')]]);
r = await y.regarder({ url: 'https://youtu.be/bbbbbbbbbbb' }, net);
assert.equal(r.video.id, 'bbbbbbbbbbb');
assert.equal(r.segments.length, 0);
assert.equal(r.piste, null);
assert.deepEqual(r.essais, ['android : 2 pistes, vide', 'vr : 2 pistes, vide', 'ios : 2 pistes, vide', 'tv : 2 pistes, vide', 'page : sans lecteur']);

// le premier client demande un jeton pour ses sous-titres (exp=xpe) : le suivant les donne
const avecJeton = { ...PLAYER, captions: { playerCaptionsTracklistRenderer: { captionTracks: [{ ...pistes[0], baseUrl: pistes[0].baseUrl + '&exp=xpe' }] } } };
const refuse = { playabilityStatus: { status: 'LOGIN_REQUIRED' }, videoDetails: PLAYER.videoDetails };
const parClient = { ANDROID: ok(avecJeton), ANDROID_VR: ok(refuse), IOS: ok(PLAYER) };
net = reseau([
  ['/player', (u, o) => parClient[JSON.parse(o.corps).context.client.clientName] || ok(PLAYER)],
  ['/timedtext', u => u.includes('exp=xpe') ? ok('') : ok(XML)],
]);
r = await y.regarder({ url: 'https://youtu.be/bbbbbbbbbbb' }, net);
assert.equal(r.segments.length, 3);
assert.deepEqual(r.essais, ['android : 1 piste, vide (jeton)', 'vr : LOGIN_REQUIRED, pas de piste']);
const tt = net.vues.filter(x => x.url.includes('/timedtext'));
assert.equal(tt.length, 2);
assert.ok(tt[1].entetes['User-Agent'].includes('com.google.ios.youtube'), 'la transcription demandée comme le client qui l\'a donnée');
assert.ok(y.consigne('Pourquoi les mésanges chantent').includes('« Pourquoi les mésanges chantent »'));
assert.ok(y.consigne('x').includes('Ne t\'appuie que sur cette transcription'));

// les échecs
assert.equal((await y.regarder({ texte: lasso }, async () => ({ statut: 0, sansPont: true }))).erreur, 'pont');
assert.equal((await y.regarder({ texte: lasso }, async () => ({ statut: 0 }))).erreur, 'reseau');
r = await y.regarder({ texte: 'Les volcans d\'Auvergne expliqués' }, reseau([['/search', ok(RECHERCHE)]]));
assert.equal(r.erreur, 'introuvable');
assert.equal(r.proches.length, 2);
assert.equal((await y.regarder({ texte: 'Lire la vidéo' }, reseau([]))).erreur, 'titre');
assert.equal((await y.regarder({ url: 'https://youtu.be/bbbbbbbbbbb' }, reseau([['/player', ok({ playabilityStatus: { status: 'ERROR' } })], ['watch?v=', ok('<html></html>')]]))).erreur, 'video');

console.log('youtube : adresse, lasso, titre, recherche, lecteur, page, pistes, transcriptions, pour Flora, échecs : bon');
