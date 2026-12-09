// Le menu des commandes, en deux temps, au même endroit (le bouton ne bouge
// pas : ⋯ puis tout, d'un double toucher) :
//   ⋯     → les dernières utilisées
//   tout  → toutes les commandes, rangées par groupes
//   ×     → refermer
// Les dernières utilisées sont mises à jour à chaque usage (Perig, 4 déc. :
// quand on refait plusieurs fois la même chose, la commande doit être là tout
// de suite). Les commandes restent les mêmes éléments (florilege.js les branche
// par leur id) : on les déplace, on ne les copie pas.

const CLE = 'florilege-flora-recentes';
const COMBIEN = 4;   // une seule ligne (Perig, 4 déc.)
const PAR_DEFAUT = ['vue-normale', 'tout', 'recharger', 'cote'];
const PREMIERE = 'manuel';   // le manuel, toujours en tête (Perig, 9 déc.), en plus des dernières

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

  const connues = new Set(tuiles.map(t => t.id));
  function frequentes() {
    const ids = (lire(CLE, []) || []).filter(id => connues.has(id) && id !== PREMIERE);
    for (const id of PAR_DEFAUT) if (ids.length < COMBIEN && !ids.includes(id) && connues.has(id)) ids.push(id);
    return ids.slice(0, COMBIEN);
  }
  // chaque usage remonte la commande en tête, aussitôt
  function utilisee(id) {
    if (!connues.has(id) || id === PREMIERE) return;
    const ids = [id, ...(lire(CLE, []) || []).filter(x => x !== id && connues.has(x))].slice(0, COMBIEN);
    try { localStorage.setItem(CLE, JSON.stringify(ids)); } catch (_) { /* rien */ }
  }
  details.addEventListener('click', e => { if (!e.isTrusted) return;   // les clics faits par le code (Vue normale) ne comptent pas
    const b = e.target.closest('button[id], a.bouton[id]'); if (b) utilisee(b.id); }, true);
  details.addEventListener('change', e => { if (e.isTrusted && e.target.id) utilisee(e.target.id); }, true);
  function rendre() {
    for (const [t, { parent, suivant }] of place) if (t.parentNode !== parent) parent.insertBefore(t, suivant?.parentNode === parent ? suivant : null);
  }
  function montrerFrequentes() {
    rendre();
    const premiere = tuiles.find(x => x.id === PREMIERE);
    if (premiere) rangee.append(premiere);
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
