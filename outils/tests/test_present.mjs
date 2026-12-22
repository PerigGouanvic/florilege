// node outils/tests/test_present.mjs
// Aller au présent (docs/app/present.js) : les phrases qui le demandent, celles qui
// n'en sont pas, et les gestes que l'IA annonce sans les lancer.
import assert from 'node:assert/strict';
import { demande, annonceGeste, yPresent } from '../../docs/app/present.js';

for (const t of ['Descends dans le présent', 'descend dans le présent.', 'Flora, descends dans le présent !', 'Descendre dans le présent',
  'Peux-tu descendre dans le présent ?', 'Est-ce que tu peux descendre au présent ?', 'Je veux descendre dans le présent', 'Je voudrais que tu descendes dans le présent',
  'Va au présent', 'Emmène-moi au présent', 'Ramène-moi à maintenant', 'ramène-moi à aujourd\'hui', 'Ramène-moi à aujourd’hui stp', 'Reviens au présent',
  'Retourne au moment présent', 'Redescends jusqu\'au présent', 'Descends tout en bas', 'Va en bas de l\'espace', 'Au présent', 'Retour au présent', 'Montre-moi le présent'])
  assert.ok(demande(t), t);
for (const t of ['Écris au présent', 'Pose cette note au présent', 'Ramène-moi la note d\'aujourd\'hui', 'Où est le présent ?', 'Comment descendre dans le présent ?',
  'Ne descends pas dans le présent', 'Pourquoi tu ne descends pas dans le présent ?', 'Qu\'est-ce que j\'ai fait aujourd\'hui ?', 'Descends', 'Va à juillet 2023',
  'Hier je t\'ai demandé de descendre dans le présent', 'Descends dans le présent et cherche les courges', 'Maintenant', 'Montre-moi aujourd\'hui en 2019', ''])
  assert.ok(!demande(t), t);

for (const t of ['Je descends dans le présent.', 'D\'accord, je descends dans le présent.', 'J\'y vais.', 'Je t\'emmène au présent.', 'OK ! Je vole vers le présent…', 'On y va !',
  'Bien sûr. Je te ramène à aujourd\'hui.', 'Te voilà au présent.', 'Voilà, tu es maintenant au présent.', 'Je vais au présent.', 'Je les rassemble.', 'Je la supprime.', 'D\'accord, je l\'efface.', 'Je t\'ai emmené au présent.'])
  assert.ok(annonceGeste(t), t);
for (const t of ['J\'y vais ?', 'Je t\'emmène au présent ?', 'Tu veux que je descende ?', 'Je propose de garder ce texte.', 'Je vais chercher un autre mot.', 'Je descends vers elle quand tu m\'arrêtes dessus.',
  'Tu y parlais de courges plantées au sud.', 'Je ne sais pas le faire.', 'Voici le résumé.', 'Je l\'efface ?', 'Elle est dans la corbeille.', 'Le présent est tout en bas.', 'Je descends. ' + 'Une longue explication. '.repeat(12), ''])
  assert.ok(!annonceGeste(t), t);

assert.ok(yPresent(10) > 0 && yPresent(10) < 10, 'la ligne du maintenant reste à l\'écran, vers le bas');
console.log('ok');
