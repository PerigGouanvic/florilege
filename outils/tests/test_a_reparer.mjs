// Essai de a-reparer.js : l'écran de refus de TikTok (noir, un peu de rouge, du texte clair)
// est reconnu ; une vraie image (colorée, sombre sans rouge, sombre et rouge partout) ne l'est pas.
// Images inventées. Usage : node outils/tests/test_a_reparer.mjs
import assert from 'node:assert/strict';
import { ressembleAuRefus } from '../../docs/app/a-reparer.js';

const W = 45, H = 80;
function image(peindre) {
  const px = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const [r, g, b] = peindre(x, y), k = 4 * (y * W + x);
      px[k] = r; px[k + 1] = g; px[k + 2] = b; px[k + 3] = 255;
    }
  return px;
}
// le refus : fond noir, une ligne de texte blanc, un bouton rouge de TikTok
const refus = image((x, y) => (y >= 40 && y < 42 && x > 8 && x < 37) ? [235, 235, 235]
  : (y >= 50 && y < 54 && x > 14 && x < 31) ? [254, 44, 85] : [12, 12, 14]);
const r = ressembleAuRefus(refus, W, H);
assert.ok(r.refus, JSON.stringify(r));

// une vraie vidéo : un dégradé coloré
assert.ok(!ressembleAuRefus(image((x, y) => [x * 5, y * 3, 120]), W, H).refus);
// une vidéo de nuit, sans rouge
assert.ok(!ressembleAuRefus(image((x, y) => (x + y) % 9 === 0 ? [200, 200, 205] : [8, 10, 20]), W, H).refus);
// une vidéo sombre au grand drapeau rouge
assert.ok(!ressembleAuRefus(image((x, y) => y < 30 ? [220, 30, 40] : [10, 10, 10]), W, H).refus);
// une vidéo sombre avec un visage (couleurs de peau)
assert.ok(!ressembleAuRefus(image((x, y) => (x > 15 && x < 30 && y > 20 && y < 45) ? [190, 140, 110] : [15, 12, 10]), W, H).refus);
// noir pur, page pas dessinée : pas le refus (pas de rouge)
assert.ok(!ressembleAuRefus(image(() => [0, 0, 0]), W, H).refus);
console.log('à réparer : refus reconnu ; dégradé, nuit, drapeau, visage, noir pur laissés : bon');
