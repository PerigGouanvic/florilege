// Les commandes de Flora dites comme ça vient (flora-commandes.js) : chaque commande de l'IA donne une phrase que
// la vraie commande reconnaît ; ce qui change attend un oui ; et trois formules ne happent plus une phrase ordinaire.
// node outils/tests/test_flora_commandes.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
const casier = new Map();
globalThis.localStorage = { getItem: k => casier.get(k) ?? null, setItem: (k, v) => casier.set(k, String(v)), removeItem: k => casier.delete(k) };
const APP = new URL('../../docs/app/', import.meta.url), I = f => import(new URL(f, APP)), lire = f => fs.readFileSync(new URL(f, APP), 'utf8');
const C = await I('flora-commandes.js'), S = await I('flora-savoir.js'), R = await I('flora-recolte.js'), V = await I('flora-visiteuse.js'), G = await I('guide.js'), B = await I('guide-bloc.js'), Q = await I('revue.js'), P = await I('places-groupes.js');
const { EN_COURT, GESTES, DU_HARNAIS, SANS_CARTE } = await I('flora-catalogue.js');

// ── chaque phrase est reconnue par sa commande ──
const groupes = [{ id: 'g1', nom: 'jardin' }, { id: 'g2', nom: 'cuisine' }];
const RECONNU = {
  savoir: t => [S.demandeRetenir, S.demandeSavoir, S.demandeNeuf, S.demandeTrace, S.demandeConfiance, S.demandeRegle, S.demandeWiki, S.demandePieces, S.demandeVeille, S.demandeMission, S.demandeOublier, S.demandeMots].find(f => f(t))?.name,
  filles: t => R.demandeFille(t)?.quoi, visites: t => V.demandeVisite(t)?.quoi, guide: t => G.commandeDuGuide(t)?.quoi, 'guide-bloc': t => B.demande(t),
  lecture: C.demandePasseRecent, image: C.demandeImage, revue: t => Q.demandeDeRevue(t, []), 'place-groupe': t => P.demandeDePlace(t, groupes),
  centre: t => /^centre d'int[ée]r[êe]t : \S/.test(t), 'journal-liens': t => /journal des liens/.test(t), dictionnaire: t => /^dictionnaire$|^retiens .+ → .+$/.test(t),
};
const ATTENDU = { appris: 'demandeSavoir', pieces: 'demandePieces', wiki: 'demandeWiki', lire_page: 'demandeWiki', yeux: 'demandeTrace', permissions: 'demandeConfiance', oublier: 'demandeOublier', regle: 'demandeRegle', synonyme: 'demandeMots', allumer: 'demandePieces', eteindre: 'demandePieces', ajouter_page: 'demandeWiki', reveiller_page: 'demandeWiki', endormir_page: 'demandeWiki', neuf: 'demandeNeuf', redemander: 'demandeConfiance',
  recolte: 'recolte', rappeler_filles: 'rappeler', arreter_visites: 'arreter', reprendre_visites: 'reprendre', guide: 'guide', favoris: 'favoris', visite: 'reprendre', visite_debut: 'recommencer', labo: 'labo', remettre_guide: 'remettre', retirer_guide: 'retirer' };
const ARGS = { oublier: ['mon voisin s\'appelle Hubert'], regle: ['la routine', 'rassemble mes notes du matin'], synonyme: ['char', 'voiture'], dictee: ['pérille', 'Perig'], allumer: ['veilles'], eteindre: ['les veilles'], ajouter_page: ['Le matin', 'Quand je parle de ma routine, cherche mes notes du matin'], lire_page: ['Lire une carte'], reveiller_page: ['Digression'], endormir_page: ['Digression'], centre: ['la posture'], a_droite: ['jardin', 'cuisine'], a_gauche: ['jardin', 'cuisine'] };
for (const [nom, c] of Object.entries(C.COMMANDES)) {
  const [a, b] = ARGS[nom] || [], x = C.preparer({ nom, a, b });
  assert.ok(!x.erreur, `${nom} : ${x.erreur}`);
  assert.ok(RECONNU[c.par], `${nom} : personne ne connaît « ${c.par} »`);
  const vu = RECONNU[c.par](x.phrase);
  assert.ok(vu, `${nom} : « ${x.phrase} » n'est pas reconnue`);
  if (ATTENDU[nom]) assert.equal(vu, ATTENDU[nom], nom);
  assert.equal(C.montre(nom), !c.change);
  assert.match(EN_COURT.commande, new RegExp(`\\b${nom}\\b`), `l'IA ne sait pas que « ${nom} » existe`);
  assert.ok(/(?:flora-|guide|correction|florilege)/.test('flora-') && [...fs.readdirSync(APP)].some(f => f.endsWith('.js') && lire(f).includes(`nom: '${c.par}'`)));
}
// ce qui change se lit avant d'être accepté
assert.match(C.preparer({ nom: 'eteindre', a: 'veilles' }).resume, /^Éteindre la pièce « Les veilles »$/);
assert.equal(C.preparer({ nom: 'regle', a: '« la routine »', b: 'rassemble mes\nnotes.' }).phrase, 'quand je dis « la routine », rassemble mes notes');
// ce qui manque, ou n'existe pas
for (const x of [{}, { nom: 'cle' }, { nom: 'constructor' }, { nom: 'jardins' }, { nom: 'aires' }, { nom: 'modele' }, { nom: 'oublier' }, { nom: 'regle', a: 'x' }, { nom: 'eteindre', a: 'le grille-pain' }]) assert.ok(C.preparer(x).erreur, JSON.stringify(x));
assert.doesNotMatch(EN_COURT.commande, /jardin|\baires?\b|clé|modèle/);
assert.ok(GESTES.commande && DU_HARNAIS.has('commande') && SANS_CARTE.has('commande'));

// ── les trois formules : la phrase entière, et rien d'autre ──
const oui = (f, l) => l.forEach(t => assert.ok(f(t), t)), non = (f, l) => l.forEach(t => assert.ok(!f(t), t));
oui(C.demandeTousLesLiens, ['Flora, montre-moi tous les liens', 'affiche les liens', 'les liens ?', 'voir mes liens', 'montre tous les liens']);
non(C.demandeTousLesLiens, ['montre-moi les liens entre mon jardin et mon dos', 'montre les cartes reliées', 'je veux voir les liens du sang autrement']);
oui(C.demandePasseRecent, ['Lis le passé récent', 'passé récent', 'mes amas', 'montre-moi tes amas']);
non(C.demandePasseRecent, ['dans mon passé récent, de quoi je parlais ?', 'répare les images du passé récent', 'les amas de neige devant la porte']);
oui(C.demandeImage, ['change l\'image', 'répare son image', 'une autre image', 'refais l’image de cette vidéo', 'je veux une autre image']);
non(C.demandeImage, ['ça change mon image de moi', 'ce livre a changé l\'image que j\'avais de lui', 'répare les images de la semaine']);

// ── dans la conversation : montrer aussitôt, changer après un oui ──
{
  const { emettre, ecouter, enregistrerScene } = await I('flora-contrat.js'), { demarrerCerveau } = await I('flora-cerveau.js');
  const st = { getItem: k => casier.get(k) ?? null, setItem: (k, v) => casier.set(k, String(v)), removeItem: k => casier.delete(k) };
  const recues = [], propositions = [], messages = [], vus = []; let reponse = '', connue = true;
  ecouter('flora:commande', x => { recues.push([x.par, x.phrase]); x.r.fait = connue; });
  ecouter('flora:proposition', x => propositions.push(x)); ecouter('flora:message', x => messages.push(x.texte));
  enregistrerScene({ regard: () => ({ debut: 0, fin: 1, visibles: [], fixee: null }), spica: () => null, chercher: () => [], echos: async () => ({ echos: [] }) });
  const c = demarrerCerveau({ stockage: st, fabriquerPrise: () => ({ nom: 'x', local: false, envoyer: async m => { vus.push(m.map(y => y.content).join('\n')); return reponse; } }) });
  const dire = async (texte, r) => { reponse = r; emettre('flora:dire', { texte }); await c.attendre(); };
  await dire('elles ont trouvé quelque chose, tes filles ?', 'Regarde.\nACTION commande {"nom": "recolte"}');
  assert.deepEqual(recues, [['filles', 'montre la récolte']]); assert.equal(propositions.length, 0, 'montrer ne demande rien');
  assert.match(vus[0], /ACTION commande \{"nom": "…", "a": "…", "b": "…"\}/);
  await dire('les visites, c\'est assez', 'J\'arrête ?\nACTION commande {"nom": "arreter_visites"}');
  assert.equal(recues.length, 1, 'rien ne change avant son oui'); assert.equal(propositions.length, 1);
  assert.equal(propositions[0].resume, 'Ne plus te faire de visite du passé de moi-même');
  emettre('flora:reponse', { id: propositions[0].id, choix: 'accepte' }); await c.attendre(); await new Promise(r => setTimeout(r, 20));
  assert.deepEqual(recues[1], ['visites', 'arrête les visites']);
  // la trace de la réponse d'avant n'est pas écrasée quand on demande à la voir
  const avant = casier.get('florilege-flora-trace');
  await dire('tu te basais sur quoi tantôt', 'Voilà.\nACTION commande {"nom": "yeux"}');
  assert.equal(casier.get('florilege-flora-trace'), avant); assert.equal(recues[2][0], 'savoir');
  // personne n'a su : elle le dit
  connue = false; messages.length = 0;
  await dire('ce que mes filles rapportent, hein', 'Regarde.\nACTION commande {"nom": "recolte"}');
  assert.ok(messages.some(t => /Je n'ai pas pu/.test(t)), messages.join(' | '));
  c.arreter(); enregistrerScene(null);
}
console.log(`flora-commandes : ${Object.keys(C.COMMANDES).length} commandes, tout passe`);
