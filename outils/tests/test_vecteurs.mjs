// node outils/tests/test_vecteurs.mjs
// Les vecteurs des conversations entières (conversations, corps et OpenRouter
// inventés) : découpage en passages, règle sans rétention, modèle de repli,
// premier paquet puis arrêt, prix estimé, plusieurs paquets en vol, reprise
// après coupure, conversation sans corps, vecteurs d'avant remplacés.
import assert from 'node:assert/strict';
import { creerVectorisation, magasinMemoire, texteDe, dollars, desserrer, DIM, ADRESSE, ADRESSE_CLE } from '../../docs/app/vecteurs.js';
import { passages, nettoyer, groupes, GRAIN, MAX } from '../../docs/app/passages.js';

// ─── le découpage ───
assert.equal(nettoyer('Voir [la page](https://ex.fr/a) et https://ex.fr/b **ici**[1].\n\n## Sources\n1. x'), 'Voir la page et ici.');
const long = Array.from({ length: 40 }, (_, i) => `Phrase numéro ${i} sur les fougères et la forêt.`).join(' ');
const g = groupes(long);
assert.ok(g.length >= 3 && g.every(x => x.length <= MAX), g.map(x => x.length));
assert.ok(g.every(x => /\.$/.test(x)), 'coupé aux fins de phrases');
const ps = passages([['personne', 'résume ça https://youtu.be/xyz'], ['ia', 'La vidéo parle des fougères.\n\n' + long], ['personne', 'Et la forêt ?'], ['ia', 'La forêt garde l\'eau.']]);
assert.equal(ps[0].tour, 1); assert.equal(ps[0].texte.split('\n')[0], 'résume ça', 'la question courte attachée, sans adresse');
assert.ok(ps.every(p => p.role === 'ia'), 'une question courte n\'est pas un passage');
assert.equal(ps.at(-1).texte, 'Et la forêt ?\nLa forêt garde l\'eau.');
assert.ok(!ps.some(p => /youtu|https/.test(p.texte)));
const reflexion = 'Je pense que ' + 'la lenteur est une force. '.repeat(20);
assert.equal(passages([['personne', reflexion]])[0].role, 'personne', 'une longue intervention de la personne est un passage');
assert.equal(GRAIN, 'passages-600');

// ─── la vectorisation ───
const convs = Array.from({ length: 30 }, (_, i) => ({ uuid: 'c' + String(i).padStart(2, '0'), titre: 'Sujet ' + i, question: 'Question ' + i, verso: 'Réponse ' + i }));
// chaque conversation : 3 tours, la réponse longue (plusieurs passages) ; c29 n'a pas de corps
const corps = Object.fromEntries(convs.slice(0, 29).map((c, i) => [c.uuid, [['personne', 'Question ' + i + ' ?'], ['ia', `Réponse ${i}. ` + long]]]));
const lireCorps = async u => corps[u] || null;
const tailles = async () => Object.fromEntries(Object.entries(corps).map(([u, t]) => [u, t.reduce((s, x) => s + x[1].length, 0)]));

function faux({ couperApres = -1 } = {}) {
  const appels = []; let usage = 1.0, n = 0, enVol = 0, maxVol = 0;
  const f = async (url, o = {}) => {
    if (url === ADRESSE_CLE) return { ok: true, status: 200, json: async () => ({ data: { usage } }) };
    assert.equal(url, ADRESSE);
    const b = JSON.parse(o.body);
    appels.push(b);
    assert.deepEqual(b.provider, { data_collection: 'deny', zdr: true });
    if (b.model === 'qwen/qwen3-embedding-8b') return { ok: false, status: 404, json: async () => ({ error: { message: 'No endpoints' } }) };
    if (n++ === couperApres) throw new Error('réseau coupé');
    enVol++; maxVol = Math.max(maxVol, enVol);
    await new Promise(r => setTimeout(r, 5));
    enVol--;
    usage += 0.00001 * b.input.reduce((s, t) => s + t.length, 0) / 100;
    return { ok: true, status: 200, json: async () => ({ model: b.model, usage: { prompt_tokens: 10 * b.input.length },
      data: b.input.map((t, index) => ({ index, embedding: Array.from({ length: 1024 }, (_, k) => ((t.length * 7 + k) % 11) - 5) })) }) };
  };
  return { f, appels, max: () => maxVol };
}
const creer = (f, magasin, paquet = 20) => creerVectorisation({ conversations: () => convs, lireCorps, tailles, decouper: passages, grain: GRAIN,
  cle: () => 'sk-or-v1-test', magasin, fetch: f, paquet });

{
  const { f, appels, max } = faux();
  const magasin = magasinMemoire();
  const v = creer(f, magasin);
  let e = await v.avancer();
  assert.equal(appels.filter(b => b.model !== 'qwen/qwen3-embedding-8b').length, 1, 'un seul paquet au premier toucher');
  assert.equal(e.modele, 'openai/text-embedding-3-large', 'repli sur le modèle suivant');
  assert.ok(e.faits >= 1 && e.faits < 30, e.faits);
  assert.ok(e.cout > 0 && e.estimeReste > 0, e);
  assert.ok(appels[1].input.every(t => !/^Sujet/.test(t)), 'pas de titre');
  e = await v.avancer({ toutes: true });
  assert.equal(e.faits, 30); assert.equal(e.restantes, 0);
  assert.ok(max() >= 2, 'plusieurs paquets en vol');
  assert.equal(e.sansCorps, 1, 'c29, sans corps : son début seulement');
  const p = (await magasin.passages()).get('c03');
  assert.equal(p.q.length, p.n * DIM); assert.ok(p.n >= 3);
  const v0 = desserrer(p, 0);
  assert.ok(Math.abs(v0.reduce((s, x) => s + x * x, 0) - 1) < 0.02, 'serré, presque de longueur 1');
  assert.equal(p.tours[0], 1);
  assert.equal((await magasin.passages()).get('c29').tours[0], -1);
  const m = (await magasin.tous()).get('c03');
  assert.equal(m.length, DIM);
  assert.equal(e.passages, [...(await magasin.passages()).values()].reduce((s, x) => s + x.n, 0));
}

{
  // coupure : les conversations finies restent, on reprend
  const { f } = faux({ couperApres: 3 });
  const magasin = magasinMemoire();
  const v = creer(f, magasin);
  await v.avancer();
  await assert.rejects(v.avancer({ toutes: true }), /réseau coupé|injoignable/);
  const apres = (await v.etat()).faits;
  assert.ok(apres >= 1 && apres < 30, apres);
  const e = await v.avancer({ toutes: true });
  assert.equal(e.faits, 30, 'reprise');
}

{
  // des vecteurs d'avant (un autre grain) : comptés à refaire, remplacés au départ
  const { f } = faux();
  const magasin = magasinMemoire();
  await magasin.ecrire([['c00', new Float32Array(1024), { n: 1 }]]);
  await magasin.ecrireMeta({ modele: 'qwen/qwen3-embedding-8b', dim: 1024, n: 1 });
  const v = creer(f, magasin);
  let e = await v.etat();
  assert.equal(e.ancien, true); assert.equal(e.faits, 0);
  e = await v.avancer({ toutes: true });
  assert.equal(e.ancien, false); assert.equal(e.faits, 30);
}

{
  const v = creerVectorisation({ conversations: () => convs, decouper: passages, grain: GRAIN, cle: () => '', magasin: magasinMemoire(), fetch: async () => { throw new Error('non'); } });
  await assert.rejects(v.avancer(), /clé OpenRouter/);
}
assert.equal(dollars(0.0712), '0,07 $');
assert.equal(texteDe({ titre: 'a', question: 'a', verso: 'b' }), 'a\nb');
console.log('vecteurs : ok');
