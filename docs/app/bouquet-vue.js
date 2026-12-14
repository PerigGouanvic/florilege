// La vue du bouquet, dans l'espace (Perig, 14 déc. : « on pourrait cliquer sur le compteur de bouquets
// pour voir ce qu'il y a dedans sans passer par le dialogue Flora »). Un signe à côté de la pastille,
// absent tant que le bouquet est vide, sans nombre : il grossit avec la quantité de fleurs. Le toucher
// ouvre la liste des fleurs dans l'ordre du temps (date, source, début du texte), avec ✕ pour en
// retirer une, Copier et Vider. Le signe sur la pastille par-dessus l'écran (Android) viendra après.

import { emettre, ecouter } from './flora-contrat.js';
import * as bouquet from './bouquet.js?v=20261214-1500';

// Un brin, trois fleurs, un bouquet, un gros bouquet : la taille et le dessin selon la quantité.
export function aspect(n) {
  if (n <= 0) return null;
  if (n === 1) return { signe: '🌷', taille: 20, nom: 'un brin' };
  if (n <= 4) return { signe: '🌷🌸🌷', taille: 16, nom: 'quelques fleurs' };
  if (n <= 12) return { signe: '💐', taille: 28, nom: 'un bouquet' };
  return { signe: '💐', taille: 40, nom: 'un gros bouquet' };
}

const court = (s, n) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

export function initBouquetVue(pastille) {
  let signe = null, panneau = null, ouvert = false;

  function creer() {
    signe = document.createElement('button');
    signe.type = 'button';
    signe.className = 'flora-bouquet-signe';
    signe.hidden = true;
    signe.addEventListener('click', e => { e.stopPropagation(); basculer(); });
    document.body.append(signe);
    panneau = document.createElement('div');
    panneau.className = 'flora-bouquet-vue';
    panneau.hidden = true;
    panneau.addEventListener('click', e => e.stopPropagation());
    document.body.append(panneau);
  }

  // à côté de la pastille, du côté où il y a de la place, en bas
  function suivre() {
    if (!signe || signe.hidden || !pastille) return;
    const p = pastille.getBoundingClientRect(), s = signe.getBoundingClientRect();
    const aDroite = p.left + p.width / 2 > innerWidth / 2;
    const x = aDroite ? p.left - s.width - 4 : p.right + 4;
    signe.style.left = Math.max(2, Math.min(innerWidth - s.width - 2, x)) + 'px';
    signe.style.top = Math.max(2, Math.min(innerHeight - s.height - 2, p.bottom - s.height)) + 'px';
    if (ouvert) placerPanneau();
  }
  function placerPanneau() {
    const p = pastille.getBoundingClientRect();
    const enBas = p.top + p.height / 2 > innerHeight / 2;   // la pastille en bas : le panneau au-dessus
    panneau.style.left = '10px'; panneau.style.right = '10px';
    if (enBas) { panneau.style.top = 'auto'; panneau.style.bottom = (innerHeight - p.top + 8) + 'px'; panneau.style.maxHeight = Math.max(140, p.top - 20) + 'px'; }
    else { panneau.style.bottom = 'auto'; panneau.style.top = (p.bottom + 8) + 'px'; panneau.style.maxHeight = Math.max(140, innerHeight - p.bottom - 20) + 'px'; }
  }

  function peindre() {
    if (!signe) creer();
    const b = bouquet.lire(), n = bouquet.taille(b), a = aspect(n);
    signe.hidden = !a;
    if (a) {
      signe.textContent = a.signe;
      signe.style.fontSize = a.taille + 'px';
      signe.setAttribute('aria-label', `Le bouquet : ${a.nom}`);
    }
    if (!n && ouvert) fermer();
    if (ouvert) peindrePanneau(b);
    suivre();
  }

  function peindrePanneau(b) {
    panneau.replaceChildren();
    const tete = document.createElement('div');
    tete.className = 'flora-bouquet-tete';
    tete.textContent = 'Le bouquet';
    const x = document.createElement('button');
    x.type = 'button'; x.className = 'flora-bouquet-fermer'; x.textContent = '×'; x.setAttribute('aria-label', 'Fermer');
    x.addEventListener('click', fermer);
    tete.append(x);
    const liste = document.createElement('ul');
    liste.className = 'flora-bouquet-liste';
    for (const f of bouquet.dansLeTemps(b)) {
      const li = document.createElement('li');
      const dit = document.createElement('div');
      dit.className = 'flora-bouquet-fleur';
      const ou = document.createElement('div');
      ou.className = 'flora-bouquet-ou';
      ou.textContent = [bouquet.heure(f.t), f.source, f.titre && court(f.titre, 50)].filter(Boolean).join(' · ');
      const texte = document.createElement('div');
      texte.className = 'flora-bouquet-texte';
      texte.textContent = f.texte ? court(f.texte, 160) : (f.adresse || 'Pas de texte court : le titre seul.');
      dit.append(ou, texte);
      const retirer = document.createElement('button');
      retirer.type = 'button'; retirer.className = 'flora-bouquet-retirer'; retirer.textContent = '✕';
      retirer.setAttribute('aria-label', 'Retirer cette fleur du bouquet');
      retirer.addEventListener('click', () => { bouquet.garder(bouquet.retirer(bouquet.lire(), [f.id])); emettre('bouquet:change', {}); });
      li.append(dit, retirer);
      liste.append(li);
    }
    const pied = document.createElement('div');
    pied.className = 'flora-bouquet-pied';
    const copier = document.createElement('button');
    copier.type = 'button'; copier.className = 'flora-bouquet-copier'; copier.textContent = 'Copier';
    copier.addEventListener('click', () => copierLeTexte(copier));
    const vider = document.createElement('button');
    vider.type = 'button'; vider.className = 'flora-bouquet-vider'; vider.textContent = 'Vider';
    vider.addEventListener('click', () => { bouquet.garder(bouquet.vide()); emettre('bouquet:change', {}); });
    pied.append(copier, vider);
    panneau.append(tete, liste, pied);
  }

  async function copierLeTexte(bouton) {
    const texte = bouquet.texteCollable(bouquet.lire());
    let ok = false;
    try { await navigator.clipboard.writeText(texte); ok = true; } catch (_) {
      // sans l'API du presse-papiers : une zone cachée, sélectionnée
      try { const z = document.createElement('textarea'); z.value = texte; z.style.cssText = 'position:fixed;left:-9999px'; document.body.append(z); z.select(); ok = document.execCommand('copy'); z.remove(); } catch (_) { ok = false; }
    }
    bouton.textContent = ok ? 'Copié ✓' : 'Pas pu copier';
    setTimeout(() => { bouton.textContent = 'Copier'; }, 1800);
  }

  function basculer() { if (ouvert) fermer(); else { ouvert = true; panneau.hidden = false; placerPanneau(); peindre(); } }
  function fermer() { ouvert = false; if (panneau) panneau.hidden = true; }

  peindre();
  ecouter('bouquet:change', peindre);
  addEventListener('storage', e => { if (e.key === bouquet.CLE) peindre(); });   // un autre onglet, une autre fenêtre
  document.addEventListener('visibilitychange', () => { if (!document.hidden) peindre(); });
  document.addEventListener('pointerdown', e => { if (ouvert && !panneau.contains(e.target) && e.target !== signe) fermer(); });
  return { suivre, peindre, ouvrir: () => { if (!ouvert && bouquet.taille(bouquet.lire())) basculer(); }, fermer };
}
