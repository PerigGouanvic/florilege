// Le banc de Flora : son vrai harnais (docs/app/flora-cerveau.js), sa vraie scène
// (flora-scene.js), une carte inventée (monde.mjs) et une vraie IA. Il dit combien
// de demandes réussissent, et montre celles qui ratent.
//
//   node banc.mjs --modele=chemin.gguf [--lot=a,b,c,d,e,f,g,h] [--fois=2] [--seul=id,id] [--part=1/2] [--fils=2] [--sortie=fichier.json]
//                 [--sens=vecteurs.gguf (avec --avec=sens)] [--sans=piece,piece] [--avec=piece] [--consigne] [--mission=dossier:levain] [--fille=relieuse:sujet]
//
// --sans et --avec éteignent ou allument des pièces du harnais (flora-pieces.js) : c'est
// ainsi qu'on sait ce que chacune apporte. --consigne montre ce que l'IA reçoit.
// Par défaut l'IA est un fichier GGUF joué dans la machine (node-llama-cpp, à installer
// à part : npm i node-llama-cpp) ; Gemma 4 E2B est le modèle du téléphone. Avec
// --openrouter=nom/du-modele et la clé dans OPENROUTER_CLE, c'est la prise en ligne.
// Rien n'est envoyé nulle part sans cela : la carte est inventée de toute façon.
process.env.TZ = 'America/Toronto';
import { writeFileSync, readFileSync } from 'node:fs';
// après le fuseau : un import ordinaire passerait avant lui, et daterait les cartes en UTC
const { fabriquerMonde, MAINTENANT } = await import('./monde.mjs');
const { SCENARIOS, vues, ECRANS } = await import('./scenarios.mjs');
const { SCENARIOS_C } = await import('./scenarios-c.mjs');   // écrit à l'aveugle, puis ouvert pour en tirer des règles
const { SCENARIOS_D } = await import('./scenarios-d.mjs');   // écrit à l'aveugle, jugé, puis ouvert pour en tirer des règles
const { SCENARIOS_E } = await import('./scenarios-e.mjs');   // écrit à l'aveugle, jugé (18/40), puis ouvert
const { SCENARIOS_F } = await import('./scenarios-f.mjs');   // écrit à l'aveugle, jugé (11/40), puis ouvert : pour juger encore, en faire écrire un autre
const { SCENARIOS_G } = await import('./scenarios-g.mjs');   // des conversations sur elle (« tours ») ; ouvert le 25 déc.
const { SCENARIOS_H } = await import('./scenarios-h.mjs').catch(() => ({ SCENARIOS_H: [] }));   // d'autres, écrites à l'aveugle après les règles tirées de g
const { SCENARIOS_I } = await import('./scenarios-i.mjs').catch(() => ({ SCENARIOS_I: [] }));   // et d'autres encore, écrites à l'aveugle après l'oreille (flora-oreille.js)

const opt = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([\w-]+)(?:=(.*))?$/); return m ? [m[1], m[2] ?? true] : [a, true]; }));
const APP = new URL(opt.app ? 'file://' + opt.app + '/' : '../../docs/app/', import.meta.url);

// ── un téléphone sans écran ──
const magasin = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
globalThis.innerWidth = 412; globalThis.innerHeight = 915;
globalThis.localStorage = magasin();
const { brancherScene } = await import(new URL('flora-scene.js', APP));
const contrat = await import(new URL('flora-contrat.js', APP));
const { demarrerCerveau } = await import(new URL('flora-cerveau.js', APP));
const { extraire, lireJson } = await import(new URL('flora-cerveau-actions.js', APP));
const guide = await import(new URL('guide.js', APP)).catch(() => null);
const { reduire } = await import(new URL('flora-ia-locale.js', APP));
// le harnais modulaire (absent des versions d'avant le 25 déc. 2026, que --app sait encore jouer)
const wiki = await import(new URL('flora-wiki.js', APP)).catch(() => null);
const pieces = await import(new URL('flora-pieces.js', APP)).catch(() => null);
const catalogue = await import(new URL('flora-catalogue.js', APP)).catch(() => null);
const pagesWiki = wiki ? wiki.lirePages(readFileSync(new URL('flora-wiki.md', APP), 'utf8')) : null;

// ── le monde et sa scène ──
const monde = fabriquerMonde();
let vue = null;
const mt = s => new Date(s).getTime();
const poserVue = nom => {
  const v = vues[nom], idx = v.cartes.map(monde.indice);
  // les plus grandes d'abord ; la carte fixée est grande, au milieu de l'écran
  const rects = idx.map((i, k) => v.fixee && monde.indice(v.fixee) === i ? { x: 80, y: 330, w: 250, h: 260 } : { x: 10 + (k % 2) * 200, y: 20 + k * 90, w: 150, h: 110 - k * 4 });
  vue = { debut: mt(v.de), fin: mt(v.a), n: idx.length, i: idx, rects };
};
poserVue('present');
// --sens=modele.gguf : la recherche par le sens, comme sur un téléphone qui a vectorisé (florilege.js, echosParLeSens)
async function sensDe(chemin) {
  const { getLlama } = await import('node-llama-cpp');
  const llama = await getLlama({ gpu: false, logLevel: 'error' }), model = await llama.loadModel({ modelPath: chemin }), ctx = await model.createEmbeddingContext({ contextSize: 1024, threads: 2 });
  const un = async t => { const v = (await ctx.getEmbeddingFor(t)).vector, n = Math.hypot(...v); return v.map(x => x / n); };
  const cartes = [];
  for (const s of monde.S) cartes.push(await un([s.titre, s.nom, s.texte, s.dos, s.question, s.verso, s.machine?.description, s.machine?.texte, ...(s.tours || []).map(x => x[1])].filter(Boolean).join('\n').slice(0, 1200)));
  return async texte => { const q = await un(texte), r = cartes.map((v, i) => ({ i, score: v.reduce((a, x, k) => a + x * q[k], 0) })).sort((a, b) => b.score - a.score), seuil = Math.max(0.3, r[0].score * 0.75); return r.filter(x => x.score >= seuil); };
}
const echosParLeSens = opt.sens ? await sensDe(opt.sens) : undefined;
const scene = brancherScene({
  echosParLeSens,
  S: () => monde.S, N: () => monde.S.length, visibles: () => ({ n: vue.n, i: vue.i, rects: vue.rects }), incl: () => 0,
  pointDuPlan: (x, y) => ({ y: y === 0 ? vue.debut : vue.fin }), tDe: y => y, rectEcran: i => { const k = vue.i.indexOf(i); return k < 0 ? null : vue.rects[k]; },
  volerVers: async () => {}, cadrerSpica: () => ({}), cadrerPeriode: () => ({}), chercherMots: monde.chercherMots, versoDe: monde.versoDe, machineDe: monde.machineDe,
  lireConversation: monde.lireConversation, avancer: is => is.length, plier: () => ({ ok: true, message: '' }), deplier: () => true, rassembler: () => {}, disperser: () => {},
  liens: () => [], relier: () => true, delier: () => true, ouvrir: () => true, laVue: () => ({}),
  allerAuPresent: async () => ({ ok: true }), effacer: async () => ({ ok: true }), ranger: async () => ({ ok: true }), selectionner: () => ({ ok: true }),
});
const laVraieScene = contrat.laScene();
monde.id = motif => scene.idDe(monde.indice(motif));
const guideCharge = (() => { try { const lire = f => readFileSync(new URL(f, APP), 'utf8'); return guide?.assembler ? guide.assembler(lire('guide.md'), lire('manuel.md')) : null; } catch (_) { return null; } })();

// ── les prises ──
async function priseGGUF(chemin) {
  const { getLlama } = await import('node-llama-cpp');
  const llama = await getLlama({ gpu: false, logLevel: 'error' });
  const model = await llama.loadModel({ modelPath: chemin });
  const ctx = await model.createContext({ contextSize: 8192, threads: Number(opt.fils || 4), swaFullCache: true });
  const seq = ctx.getSequence();
  const S = t => model.tokenize(t, true), N = t => model.tokenize(t, false);
  const FIN = S('<turn|>')[0];
  const seance = { nom: chemin.split('/').pop(), graine: 1 };
  seance.envoyer = async (messages, trace) => {
    const ms = reduire(messages);          // ce que fait la prise du téléphone (flora-ia-locale.js)
    const jetons = [model.tokens.bos];
    for (const m of ms) jetons.push(...S(`<|turn>${m.role === 'assistant' ? 'model' : m.role}\n`), ...N(m.content.trim()), ...S('<turn|>\n'));
    jetons.push(...S('<|turn>model\n'));
    if (trace) trace.jetons = jetons.length;
    if (jetons.length > 8192 - 300) throw new Error(`trop long pour le téléphone : ${jetons.length} jetons`);
    await seq.adaptStateToTokens(jetons.slice(0, -1), false);
    const sortie = [];
    for await (const j of seq.evaluate(jetons.slice(seq.nextTokenIndex), { temperature: 0.4, topK: 40, topP: 0.95, seed: seance.graine })) {
      if (j === FIN || model.isEogToken(j)) break;
      sortie.push(j);
      if (sortie.length > 900) break;
    }
    // le modèle ouvre parfois son canal de pensée : l'application du téléphone ne le montre pas
    return model.detokenize(sortie, false).replace(/<\|channel>[\s\S]*?<channel\|>/g, '').trim();
  };
  return seance;
}
async function priseEnLigne(modele) {
  const { priseOpenRouter } = await import(new URL('flora-cerveau-prise.js', APP));
  const p = priseOpenRouter({ cle: process.env.OPENROUTER_CLE, modele });
  return { nom: modele, graine: 0, envoyer: m => p.envoyer(m) };
}

// ── un scénario ──
const remplir = t => t.replace('VIOLONCELLE', monde.id('Premier cours de violoncelle')).replace('PERSEIDES', monde.id('Voir les Perséides')).replace('CADEAU', monde.id('Cadeau pour Odile'));
// une conversation (« tours ») : les répliques l'une après l'autre, dans la même mémoire ; chacune a son verdict
async function converser(sc, ia, graine) {
  const st = magasin(), res = [];
  for (const [k, t] of sc.tours.entries()) res.push(await jouer({ ...sc, id: `${sc.id}.${k + 1}`, dit: t.dit, attend: t.attend, avant: null, tours: null }, ia, graine, st));
  return res;
}
async function jouer(sc, ia, graine, st = magasin()) {
  ia.graine = graine;
  poserVue(sc.vue || 'present');
  contrat.enregistrerScene(sc.seule ? null : laVraieScene);
  if (sc.avant) st.setItem(contrat.CLES.conversation, JSON.stringify({ resume: '', tours: sc.avant.map(([q, t]) => ({ role: q === 'flora' ? 'assistant' : 'user', content: (q === 'florilege' ? '(Florilège) ' : '') + remplir(t) })) }));
  if (sc.ecran) st.setItem('florilege-flora-ecran', JSON.stringify({ ...ECRANS[sc.ecran], quand: MAINTENANT - 60000 }));
  for (const [liste, v] of [[opt.sans, false], [opt.avec, true]]) if (liste && pieces) for (const p of String(liste).split(',')) pieces.regler(p, v, st);
  const appels = [], ev = [];
  const cerveau = demarrerCerveau({
    stockage: st, maintenant: () => MAINTENANT,
    fabriquerPrise: () => ({ nom: ia.nom, local: !opt.openrouter, envoyer: async ms => { const tr = {}, t0 = Date.now(); let rep; if (opt.consigne) console.log(ms.map(m => `── ${m.role}\n${m.content}`).join('\n') + '\n═══'); try { rep = await ia.envoyer(ms, tr); } catch (e) { appels.push({ ...tr, erreur: e.message }); throw e; } appels.push({ ...tr, ms: Date.now() - t0, rep, question: ms.at(-1).content.slice(-300) }); return rep; } }),
    lireGuide: async mots => guide.pourIA(guideCharge, mots), guideEntier: async () => guideCharge,
    ...(pagesWiki ? { lirePages: () => wiki.assembler(pagesWiki) } : {}),
  });
  const arrets = ['flora:message', 'flora:proposition'].map(t => contrat.ecouter(t, d => ev.push({ t, ...d })));
  if (sc.poser) contrat.emettre('flora:posee', { cible: { type: 'spica', id: monde.id(sc.poser) } });
  else contrat.emettre('flora:dire', { texte: sc.dit });
  await new Promise(r => setTimeout(r, 5));
  await cerveau.attendre();
  arrets.forEach(f => f()); cerveau.arreter();
  const prop = ev.filter(e => e.t === 'flora:proposition').at(-1);
  const dits = ev.filter(e => e.t === 'flora:message' && e.de === 'flora');
  const LECTURES = catalogue?.LECTURES || contrat.LECTURES, LECT = Object.keys(LECTURES).map(x => x.toLowerCase());
  const lectures = appels.map(a => extraire(a.rep || '').brut).filter(b => b && LECT.includes(b.nom.toLowerCase()))
    .map(b => ({ action: Object.keys(LECTURES).find(k => k.toLowerCase() === b.nom.toLowerCase()), args: lireJson(b.args) }));
  // ce que Florilège a cherché d'avance compte comme lu : l'IA l'avait sous les yeux
  try { for (const l of JSON.parse(st.getItem('florilege-flora-trace') || '{}').lectures || []) if (l.avance) lectures.push(l); } catch (_) { /* pas de trace */ }
  const r = { action: prop?.action || null, args: prop?.args || null, resume: prop?.resume || '', texte: dits.map(d => d.texte).join('\n'), reponses: dits.at(-1)?.reponses || [], lectures, appels };
  let manques;
  try { manques = sc.attend(r, monde); } catch (e) { manques = ['attente en erreur : ' + e.message]; }
  for (const a of appels) if (a.erreur) manques.push('erreur de l\'IA : ' + a.erreur);
  return { id: sc.id, lot: sc.lot, groupe: sc.groupe, dit: sc.dit || `(posée sur « ${sc.poser} »)`, graine, ok: !manques.length, manques, action: r.action, args: r.args, texte: r.texte, reponses: r.reponses, lectures, appels };
}

// ── tout jouer ──
const ia = opt.openrouter ? await priseEnLigne(opt.openrouter) : await priseGGUF(opt.modele);
// --mission=recette:sujet : une mission entière, de la recherche au texte, montrée telle quelle
if (opt.mission) {
  const { creerMissions, lire } = await import(new URL('flora-mission.js', APP));
  const [recette, sujet] = String(opt.mission).split(':'), st = magasin(), t0 = Date.now();
  contrat.enregistrerScene(laVraieScene);
  const m = creerMissions({ stockage: st, laScene: contrat.laScene, maintenant: () => MAINTENANT, autresMots: () => [], prise: () => ia,
    emettre: (_, { mission }) => console.log(`${Math.round((Date.now() - t0) / 1000)} s : ${mission.etat} ${mission.k}/${mission.cartes.length}`) });
  console.log(m.lancer({ recette, sujet })); await m.attendre();
  console.log(JSON.stringify(lire(st)[0], null, 1)); process.exit(0);
}
const seuls = opt.seul ? String(opt.seul).split(',') : null;
const liste = [...SCENARIOS, ...SCENARIOS_C, ...SCENARIOS_D, ...SCENARIOS_E, ...SCENARIOS_F, ...SCENARIOS_G, ...SCENARIOS_H, ...SCENARIOS_I].filter(s => (!opt.lot || String(opt.lot).split(",").includes(s.lot)) && (!seuls || seuls.includes(s.id)));
const [part1, parts] = String(opt.part || '1/1').split('/').map(Number);   // pour jouer des moitiés en parallèle
const fois = Number(opt.fois || 2), res = [];
// --fille=metier:sujet : une fille de Flora, sa marche et sa récolte
if (opt.fille) {
  const F = await import(new URL('flora-filles.js', APP)), [metier, sujet] = String(opt.fille).split(':'), st = magasin(), t0 = Date.now(), s = () => Math.round((Date.now() - t0) / 1000);
  contrat.enregistrerScene(laVraieScene);
  let g = Number(opt.graine || 7);
  const m = F.creerFilles({ stockage: st, laScene: contrat.laScene, maintenant: () => MAINTENANT, hasard: () => (g = (g * 16807) % 2147483647) / 2147483647,
    prise: () => ({ ...ia, local: !opt.openrouter, envoyer: async ms => { const r = await ia.envoyer(ms); if (opt.consigne) console.log(ms.map(x => x.content).join('\n') + '\n═══ ' + r + '\n'); return r; } }) });
  console.log(m.envoyer({ metier, sujet })); await m.attendre();
  const f = F.lire(st).filles[0];
  console.log(`${f.titre} : ${f.vues}/${f.total}, ${f.appels} demandes, ${s()} s. ${F.ouEnEst(f)}`);
  for (const r of f.recolte) console.log(`\n${r.n}. ${r.sorte} : ${r.cartes.map(c => `« ${c.titre.slice(0, 50)} » (${new Date(c.t).toLocaleDateString('fr-CA')})`).join(' + ')}\n   ${r.texte.replace(/\n/g, '\n   ')}`);
  process.exit(0);
}
// --trouver : seulement la recherche (flora-trouver.js), pour chaque demande : ce qu'elle choisit
if (opt.trouver) {
  const { trouver } = await import(new URL('flora-trouver.js', APP)), { motsDAvance, nomsPropres } = await import(new URL('flora-outils.js', APP));
  let k = 0;
  for (const sc of liste) if (sc.dit && k++ % parts === part1 - 1) {
    const t1 = Date.now(), dits = [], mots = motsDAvance(sc.dit).join(' ');
    const r = await trouver({ dit: sc.dit, mots, scene: laVraieScene, propres: nomsPropres(sc.dit), envoyer: async q => { const x = await ia.envoyer([{ role: 'user', content: q }]); dits.push(x); return x; } });
    console.log(`${sc.id} | ${sc.dit.slice(0, 100)}\n   ${mots} → ${r.comment} ; ${dits.map(x => x.replace(/\s+/g, ' ').slice(0, 120)).join(' ¦ ')} (${((Date.now() - t1) / 1000).toFixed(1)} s)\n   ${r.choisies ? '✓' : '·'} ${r.cartes.slice(0, 3).map(c => c.titre.slice(0, 40)).join(' / ') || 'rien'}`);
  }
  process.exit(0);
}
const t0 = Date.now();
for (let g = 1; g <= fois; g++) for (const [k, sc] of liste.entries()) {
  if (k % parts !== part1 - 1) continue;
  for (const r of sc.tours ? await converser(sc, ia, g) : [await jouer(sc, ia, g)]) {
  res.push(r);
  console.log(`${r.ok ? '✓' : '✗'} ${r.id} (${g}) ${r.appels.length} appel(s), ${Math.round(r.appels.reduce((s, a) => s + (a.ms || 0), 0) / 1000)} s${r.ok ? '' : ' : ' + r.manques.join(' ; ')}`);
  }
  if (opt.sortie) writeFileSync(opt.sortie, JSON.stringify({ ia: ia.nom, res }, null, 1));
}
const part = l => `${l.filter(r => r.ok).length}/${l.length}`;
console.log(`\n${ia.nom} : ${part(res)} en ${Math.round((Date.now() - t0) / 60000)} min ; ${(res.reduce((s, r) => s + r.appels.length, 0) / res.length).toFixed(2)} appels par demande`);
for (const c of ['lot', 'groupe']) console.log(c + ' : ' + [...new Set(res.map(r => r[c]))].map(x => `${x} ${part(res.filter(r => r[c] === x))}`).join(', '));
process.exit(0);
