// Les jardins, à l'écran et sous les doigts (jardins.html). La logique est dans jardins.js.
//
// Glisser un jardin     il migre vers la gauche ou vers la droite, les autres font place ;
// deux doigts dessus    il grandit ou rapetisse, les autres se poussent, la vie change de largeur ;
// le toucher            + et − l'agrandissent aussi ; deux poignées dorées, en tirer une écrase le voisin ;
// toucher le vide       un jardin naît là ; répondre à Flora en fait naître aussi.
//
// Pendant un geste, l'échelle ne bouge pas : on voit les voisins se pousser, jusque hors de l'écran.
// Le doigt levé, la vue recule pour tout montrer, et le semis du fond recule avec elle : c'est ce
// qui distingue une vie qui s'élargit de jardins qu'on écrase.
import * as J from './jardins.js?v=2';

const params = new URLSearchParams(location.search);
const PREFIXE = params.get('visite') === '1' ? 'visite:' : '';   // l'espace inventé (visite-isolement.js)
const $ = (id) => document.getElementById(id);
const svg = $('horizon'), dit = $('dit'), choix = $('choix'), champ = $('texte');
const calme = matchMedia('(prefers-reduced-motion: reduce)');
const TEINTES = ['#86ad55', '#d97f92', '#9a8fe0', '#dcab4c', '#55aca2', '#cc83bb', '#76a3da', '#d0915f'];
const NS = 'http://www.w3.org/2000/svg';
const el = (parent, nom, attr = {}, texte) => {
  const e = document.createElementNS(NS, nom);
  for (const k in attr) e.setAttribute(k, attr[k]);
  if (texte) e.textContent = texte;
  parent.appendChild(e);
  return e;
};

// ── L'état ──
const stock = { lire: (k) => { try { return localStorage.getItem(PREFIXE + k); } catch (_) { return null; } } };
let etat = J.lire(stock.lire(J.CLE)), js = J.courants(etat);
let sel = null;                       // le jardin touché
let mode = { quoi: 'dire' };          // ce que la case attend : dire, naitre { rang }, nommer { id }
const avant = [];                     // pour Défaire, le temps que la page est ouverte
const nomDe = (id, l = js) => { const n = l.find((j) => j.id === id)?.nom; return n ? `« ${n} »` : 'Le jardin sans nom'; };

function sauver() {
  etat = J.garder(etat, js, Date.now());
  try { localStorage.setItem(PREFIXE + J.CLE, JSON.stringify(etat)); return true; }
  catch (_) { dire('Je n\'ai pas pu le garder dans le téléphone (plus de place ?).'); return false; }
}
// Un changement fini : il est gardé, et se défait.
function valider(depart) {
  avant.push(depart);
  if (avant.length > 60) avant.shift();
  $('defaire').hidden = false;
  separer();
  const garde = sauver();
  viser();
  return garde;
}

// ── Ce que dit Flora ──
const net = (s) => s.replace(/« /g, '«\u00a0').replace(/ »/g, '\u00a0»').replace(/ ([?!:;])/g, '\u00a0$1');
function dire(texte, boutons = []) {
  dit.textContent = net(texte);
  choix.replaceChildren(...boutons.map(([nom, faire, lu]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = nom; b.onclick = faire;
    if (lu) { b.setAttribute('aria-label', lu); b.className = 'signe'; }
    return b;
  }));
}
function attendre(m, texte = '') {
  mode = m;
  champ.value = texte;
  champ.placeholder = m.quoi === 'dire' ? 'Nommer un jardin' : 'Son nom';
  champ.setAttribute('aria-label', m.quoi === 'dire' ? 'Les régions de ta vie' : 'Le nom du jardin');
  ajusterChamp();
}
const ajusterChamp = () => { champ.style.height = 'auto'; champ.style.height = champ.scrollHeight + 2 + 'px'; };

// Un geste s'apprend quand le précédent a servi.
const conseil = () => (!js.length ? ''
  : !etat.appris.ampleur ? 'Touche un jardin pour l\'agrandir ou le rapetisser. Glisse-le pour le déplacer.'
  : !etat.appris.glisse && js.length > 1 ? 'Glisse un jardin pour le déplacer, comme tu le sens.'
  : !etat.appris.bord && js.length > 1 ? 'Pour qu\'un jardin prenne la place d\'un autre, touche-le, puis tire une de ses poignées dorées.' : '');
const apprendre = (quoi) => { etat = { ...etat, appris: { ...etat.appris, [quoi]: 1 } }; };
const suite = (texte, boutons) => dire([texte, conseil()].filter(Boolean).join(' '), boutons);

function accueil() {
  attendre({ quoi: 'dire' });
  if (js.length) { suite('Voici tes jardins.'); return; }
  let themes = [];
  try { themes = (JSON.parse(stock.lire('florilege-aires-v1'))?.phrases || []).at(-1)?.themes || []; } catch (_) { /* pas de phrase */ }
  dire('Quelles sont les grandes régions de ta vie ? Quelques‑unes suffisent. Tu peux aussi toucher l\'horizon, là où tu en sens une.',
    themes.length > 1 ? [['Partir de ma phrase', () => {
      const d = js; js = J.depuisPhrase(themes);
      valider(d); suite('Tes thèmes, dans l\'ordre de ta phrase, tous de la même taille.'); attendre({ quoi: 'dire' });
    }]] : []);
}
function choisir(id) {
  sel = id;
  attendre({ quoi: 'dire' });
  if (id === null) { suite(''); if (!dit.textContent) dire('Touche un jardin, ou l\'horizon pour en faire naître un.'); viser(); return; }
  const k = js.findIndex((j) => j.id === id), g = js[k - 1], d = js[k + 1], e = (j) => `« ${j.nom || 'sans nom'} »`;
  const ou = g && d ? `entre ${e(g)} et ${e(d)}` : g ? `à la fin, après ${e(g)}` : d ? `au début, avant ${e(d)}` : 'seul pour l\'instant';
  dire(`${nomDe(id)}, ${ou}.`, boutonsDe(id));
  viser();
}
function boutonsDe(id) {
  const j = js.find((x) => x.id === id);
  // l'agrandir sans connaître le geste à deux doigts : la vie s'élargit, comme avec lui
  const taille = (f) => () => {
    const dep = js, l = js.find((x) => x.id === id).l;
    js = J.agrandir(js, id, l * f);
    if (js.find((x) => x.id === id).l === l) return;
    apprendre('ampleur');
    if (valider(dep)) dire(f > 1 ? `${nomDe(id)} prend de l'ampleur, la vie s'élargit.` : `${nomDe(id)} se retire un peu, la vie se resserre.`, boutonsDe(id));
  };
  return [
    ['+', taille(1.35), 'Agrandir'],
    ['−', taille(1 / 1.35), 'Rapetisser'],
    [j.nom ? 'Renommer' : 'Nommer', () => { attendre({ quoi: 'nommer', id }, j.nom); dire(j.nom ? `Quel nom à la place de « ${j.nom} » ?` : 'Comment s\'appelle-t-il ?', [['Annuler', () => choisir(id)]]); champ.focus(); }],
    ['Retirer', () => { const dep = js; js = J.retirer(js, id); const nom = nomDe(id, dep); sel = null; valider(dep); attendre({ quoi: 'dire' }); dire(`${nom} n'est plus là. Défaire le remet.`); }],
  ];
}
function toucherVide(x) {
  const rang = J.rangA(js, x);
  attendre({ quoi: 'naitre', rang });
  pousse = { x };
  dire('Un jardin ici ? Donne-lui un nom, ou laisse-le vide : une place gardée pour ce qui viendra.', [
    ['Laisser vide', () => faireNaitre([''], rang)], ['Annuler', () => { pousse = null; choisir(null); }]]);
  viser();
}
const enListe = (l) => l.map((j) => (j.nom ? `« ${j.nom} »` : 'la place vide')).join(', ');
function faireNaitre(noms, rang) {
  const dep = js, premiers = !js.length;
  pousse = null; sel = null;
  js = J.naitre(js, noms, rang);
  valider(dep);
  attendre({ quoi: 'dire' });
  suite(noms.length > 1 ? `${noms.length} jardins${premiers ? '' : ' de plus'}.` : noms[0] ? `${premiers ? 'Un premier jardin' : 'Un nouveau jardin'}, « ${noms[0]} ».` : 'Une place vide, gardée.');
}
function envoyer() {
  const t = champ.value.trim();
  if (!t) { champ.focus(); return; }
  if (mode.quoi === 'nommer') {
    const { id } = mode, dep = js;
    js = J.changer(js, id, { nom: t.replace(/\s+/g, ' ').slice(0, 60) });
    valider(dep); choisir(id); champ.blur();
    return;
  }
  if (mode.quoi === 'naitre') { faireNaitre([t.replace(/\s+/g, ' ').slice(0, 60)], mode.rang); champ.blur(); return; }
  const deja = new Set(js.map((j) => j.nom.toLowerCase())), dits = J.lireNoms(t), noms = dits.filter((n) => !deja.has(n.toLowerCase()));
  if (!noms.length) { dire(dits.length ? `${dits.join(', ')} : déjà là.` : 'Je n\'ai pas su lire de nom.'); champ.value = ''; return; }
  faireNaitre(noms); champ.blur();
}

// ── La vue ──
let L = 0, H = 0, sol = 0;            // la place à l'écran ; sol : la ligne de l'horizon
const cam = { x: 0, e: 60 }, but = { x: 0, e: 60 };   // le milieu regardé, et combien de points fait une largeur de 1
const vus = new Map();                // ce qu'on voit de chaque jardin, qui rejoint sa place : { x, l, y, o }
let pousse = null, geste = null, image = 0;
const ex = (x) => L / 2 + (x - cam.x) * cam.e, mx = (px) => cam.x + (px - L / 2) / cam.e;
const HAUT = 64;
const ey = (y) => HAUT + 34 + y * (sol - 48 - HAUT - 34), my = (py) => Math.max(0, Math.min(1, (py - HAUT - 34) / Math.max(1, sol - 48 - HAUT - 34)));

const defs = el(svg, 'defs');
TEINTES.forEach((t, i) => {
  const g = el(defs, 'radialGradient', { id: `t${i}`, cx: '45%', cy: '38%', r: '70%' });
  el(g, 'stop', { offset: 0, 'stop-color': t, 'stop-opacity': 0.72 });
  el(g, 'stop', { offset: 1, 'stop-color': t, 'stop-opacity': 0.24 });
  const b = el(defs, 'radialGradient', { id: `b${i}` });   // la brume autour, qui déborde sur les voisins
  for (const [o, a] of [[0, 0.34], [0.45, 0.2], [0.75, 0.07], [1, 0]]) el(b, 'stop', { offset: o, 'stop-color': t, 'stop-opacity': a });
});
const semis = el(svg, 'g', { fill: '#8b90a0' }), ligne = el(svg, 'line', { stroke: '#4a5060', 'stroke-width': 1 });
const brumes = el(svg, 'g'), couche = el(svg, 'g'), noms = el(svg, 'g'), bouture = el(svg, 'circle', { r: 17, fill: 'none', stroke: '#ffd678', 'stroke-width': 1.5, 'stroke-dasharray': '3 4' });
const poignees = ['gauche', 'droite'].map((cote) => {
  const g = el(svg, 'g', { style: 'pointer-events:none' });
  el(g, 'circle', { r: 13, fill: '#ffd678' });
  el(g, 'path', { d: cote === 'gauche' ? 'M3 -5L-3 0L3 5' : 'M-3 -5L3 0L-3 5', fill: 'none', stroke: '#1a1a2e', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  return { cote, g, x: 0, y: 0 };
});
let graine = 77;
const hasard = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
const grains = Array.from({ length: 150 }, () => ({ x: (hasard() - 0.5) * 70, y: hasard(), e: el(semis, 'circle', { r: 0.7 + hasard() * 0.8, opacity: 0.25 + hasard() * 0.35 }) }));

const peints = new Map();             // id → ses éléments
function elements(j) {
  let p = peints.get(j.id);
  if (!p) {
    p = { g: el(couche, 'g', { role: 'button', tabindex: 0 }), t: el(noms, 'g'), b: el(brumes, 'ellipse'), nom: null, f: hasard() * 6 };
    p.c = el(p.g, 'path', { class: 'corps' });
    p.g.addEventListener('keydown', (e) => clavier(e, j.id));
    peints.set(j.id, p);
  }
  if (p.nom !== j.nom) {
    p.nom = j.nom; p.lignes = couper(j.nom);
    p.t.replaceChildren();
    p.lignes.forEach((l, i) => el(p.t, 'text', { class: 'nom', y: 5 + (i - (p.lignes.length - 1) / 2) * 16 }, l));
    p.g.setAttribute('aria-label', j.nom || 'Jardin sans nom');
    p.large = Math.max(0, ...[...p.t.children].map((t) => t.getComputedTextLength()));
  }
  return p;
}
function couper(nom) {
  const lignes = [];
  for (const m of nom.split(' ').filter(Boolean)) {
    const d = lignes.length - 1;
    if (d >= 0 && (lignes[d] + ' ' + m).length <= 14) lignes[d] += ' ' + m; else lignes.push(m);
  }
  return lignes.length > 3 ? [...lignes.slice(0, 2), lignes[2] + '…'] : lignes;
}
const rayons = (l, e = cam.e) => { const rx = Math.max(4, l * e / 2); return [rx, Math.min((sol - HAUT) * 0.27, 18 + 0.55 * rx)]; };

// Les noms qui se recouvriraient s'écartent de haut en bas : la hauteur ne veut rien dire.
function separer() {
  const e = echelle(), pl = new Map(J.places(js).map((p) => [p.id, p])), h = Math.max(1, sol - 48 - HAUT - 34);
  const b = js.filter((j) => j.nom).map((j) => { const p = elements(j); return { id: j.id, x: pl.get(j.id).x * e, y: j.y * h, w: p.large / 2 + 5, h: p.lignes.length * 8 + 3 }; });
  for (const q of b) q.x = Math.max(-L / 2 + q.w, Math.min(L / 2 - q.w, q.x));
  for (let t = 0; t < 240; t++) {
    let bouge = false;
    for (let i = 0; i < b.length; i++) for (let k = i + 1; k < b.length; k++) {
      const u = b[i], v = b[k], dy = v.y - u.y, manque = u.h + v.h - Math.abs(dy);
      if (Math.abs(u.x - v.x) >= u.w + v.w || manque <= 0) continue;
      const s = (dy || (i % 2 ? 1 : -1)) > 0 ? 1 : -1;
      u.y -= s * (manque / 2 + 0.5); v.y += s * (manque / 2 + 0.5); bouge = true;
    }
    for (const q of b) q.y = Math.max(0, Math.min(h, q.y));
    if (!bouge) break;
  }
  const ou = new Map(b.map((q) => [q.id, q.y / h]));
  js = js.map((j) => (ou.has(j.id) && Math.abs(ou.get(j.id) - j.y) > 0.004 ? { ...j, y: ou.get(j.id) } : j));
}
const echelle = () => (L - 28) / Math.max(J.HORIZON, J.largeur(js));
// Le doigt levé : la vue recule (ou s'approche) pour montrer toute la vie.
function viser() { if (!geste) { but.x = 0; but.e = echelle(); } animer(); }
function animer() { if (!image) image = requestAnimationFrame(peindre); }

function peindre() {
  image = 0;
  let bouge = false;
  const vers = (o, k, v, p, seuil) => {
    if (calme.matches || Math.abs(v - o[k]) < seuil) o[k] = v; else { o[k] += (v - o[k]) * p; bouge = true; }
  };
  if (!geste) { vers(cam, 'x', but.x, 0.12, 0.002); vers(cam, 'e', but.e, 0.12, 0.05); }
  const pl = J.places(js), vivants = new Set();
  js.forEach((j, i) => {
    vivants.add(j.id);
    let v = vus.get(j.id);
    if (!v) vus.set(j.id, v = { x: pl[i].x, l: 0.05, y: j.y, o: 0 });
    const tenu = geste && geste.id === j.id;
    if (tenu && geste.quoi === 'glisser') { v.x = mx(geste.px + geste.dx); v.y = my(geste.py + geste.dy); v.l = j.l; }
    else if (geste && geste.id && geste.quoi !== 'glisser') { v.x = pl[i].x; v.l = j.l; }   // sous le doigt, tout suit aussitôt
    else { vers(v, 'x', pl[i].x, 0.2, 0.002); vers(v, 'l', j.l, 0.2, 0.002); vers(v, 'y', j.y, 0.2, 0.001); }
    vers(v, 'o', 1, 0.15, 0.01);
    const p = elements(j), [rx, ry] = rayons(v.l), x = ex(v.x), y = ey(v.y), pts = [];
    const ecrase = Math.max(0, Math.min(1, (0.8 - v.l) / 0.55));
    for (let a = 0; a < 40; a++) {
      const t = a / 40 * 2 * Math.PI, m = 1 + 0.055 * Math.sin(3 * t + p.f) + 0.035 * Math.sin(5 * t + 2 * p.f);
      pts.push([x + rx * m * Math.cos(t), y + ry * m * Math.sin(t)]);
    }
    p.c.setAttribute('d', courbe(pts));
    for (const [k, n] of [['cx', x], ['cy', y], ['rx', rx * 1.4 + 30], ['ry', ry * 1.4 + 18]]) p.b.setAttribute(k, n.toFixed(1));
    p.b.setAttribute('fill', `url(#b${j.c % TEINTES.length})`);
    p.b.setAttribute('opacity', (j.nom ? v.o : 0).toFixed(2));
    p.c.setAttribute('fill', `url(#t${j.c % TEINTES.length})`);
    p.c.setAttribute('fill-opacity', (j.nom ? 0.85 + 0.6 * ecrase : 0.3).toFixed(2));
    p.c.setAttribute('stroke', j.id === sel ? '#ffd678' : TEINTES[j.c % TEINTES.length]);
    p.c.setAttribute('stroke-width', j.id === sel ? 2 : 1.2);
    p.c.setAttribute('stroke-dasharray', j.nom ? 'none' : '4 5');
    p.g.setAttribute('opacity', v.o.toFixed(2)); p.t.setAttribute('opacity', v.o.toFixed(2));
    // un nom ne sort de l'écran qu'avec son jardin
    const b = p.large / 2 + 4, nx = x > -rx && x < L + rx ? Math.max(b, Math.min(L - b, x)) : x;
    p.t.setAttribute('transform', `translate(${nx.toFixed(1)} ${y.toFixed(1)})`);
    if (tenu) { couche.appendChild(p.g); noms.appendChild(p.t); }
  });
  for (const [id, p] of peints) if (!vivants.has(id)) { p.g.remove(); p.t.remove(); p.b.remove(); peints.delete(id); vus.delete(id); }

  const demi = Math.max(J.HORIZON, J.largeur(js)) / 2, g = Math.max(-999, ex(-demi)), d = Math.min(9999, ex(demi));
  ligne.setAttribute('x1', g); ligne.setAttribute('x2', d); ligne.setAttribute('y1', sol); ligne.setAttribute('y2', sol);
  for (const q of grains) { q.e.setAttribute('cx', ex(q.x).toFixed(1)); q.e.setAttribute('cy', (HAUT / 2 + q.y * (sol - HAUT / 2 - 8)).toFixed(1)); }
  bouture.style.display = pousse ? '' : 'none';
  if (pousse) { bouture.setAttribute('cx', ex(pousse.x)); bouture.setAttribute('cy', ey(0.5)); }
  const s = sel !== null && vus.get(sel), montre = s && js.length && !(geste && geste.quoi === 'glisser');
  for (const p of poignees) {
    p.g.style.display = montre ? '' : 'none';
    if (!montre) continue;
    const c = p.cote === 'gauche' ? -1 : 1;
    p.x = Math.max(16, Math.min(L - 16, ex(s.x + c * s.l / 2) + c * 16)); p.y = Math.min(sol - 14, ey(s.y) + 30);   // sous le nom, qui reste lisible
    p.g.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
  }
  if (bouge) animer();
}
function courbe(p) {
  const n = p.length, f = (v) => v.toFixed(1), mi = (a, b) => `${f((a[0] + b[0]) / 2)} ${f((a[1] + b[1]) / 2)}`;
  let d = `M${mi(p[n - 1], p[0])}`;
  for (let i = 0; i < n; i++) d += `Q${f(p[i][0])} ${f(p[i][1])} ${mi(p[i], p[(i + 1) % n])}`;
  return d + 'Z';
}

// ── Les doigts ──
const doigts = new Map();
const ici = (e) => { const r = svg.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
// Le jardin sous un point : dedans, ou à moins d'un demi-doigt d'un jardin trop mince.
function sous(p, marge = 1) {
  let mieux = null, note = marge;
  for (const j of js) {
    const v = vus.get(j.id);
    if (!v) continue;
    const [rx, ry] = rayons(v.l), large = peints.get(j.id)?.large || 0;
    const dedans = Math.hypot((p.x - ex(v.x)) / Math.max(rx, 20), (p.y - ey(v.y)) / Math.max(ry, 24));
    const nom = Math.abs(p.x - ex(v.x)) < large / 2 + 4 && Math.abs(p.y - ey(v.y)) < 20 ? 0.75 : 9;   // son nom aussi le tient
    const n = Math.min(dedans, nom);
    if (n < note) { note = n; mieux = j.id; }
  }
  return mieux;
}
const placeDe = (id) => J.places(js).find((p) => p.id === id);

svg.addEventListener('pointerdown', (e) => {
  if (doigts.size >= 2) return;
  if (document.activeElement === champ) champ.blur();
  const p = ici(e);
  doigts.set(e.pointerId, p);
  try { svg.setPointerCapture(e.pointerId); } catch (_) { /* rien */ }
  if (doigts.size === 2) { commencerAmpleur(); return; }
  const po = sel !== null && poignees.find((q) => Math.hypot(q.x - p.x, q.y - p.y) < 24);
  if (po) {
    const q = placeDe(sel), oppose = po.cote === 'gauche' ? 'd' : 'g';
    geste = { quoi: 'bord', id: sel, cote: po.cote, dep: js, x0: p.x, oppose, fixe: ex(q[oppose]) };
    return;
  }
  const id = sous(p);
  geste = { quoi: 'touche', id, dep: js, x0: p.x, y0: p.y, px: p.x, py: p.y };
});
function commencerAmpleur() {
  const [a, b] = [...doigts.values()], milieu = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const dep = geste ? geste.dep : js;
  js = dep;   // un glissé commencé par le premier doigt ne compte pas
  const id = sel !== null ? sel : sous(milieu, 3) ?? (geste && geste.id);
  if (id === null || id === undefined) { geste = { quoi: 'rien', id: null, dep }; return; }
  geste = { quoi: 'ampleur', id, dep, l0: js.find((j) => j.id === id).l, ecart: Math.max(24, Math.hypot(a.x - b.x, a.y - b.y)), fixe: ex(placeDe(id).x) };
}
svg.addEventListener('pointermove', (e) => {
  if (!doigts.has(e.pointerId) || !geste) return;
  const p = ici(e);
  doigts.set(e.pointerId, p);
  if (geste.quoi === 'touche') {
    if (Math.hypot(p.x - geste.x0, p.y - geste.y0) < 7) return;
    if (geste.id === null) { geste.quoi = 'rien'; return; }
    const v = vus.get(geste.id);
    Object.assign(geste, { quoi: 'glisser', dx: ex(v.x) - geste.x0, dy: ey(v.y) - geste.y0 });
    pousse = null;
    if (sel !== geste.id) sel = null;
  }
  if (geste.quoi === 'glisser') {
    geste.px = p.x; geste.py = p.y;
    const x = mx(p.x + geste.dx), rang = J.places(js).filter((q) => q.id !== geste.id && q.x < x).length;
    js = J.changer(J.deplacer(js, geste.id, rang), geste.id, { y: my(p.y + geste.dy) });
  } else if (geste.quoi === 'ampleur' && doigts.size === 2) {
    const [a, b] = [...doigts.values()];
    js = J.agrandir(geste.dep, geste.id, geste.l0 * Math.hypot(a.x - b.x, a.y - b.y) / geste.ecart);
    cam.x = placeDe(geste.id).x - (geste.fixe - L / 2) / cam.e;   // il grandit sur place, les autres s'écartent
    dire(js.find((j) => j.id === geste.id).l >= geste.l0 ? `${nomDe(geste.id)} prend de l'ampleur, la vie s'élargit.` : `${nomDe(geste.id)} se retire un peu, la vie se resserre.`);
  } else if (geste.quoi === 'bord') {
    js = J.tirerBord(geste.dep, geste.id, geste.cote, (p.x - geste.x0) / cam.e * (geste.cote === 'gauche' ? -1 : 1));
    cam.x = placeDe(geste.id)[geste.oppose] - (geste.fixe - L / 2) / cam.e;
    const touches = geste.dep.filter((j) => j.id !== geste.id && js.find((k) => k.id === j.id).l !== j.l), nom = nomDe(geste.id);
    const gagne = js.find((j) => j.id === geste.id).l > geste.dep.find((j) => j.id === geste.id).l;
    if (js !== geste.dep) dire(touches.length ? (gagne ? `${nom} prend la place de ${enListe(touches)}.` : `${nom} laisse de la place à ${enListe(touches)}.`)
      : gagne ? `${nom} est au bout : la vie s'élargit.` : `${nom} est au bout : la vie se resserre.`);
  }
  animer();
});
function lever(e) {
  if (!doigts.delete(e.pointerId) || !geste) return;
  const g = geste;
  if (doigts.size) {   // un des deux doigts est levé : le geste est fini, l'autre ne fait plus rien
    if (g.quoi !== 'ampleur' && g.quoi !== 'rien') return;
    finir(g); geste = { quoi: 'rien', id: null, dep: js }; viserApres();
    return;
  }
  geste = null;
  if (e.type === 'pointercancel') { js = g.quoi === 'rien' ? js : g.dep; viser(); return; }
  finir(g);
}
const viserApres = () => { but.x = 0; but.e = echelle(); animer(); };
svg.addEventListener('pointerup', lever);
svg.addEventListener('pointercancel', lever);
function finir(g) {
  if (g.quoi === 'touche') {
    if (g.id !== null) { pousse = null; choisir(sel === g.id ? null : g.id); }
    else if (sel !== null || pousse) { pousse = null; choisir(null); }
    else toucherVide(mx(g.x0));
    return;
  }
  if (g.quoi === 'rien' || js === g.dep) { viser(); return; }
  const ordre = (l) => l.map((j) => j.id).join();
  if (g.quoi === 'glisser') {
    if (ordre(js) !== ordre(g.dep)) apprendre('glisse');
    attendre({ quoi: 'dire' });
    if (valider(g.dep)) {
      if (sel === g.id) choisir(g.id);
      else suite('');
    }
    return;
  }
  const l = js.find((j) => j.id === g.id).l, l0 = g.dep.find((j) => j.id === g.id).l;
  if (l === l0) { viser(); return; }
  apprendre(g.quoi);
  const mot = dit.textContent;
  if (valider(g.dep)) suite(mot, sel === g.id ? boutonsDe(sel) : []);
}

// Au clavier : les flèches le font migrer, + et - changent son ampleur.
function clavier(e, id) {
  const k = js.findIndex((j) => j.id === id), dep = js;
  if (e.key === 'Enter' || e.key === ' ') choisir(id);
  else if (e.key === 'ArrowLeft' && k > 0) js = J.deplacer(js, id, k - 1);
  else if (e.key === 'ArrowRight' && k < js.length - 1) js = J.deplacer(js, id, k + 1);
  else if (e.key === '+' || e.key === '-') js = J.agrandir(js, id, js[k].l * (e.key === '+' ? 1.2 : 1 / 1.2));
  else return;
  e.preventDefault();
  if (js !== dep) valider(dep);
}

// ── Le reste de la page ──
document.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); envoyer(); });
champ.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); envoyer(); } });
champ.addEventListener('input', ajusterChamp);
$('defaire').onclick = () => {
  if (!avant.length) return;
  js = avant.pop(); sel = null; pousse = null;
  sauver();
  $('defaire').hidden = !avant.length;
  if (js.length) { attendre({ quoi: 'dire' }); dire('C\'est défait.'); } else accueil();
  viser();
};
if (params.get('dedans') === '1' && parent !== window) {
  $('fermer').hidden = false;
  $('fermer').onclick = () => parent.postMessage('jardins:fermer', location.origin);
}
new ResizeObserver(() => {
  const r = svg.getBoundingClientRect(), premier = !L;
  L = r.width; H = r.height; sol = H - 12;
  svg.setAttribute('viewBox', `0 0 ${L} ${H}`);
  but.x = 0; but.e = echelle();
  if (premier) { cam.e = but.e; separer(); }
  animer();
}).observe(svg);
accueil();
// pour les essais : ce qu'on voit, en points de l'écran
window.__jardins = () => ({ js, sel, mode: mode.quoi, e: cam.e, repos: !image, geste: geste?.quoi || null, L, H, sol,
  vus: js.map((j) => { const v = vus.get(j.id), r = svg.getBoundingClientRect(), [rx, ry] = v ? rayons(v.l) : [0, 0]; return v && { id: j.id, nom: j.nom, x: ex(v.x) + r.left, y: ey(v.y) + r.top, rx, ry }; }),
  poignees: poignees.map((p) => ({ cote: p.cote, x: p.x, y: p.y, visible: p.g.style.display !== 'none' })) });
