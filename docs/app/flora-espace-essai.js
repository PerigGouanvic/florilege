// Essai de Flora dans l'espace, sans IA ni bulle (adresse : ?essai, ou ?essai=auto).
//
// Un petit panneau émet des actions par le bus du contrat, comme le ferait le
// harnais après accord, et montre dans la page ce qui revient. En attendant que
// la bulle sache lâcher et accrocher la pastille, l'essai le fait à sa place :
// glisser la pastille sur la carte la pose, la reprendre la lève.
// ?essai=auto déroule tout seul : poser, rassembler, disperser, voler, montrer,
// poser une fleur, puis vérifie qu'aucune place gardée n'a bougé.

import { emettre, ecouter } from './flora-contrat.js';

let carte, scene, etat, journal;
let numero = 0;
const attendre = ms => new Promise(r => setTimeout(r, ms));

function ecrire(txt) {
  journal.textContent = txt + '\n' + journal.textContent.split('\n').slice(0, 5).join('\n');
}

// une action par le bus, comme après l'accord de la personne
function agir(action, args = {}) {
  const id = 'essai-' + (++numero);
  return new Promise(r => {
    const fin = ecouter('flora:fait', d => {
      if (d.id !== id) return;
      fin();
      ecrire(`${action} : ${d.ok ? 'fait' : 'refusé'}${d.message ? ' (' + d.message + ')' : ''}`);
      r(d);
    });
    emettre('flora:executer', { id, action, args });
  });
}

// quelques spicae réparties sur toute la vie, de la plus ancienne à la plus récente
function reparties(n) {
  const S = carte.S().filter(s => !s.ecrit).slice().sort((a, b) => a.t - b.t);
  const r = [];
  for (let k = 0; k < n && S.length; k++) r.push(S[Math.round(k * (S.length - 1) / Math.max(1, n - 1))].lien);
  return [...new Set(r)];
}
// photographie des places : celles qu'on garde (Y par l'heure, X, Z) et le téléphone
const cles = ['florilege-epreuve-profondeur-v1', 'florilege-largeur-v1', 'florilege-ecrits-v1'];
function photographier() {
  const places = carte.S().map(s => `${s.lien}|${s.x.toFixed(5)}|${s.y.toFixed(5)}|${s.z.toFixed(5)}|${s.echelle.toFixed(5)}`).join('\n');
  const tel = cles.map(k => localStorage.getItem(k)).join('\n');
  return { places, tel };
}
let avant = null;
function verifier() {
  if (!avant) { ecrire('vérifier : rassemble d\'abord'); return null; }
  const apres = photographier();
  const ok = apres.places === avant.places && apres.tel === avant.tel;
  ecrire(ok ? 'vérifié : aucune place gardée n\'a changé ✓' : 'ATTENTION : des places ont changé après disperser');
  return ok;
}
function mesure() {
  const r = etat().dernierRassemblement;
  if (r) ecrire(`${r.retour ? 'dispersion' : 'rassemblement'} de ${r.n} : ${Math.round(r.iS)} i/s, pire ${Math.round(r.pire)} ms`);
}

// lâcher la pastille, comme la bulle le fera
function lacherAu(px, py) {
  emettre('flora:lachee', { px, py });
}
function centreVisible() {
  const v = carte.visibles;
  let meilleur = -1, h = 0;
  for (let k = 0; k < v.n; k++) {
    const r = v.rects[k];
    const ecart = Math.hypot(r.x + r.w / 2 - innerWidth / 2, r.y + r.h / 2 - innerHeight / 2);
    if (r.h > 8 && r.h < innerHeight && (meilleur < 0 || ecart < h)) { meilleur = k; h = ecart; }
  }
  if (meilleur < 0) return { px: innerWidth / 2, py: innerHeight / 2 };
  const r = v.rects[meilleur];
  return { px: r.x + r.w / 2, py: r.y + r.h / 2 };
}

// la pastille de l'essai : lâchée, levée, accrochée (en attendant la bulle)
function pastilleEssai() {
  const p = document.getElementById('flora');
  if (!p) return;
  let depart = null;
  p.addEventListener('pointerdown', e => { depart = { x: e.clientX, y: e.clientY, bouge: false }; });
  p.addEventListener('pointermove', e => {
    if (!depart || depart.bouge) return;
    if (Math.hypot(e.clientX - depart.x, e.clientY - depart.y) > 8) { depart.bouge = true; emettre('flora:levee'); }
  });
  p.addEventListener('pointerup', () => {
    if (depart && depart.bouge) {
      const r = p.getBoundingClientRect();
      lacherAu(r.left + r.width / 2, r.top + r.height / 2);
    }
    depart = null;
  });
  ecouter('flora:suivre', ({ px, py, visible }) => {
    p.style.left = (px - 29) + 'px'; p.style.top = (py - 29) + 'px';
    p.style.opacity = visible ? '' : '0.35';
  });
  ecouter('flora:decrocher', () => {
    try { const pos = JSON.parse(localStorage.getItem('florilege-flora-pos')); if (pos) { p.style.left = pos.x + 'px'; p.style.top = pos.y + 'px'; } } catch (_) { /* rien */ }
    p.style.opacity = '';
  });
  ecouter('flora:posee', ({ cible }) => {
    const d = cible.type === 'spica' ? scene.spica(cible.id) : null;
    ecrire(d ? `posée sur : ${d.type} · ${new Date(d.t).toLocaleString('fr-CA')} · ${d.titre || '(sans titre)'}`
      : `posée sur un lieu : ${new Date(cible.t).toLocaleString('fr-CA')}`);
  });
}

let promenade = null;
async function promener() {
  const ids = rassemblees.length ? rassemblees : scene.regard().visibles.slice(0, 6).map(v => v.id);
  if (!etat().posee) { const c = centreVisible(); lacherAu(c.px, c.py); await attendre(300); }
  const moi = promenade = {};
  for (const id of ids) {
    if (promenade !== moi) return;
    await agir('montrer', { ids: [id] });
    await attendre(1400);
  }
}

let rassemblees = [];
const BOUTONS = [
  ['Poser', () => { const c = centreVisible(); lacherAu(c.px, c.py); }],
  ['Rassembler 12', async () => { avant = avant || photographier(); rassemblees = reparties(12); await agir('rassembler', { ids: rassemblees }); mesure(); }],
  ['… 60', async () => { avant = avant || photographier(); rassemblees = reparties(60); await agir('rassembler', { ids: rassemblees }); mesure(); }],
  ['Disperser', async () => { promenade = null; await agir('disperser'); mesure(); rassemblees = []; verifier(); avant = null; }],
  ['Promenade', promener],
  ['Voler', () => { const ids = rassemblees.length ? rassemblees : reparties(30); return agir('voler', { id: ids[Math.floor(Math.random() * ids.length)] }); }],
  ['Cadrer', () => { const ts = carte.S().map(s => s.t).sort((a, b) => a - b); const fin = ts[ts.length - 1]; return agir('cadrer', { debut: fin - 7 * 86400e3, fin }); }],
  ['Montrer 3', () => agir('montrer', { ids: scene.regard().visibles.slice(0, 3).map(v => v.id) })],
  ['Fleur', () => {
    const p = etat().posee;
    const pres = p && p.type === 'spica' ? p.lien : undefined;
    return agir('poserFleur', { texte: 'Fleur d\'essai : ce que Flora a retenu de cet élément, en une phrase inventée.', pres });
  }],
  ['Regard', () => { const r = scene.regard(); ecrire(`regard : ${r.visibles.length} éléments, du ${new Date(r.debut).toLocaleString('fr-CA')} au ${new Date(r.fin).toLocaleString('fr-CA')}`); }],
];

function panneau() {
  const style = document.createElement('style');
  style.textContent = `
    #flora-espace-essai { position: fixed; left: 6px; right: 6px; top: 34px; z-index: 30; font: 12px system-ui, sans-serif;
      color: #e8e6df; pointer-events: none; }
    #flora-espace-essai .boutons { display: flex; flex-wrap: wrap; gap: 4px; pointer-events: auto; }
    #flora-espace-essai button { background: rgba(30,32,44,0.85); color: #ffd678; border: 1px solid rgba(255,214,120,0.4);
      border-radius: 12px; padding: 5px 9px; font: inherit; }
    #flora-espace-essai pre { margin: 4px 0 0; white-space: pre-wrap; background: rgba(13,15,20,0.7); padding: 4px 6px;
      border-radius: 6px; max-height: 7.5em; overflow: hidden; }`;
  document.head.append(style);
  const d = document.createElement('div'); d.id = 'flora-espace-essai';
  const b = document.createElement('div'); b.className = 'boutons';
  for (const [nom, f] of BOUTONS) {
    const x = document.createElement('button'); x.textContent = nom;
    x.addEventListener('click', e => { e.stopPropagation(); f(); });
    for (const ev of ['pointerdown', 'touchstart', 'wheel']) x.addEventListener(ev, e => e.stopPropagation(), { passive: true });
    b.append(x);
  }
  journal = document.createElement('pre');
  journal.textContent = 'Essai de Flora dans l\'espace : glisse la pastille sur la carte, ou touche un bouton.';
  d.append(b, journal);
  document.body.append(d);
}

async function auto() {
  const r = { erreurs: [] };
  const attendreCarte = async () => { for (let k = 0; k < 60 && !carte.N(); k++) await attendre(250); };
  await attendreCarte();
  await attendre(1200);
  // poser : d'abord s'approcher d'une spica, puis y lâcher la pastille
  await agir('voler', { id: reparties(5)[2] });
  await attendre(300);
  const c = centreVisible();
  let posee = null;
  const fin = ecouter('flora:posee', d => { posee = d.cible; });
  lacherAu(c.px, c.py);
  await attendre(700);
  fin();
  r.posee = posee;
  r.suivie = etat().suivie;
  r.regard = scene.regard().visibles.length;
  // rassembler, disperser, vérifier
  avant = photographier();
  const ids = reparties(12);
  r.rassembler = await agir('rassembler', { ids });
  r.ailleurs = etat().ailleurs;
  r.mesureRassembler = etat().dernierRassemblement;
  await agir('montrer', { ids: ids.slice(0, 3) });
  await attendre(600);
  r.disperser = await agir('disperser');
  r.mesureDisperser = etat().dernierRassemblement;
  r.verifie = verifier();
  avant = null;
  r.ailleursApres = etat().ailleurs;
  // voyages
  r.voler = await agir('voler', { id: ids[3] });
  r.cadrer = await agir('cadrer', { debut: Date.now() - 7 * 86400e3, fin: Date.now() });
  // une fleur née d'un butinage
  const n0 = carte.N();
  r.fleur = await agir('poserFleur', { texte: 'Fleur d\'essai, inventée.', pres: ids[5] });
  await attendre(400);
  r.nApresFleur = carte.N() - n0;
  const S = carte.S();
  const fl = S.find(s => s.flora && s.pres === ids[5]);
  const v = S.find(s => s.lien === ids[5]);
  r.fleurPlacee = !!(fl && v && Math.abs(fl.x - v.x) < 1e-6 && fl.y > v.y && fl.z > v.z);
  r.fleurDecrite = fl ? scene.spica(fl.lien) : null;
  r.chercher = scene.chercher('fleur essai inventee').length;
  r.fini = true;
  window.__essaiEspace.resultat = r;
  ecrire('essai automatique fini');
}

export function demarrer({ scene: sc, etat: et, carte: ca }) {
  scene = sc; etat = et; carte = ca;
  panneau();
  pastilleEssai();
  window.__essaiEspace = { agir, etat, scene, resultat: null };
  if (new URLSearchParams(location.search).get('essai') === 'auto') auto();
}
