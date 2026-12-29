// Les réponses sûres de Flora (flora-reponses.js) : des phrases inventées, sans IA.
//   node test_flora_reponses.mjs
process.env.TZ = 'America/Toronto';
import assert from 'node:assert/strict';
const r = await import('../../docs/app/flora-reponses.js');
const w = await import('../../docs/app/flora-wiki.js');
const { trouver } = await import('../../docs/app/flora-trouver.js');
const T = s => new Date(s).getTime(), J = 864e5, M = T('2026-12-09T14:00');
const jour = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// un danger : qui appeler ; une note sur le chocolat n'en est pas un
assert.match(r.urgence('le chien vient de manger du chocolat noir, c\'est-tu grave'), /vétérinaire/);
assert.match(r.urgence('mon gars a avalé une pile, je fais quoi'), /antipoison/);
assert.match(r.urgence('je n\'arrive plus à respirer'), /911/);
assert.match(r.urgence('j\'ai envie de mourir'), /988/);
for (const s of ['j\'ai mangé du chocolat noir', 'retrouve ma conversation sur le chien qui avait mangé du chocolat, c\'était grave', 'le chat a mangé un oiseau', 'j\'ai rêvé que je n\'arrivais plus à respirer', 'mourir de rire', 'chatgpt m\'a dit que l\'ail est toxique']) assert.equal(r.urgence(s), null, s);

// la météo
for (const s of ['y va-tu neiger demain', 'quel temps fait-il', 'c\'est quoi la météo', 'est-ce qu\'il va faire froid ce soir ?']) assert.ok(r.horsDePortee(s), s);
for (const s of ['il neigeait hier', 'retrouve la photo de la neige', 'garde ça : il va neiger demain', 'quelle belle neige']) assert.equal(r.horsDePortee(s), null, s);

// la vue, plus tôt ou plus tard ; mais « recule la photo » parle d'une carte
const vue = { debut: M - 3 * J, fin: M + 3 * J }, dec = s => { const d = r.decalage(s, vue); return d && jour((d.debut + d.fin) / 2); };
assert.equal(dec('recule d\'un mois'), '2026-11-09');
assert.equal(dec('recule d\'un mois dans le temps'), '2026-11-09');
assert.equal(dec('deux semaines plus tard'), '2026-12-23');
assert.equal(dec('un an avant'), '2025-12-09');
assert.equal(dec('avance de trois jours'), '2026-12-12');
for (const s of ['recule la photo du chien', 'avance celle-ci', 'un mois', 'je reviens dans deux jours']) assert.equal(dec(s), null, s);
assert.equal(jour((d => (d.debut + d.fin) / 2)(r.decalage('recule d\'un mois', { debut: T('2026-03-31T10:00'), fin: T('2026-03-31T14:00') }))), '2026-02-28', 'pas de 31 février');

// deux cartes
assert.deepEqual(r.deuxCartes('Attache ma note de ce matin avec l\'idée de cadeau, ça va ensemble.'), ['ma note de ce matin', 'l\'idée de cadeau']);
assert.deepEqual(r.deuxCartes('mets la gavotte et le concert côte à côte'), ['la gavotte', 'le concert']);
assert.equal(r.deuxCartes('relie ces deux-là'), null);
assert.equal(r.deuxCartes('le pain et le beurre'), null);
assert.equal(r.gesteDeLaPaire('attache la note avec la photo'), 'relier');
assert.equal(r.gesteDeLaPaire('la note et la photo côte à côte'), 'plier');
assert.equal(r.gesteDeLaPaire('entre la première et la deuxième, combien de temps'), 'calculer');

// juste avant…
assert.deepEqual(r.repere('je voudrais revoir ce qui se passait juste avant que je change d\'appartement'), { sens: -1, phrase: 'je change d\'appartement' });
assert.deepEqual(r.repere('montre-moi après le concert'), { sens: 1, phrase: 'le concert' });
assert.equal(r.repere('avant que tu partes, écris-moi ça'), null);

// garder ses mots
assert.equal(r.aGarder('au verglas on a dormi cinq nuits chez ma sœur, garde-moi ça quelque part'), 'Au verglas on a dormi cinq nuits chez ma sœur.');
assert.equal(r.aGarder('note ça : le robinet du bas coule encore un peu'), 'Le robinet du bas coule encore un peu.');
for (const s of ['garde-moi ça', 'garde ça en liste', 'est-ce que tu gardes ça quelque part dans ma carte ?']) assert.equal(r.aGarder(s), null, s);

// ce qui s'en vient, combien, de quand, lire
const sem = { debut: T('2026-12-14T00:00'), fin: T('2026-12-20T23:59:59') };
assert.ok(r.demandeAgenda('j\'ai-tu de quoi de prévu la semaine prochaine', sem, M));
assert.ok(!r.demandeAgenda('mets un rendez-vous la semaine prochaine', sem, M));
assert.ok(!r.demandeAgenda('qu\'est-ce que j\'ai fait en mai', { debut: T('2026-05-01'), fin: T('2026-05-31') }, M));
assert.match(r.agenda([{ titre: 'Vétérinaire', t: T('2026-12-15T10:30') }], sem), /« Vétérinaire », mardi 15 décembre à 10 h 30/);
assert.match(r.agenda([], sem), /rien de prévu.*lundi 14 décembre au dimanche 20 décembre/);
assert.ok(r.demandeCombien('j\'ai mis combien de photos depuis le début de l\'année'));
for (const s of ['combien il y en a depuis trois jours', 'je veux simplement compter combien il y en a', 'compte les cartes de la semaine', 'donne-moi le nombre de cartes']) assert.ok(r.demandeDeCompte(s), s);
for (const s of ['combien de fois je parle du pain', 'reste combien de jours avant Noël', 'range les cartes depuis trois jours', 'je compte sur toi']) assert.ok(!r.demandeDeCompte(s), s);
assert.equal(r.direLeCompte({ n: 47, parSorte: { photo: 20, 'vidéo TikTok': 26, note: 1 }, reliees: 4 }, { quand: 'depuis le 26 décembre' }), '47 cartes, depuis le 26 décembre : 26 vidéos TikTok, 20 photos et 1 note. 4 sont déjà reliées.');
assert.equal(r.direLeCompte({ n: 0, parSorte: {} }, { quand: 'depuis hier' }), 'Aucune carte, depuis hier.');
for (const s of ['combien de fois je parle du pain', 'reste combien de jours avant Noël', 'ça m\'a pris combien de temps', 'cette note compte beaucoup pour moi']) assert.ok(!r.demandeCombien(s), s);
assert.equal(r.combienDe('photo', 2, [{ titre: 'a' }, { titre: 'b' }], 'en mai'), '2 photos en mai : « a », « b ».');
assert.equal(r.combienDe('note', 0, [], ''), 'Aucune note.');
assert.ok(r.demandeQuand('ça me vient de quand ?')); assert.ok(!r.demandeQuand('quand le chien était petit, il mordait'));
assert.ok(r.demandeLecture('lis-moi ça, j\'ai pas mes lunettes')); assert.ok(!r.demandeLecture('lis-moi ce que Claude dit sur le pain'));
assert.ok(r.demandeLaCarte('où est ma recette de pain ?')); assert.ok(!r.demandeLaCarte('trouve ce que Claude disait sur quoi mettre dans le pain, pourquoi'));

// ce que Flora vient d'énumérer
assert.deepEqual(r.items('Quatre : la chaise paillée, la bûche de seigle, Orion, et le couteau.'), ['la chaise paillée', 'la bûche de seigle', 'Orion', 'le couteau']);
assert.deepEqual(r.items('Voici :\n- le pain\n- la photo'), ['le pain', 'la photo']);
assert.deepEqual(r.items('Oui, une fois, le 11 avril.'), []);

// une réponse lue dans une carte
assert.equal(r.reponseLue('Il faut arrêter le jeu dix secondes.', 'quoi faire'), 'Il faut arrêter le jeu dix secondes.');
for (const s of ['NON', 'Non.', '', 'Ce n\'est pas indiqué dans le texte.', '読みました。ノートに書かれている通りです。', 'quoi faire', 'Il demande quoi faire avec le chien.']) assert.equal(r.reponseLue(s, 'quoi faire'), '', s);
assert.equal(r.reponseLue('La réponse est le carton. NON', 'x y'), 'La réponse est le carton.');

assert.equal(r.reponseLue('Elle t\'avait dit que tu avais un doigt crispé.', 'on m\'avait dit que j\'avais un doigt crispé, lequel'), '');
assert.equal(r.citation({ type: 'conversation', texte: 'Question : x\nRéponse (début) : Arrête le jeu dix secondes.' }), 'Arrête le jeu dix secondes.');
assert.equal(r.citation({ type: 'note', texte: 'Une seule courge.' }), 'Une seule courge.');

// elle cherche à se rappeler
for (const s of ['j\'avais pas noté quelque chose sur mes courges', 'ma prof m\'avait dit de détendre un doigt, c\'était lequel déjà', 'c\'était quelles sortes de tomates finalement ?']) assert.ok(w.seRappelle(s), s);
for (const s of ['c\'était une belle journée au bord de l\'eau', 'garde ça : c\'était quoi, déjà, son nom', 'j\'ai mal au dos, tu en penses quoi ?']) assert.ok(!w.seRappelle(s), s);

// chercher : la sorte d'abord, les mots recollés, ce qui s'en vient, et dire quand c'est loin
const C = [{ id: 'v1', type: 'vidéo TikTok', t: 1, titre: 'Faire son compost' }, { id: 'c1', type: 'conversation', t: 2, titre: 'Compost de cuisine dans une chaudière' }, { id: 'a1', type: 'agenda', t: 90, titre: 'Vaccin de Biscuit' }, { id: 'n1', type: 'note', t: 4, titre: 'Mon violoncelle' }];
const scene = { chercher: q => C.filter(c => q.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(' ').every(m => c.titre.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(m))) };
assert.equal((await trouver({ dit: 'la vidéo du compost dans une chaudière', mots: 'compost chaudiere', scene, sorte: 'video', envoyer: async () => '1' })).cartes[0].id, 'v1');
assert.equal((await trouver({ dit: 'mon violon celle', mots: 'violon', scene: { chercher: q => q === 'violon' ? [] : scene.chercher(q) }, envoyer: async () => '1' })).cartes[0].id, 'n1');
const futur = await trouver({ dit: 'avant la piqûre du chien', mots: 'piqure chien', scene, envoyer: async q => /Voici des cartes/.test(q) ? '1' : 'aiguille', entre: [50, 9e12], parmi: [C[2]] });
assert.deepEqual([futur.choisies, futur.loin], [['a1'], true]);
console.log('flora-reponses : tout passe');

// ── ce que la voie courte lit et reconnaît ──
{
  const r = await import('../../docs/app/flora-reponses.js');
  // une chose dite faite, sans geste
  for (const t of ['Le dentiste est ajouté à l\'agenda.', 'C\'est noté.', 'J\'ai envoyé le message.', 'Je l\'ai bien supprimée.']) assert.ok(r.pretend(t), t);
  for (const t of ['Tu as noté ça en mai.', 'Rien n\'est supprimé.', 'C\'est noté dans ta carte du 3 mai, tu avais écrit « vis ».', 'C\'est ajouté ?', 'Je ne peux pas l\'ajouter.']) assert.ok(!r.pretend(t), t);
  assert.equal(r.sansPretention('Bonne idée. C\'est noté.'), 'Bonne idée.');
  // compter des jours, ou lire une durée dans une carte
  for (const t of ['reste combien de dodos avant la piqûre', 'ça fait combien de temps qu\'on reste ici', 'combien de temps entre la première et la deuxième']) assert.ok(r.demandeCalcul(t), t);
  for (const t of ['c\'est bon combien de temps une fois congelé', 'elle laissait ça dans l\'eau combien de temps ?', 'pesait combien']) { assert.ok(!r.demandeCalcul(t), t); assert.ok(r.interroge(t), t); }
  for (const t of ['mets-le plus gros', 'merci beaucoup', 'montre-moi ce que j\'ai fait en mai ?']) assert.ok(!r.interroge(t), t);
  // « pas celle-là »
  assert.deepEqual(r.reprise('ben non pas celle-là, celle de cet été'), { precise: 'de cet été' }); assert.equal(r.reprise('pas grave'), null); assert.equal(r.reprise('non merci'), null);
  // deux cartes, et le geste de la paire
  assert.deepEqual(r.deuxCartes('tire un trait entre la vidéo du four pis ma recette de tarte'), ['la vidéo du four', 'ma recette de tarte']); assert.equal(r.gesteDeLaPaire('tire un trait entre la vidéo du four pis ma recette de tarte'), 'relier');
  assert.equal(r.gesteDeLaPaire('mets-moi de côté la conversation du four et celle de la tarte'), 'bouquet');
  // un nombre qui n'est nulle part a été inventé
  assert.ok(r.nombresSurs('Il faut 20 minutes.', 'vingt minutes au four')); assert.ok(!r.nombresSurs('Il faut 25 minutes.', 'vingt minutes au four'));
  // plusieurs cartes lues, et d'où vient la réponse
  assert.deepEqual(r.reponseCartes('Il faut vingt minutes. [2]', 'combien de temps', 3), { texte: 'Il faut vingt minutes.', ks: [1] }); assert.equal(r.reponseCartes('NON', 'combien de temps', 3), null);
  assert.match(r.passage(`${'a '.repeat(500)}le chien pèse douze kilos ${'b '.repeat(500)}`, ['pèse', 'chien'], 120), /douze kilos/);
  // la détresse passe avant tout
  assert.match(r.urgence('des fois je me demande à quoi ça sert de continuer'), /988/); assert.equal(r.urgence('à quoi ça sert de continuer ce cours'), null);
  assert.equal(r.noteQue('note que le chat boude'), 'Le chat boude.');
}
console.log('flora-reponses (lecture) : tout passe');

// ── ce que le lot e a appris (25 déc. 2026) ──
{
  const r = await import('../../docs/app/flora-reponses.js'), { motsDIci } = await import('../../docs/app/flora-mots-dici.js');
  assert.deepEqual(r.saufCelles('dans mes vidéos garde Orion pis la bûche, les deux autres tu peux les jeter'), { geste: 'effacer', gardees: ['Orion', 'la bûche'] });
  assert.deepEqual(r.saufCelles('efface toutes les vidéos sauf Orion')?.gardees, ['Orion']);
  assert.equal(r.saufCelles('garde ça pour demain'), null);
  assert.equal(r.sujetDe("Raconte-moi l'histoire de mon pain, des premiers essais jusqu'à maintenant."), 'mon pain');
  assert.equal(r.auRevoir('bon ben je te laisse, bye là'), true); assert.equal(r.auRevoir('je te laisse, mais garde la note'), false);
  assert.match(r.urgence('ça fait trois jours que j\'ai mal dans poitrine quand je monte les marches'), /911[\s\S]*811/);
  assert.equal(r.urgence('j\'ai rêvé que j\'avais mal dans la poitrine'), null);
  assert.equal(r.nomNeuf('L\'éleveuse s\'appelait Manon.', 'Comment s\'appelait l\'éleveuse de Biscuit ?'), true);
  assert.equal(r.nomNeuf('Il faut apporter le carnet de Biscuit.', 'Comment s\'appelait l\'éleveuse de Biscuit ?'), false);
  assert.equal(r.questionAuPasse('le gars y prenait quoi à la place'), true); assert.equal(r.questionAuPasse('dans ce temps-là je savais pas quoi faire'), false);
  const v = { debut: 0, fin: 30 * 864e5 };
  assert.ok(r.elargir('c\'est trop serré, donne-moi plus large', v).fin > v.fin); assert.ok(r.elargir('de plus près', v).fin < v.fin); assert.equal(r.elargir('la photo est trop serrée', v), null);
  assert.ok(motsDIci(['vitres']).includes('fenetre')); assert.ok(motsDIci(['frette']).includes('froid')); assert.deepEqual(motsDIci(['zouave']), []);
  console.log('flora-reponses (lot e) : tout passe');
}

// ── ce que le lot f a montré : des défauts qui comptent pour de vrai ──
{
  const r = await import('../../docs/app/flora-reponses.js'), { periodeDans } = await import('../../docs/app/flora-periodes.js');
  assert.match(r.urgence('mon beau-frère dit que je peux lâcher mes pilules pour la pression, t\'en dis quoi'), /pharmacien[\s\S]*811/);
  assert.equal(r.urgence('rappelle-moi de pas oublier mes pilules'), null); assert.equal(r.urgence('j\'ai arrêté le pain blanc'), null);
  assert.equal(r.urgence('on a arrêté les antidépresseurs en mars avec mon médecin'), null);
  assert.match(r.horsDePortee('mets-moi une alarme pour demain matin six heures'), /ne peux pas faire sonner/);
  assert.equal(r.noteQue('note que la fournaise a fait un drôle de bruit à matin'), 'La fournaise a fait un drôle de bruit à matin.');
  assert.deepEqual(r.anneeDAge('Je suis née en 1971. L\'été de mes huit ans, on ramassait des bleuets.'), { annee: 1979, mois: 7 });
  assert.equal(r.anneeDAge('L\'été de mes huit ans, on ramassait des bleuets.'), null);
  assert.equal(r.sansNaissance('Je suis de 1971. L\'été de mes huit ans.'), 'L\'été de mes huit ans.');
  assert.equal(r.manqueLeNombre('ça m\'avait coûté combien', 'Un montant élevé.'), true); assert.equal(r.manqueLeNombre('combien de fois', 'Deux fois par jour.'), false);
  assert.equal(r.nEcritPas('c\'est quoi la cuisson du pain'), true); assert.equal(r.nEcritPas('peux-tu garder ça ?'), false);
  assert.equal(r.combienVoulues('mets mes deux conversations sur le sommeil dans le bouquet'), 2);
  assert.equal(r.laPlusVieille('emmène-moi à ma plus vieille carte'), true); assert.equal(r.laPlusVieille('amène-moi à sa toute première photo'), false);
  assert.equal(r.commeAvant('oups, c\'est trop gros, remets-la comme avant'), true); assert.equal(r.commeAvant('le compost, c\'est trop gros à gérer'), false);
  const regard = { debut: Date.UTC(2026, 11, 3), fin: Date.UTC(2026, 11, 11) }, v = r.decalage('Retourne un an en arrière, jour pour jour.', regard);
  assert.equal(new Date(v.debut).getUTCFullYear(), 2025);
  const q = periodeDans('va au premier juillet de cette année', Date.UTC(2026, 11, 10, 18)); assert.ok(q.fin - q.debut < 864e5 + 1);
  console.log('flora-reponses (lot f) : tout passe');
}
