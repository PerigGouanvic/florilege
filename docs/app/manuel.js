// Le manuel de Florilège (Perig, 9 déc. : « il est temps de faire un manuel
// d'utilisation »), premier dans les commandes de Flora.
//
// À quoi ça sert : savoir ce que Florilège sait faire, comment, et où en est
// chaque chose, pour avancer sans se fixer sur ce qui reste à parfaire. Chaque
// fonction a une couleur (vert : essayée, elle marche ; jaune : en partie ;
// orange : faite, pas encore essayée sur le téléphone ; rouge : en pause ou en
// panne) ; la toucher montre ses instructions.
//
// Le texte vit dans manuel.md (lisible aussi sur le dépôt) : « ## » un groupe,
// « ### 🟢 Titre » une fonction, puis ses instructions en Markdown. Il est relu
// à chaque ouverture ; la dernière copie lue sert hors ligne.

import { rendre } from './texte-riche.js?v=20261203-0400';

export const COULEURS = { '🟢': 'vert', '🟡': 'jaune', '🟠': 'orange', '🔴': 'rouge' };
export const SENS = {
  vert: 'essayé, ça marche', jaune: 'en partie, à reprendre', orange: 'fait, pas encore essayé', rouge: 'en pause ou en panne',
};

// Le texte du manuel → { titre, intro, sections: [{ titre, entrees: [{ couleur, titre, corps }] }] }.
export function lireManuel(md) {
  const m = { titre: '', intro: '', sections: [] };
  const intro = [];
  let sec = null, ent = null;
  // les commentaires (<!-- … -->) ne se lisent pas
  for (const l of String(md || '').replace(/\r\n?/g, '\n').replace(/<!--[\s\S]*?-->\n?/g, '').split('\n')) {
    let r;
    if (!m.titre && (r = /^#\s+(.+)$/.exec(l))) { m.titre = r[1].trim(); continue; }
    if ((r = /^##\s+(.+)$/.exec(l))) { sec = { titre: r[1].trim(), entrees: [] }; m.sections.push(sec); ent = null; continue; }
    if (sec && (r = /^###\s+(.+)$/.exec(l))) {
      // la couleur d'abord (le manuel), ou rien (le guide de Flora, guide.md : les mêmes titres)
      const [, tete, reste] = /^(\S+)\s*(.*)$/.exec(r[1].trim());
      ent = { couleur: COULEURS[tete] || null, titre: (COULEURS[tete] && reste ? reste : r[1]).trim(), corps: [] };
      sec.entrees.push(ent);
      continue;
    }
    if (ent) ent.corps.push(l);
    else if (!sec) intro.push(l);
  }
  m.intro = intro.join('\n').trim();
  for (const s of m.sections) for (const e of s.entrees) e.corps = e.corps.join('\n').trim();
  return m;
}

const CLE = 'florilege-manuel';
export async function texte() {
  try {
    const r = await fetch(new URL('manuel.md?r=' + Date.now().toString(36), import.meta.url));
    if (!r.ok) throw new Error(r.status);
    const t = await r.text();
    try { localStorage.setItem(CLE, t); } catch (_) { /* plein : tant pis pour la copie */ }
    return t;
  } catch (_) {
    return localStorage.getItem(CLE);   // hors ligne : la dernière copie lue
  }
}

const STYLE = `
#manuel-vue { position: fixed; inset: 0; z-index: 40; display: flex; flex-direction: column; background: rgba(18,20,27,0.97);
  color: #e8e6df; font: 15px/1.45 system-ui, sans-serif; }
#manuel-vue header { display: flex; align-items: center; gap: 8px; padding: 12px 14px 6px; }
#manuel-vue header h2 { flex: 1; margin: 0; font: 600 17px system-ui, sans-serif; color: #ffd678; }
#manuel-vue header button { width: 40px; height: 40px; border: 0; border-radius: 20px; background: rgba(255,255,255,0.06); color: #e8e6df; font-size: 20px; }
#manuel-vue .couleurs { display: flex; flex-wrap: wrap; gap: 6px; padding: 4px 14px 8px; }
#manuel-vue .couleurs button { display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px; border-radius: 14px;
  border: 1px solid rgba(232,230,223,0.18); background: none; color: #e8e6df; font: 500 12.5px system-ui, sans-serif; }
#manuel-vue .couleurs button.choisie { border-color: #ffd678; background: rgba(255,214,120,0.12); }
#manuel-vue .defile { flex: 1; overflow-y: auto; padding: 0 14px 40px; -webkit-overflow-scrolling: touch; }
#manuel-vue .intro { color: rgba(232,230,223,0.75); font-size: 13.5px; margin: 4px 0 6px; }
#manuel-vue h3 { margin: 16px 0 4px; font: 600 11px system-ui, sans-serif; letter-spacing: 0.06em; text-transform: uppercase; color: rgba(255,214,120,0.6); }
#manuel-vue ul.entrees { list-style: none; margin: 0; padding: 0; }
#manuel-vue li.entree { border-bottom: 1px solid rgba(232,230,223,0.08); }
#manuel-vue li.entree > button { display: flex; align-items: center; gap: 10px; width: 100%; padding: 11px 2px; border: 0; background: none;
  color: #e8e6df; font: 500 15px system-ui, sans-serif; text-align: left; }
#manuel-vue li.entree.ouverte > button { color: #ffd678; }
#manuel-vue .point { flex: none; width: 12px; height: 12px; border-radius: 6px; background: #777; }
#manuel-vue .vert .point, #manuel-vue .point.vert { background: #4caf6a; }
#manuel-vue .jaune .point, #manuel-vue .point.jaune { background: #e6c63c; }
#manuel-vue .orange .point, #manuel-vue .point.orange { background: #ef8a2e; }
#manuel-vue .rouge .point, #manuel-vue .point.rouge { background: #e0483e; }
#manuel-vue .corps { padding: 0 2px 12px 22px; font-size: 14.5px; }
#manuel-vue .corps em { color: rgba(232,230,223,0.65); }
#manuel-vue .absent { padding: 20px 0; color: rgba(232,230,223,0.7); }
`;

let el = null, dansHistorique = false;
function fermer(depuisRetour = false) {
  if (!el) return;
  el.remove(); el = null;
  if (dansHistorique && !depuisRetour) { dansHistorique = false; history.back(); }
  dansHistorique = false;
}
if (typeof window !== 'undefined') addEventListener('popstate', () => { if (el) fermer(true); });   // le retour du téléphone referme le manuel

export async function ouvrir() {
  if (el) return el;
  if (!document.getElementById('manuel-style')) {
    const st = document.createElement('style'); st.id = 'manuel-style'; st.textContent = STYLE; document.head.append(st);
  }
  el = document.createElement('div');
  el.id = 'manuel-vue';
  el.innerHTML = '<header><h2>Manuel</h2><button type="button" class="fermer" aria-label="Fermer le manuel">×</button></header>'
    + '<div class="couleurs"></div><div class="defile"><p class="absent">Lecture du manuel…</p></div>';
  // rien ne passe à l'espace dessous
  for (const ev of ['pointerdown', 'touchstart', 'touchmove', 'wheel', 'click'])
    el.addEventListener(ev, e => e.stopPropagation(), { passive: ev.startsWith('touch') || ev === 'wheel' });
  el.querySelector('.fermer').addEventListener('click', () => fermer());
  document.body.append(el);
  try { history.pushState({ manuel: 1 }, ''); dansHistorique = true; } catch (_) { /* rien */ }
  const ici = el;
  const md = await texte();
  if (el !== ici) return null;   // refermé pendant la lecture
  const defile = el.querySelector('.defile');
  if (!md) { defile.innerHTML = '<p class="absent">Le manuel n\'a pas pu être lu (hors ligne ?). Réessaie avec le réseau.</p>'; return el; }
  montrer(el, lireManuel(md));
  return el;
}

function montrer(racine, m) {
  racine.querySelector('h2').textContent = m.titre || 'Manuel';
  const defile = racine.querySelector('.defile');
  defile.replaceChildren();
  // l'introduction sans la liste des couleurs : les pastilles du haut la disent
  const intro = document.createElement('div'); intro.className = 'intro';
  rendre(intro, m.intro.split('\n').filter(l => !/^\s*-\s*[🟢🟡🟠🔴]/u.test(l)).join('\n'));
  defile.append(intro);
  const compte = { vert: 0, jaune: 0, orange: 0, rouge: 0 };
  for (const s of m.sections) {
    const sec = document.createElement('section');
    const h = document.createElement('h3'); h.textContent = s.titre;
    const ul = document.createElement('ul'); ul.className = 'entrees';
    for (const e of s.entrees) {
      if (e.couleur) compte[e.couleur]++;
      const li = document.createElement('li'); li.className = 'entree ' + (e.couleur || '');
      li.dataset.couleur = e.couleur || '';
      const b = document.createElement('button'); b.type = 'button';
      const p = document.createElement('span'); p.className = 'point';
      if (e.couleur) p.title = SENS[e.couleur];
      b.append(p, document.createTextNode(e.titre));
      const corps = document.createElement('div'); corps.className = 'corps'; corps.hidden = true;
      b.addEventListener('click', () => {
        if (corps.hidden && !corps.firstChild) rendre(corps, e.corps);
        corps.hidden = !corps.hidden;
        li.classList.toggle('ouverte', !corps.hidden);
      });
      li.append(b, corps); ul.append(li);
    }
    sec.append(h, ul); defile.append(sec);
  }
  // les couleurs : leur sens et leur nombre ; en toucher une ne garde qu'elle
  const couleurs = racine.querySelector('.couleurs');
  couleurs.replaceChildren();
  let choisie = null;
  for (const c of Object.keys(compte)) {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.couleur = c;
    const p = document.createElement('span'); p.className = 'point ' + c;
    b.append(p, document.createTextNode(`${SENS[c]} (${compte[c]})`));
    b.addEventListener('click', () => {
      choisie = choisie === c ? null : c;
      for (const x of couleurs.children) x.classList.toggle('choisie', x.dataset.couleur === choisie);
      for (const li of defile.querySelectorAll('li.entree')) li.hidden = !!choisie && li.dataset.couleur !== choisie;
      for (const sec of defile.querySelectorAll('section')) sec.hidden = ![...sec.querySelectorAll('li.entree')].some(li => !li.hidden);
    });
    couleurs.append(b);
  }
}
