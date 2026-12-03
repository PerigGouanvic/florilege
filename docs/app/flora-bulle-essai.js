// Une fausse Flora, pour essayer la bulle sans IA ni espace.
// On l'appelle en ajoutant ?flora-bulle-essai=1 à l'adresse de Florilège
// (ou de bulle.html). Elle répond à ce qu'on lui dit en passant par le
// contrat, comme le fera le harnais ; si l'on parle de « proposer », elle fait
// une proposition, et fait semblant de l'exécuter si on l'accepte.
// window.__floraEssai permet aux tests d'émettre d'autres événements.

import { emettre, ecouter } from './flora-contrat.js';

const REPONSES = [
  t => `J'ai bien reçu : « ${t} ». Je ne suis qu'une Flora d'essai, je ne sais pas encore chercher. Dis « propose » pour voir une proposition.`,
  () => 'Quand j\'aurai un cerveau, je pourrai te montrer ce qui s\'y rapporte dans ta carte.',
  () => 'Je t\'écoute. Essaie aussi ✎, à gauche du champ, pour poser un texte au présent.',
];

export function lancer() {
  let n = 0;
  const proposer = texte => {
    emettre('flora:proposition', { id: 'prop-' + Date.now(), action: 'poserFleur', args: { texte },
      resume: `Je pose une fleur maintenant : « ${texte} » ?` });
    emettre('flora:etat', { etat: 'propose' });
  };
  emettre('flora:etat', { etat: 'repos' });
  ecouter('flora:dire', ({ texte }) => {
    emettre('flora:etat', { etat: 'reflechit' });
    setTimeout(() => {
      if (/propos/i.test(texte)) proposer('Une fleur d\'essai');
      else {
        emettre('flora:message', { id: 'essai-' + Date.now(), de: 'flora', texte: REPONSES[n++ % REPONSES.length](texte), quand: Date.now() });
        emettre('flora:etat', { etat: 'repos' });
      }
    }, 900);
  });
  ecouter('flora:reponse', ({ id, choix, correction }) => {
    if (choix === 'accepte') {
      emettre('flora:etat', { etat: 'agit' });
      setTimeout(() => {
        emettre('flora:fait', { id, ok: true, message: 'La fleur est posée (pour de faux).' });
        emettre('flora:etat', { etat: 'repos' });
      }, 700);
    } else if (correction) {
      emettre('flora:etat', { etat: 'reflechit' });
      setTimeout(() => proposer(correction), 700);
    } else emettre('flora:etat', { etat: 'repos' });
  });
  window.__floraEssai = { emettre, ecouter };
}
