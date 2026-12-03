// Flora : une pastille-tête qui flotte au-dessus de la carte, et sa bulle,
// une conversation à la façon des « têtes » de Messenger (modèle : la pastille
// de poietic, ui/modules/flora-pastille.js). Un toucher ouvre la bulle collée à
// la tête, du côté où il y a le plus de place ; glisser déplace la pastille (sa
// place est retenue) ; un appui long fait le geste caché (montrer les mesures).
//
// La bulle : le fil de la conversation, la saisie en bas, et les commandes
// d'aujourd'hui repliées entre les deux. Un seul champ sert à deux choses,
// selon le commutateur à sa gauche : 💬 parler à Flora (émet 'flora:dire'),
// ✎ poser au présent (le champ devient papier ; c'est l'« Écrire » d'avant,
// branché dans florilege.js par les id « texte » et « poser »). La bulle reste
// petite ; on l'agrandit ou la réduit en tirant sa poignée.
//
// Flora ne parle aux autres parties que par le contrat (flora-contrat.js).
//
// La bulle seule (bulle.html, ouverte par la bulle Android, par-dessus les
// autres applications) n'a ni carte ni pastille : la conversation occupe tout ;
// ce qu'on y pose au présent est gardé avec les écrits, et la carte le prend
// quand on y revient. Le fil est le même des deux côtés.
// Florilège compte aussi ce qu'on touche dans la bulle, pour ranger plus tard
// les commandes selon l'usage (plan après les épreuves, lot 2).

import { emettre, ecouter } from './flora-contrat.js';

const CLE_POS = 'florilege-flora-pos';
const CLE_TOUCHES = 'florilege-flora-touches';
const CLE_HAUTEUR = 'florilege-flora-bulle-hauteur';
const CLE_FIL = 'florilege-flora-bulle-fil';   // ce que la bulle montre (le harnais garde sa propre mémoire)
const CLE_MODE = 'florilege-flora-bulle-mode';
const TAILLE = 58, MARGE = 8, ECART = 8, SEUIL_GLISSE = 8, APPUI_LONG = 550;
const HAUTEUR_DEFAUT = 300, HAUTEUR_COMMANDES = 460, HAUTEUR_MIN = 170, FIL_MAX = 200, ATTENTE_CERVEAU = 2500;

let pastille, bulle, fil, champ, boutonMode;
let mode = 'dire';           // 'dire' (💬) ou 'poser' (✎)
let messages = [];           // [{ id, de: 'flora'|'personne'|'fleur'|'note', texte, quand }]
let cerveauVu = false;       // un harnais a-t-il déjà répondu ?
let seule = false;           // bulle.html : la conversation sans la carte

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
const commandesOuvertes = () => !!bulle.querySelector('.flora-bulle-commandes')?.open;

// La bulle s'ouvre vers le centre, au-dessus ou en dessous de la tête,
// à la hauteur retenue, bornée par la place disponible.
function placerBulle() {
  if (seule) return;
  const p = pastille.getBoundingClientRect();
  const larg = Math.min(360, innerWidth - 2 * MARGE);
  const aDroite = p.left + p.width / 2 > innerWidth / 2;
  let x = aDroite ? p.right - larg : p.left;
  x = Math.min(Math.max(x, MARGE), innerWidth - larg - MARGE);
  const placeHaut = p.top - ECART - MARGE, placeBas = innerHeight - p.bottom - ECART - MARGE;
  const versBas = placeBas >= placeHaut;
  const place = versBas ? placeBas : placeHaut;
  // les commandes dépliées demandent de la place, sans changer la hauteur retenue
  const voulue = Math.max(lire(CLE_HAUTEUR, HAUTEUR_DEFAUT), HAUTEUR_MIN, commandesOuvertes() ? HAUTEUR_COMMANDES : 0);
  const haut = Math.min(voulue, place);
  const st = bulle.style;
  st.left = x + 'px'; st.width = larg + 'px'; st.height = haut + 'px'; st.maxHeight = '';
  if (versBas) { st.top = (p.bottom + ECART) + 'px'; st.bottom = 'auto'; }
  else { st.top = 'auto'; st.bottom = (innerHeight - p.top + ECART) + 'px'; }
  // la poignée est du côté opposé à la tête
  bulle.classList.toggle('vers-haut', !versBas);
}

export function ouvrir(oui = !ouverte()) {
  if (seule) { descendre(); return; }
  bulle.classList.toggle('visible', oui);
  pastille.classList.toggle('ouverte', oui);
  if (oui) { placerBulle(); descendre(); }
}

export const touches = () => lire(CLE_TOUCHES, {});

// ── Le fil ───────────────────────────────────────────────────────────────────
const heure = new Intl.DateTimeFormat('fr-CA', { hour: 'numeric', minute: '2-digit' });

function peindre(m) {
  const li = document.createElement('li');
  li.className = m.de;
  li.textContent = m.texte;
  if (m.quand) li.title = heure.format(m.quand);
  fil.querySelector('li.vide')?.remove();
  fil.append(li);
}
function peindreTout() {
  fil.innerHTML = '';
  if (!messages.length) {
    const li = document.createElement('li'); li.className = 'vide';
    li.textContent = 'Parle à Flora, ou touche ✎ pour poser ce qui te vient.';
    fil.append(li);
  }
  for (const m of messages) peindre(m);
}
const descendre = () => { fil.scrollTop = fil.scrollHeight; };

function ajouter(m) {
  m = { id: m.id || 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), quand: m.quand || Date.now(), ...m };
  messages.push(m);
  if (messages.length > FIL_MAX) messages = messages.slice(-FIL_MAX);
  ecrire(CLE_FIL, messages);
  peindre(m);
  descendre();
  return m;
}

// ── La saisie ────────────────────────────────────────────────────────────────
function changerMode(m) {
  mode = m;
  ecrire(CLE_MODE, m);
  bulle.classList.toggle('poser', m === 'poser');
  boutonMode.textContent = m === 'poser' ? '✎' : '💬';
  champ.placeholder = m === 'poser' ? 'Poser au présent…' : 'Dire à Flora…';
  champ.setAttribute('enterkeyhint', m === 'poser' ? 'enter' : 'send');
  document.getElementById('poser').textContent = m === 'poser' ? 'Poser' : '➤';
}
// le champ grandit avec le texte, jusqu'à un tiers de l'écran
function ajusterChamp() {
  bulle.classList.toggle('ecrit', champ.value.trim() !== '');
  champ.style.height = 'auto';
  champ.style.height = Math.min(champ.scrollHeight + 2, innerHeight * 0.3) + 'px';
}
function dire() {
  const texte = champ.value.trim();
  if (!texte) { champ.focus(); return; }
  ajouter({ de: 'personne', texte });
  champ.value = ''; ajusterChamp();
  emettre('flora:dire', { texte });
  // sans harnais, personne ne répond : le dire plutôt que laisser attendre
  if (!cerveauVu) setTimeout(() => {
    if (!cerveauVu) ajouter({ de: 'note', texte: 'Flora n\'a pas encore de cerveau dans cette version : ton message est gardé ici.' });
  }, ATTENTE_CERVEAU);
}

// La bulle seule pose elle-même, dans la même liste que la carte
// (florilege.js, CLE_ECRITS ; la carte la relit quand on y revient).
const CLE_ECRITS = 'florilege-ecrits-v1';
function poserSeule(texte) {
  let liste = [];
  try { liste = JSON.parse(localStorage.getItem(CLE_ECRITS)) || []; } catch (_) { /* rien */ }
  const t = Date.now();
  liste.push({ t, recu: t, texte });
  try { localStorage.setItem(CLE_ECRITS, JSON.stringify(liste)); return true; }
  catch (_) { ajouter({ de: 'note', texte: 'Impossible de le garder dans le téléphone.' }); return false; }
}

// Le fil a pu grandir ailleurs (la bulle seule et la carte le partagent).
function relireFil() {
  const l = lire(CLE_FIL, []);
  if (!Array.isArray(l) || JSON.stringify(l) === JSON.stringify(messages)) return;
  messages = l; peindreTout(); descendre();
}

function initSaisie() {
  // la saisie : 💬 dit à Flora ; ✎ laisse florilege.js poser le texte, après
  // l'avoir montré dans le fil comme une fleur
  boutonMode.addEventListener('click', () => { changerMode(mode === 'poser' ? 'dire' : 'poser'); champ.focus(); });
  document.getElementById('poser').addEventListener('click', e => {
    if (mode === 'dire') { e.stopImmediatePropagation(); dire(); return; }
    const texte = champ.value.trim();
    if (!texte) { champ.focus(); return; }
    if (seule) { if (poserSeule(texte)) { ajouter({ de: 'fleur', texte }); champ.value = ''; ajusterChamp(); } return; }
    ajouter({ de: 'fleur', texte });
    setTimeout(ajusterChamp, 0);
  }, true);
  champ.addEventListener('input', ajusterChamp);
  champ.addEventListener('keydown', e => {
    if (mode === 'dire' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); dire(); }
  });

  // ce que disent les autres parties
  ecouter('flora:message', m => {
    if (!m.systeme) cerveauVu = true;
    // la bulle montre déjà ce que la personne a écrit : pas de double
    if (m.de === 'personne') {
      const der = [...messages].reverse().find(x => x.de === 'personne');
      if (der && der.texte === m.texte) return;
    }
    ajouter({ id: m.id, de: m.de === 'personne' ? 'personne' : 'flora', texte: m.texte, quand: m.quand });
  });
  ecouter('flora:etat', () => { cerveauVu = true; });

}

// Ce que l'assistant du téléphone a vu à l'écran (Florilège choisi comme
// assistant, AssistantSession dans l'APK) : Flora le dit, et prépare l'adresse
// à poser au présent ; un toucher la plante dans la carte.
function recevoirEcran() {
  let o = null;
  try { o = JSON.parse(window.FloraBulle?.prendreEcran?.() || 'null'); } catch (_) { return; }
  if (!o) return;
  const quoi = o.titre ? `« ${o.titre} »` + (o.app ? ` dans ${o.app}` : '') : (o.app || 'une page');
  ajouter({ de: 'flora', texte: o.url ? `Tu regardais ${quoi}.\n${o.url}\nJe te l'ai préparée : touche Poser pour la planter.`
                                      : `Tu regardais ${quoi}, mais l'application ne m'a pas donné d'adresse.` });
  if (o.url) {
    changerMode('poser');
    champ.value = (o.titre ? o.titre + '\n' : '') + o.url;
    ajusterChamp();
  }
}

// ── La poignée : tirer pour agrandir ou réduire ──────────────────────────────
function brancherPoignee() {
  const poignee = bulle.querySelector('.flora-bulle-poignee');
  let d = null;
  poignee.addEventListener('pointerdown', e => {
    e.preventDefault();
    d = { y: e.clientY, h: bulle.getBoundingClientRect().height, haut: bulle.classList.contains('vers-haut') };
    poignee.setPointerCapture(e.pointerId);
  });
  poignee.addEventListener('pointermove', e => {
    if (!d) return;
    // bulle sous la tête : la poignée est en bas, tirer vers le bas agrandit ; l'inverse au-dessus
    const h = d.h + (d.haut ? d.y - e.clientY : e.clientY - d.y);
    ecrire(CLE_HAUTEUR, Math.max(HAUTEUR_MIN, Math.round(h)));
    placerBulle();
  });
  const fin = () => { d = null; descendre(); };
  poignee.addEventListener('pointerup', fin);
  poignee.addEventListener('pointercancel', fin);
}

export function initFlora({ appuiLong = () => {}, pied = '', seule: s = false } = {}) {
  seule = s;
  pastille = document.getElementById('flora');
  bulle = document.getElementById('bulle');
  fil = bulle.querySelector('.flora-bulle-fil');
  champ = document.getElementById('texte');
  boutonMode = document.getElementById('flora-bulle-mode');
  const elPied = bulle.querySelector('.pied');
  if (elPied) elPied.textContent = pied;

  messages = lire(CLE_FIL, []);
  if (!Array.isArray(messages)) messages = [];
  peindreTout();
  changerMode(lire(CLE_MODE, 'dire') === 'poser' ? 'poser' : 'dire');

  addEventListener('storage', e => { if (e.key === CLE_FIL) relireFil(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) relireFil(); });

  if (seule) {
    initSaisie(); bulle.classList.add('seule', 'visible');
    recevoirEcran();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) recevoirEcran(); });
    descendre(); return;
  }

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

  // ce qu'on touche dans la bulle : compté ; une commande referme la bulle
  bulle.addEventListener('click', e => {
    const b = e.target.closest('button, a');
    if (!b || !b.id) return;
    const t = touches(); t[b.id] = (t[b.id] || 0) + 1; ecrire(CLE_TOUCHES, t);
    if (b.closest('.flora-bulle-commandes')) setTimeout(() => ouvrir(false), 120);
  }, true);
  bulle.querySelector('select')?.addEventListener('change', e => {
    const t = touches(); t[e.target.id] = (t[e.target.id] || 0) + 1; ecrire(CLE_TOUCHES, t);
  });

  initSaisie();

  brancherPoignee();
  bulle.querySelector('.flora-bulle-commandes').addEventListener('toggle', () => { if (ouverte()) { placerBulle(); descendre(); } });

  // toucher la carte referme la bulle
  document.getElementById('scene').addEventListener('pointerdown', () => { if (ouverte()) ouvrir(false); });
  addEventListener('resize', () => { const r = pastille.getBoundingClientRect(); placer(r.left, r.top); });

  // essais : ?flora-bulle-essai=1 charge une fausse Flora qui répond
  if (new URLSearchParams(location.search).has('flora-bulle-essai'))
    import('./flora-bulle-essai.js').then(m => m.lancer());
}
