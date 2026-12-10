// node outils/tests/test_sessions.mjs
// Les sessions tenues ailleurs : des adresses et des titres d'onglets inventés,
// rangés en sessions et en visites ; des notifications inventées qui les allument.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  reconnaitre, serviceDe, nettoyerTitre, lirePassages, ranger, lireNotifs, serviceDeNotif, sessionDeNotif,
  noter, enSpica, texteDe, attend, SERVICES, APPLIS, hotes, ECART,
} from '../../docs/app/sessions.js';

const t = (j, h, m = 0) => new Date(2026, 11, j, h, m).getTime();
const MIN = 6e4;

// ─── les adresses ────────────────────────────────────────────────────────
const r = reconnaitre('https://claude.ai/chat/3f2a9c10-1111-4aaa-8bbb-0123456789ab?x=1#bas');
assert.deepEqual(r, { service: 'Claude', id: '3f2a9c10-1111-4aaa-8bbb-0123456789ab', cle: 'Claude:3f2a9c10-1111-4aaa-8bbb-0123456789ab', adresse: 'https://claude.ai/chat/3f2a9c10-1111-4aaa-8bbb-0123456789ab' });
assert.equal(reconnaitre('claude.ai/chat/3f2a9c10-1111-4aaa-8bbb-0123456789ab').service, 'Claude');   // barre sans https://
assert.equal(reconnaitre('https://claude.ai/code/session_01AbCdEfGh').id, 'session_01AbCdEfGh');
assert.equal(reconnaitre('https://chatgpt.com/c/6751a2b3-aaaa-bbbb').service, 'ChatGPT');
assert.equal(reconnaitre('https://chatgpt.com/g/g-abc-mon-gpt/c/6751a2b3-aaaa-bbbb').id, '6751a2b3-aaaa-bbbb');
assert.equal(reconnaitre('https://chat.openai.com/c/6751a2b3-aaaa').service, 'ChatGPT');
assert.equal(reconnaitre('https://gemini.google.com/u/1/app/9a8b7c6d5e4f').service, 'Gemini');
assert.equal(reconnaitre('https://www.perplexity.ai/search/pourquoi-le-ciel-AbC.dEf').service, 'Perplexity');
assert.equal(reconnaitre('https://kagi.com/assistant/0d1e2f3a-4b5c').service, 'Kagi');
assert.equal(reconnaitre('https://chat.deepseek.com/a/chat/s/abcdef12').service, 'DeepSeek');
assert.equal(reconnaitre('https://chat.mistral.ai/chat/abcdef12').service, 'Le Chat');
assert.equal(reconnaitre('https://grok.com/c/abcdef12').service, 'Grok');
assert.equal(reconnaitre('https://copilot.microsoft.com/chats/abcdef12').service, 'Copilot');
// pas une conversation : la page d'accueil, un autre chemin, un autre site
assert.equal(reconnaitre('https://claude.ai/new'), null);
assert.equal(reconnaitre('claude.ai'), null);
assert.equal(serviceDe('claude.ai').nom, 'Claude');
assert.equal(reconnaitre('https://kagi.com/search?q=chat'), null);
assert.equal(reconnaitre('https://exemple.org/chat/3f2a9c10-1111'), null);
assert.equal(reconnaitre('https://claude.ai.exemple.org/chat/3f2a9c10-1111'), null);
assert.equal(serviceDe('https://exemple.org'), null);
assert.equal(reconnaitre(''), null);
assert.equal(reconnaitre('pas une adresse du tout'), null);

// ─── les titres ──────────────────────────────────────────────────────────
assert.equal(nettoyerTitre('Recette du pain au levain - Claude'), 'Recette du pain au levain');
assert.equal(nettoyerTitre('ChatGPT - Voyage en Gaspésie'), 'Voyage en Gaspésie');
assert.equal(nettoyerTitre('Questions de jardinage | Kagi Assistant'), 'Questions de jardinage');
assert.equal(nettoyerTitre('Claude'), '');
assert.equal(nettoyerTitre('New chat - Claude'), '');
assert.equal(nettoyerTitre('claude.ai/chat/3f2a9c10'), '');
assert.equal(nettoyerTitre('https://claude.ai'), '');
assert.equal(nettoyerTitre('  Le   ciel  bleu  '), 'Le ciel bleu');

// ─── les passages → sessions et visites ──────────────────────────────────
const A = 'https://claude.ai/chat/aaaaaaaa-0000-4000-8000-000000000001';
const B = 'https://kagi.com/assistant/bbbbbbbb-0002';
const brut = JSON.stringify([
  { url: A, titre: 'Claude', navigateur: 'Chrome', t: t(10, 9) },                       // titre pas encore chargé
  { url: A, titre: 'Recette du pain au levain - Claude', navigateur: 'Chrome', t: t(10, 9, 2) },
  { url: A + '?modele=x', titre: 'Recette du pain au levain - Claude', navigateur: 'Chrome', t: t(10, 9, 9) },   // même visite (moins de 10 min)
  { url: B, titre: 'Questions de jardinage | Kagi Assistant', navigateur: 'Samsung Internet', t: t(10, 9, 30) },
  { url: A, titre: 'Recette du pain au levain - Claude', navigateur: 'Chrome', t: t(10, 14) },  // une autre visite
  { url: 'https://claude.ai/new', t: t(10, 15) },                                          // sans conversation
  { url: 'https://exemple.org/', t: t(10, 15) },                                           // un autre site : ignoré
  { pas: 'un passage' }, null,
]);
const passages = lirePassages(brut);
assert.equal(passages.length, 7);
assert.equal(lirePassages('pas du json').length, 0);
const r1 = ranger({}, passages);
assert.equal(r1.change, true);
assert.deepEqual(Object.keys(r1.sessions).sort(), ['Claude:aaaaaaaa-0000-4000-8000-000000000001', 'Kagi:bbbbbbbb-0002']);
const sa = r1.sessions['Claude:aaaaaaaa-0000-4000-8000-000000000001'];
assert.equal(sa.titre, 'Recette du pain au levain');
assert.deepEqual(sa.visites, [[t(10, 9), t(10, 9, 9)], [t(10, 14), t(10, 14)]]);
assert.deepEqual(sa.navigateurs, ['Chrome']);
assert.equal(r1.sansId.length, 1);                 // claude.ai/new
assert.deepEqual([...r1.visitees].sort(), ['Claude:aaaaaaaa-0000-4000-8000-000000000001', 'Kagi:bbbbbbbb-0002']);
// une visite qui s'allonge ne repose pas l'espace ; une visite neuve, oui
const r2 = ranger(r1.sessions, [{ url: A, titre: 'Recette du pain au levain', navigateur: 'Chrome', t: t(10, 14, 5) }]);
assert.equal(r2.change, false);
assert.deepEqual(r2.sessions[sa.cle].visites[1], [t(10, 14), t(10, 14, 5)]);
assert.deepEqual(r1.sessions[sa.cle].visites[1], [t(10, 14), t(10, 14)]);   // l'ancien rangement n'est pas touché
const r3 = ranger(r2.sessions, [{ url: A, titre: 'Recette du pain au levain', t: t(10, 14, 5) + ECART + MIN }]);
assert.equal(r3.change, true);
assert.equal(r3.sessions[sa.cle].visites.length, 3);
// un titre qui change repose l'espace (la carte le montre)
const r4 = ranger(r3.sessions, [{ url: A, titre: 'Pain au levain, deuxième essai - Claude', t: t(10, 14, 5) + ECART + 2 * MIN }]);
assert.equal(r4.change, true);
assert.equal(r4.sessions[sa.cle].titre, 'Pain au levain, deuxième essai');

// ─── la carte ────────────────────────────────────────────────────────────
const sp = enSpica(r1.sessions[sa.cle]);
assert.equal(sp.ecrit, true);
assert.equal(sp.session, true);
assert.equal(sp.lien, 'session:' + sa.cle);
assert.equal(sp.t, t(10, 14));                     // à l'heure de la dernière visite
assert.equal(sp.tPlantation, t(10, 9));            // plantée à la première
assert.equal(sp.adresse, A);
assert.match(sp.texte, /^\*\*Claude\*\* · Recette du pain au levain/);
assert.match(sp.texte, /Dernière visite : .*14 h \(Chrome\)/);
assert.match(sp.texte, /2 visites depuis le 10 décembre/);
assert.match(texteDe({ ...r1.sessions[sa.cle], titre: '' }), /titre pas encore lu/);

// ─── les notifications ───────────────────────────────────────────────────
const notifs = lireNotifs(JSON.stringify([
  { paquet: 'com.anthropic.claude', app: 'Claude', titre: 'Recette du pain au levain', texte: 'Claude a répondu', t: t(10, 15) },
  { paquet: 'com.android.chrome', app: 'Chrome', titre: 'Nouvelle réponse', texte: 'Questions de jardinage', sous: 'kagi.com', t: t(10, 16) },
  { paquet: 'com.android.chrome', app: 'Chrome', titre: 'Promotion', texte: 'Achetez', sous: 'boutique.exemple', t: t(10, 16) },   // un autre site : écartée
  { paquet: 'com.openai.chatgpt', app: 'ChatGPT', titre: 'ChatGPT', texte: 'Réponse prête', t: t(10, 17) },                        // sans session connue
]));
assert.deepEqual(notifs.map(n => n.service), ['Claude', 'Kagi', 'ChatGPT']);
assert.equal(serviceDeNotif({ paquet: 'x', sous: 'claude.ai', titre: '', texte: '' }), 'Claude');
assert.equal(sessionDeNotif(r1.sessions, notifs[0]).cle, sa.cle);
assert.equal(sessionDeNotif(r1.sessions, notifs[2]), null);
const n1 = noter(r1.sessions, notifs);
assert.equal(n1.reconnues.length, 2);
assert.equal(n1.sessions[sa.cle].repondu, t(10, 15));
assert.equal(attend(n1.sessions[sa.cle]), true);    // répondu après la fin de la dernière visite
const spA = enSpica(n1.sessions[sa.cle]);
assert.equal(spA.attend, true);
assert.match(spA.texte, /● A répondu à 15 h/);
// on y retourne : elle n'attend plus
const r5 = ranger(n1.sessions, [{ url: A, titre: 'Recette du pain au levain', t: t(10, 18) }]);
assert.equal(attend(r5.sessions[sa.cle]), false);
// la même notification une seconde fois : rien de neuf
assert.equal(noter(n1.sessions, [notifs[0]]).reconnues.length, 0);
// le titre le plus long l'emporte (deux sessions du même service)
const deux = ranger({}, [
  { url: 'https://claude.ai/chat/aaaaaaaa-0000-4000-8000-00000000000a', titre: 'Le pain - Claude', t: t(9, 8) },
  { url: 'https://claude.ai/chat/aaaaaaaa-0000-4000-8000-00000000000b', titre: 'Le pain au levain - Claude', t: t(9, 9) },
]).sessions;
assert.equal(sessionDeNotif(deux, { service: 'Claude', titre: 'Le pain au levain', texte: '' }).titre, 'Le pain au levain');

// ─── l'application et la page disent la même chose ───────────────────────
const java = readFileSync(new URL('../../android/app/src/main/java/org/florilege/Sessions.java', import.meta.url), 'utf8');
const bloc = (nom) => java.slice(java.indexOf(nom)).split(';')[0];
const chaines = txt => [...txt.matchAll(/"([^"]+)"/g)].map(m => m[1]);
assert.deepEqual(chaines(bloc('HOTES')).sort(), hotes().slice().sort(), 'les hôtes de Sessions.java et de sessions.js');
assert.deepEqual(chaines(bloc('APPLIS =')).sort(), Object.keys(APPLIS).sort(), 'les applications de Sessions.java et de sessions.js');
assert.equal(SERVICES.length, 9);

console.log('test_sessions : ok');
