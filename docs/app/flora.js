// Flora, première forme : une pastille ronde qui flotte au-dessus de la carte,
// et sa bulle, où passent toutes les commandes (rien ne reste à l'écran).
// Modèle : la pastille de poietic (ui/modules/flora-pastille.js), à la façon
// des « têtes » de Messenger : un toucher ouvre la bulle collée à la tête, du
// côté où il y a le plus de place ; glisser déplace la pastille (sa place est
// retenue) ; un appui long fait le geste caché (ici : montrer les mesures).
//
// Florilège compte aussi ce qu'on touche dans la bulle, pour ranger plus tard
// les commandes selon l'usage (plan après les épreuves, lot 2).

const CLE_POS = 'florilege-flora-pos';
const CLE_TOUCHES = 'florilege-flora-touches';
const TAILLE = 54, MARGE = 8, ECART = 8, SEUIL_GLISSE = 8, APPUI_LONG = 550;

let pastille, bulle;

const lire = (cle, defaut) => { try { return JSON.parse(localStorage.getItem(cle)) ?? defaut; } catch (_) { return defaut; } };
const ecrire = (cle, v) => { try { localStorage.setItem(cle, JSON.stringify(v)); } catch (_) { /* rien */ } };

function borner(x, y) {
  return [Math.min(Math.max(x, MARGE), innerWidth - TAILLE - MARGE),
    Math.min(Math.max(y, MARGE), innerHeight - TAILLE - MARGE)];
}
function placer(x, y) {
  [x, y] = borner(x, y);
  pastille.style.left = x + 'px'; pastille.style.top = y + 'px';
  if (ouverte()) placerBulle();
}

const ouverte = () => bulle.classList.contains('visible');

// La bulle s'ouvre vers le centre, au-dessus ou en dessous de la tête.
function placerBulle() {
  const p = pastille.getBoundingClientRect();
  const larg = Math.min(360, innerWidth - 2 * MARGE);
  const aDroite = p.left + p.width / 2 > innerWidth / 2;
  let x = aDroite ? p.right - larg : p.left;
  x = Math.min(Math.max(x, MARGE), innerWidth - larg - MARGE);
  const placeHaut = p.top - ECART - MARGE, placeBas = innerHeight - p.bottom - ECART - MARGE;
  const st = bulle.style;
  st.left = x + 'px'; st.width = larg + 'px';
  if (placeBas >= placeHaut) { st.top = (p.bottom + ECART) + 'px'; st.bottom = 'auto'; st.maxHeight = placeBas + 'px'; }
  else { st.top = 'auto'; st.bottom = (innerHeight - p.top + ECART) + 'px'; st.maxHeight = placeHaut + 'px'; }
}

export function ouvrir(oui = !ouverte()) {
  bulle.classList.toggle('visible', oui);
  pastille.classList.toggle('ouverte', oui);
  if (oui) placerBulle();
}

export const touches = () => lire(CLE_TOUCHES, {});

export function initFlora({ appuiLong = () => {}, pied = '' } = {}) {
  pastille = document.getElementById('flora');
  bulle = document.getElementById('bulle');
  bulle.querySelector('.pied').textContent = pied;

  const pos = lire(CLE_POS, null);
  placer(...(pos && Number.isFinite(pos.x) ? [pos.x, pos.y] : [innerWidth - TAILLE - 14, innerHeight - TAILLE - 28]));

  let depart = null;
  pastille.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation();
    const r = pastille.getBoundingClientRect();
    depart = { px: e.clientX, py: e.clientY, x: r.left, y: r.top, glisse: false, long: false };
    depart.minuteur = setTimeout(() => {
      if (!depart || depart.glisse) return;
      depart.long = true;
      navigator.vibrate?.(30);
      appuiLong();
    }, APPUI_LONG);
    pastille.setPointerCapture(e.pointerId);
  });
  pastille.addEventListener('pointermove', e => {
    if (!depart || depart.long) return;
    const dx = e.clientX - depart.px, dy = e.clientY - depart.py;
    if (!depart.glisse && Math.hypot(dx, dy) < SEUIL_GLISSE) return;
    clearTimeout(depart.minuteur);
    depart.glisse = true;
    pastille.classList.add('portee');
    placer(depart.x + dx, depart.y + dy);
  });
  const fin = e => {
    if (!depart) return;
    clearTimeout(depart.minuteur);
    const { glisse, long } = depart;
    depart = null;
    pastille.classList.remove('portee');
    try { pastille.releasePointerCapture(e.pointerId); } catch (_) { /* rien */ }
    if (glisse) { const r = pastille.getBoundingClientRect(); ecrire(CLE_POS, { x: r.left, y: r.top }); }
    else if (!long && e.type === 'pointerup') ouvrir();
  };
  pastille.addEventListener('pointerup', fin);
  pastille.addEventListener('pointercancel', fin);
  // aucun geste de la pastille ou de la bulle ne passe à la carte
  for (const el of [pastille, bulle])
    for (const ev of ['pointerdown', 'touchstart', 'touchmove', 'wheel', 'click'])
      el.addEventListener(ev, e => e.stopPropagation(), { passive: ev.startsWith('touch') || ev === 'wheel' });

  // ce qu'on touche dans la bulle : compté, puis la bulle se referme
  // (sauf pour écrire, qui demande de rester)
  bulle.addEventListener('click', e => {
    const b = e.target.closest('button, a');
    if (!b || !b.id) return;
    const t = touches(); t[b.id] = (t[b.id] || 0) + 1; ecrire(CLE_TOUCHES, t);
    if (b.id !== 'poser') setTimeout(() => ouvrir(false), 120);
  }, true);
  bulle.querySelector('select')?.addEventListener('change', e => {
    const t = touches(); t[e.target.id] = (t[e.target.id] || 0) + 1; ecrire(CLE_TOUCHES, t);
  });

  // toucher la carte referme la bulle
  document.getElementById('scene').addEventListener('pointerdown', () => { if (ouverte()) ouvrir(false); });
  addEventListener('resize', () => { const r = pastille.getBoundingClientRect(); placer(r.left, r.top); });
}
