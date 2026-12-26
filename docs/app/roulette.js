// La fenêtre à roulette : une conversation de près, en HTML vivant, posée sur
// sa carte et qui la suit dans l'espace (comme la page vivante, placerPage).
//
// À quoi ça sert : une conversation garde la ressemblance avec ce qu'elle est
// hors de Florilège, mais elle vit : son défilement tourne avec un ressort
// amorti, un rebond élastique, dans les deux sens, jusqu'au passage qui
// répond, surligné (inspiration de Perig, 3 déc. : « La fenêtre d'agent comme
// organisme » ; esquisse essais/fenetres-roulette).
//
// L'apparence (décidée avec Perig le 4 déc., esquisse essais/fenetres-
// ressemblance dans florilege-lab) : une reproduction évocatrice, harmonisée
// entre les fournisseurs. Même ossature pour tous (en-tête, question en bulle
// à droite, réponse en prose), au format et à la densité d'un écran de
// téléphone ; la signature du fournisseur est dans les couleurs de fond (page,
// bulles) et sa police ; son thème est celui où la personne l'utilise. Ce que
// Florilège ajoute (le coin plié, les surlignages) reste discret, par-dessus.
//
// Les renvois [n] du texte et les liens sont des portes vers l'extérieur
// (références, spicae dormantes) : la fenêtre les rend touchables ; ce qui se
// passe au toucher est l'affaire de florilege.js (la fiche).
//
// La fenêtre est bâtie à une taille fixe (LARGEUR × HAUTEUR, pixels CSS) puis
// mise à l'échelle de sa carte : le texte garde sa mise en page à toutes les
// distances. D'ordinaire elle ne prend pas les doigts : la carte lui passe les
// gestes, pour que pincer et naviguer restent possibles. En lecture (appui
// long), elle les prend : le texte se sélectionne comme ailleurs.

import { rendre } from './texte-riche.js?v=20261225-1803';

export const LARGEUR = 360, HAUTEUR = 640;
// l'écart entre les lignes : serré, pour plus de texte par fenêtre (Perig, 8 déc.,
// choisi sur aperçus parmi 1,6, 1,45, 1,35 et 1,25)
// la taille des lettres (Perig, 8 déc., 15 px plutôt que 16, choisi sur aperçus)
export const TAILLE = 15, INTERLIGNE = 1.25;
const TETE = 50;                              // hauteur de l'en-tête
const MAX_RICHE = 150000;                     // au-delà, le texte n'est plus mis en forme (très longues conversations)

// Les fournisseurs : fonds (page b, bulle u), encre t, pâle m, accent a, filet l,
// police, et le thème où la personne les utilise (Perplexity : clair, Perig,
// 4 déc. ; les autres à demander, clair en attendant).
export const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
export const FOURNISSEURS = {
  perplexity: { nom: 'Perplexity', signe: '✳', clair: { b: '#fcfcf9', u: '#f1f1ec', t: '#13343b', m: '#64645f', a: '#20808d', l: '#e5e5df' }, sombre: { b: '#191a1a', u: '#232525', t: '#e8e8e6', m: '#8d9191', a: '#20b8cd', l: '#2d2f2f' }, police: SANS, theme: 'clair' },
  chatgpt: { nom: 'ChatGPT', signe: '◎', clair: { b: '#ffffff', u: '#f4f4f4', t: '#0d0d0d', m: '#6b6b6b', a: '#0d0d0d', l: '#e5e5e5' }, sombre: { b: '#212121', u: '#303030', t: '#ececec', m: '#b4b4b4', a: '#ececec', l: '#3a3a3a' }, police: SANS, theme: 'clair' },
  deepseek: { nom: 'DeepSeek', signe: '◗', clair: { b: '#ffffff', u: '#eff6ff', t: '#262626', m: '#8b8b8b', a: '#4d6bfe', l: '#e8eaf0' }, sombre: { b: '#1f2023', u: '#2e3445', t: '#f3f4f8', m: '#9ca3af', a: '#6b85ff', l: '#34363c' }, police: SANS, theme: 'clair' },
  gemini: { nom: 'Gemini', signe: '✦', clair: { b: '#ffffff', u: '#e9eef6', t: '#1f1f1f', m: '#5f6368', a: '#4285f4', l: '#e1e3e1' }, sombre: { b: '#131314', u: '#333537', t: '#e3e3e3', m: '#9aa0a6', a: '#8ab4f8', l: '#2a2b2c' }, police: SANS, theme: 'clair' },
  claude: { nom: 'Claude', signe: '✺', clair: { b: '#faf9f5', u: '#f0eee6', t: '#141413', m: '#73726c', a: '#d97757', l: '#e3e0d4' }, sombre: { b: '#262624', u: '#141413', t: '#f5f4ee', m: '#a6a39a', a: '#d97757', l: '#3a3935' }, police: 'Georgia, "Source Serif 4", serif', theme: 'clair' },
  lechat: { nom: 'Le Chat', signe: '▚', clair: { b: '#ffffff', u: '#f4f4f5', t: '#1a1a1a', m: '#6e6e6e', a: '#fa500f', l: '#e7e7e9' }, sombre: { b: '#18181b', u: '#27272a', t: '#ededed', m: '#a1a1aa', a: '#ff7000', l: '#2f2f33' }, police: SANS, theme: 'clair' },
};
const AUTRE = { nom: 'Conversation', signe: '◌', clair: { b: '#fbfbf9', u: '#efefeb', t: '#1d2326', m: '#6a6f72', a: '#5a7f8c', l: '#e4e4df' }, police: SANS, theme: 'clair' };
export function fournisseur(source) {
  const k = String(source || '').toLowerCase().replace(/[^a-z]/g, '');
  return FOURNISSEURS[k] || FOURNISSEURS[Object.keys(FOURNISSEURS).find(n => k.includes(n))] || AUTRE;
}

const STYLE = `
.fenetre { position: fixed; z-index: 1; left: 0; top: 0; width: ${LARGEUR}px; height: ${HAUTEUR}px; transform-origin: 0 0;
  pointer-events: none; opacity: 0; transition: opacity 0.25s; }
.fenetre.visible { opacity: 1; }
/* les à-coups (mesures de Perig, 7 déc.) : la mise en page d'une fenêtre ne dérange pas les
   autres, et les tours hors de vue ne sont ni mis en page ni peints (le navigateur garde
   leur dernière hauteur) */
.fenetre { contain: layout style size; }
.fenetre .tour { content-visibility: auto; contain-intrinsic-size: auto 260px; }
.fenetre .ecran { position: absolute; inset: 0; border-radius: 16px; overflow: hidden; background: var(--b); color: var(--t);
  font: ${TAILLE}px/${INTERLIGNE} var(--police); box-shadow: 0 0 22px 4px rgba(255,214,120,0.30); }
.fenetre.lecture { pointer-events: auto; touch-action: none; }
.fenetre.lecture .ecran { box-shadow: 0 0 0 2px rgba(255,214,120,0.85), 0 0 26px 6px rgba(255,214,120,0.35); }
.fenetre.lecture .vue { -webkit-user-select: text; user-select: text; }
.fenetre .coin { position: absolute; right: 0; top: 0; width: 46px; height: 46px; z-index: 2;
  background: linear-gradient(to bottom left, color-mix(in srgb, var(--t) 6%, transparent) calc(50% - 1px),
    color-mix(in srgb, var(--t) 24%, transparent) calc(50% - 1px), color-mix(in srgb, var(--t) 24%, transparent) 50%, transparent 50%);
  clip-path: polygon(0 0, 100% 0, 100% 100%); }
.fenetre .tete { position: absolute; left: 0; right: 0; top: 0; height: ${TETE}px; padding: 0 14px; box-sizing: border-box;
  display: flex; align-items: center; gap: 9px; border-bottom: 1px solid var(--l); font: 600 14px/1.25 ${SANS}; padding-right: 40px; }
.fenetre .tete .signe { width: 22px; height: 22px; border-radius: 50%; background: var(--a); color: var(--b); flex: none;
  display: flex; align-items: center; justify-content: center; font-size: 12px; }
.fenetre .tete .titre { flex: 1; min-width: 0; font-weight: 500; color: var(--m); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fenetre .tete .titre b { color: var(--t); font-weight: 600; }
.fenetre .vue { position: absolute; left: 0; right: 0; top: ${TETE}px; bottom: 0; overflow: hidden; }
.fenetre .rou { position: absolute; left: 0; right: 0; top: 0; padding: 8px 16px 48px; }
.fenetre .tour { margin: 0 0 10px; border-radius: 8px; transition: background 0.4s, box-shadow 0.4s; }
.fenetre .tour.personne { background: var(--u); margin: 16px 0 14px auto; padding: 9px 14px; border-radius: 20px; width: fit-content; max-width: 84%; box-sizing: border-box; }
.fenetre .tour.ia { padding: 2px 0; }
.fenetre .tour.vise { background: rgba(255,214,120,0.55); box-shadow: 0 0 0 4px rgba(255,214,120,0.55); }
.fenetre .tour.appel { background: rgba(255,214,120,0.36); box-shadow: -6px 0 0 0 #c9962c; }
/* le relief (relief.js) : le tour garde seulement son trait d'or à gauche ; le passage
   teinté, les mots qui résonnent en or */
.fenetre .tour.relief.appel, .fenetre .tour.relief.vise { background: none; box-shadow: -6px 0 0 0 #c9962c; }
.fenetre mark { color: inherit; border-radius: 3px; -webkit-box-decoration-break: clone; box-decoration-break: clone; }
.fenetre mark.teinte { background: rgba(255,214,120,0.16); }
.fenetre mark.or { background: rgba(255,200,90,0.58); box-shadow: 0 0 0 1px rgba(201,150,44,0.35); }
.fenetre .tour p { margin: 0 0 0.75em; } .fenetre .tour p:last-child, .fenetre .tour ul:last-child, .fenetre .tour ol:last-child { margin-bottom: 0; }
.fenetre .tour h3, .fenetre .tour h4, .fenetre .tour h5 { font-size: 17px; font-weight: 600; line-height: 1.35; margin: 1em 0 0.35em; }
.fenetre .tour ul, .fenetre .tour ol { margin: 0 0 0.75em; padding-left: 1.25em; } .fenetre .tour li { margin: 0 0 0.3em; }
.fenetre .tour blockquote { margin: 0 0 0.75em; padding-left: 10px; border-left: 3px solid var(--l); color: var(--m); }
.fenetre .tour a { color: var(--a); text-decoration: underline; text-decoration-color: color-mix(in srgb, var(--a) 40%, transparent); text-underline-offset: 2px; }
.fenetre .tour img { max-width: 100%; }
.fenetre .tour pre, .fenetre .tour code { white-space: pre-wrap; font-size: 13px; }
.fenetre .tour.brut { white-space: pre-wrap; }
.fenetre .renvoi { display: inline-block; min-width: 16px; padding: 0 5px; margin: 0 1px; border-radius: 8px; background: var(--u);
  color: var(--m); font: 500 11px/17px ${SANS}; text-align: center; vertical-align: 2px; }
.fenetre .renvoi.touche { background: #ffd678; color: #3a2e0c; }
.fenetre .note { font: 13px/1.4 ${SANS}; color: var(--m); padding: 4px 0; }
`;
let styleMis = false;
function mettreStyle() {
  if (styleMis) return;
  const s = document.createElement('style'); s.textContent = STYLE; document.head.append(s); styleMis = true;
}

// Les renvois [1], [2][3] ou [1, 2] du texte rendu → des pastilles touchables.
const RE_RENVOI = /\[(\d{1,3}(?:\s*,\s*\d{1,3})*)\]/g, A_RENVOI = /\[\d{1,3}(?:\s*,\s*\d{1,3})*\]/;
function marquerRenvois(racine) {
  const marche = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
  const noeuds = [];
  for (let n; (n = marche.nextNode());) if (A_RENVOI.test(n.data) && !n.parentElement.closest('code, pre')) noeuds.push(n);
  for (const n of noeuds) {
    const frag = document.createDocumentFragment();
    let fin = 0;
    for (const m of n.data.matchAll(RE_RENVOI)) {
      if (m.index > fin) frag.append(n.data.slice(fin, m.index));
      for (const num of m[1].split(',')) {
        const s = document.createElement('span');
        s.className = 'renvoi'; s.dataset.n = num.trim(); s.textContent = num.trim();
        frag.append(s);
      }
      fin = m.index + m[0].length;
    }
    if (fin < n.data.length) frag.append(n.data.slice(fin));
    n.replaceWith(frag);
  }
}

// Le ressort de la roulette (par seconde) : peu amorti pour viser (rebond
// élastique), plus ferme aux bords.
const K_VISE = 34, C_VISE = 5.2, K_BORD = 90, C_BORD = 14, FROTTEMENT = 2.4;

// `toucher(px, py)` : ce que fait un toucher bref quand la fenêtre est en
// lecture et prend donc les doigts elle-même (florilege.js, toucherFenetre).
// Entourer de <mark class=…> le texte cherché, dans le rendu d'un tour (qui peut
// traverser plusieurs éléments : gras, liens, paragraphes). La comparaison ignore
// la casse, les accents, la ponctuation et les espaces : le passage cherché vient
// d'une copie nettoyée du Markdown (relief.js). Rend vrai si le texte est trouvé
// (au besoin par son début et sa fin).
const plat = c => c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const signifiant = c => /[\p{L}\p{N}]/u.test(c);
export function surligner(racine, cherche, classe) {
  const noeuds = [], carte = [];   // carte : pour chaque caractère signifiant, [n° de nœud, position]
  let texte = '';
  const marche = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
  for (let n = marche.nextNode(); n; n = marche.nextNode()) {
    const v = n.nodeValue;
    for (let i = 0; i < v.length; i++) {
      if (!signifiant(v[i])) continue;
      const p = plat(v[i]);
      for (const c of p) if (signifiant(c)) { texte += c; carte.push([noeuds.length, i]); }
    }
    noeuds.push(n);
  }
  const aiguille = [...plat(String(cherche || ''))].filter(signifiant).join('');
  if (aiguille.length < 2) return false;
  let a = texte.indexOf(aiguille), b = a + aiguille.length - 1;
  if (a < 0) {   // le début et la fin, séparément (un renvoi, un lien retiré au milieu)
    const L = Math.min(40, Math.floor(aiguille.length / 2));
    a = texte.indexOf(aiguille.slice(0, L));
    const f = a < 0 ? -1 : texte.indexOf(aiguille.slice(-L), a);
    if (a < 0 || f < 0 || f - a > aiguille.length * 1.6) return false;
    b = f + L - 1;
  }
  const [na, ia] = carte[a], [nb, ib] = carte[b];
  // de la fin vers le début, pour que les coupures ne déplacent pas les positions restantes
  for (let k = nb; k >= na; k--) {
    let n = noeuds[k];
    const debut = k === na ? ia : 0, fin = k === nb ? ib + 1 : n.nodeValue.length;
    if (fin <= debut || !n.nodeValue.slice(debut, fin).trim()) continue;
    if (fin < n.nodeValue.length) n.splitText(fin);
    if (debut > 0) n = n.splitText(debut);
    const m = document.createElement('mark'); m.className = classe;
    n.parentNode.insertBefore(m, n); m.append(n);
  }
  return true;
}

// le travail de mise en forme en attente, toutes fenêtres confondues, fait quand le
// navigateur est libre (requestIdleCallback, sinon un court délai)
const enAttente = new Set();
let planifie = false;
function planifier() {
  if (planifie || !enAttente.size) return;
  planifie = true;
  const suite = deadline => {
    planifie = false;
    let premier = true;
    for (const f of [...enAttente]) {
      if (!premier && deadline && deadline.timeRemaining() < 2) break;
      premier = false;
      if (!f()) enAttente.delete(f);
    }
    planifier();
  };
  if (typeof requestIdleCallback === 'function') requestIdleCallback(suite, { timeout: 400 });
  else setTimeout(suite, 50);
}

export function creerFenetre({ titre = '', sousTitre = '', adresse = '', source = '', toucher = () => {} } = {}) {
  mettreStyle();
  const four = fournisseur(source), pal = four[four.theme] || four.clair;
  const el = document.createElement('div');
  el.className = 'fenetre';
  // Rien autour de la fenêtre (Perig, 16 déc. au soir) : le signe de l'IA, à gauche de
  // l'en-tête, ouvre l'original ; le coin plié, en haut à droite, la retourne (comme les cartes)
  el.innerHTML = '<div class="ecran"><span class="coin" data-b="retourner" title="Retourner"></span><div class="tete"><span class="signe" data-b="ouvrir" title="Ouvrir l\'original"></span><span class="titre"><b></b> · <span></span></span></div><div class="vue"><div class="rou"></div></div></div>';
  for (const [k, v] of Object.entries(pal)) el.style.setProperty('--' + k, v);
  el.style.setProperty('--police', four.police);
  el.querySelector('.signe').textContent = four.signe;
  el.querySelector('.titre b').textContent = four.nom;
  el.querySelector('.titre span').textContent = titre;
  el.title = sousTitre;
  if (!adresse) delete el.querySelector('.signe').dataset.b;
  const rou = el.querySelector('.rou'), vueEl = el.querySelector('.vue');
  document.body.append(el);

  let tours = null, elTours = [], revise = false;
  let s = 0, v = 0, cible = null, main = null, vise = -1, echelle = 1, depuis = 0, visible = false, lecture = false;
  // le plus bas où l'on peut descendre ; la hauteur du texte est suivie sans forcer de mise
  // en page à chaque image (ResizeObserver, après la mise en page du navigateur)
  let hRou = 0, posee = '', tourne = '';
  if (typeof ResizeObserver === 'function') new ResizeObserver(e => { hRou = e[0].borderBoxSize?.[0]?.blockSize ?? rou.offsetHeight; }).observe(rou);
  const bas = () => Math.min(0, (HAUTEUR - TETE) - (hRou || rou.offsetHeight));

  // Mise en forme par morceaux (mesure de Perig, 7 déc. : 17 à 21 ms par fenêtre qui
  // arrive) : chaque tour est d'abord posé en texte brut ; le tour visé et ses voisins
  // sont mis en forme tout de suite, les autres quand le téléphone a un moment.
  // Hors de vue, un tour ne compte que pour sa hauteur réservée (content-visibility).
  let aFormer = [];   // indices des tours encore bruts qui seront mis en forme
  function former(k) {
    const d = elTours[k];
    if (!d || !d.aFormer) return;
    d.aFormer = false;
    d.classList.remove('brut', 'relief');
    rendre(d, tours[k][1]); marquerRenvois(d);
    const r = reliefs.get(k);
    if (r) poserRelief(k, r);
  }
  // un morceau du travail en attente, le plus près du tour visé d'abord ; faux s'il n'en reste plus
  function formerUnPeu(finir) {
    aFormer = aFormer.filter(k => elTours[k] && elTours[k].aFormer);
    if (!aFormer.length || !el.isConnected) { aFormer = []; return false; }
    const c = vise >= 0 ? vise : 0;
    aFormer.sort((a, b) => Math.abs(a - c) - Math.abs(b - c));
    const t0 = performance.now();
    while (aFormer.length && (finir || performance.now() - t0 < 3)) former(aFormer.shift());
    if (vise >= 0 && !main && cible !== null) revise = false;   // les hauteurs ont pu changer : viser à nouveau en arrivant
    return aFormer.length > 0;
  }
  function remplir(t, note = '') {
    tours = t || [];
    rou.replaceChildren(); elTours = []; aFormer = [];
    let riche = 0;
    tours.forEach(([role, md], k) => {
      const d = document.createElement('div');
      d.className = 'tour ' + (role === 'personne' ? 'personne' : 'ia');
      d.dataset.k = k;
      if (!md) d.style.display = 'none';
      else {
        d.classList.add('brut'); d.textContent = md;
        if (riche < MAX_RICHE) { riche += md.length; d.aFormer = true; aFormer.push(k); }
      }
      rou.append(d); elTours.push(d);
    });
    if (note) { const n = document.createElement('div'); n.className = 'note'; n.textContent = note; rou.append(n); }
    former(0); former(1);
    for (const [k, r] of reliefs) { former(k); poserRelief(k, r); }
    if (vise >= 0) { const k = vise; vise = -1; viser(k); }
    if (aFormer.length) enAttente.add(formerUnPeu), planifier();
  }

  // Tourner jusqu'au tour k (surligné à l'arrivée) ; -1 : plus de visée.
  function viser(k, { elan = true } = {}) {
    for (const d of elTours) d.classList.remove('vise');
    vise = k; revise = false;
    if (k < 0 || !elTours[k]) { cible = null; return; }
    former(k - 1); former(k); former(k + 1);
    const d = elTours[k], hv = HAUTEUR - TETE;
    // avec un relief : on vise les mots en or (sinon le passage teinté), pas le milieu du tour
    const m = d.querySelector('mark.or') || d.querySelector('mark.teinte');
    if (m) {
      const y = (m.getBoundingClientRect().top - rou.getBoundingClientRect().top) / (echelle || 1);
      const h = Math.min(m.getBoundingClientRect().height / (echelle || 1), hv * 0.6);
      cible = Math.max(bas(), Math.min(0, -(y - hv * 0.42 + h / 2)));
    } else
      cible = Math.max(bas(), Math.min(0, -(d.offsetTop - hv / 2 + Math.min(d.offsetHeight, hv * 0.8) / 2)));
    // la roulette prend son élan à rebours, puis tourne : dans un sens ou dans l'autre
    if (elan) v = -Math.sign(cible - s || 1) * Math.min(900, 200 + Math.abs(cible - s) * 0.6);
  }
  // Le relief d'un tour (relief.js) : { passage, mots } ; gardé, reposé si la fenêtre se remplit à nouveau.
  const reliefs = new Map();
  function marquerRelief(k, r) {
    if (!r) { effacerReliefs(); return; }
    if (reliefs.size) effacerReliefs();   // un seul relief à la fois dans une fenêtre
    reliefs.set(k, r);
    former(k);
    if (elTours[k]) { poserRelief(k, r); if (vise === k) viser(k, { elan: false }); }
  }
  // tout effacer : les marques déballées, les tours rendus à leur teinte d'avant
  function effacerReliefs() {
    reliefs.clear();
    for (const m of rou.querySelectorAll('mark.teinte, mark.or')) m.replaceWith(...m.childNodes);
    for (const d of elTours) { d.classList.remove('relief'); d.normalize(); }
  }
  function poserRelief(k, r) {
    const d = elTours[k];
    if (!d || d.classList.contains('relief')) return;
    if (!surligner(d, r.passage, 'teinte')) return;   // le passage introuvable dans le rendu : on garde le tour entier
    d.classList.add('relief');
    for (const m of r.mots || []) surligner(d, m, 'or');
  }

  function marquerAppel(k) {
    for (const d of elTours) d.classList.remove('appel');
    if (elTours[k]) elTours[k].classList.add('appel');
  }

  function pas(dt) {
    if (main) return;
    if (cible !== null) {
      v += (-K_VISE * (s - cible) - C_VISE * v) * dt; s += v * dt;
      if (vise >= 0 && !revise && Math.abs(s - cible) < 40) { revise = true; const k = vise; viser(k, { elan: false }); revise = true; }
      if (vise >= 0 && Math.abs(s - cible) < 4 && Math.abs(v) < 60 && !elTours[vise].classList.contains('vise')) elTours[vise].classList.add('vise');
    } else {
      const b = bas();
      if (s > 0 || s < b) { const bord = s > 0 ? 0 : b; v += (-K_BORD * (s - bord) - C_BORD * v) * dt; }
      else v *= Math.exp(-FROTTEMENT * dt);
      s += v * dt;
      if (Math.abs(v) < 2 && s <= 0 && s >= b) v = 0;
    }
    const tr = `translateY(${s.toFixed(1)}px)`;
    if (tr !== tourne) { tourne = tr; rou.style.transform = tr; }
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
    const tr = `translateY(${s.toFixed(1)}px)`;
    if (tr !== tourne) { tourne = tr; rou.style.transform = tr; }
  }
  function finGlisse() { if (main && performance.now() - main.t > 90) v = 0; main = null; }

  // En lecture, la fenêtre prend les doigts : un doigt la fait défiler, un
  // toucher bref passe à florilege.js, l'appui long sélectionne le texte (le
  // navigateur s'en charge, avec son menu : copier, partager, → Flora).
  const selectionEnCours = () => { const sel = getSelection(); return sel && !sel.isCollapsed && el.contains(sel.anchorNode); };
  let doigt = null;
  el.addEventListener('pointerdown', e => {
    if (!lecture) return;
    e.stopPropagation();
    doigt = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), bouge: 0 };
    if (!selectionEnCours()) debutGlisse(e.clientY);
  });
  el.addEventListener('pointermove', e => {
    if (!lecture || !doigt || e.pointerId !== doigt.id) return;
    doigt.bouge = Math.max(doigt.bouge, Math.hypot(e.clientX - doigt.x, e.clientY - doigt.y));
    if (selectionEnCours()) { main = null; return; }
    glisse(e.clientY);
  });
  const lever = e => {
    if (!lecture || !doigt || e.pointerId !== doigt.id) return;
    finGlisse();
    const bref = doigt.bouge < 10 && performance.now() - doigt.t < 350;
    doigt = null;
    if (bref && !selectionEnCours()) toucher(e.clientX, e.clientY);
  };
  el.addEventListener('pointerup', lever);
  el.addEventListener('pointercancel', e => { if (doigt && e.pointerId === doigt.id) { finGlisse(); doigt = null; } });

  // le tour sous le doigt, ou -1
  function tourSous(px, py) {
    const r = vueEl.getBoundingClientRect();
    if (px < r.left || px > r.right || py < r.top || py > r.bottom) return -1;
    for (const d of elTours) { const q = d.getBoundingClientRect(); if (q.height && py >= q.top && py <= q.bottom) return +d.dataset.k; }
    return -1;
  }
  // la porte sous le doigt : un renvoi [n] ({k, n, el}) ou un lien ({k, url, texte, el}), ou null
  function porteSous(px, py) {
    const r = vueEl.getBoundingClientRect();
    if (px < r.left || px > r.right || py < r.top || py > r.bottom) return null;
    const marge = 6 * Math.max(1, 1 / echelle);
    const pres = q => px >= q.left - marge && px <= q.right + marge && py >= q.top - marge && py <= q.bottom + marge;
    for (const d of elTours) {
      const q = d.getBoundingClientRect();
      if (!q.height || py < q.top - marge || py > q.bottom + marge) continue;
      for (const p of d.querySelectorAll('.renvoi, a[href]')) {
        for (const q2 of p.getClientRects()) {
          if (!pres(q2)) continue;
          const k = +d.dataset.k;
          return p.classList.contains('renvoi') ? { k, n: +p.dataset.n, el: p } : { k, url: p.href, texte: p.textContent, el: p };
        }
      }
    }
    return null;
  }
  // où est une porte dans la fenêtre, en pixels de la fenêtre (pour poser sa fiche à côté)
  function hauteurDe(p) {
    const q = p.el.getBoundingClientRect(), r = el.getBoundingClientRect();
    return (q.top + q.height / 2 - r.top) / echelle;
  }
  function marquerPorte(p) {
    for (const x of el.querySelectorAll('.renvoi.touche')) x.classList.remove('touche');
    if (p && p.el && p.el.classList.contains('renvoi')) p.el.classList.add('touche');
  }

  // l'en-tête sous le doigt (on y tire une sœur pour la déplacer)
  const teteEl = el.querySelector('.tete');
  function teteSous(px, py) {
    const q = teteEl.getBoundingClientRect(), marge = 6;
    return px >= q.left && px <= q.right && py >= q.top - marge && py <= q.bottom + marge;
  }
  // ce qui est sous le doigt : le coin plié (« retourner », le triangle seul), le signe de
  // l'IA (« ouvrir », un peu de marge : il est petit), ou ''
  function boutonSous(px, py) {
    const c = el.querySelector('.coin').getBoundingClientRect();
    if (px >= c.left && px <= c.right && py >= c.top && py <= c.bottom && px - c.left >= py - c.top) return 'retourner';
    const sg = el.querySelector('.signe[data-b]');
    if (sg) {
      const q = sg.getBoundingClientRect(), marge = 10;
      if (px >= q.left - marge && px <= q.right + marge && py >= q.top - marge && py <= q.bottom + marge) return 'ouvrir';
    }
    return '';
  }

  return {
    el, remplir, boutonSous, teteSous, adresse, viser, marquerAppel, marquerRelief, effacerReliefs, pas, debutGlisse, glisse, finGlisse, tourSous, porteSous, hauteurDe, marquerPorte,
    tours: () => tours,
    visee: () => vise,
    defilement: () => s,
    echelle: () => echelle,
    enLecture: () => lecture,
    lire(oui) {
      lecture = !!oui; el.classList.toggle('lecture', lecture);
      if (!lecture) { doigt = null; const sel = getSelection(); if (sel && el.contains(sel.anchorNode)) sel.removeAllRanges(); }
    },
    // poser sur le rectangle de la carte à l'écran ; montrer après un court instant
    placer(r, maintenant) {
      echelle = r.h / HAUTEUR;
      const tr = `translate(${r.x.toFixed(1)}px, ${r.y.toFixed(1)}px) scale(${echelle.toFixed(4)})`;
      if (tr !== posee) { posee = tr; el.style.transform = tr; }   // immobile : rien à réécrire
      if (!depuis) depuis = maintenant;
      if (!visible && maintenant - depuis > 0.12) { el.classList.add('visible'); visible = true; }
    },
    // la fenêtre (plus rien au-dessus)
    contient(px, py) {
      const r = el.getBoundingClientRect();
      return px >= r.left && px <= r.right && py >= r.top && py <= r.bottom;
    },
    detruire() { el.remove(); enAttente.delete(formerUnPeu); },
    // tout mettre en forme maintenant (essais)
    finirMiseEnForme() { formerUnPeu(true); enAttente.delete(formerUnPeu); },
  };
}
