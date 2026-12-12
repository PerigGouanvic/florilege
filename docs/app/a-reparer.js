// Une capture TikTok à réparer (Perig, 12 déc. : « On peut facilement repérer qu'une image
// doit être réparée parce que c'est toujours la même photo noire avec un peu de rouge et une
// invitation à aller sur TikTok »). Quand le lecteur intégré refuse une vidéo, le capteur a
// photographié l'écran de refus de TikTok. On le reconnaît à ses couleurs : presque tout
// noir, un peu de rouge (celui de TikTok), un peu de texte clair, presque rien d'autre.
// Une vraie vidéo sombre a d'autres couleurs, ou pas de rouge ; Flora demande toujours
// avant de réparer, une erreur ne coûte qu'un « Laisser ».

// px : RGBA (comme ImageData.data), w × h points. Mesuré sur le vrai écran (Perig, 12 déc.) :
// le fond presque noir (plus de 80 %), le logo, le titre blanc, le texte gris, et le bouton
// « Regarder maintenant », large bande rose de TikTok (6 à 8 % de l'image), dans le bas.
// Le gris du texte, adouci par la réduction, compte pour 8 à 10 % : la forme du rouge
// (une bande large, presque tout le rouge, dans le bas) décide plus que les autres couleurs.
export function ressembleAuRefus(px, w, h) {
  const n = w * h;
  let noir = 0, rouge = 0, clair = 0, autre = 0;
  const parRangee = new Array(h).fill(0);
  for (let k = 0; k < n; k++) {
    const r = px[4 * k], g = px[4 * k + 1], b = px[4 * k + 2];
    const l = 0.3 * r + 0.59 * g + 0.11 * b;
    if (r > 150 && r - g > 80 && r - b > 30) { rouge++; parRangee[Math.floor(k / w)]++; }
    else if (l < 45) noir++;
    else if (l > 170 && Math.max(r, g, b) - Math.min(r, g, b) < 40) clair++;
    else autre++;
  }
  // le bouton : les rangées rouges sur plus du tiers de la largeur
  let haut = -1, bas = -1, dansBouton = 0;
  for (let y = 0; y < h; y++)
    if (parRangee[y] >= w / 3) { if (haut < 0) haut = y; bas = y; }
  if (haut >= 0) for (let y = haut; y <= bas; y++) dansBouton += parRangee[y];
  const f = { noir: noir / n, rouge: rouge / n, clair: clair / n, autre: autre / n };
  f.bouton = haut >= 0 && (bas - haut + 1) <= h * 0.15 && dansBouton >= 0.7 * rouge
    && (haut + bas) / 2 >= h * 0.5 && (haut + bas) / 2 <= h * 0.92;
  f.refus = f.bouton && f.noir >= 0.72 && f.rouge >= 0.015 && f.rouge <= 0.2 && f.clair <= 0.12 && f.autre <= 0.18;
  return f;
}

// Dans la page : l'image d'une carte (même site que la page, sinon illisible), réduite à
// 45 × 80 points. Rend { refus, noir, rouge, clair, autre }, ou null si elle ne se lit pas.
const vus = new Map(), lus = new Map();
// déjà lue : le résultat (null : illisible) ; pas encore : undefined
export const dejaLue = url => lus.get(url);
export function imageARefaire(url) {
  if (!url) return Promise.resolve(null);
  if (vus.has(url)) return vus.get(url);
  const p = new Promise(ok => {
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = 45; c.height = 80;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(img, 0, 0, 45, 80);
        ok(ressembleAuRefus(g.getImageData(0, 0, 45, 80).data, 45, 80));
      } catch (_) { ok(null); }
    };
    img.onerror = () => ok(null);
    img.src = url;
  });
  vus.set(url, p);
  p.then(v => lus.set(url, v));
  return p;
}
