// Le vol de Flora (13 déc. 2026 ; brief « le vol de Flora », remplace la loupe).
// Perig, après l'essai de la loupe : « ce qu'il faudrait en vérité, une navigation
// intelligente qui joue le rôle du zoom ». Flora promenée de loin ; arrêtée sur une carte,
// la caméra y plonge en arc (monte un peu, glisse, descend) jusqu'à la rendre lisible,
// voisines autour ; au lâcher, elle revient à la vue de départ par le même arc. Plongé,
// Flora passe de proche en proche (une voisine visible, ou le bord de l'écran) ; s'attarder
// sur la carte plongée la prend ; portée, la caméra monte pendant le voyage et redescend
// quand Flora s'arrête. La hauteur du vol se règle en direct, deux doigts de l'autre main
// (le manche à balai) : écartés, on vole plus bas ; rapprochés, plus haut.
// Ici, la géométrie seule (essayée par test_envol.mjs) ; les gestes et la caméra sont dans
// florilege.js (« Le vol de Flora »). Aucune carte ne change de taille : seule la caméra bouge.

export const VOL = {
  part: 0.65,          // hauteur du vol au départ : la carte plongée occupe cette part de la hauteur de l'écran
  partMin: 0.03,       // de très haut…
  partMax: 1.2,        // …au ras des pâquerettes (au-delà, la carte se dissout)
  arret: 0.4,          // secondes : Flora arrêtée sur une carte, la caméra y plonge
  bord: 52,            // pixels : la tête près d'un bord passe à la voisine de ce côté
  coin: 96,            // pixels : près d'un coin, ce n'est pas un bord (les coins de Flora)
  attenteBord: 0.25,   // secondes au bord avant de partir…
  repriseBord: 0.35,   // …et entre deux voisines, tant qu'on y reste
  montee: 5,           // portée en voyage, la caméra monte jusqu'à cette fois la hauteur du vol
  bosse: 0.22,         // l'arc monte toujours au moins un peu (en logarithme de la distance)
  bosseSaut: 0.12,     // un peu moins pour passer à une voisine
  marge: 56,           // pixels entre la tête et la carte plongée
};

const borne = (v, a, b) => Math.min(b, Math.max(a, v));
const lisse = u => { u = borne(u, 0, 1); return u * u * u * (u * (u * 6 - 15) + 10); };

// la hauteur du vol, bornée
export function partBornee(f) {
  return Number.isFinite(f) && f > 0 ? borne(f, VOL.partMin, VOL.partMax) : VOL.part;
}

// La distance de la caméra pour qu'une carte haute de hCarte (unités de l'espace, échelle
// comprise) occupe la part f de la hauteur de l'écran, vue de face ; tan : tangente du
// demi-champ vertical.
export function distancePour(hCarte, f, tan) {
  return hCarte / (2 * tan * partBornee(f));
}

// Où poser la carte plongée, de haut en bas (part de la hauteur de l'écran, son milieu) :
// dans la partie de l'écran où Flora n'est pas (le doigt cacherait la carte), au milieu
// de cette partie, sans sortir de l'écran si elle y tient.
export function placeVerticale(py, Hs, f) {
  f = partBornee(f);
  const m = VOL.marge / Hs, t = py / Hs, demi = f / 2 + 0.02;
  if (t >= 0.5) {   // Flora en bas : la carte en haut
    const v = (t - m) / 2;
    return borne(v, Math.min(0.5, demi), 0.5);
  }
  const v = (1 + t + m) / 2;   // Flora en haut : la carte en bas
  return borne(v, 0.5, Math.max(0.5, 1 - demi));
}

// La vue (comme `vue` dans florilege.js) qui montre la carte (x, y, z, hauteur h) à la
// part f de l'écran, son milieu à la part v de la hauteur (depuis le haut), de face.
export function vueSur(c, f, v, tan, tour = 0) {
  const d = distancePour(c.h, f, tan);
  return { x: c.x, y: c.y - (0.5 - v) * 2 * d * tan, z: c.z, dist: d, incl: 0, tour };
}

// La bosse de l'arc entre deux vues : assez haut pour voir le départ et l'arrivée ensemble,
// et toujours au moins un peu (Perig : « monte un peu, se déplace, descend »).
export function bosseEntre(a, b, o) {
  const ecart = Math.hypot((b.x - a.x) * o.ex, b.y - a.y);
  const voir = ecart > 0 ? Math.log(ecart / (2 * o.tan) * 1.1) - Math.max(Math.log(a.dist), Math.log(b.dist)) : -Infinity;
  return Math.max(o.bosse ?? VOL.bosse, voir);
}

// Le point de l'arc à u (0 : a, 1 : b). On glisse d'abord (sur les quatre premiers
// cinquièmes), on descend ensuite (à partir du premier cinquième) ; la bosse soulève le
// milieu. Retourner exactement par le même arc : arc(b, a…) n'est pas le même chemin ;
// c'est arc(a, b, 1 − u).
export function arc(a, b, u, o) {
  const bosse = o.bosseCalculee ?? bosseEntre(a, b, o);
  const eL = lisse(u / 0.8), eD = lisse((u - 0.2) / 0.8);
  const la = Math.log(a.dist), lb = Math.log(b.dist);
  return {
    x: a.x + (b.x - a.x) * eL,
    y: a.y + (b.y - a.y) * eL,
    z: a.z + (b.z - a.z) * eL,
    incl: a.incl + (b.incl - a.incl) * eD,
    tour: a.tour + (b.tour - a.tour) * eL,
    dist: Math.exp(la + (lb - la) * eD + bosse * Math.sin(Math.PI * borne(u, 0, 1))),
  };
}

// La durée d'un arc (secondes, avant la lenteur choisie) : plus long s'il change beaucoup
// de hauteur ou s'il monte haut.
export function dureeArc(a, b, o) {
  const bosse = o.bosseCalculee ?? bosseEntre(a, b, o);
  const base = o.saut ? 0.75 : 1.1;
  return borne(base + 0.2 * Math.abs(Math.log(b.dist / a.dist)) + 0.45 * Math.max(0, bosse), o.saut ? 0.7 : 1.1, 3.6);
}

// Le bord de l'écran où est la tête ('haut', 'bas', 'gauche', 'droite'), ou null ; les
// coins n'en sont pas (Flora y a ses poches).
export function bordSous(px, py, W, Hs) {
  const b = VOL.bord, c = VOL.coin;
  const prochesX = px < c || px > W - c, prochesY = py < c || py > Hs - c;
  if (prochesX && prochesY) return null;
  if (px < b) return 'gauche';
  if (px > W - b) return 'droite';
  if (py < b) return 'haut';
  if (py > Hs - b) return 'bas';
  return null;
}

const DIRS = { haut: [0, 1], bas: [0, -1], gauche: [-1, 0], droite: [1, 0] };

// La voisine de la carte i dans une direction : en haut, plus ancienne (l'espace a le passé
// en haut) ; en bas, plus récente ; sur les côtés, en X. La plus proche dans un cône de 50°
// environ, les mieux alignées d'abord. c : { x, y } (positions dans l'espace, X déjà
// élargi), ordre : les indices rangés par y croissant ; exclure(j) facultatif.
export function voisine(i, dir, c, exclure) {
  const u = DIRS[dir];
  if (!u || !c.ordre.length) return -1;
  const xi = c.x[i], yi = c.y[i], ordre = c.ordre, n = ordre.length;
  const premier = y => {   // le premier rang dont y ≥ y
    let lo = 0, hi = n;
    while (lo < hi) { const m = (lo + hi) >> 1; if (c.y[ordre[m]] < y) lo = m + 1; else hi = m; }
    return lo;
  };
  let meilleur = -1, score = Infinity;
  let yLo = yi, yHi = yi;   // ce qui a déjà été examiné
  for (let R = 2; ; R *= 4) {
    const k0 = premier(yi - R), k1 = premier(yi + R);
    for (let k = k0; k < k1; k++) {
      const j = ordre[k], yj = c.y[j];
      if (yj >= yLo && yj < yHi) continue;   // vu au tour d'avant
      if (j === i || (exclure && exclure(j))) continue;
      const dx = c.x[j] - xi, dy = yj - yi;
      const a = dx * u[0] + dy * u[1], b = Math.abs(dx * u[1] - dy * u[0]);
      if (a <= 1e-6 || b > 1.2 * a) continue;
      const s = a + 1.5 * b;
      if (s < score) { score = s; meilleur = j; }
    }
    yLo = yi - R; yHi = yi + R;
    // au-delà de R, toute carte du cône est plus loin que R : la meilleure est trouvée
    if (score <= R || (k0 === 0 && k1 === n)) return meilleur;
  }
}

// La part de l'écran qu'occupe une carte (hauteur à l'écran sur hauteur de l'écran) quand
// les doigts du manche à balai passent de l'écart l0 à l1 : écartés, la carte grandit.
export function partApresPincement(f, l0, l1) {
  if (!(l0 > 0) || !(l1 > 0)) return partBornee(f);
  return partBornee(partBornee(f) * l1 / l0);
}
