// Une fausse Flora, pour essayer la bulle sans IA ni espace.
// On l'appelle en ajoutant ?flora-bulle-essai=1 à l'adresse de Florilège.
// Elle répond à ce qu'on lui dit en passant par le contrat, comme le fera le
// harnais ; window.__floraEssai permet aux tests d'émettre d'autres événements.

import { emettre, ecouter } from './flora-contrat.js';

const REPONSES = [
  t => `J'ai bien reçu : « ${t} ». Je ne suis qu'une Flora d'essai, je ne sais pas encore chercher ni proposer.`,
  () => 'Quand j\'aurai un cerveau, je pourrai te montrer ce qui s\'y rapporte dans ta carte.',
  () => 'Je t\'écoute. Essaie aussi ✎, à gauche du champ, pour poser un texte au présent.',
];

export function lancer() {
  let n = 0;
  emettre('flora:etat', { etat: 'repos' });
  ecouter('flora:dire', ({ texte }) => {
    emettre('flora:etat', { etat: 'reflechit' });
    setTimeout(() => {
      emettre('flora:message', { id: 'essai-' + Date.now(), de: 'flora', texte: REPONSES[n++ % REPONSES.length](texte), quand: Date.now() });
      emettre('flora:etat', { etat: 'repos' });
    }, 900);
  });
  window.__floraEssai = { emettre };
}
