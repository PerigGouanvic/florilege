// node outils/tests/test_flora_mission.mjs
// Les missions : une fausse IA, une scène inventée. Chercher, lire une à une, écrire ; arrêter,
// reprendre, rester coupée ; ne rien inventer sans le dire.
process.env.TZ = 'America/Toronto';
import assert from 'node:assert/strict';
const M = await import('../../docs/app/flora-mission.js');
const { RECETTES, recetteDe, rythmeDe } = await import('../../docs/app/flora-recettes.js');

const magasin = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
const T = s => new Date(s).getTime(), ICI = T('2026-12-10T14:20');
const CARTES = [
  ['c1', '2024-03-02', 'conversation', 'Les ruches, par où commencer', 'Commencer par une seule ruche. ' + 'Le rucher demande du soin et du temps. '.repeat(20)],
  ['n2', '2025-05-18', 'note', 'Essaim attrapé dans le lilas', 'Essaim attrapé dans le lilas. Ruche verte.'],
  ['c3', '2026-06-01', 'conversation', 'Miel qui cristallise', 'La ruche a donné six kilos. ' + 'Le miel cristallise, c\'est normal. '.repeat(20)],
  ['n4', '2026-07-01', 'note', 'Peinture du salon', 'Deux couches de blanc.'],
].map(([id, j, type, titre, texte]) => ({ id, t: T(j + 'T12:00'), type, titre, texte }));
const scene = {
  chercher: mots => CARTES.filter(c => mots.toLowerCase().split(/\s+/).every(m => (c.titre + ' ' + c.texte).toLowerCase().includes(m))),
  echos: async () => ({ texte: '', parLeSens: false, echos: [] }),
  periode: async ({ debut, fin }) => { const l = CARTES.filter(c => c.t >= debut && c.t <= fin); return { n: l.length, cartes: l, parSorte: {}, parMois: {} }; },
  lire: async id => CARTES.find(c => c.id === id) || null,
};
// l'IA : prend des notes, puis écrit ; on compte ce qu'elle reçoit
function monter({ st = magasin(), rep, ouverte = true, ia = true } = {}) {
  const vues = [], etats = [], recus = [];
  const m = M.creerMissions({ stockage: st, laScene: () => ouverte ? scene : null, maintenant: () => ICI, autresMots: () => [],
    prise: () => ia ? { envoyer: async ms => { recus.push(ms); return rep ? rep(ms, recus.length) : /prends des notes/.test(ms[0].content) ? '- Une seule ruche pour commencer.' : 'Tu as commencé avec une ruche (2024-03-02).'; } } : null,
    emettre: (t, { mission }) => { vues.push(mission); etats.push(mission.etat); } });
  return { m, st, vues, etats, recus };
}

{ // du but au résultat
  const x = monter(), r = x.m.lancer({ recette: 'dossier', sujet: 'ruche' });
  assert.equal(r.ok, true); await x.m.attendre();
  const f = M.lire(x.st)[0];
  assert.equal(f.etat, 'finie'); assert.equal(f.titre, 'Dossier sur « ruche »');
  assert.deepEqual(f.sources, ['c1', 'n2', 'c3'], 'les trois cartes du sujet, dans l\'ordre du temps ; pas la peinture');
  assert.equal(x.recus.length, 3, 'deux notes et un texte : la carte courte se lit sans l\'IA');
  assert.deepEqual([x.etats[0], x.etats[1], x.etats.at(-1)], ['attend', 'cherche', 'finie']);
  assert.match(x.recus[2][1].content, /Essaim attrapé dans le lilas/, 'la note courte est la carte elle-même');
  assert.deepEqual(f.doutes, [], 'sa date est dans les notes');
  assert.ok(x.recus.every(ms => ms.reduce((n, y) => n + y.content.length, 0) < 12000), 'jamais plus que ce que le téléphone sait lire');
}
{ // une date que personne n'a écrite : dite
  const x = monter({ rep: ms => /prends des notes/.test(ms[0].content) ? 'Ruche.' : 'Tout a commencé le 4 avril 2019, puis le 2 mars 2024.' });
  x.m.lancer({ recette: 'dossier', sujet: 'ruche' }); await x.m.attendre();
  assert.deepEqual(M.lire(x.st)[0].doutes, ['2019-04-04']);
}
{ // rien trouvé ; et rien à en dire
  const x = monter(); x.m.lancer({ recette: 'dossier', sujet: 'zeppelin' }); await x.m.attendre();
  assert.equal(M.lire(x.st)[0].etat, 'vide'); assert.equal(x.recus.length, 0);
  const y = monter({ rep: () => 'RIEN.' }); y.m.lancer({ recette: 'dossier', sujet: 'miel' }); await y.m.attendre();
  assert.equal(M.lire(y.st)[0].etat, 'vide'); assert.match(M.ouEnEst(M.lire(y.st)[0]), /aucune n'en dit/);
}
{ // une période, sans sujet
  const x = monter(); x.m.lancer({ recette: 'bilan', debut: T('2026-06-01T00:00'), fin: T('2026-07-31T23:59') }); await x.m.attendre();
  assert.deepEqual(M.lire(x.st)[0].sources, ['c3', 'n4']);
}
{ // arrêter en chemin, puis reprendre là où elle en était
  let x; x = monter({ rep: (ms, k) => { if (k === 1) x.m.arreter(M.lire(x.st)[0].id); return /prends des notes/.test(ms[0].content) ? 'Une note.' : 'Fini.'; } });
  x.m.lancer({ recette: 'dossier', sujet: 'ruche' }); await x.m.attendre();
  let f = M.lire(x.st)[0];
  assert.equal(f.etat, 'arretee'); assert.equal(f.k, 1); assert.ok(x.vues.some(v => v.arret), 'on voit qu\'elle s\'arrête, sans attendre l\'IA');
  assert.equal(x.m.reprendre(f.id), true); await x.m.attendre();
  f = M.lire(x.st)[0];
  assert.equal(f.etat, 'finie'); assert.equal(x.recus.length, 3, 'la première carte n\'est pas relue');
}
{ // l'application se ferme au milieu : une autre fenêtre la mène au bout
  let x; x = monter({ rep: () => { x.m.fermer(); return 'Une note.'; } });
  x.m.lancer({ recette: 'dossier', sujet: 'ruche' }); await x.m.attendre();
  assert.equal(M.lire(x.st)[0].etat, 'lit');
  const y = monter({ st: x.st }); y.m.mener(); await y.m.attendre();
  assert.equal(M.lire(x.st)[0].etat, 'finie'); assert.equal(y.recus.length, 2);
}
{ // l'IA ne répond plus : deux essais, puis en pause, avec la raison ; elle se reprend
  let panne = true; const x = monter({ rep: () => { if (panne) throw new Error('Pas de réseau.'); return 'Une note.'; } });
  x.m.lancer({ recette: 'dossier', sujet: 'ruche' }); await x.m.attendre();
  const f = M.lire(x.st)[0];
  assert.equal(f.etat, 'pause'); assert.match(M.ouEnEst(f), /Pas de réseau/); assert.equal(x.recus.length, 2);
  panne = false; x.m.reprendre(f.id); await x.m.attendre(); assert.equal(M.lire(x.st)[0].etat, 'finie');
}
{ // sans carte, sans IA : non, et pourquoi
  assert.match(monter({ ouverte: false }).m.lancer({ recette: 'bilan', sujet: 'x' }).message, /ouvert/);
  assert.match(monter({ ia: false }).m.lancer({ recette: 'bilan', sujet: 'x' }).message, /IA/);
}
{ // deux missions : l'une après l'autre
  const x = monter(); x.m.lancer({ recette: 'dossier', sujet: 'ruche' }); const r = x.m.lancer({ recette: 'chronologie', sujet: 'miel' });
  assert.match(r.message, /après l'autre/); await x.m.attendre();
  assert.deepEqual(M.lire(x.st).map(m => m.etat), ['finie', 'finie']);
}
// les notes d'une petite IA, nettoyées
assert.equal(M.extraireNotes('Notes :\n- **Une** chose\n* Une autre\nACTION lire {}'), 'Une chose\nUne autre');
assert.equal(M.extraireNotes('RIEN'), ''); assert.equal(M.extraireNotes('Rien de ce sujet.'), '');
// les cartes choisies s'étalent dans le temps
{
  const l = Array.from({ length: 40 }, (_, k) => ({ id: 'x' + k, t: T('2020-01-01T00:00') + k * 40 * 864e5, type: 'note', titre: 'ruche ' + k, texte: 'ruche' }));
  const c = await M.choisirCartes({ chercher: () => l.slice(0, 24), echos: async () => ({ echos: l.slice(24) }) }, { recette: 'dossier', sujet: 'ruche' });
  assert.equal(c.length, RECETTES.dossier.cartes); assert.ok(c.at(-1).t - c[0].t > 800 * 864e5, 'pas huit cartes de la même saison');
}
assert.equal(recetteDe('un petit bilan'), 'bilan'); assert.equal(recetteDe('ligne de temps'), 'chronologie'); assert.equal(rythmeDe('dimanches'), 'semaine'); assert.equal(rythmeDe('jour'), null);
console.log('flora-mission : tout passe');
