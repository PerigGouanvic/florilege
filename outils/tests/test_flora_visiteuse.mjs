// node outils/tests/test_flora_visiteuse.mjs
// La visiteuse : un passage du passé qui répond au présent, mot pour mot. Des cartes et des
// conversations inventées, une fausse IA. Quand elle se tait ; ce qu'on lui demande ; garder,
// faire venir, refuser.
process.env.TZ = 'America/Toronto';
import assert from 'node:assert/strict';
const { emettre, ecouter, enregistrerScene } = await import('../../docs/app/flora-contrat.js');
const F = await import('../../docs/app/flora-filles.js'), V = await import('../../docs/app/flora-visiteuse.js'), W = await import('../../docs/app/flora-visites.js');
const L = await import('../../docs/app/lemmes-dehors.js'), P = await import('../../docs/app/flora-pieces.js');

const magasin = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
const T = s => new Date(s).getTime(), ICI = T('2026-12-10T14:20'), J = 864e5, pause = () => new Promise(r => setTimeout(r, 5));

// ── ce qu'on dit ──
const d = V.demandeVisite;
for (const t of ['Qu\'est-ce que le passé en dit ?', 'que dit le passé ?', 'Flora, qu\'est-ce que mon passé en dit', 'le passé en dit quoi ?', 'fais venir une visite du passé', 'est-ce que j\'ai déjà vécu ça ?', 'Qu\'est-ce que le passé dit de ça ?', 'qu’en dit le passé ?']) assert.deepEqual(d(t), { quoi: 'visite' }, t);
assert.deepEqual(d('Qu\'est-ce que le passé dit de mon sommeil ?'), { quoi: 'visite', sujet: 'mon sommeil' });
assert.deepEqual(d('que dit le passé sur l\'été à la mer'), { quoi: 'visite', sujet: 'l\'été à la mer' });
for (const t of ['arrête les visites', 'plus de visites', 'Arrête de me faire des visites', 'je ne veux plus de visite du passé']) assert.equal(d(t)?.quoi, 'arreter', t);
assert.equal(d('reprends les visites').quoi, 'reprendre');
for (const t of ['le passé est le passé', 'j\'ai reçu de la visite hier', 'qu\'est-ce que tu en dis ?', 'raconte-moi mon année passée', 'arrête', 'une visite au musée la semaine passée', 'qu\'est-ce que j\'ai fait la semaine passée ?']) assert.equal(d(t), null, t);

// ── l'extrait : mot pour mot, et ce qui parle de la même chose ──
const LONG = 'Le four se règle à part. ' + 'La farine se garde au sec, loin de la lumière et du bruit. '.repeat(6) + 'Quand le levain retombe, il a faim : nourris-le avant de le juger. ' + 'Le sel vient en dernier, toujours, après le repos de la pâte. '.repeat(5);
const e = V.extrait(LONG, 'Mon levain est encore retombé cette nuit.', 200);
assert.ok(e.includes('Quand le levain retombe, il a faim : nourris-le avant de le juger.'), e); assert.ok(e.startsWith('[…] ') && e.endsWith(' […]') && e.length < 230);
for (const s of e.replace(/\[…\] ?/g, '').trim().split(/(?<=\.) /)) assert.ok(LONG.includes(s), 'rien d\'inventé : ' + s);
assert.equal(V.extrait('Court.', 'x'), 'Court.');

// ── une carte inventée ──
const CARTES = {
  n1: { id: 'n1', lien: 'ecrit:1', type: 'note', titre: 'Mon levain est encore retombé', t: ICI - 5 * 36e5, texte: 'Mon levain est encore retombé cette nuit, je pense tout jeter et recommencer.', verso: '' },
  n2: { id: 'n2', lien: 'ecrit:2', type: 'note', titre: 'Pain', t: ICI - 20 * 36e5, texte: 'Acheter du pain', verso: '' },
  a3: { id: 'a3', lien: 'agenda:3', type: 'agenda', titre: 'Dentiste demain, ne pas oublier la carte et les papiers', t: ICI - 3 * 36e5, texte: 'Dentiste demain, ne pas oublier la carte et les papiers', verso: '' },
};
const passage = (k, plus = {}) => ({ id: 'c' + k, lien: 'https://exemple.invalid/' + k, t: T('2025-02-0' + k + 'T12:00'), titre: 'Le pain au levain ' + k, type: 'conversation', source: 'Claude', tour: 3, part: 0, role: 'ia', passage: `Quand le levain retombe, il a faim : nourris-le avant de le juger (${k}).`, question: 'Mon levain retombe, est-il mort ?', avant: 'Avant.', apres: 'Après.', force: 0.8, ...plus });
function sceneDe({ passages = [passage(1), passage(2), passage(3)], parLeSens = true, cartes = CARTES } = {}) {
  const faits = [], cherches = [];
  return { faits, cherches, scene: {
    lot: () => [], combien: () => 3, spica: id => cartes[id] || null, lire: async id => cartes[id] || null, regard: () => ({ fixee: null }),
    depuis: t => Object.values(cartes).filter(c => c.t > t).sort((p, q) => p.t - q.t),
    passe: async q => { cherches.push(q); return parLeSens || q.parMots ? { parLeSens, lien: cartes[q.id]?.lien || '', passages: passages.filter(p => p.t <= q.avant) } : { parLeSens, passages: [] }; },
    executer: async (action, args) => { faits.push([action, args]); return { ok: true }; } } };
}
const REP = (q, k) => /Réponds (?:seulement )?par (?:son|un) numéro/.test(q) ? '1' : 'Ton levain avait déjà retombé, et tu avais appris qu\'il avait faim.';
function monter({ st = magasin(), rep = REP, local = false, seule = false, mot = null, ...plus } = {}) {
  const s = sceneDe(plus), recus = [], fil = new Map(), nouvelles = [], dits = [], heure = { t: ICI };
  enregistrerScene(seule ? null : s.scene);
  let n = 0, inter = null;
  const ecrits = () => JSON.parse(st.getItem('florilege-ecrits-v1') || '[]');
  const ui = W.brancher({ stock: st, seule, maintenant: () => heure.t, dernierMot: () => mot, intercepter: f => { inter = f; }, dire: t => dits.push(t),
    planter: (texte, t) => { st.setItem('florilege-ecrits-v1', JSON.stringify([...ecrits(), { t, texte }])); return true; },
    direChoix: c => { const id = 'm' + ++n; if (c.nouvelle) nouvelles.push({ id, ...c }); fil.set(id, c); return id; }, remplacerChoix: (id, c) => { if (!fil.has(id)) return false; Object.assign(fil.get(id), c); return true; } });
  const m = F.creerFilles({ stockage: st, laScene: () => s.scene, maintenant: () => heure.t, prise: () => ({ local, envoyer: async ms => { const q = ms.at(-1).content; recus.push(q); return rep(q, recus.length); } }), emettre: (t, { fille }) => ui.montrer(fille) });
  const arret = ecouter('flora:filles-geste', ({ geste, metiers, ...x }) => { if (geste === 'envoyer') m.envoyer({ metier: metiers[0], ...x }); });
  const toucher = async (quoi, id = [...fil.keys()].at(-1)) => { const c = fil.get(id).choix.find(x => x[0].startsWith(quoi)); assert.ok(c, quoi + ' manque : ' + JSON.stringify(fil.get(id).choix)); emettre('flora:choix', { id, source: 'visite', cle: c[0] }); await pause(); };
  return { ...s, st, ui, m, recus, fil, nouvelles, dits, heure, ecrits, toucher, arret, dire: async t => { const r = inter(t); await m.attendre(); await pause(); return r; }, derniere: () => [...fil.values()].at(-1), une: () => F.lire(st).filles.at(-1) };
}

{ // la visite du jour : elle attend dans les nouvelles ; le passage d'abord, le pourquoi à part ; rien n'est écrit
  const x = monter(); assert.equal(x.ui.duJour(), true); await x.m.attendre();
  assert.equal(x.nouvelles.length, 1); assert.equal(x.fil.size, 1, 'aucune carte en chemin : personne ne l\'a demandée');
  const t = x.nouvelles[0].texte;
  assert.ok(t.indexOf('> Quand le levain retombe, il a faim : nourris-le avant de le juger (1).') > 0 && t.indexOf('> Quand') < t.indexOf('Pourquoi elle vient'), t);
  assert.match(t, /Une visite du 1er février 2025/); assert.match(t, /Tu demandais : « Mon levain retombe, est-il mort \? » Claude te répondait/); assert.match(t, /Pourquoi elle vient\*\* \(« Mon levain est encore retombé », aujourd'hui\) : Ton levain avait/);
  assert.equal(x.cherches[0].id, 'n1'); assert.ok(x.cherches[0].avant <= CARTES.n1.t - 90 * J, 'au moins trois mois'); assert.equal(x.cherches[0].parMots, false);
  assert.equal(x.ecrits().length, 0); assert.equal(x.faits.length, 0); assert.equal(x.recus.length, 2, 'deux petites questions');
  // une par jour ; pas une autre tant que celle-ci attend ; puis jamais le même passage, ni la même note
  assert.equal(x.ui.duJour(), false); x.heure.t += 22 * 36e5; assert.equal(x.ui.duJour(), false, 'la dernière attend encore');
  await x.toucher('non:', x.nouvelles[0].id); assert.match(x.fil.get(x.nouvelles[0].id).texte, /ne reviendra plus/); assert.ok(F.lire(x.st).refus.includes('visite:c1:3:0'));
  assert.equal(x.ui.duJour(), true); await x.m.attendre(); assert.equal(x.nouvelles.length, 1, 'la même note ne rappelle pas deux fois'); x.arret();
}
{ // elle se tait : sans le sens, sans rien de solide, ou si l'IA relit et doute ; et un départ manqué ne recommence pas aussitôt
  for (const plus of [{ parLeSens: false }, { passages: [] }, { rep: () => '0' }, { rep: q => /numéro/.test(q) ? '1' : 'RIEN' }]) {
    const x = monter(plus); assert.equal(x.ui.duJour(), true); await x.m.attendre();
    assert.equal(x.nouvelles.length + x.fil.size + x.dits.length, 0, JSON.stringify(plus)); assert.equal(x.ui.duJour(), false); x.heure.t += 5 * 36e5; assert.equal(x.ui.duJour(), true); await x.m.attendre(); x.arret();
  }
  const x = monter({ cartes: { n2: CARTES.n2, a3: CARTES.a3 } }); x.ui.duJour(); await x.m.attendre(); assert.equal(x.recus.length, 0, '« Acheter du pain » n\'appelle personne'); x.arret();
}
{ // l'IA du téléphone : les deux passages côte à côte, sans phrase ; une phrase qui invente est retirée
  const x = monter({ local: true }); x.ui.duJour(); await x.m.attendre(); const t = x.nouvelles[0].texte;
  assert.equal(x.recus.length, 2); assert.match(x.recus[0], /aucun de ces passages/); assert.ok(!/Pourquoi/.test(t)); assert.match(t, /Et toi, aujourd'hui :\n\n> Mon levain est encore retombé cette nuit/); x.arret();
  const y = monter({ rep: q => /numéro/.test(q) ? '1' : 'Tu en parlais déjà avec Bertrand en 1987.' }); y.ui.duJour(); await y.m.attendre(); assert.ok(!/Bertrand/.test(y.nouvelles[0].texte)); y.arret();
}
{ // l'IA du téléphone relit celui qu'elle a choisi : « non, c'est autre chose », et elle se tait
  const x = monter({ local: true, rep: q => /peut lui servir/.test(q) ? '2' : '1' }); x.ui.duJour(); await x.m.attendre(); assert.equal(x.nouvelles.length, 0); x.arret();
}
{ // demandée : jusqu'à trois, dans le fil ; Garder laisse deux lemmes reliés, chacun à son heure
  const x = monter({ mot: { texte: 'Mon levain est encore retombé cette nuit, je pense tout jeter.', quand: ICI - 6e4 } });
  assert.equal(await x.dire('Qu\'est-ce que le passé en dit ?'), true);
  assert.equal(x.nouvelles.length, 0); assert.equal(x.fil.size, 1, 'une seule carte, qui se met à jour'); assert.equal(x.une().recolte.length, 3); assert.match(x.derniere().texte, /1 sur 3 · \*\*Une visite du 1er février 2025/);
  assert.equal(x.cherches.length, 1); assert.match(x.cherches[0].texte, /tout jeter/);
  await x.toucher('autour:'); assert.match(x.derniere().texte, /> \[…\] Avant\.\n>\n> \*\*Quand le levain/); await x.toucher('moins:'); assert.ok(!/Avant\./.test(x.derniere().texte));
  await x.toucher('venir:'); assert.deepEqual(x.faits.at(-1), ['visite', { id: 'c1', tour: 3, part: 0, dit: x.une().recolte[0].dit, cle: x.une().id + ':1' }]); assert.equal(x.ecrits().length, 0, 'la voir n\'écrit rien');
  await x.toucher('oui:');
  const [a, b] = x.ecrits(); assert.equal(x.ecrits().length, 2); assert.equal(a.t, passage(1).t + 1000); assert.equal(b.t, ICI);
  assert.ok(L.estLemme(a.texte) && L.estLemme(b.texte)); assert.match(a.texte, /> « Quand le levain retombe, il a faim : nourris-le avant de le juger \(1\)\. »/); assert.match(b.texte, /Ton levain avait déjà retombé/); assert.match(b.texte, /Réveillé : « Le pain au levain 1 », du 1er février 2025/);
  assert.deepEqual(x.faits.at(-1), ['relierLiens', { paires: [['ecrit:' + a.t, 'ecrit:' + b.t], ['ecrit:' + a.t, 'https://exemple.invalid/1']] }]); assert.deepEqual(F.lire(x.st).traces, [a.t, b.t]);
  assert.match(x.derniere().texte, /^\*\*Gardé\.\*\*[\s\S]*2 sur 3/); await x.toucher('suivante:'); assert.match(x.derniere().texte, /3 sur 3/); await x.toucher('non:'); assert.match(x.derniere().texte, /ne reviendra plus/); await x.toucher('revoir:'); assert.match(x.derniere().texte, /2 sur 3/);
  // Garder ou Non, touchés sur la carte, près de la conversation venue : la même réponse, et la carte le dit
  const dites = [], fin = ecouter('flora:visite-dite', y => dites.push(y.texte)); emettre('flora:visite-geste', { cle: x.une().id + ':2', quoi: 'non' }); await pause();
  assert.equal(dites[0], 'D\'accord. Ce passage ne reviendra plus.'); assert.ok(F.lire(x.st).refus.includes('visite:c2:3:0')); emettre('flora:visite-geste', { cle: x.une().id + ':1', quoi: 'oui' }); await pause(); assert.equal(x.ecrits().length, 2, 'déjà gardée'); fin(); x.arret();
}
{ // sur un sujet ; rien de solide se dit ; dans la bulle seule, garder relie quand même
  const x = monter({ rep: () => '0' }); await x.dire('qu\'est-ce que le passé dit de mon levain ?'); assert.match(x.recus[0], /son passé dit de « mon levain »/); assert.match(x.derniere().texte, /Rien d'assez solide/); x.arret();
  const y = monter(); y.ui.duJour(); await y.m.attendre(); enregistrerScene(null); await y.toucher('oui:', y.nouvelles[0].id);
  const liens = JSON.parse(y.st.getItem('florilege-liens-v1')); assert.equal(JSON.stringify(liens).match(/ecrit:/g).length, 5, JSON.stringify(liens)); await y.toucher('oui:', y.nouvelles[0].id).catch(() => {}); assert.equal(y.ecrits().length, 2); y.arret();
  const z = monter({ seule: true }); await z.dire('que dit le passé ?'); assert.match(z.dits[0], /pas ouverte/); assert.equal(z.ui.duJour(), false); z.arret();
}
{ // « arrête les visites » : la pièce s'éteint, et se rallume d'un mot ; elle est éveillée d'origine
  const x = monter(); assert.equal(P.allumee('elan', { stock: x.st }), true); await x.dire('arrête les visites'); assert.equal(P.allumee('elan', { stock: x.st }), false); assert.match(x.dits.at(-1), /plus de visite/);
  await x.dire('reprends les visites'); assert.equal(P.allumee('elan', { stock: x.st }), true); x.arret();
}
{ // les visites du jour ne chassent pas les récoltes qui attendent
  const x = monter(); const o = F.lire(x.st); o.filles = [1, 2, 3, 4, 5].map(k => ({ id: 'j' + k, metier: 'visiteuse', jour: true, etat: k === 2 ? 'finie' : 'vide', quand: ICI - 9 * J, recolte: k === 2 ? [{ n: 1, sorte: 'visite', cle: 'x', etat: 'attend', cartes: [] }] : [] })).concat({ id: 'g', metier: 'glaneuse', etat: 'finie', quand: ICI, recolte: [{ n: 1, sorte: 'intention', cle: 'y', etat: 'attend', cartes: [] }] });
  x.st.setItem(F.CLE, JSON.stringify(o)); x.ui.duJour(); await x.m.attendre(); assert.deepEqual(F.lire(x.st).filles.slice(0, 2).map(f => f.id), ['j2', 'g']); assert.equal(F.lire(x.st).filles.length, 3); x.arret();
}
assert.equal(F.metierDe('la visiteuse'), 'visiteuse');
console.log('flora-visiteuse : tout passe');
