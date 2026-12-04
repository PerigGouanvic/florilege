// La fenêtre à roulette : une conversation de près, en HTML vivant, posée sur
// sa carte et qui la suit dans l'espace (comme la page vivante, placerPage).
//
// À quoi ça sert : une conversation garde la ressemblance avec ce qu'elle est
// (un en-tête, les tours de la personne et de l'IA), mais elle vit : son
// défilement tourne avec un ressort amorti, un rebond élastique, dans les deux
// sens, jusqu'au passage qui répond, surligné (inspiration de Perig, 3 déc. :
// « La fenêtre d'agent comme organisme » ; esquisse essais/fenetres-roulette).
//
// La fenêtre est bâtie à une taille fixe (LARGEUR × HAUTEUR, pixels CSS) puis
// mise à l'échelle de sa carte : le texte garde sa mise en page à toutes les
// distances. Elle ne prend pas les doigts elle-même : la carte lui passe les
// gestes (glisser, toucher), pour que pincer et naviguer restent possibles.

import { rendre } from './texte-riche.js?v=20261203-0400';

export const LARGEUR = 360, HAUTEUR = 640;
const TETE = 64;                              // hauteur de l'en-tête
const MAX_RICHE = 150000;                     // au-delà, le texte n'est plus mis en forme (très longues conversations)

const STYLE = `
.fenetre { position: fixed; z-index: 1; left: 0; top: 0; width: ${LARGEUR}px; height: ${HAUTEUR}px; transform-origin: 0 0;
  background: #dfe9e6; color: #1e3430; border-radius: 14px; overflow: hidden; pointer-events: none;
  box-shadow: 0 0 22px 4px rgba(255,214,120,0.30); opacity: 0; transition: opacity 0.25s; font: 15px/1.45 Georgia, serif; }
.fenetre.visible { opacity: 1; }
.fenetre .tete { position: absolute; left: 0; right: 0; top: 0; height: ${TETE}px; padding: 9px 14px 0; box-sizing: border-box;
  border-bottom: 1px solid rgba(30,52,48,0.14); font-family: system-ui, sans-serif; }
.fenetre .tete .boutons { position: absolute; right: 8px; top: 8px; display: flex; gap: 6px; }
.fenetre .tete .boutons span { width: 30px; height: 30px; border-radius: 50%; background: rgba(30,52,48,0.1); display: flex; align-items: center; justify-content: center; font-size: 16px; color: #2f5f56; }
.fenetre .tete b { display: block; margin-right: 76px; font-size: 14px; line-height: 1.25; max-height: 2.5em; overflow: hidden; }
.fenetre .tete > span { display: block; font-size: 11px; color: rgba(30,52,48,0.6); margin-top: 3px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fenetre .vue { position: absolute; left: 0; right: 0; top: ${TETE}px; bottom: 0; overflow: hidden; }
.fenetre .rou { position: absolute; left: 0; right: 0; top: 0; padding: 10px 12px 40px; }
.fenetre .tour { padding: 7px 10px; margin: 0 0 9px; border-radius: 12px; transition: background 0.4s, box-shadow 0.4s; }
.fenetre .tour.personne { background: rgba(30,52,48,0.09); margin-left: 34px; font-family: system-ui, sans-serif; font-size: 14px; }
.fenetre .tour.ia { margin-right: 6px; }
.fenetre .tour.vise { background: rgba(255,214,120,0.55); box-shadow: 0 0 0 2px rgba(214,160,40,0.55); }
.fenetre .tour.appel { background: rgba(255,214,120,0.38); box-shadow: inset 3px 0 0 #c9962c; }
.fenetre .tour p { margin: 0 0 0.5em; } .fenetre .tour p:last-child { margin-bottom: 0; }
.fenetre .tour h3, .fenetre .tour h4, .fenetre .tour h5 { font: 600 14px/1.3 system-ui, sans-serif; margin: 0.7em 0 0.3em; }
.fenetre .tour ul, .fenetre .tour ol { margin: 0 0 0.5em; padding-left: 1.3em; }
.fenetre .tour a { color: #2a5d8f; } .fenetre .tour img { max-width: 100%; }
.fenetre .tour pre, .fenetre .tour code { white-space: pre-wrap; font-size: 12px; }
.fenetre .tour.brut { white-space: pre-wrap; }
.fenetre .note { font: 12px/1.4 system-ui, sans-serif; color: rgba(30,52,48,0.6); padding: 4px 10px; }
`;
let styleMis = false;
function mettreStyle() {
  if (styleMis) return;
  const s = document.createElement('style'); s.textContent = STYLE; document.head.append(s); styleMis = true;
}

// Le ressort de la roulette (par seconde) : peu amorti pour viser (rebond
// élastique), plus ferme aux bords.
const K_VISE = 34, C_VISE = 5.2, K_BORD = 90, C_BORD = 14, FROTTEMENT = 2.4;

export function creerFenetre({ titre = '', sousTitre = '', adresse = '' } = {}) {
  mettreStyle();
  const el = document.createElement('div');
  el.className = 'fenetre';
  el.innerHTML = '<div class="tete"><div class="boutons"><span data-b="retourner" title="Retourner">↩</span><span data-b="ouvrir" title="Ouvrir l\'original">↗</span></div><b></b><span></span></div><div class="vue"><div class="rou"></div></div>';
  el.querySelector('.tete b').textContent = titre;
  el.querySelector('.tete > span').textContent = sousTitre;
  if (!adresse) el.querySelector('[data-b="ouvrir"]').remove();
  const rou = el.querySelector('.rou');
  document.body.append(el);

  let tours = null, elTours = [];
  let s = 0, v = 0, cible = null, main = null, vise = -1, echelle = 1, depuis = 0, visible = false;
  const bas = () => Math.min(0, (HAUTEUR - TETE) - rou.offsetHeight);   // le plus bas où l'on peut descendre

  function remplir(t, note = '') {
    tours = t || [];
    rou.replaceChildren(); elTours = [];
    let riche = 0;
    tours.forEach(([role, md], k) => {
      const d = document.createElement('div');
      d.className = 'tour ' + (role === 'personne' ? 'personne' : 'ia');
      d.dataset.k = k;
      if (!md) d.style.display = 'none';
      else if (riche < MAX_RICHE) { rendre(d, md); riche += md.length; }
      else { d.classList.add('brut'); d.textContent = md; }
      rou.append(d); elTours.push(d);
    });
    if (note) { const n = document.createElement('div'); n.className = 'note'; n.textContent = note; rou.append(n); }
    if (vise >= 0) { const k = vise; vise = -1; viser(k); }
  }

  // Tourner jusqu'au tour k (surligné à l'arrivée) ; -1 : plus de visée.
  function viser(k, { elan = true } = {}) {
    for (const d of elTours) d.classList.remove('vise');
    vise = k;
    if (k < 0 || !elTours[k]) { cible = null; return; }
    const d = elTours[k], hv = HAUTEUR - TETE;
    cible = Math.max(bas(), Math.min(0, -(d.offsetTop - hv / 2 + Math.min(d.offsetHeight, hv * 0.8) / 2)));
    // la roulette prend son élan à rebours, puis tourne : dans un sens ou dans l'autre
    if (elan) v = -Math.sign(cible - s || 1) * Math.min(900, 200 + Math.abs(cible - s) * 0.6);
  }
  function marquerAppel(k) {
    for (const d of elTours) d.classList.remove('appel');
    if (elTours[k]) elTours[k].classList.add('appel');
  }

  function pas(dt) {
    if (main) return;
    if (cible !== null) {
      v += (-K_VISE * (s - cible) - C_VISE * v) * dt; s += v * dt;
      if (vise >= 0 && Math.abs(s - cible) < 4 && Math.abs(v) < 60 && !elTours[vise].classList.contains('vise')) elTours[vise].classList.add('vise');
    } else {
      const b = bas();
      if (s > 0 || s < b) { const bord = s > 0 ? 0 : b; v += (-K_BORD * (s - bord) - C_BORD * v) * dt; }
      else v *= Math.exp(-FROTTEMENT * dt);
      s += v * dt;
      if (Math.abs(v) < 2 && s <= 0 && s >= b) v = 0;
    }
    rou.style.transform = `translateY(${s.toFixed(1)}px)`;
  }

  // Les gestes, en pixels de l'écran (la fenêtre est à l'échelle `echelle`).
  function debutGlisse(y) { main = { y, t: performance.now() }; cible = null; v = 0; }
  function glisse(y) {
    if (!main) return;
    const t = performance.now(), d = (y - main.y) / echelle, b = bas();
    const hors = s > 0 || s < b;
    s += hors ? d * 0.35 : d;   // au-delà du bord, on tire un élastique
    v = v * 0.5 + d / Math.max(0.008, (t - main.t) / 1000) * 0.5;
    main.y = y; main.t = t;
    rou.style.transform = `translateY(${s.toFixed(1)}px)`;
  }
  function finGlisse() { if (main && performance.now() - main.t > 90) v = 0; main = null; }
  // le tour sous le doigt, ou -1
  function tourSous(px, py) {
    const r = el.querySelector('.vue').getBoundingClientRect();
    if (px < r.left || px > r.right || py < r.top || py > r.bottom) return -1;
    for (const d of elTours) { const q = d.getBoundingClientRect(); if (q.height && py >= q.top && py <= q.bottom) return +d.dataset.k; }
    return -1;
  }

  // le bouton de l'en-tête sous le doigt (« retourner », « ouvrir »), ou ''
  function boutonSous(px, py) {
    for (const b of el.querySelectorAll('.boutons span')) {
      const q = b.getBoundingClientRect(), marge = 8;
      if (px >= q.left - marge && px <= q.right + marge && py >= q.top - marge && py <= q.bottom + marge) return b.dataset.b;
    }
    return '';
  }

  return {
    el, remplir, boutonSous, adresse, viser, marquerAppel, pas, debutGlisse, glisse, finGlisse, tourSous,
    tours: () => tours,
    visee: () => vise,
    defilement: () => s,
    // poser sur le rectangle de la carte à l'écran ; montrer après un court instant
    placer(r, maintenant) {
      echelle = r.h / HAUTEUR;
      el.style.transform = `translate(${r.x.toFixed(1)}px, ${r.y.toFixed(1)}px) scale(${echelle.toFixed(4)})`;
      if (!depuis) depuis = maintenant;
      if (!visible && maintenant - depuis > 0.12) { el.classList.add('visible'); visible = true; }
    },
    contient(px, py) { const r = el.getBoundingClientRect(); return px >= r.left && px <= r.right && py >= r.top && py <= r.bottom; },
    detruire() { el.remove(); },
  };
}
