// node outils/tests/test_agenda.mjs
// L'agenda du téléphone dans l'espace : événements inventés, lus, mis en cartes,
// et ceux qui arrivent dans l'avenir.
import assert from 'node:assert/strict';
import { lireAgendas, lireEvenements, enSpica, arrives, phraseArrivee, quand, heure, texteDe, JOUR } from '../../docs/app/agenda.js';

const t = (j, h, m = 0) => new Date(2026, 11, j, h, m).getTime();
const maintenant = t(9, 12);

const brut = JSON.stringify([
  { id: '7-' + t(11, 15), titre: 'Atelier de reliure', debut: t(11, 15), fin: t(11, 16, 30), lieu: 'Atelier du Vieux-Port', invites: ['Alex', 'Sam'], description: 'Apporter le **papier**', agenda: 'Perso' },
  { id: '3-' + t(2, 9), titre: '', debut: t(2, 9), fin: t(2, 9) },
  { id: '9-' + t(20, 0), titre: 'Vacances', debut: t(20, 0), fin: t(20, 0) + 3 * JOUR, journee: true },
  { id: 'casse', debut: 'pas une date' },
  null,
]);
const liste = lireEvenements(brut);
assert.equal(liste.length, 3);
assert.deepEqual(liste.map(e => e.titre), ['(sans titre)', 'Atelier de reliure', 'Vacances']);   // triés par début
assert.equal(lireEvenements('pas du json').length, 0);
assert.equal(lireEvenements({ evenements: [{ id: 1, debut: 5 }] }).length, 1);

// l'heure à la française
assert.equal(heure(t(11, 15)), '15 h');
assert.equal(heure(t(11, 9, 30)), '9 h 30');
assert.match(quand(liste[1], maintenant), /^vendredi 11 décembre, 15 h à 16 h 30$/);
assert.match(quand(liste[2], maintenant), /3 jours$/);

// une carte : un écrit à l'heure du début, avec titre, moment, lieu, personnes, description
const s = enSpica(liste[1], maintenant);
assert.equal(s.ecrit, true); assert.equal(s.agenda, true);
assert.equal(s.t, t(11, 15)); assert.equal(s.lien, 'agenda:7-' + t(11, 15));
assert.match(s.texte, /^\*\*Atelier de reliure\*\*/);
assert.match(s.texte, /Atelier du Vieux-Port/);
assert.match(s.texte, /Avec Alex, Sam/);
assert.match(s.texte, /Apporter le \*\*papier\*\*$/);   // la description garde son Markdown
assert.match(texteDe({ ...liste[1], titre: 'a*b' }), /^\*\*a\\\*b\*\*/);   // le titre, lui, est échappé

// ce qui arrive : rien à la première lecture ; ensuite, le neuf qui n'est pas passé
assert.deepEqual(arrives(null, liste, maintenant), []);
const connus = [liste[1].id];
const neufs = arrives(connus, liste, maintenant);
assert.deepEqual(neufs.map(e => e.titre), ['Vacances']);   // le 2 déc. est passé, l'atelier déjà connu
assert.match(phraseArrivee(neufs, maintenant), /^Planté dimanche 20 décembre, 3 jours : « Vacances »\.$/);
assert.match(phraseArrivee(liste, maintenant), /^3 événements plantés/);
assert.equal(phraseArrivee([], maintenant), '');

// les agendas du téléphone, pour choisir
const ag = lireAgendas(JSON.stringify([{ id: 4, nom: 'Perso', compte: 'quelquun@exemple.org', couleur: '#33AA55', choisi: true },
  { id: 9, nom: '', couleur: 'rouge' }, { nom: 'sans id' }]));
assert.deepEqual(ag.map(a => [a.id, a.nom, a.couleur, a.choisi]), [['4', 'Perso', '#33AA55', true], ['9', '(sans nom)', '#888888', false]]);
assert.deepEqual(lireAgendas('???'), []);
assert.equal(lireEvenements([{ id: 1, debut: 5, agendaId: 4 }])[0].agendaId, '4');

console.log('agenda : ok');
