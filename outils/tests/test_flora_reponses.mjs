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
