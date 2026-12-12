// Une capture TikTok à réparer (Perig, 12 déc. : « On peut facilement repérer qu'une image
// doit être réparée parce que c'est toujours la même photo noire avec un peu de rouge et une
// invitation à aller sur TikTok »). Quand le lecteur intégré refuse une vidéo, le capteur a
// photographié l'écran de refus de TikTok. On le reconnaît à ses couleurs : presque tout
// noir, un peu de rouge (celui de TikTok), un peu de texte clair, presque rien d'autre.
// Une vraie vidéo sombre a d'autres couleurs, ou pas de rouge ; Flora demande toujours
// avant de réparer, une erreur ne coûte qu'un « Laisser ».

// px : RGBA (comme ImageData.data), w × h points
export function ressembleAuRefus(px, w, h) {
  const n = w * h;
  let noir = 0, rouge = 0, clair = 0, autre = 0;
  for (let k = 0; k < n; k++) {
    const r = px[4 * k], g = px[4 * k + 1], b = px[4 * k + 2];
    const l = 0.3 * r + 0.59 * g + 0.11 * b;
    if (r > 150 && r - g > 80 && r - b > 30) rouge++;
    else if (l < 45) noir++;
    else if (l > 170 && Math.max(r, g, b) - Math.min(r, g, b) < 40) clair++;
    else autre++;
  }
  const f = { noir: noir / n, rouge: rouge / n, clair: clair / n, autre: autre / n };
  f.refus = f.noir >= 0.8 && f.rouge >= 0.002 && f.rouge <= 0.15 && f.clair <= 0.12 && f.autre <= 0.06;
  return f;
}

// Dans la page : l'image d'une carte (même site que la page, sinon illisible), réduite à
// 45 × 80 points. Rend { refus, noir, rouge, clair, autre }, ou null si elle ne se lit pas.
const vus = new Map();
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
  return p;
}
