// Vignettes et légendes inventées pour l'épreuve de charge.
//
// À quoi elles servent : tenir la place de ce que rendra oEmbed (une vignette
// et une légende par vidéo), sans aucune image ni aucun nom de vraie personne.
// Chaque vignette est une scène à elle (un paysage, quelqu'un face caméra, un
// intérieur, un objet en gros plan, une scène de spectacle, un texte à l'écran,
// un animal, des feuillages), avec sa palette et sa composition, pour qu'on la
// reconnaisse en la revoyant, comme on reconnaîtra les vraies.
// Tout est tiré d'un hachage du lien : une même spica a toujours la même
// vignette, qu'on la peigne en 32 pixels ou en 512.

export const THEMES = [
  { nom: 'cuisine', teinte: 20 }, { nom: 'danse', teinte: 330 },
  { nom: 'jardin', teinte: 110 }, { nom: 'chats', teinte: 40 },
  { nom: 'mécanique', teinte: 210 }, { nom: 'chant', teinte: 280 },
  { nom: 'humour', teinte: 55 }, { nom: 'voyage', teinte: 185 },
  { nom: 'sport', teinte: 0 }, { nom: 'bricolage', teinte: 30 },
  { nom: 'science', teinte: 230 }, { nom: 'poésie', teinte: 300 },
  // d'autres intérêts, pour simuler une vie aux activités nombreuses
  { nom: 'astronomie', teinte: 245 }, { nom: 'langues', teinte: 75 },
  { nom: 'histoire', teinte: 15 }, { nom: 'architecture', teinte: 195 },
  { nom: 'musique ancienne', teinte: 265 }, { nom: 'philosophie', teinte: 290 },
  { nom: 'photographie', teinte: 170 }, { nom: 'couture', teinte: 345 },
  { nom: 'échecs', teinte: 220 }, { nom: 'oiseaux', teinte: 95 },
  { nom: 'céramique', teinte: 25 }, { nom: 'cinéma', teinte: 310 },
  { nom: 'géologie', teinte: 35 }, { nom: 'mathématiques', teinte: 205 },
  { nom: 'calligraphie', teinte: 0 }, { nom: 'randonnée', teinte: 125 },
  { nom: 'menuiserie', teinte: 45 }, { nom: 'santé', teinte: 150 },
];

// scènes les plus probables pour chaque thème (dans l'ordre de THEMES)
const SCENES_DU_THEME = [
  ['objet', 'portrait', 'interieur'], ['spectacle', 'portrait', 'texte'],
  ['feuillage', 'paysage', 'objet'], ['animal', 'interieur', 'portrait'],
  ['objet', 'interieur', 'texte'], ['spectacle', 'portrait', 'paysage'],
  ['portrait', 'texte', 'spectacle'], ['paysage', 'portrait', 'interieur'],
  ['paysage', 'spectacle', 'portrait'], ['interieur', 'objet', 'texte'],
  ['objet', 'texte', 'interieur'], ['paysage', 'texte', 'feuillage'],
  ['paysage', 'texte', 'objet'], ['texte', 'portrait', 'interieur'],
  ['paysage', 'texte', 'interieur'], ['paysage', 'interieur', 'objet'],
  ['spectacle', 'interieur', 'portrait'], ['texte', 'portrait', 'paysage'],
  ['paysage', 'portrait', 'objet'], ['objet', 'interieur', 'portrait'],
  ['objet', 'texte', 'portrait'], ['animal', 'feuillage', 'paysage'],
  ['objet', 'interieur', 'portrait'], ['spectacle', 'portrait', 'texte'],
  ['paysage', 'objet', 'texte'], ['texte', 'objet', 'portrait'],
  ['texte', 'objet', 'interieur'], ['paysage', 'feuillage', 'portrait'],
  ['objet', 'interieur', 'texte'], ['portrait', 'texte', 'interieur'],
];
const TOUTES = ['paysage', 'portrait', 'interieur', 'objet', 'spectacle', 'texte', 'animal', 'feuillage'];

const DEBUTS = ['Quand tu', 'La fois où', 'Personne ne parle de', 'Trois façons de', 'Petit essai :',
  'On a enfin', 'Ce matin,', 'Le secret de', 'Pourquoi', 'Dernier jour de', 'Tutoriel :', 'Regarde bien'];
const OBJETS = ['la pâte feuilletée', 'un pas de côté', 'les tomates cerises', 'un chat têtu', 'la boîte de vitesses',
  'une note tenue', 'ma tante imaginaire', 'un train de nuit', 'le revers lifté', 'une étagère bancale',
  'la lumière polarisée', 'un vers de trop', 'la sauce qui tranche', 'le mur du voisin', 'un orage d\'été'];
const FINS = ['et voilà.', 'sans tricher', 'en une minute', '(partie 2)', 'jusqu\'au bout', 'pour de vrai',
  'à refaire', 'avec les moyens du bord', 'au ralenti', 'devant tout le monde'];
const MOTS_ECRAN = ['ATTENDS', 'NON', 'ÇA MARCHE', 'JOUR 12', 'ENFIN', 'POV', 'TOP 3', 'AVANT / APRÈS', 'OUPS', 'BRAVO'];
const PEAUX = [[0.96, 0.82, 0.69], [0.87, 0.67, 0.5], [0.76, 0.55, 0.38], [0.6, 0.4, 0.27], [0.42, 0.27, 0.18], [0.3, 0.2, 0.14]];

export function hacher(texte) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  // brassage final pour que les liens voisins ne se ressemblent pas
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

function hasard(graine) {   // suite de nombres entre 0 et 1, toujours la même pour une graine
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hsl(h, s, l) {
  h = ((h % 360) + 360) % 360; s /= 100; l /= 100;
  const k = n => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)];
}
const css = c => `rgb(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)})`;
const melange = (pairs) => {   // [[couleur, poids], …] → couleur moyenne
  let r = 0, g = 0, b = 0, w = 0;
  for (const [c, p] of pairs) { r += c[0] * p; g += c[1] * p; b += c[2] * p; w += p; }
  return [r / w, g / w, b / w];
};

// Ce qu'oEmbed rendrait, inventé : légende, thème, scène, palette, couleur moyenne.
export function infos(lien) {
  const h = hacher(lien);
  const r = hasard(h);
  const it = h % THEMES.length;
  const theme = THEMES[it];
  const scene = r() < 0.75 ? SCENES_DU_THEME[it][Math.floor(r() * 3)] : TOUTES[Math.floor(r() * TOUTES.length)];
  const t = theme.teinte + (r() - 0.5) * 60;
  const ambiance = r();   // jour, nuit, pastel, vif
  const lum = ambiance < 0.3 ? 0.22 : ambiance < 0.55 ? 0.78 : ambiance < 0.8 ? 0.55 : 0.42;
  const sat = ambiance < 0.3 ? 45 : ambiance < 0.55 ? 40 : 80;
  const c = (dt, dl = 0, ds = 0) => hsl(t + dt, Math.min(95, Math.max(5, sat + ds)), Math.min(92, Math.max(6, (lum + dl) * 100)));
  const p = {
    fond: c(0), fond2: c(25, -0.15), accent: c(150 + r() * 60, 0.1, 15), sombre: c(10, -0.3, -10),
    clair: c(-20, 0.25, -20), peau: PEAUX[Math.floor(r() * PEAUX.length)], cheveux: hsl(25 + r() * 20, 40, 8 + r() * 45),
    habit: hsl(r() * 360, 30 + r() * 60, 25 + r() * 45),
  };
  const poids = {
    paysage: [[p.fond, 3], [p.fond2, 2], [p.sombre, 3]], portrait: [[p.fond, 5], [p.habit, 2], [p.peau, 1]],
    interieur: [[p.fond, 4], [p.fond2, 2], [p.accent, 1]], objet: [[p.fond, 5], [p.accent, 3]],
    spectacle: [[p.sombre, 6], [p.clair, 1], [p.accent, 1]], texte: [[p.fond, 6], [p.clair, 2]],
    animal: [[p.fond, 5], [p.cheveux, 2]], feuillage: [[p.fond, 3], [hsl(110, 45, 30), 4]],
  }[scene];
  const h2 = hacher(lien + '#');
  const legende = `${DEBUTS[(h >>> 4) % DEBUTS.length]} ${OBJETS[(h >>> 9) % OBJETS.length]} ${FINS[(h2 >>> 3) % FINS.length]}`;
  return { h, h2, theme, scene, p, legende, moyenne: melange(poids), mot: MOTS_ECRAN[(h2 >>> 7) % MOTS_ECRAN.length] };
}

// Le dessin commun, à n'importe quelle taille.
// texte : légende et date dans le bandeau du bas ; bandeau : le bandeau seul
// (la page vivante écrit son texte par-dessus) ; fundus : fin cadre de couleur.
export function dessiner(ctx, x, y, w, h, inf, { fundus = true, texte = true, bandeau = texte, date = '' } = {}) {
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  const r = hasard(inf.h2);
  const X = u => x + u * w, Y = v => y + v * h, R = u => u * w;
  const p = inf.p;
  const remplir = (c) => { ctx.fillStyle = typeof c === 'string' ? c : css(c); };
  const disque = (u, v, ru, c) => { remplir(c); ctx.beginPath(); ctx.arc(X(u), Y(v), R(ru), 0, Math.PI * 2); ctx.fill(); };
  const ovale = (u, v, ru, rv, c, a = 0) => { remplir(c); ctx.beginPath(); ctx.ellipse(X(u), Y(v), R(ru), rv * h, a, 0, Math.PI * 2); ctx.fill(); };
  const degrade = (c1, c2, v0 = 0, v1 = 1) => {
    const g = ctx.createLinearGradient(0, Y(v0), 0, Y(v1));
    g.addColorStop(0, css(c1)); g.addColorStop(1, css(c2)); return g;
  };
  const silhouette = (u, v, taille, peau, habit, cheveux) => {
    ovale(u, v + 0.2 * taille, 0.36 * taille, 0.17 * taille, habit);                  // épaules
    remplir(peau); ctx.fillRect(X(u - 0.05 * taille), Y(v - 0.02 * taille), R(0.1 * taille), 0.09 * taille * h);
    ovale(u, v - 0.07 * taille, 0.15 * taille, 0.085 * taille, peau);                // tête
    remplir(cheveux); ctx.beginPath();
    ctx.ellipse(X(u), Y(v - 0.11 * taille), R(0.16 * taille), 0.06 * taille * h, 0, Math.PI, 0); ctx.fill();
    if (r() < 0.4) { ctx.fillRect(X(u - 0.16 * taille), Y(v - 0.11 * taille), R(0.06 * taille), 0.16 * taille * h);
      ctx.fillRect(X(u + 0.1 * taille), Y(v - 0.11 * taille), R(0.06 * taille), 0.16 * taille * h); }
  };

  switch (inf.scene) {
    case 'paysage': {
      ctx.fillStyle = degrade(p.fond2, p.clair, 0, 0.6); ctx.fillRect(x, y, w, h);
      disque(0.2 + r() * 0.6, 0.15 + r() * 0.25, 0.08 + r() * 0.1, r() < 0.5 ? [1, 0.93, 0.7] : p.accent);
      for (let k = 0; k < 3; k++) {
        const base = 0.45 + k * 0.12;
        remplir(k === 2 ? p.sombre : melange([[p.sombre, k + 1], [p.fond, 3 - k]]));
        ctx.beginPath(); ctx.moveTo(x, Y(base + 0.1));
        for (let s = 0; s <= 5; s++) ctx.lineTo(X(s / 5), Y(base - r() * 0.15));
        ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'portrait': {
      ctx.fillStyle = degrade(p.fond, p.fond2); ctx.fillRect(x, y, w, h);
      if (r() < 0.5) { remplir(p.clair); ctx.globalAlpha = 0.35; ctx.fillRect(X(r() * 0.5), y, R(0.2), h); ctx.globalAlpha = 1; }
      silhouette(0.5 + (r() - 0.5) * 0.2, 0.45, 1.6, p.peau, p.habit, p.cheveux);
      break;
    }
    case 'interieur': {
      remplir(p.fond); ctx.fillRect(x, y, w, h);
      remplir(p.fond2); ctx.fillRect(x, Y(0.62), w, h * 0.38);                         // sol
      const fx = 0.1 + r() * 0.45;
      remplir(melange([[p.clair, 2], [[0.7, 0.85, 1], 1]])); ctx.fillRect(X(fx), Y(0.12), R(0.38), h * 0.3);   // fenêtre
      remplir(p.sombre); ctx.fillRect(X(fx + 0.18), Y(0.12), R(0.02), h * 0.3);
      remplir(p.accent); ctx.fillRect(X(0.15 + r() * 0.3), Y(0.5), R(0.5), h * 0.06);  // table
      ctx.fillRect(X(0.2 + r() * 0.3), Y(0.56), R(0.04), h * 0.14);
      if (r() < 0.6) silhouette(0.75, 0.55, 0.9, p.peau, p.habit, p.cheveux);
      break;
    }
    case 'objet': {
      ctx.fillStyle = degrade(p.clair, p.fond); ctx.fillRect(x, y, w, h);
      ovale(0.5, 0.66, 0.42, 0.04, p.sombre);                                          // ombre
      const forme = r();
      if (forme < 0.4) { disque(0.5, 0.48, 0.34, p.accent); disque(0.38, 0.4, 0.08, [1, 1, 1]); }
      else if (forme < 0.7) { remplir(p.accent); ctx.fillRect(X(0.25), Y(0.32), R(0.5), h * 0.32);
        remplir(p.sombre); ctx.fillRect(X(0.7), Y(0.38), R(0.12), h * 0.12); }
      else { ovale(0.5, 0.5, 0.4, 0.16, p.accent, -0.4); ovale(0.42, 0.45, 0.1, 0.04, p.clair, -0.4); }
      break;
    }
    case 'spectacle': {
      remplir(p.sombre); ctx.fillRect(x, y, w, h);
      ctx.globalAlpha = 0.45; remplir(p.clair);
      const cx = 0.3 + r() * 0.4;
      ctx.beginPath(); ctx.moveTo(X(cx - 0.05), y); ctx.lineTo(X(cx + 0.05), y);
      ctx.lineTo(X(cx + 0.4), Y(0.8)); ctx.lineTo(X(cx - 0.4), Y(0.8)); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      remplir(p.accent); ctx.fillRect(x, Y(0.78), w, h * 0.22);
      const n = 1 + Math.floor(r() * 3);
      for (let k = 0; k < n; k++) silhouette(cx + (k - (n - 1) / 2) * 0.3, 0.6, 0.8, p.sombre, p.fond2, p.sombre);
      break;
    }
    case 'texte': {
      ctx.fillStyle = degrade(p.fond, p.fond2); ctx.fillRect(x, y, w, h);
      const v = 0.25 + r() * 0.2;
      if (w >= 120) {
        remplir(p.clair); ctx.font = `900 ${Math.round(w * 0.17)}px system-ui, sans-serif`;
        ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
        ctx.fillText(inf.mot, X(0.5), Y(v), w * 0.9); ctx.textAlign = 'left';
      } else {
        remplir(p.clair); ctx.fillRect(X(0.12), Y(v - 0.04), R(0.76), h * 0.08);
      }
      ovale(0.5, 0.62, 0.22, 0.09, p.accent);
      break;
    }
    case 'animal': {
      ctx.fillStyle = degrade(p.clair, p.fond); ctx.fillRect(x, y, w, h);
      const pelage = p.cheveux;
      ovale(0.5, 0.56, 0.34, 0.12, pelage);                                             // corps
      disque(0.5 + (r() - 0.5) * 0.2, 0.38, 0.17, pelage);                             // tête
      remplir(pelage);
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(X(0.5 + s * 0.05), Y(0.33)); ctx.lineTo(X(0.5 + s * 0.17), Y(0.25));
        ctx.lineTo(X(0.5 + s * 0.16), Y(0.36)); ctx.closePath(); ctx.fill(); }
      disque(0.45, 0.38, 0.025, [0.9, 0.8, 0.3]); disque(0.55, 0.38, 0.025, [0.9, 0.8, 0.3]);
      break;
    }
    default: {   // feuillage
      remplir(p.fond); ctx.fillRect(x, y, w, h);
      for (let k = 0; k < 9; k++)
        ovale(r(), r() * 0.75, 0.1 + r() * 0.12, 0.025 + r() * 0.03, hsl(90 + r() * 50, 40 + r() * 30, 22 + r() * 25), r() * 3);
      disque(0.3 + r() * 0.4, 0.3 + r() * 0.3, 0.07, p.accent);
      disque(0.3 + r() * 0.4, 0.3 + r() * 0.3, 0.025, [1, 0.9, 0.4]);
    }
  }

  if (bandeau && w >= 120) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x, y + h * 0.62, w, h * 0.38);
  }
  if (texte && w >= 120) {
    const fs = Math.round(w * 0.075);
    ctx.fillStyle = '#fff';
    ctx.font = `600 ${fs}px system-ui, sans-serif`;
    ctx.textBaseline = 'top';
    couperLignes(ctx, inf.legende, w * 0.86).slice(0, 4).forEach((l, i) =>
      ctx.fillText(l, x + w * 0.07, y + h * 0.66 + i * fs * 1.3));
    if (date) {
      ctx.font = `400 ${Math.round(fs * 0.8)}px system-ui, sans-serif`;
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillText(date, x + w * 0.07, y + h * 0.93);
    }
  }
  if (fundus) {
    ctx.strokeStyle = 'rgba(255,214,120,0.95)';
    ctx.lineWidth = Math.max(1, w * 0.025);
    ctx.strokeRect(x + ctx.lineWidth / 2, y + ctx.lineWidth / 2, w - ctx.lineWidth, h - ctx.lineWidth);
  }
  ctx.restore();
}

function couperLignes(ctx, texte, largeur) {
  const mots = texte.split(' ');
  const lignes = [];
  let l = '';
  for (const m of mots) {
    const essai = l ? l + ' ' + m : m;
    if (ctx.measureText(essai).width > largeur && l) { lignes.push(l); l = m; } else l = essai;
  }
  if (l) lignes.push(l);
  return lignes;
}
