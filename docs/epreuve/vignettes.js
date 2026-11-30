// Vignettes et légendes inventées pour l'épreuve de charge.
//
// À quoi elles servent : tenir la place de ce que rendra oEmbed (une vignette
// et une légende par vidéo), sans aucune image ni aucun nom de vraie personne.
// Tout est tiré d'un hachage du lien, si bien qu'une même spica a toujours la
// même vignette, qu'on la peigne en petit ou en grand.

export const THEMES = [
  { nom: 'cuisine', teinte: 20 }, { nom: 'danse', teinte: 330 },
  { nom: 'jardin', teinte: 110 }, { nom: 'chats', teinte: 40 },
  { nom: 'mécanique', teinte: 210 }, { nom: 'chant', teinte: 280 },
  { nom: 'humour', teinte: 55 }, { nom: 'voyage', teinte: 185 },
  { nom: 'sport', teinte: 0 }, { nom: 'bricolage', teinte: 30 },
  { nom: 'science', teinte: 230 }, { nom: 'poésie', teinte: 300 },
];

const DEBUTS = ['Quand tu', 'La fois où', 'Personne ne parle de', 'Trois façons de', 'Petit essai :',
  'On a enfin', 'Ce matin,', 'Le secret de', 'Pourquoi', 'Dernier jour de', 'Tutoriel :', 'Regarde bien'];
const OBJETS = ['la pâte feuilletée', 'un pas de côté', 'les tomates cerises', 'un chat têtu', 'la boîte de vitesses',
  'une note tenue', 'ma tante imaginaire', 'un train de nuit', 'le revers lifté', 'une étagère bancale',
  'la lumière polarisée', 'un vers de trop', 'la sauce qui tranche', 'le mur du voisin', 'un orage d\'été'];
const FINS = ['et voilà.', 'sans tricher', 'en une minute', '(partie 2)', 'jusqu\'au bout', 'pour de vrai',
  'à refaire', 'avec les moyens du bord', 'au ralenti', 'devant tout le monde'];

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

function hsl(h, s, l) {
  s /= 100; l /= 100;
  const k = n => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)];
}

// Ce qu'oEmbed rendrait, inventé : légende, thème, couleurs.
export function infos(lien) {
  const h = hacher(lien);
  const theme = THEMES[h % THEMES.length];
  const h2 = hacher(lien + '#');
  const teinte = (theme.teinte + ((h2 % 40) - 20) + 360) % 360;
  const legende = `${DEBUTS[(h >>> 4) % DEBUTS.length]} ${OBJETS[(h >>> 9) % OBJETS.length]} ${FINS[(h2 >>> 3) % FINS.length]}`;
  return {
    h, h2, theme, teinte, legende,
    haut: hsl(teinte, 70, 42),
    bas: hsl((teinte + 40) % 360, 75, 18),
    forme: (h2 >>> 8) % 3,
  };
}

const css = c => `rgb(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)})`;

// Le dessin commun, à n'importe quelle taille : fond en dégradé, une forme,
// et, si la place le permet, la légende. Le fin cadre de couleur dit fundus.
export function dessiner(ctx, x, y, w, h, inf, { fundus = true, texte = true, date = '' } = {}) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, css(inf.haut));
  g.addColorStop(1, css(inf.bas));
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  const cx = x + w * (0.3 + ((inf.h2 >>> 12) % 40) / 100);
  const cy = y + h * (0.28 + ((inf.h2 >>> 18) % 25) / 100);
  const r = w * 0.26;
  ctx.beginPath();
  if (inf.forme === 0) ctx.arc(cx, cy, r, 0, Math.PI * 2);
  else if (inf.forme === 1) ctx.rect(cx - r, cy - r, r * 2, r * 2);
  else { ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r, cy + r); ctx.lineTo(cx - r, cy + r); ctx.closePath(); }
  ctx.fill();
  if (texte && w >= 120) {
    const fs = Math.round(w * 0.075);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(x, y + h * 0.62, w, h * 0.38);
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
