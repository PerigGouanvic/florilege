// node outils/tests/test_vecteurs_elements.mjs
// La vectorisation des vidéos (vecteurs-elements.js), sans réseau : un faux
// OpenRouter, des versos inventés.
import assert from 'node:assert/strict';
import { creerVectorisationElements, magasinElementsMemoire, texteVideo, cleVideo, empreinte, texteAgenda, cleAgenda, versosVideosASoi, texteEcrit, cleEcrit, elementsEcrits } from '../../docs/app/vecteurs-elements.js';

// le texte : la description et les paroles, jamais le résumé (il invente parfois)
assert.equal(texteVideo({ description: 'Un chat qui saute #chat', texte: 'Regarde-le !', resume: 'Une pièce de théâtre' }), 'Un chat qui saute #chat\nRegarde-le !');
assert.equal(texteVideo({ description: 'Seulement la description', texte: '' }), 'Seulement la description');
assert.equal(texteVideo({ erreur: 'bloquée' }), '');
assert.equal(texteVideo(null), '');
assert.equal(cleVideo('123'), 'tiktok:123');
// le verso écrit par la personne au dos de la carte : d'abord ses mots ; seul s'il n'y a rien d'autre
assert.equal(texteVideo({ description: 'Un chat qui saute', texte: '' }, 'Mon chat, petit'), 'Mon chat, petit\nUn chat qui saute');
assert.equal(texteVideo({ erreur: 'bloquée' }, 'Une recette de pain'), 'Une recette de pain', 'refusée par TikTok : ton verso suffit');
assert.equal(texteVideo(undefined, 'Sans verso de machine'), 'Sans verso de machine');
const aSoi = versosVideosASoi({ 'https://www.tiktok.com/@quelquun/video/123': { texte: ' Du pain ' }, 'https://www.tiktok.com/@x/video/456': { texte: '  ' },
  'https://www.tiktokv.com/share/video/789/': { texte: 'le lien de l\'export' },
  'photo:abc': { texte: 'une photo' }, 'conversation:u1': { texte: 'une conversation' } });
assert.deepEqual([...aSoi], [['123', 'Du pain'], ['789', 'le lien de l\'export']], 'seulement les vidéos TikTok, et pas les versos vides');
assert.notEqual(empreinte('abc'), empreinte('abd'));

// l'agenda : le titre, le lieu, la description ; ni invités, ni adresses web ou de courriel, ni balises
const ev = { titre: 'Atelier de reliure', lieu: 'Atelier du Vieux-Port', invites: ['Alex Martin'],
  description: '<p>Apporter du fil.<br>Inscription : https://exemple.org/atelier ou quelquun@exemple.org</p>' };
assert.equal(texteAgenda(ev), 'Atelier de reliure\nAtelier du Vieux-Port\nApporter du fil. Inscription : ou');
assert.ok(!texteAgenda(ev).includes('Alex'), 'pas les invités');
assert.equal(texteAgenda({ titre: '(sans titre)', lieu: '', description: '' }), '', 'rien à dire : pas de vecteur');
assert.equal(texteAgenda({ titre: 'Dentiste' }), 'Dentiste');
assert.equal(cleAgenda('Dentiste'), cleAgenda('Dentiste'), 'les fois d\'un même événement partagent leur vecteur');
assert.notEqual(cleAgenda('Dentiste'), cleAgenda('Dentiste\nClinique du coin'), 'changé : un vecteur neuf');
assert.ok(cleAgenda('Dentiste').startsWith('agenda:'));

// les notes : le texte, sans adresses, images ni en-tête de fleur ; le verso de la personne d'abord
assert.equal(texteEcrit('Penser à rappeler le jardinier https://exemple.org/x'), 'Penser à rappeler le jardinier');
assert.equal(texteEcrit('https://www.instagram.com/reel/AbC123/?igsh=xyz'), '', 'un lien seul : rien');
assert.equal(texteEcrit('https://www.instagram.com/reel/AbC123/', 'Une recette de pain'), 'Une recette de pain', 'son verso le place');
assert.equal(texteEcrit('🌸 Fleur · 2026-12-01 13:40\nUne idée sur le temps\n![](https://exemple.org/i.png)'), 'Une idée sur le temps');
assert.equal(texteEcrit('Voir [la page](https://exemple.org) demain'), 'Voir la page demain');
assert.equal(texteEcrit('ok'), '', 'trop court');
const notes = [
  { t: 1, texte: 'Une note sur le jardin' },
  { t: 2, n: 1, texte: 'https://www.instagram.com/p/XyZ/', partage: true },
  { t: 3, texte: 'https://vt.tiktok.com/ZS1/', partage: true, idv: '123' },   // une vidéo : son genre à elle
  { t: 4, image: 'img-1.jpg' },
  { t: 5, texte: 'Une note sur le jardin' },   // le même texte : un seul vecteur
];
const en = elementsEcrits(notes, { 'ecrit:2-1': { texte: 'Un chat sur Instagram' } });
assert.deepEqual(en.map(e => e.texte), ['Une note sur le jardin', 'Un chat sur Instagram']);
assert.ok(en.every(e => e.cle === cleEcrit(e.texte) && e.cle.startsWith('ecrit:')));

const versos = {};
for (let i = 0; i < 250; i++) versos[String(1000 + i)] = { description: `vidéo ${i} sur le jardin`, texte: i % 2 ? `paroles ${i}` : '' };
versos['9999'] = { erreur: 'Your IP address is blocked from accessing this post' };
const elements = async () => Object.entries(versos).map(([id, m]) => ({ cle: cleVideo(id), texte: texteVideo(m) })).filter(e => e.texte);

let appels = 0, modeles = new Set();
const faux = async (url, opts) => {
  if (url.endsWith('/key')) return { ok: true, json: async () => ({ data: { usage: 1 + appels * 0.001 } }) };
  appels++;
  const d = JSON.parse(opts.body);
  modeles.add(d.model);
  assert.deepEqual(d.provider, { data_collection: 'deny', zdr: true }, 'sans rétention');
  return { ok: true, json: async () => ({ model: d.model, usage: { cost: 0.0001 * d.input.length, prompt_tokens: 10 * d.input.length },
    data: d.input.map((t, i) => ({ index: i, embedding: Array.from({ length: 1024 }, (_, j) => Math.sin(j + t.length)) })) }) };
};
const magasin = magasinElementsMemoire();
let modele = 'qwen/qwen3-embedding-8b';
const v = creerVectorisationElements({ elements, modele: async () => modele, cle: () => 'sk-or-essai', magasin, fetch: faux, pauses: [0] });

let e = await v.etat();
assert.deepEqual([e.total, e.faits, e.restants], [250, 0, 250]);
// premier toucher : un paquet, puis le prix du reste
e = await v.avancer();
assert.equal(appels, 1);
assert.deepEqual([e.faits, e.restants], [50, 200], 'un paquet de 50');
assert.ok(e.estimeReste > 0, 'le prix du reste');
assert.deepEqual([...modeles], ['qwen/qwen3-embedding-8b'], 'le modèle des conversations');
// second toucher : tout le reste
e = await v.avancer({ toutes: true });
assert.deepEqual([e.faits, e.restants], [250, 0]);
const tous = await magasin.tous();
assert.equal(tous.size, 250);
assert.equal(tous.get('tiktok:1000').length, 256, 'tronqués à 256 dimensions');
assert.ok(Math.abs(Math.hypot(...tous.get('tiktok:1000')) - 1) < 1e-5, 'de longueur 1');
assert.ok(Math.abs(e.cout - 0.025) < 1e-9, `dépensé : ${e.cout}`);
// une transcription arrivée après : seule cette vidéo est refaite
versos['1000'].texte = 'des paroles enfin transcrites';
e = await v.etat();
assert.equal(e.restants, 1);
const avant = appels;
e = await v.avancer({ toutes: true });
assert.equal(appels - avant, 1);
assert.equal(e.restants, 0);
// un autre modèle pour les conversations : tout est refait
modele = 'openai/text-embedding-3-large';
e = await v.avancer();
assert.equal(e.faits, 50, 'refaits depuis le début');
assert.equal(e.modele, 'openai/text-embedding-3-large');
// sans vecteurs de conversations : on ne commence pas
const sans = creerVectorisationElements({ elements, modele: async () => null, cle: () => 'sk', magasin: magasinElementsMemoire(), fetch: faux });
await assert.rejects(sans.avancer(), /conversations/);
const sansCle = creerVectorisationElements({ elements, modele: async () => modele, cle: () => '', magasin: magasinElementsMemoire(), fetch: faux });
await assert.rejects(sansCle.avancer(), /clé/);

// le réseau qui lâche une fois : on réessaie, sans rien dire
let coupures = 1;
const instable = async (url, opts) => { if (!url.endsWith('/key') && coupures-- > 0) throw new TypeError('Failed to fetch'); return faux(url, opts); };
const v2 = creerVectorisationElements({ elements, modele: async () => modele, cle: () => 'sk', magasin: magasinElementsMemoire(), fetch: instable, pauses: [0, 0] });
e = await v2.avancer({ toutes: true });
assert.deepEqual([e.faits, e.refuses], [250, 0], 'repris après une coupure');
// un texte qu'OpenRouter n'accepte jamais (sans réponse lisible) : le paquet est coupé en deux jusqu'à lui ; les autres passent
const capricieux = async (url, opts) => { if (!url.endsWith('/key') && JSON.parse(opts.body).input.some(x => x.includes('vidéo 7 '))) throw new TypeError('Failed to fetch'); return faux(url, opts); };
const v3 = creerVectorisationElements({ elements, modele: async () => modele, cle: () => 'sk', magasin: magasinElementsMemoire(), fetch: capricieux, pauses: [0] });
e = await v3.avancer({ toutes: true });
assert.deepEqual([e.faits, e.restants, e.refuses], [249, 1, 1], 'un seul texte laissé de côté');
// plus de réseau du tout : on s'arrête, en disant que même un tout petit essai échoue
const coupe = async url => { if (url.endsWith('/key')) return { ok: false }; throw new TypeError('Failed to fetch'); };
const v4 = creerVectorisationElements({ elements, modele: async () => modele, cle: () => 'sk', magasin: magasinElementsMemoire(), fetch: coupe, pauses: [0] });
await assert.rejects(v4.avancer(), /petit essai échoue aussi/);
console.log('vecteurs des éléments : bon');
