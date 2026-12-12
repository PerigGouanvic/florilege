// Essai de a-reparer.js : l'écran de refus de TikTok (noir, du texte, le large bouton rose dans
// le bas) est reconnu ; une vraie image (colorée, sombre sans rouge, sombre et rouge partout) ne l'est pas.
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
// le refus, imité d'après le vrai (mesures du 12 déc.) : fond presque noir, le logo dans un
// carré sombre, le titre blanc sur deux lignes, trois lignes de texte gris (adouci par la
// réduction), le large bouton rose de TikTok dans le bas, son texte blanc
const peindreRefus = (x, y) => {
  if (y >= 57 && y < 63 && x >= 3 && x < 42) return (y === 59 || y === 60) && x > 12 && x < 36 && x % 3 ? [250, 220, 228] : [254, 44, 85];
  if ((y === 34 || y === 37) && x > 4 && x < 40 && x % 4) return [230, 230, 230];
  if ((y === 33 || y === 35 || y === 36 || y === 38) && x > 4 && x < 40 && x % 4) return [120, 120, 120];   // le bord adouci des lettres
  if (y >= 42 && y < 50 && y % 3 !== 2 && x > 4 && x < 41 && x % 3) return [94, 94, 94];
  if (y >= 14 && y < 28 && x >= 16 && x < 29) return (x === 22 && y > 16 && y < 25) ? [72, 227, 223] : (x === 23 && y > 16 && y < 25) ? [250, 240, 245] : [31, 31, 31];
  return [8, 8, 8];
};
const r = ressembleAuRefus(image(peindreRefus), W, H);
assert.ok(r.refus, JSON.stringify(r));
assert.ok(r.autre > 0.06, 'le gris du texte compte, comme sur le vrai : ' + JSON.stringify(r));

// une vraie vidéo : un dégradé coloré
assert.ok(!ressembleAuRefus(image((x, y) => [x * 5, y * 3, 120]), W, H).refus);
// une vidéo de nuit, sans rouge
assert.ok(!ressembleAuRefus(image((x, y) => (x + y) % 9 === 0 ? [200, 200, 205] : [8, 10, 20]), W, H).refus);
// une vidéo sombre au grand drapeau rouge
assert.ok(!ressembleAuRefus(image((x, y) => y < 30 ? [220, 30, 40] : [10, 10, 10]), W, H).refus);
// une vidéo sombre avec un visage (couleurs de peau)
assert.ok(!ressembleAuRefus(image((x, y) => (x > 15 && x < 30 && y > 20 && y < 45) ? [190, 140, 110] : [15, 12, 10]), W, H).refus);
// une vidéo sombre avec un petit objet rouge (pas une bande)
assert.ok(!ressembleAuRefus(image((x, y) => (x > 18 && x < 26 && y > 50 && y < 60) ? [230, 40, 50] : [10, 10, 12]), W, H).refus);
// une vidéo sombre au bandeau rouge tout en haut
assert.ok(!ressembleAuRefus(image((x, y) => (y >= 3 && y < 8) ? [230, 40, 60] : [10, 10, 12]), W, H).refus);
// noir pur, page pas dessinée : pas le refus (pas de rouge)
assert.ok(!ressembleAuRefus(image(() => [0, 0, 0]), W, H).refus);
console.log('à réparer : refus reconnu ; dégradé, nuit, drapeau, visage, petit objet rouge, bandeau en haut, noir pur laissés : bon');
