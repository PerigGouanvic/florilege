// node outils/tests/test_vecteurs_elements.mjs
// La vectorisation des vidéos (vecteurs-elements.js), sans réseau : un faux
// OpenRouter, des versos inventés.
import assert from 'node:assert/strict';
import { creerVectorisationElements, magasinElementsMemoire, texteVideo, cleVideo, empreinte } from '../../docs/app/vecteurs-elements.js';

// le texte : la description et les paroles, jamais le résumé (il invente parfois)
assert.equal(texteVideo({ description: 'Un chat qui saute #chat', texte: 'Regarde-le !', resume: 'Une pièce de théâtre' }), 'Un chat qui saute #chat\nRegarde-le !');
assert.equal(texteVideo({ description: 'Seulement la description', texte: '' }), 'Seulement la description');
assert.equal(texteVideo({ erreur: 'bloquée' }), '');
assert.equal(texteVideo(null), '');
assert.equal(cleVideo('123'), 'tiktok:123');
assert.notEqual(empreinte('abc'), empreinte('abd'));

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
const v = creerVectorisationElements({ elements, modele: async () => modele, cle: () => 'sk-or-essai', magasin, fetch: faux });

let e = await v.etat();
assert.deepEqual([e.total, e.faits, e.restants], [250, 0, 250]);
// premier toucher : un paquet, puis le prix du reste
e = await v.avancer();
assert.equal(appels, 1);
assert.deepEqual([e.faits, e.restants], [100, 150]);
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
assert.equal(e.faits, 100, 'refaits depuis le début');
assert.equal(e.modele, 'openai/text-embedding-3-large');
// sans vecteurs de conversations : on ne commence pas
const sans = creerVectorisationElements({ elements, modele: async () => null, cle: () => 'sk', magasin: magasinElementsMemoire(), fetch: faux });
await assert.rejects(sans.avancer(), /conversations/);
const sansCle = creerVectorisationElements({ elements, modele: async () => modele, cle: () => '', magasin: magasinElementsMemoire(), fetch: faux });
await assert.rejects(sansCle.avancer(), /clé/);
console.log('vecteurs des éléments : bon');
