// Une vue de Florilège par-dessus l'écran (bulle.html?pardessus=1) : après un
// lasso, Flora cherche ce qui résonne dans ta vie et montre la conversation
// dans sa fenêtre à roulette, qui tourne jusqu'au passage qui répond.
// Toucher hors de la fenêtre la referme (avant de refermer le fil).

import { ecouter, emettre, CLES } from './flora-contrat.js';
import { resonances } from './resonance.js?v=20261206-1200';
import * as conversations from './conversations.js?v=20261203-0500';
import * as corps from './corps.js?v=20261206-2300';
import { creerFenetre, LARGEUR, HAUTEUR, fournisseur } from './roulette.js?v=20261208-1500';

const dire = texte => emettre('flora:message', { id: 'resonance-' + Date.now() + Math.random(), de: 'flora', texte, quand: Date.now(), systeme: true });
const date = t => { try { return new Date(t).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (_) { return ''; } };

let fenetre = null, boucle = 0;

function fermer() {
  if (!fenetre) return;
  cancelAnimationFrame(boucle);
  fenetre.detruire();
  fenetre = null;
}
export const ouverte = () => !!fenetre;

function montrer(c, tour) {
  fermer();
  const f = creerFenetre({ titre: c.titre, source: c.source, adresse: c.adresse, sousTitre: date(c.t) });
  fenetre = f;
  f.el.style.zIndex = '40';   // au-dessus du fil (#bulle), dont les messages la cacheraient
  f.lire(true);   // elle prend les doigts : on la fait tourner
  const h = Math.min(innerHeight * 0.6, 520), echelle = h / HAUTEUR, l = LARGEUR * echelle;
  const r = { x: (innerWidth - l) / 2, y: 52 * echelle + 8, h };
  let avant = performance.now();
  const pas = t => {
    if (fenetre !== f) return;
    const dt = Math.min(0.05, (t - avant) / 1000); avant = t;
    try { f.placer(r, t / 1000); f.pas(dt); }
    catch (e) { dire('La fenêtre a trébuché : ' + (e && e.message || e)); fermer(); return; }
    boucle = requestAnimationFrame(pas);
  };
  boucle = requestAnimationFrame(pas);
  f.el.addEventListener('pointerdown', e => { f.debutGlisse(e.clientY); f.el.setPointerCapture(e.pointerId); });
  f.el.addEventListener('pointermove', e => { if (e.buttons) f.glisse(e.clientY); });
  f.el.addEventListener('pointerup', () => f.finGlisse());
  f.el.addEventListener('pointercancel', () => f.finGlisse());
  corps.lire(c.uuid).catch(() => null).then(tours => {
    if (fenetre !== f) return;
    if (tours) f.remplir(tours);
    else f.remplir([['personne', c.question || c.titre], ['ia', c.verso || '']], "Le corps entier de cette conversation n'est pas rangé dans le téléphone.");
    const k = tour >= 0 ? tour : 1;
    f.marquerAppel(k);
    f.viser(k);
  });
}

export function initResonance() {
  // toucher hors de la fenêtre : elle se referme, le fil reste
  document.addEventListener('click', e => {
    if (!fenetre || fenetre.contient(e.clientX, e.clientY)) return;
    fermer(); e.stopPropagation(); e.preventDefault();
  }, true);

  ecouter('flora:lasso', async ({ texte }) => {
    if (!texte || texte.length < 12) return;
    let cle = null;
    try { cle = localStorage.getItem(CLES.cleIA); } catch (_) { /* rien */ }
    emettre('flora:etat', { etat: 'reflechit' });
    try {
      await conversations.charger();
      const parUuid = new Map(conversations.spicae().map(c => [c.uuid, c]));
      const brut = await resonances(texte, { cle, max: 3 });
      const trouves = brut.filter(x => parUuid.has(x.uuid));
      // pour le relief dans l'espace qui parle (florilege.js, florilegeAller) : ce qu'on cherchait, et où
      try { localStorage.setItem('florilege-lasso-relief', JSON.stringify({ quand: Date.now(), q: Array.from(brut.q || []), resultats: trouves.map(x => ({ uuid: x.uuid, tour: x.tour, part: x.part })) })); } catch (_) { /* rien */ }
      if (!trouves.length) { dire("Rien dans tes conversations ne répond vraiment à ce passage."); return; }
      const tous = trouves.map(x => ({ ...x, c: parUuid.get(x.uuid) }));
      // dans l'application : chaque résultat devient une pastille ; la toucher fait parler l'espace
      if (window.FloraBulle?.resultats) {
        const court = t => { try { return new Date(t).toLocaleDateString('fr-CA', { month: 'short', year: '2-digit' }).replace('.', ''); } catch (_) { return ''; } };
        window.FloraBulle.resultats(JSON.stringify(tous.map(x => ({
          uuid: x.uuid, tour: x.tour, titre: x.c.titre, signe: fournisseur(x.c.source).signe || '•', date: court(x.c.t) }))));
        dire(`${tous.length > 1 ? `${tous.length} conversations résonnent` : 'Une conversation résonne'} : `
          + tous.map(x => `« ${x.c.titre} » (${date(x.c.t)})`).join(', ')
          + `. Touche ${tous.length > 1 ? 'leurs pastilles' : 'sa pastille'}, à côté de moi : l'espace te ${tous.length > 1 ? 'les' : 'la'} montrera.`);
        return;
      }
      const [a, ...autres] = tous;
      dire(`Ça résonne avec « ${a.c.titre} » (${date(a.c.t)}).` + (autres.length
        ? ` Aussi : ${autres.map(x => `« ${x.c.titre} »`).join(', ')}.` : ''));
      montrer(a.c, a.tour);
    } catch (e) {
      dire(e && e.message ? e.message : "Je n'ai pas pu chercher ce qui résonne.");
    } finally {
      emettre('flora:etat', { etat: 'repos' });
    }
  });
}
