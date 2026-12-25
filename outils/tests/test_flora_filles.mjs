// node outils/tests/test_flora_filles.mjs
// Les filles de Flora : une scène inventée, une fausse IA. Chaque métier ; ce qu'elles proposent sans
// rien toucher ; arrêter, reprendre, se reposer ; ne jamais ramener deux fois ce qui a été refusé.
process.env.TZ = 'America/Toronto';
import assert from 'node:assert/strict';
const F = await import('../../docs/app/flora-filles.js');

const magasin = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
const T = s => new Date(s).getTime(), ICI = T('2026-12-10T14:20'), pl = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const CARTES = [
  ['c1', '2024-03-02', 'conversation', 'Les ruches, par où commencer', 'Question : Combien de ruches pour commencer ?\nRéponse (début) : Une seule.', '## personne\nCombien de ruches pour commencer ? Je voudrais essayer au printemps.\n## ia\nUne seule. Tu devrais aller voir un voisin.'],
  ['n2', '2025-05-18', 'note', 'Essaim attrapé dans le lilas.', 'Essaim attrapé dans le lilas. Il faudrait peindre la ruche en vert.'],
  ['n3', '2025-05-18', 'note', 'Essaim attrapé dans le lilas.', 'Essaim attrapé dans le lilas. Il faudrait peindre la ruche en vert.'],
  ['n4', '2025-07-02', 'note', '', ''],
  ['v5', '2025-08-01', 'vidéo TikTok', 'Un apiculteur explique', 'Description : Un apiculteur explique', null, 'https://exemple.invalid/v/5?x=1'],
  ['v6', '2025-08-09', 'vidéo TikTok', 'Un apiculteur explique', 'Description : Un apiculteur explique', null, 'https://exemple.invalid/v/5'],
  ['n7', '2026-06-01', 'note', 'Le miel a cristallisé.', 'Le miel a cristallisé. Pourquoi si vite ?'],
  ['a8', '2026-06-03', 'agenda', 'Dentiste', 'Dentiste'], ['a9', '2026-06-10', 'agenda', 'Dentiste', 'Dentiste'],
].map(([id, j, type, titre, texte, tout, adresse], k) => ({ id, t: T(j + 'T12:00') + k * 1000, type, titre, texte, verso: '', ...(adresse ? { adresse } : {}), tout }));
function sceneDe(cartes = CARTES, liens = []) {
  const vue = c => { const { tout, ...x } = c; return x; };
  return {
    spica: id => { const c = cartes.find(x => x.id === id); return c ? vue(c) : null; },
    chercher: q => cartes.filter(c => pl(q).split(/\s+/).every(m => pl(c.titre + ' ' + c.texte).includes(m))).map(vue),
    echos: async ({ id, texte }) => { const mots = new Set(pl(id ? cartes.find(c => c.id === id).texte : texte).split(/\W+/).filter(m => m.length >= 5).map(m => m.slice(0, 5)));
      return { parLeSens: false, echos: cartes.filter(c => c.id !== id).map(c => ({ ...vue(c), force: pl(c.texte).split(/\W+/).filter(m => m.length >= 5 && mots.has(m.slice(0, 5))).length })).filter(c => c.force) }; },
    periode: async ({ debut, fin }) => ({ cartes: cartes.filter(c => c.t >= debut && c.t <= fin).map(vue) }),
    relies: id => ({ cartes: liens.filter(l => l.includes(id)).map(l => ({ id: l.find(x => x !== id) })) }),
    lire: async id => { const c = cartes.find(x => x.id === id); return c ? { ...vue(c), texte: c.tout || c.texte } : null; },
    depuis: t => cartes.filter(c => c.t > t).map(vue), combien: () => cartes.length, lot: (k, n) => cartes.slice(k, k + n).map(vue),
    piocher: ({ n, sauf = new Set(), fin = Infinity }) => cartes.filter(c => c.type !== 'agenda' && !sauf.has(c.id) && c.t <= fin && c.texte.length > 5).slice(0, n).map(vue),
  };
}
function monter({ st = magasin(), scene = sceneDe(), rep = () => '1', local = true, ia = true, ...plus } = {}) {
  const recus = [], etats = [], heure = { t: ICI };
  const m = F.creerFilles({ stockage: st, laScene: () => scene, maintenant: () => heure.t, hasard: () => 0.5, emettre: (t, { fille }) => etats.push(fille.etat),
    prise: () => ia ? { local, envoyer: async ms => { const q = ms.at(-1).content; recus.push(q); return rep(q, recus.length); } } : null, ...plus });
  return { m, st, recus, etats, heure, une: () => F.lire(st).filles.at(-1) };
}

{ // la désherbeuse : les doubles et les vides, sans l'IA ; jamais les rendez-vous ; la première reste
  const x = monter({ ia: false }); assert.equal(x.m.envoyer({ metier: 'desherbeuse' }).ok, true); await x.m.attendre();
  const f = x.une(); assert.equal(f.etat, 'finie'); assert.equal(x.recus.length, 0);
  assert.deepEqual(f.recolte.map(r => r.cartes[0].id), ['n3', 'n4', 'v6']); assert.equal(f.recolte[0].garde.id, 'n2'); assert.match(F.ouEnEst(f), /3 cartes à jeter/);
  // ce qui est refusé ne revient pas, ce qui est remis à plus tard peut revenir
  F.repondre(f.id, 1, 'non', {}, x.st); F.repondre(f.id, 2, 'tard', {}, x.st); F.oublier(f.id, x.st);
  x.m.envoyer({ metier: 'desherbeuse' }); await x.m.attendre(); assert.deepEqual(x.une().recolte.map(r => r.cartes[0].id), ['n4', 'v6']);
}
{ // la relieuse : un lien à la fois, avec les mots de la personne ; jamais ce qui est déjà lié
  const x = monter({ rep: q => /Laquelle parle/.test(q) ? '1' : 'NON' }); x.m.envoyer({ metier: 'relieuse', sujet: 'essaim' }); await x.m.attendre();
  const f = x.une(), l = f.recolte.map(r => r.cartes.map(c => c.id).sort().join('+'));
  assert.ok(l.length >= 1 && l.every(y => y !== 'n2+n3'), 'deux cartes du même jour ne sont pas une découverte'); assert.match(f.recolte[0].texte, /En .* : « .* »\nEn .* : « /);
  const y = monter({ scene: sceneDe(CARTES, CARTES.flatMap(a => CARTES.map(b => [a.id, b.id]))) }); y.m.envoyer({ metier: 'relieuse', sujet: 'essaim' }); await y.m.attendre();
  assert.equal(y.une().etat, 'vide'); assert.equal(y.recus.length, 0, 'tout est lié : rien à demander');
  const z = monter({ rep: () => '0' }); z.m.envoyer({ metier: 'relieuse', sujet: 'essaim' }); await z.m.attendre(); assert.equal(z.une().etat, 'vide');
}
{ // la glaneuse : ses intentions, mot pour mot ; pas celles de l'IA, ni les questions auxquelles l'IA a répondu
  const x = monter({ rep: q => /Est-ce que c'est fait/.test(q) ? '2' : '1' }); x.m.envoyer({ metier: 'glaneuse' }); await x.m.attendre();
  const l = x.une().recolte.map(r => r.texte);
  assert.ok(l.some(t => /Je voudrais essayer au printemps/.test(t))); assert.ok(l.some(t => /Il faudrait peindre la ruche/.test(t))); assert.ok(l.some(t => /Pourquoi si vite/.test(t)));
  assert.ok(!l.some(t => /Tu devrais aller voir/.test(t)), 'ce que l\'IA conseille n\'est pas ce qu\'elle voulait'); assert.equal(l.filter(t => /peindre/.test(t)).length, 1, 'le double ne compte qu\'une fois');
  assert.deepEqual(F.intentions('Bonjour. Combien de ruches ?', { posees: false }), []);
  assert.deepEqual(F.intentions('Les courges prennent toute la place. L\'an prochain, une seule.'), ['Les courges prennent toute la place. L\'an prochain, une seule.']);
}
{ // la lectrice : des notes, des chapitres datés, un texte et ses cartes ; il lui faut un sujet qui existe
  const x = monter({ rep: q => /Raconte ce temps/.test(q) ? 'Voici un résumé :\n\nTu as attrapé un essaim.' : 'Une note.' });
  x.m.envoyer({ metier: 'lectrice', sujet: 'essaim' }); await x.m.attendre();
  const r = x.une().recolte[0]; assert.equal(r.sorte, 'texte'); assert.equal(r.texte, 'Tu as attrapé un essaim.'); assert.ok(r.cartes.length >= 2); assert.ok(x.une().cartes.every(c => !c.note), 'les notes ne restent pas dans le téléphone');
  const y = monter(); y.m.envoyer({ metier: 'lectrice', sujet: 'zeppelin' }); await y.m.attendre(); assert.equal(y.une().etat, 'vide'); assert.equal(y.recus.length, 0);
}
{ // la marcheuse : des rencontres, avec les mots des deux cartes ; en ligne, une phrase de plus si elle tient aux cartes
  const x = monter(); x.m.envoyer({ metier: 'marcheuse' }); await x.m.attendre();
  const f = x.une(); assert.ok(f.recolte.length >= 1); assert.equal(new Set(f.chemin).size, f.chemin.length, 'jamais deux fois la même carte'); assert.equal(f.recolte[0].texte.split('\n').length, 2);
  const y = monter({ local: false, rep: q => /Laquelle/.test(q) ? '1' : 'Tu as revu Bertrand en 1987.' }); y.m.envoyer({ metier: 'marcheuse' }); await y.m.attendre();
  assert.ok(y.une().recolte.every(r => !/Bertrand/.test(r.texte)), 'un nom qu\'aucune carte ne dit : la phrase est jetée');
}
{ // l'arpenteuse : ce qui revient, ce qui s'est tu, ce qui est neuf ; sans l'IA
  const l = [], c = (m, j) => l.push({ id: 'x' + l.length, t: T(j + 'T10:00'), type: 'note', titre: m + ' ' + l.length, texte: m, verso: '' });
  for (const j of ['2023-02-01', '2023-03-01', '2023-05-01', '2023-08-01', '2023-09-01']) c('aquarelle', j);
  for (const j of ['2024-02-01', '2025-03-01', '2026-10-01', '2026-11-01']) c('accordéon', j);
  for (const j of ['2026-11-20', '2026-11-22', '2026-12-01', '2026-12-05']) c('escalade', j);
  for (let k = 0; k < 90; k++) c('m' + 'abcdefghij'[k % 10] + 'klmnopqrst'[Math.floor(k / 10)] + 'zuxe', '2025-01-01');
  const x = monter({ scene: sceneDe(l), ia: false }); x.m.envoyer({ metier: 'arpenteuse' }); await x.m.attendre();
  const t = x.une().recolte.map(r => r.texte);
  assert.ok(t.some(y => /« aquarelle » : 5 cartes de février 2023 à septembre 2023, puis plus rien/.test(y)), t.join('\n')); assert.ok(t.some(y => /« escalade » est nouveau/.test(y))); assert.ok(t.some(y => /« accordéon » revient/.test(y)));
}
{ // rappeler en chemin, puis repartir de là ; ce qu'elle a trouvé reste
  let x; x = monter({ rep: (q, k) => { if (k === 2) x.m.rappeler(x.une().id); return '1'; } });
  x.m.envoyer({ metier: 'glaneuse' }); await x.m.attendre(); let f = x.une();
  assert.equal(f.etat, 'arretee'); const vues = f.vues; assert.ok(vues && vues < f.total); assert.ok(f.recolte.length);
  assert.equal(x.m.reprendre(f.id), true); await x.m.attendre(); f = x.une(); assert.equal(f.etat, 'finie'); assert.equal(f.vues, f.total);
}
{ // l'application se ferme : elle repart où elle en était
  const st = magasin(); let x; x = monter({ st, rep: (q, k) => { if (k === 1) x.m.fermer(); return '1'; } }); x.m.envoyer({ metier: 'glaneuse' }); await x.m.attendre();
  assert.equal(x.une().etat, 'marche'); const deja = x.une().vues, y = monter({ st }); await y.m.mener(); assert.equal(y.une().etat, 'finie'); assert.ok(y.recus.length < 6 && deja > 0);
}
{ // la limite de la journée : elle se repose, puis repart seule le lendemain
  const x = monter({ appelsJour: 1 }); x.m.envoyer({ metier: 'glaneuse' }); await x.m.attendre(); let f = x.une();
  assert.equal(f.etat, 'pause'); assert.match(f.raison, /assez demandé/); assert.ok(f.reprend > ICI); await x.m.mener(); assert.equal(x.une().etat, 'pause');
  x.heure.t = f.reprend + 1000; await x.m.mener(); assert.equal(x.recus.length, 2);
}
{ // trois ratés de suite : elle s'arrête et le dit
  const x = monter({ rep: () => { throw new Error('réseau coupé'); } }); x.m.envoyer({ metier: 'glaneuse' }); await x.m.attendre();
  assert.match(F.ouEnEst(x.une()), /se repose|mains vides/); assert.ok(x.recus.length <= 3);
}
{ // chacune son tour ; pas deux fois la même ; sans IA, seulement celles qui s'en passent
  const x = monter(); x.m.envoyer({ metier: 'glaneuse' }); x.m.envoyer({ metier: 'relieuse' }); assert.match(x.m.envoyer({ metier: 'relieuse' }).message, /déjà/); await x.m.attendre();
  assert.deepEqual(F.lire(x.st).filles.map(f => f.etat).filter(e => e === 'marche' || e === 'attend'), []); assert.equal(F.lire(x.st).filles.length, 2);
  const y = monter({ ia: false }); assert.equal(y.m.envoyer({ metier: 'relieuse' }).ok, false); assert.equal(y.m.envoyer({ metier: 'arpenteuse' }).ok, true); await y.m.attendre();
}
// la trace d'une fille n'attire pas les filles
{ const st = magasin(); st.setItem(F.CLE, JSON.stringify({ filles: [], refus: [], traces: [CARTES[1].t, CARTES[2].t] })); const x = monter({ st }); x.m.envoyer({ metier: 'glaneuse' }); await x.m.attendre(); assert.ok(!x.une().recolte.some(r => /peindre/.test(r.texte))); }
assert.equal(F.metierDe('la relieuse'), 'relieuse'); assert.equal(F.metierDe('faire le ménage'), 'desherbeuse'); assert.equal(F.metierDe('au jardin'), 'jardin'); assert.equal(F.metierDe('zut'), null);
assert.equal(F.la('arpenteuse'), 'l\'arpenteuse'); assert.ok(F.tient('Tu as attrapé un essaim en 2025.', [CARTES[1]])); assert.ok(!F.tient('Avec Bertrand, tu as attrapé un essaim.', [CARTES[1]]));
console.log('flora-filles : tout passe');
