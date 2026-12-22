// « Es-tu à jour ? » : reconnu sans l'IA ; le reste lui revient.
import assert from 'node:assert/strict';
import { demande } from '../../docs/app/nouvelle-appli.js';
const OUI = ['Y a-t-il une nouvelle version ?', 'Y a-t-il une nouvelle version de l\'application ?', 'Y a-t-il une nouvelle version de Florilège ?', 'Y a-t-il une nouvelle application ?',
  'Est-ce qu\'il y a une nouvelle version ?', 'Il y a une nouvelle version ?', 'Est-ce que j\'ai la dernière version ?', 'As-tu la dernière version ?', 'Tu as la bonne version ?',
  'Est-ce que tu as la version la plus récente ?', 'Y a-t-il une version plus récente ?', 'Télécharge la nouvelle version', 'Télécharge l\'application', 'Est-ce que tu es à jour ?', 'es-tu bien à jour',
  'Mets-toi à jour', 'Mets à jour l\'application', 'Y a-t-il une mise à jour ?', 'Flora, vérifie s\'il y a une nouvelle version stp', 'Quelle version as-tu ?', 'Est-ce que l\'application est à jour ?', 'Nouvelle version ?'];
const NON = ['', 'Quelle est la dernière version de Python ?', 'J\'ai écrit une nouvelle version de mon texte', 'Mets à jour la carte', 'Quel jour est-il ?', 'Quoi de nouveau aujourd\'hui ?', 'Est-ce que je suis bien ?',
  'La dernière conversation sur l\'application', 'Je veux une nouvelle note', 'Cherche une application de musique', 'Mon agenda est-il à jour ?', 'Résume la nouvelle version du contrat', 'Tu es là ?'];
for (const t of OUI) assert.ok(demande(t), 'à reconnaître : ' + t);
for (const t of NON) assert.ok(!demande(t), 'à laisser à l\'IA : ' + t);
console.log(`nouvelle-appli : ${OUI.length} phrases reconnues, ${NON.length} laissées à l'IA : ok`);
