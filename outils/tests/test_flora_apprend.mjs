// node outils/tests/test_flora_apprend.mjs
// Ce que Flora apprend : des phrases inventées.
process.env.TZ = 'America/Toronto';
import assert from 'node:assert/strict';
const A = await import('../../docs/app/flora-apprend.js');
const ICI = new Date(2026, 11, 10, 14, 20).getTime(), J = 864e5;
const fait = (m, texte, sujet) => A.ajouterFait(m, { texte, sujet }, ICI).m;

{ // les faits : ses mots, remplacés quand ils changent, et bornés
  let m = fait(A.vide(), 'J\'habite à Rimouski.', 'où j\'habite');
  const r = A.ajouterFait(m, { texte: 'J\'habite à Gaspé.', sujet: 'où j\'habite' }, ICI);
  assert.equal(r.m.faits.length, 1); assert.equal(r.remplace.texte, 'J\'habite à Rimouski.');
  m = fait(r.m, 'Je préfère les réponses courtes.'); m = fait(m, 'Mon voisin s\'appelle Hubert.', 'mon voisin'); m = fait(m, 'J\'ai deux ruches.');
  const deux = A.faitsPour(m, 'que dit mon voisin ?').slice(0, 2).map(x => x.texte).sort();
  assert.deepEqual(deux, ['Je préfère les réponses courtes.', 'Mon voisin s\'appelle Hubert.'], 'ce qui touche la demande, et la manière de lui parler');
  assert.ok(A.pourIA(m, 'bonjour', { budget: 80 }).length < 200, 'le budget est tenu');
  const sans = A.oublier(m, m.faits[0].id);
  assert.equal(sans.faits.length, 3); assert.ok(sans.ecartes.includes(A.plat('J\'habite à Gaspé.')), 'oublié : pas reproposé');
}
{ // le flair : ce qu'elle dit d'elle ; jamais une question ni une supposition
  const f = t => A.flairer(t).map(x => x.texte);
  assert.deepEqual(f('Ma sœur s\'appelle Odette et elle arrive demain'), ['Ma sœur s\'appelle Odette.']);
  assert.deepEqual(f('J\'habite maintenant à Gaspé.'), ['J\'habite maintenant à Gaspé.']);
  assert.deepEqual(f('Est-ce que ma sœur s\'appelle Odette ?'), []);
  assert.deepEqual(f('Montre-moi l\'été 2024'), []);
  assert.deepEqual(f('x '.repeat(900) + 'J\'habite à Gaspé.'), [], 'un texte collé n\'est pas une confidence');
  assert.deepEqual(A.flairer('J\'habite à Gaspé', fait(A.vide(), 'J\'habite à Gaspé.', 'où j\'habite')), [], 'déjà su');
  assert.deepEqual(A.flairer('J\'habite à Gaspé', A.ecarter(A.vide(), 'J\'habite à Gaspé.')), [], 'déjà refusé');
}
{ // ce qu'une IA croit avoir lu : seulement ce que la personne a écrit
  const siens = ['Je dois rappeler Hubert, mon voisin, pour la clôture', 'le jardin m\'épuise'];
  assert.deepEqual(A.filtrerDistille([{ sujet: 'mon voisin', texte: 'Mon voisin est Hubert.' }, { texte: 'Je suis dépressive et seule.' }], siens).map(x => x.texte), ['Mon voisin est Hubert.']);
  assert.deepEqual(A.filtrerDistille('pas une liste', siens), []);
}
{ // les règles
  const m = A.ajouterRegle(A.vide(), { dis: 'la routine', fais: 'rassemble mes notes du matin' }, ICI).m;
  assert.match(A.pourIA(m, 'fais la routine stp'), /Quand elle dit « la routine » : rassemble/); assert.equal(A.pourIA(m, 'autre chose'), '');
  assert.equal(A.ajouterRegle(m, { dis: 'La routine', fais: 'autre chose' }, ICI).m.regles.length, 1);
}
{ // les mots qui se valent, dans les deux sens
  let m = A.ajouterMots(A.vide(), 'char', 'voiture', {}, ICI);
  assert.deepEqual(A.autresMots(m, 'Voiture'), ['char']); assert.deepEqual(A.autresMots(m, 'mon char rouge'), ['voiture']);
  m = A.ajouterMots(m, 'voiture', 'char', {}, ICI); assert.equal(m.mots.length, 1); assert.equal(m.mots[0].n, 2);
  assert.equal(A.ajouterMots(m, 'tomate', 'tomates', {}, ICI), m, 'le pluriel n\'apprend rien');
}
{ // les gestes : un exemple d'abord, un réflexe la deuxième fois, une leçon s'il est refusé
  const dit = 'montre-moi mes notes du chalet', g = { dit, action: 'rassembler', args: { ids: ['a', 'b'] }, lectures: ['chercher'], pages: ['reunir-des-cartes'] };
  let m = A.reussite(A.vide(), g, ICI);
  assert.equal(A.reflexe(m, dit, ICI), null, 'une fois ne suffit pas');
  assert.match(A.pourIA(m, 'montre-moi mes notes du jardin'), /Avant, elle a accepté/); assert.ok(A.pagesPour(m, 'montre-moi mes notes du jardin')['reunir-des-cartes'] > 1);
  assert.equal(A.pourIA(m, 'quel temps fait-il'), '');
  m = A.reussite(m, g, ICI); assert.deepEqual(A.reflexe(m, 'Montre-moi mes notes du chalet !', ICI).args, { ids: ['a', 'b'] });
  assert.equal(A.reflexe(A.reussite(A.reussite(A.vide(), { ...g, dit: 'montre-moi celle-ci' }, ICI), { ...g, dit: 'montre-moi celle-ci' }, ICI), 'montre-moi celle-ci', ICI), null, 'ce qui dépend du moment ne se rejoue pas');
  const e = { ...g, action: 'effacer' }; assert.equal(A.reflexe(A.reussite(A.reussite(A.vide(), e, ICI), e, ICI), dit, ICI), null, 'jamais de réflexe pour effacer');
  m = A.refus(m, { dit, action: 'rassembler', resume: 'Rassembler 2 éléments' }, ICI + 1); assert.equal(A.reflexe(m, dit, ICI + 2), null, 'refusé : plus de réflexe');
}
{ // un réflexe daté se recompte au jour où on le dit
  const { periodeDans } = await import('../../docs/app/flora-periodes.js'), p = t => { const x = periodeDans('montre hier', t); return { debut: x.debut, fin: x.fin }; };
  let m = A.vide(); for (const t of [ICI, ICI + J]) m = A.reussite(m, { dit: 'montre hier', action: 'cadrer', args: p(t) }, t);
  const r = A.reflexe(m, 'montre hier', ICI + 5 * J); assert.deepEqual([r.args.debut, r.args.fin], [p(ICI + 5 * J).debut, p(ICI + 5 * J).fin]);
}
{ // une correction compte tout de suite ; un refus seul, non
  let m = A.refus(A.vide(), { dit: 'montre le chalet', action: 'voler', resume: 'Aller voir « Chalet »' }, ICI);
  assert.equal(A.pourIA(m, 'montre le chalet'), '');
  m = A.refus(A.vide(), { dit: 'montre le chalet', action: 'voler', resume: 'Aller voir « Chalet »', correction: 'non, toutes les photos du chalet' }, ICI);
  m = A.corrige(m, { dit: 'montre le chalet', action: 'rassembler' }); assert.match(A.pourIA(m, 'montre le chalet'), /Elle voulait : « non, toutes les photos du chalet ».*C'était rassembler/);
}
{ // gardé en clair, relu, et neuf si c'est illisible
  const s = new Map(), st = { getItem: k => s.get(k) ?? null, setItem: (k, v) => s.set(k, v) };
  A.garder(fait(A.vide(), 'J\'ai deux ruches.'), st); assert.equal(A.lire(st).faits.length, 1); assert.ok(A.CLE.startsWith('florilege'), 'dans la sauvegarde');
  st.setItem(A.CLE, '{abîmé'); assert.deepEqual(A.lire(st), A.vide());
}
console.log('flora-apprend : tout passe');
