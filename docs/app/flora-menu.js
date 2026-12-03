// Le menu des commandes, en deux temps, au même endroit :
//   ⋯     → les plus utilisées (d'après le compte des touches, gardé depuis le lot 2)
//   tout  → toutes les commandes, rangées par groupes
//   ×     → refermer
// L'ordre des plus utilisées est recalculé au plus une fois par semaine, pour que
// la main garde ses repères. Les commandes restent les mêmes éléments (florilege.js
// les branche par leur id) : on les déplace, on ne les copie pas.

const CLE = 'florilege-flora-frequentes';
const SEMAINE = 7 * 24 * 3600 * 1000;
const COMBIEN = 5;
const PAR_DEFAUT = ['tout', 'debout', 'cote', 'recharger', 'export'];

const lire = (cle, d) => { try { return JSON.parse(localStorage.getItem(cle)) ?? d; } catch (_) { return d; } };

export function initMenu(details, touches) {
  if (!details) return;
  const resume = details.querySelector('summary');
  const tuiles = [...details.querySelectorAll('section > button[id], section > a.bouton[id]')];
  tuiles.forEach(t => t.classList.add('flora-tuile'));
  const place = new Map(tuiles.map(t => [t, { parent: t.parentNode, suivant: t.nextSibling }]));

  const rangee = document.createElement('div');
  rangee.className = 'flora-frequents';
  resume.after(rangee);

  function frequentes() {
    const memo = lire(CLE, null);
    if (memo && Date.now() - memo.quand < SEMAINE && Array.isArray(memo.ids)) return memo.ids;
    const compte = touches() || {};
    const ids = tuiles.map(t => t.id).filter(id => compte[id]).sort((a, b) => compte[b] - compte[a]);
    for (const id of PAR_DEFAUT) if (ids.length < COMBIEN && !ids.includes(id)) ids.push(id);
    const choix = ids.slice(0, COMBIEN);
    try { localStorage.setItem(CLE, JSON.stringify({ ids: choix, quand: Date.now() })); } catch (_) { /* rien */ }
    return choix;
  }
  function rendre() {
    for (const [t, { parent, suivant }] of place) if (t.parentNode !== parent) parent.insertBefore(t, suivant?.parentNode === parent ? suivant : null);
  }
  function montrerFrequentes() {
    rendre();
    for (const id of frequentes()) { const t = tuiles.find(x => x.id === id); if (t) rangee.append(t); }
  }

  let etat = 'ferme';
  function aller(e) {
    etat = e;
    details.classList.toggle('frequents', e === 'frequents');
    details.open = e !== 'ferme';
    resume.textContent = { ferme: '⋯', frequents: 'tout', tout: '×' }[e];
    resume.setAttribute('aria-label', { ferme: 'Commandes', frequents: 'Toutes les commandes', tout: 'Refermer' }[e]);
    if (e === 'frequents') montrerFrequentes(); else rendre();
    details.dispatchEvent(new Event('toggle'));
  }
  resume.addEventListener('click', ev => {
    ev.preventDefault();
    aller({ ferme: 'frequents', frequents: 'tout', tout: 'ferme' }[etat]);
  });
  // la bulle refermée : le menu aussi
  new MutationObserver(() => { if (!document.getElementById('bulle')?.classList.contains('visible') && etat !== 'ferme') aller('ferme'); })
    .observe(document.getElementById('bulle'), { attributes: true, attributeFilter: ['class'] });
  aller('ferme');
}
