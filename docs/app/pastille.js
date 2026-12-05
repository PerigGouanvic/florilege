// La pastille de Flora par-dessus l'écran (Pastille.java, dans l'application) :
// Outils › Pastille la pose ou la retire. Première épreuve : elle ne lit rien
// de l'écran, elle grandit, rapetisse et devient un cadre.

import { emettre } from './flora-contrat.js';

const pont = window.Florilege;
const dire = texte => emettre('flora:message', { id: 'pastille-' + Date.now(), de: 'flora', texte, quand: Date.now(), systeme: true });

const MESSAGES = {
  permission: "Android t'ouvre « Afficher par-dessus les autres applis ». Active Florilège. Si l'interrupteur est grisé (paramètre restreint) : Réglages › Applications › Florilège › ⋮ en haut à droite › Autoriser les paramètres restreints, puis reviens l'activer. En revenant ici, je me pose.",
  lancee: "Me voici par-dessus l'écran. Quitte Florilège pour me voir. Glisse-moi pour me déplacer ; pince ou touche deux fois pour changer ma taille ; appui long pour devenir un cadre (essaie de faire défiler sous lui) ; un toucher ouvre notre fil, ou referme le cadre. Pour me retirer, glisse-moi sur le × en bas.",
  arretee: 'Je quitte le dessus de l\'écran. La bulle revient.',
};

export function initPastille() {
  const bouton = document.getElementById('pastille');
  if (!bouton) return;
  if (!pont?.pastille) { bouton.hidden = true; return; }
  const maj = () => { bouton.textContent = pont.pastilleActive() ? 'Retirer la pastille' : 'Pastille'; };
  maj();
  bouton.addEventListener('click', () => { dire(MESSAGES[pont.pastille()] || ''); setTimeout(maj, 300); });
  // l'application l'appelle au retour des réglages, la permission donnée
  window.florilegePastille = etat => { dire(MESSAGES[etat] || ''); setTimeout(maj, 300); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) maj(); });
}
