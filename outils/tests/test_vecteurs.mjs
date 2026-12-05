// node outils/tests/test_vecteurs.mjs
// Les vecteurs des conversations (conversations et OpenRouter inventés) :
// texte envoyé, règle sans rétention, modèle de repli, premier paquet puis
// arrêt, prix estimé, reprise après coupure, troncature et normalisation.
import assert from 'node:assert/strict';
import { creerVectorisation, magasinMemoire, texteDe, normaliser, dollars, DIM_MAX, ADRESSE, ADRESSE_CLE } from '../../docs/app/vecteurs.js';

assert.equal(texteDe({ titre: 'Le compost', question: 'Le compost', verso: 'On mélange le vert et le brun.' }), 'Le compost\nOn mélange le vert et le brun.', 'sans doublon titre/question');
assert.ok(texteDe({ titre: 'x', verso: 'y'.repeat(5000) }).length <= 1200, 'texte borné');
const nv = normaliser(Array.from({ length: 4096 }, (_, i) => (i % 7) - 3));
assert.equal(nv.length, DIM_MAX, 'tronqué');
assert.ok(Math.abs(nv.reduce((s, x) => s + x * x, 0) - 1) < 1e-5, 'longueur 1');
assert.equal(normaliser([3, 4]).length, 2);
assert.equal(dollars(0.0712), '0,07 $');

// 250 conversations inventées
const convs = Array.from({ length: 250 }, (_, i) => ({ uuid: 'c' + String(i).padStart(3, '0'), titre: 'Sujet ' + i, question: 'Question ' + i, verso: 'Réponse ' + i }));

// Un OpenRouter inventé : le premier modèle n'a pas de fournisseur sans rétention.
function faux({ couperAuPaquet = -1 } = {}) {
  const appels = []; let usage = 1.0, paquets = 0;
  const f = async (url, o = {}) => {
    if (url === ADRESSE_CLE) return { ok: true, status: 200, json: async () => ({ data: { usage } }) };
    assert.equal(url, ADRESSE);
    const b = JSON.parse(o.body);
    appels.push(b);
    assert.deepEqual(b.provider, { data_collection: 'deny', zdr: true }, 'toujours sans rétention');
    assert.equal(o.headers.Authorization, 'Bearer sk-or-v1-test');
    if (b.model === 'qwen/qwen3-embedding-8b') return { ok: false, status: 404, json: async () => ({ error: { message: 'No endpoints found matching your data policy' } }) };
    if (paquets++ === couperAuPaquet) throw new Error('réseau coupé');
    usage += 0.0001 * b.input.length;   // 0,0001 $ par conversation
    return { ok: true, status: 200, json: async () => ({ model: b.model, usage: { prompt_tokens: 20 * b.input.length },
      data: b.input.map((t, index) => ({ index, embedding: Array.from({ length: 3072 }, (_, k) => ((t.length + k) % 5) - 2) })) }) };
  };
  return { f, appels };
}

{
  const { f, appels } = faux();
  const magasin = magasinMemoire();
  const v = creerVectorisation({ conversations: () => convs, cle: () => 'sk-or-v1-test', magasin, fetch: f });
  let e = await v.avancer();
  assert.equal(e.faits, 100, 'un seul paquet au premier toucher');
  assert.equal(e.modele, 'openai/text-embedding-3-large', 'repli sur le modèle suivant');
  assert.equal(e.dim, 1024);
  assert.ok(Math.abs(e.cout - 0.01) < 1e-9, 'prix mesuré par la dépense de la clé');
  assert.ok(Math.abs(e.estimeReste - 0.015) < 1e-9, 'prix estimé du reste');
  assert.equal(e.jetons, 2000);
  assert.equal(appels[1].input[0], 'Sujet 0\nQuestion 0\nRéponse 0', 'le texte envoyé');
  const vus = [];
  e = await v.avancer({ toutes: true, rapporter: x => vus.push(x.faits) });
  assert.equal(e.faits, 250); assert.equal(e.restantes, 0);
  assert.deepEqual(vus, [200, 250], 'l\'avancée se voit');
  assert.ok(appels.slice(2).every(b => b.model === 'openai/text-embedding-3-large'), 'le modèle trouvé reste');
  const tous = await magasin.tous();
  assert.equal(tous.size, 250); assert.equal(tous.get('c007').length, 1024);
  await v.effacer();
  assert.equal((await v.etat()).faits, 0, 'effacés');
}

{
  // coupure au deuxième paquet : le premier reste, on reprend où on en était
  const { f } = faux({ couperAuPaquet: 1 });
  const magasin = magasinMemoire();
  const v = creerVectorisation({ conversations: () => convs, cle: () => 'sk-or-v1-test', magasin, fetch: f });
  await v.avancer();
  await assert.rejects(v.avancer({ toutes: true }), /réseau coupé|injoignable/);
  assert.equal((await v.etat()).faits, 100, 'rien de perdu');
  const e = await v.avancer({ toutes: true });
  assert.equal(e.faits, 250, 'reprise');
}

{
  // sans clé
  const v = creerVectorisation({ conversations: () => convs, cle: () => '', magasin: magasinMemoire(), fetch: async () => { throw new Error('ne doit pas appeler'); } });
  await assert.rejects(v.avancer(), /clé OpenRouter/);
}

{
  // aucun modèle sans rétention
  const f = async url => url === ADRESSE_CLE ? { ok: false, status: 500, json: async () => ({}) } : { ok: false, status: 404, json: async () => ({ error: { message: 'No endpoints' } }) };
  const v = creerVectorisation({ conversations: () => convs, cle: () => 'k', magasin: magasinMemoire(), fetch: f });
  await assert.rejects(v.avancer(), /Aucun modèle de vecteurs/);
}

console.log('vecteurs : ok');
