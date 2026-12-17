// Le vol de Flora (13 déc. 2026 ; brief « le vol de Flora », remplace la loupe).
// Perig, après l'essai de la loupe : « ce qu'il faudrait en vérité, une navigation
// intelligente qui joue le rôle du zoom ». Flora promenée de loin ; arrêtée sur une carte,
// la caméra y descend d'un seul mouvement jusqu'à la rendre lisible, voisines autour.
// Plongé, Flora passe de proche en proche (une voisine visible, ou le bord de l'écran) ;
// s'attarder sur la carte plongée la prend ; portée, la caméra monte pendant le voyage et
// redescend quand Flora s'arrête. Lâchée, un temps pour régler la hauteur ou reprendre Flora,
// puis la caméra remonte à la hauteur de départ, au-dessus de là où l'on est arrivé. La
// hauteur du vol se règle en direct, deux doigts de l'autre main (le manche à balai) :
// écartés, on vole plus bas ; rapprochés, plus haut.
// Perig, après le premier essai (13 déc.) : pas de recul au départ ni d'extra à l'arrivée,
// « juste un vol fluide » ; au lâcher, revenir à la hauteur de départ, pas à l'endroit.
// Ici, la géométrie seule (essayée par test_envol.mjs) ; les gestes et la caméra sont dans
// florilege.js (« Le vol de Flora »). Aucune carte ne change de taille : seule la caméra bouge.

export const VOL = {
  part: 0.65,          // hauteur du vol au départ : la carte plongée occupe cette part de la hauteur de l'écran
  partMin: 0.03,       // de très haut…
  partMax: 0.85,       // …au ras des pâquerettes : sur un téléphone, la carte remplit alors la largeur ; au-delà, elle devient transparente (la porte, 17 déc.)
  arret: 0.4,          // secondes : Flora arrêtée sur une carte, la caméra y plonge
  bord: 52,            // pixels : la tête près d'un bord passe à la voisine de ce côté
  coin: 96,            // pixels : près d'un coin, ce n'est pas un bord (les coins de Flora)
  attenteBord: 0.25,   // secondes au bord avant de partir…
  repriseBord: 0.35,   // …et entre deux voisines, tant qu'on y reste
  montee: 5,           // portée en voyage, la caméra monte jusqu'à cette fois la hauteur du vol
  pause: 1.5,          // secondes : Flora lâchée, le temps de régler la hauteur (ou de la reprendre) avant le retour
  zone: 0.22,          // portée : de chaque côté du milieu, cette part de la largeur où Flora ajuste sans que la vue bouge
  vitesseZone: 1,      // au-delà, la vue file de côté, jusqu'à une largeur d'écran par seconde
  teteBord: 37,        // pixels : la tête ne va pas plus près du bord (flora.js)
  imageH: 192,         // pixels : la hauteur de l'image que porte Flora (sa tête fait 58 pixels)
  marge: 56,           // pixels entre la tête et la carte plongée
};

const borne = (v, a, b) => Math.min(b, Math.max(a, v));
const lisse = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };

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
// hauteur du vol f, son milieu à la part v de la hauteur de l'écran (depuis le haut), en
// gardant l'inclinaison de la vue (Perig, 13 déc. : « On peut garder la vue inclinée ? »).
// La caméra est à la distance qui donne f vue de face ; inclinée, la carte paraît un peu
// plus courte (le plan fuit), et sa place à l'écran se calcule à travers l'inclinaison : la
// caméra, à la distance d du point regardé, penchée de a, voit un point du plan à δ au-dessus
// de lui à la hauteur Y = δ cos a / ((δ sin a + d) tan) (−1 en bas de l'écran, 1 en haut).
// decalage : inclinée, l'image entière descend de cette part de la hauteur de l'écran (la
// contre-plongée de florilege.js, qui laisse la place au passé au-dessus).
export function vueSur(c, f, v, tan, tour = 0, incl = 0, decalage = 0) {
  const d = distancePour(c.h, f, tan), ca = Math.cos(incl), sa = Math.sin(incl);
  let y = 1 - 2 * (v - decalage);
  if (sa > 0) y = Math.min(y, 0.85 * ca / (sa * tan));   // sous l'horizon
  const delta = y * tan * d / (ca - y * tan * sa);
  return { x: c.x, y: c.y - delta, z: c.z, dist: d, incl, tour };
}

// Le chemin de la vue a jusqu'à la vue b (u de 0 à 1), d'un seul mouvement : la hauteur
// change au même pas que le reste, sans monter d'abord (Perig : « juste un vol fluide »).
// Le point c ({ x, y }, la carte visée) glisse en ligne droite à l'écran, de là où il est
// jusqu'à sa place à l'arrivée, pendant que la caméra descend vers lui (ou monte) ; si c
// est le point regardé (c = a), la caméra monte ou descend droit au-dessus de lui.
export function arc(a, b, u, c = a) {
  const e = lisse(u);
  const la = Math.log(a.dist), lb = Math.log(b.dist), d = Math.exp(la + (lb - la) * e);
  // où est c, vu du point regardé, en distances de caméra (à l'écran, ce décalage est fixe)
  const sx = (c.x - a.x) / a.dist + ((c.x - b.x) / b.dist - (c.x - a.x) / a.dist) * e;
  const sy = (c.y - a.y) / a.dist + ((c.y - b.y) / b.dist - (c.y - a.y) / a.dist) * e;
  return {
    x: c.x - d * sx,
    y: c.y - d * sy,
    z: a.z + (b.z - a.z) * e,
    incl: a.incl + (b.incl - a.incl) * e,
    tour: a.tour + (b.tour - a.tour) * e,
    dist: d,
  };
}

// La durée d'un chemin (secondes, avant la lenteur choisie) : plus long s'il change
// beaucoup de hauteur, ou si la carte traverse l'écran. o : { tan, ex, saut }.
export function dureeArc(a, b, o, c = a) {
  const ex = o.ex ?? 1;
  // le chemin de c à l'écran, en hauteurs d'écran
  const traverse = Math.hypot(((c.x - b.x) / b.dist - (c.x - a.x) / a.dist) * ex, (c.y - b.y) / b.dist - (c.y - a.y) / a.dist) / (2 * o.tan);
  const base = o.saut ? 0.6 : 0.9;
  return borne(base + 0.22 * Math.abs(Math.log(b.dist / a.dist)) + 0.15 * Math.min(3, traverse), base, 3);
}

// La vue du retour (Perig : « on ne revient pas au xy de départ mais d'arrivée, mais on
// garde le z de départ ») : au-dessus du point regardé maintenant, à la hauteur de départ.
export function vueRetour(depart, ici) {
  return { x: ici.x, y: ici.y, z: depart.z, dist: depart.dist, incl: depart.incl, tour: depart.tour };
}

// Portée, Flora hors de la zone du milieu : la vitesse de la vue, en largeurs d'écran par
// seconde (négative vers la gauche) ; nulle dans la zone, puis de plus en plus vite, en douceur,
// jusqu'au plus près du bord où la tête peut aller (Perig : « on n'a pas à pousser au bord »).
export function vitesseHorsZone(px, W) {
  const demi = W / 2, z = VOL.zone * W, loin = Math.max(z + 1, demi - VOL.teteBord);
  const d = Math.abs(px - demi) - z;
  if (!(d > 0)) return 0;
  const u = Math.min(1, d / (loin - z));
  return Math.sign(px - demi) * VOL.vitesseZone * u * u;
}

// Où montrer la carte portée quand une bande de l'écran est prise (Flora et l'image qu'elle
// porte, de haut à bas) : au milieu de la plus grande partie libre, et assez petite pour y
// tenir (au plus la hauteur du vol f). Rend { v, f } (v : son milieu, part de la hauteur).
export function placeHorsBande(haut, bas, Hs, f) {
  f = partBornee(f);
  const m = 12, enHaut = Math.max(0, haut - 2 * m), enBas = Math.max(0, Hs - bas - 2 * m);
  const libre = Math.max(enHaut, enBas) / Hs;
  const fl = Math.max(VOL.partMin, Math.min(f, libre));
  return enHaut >= enBas ? { v: (m + enHaut / 2) / Hs, f: fl } : { v: (bas + m + enBas / 2) / Hs, f: fl };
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
