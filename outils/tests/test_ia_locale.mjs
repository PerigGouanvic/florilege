// La prise locale (flora-ia-locale.js) avec une fausse application : les morceaux
// assemblés, la fin, l'erreur, le modèle absent, et la réduction au budget.
import assert from 'node:assert/strict';
const appels = [];
let etat = { present: true, tailleAttendue: 2583000000 };
globalThis.window = { Florilege: {
  iaEtat: () => JSON.stringify(etat),
  iaDemander(id, json) {
    appels.push(JSON.parse(json));
    setTimeout(() => {
      window.florilegeIa(id, 'morceau', 'Un florilège ');
      window.florilegeIa(id, 'morceau', 'est un bouquet.');
      window.florilegeIa(id, 'fin', JSON.stringify({ backend: 'GPU', msPremier: 900 }));
    }, 5);
  },
  iaAnnuler() {},
  iaRegarder(id, numero, consigne) {
    appels.push({ numero, consigne });
    setTimeout(() => {
      window.florilegeIa(id, 'etape', 'Ouverture de la vidéo…');
      window.florilegeIa(id, 'images', JSON.stringify({ images: 10, differentes: 9, joue: true, duree: 88 }));
      window.florilegeIa(id, 'morceau', 'Texte à l\'écran : relâche la mâchoire.');
      window.florilegeIa(id, 'fin', JSON.stringify({ backend: 'GPU', msTotal: 40000 }));
    }, 5);
  },
} };
const ia = await import('../../docs/app/flora-ia-locale.js');
assert.ok(ia.disponible());
const p = ia.priseLocale();
assert.equal(await p.envoyer([{ role: 'system', content: 'Tu es Flora.' }, { role: 'user', content: 'Bonjour' }]), 'Un florilège est un bouquet.');
assert.equal(ia.derniereMesure.backend, 'GPU');
assert.equal(appels[0].messages.length, 2);

// modèle absent : une erreur qui dit quoi faire
etat = { present: false, tailleAttendue: 2583000000 };
await assert.rejects(p.envoyer([{ role: 'user', content: 'x' }]), /Télécharger/);
etat = { present: false, telecharge: 1291500000, total: 2583000000 };
await assert.rejects(p.envoyer([{ role: 'user', content: 'x' }]), /50 %/);

// la réduction : les vieux tours partent d'abord, puis la pièce jointe est coupée, la question reste
const long = 'p'.repeat(30000);
const r = ia.reduire([
  { role: 'system', content: 'consigne' },
  { role: 'user', content: 'vieux '.repeat(1000) },
  { role: 'assistant', content: 'réponse '.repeat(1000) },
  { role: 'user', content: '[Ce que Florilège te joint]\n' + long + '\n\n[Message de la personne]\nRésume la page' },
], 20000);
assert.equal(r.length, 2);
assert.ok(r.reduce((n, m) => n + m.content.length, 0) <= 20100);
assert.match(r[1].content, /\[Message de la personne\]\nRésume la page$/);
assert.match(r[1].content, /trop longue pour le modèle/);

// le regard : les étapes et les images arrivent avant la réponse, sans la couper
assert.ok(ia.peutRegarder());
const etapes = [];
let vues = null;
const rep = await ia.regarder('7000000000000000001', { surEtape: t => etapes.push(t), surImages: o => { vues = o; } });
assert.equal(rep, 'Texte à l\'écran : relâche la mâchoire.');
assert.deepEqual(etapes, ['Ouverture de la vidéo…']);
assert.equal(vues.differentes, 9);
assert.equal(appels.at(-1).numero, '7000000000000000001');
assert.match(appels.at(-1).consigne, /verbatim/);
assert.match(appels.at(-1).consigne, /no speech/);
console.log('ia locale : morceaux, fin, modèle absent, réduction, regard : bon');
