// node outils/tests/test_flora_savoir.mjs
// Ce qu'on dit à Flora de sa mémoire, de son wiki, de ses missions et de ses veilles : les
// phrases, puis la conversation entière, avec une fausse bulle et une fausse scène.
process.env.TZ = 'America/Toronto';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const m0 = new Map();
globalThis.localStorage = { getItem: k => m0.has(k) ? m0.get(k) : null, setItem: (k, v) => m0.set(k, String(v)), removeItem: k => m0.delete(k) };
const md = readFileSync(new URL('../../docs/app/flora-wiki.md', import.meta.url), 'utf8');
globalThis.fetch = async () => ({ ok: true, text: async () => md });
const S = await import('../../docs/app/flora-savoir.js');
const { emettre, ecouter, enregistrerScene } = await import('../../docs/app/flora-contrat.js');
const A = await import('../../docs/app/flora-apprend.js?v=20261229-2');
const ICI = new Date(2026, 11, 10, 14, 20).getTime();
const egal = (f, t, v) => assert.deepEqual(S['demande' + f](t, ICI), v, `${f} : « ${t} »`);

// ── les phrases ──
egal('Retenir', 'retiens que ma sœur s\'appelle Odette', 'Ma sœur s\'appelle Odette.');
egal('Retenir', 'Flora, souviens-toi que je préfère les réponses courtes.', 'Je préfère les réponses courtes.');
for (const t of ['retiens florilage → Florilège', 'n\'oublie pas', 'note : acheter du lait', 'retiens ça', 'tu retiens que je parle beaucoup ?']) egal('Retenir', t, null);
egal('Oublier', 'oublie que ma sœur s\'appelle Odette', 'ma sœur s\'appelle Odette');
for (const t of ['oublie la clé', 'oublie ça', 'n\'oublie pas que je pars']) egal('Oublier', t, null);
egal('Regle', 'quand je dis « la routine », rassemble mes notes du matin', { dis: 'la routine', fais: 'rassemble mes notes du matin' });
egal('Regle', 'quand je dis ça tu ris ?', null);
egal('Mots', 'char veut dire voiture', { a: 'char', b: 'voiture' });
for (const t of ['ça veut dire quoi ?', 'qu\'est-ce que ça veut dire ?']) egal('Mots', t, null);
egal('Wiki', 'ajoute une page : Le matin. Quand je parle de ma routine, cherche mes notes.', { quoi: 'ajouter', nom: 'Le matin', texte: 'Quand je parle de ma routine, cherche mes notes.' });
egal('Wiki', 'écris une page sur mon jardin', null);
egal('Pieces', 'éteins la pièce réflexes', { quoi: 'eteindre', nom: 'reflexes' });
egal('Veille', 'dis-moi quand je reparle du piano', { quoi: 'ajouter', args: { sujet: 'piano' } });
egal('Veille', 'fais-moi un bilan de la semaine chaque dimanche', { quoi: 'ajouter', args: { rythme: 'semaine', recette: 'bilan' } });
for (const t of ['chaque dimanche je vois ma mère', 'tous les mois se ressemblent']) egal('Veille', t, null);
egal('Mission', 'fais-moi un dossier sur le toit', { recette: 'dossier', sujet: 'toit' });
egal('Mission', 'mes missions', { quoi: 'liste' });
{ const r = S.demandeMission('fais-moi un bilan de mon jardin en 2025', ICI); assert.equal(r.sujet, 'jardin'); assert.equal(new Date(r.debut).getFullYear(), 2025); }
for (const t of ['fais-moi un café', 'fais le ménage', 'prépare la suite']) egal('Mission', t, null);
assert.equal(S.demandeSavoir('qu\'est-ce que tu as appris ?'), true); assert.equal(S.demandeSavoir('qu\'est-ce que tu sais faire ?'), false);

// ── la conversation ──
const intercepteurs = [], cartes = [], dits = [], plantees = [], emis = [], executes = [];
let n = 0, etatIA = ICI;
const scene = { depuis: () => [], chercher: () => [], echos: async () => ({ echos: [] }), executer: async (action, args) => { executes.push([action, args]); return { ok: true, message: '' }; } };
const direChoix = c => { const m = { id: 'k' + ++n, ...c }; cartes.push(m); return m.id; };
S.brancher({ intercepter: f => intercepteurs.unshift(f), direChoix, dire: t => dits.push(t), planter: (t, q) => { plantees.push([t, q]); return true; }, maintenant: () => etatIA, delaiVeilles: 5,
  remplacerChoix: (id, ch, o) => { const m = cartes.find(x => x.id === id); if (!m) return false; Object.assign(m, ch, { suivi: o }); return true; } });
for (const t of ['flora:proposer', 'flora:mission-geste', 'flora:oublier-conversation']) ecouter(t, d => emis.push([t, d]));
const dis = t => intercepteurs.some(f => f(t)), derniere = () => cartes.at(-1), attendre = (ms = 20) => new Promise(r => setTimeout(r, ms));
const touche = (cle, c = derniere()) => { assert.ok(c.choix.some(x => x[0] === cle), `pas de choix « ${cle} » : ${c.choix.map(x => x[0]).join(', ')}`); emettre('flora:choix', { id: c.id, source: c.source, cle }); };

assert.equal(dis('bonjour Flora'), false, 'le reste va à l\'IA');
{ // retenir, voir, oublier
  assert.ok(dis('retiens que mon voisin s\'appelle Hubert')); assert.match(derniere().texte, /Retenu : « Mon voisin s'appelle Hubert\. »/);
  dis('retiens que j\'ai deux ruches'); dis('qu\'est-ce que tu as appris ?');
  assert.equal(derniere().liste, true); assert.equal(derniere().choix.filter(c => c[1] === '✕').length, 2);
  touche(derniere().choix.find(c => c[1] === '✕')[0]); assert.equal(A.lire().faits.length, 1);
  assert.equal(dis('oublie que mon voisin s\'appelle Hubert'), true); assert.equal(A.lire().faits.length, 0); assert.match(dits.at(-1), /Oublié/);
  assert.equal(dis('oublie que je voulais partir en Islande'), false, 'rien de tel : à l\'IA de répondre');
}
{ // ce que Flora a entendu : dans ses nouvelles, et rien sans accord
  emettre('flora:a-retenir', { texte: 'Ma sœur s\'appelle Odette.', sujet: 'ma sœur' });
  assert.ok(derniere().nouvelle); assert.equal(A.lire().faits.length, 0);
  touche(derniere().choix[0][0]); assert.equal(A.lire().faits[0].texte, 'Ma sœur s\'appelle Odette.');
  emettre('flora:a-retenir', { texte: 'J\'habite à Gaspé.' }); touche(derniere().choix[1][0]); assert.equal(A.lire().faits.length, 1); assert.ok(A.lire().ecartes.length);
}
{ // une règle, des mots
  dis('quand je dis « la routine », rassemble mes notes du matin'); assert.equal(A.lire().regles.length, 1);
  dis('char veut dire voiture'); assert.deepEqual(A.autresMots(A.lire(), 'char'), ['voiture']); touche(derniere().choix[0][0]); assert.equal(A.lire().mots.length, 0);
}
{ // le wiki : la liste, une page, l'endormir ; en ajouter une
  dis('ton wiki'); await attendre(); assert.match(derniere().texte, /pages éveillées/);
  touche('aller:compter'); await attendre(); assert.match(derniere().texte, /\*\*Compter\*\*/); touche('endormir:compter'); await attendre(); assert.match(dits.at(-1), /endormie/);
  dis('réveille la page compter'); await attendre(); assert.match(dits.at(-1), /éveillée/);
  dis('ajoute une page : Le matin. Quand je parle de ma routine, cherche mes notes du matin.'); await attendre(); assert.match(derniere().texte, /Le matin/);
  dis('retire la page le matin'); await attendre(); assert.match(dits.at(-1), /retirée/); dis('retire la page compter'); await attendre(); assert.match(dits.at(-1), /page de la maison/);
}
{ // les pièces
  dis('tes pièces'); const c = derniere(); assert.match(c.choix.find(x => x[0] === 'aller:elan')[1], /^●/); touche('aller:elan'); assert.match(c.choix.find(x => x[0] === 'aller:elan')[1], /^○/); touche('aller:elan');
  dis('éteins la pièce élan'); assert.match(dits.at(-1), /éteinte/);
}
{ // une mission : proposée par le cerveau, suivie dans une seule carte, gardée et reliée
  dis('fais-moi un dossier sur le toit'); assert.deepEqual(emis.at(-1)[1].args, { recette: 'dossier', sujet: 'toit' });
  const M = { id: 'mi1', recette: 'dossier', titre: 'Dossier sur « toit »', etat: 'cherche', cartes: [], k: 0, quand: ICI };
  localStorage.setItem('florilege-flora-missions-v1', JSON.stringify({ missions: [M] })); emettre('flora:mission', { mission: M }); const carte = derniere(), combien = cartes.length;
  emettre('flora:mission', { mission: { ...M, etat: 'lit', cartes: [{ id: 'c1', titre: 'Bardeaux', t: ICI }], k: 0 } });
  assert.equal(cartes.length, combien, 'la même carte, mise à jour'); assert.match(carte.texte, /Je lis 1 sur 1 : « Bardeaux »/); assert.equal(carte.suivi.discret, true);
  touche('arreter:mi1', carte); assert.deepEqual(emis.at(-1), ['flora:mission-geste', { id: 'mi1', geste: 'arreter' }]);
  const F = { ...M, etat: 'finie', texte: 'Le toit a dix ans.', sources: ['c1', 'c2'], doutes: ['2019-04-04'], cartes: [] };
  localStorage.setItem('florilege-flora-missions-v1', JSON.stringify({ missions: [F] })); emettre('flora:mission', { mission: F });
  assert.match(carte.texte, /Le toit a dix ans/); assert.match(carte.texte, /Je n'ai pas retrouvé.*2019-04-04/); assert.equal(carte.suivi.suivre, true);
}
{
  enregistrerScene(scene); await attendre();
  const carte = cartes.find(c => c.source === 'savoir-mission');
  touche('garder:mi1', carte); await attendre(); assert.match(plantees[0][0], /^Dossier sur « toit »\n\nLe toit/); assert.deepEqual(executes.at(-1), ['relierFleur', { t: plantees[0][1], ids: ['c1', 'c2'] }]); assert.match(dits.at(-1), /relié aux 2 cartes/);
  touche('voir:mi1', carte); assert.equal(executes.at(-1)[0], 'rassembler'); dis('mes missions'); assert.match(derniere().choix[0][1], /Dossier sur « toit » · ✓/);
}
{ // les veilles : à l'ouverture de la carte, dans les nouvelles
  dis('dis-moi quand je reparle du piano'); assert.match(dits.at(-1), /Quand tu reparles de « piano »/); dis('mes veilles'); assert.match(derniere().choix[0][1], /piano/);
  scene.depuis = () => [{ id: 'n9', t: ICI + 1000, titre: 'Accorder le piano', type: 'note' }]; etatIA = ICI + 864e5;
  emettre('flora:scene', {}); await attendre(40); const c = derniere(); assert.match(c.texte, /Tu as reparlé de « piano »/); assert.ok(c.nouvelle, 'dans les nouvelles, pas dans le fil');
  touche(c.choix.at(-1)[0]); dis('mes veilles'); assert.match(dits.at(-1), /Je ne guette rien/);
}
{ // la confiance : proposée, donnée, reprise
  emettre('flora:confiance', { geste: 'voler', fois: 6 }); assert.ok(derniere().nouvelle); touche('libre:voler');
  dis('qu\'est-ce que tu fais sans demander ?'); assert.match(derniere().choix[0][1], /t'emmener à une carte/); dis('demande-moi toujours'); dis('qu\'est-ce que tu fais sans demander ?'); assert.match(dits.at(-1), /je te demande toujours/);
}
{ // ce qu'elle avait sous les yeux, et repartir à neuf
  localStorage.setItem('florilege-flora-trace', JSON.stringify({ quand: ICI, dit: 'où est le toit', pages: ['Retrouver une carte'], lectures: [{ action: 'lire', args: { id: 'c1' } }], cartes: 8, appels: 2, taille: 4200, ms: 9000, modele: 'essai' }));
  dis('qu\'est-ce que tu avais sous les yeux ?'); assert.match(dits.at(-1), /où est le toit/); assert.match(dits.at(-1), /Retrouver une carte/); assert.match(dits.at(-1), /2 demandes à l'IA/);
  dis('on repart à neuf'); assert.equal(emis.at(-1)[0], 'flora:oublier-conversation');
}
// rien de ce que le manuel fait dire ailleurs n'est pris ici
for (const t of ['dictionnaire', 'mes doutes', 'mes jardins', 'répare les images de la semaine', 'mode essais', 'reprends la visite', 'cherche mes nouvelles conversations', 'Y a-t-il une nouvelle version ?', 'ramène ce que j\'ai effacé', 'range mes notes de la semaine']) assert.equal(dis(t), false, t);
console.log('flora-savoir : tout passe');
process.exit(0);
