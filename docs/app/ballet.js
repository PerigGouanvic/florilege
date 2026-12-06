// Le ballet : des éléments de la carte quittent leur place, viennent près d'un
// appel, puis la reprennent. Calcul pur (aucun dessin) : à chaque image,
// `pas` dit où poser chacun.
//
// Le mouvement est organique, jamais en ligne droite : un ressort amorti
// tire vers la cible, et un décalage perpendiculaire en sinus le long du
// trajet courbe la route (l'esquisse du 3 déc., essais/fenetres-roulette).
// Les venues arrivent l'une après l'autre (délai par rang) ; la taille suit
// en douceur.

const K = 26, C = 7.5;          // ressort et amortissement du trajet (par seconde)
const K_TAILLE = 4;             // vitesse à laquelle la taille rejoint sa cible

// Les places autour de l'appelant, en unités du monde, relatives à son
// centre. `n` places, les premières pour les plus parentes : près et grandes ;
// les suivantes plus loin et plus petites. `hauteur` : la hauteur de
// l'appelant (unités du monde) ; `aspect` : largeur / hauteur de l'écran ;
// `part` : la part de l'écran qu'occupe l'appelant en hauteur ; `rapport` :
// largeur / hauteur d'une carte.
export function disposer(n, { hauteur, aspect, part, rapport }) {
  const V = hauteur / part, W = V * aspect;        // ce que l'écran montre
  const places = [];
  const sP = 0.62, hP = hauteur * sP;               // les proches
  const yP = hauteur / 2 + hP / 2 + V * 0.012;      // au-dessus et au-dessous de l'appelant
  const xP = Math.min(W * 0.25, hP * rapport * 0.5 + V * 0.015);
  for (const [dx, dy] of [[-xP, -yP], [xP, -yP], [-xP, yP], [xP, yP]]) places.push({ dx, dy, echelle: sP });
  const sL = 0.3, hL = hauteur * sL;                // les lointaines : de part et d'autre, plus loin
  const xL = hauteur * rapport / 2 + hL * rapport / 2 + V * 0.025;
  for (const dy of [0, -hL * 1.08, hL * 1.08]) for (const c of [-1, 1]) places.push({ dx: c * xL, dy, echelle: sL });
  const sT = 0.22, hT = hauteur * sT;               // au-delà : en couronne, au bord
  for (let k = 0; places.length < n; k++) {
    const a = Math.PI * (0.15 + 0.7 * ((k * 0.618) % 1)) * (k % 2 ? 1 : -1) + (k % 2 ? 0 : Math.PI);
    places.push({ dx: Math.cos(a) * W * 0.62, dy: Math.sin(a) * V * 0.55 + (k % 3 - 1) * hT, echelle: sT });
  }
  return places.slice(0, n);
}

// Les places organiques (6 déc., Perig) : chaque venue garde le côté d'où elle
// vient (direction de sa place d'origine vue de l'appelante, donc l'ordre en X et
// en Y), et sa ressemblance se dit par la profondeur seule : la plus parente
// presque au Z de l'appelante, les autres plus loin derrière. Aucune taille ne
// change : seule la distance fait paraître plus petit (principe cardinal).
//
// venues : [{ dx, dy, score }] — dx, dy : écart d'origine à l'appelante (monde) ;
// score : 0 à 1 (1 : la plus parente). hauteur : hauteur de l'appelante (monde) ;
// dCam : distance de la caméra à l'appelante ; aspect : largeur / hauteur de
// l'écran ; part : part de l'écran qu'occupe l'appelante ; rapport : largeur /
// hauteur d'une carte. Rend [{ dx, dy, dz, a }] (a : taille apparente relative).
export const APPARENT_MAX = 0.78, APPARENT_MIN = 0.3;
// recul(a) : de combien reculer (monde) pour paraître a fois l'appelante ; par
// défaut la perspective seule ; Florilège y ajoute la distorsion de l'espace en Z.
export function placesOrganiques(venues, { hauteur, dCam, aspect, part, rapport, recul = a => dCam * (1 / a - 1) }) {
  const n = venues.length;
  if (!n) return [];
  // en unités de la hauteur de l'appelante, dans son plan (ce que voit l'écran)
  const demiH = 0.5 / part, demiW = demiH * aspect;
  const w0 = 0.5 * rapport, h0 = 0.5, g = 0.04;
  const p = venues.map(v => {
    const s = Math.max(0, Math.min(1, v.score ?? 0.5));
    const a = APPARENT_MIN + (APPARENT_MAX - APPARENT_MIN) * s;
    const D = Math.hypot(v.dx, v.dy) / hauteur;
    let ux = v.dx / hauteur, uy = v.dy / hauteur;
    if (D < 1e-6) { ux = 0; uy = 1; } else { ux /= D; uy /= D; }
    const wa = w0 * a, ha = h0 * a;
    // juste dégagée de l'appelante dans sa direction, un peu plus loin si elle vient de loin
    const t = Math.min(Math.abs(ux) > 1e-6 ? (w0 + wa + g) / Math.abs(ux) : Infinity, Math.abs(uy) > 1e-6 ? (h0 + ha + g) / Math.abs(uy) : Infinity)
      + 0.06 * Math.log10(1 + D);
    return { x: ux * t, y: uy * t, wa, ha, a };
  });
  // elles s'écartent l'une de l'autre sans se recouvrir, et restent à l'écran
  const borner = q => {
    q.x = Math.max(-demiW + q.wa * 0.6, Math.min(demiW - q.wa * 0.6, q.x));
    q.y = Math.max(-demiH + q.ha * 0.6, Math.min(demiH - q.ha * 0.6, q.y));
  };
  for (let it = 0; it < 40; it++) {
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const A = p[i], B = p[j];
      const ox = A.wa + B.wa + g - Math.abs(A.x - B.x), oy = A.ha + B.ha + g - Math.abs(A.y - B.y);
      if (ox <= 0 || oy <= 0) continue;
      // le moins coûteux des deux axes ; la plus parente bouge moins
      const fa = B.a / (A.a + B.a), fb = 1 - fa;
      if (ox < oy) { const sx = A.x < B.x ? -1 : 1; A.x += sx * ox * fa; B.x -= sx * ox * fb; }
      else { const sy = A.y < B.y ? -1 : 1; A.y += sy * oy * fa; B.y -= sy * oy * fb; }
    }
    p.forEach(borner);
  }
  // du plan de l'appelante à la profondeur : plus loin, l'écart grandit d'autant
  return p.map(q => {
    const dz = recul(q.a);
    const k = (dCam + dz) / dCam;
    return { dx: q.x * hauteur * k, dy: q.y * hauteur * k, dz: -dz, a: q.a };
  });
}

// Un trajet qui vient de loin, en deux temps : hors de la vue, la distance fond
// comme un logarithme (les années se franchissent en un instant) ; puis, à partir
// de `rvis` (le bord de ce que montre le regard), elle entre, ralentit et se pose,
// la route tournant doucement. Z glisse pendant ce second temps.
const PART_LOIN = 0.4;    // part de la durée à franchir les années (la caméra la suit, le champ s'élargit)
function surTrajet(a, maintenant) {
  const u = Math.max(0, Math.min(1, (maintenant - a.debut) / a.duree));
  const rv = Math.min(a.rvis, a.L0);
  let r, e = 0;
  if (u < PART_LOIN && a.L0 > rv) {
    const w = u / PART_LOIN;
    r = rv * Math.pow(a.L0 / rv, 1 - w * w);
  } else {
    const v = a.L0 > rv ? (u - PART_LOIN) / (1 - PART_LOIN) : u;
    e = 1 - Math.pow(1 - v, 3);
    r = rv * (1 - e);
  }
  const ang = a.ang0 + a.courbe * Math.sin(Math.PI * e);
  return { x: a.c.x + Math.cos(ang) * r, y: a.c.y + Math.sin(ang) * r, z: a.o.z + (a.c.z - a.o.z) * e, ech: a.e0 + (a.c.echelle - a.e0) * e, u };
}

export function creerBallet() {
  const m = new Map();   // i → mobile

  function partir(i, depuis, vers, delai, maintenant, courbe) {
    const a = m.get(i) || { p: { ...depuis }, v: { x: 0, y: 0, z: 0 }, e: depuis.echelle };
    a.o = { ...a.p }; a.c = { ...vers }; a.debut = maintenant + delai; a.courbe = courbe;
    m.set(i, a);
    return a;
  }

  return {
    // venues : [{ i, chez: {x,y,z,echelle} (sa place), vers: {x,y,z,echelle} }], dans l'ordre d'arrivée
    appeler(venues, maintenant, { intervalle = 0.38 } = {}) {
      const gardes = new Set(venues.map(v => v.i));
      for (const [i, a] of m) if (!gardes.has(i)) { partir(i, a.p, a.chez, Math.random() * 0.3, maintenant, (Math.random() < 0.5 ? -1 : 1) * 0.25); a.rentre = true; }
      venues.forEach((v, r) => {
        const a = partir(v.i, m.get(v.i)?.p || v.chez, v.vers, r * intervalle, maintenant, (r % 2 ? 1 : -1) * (0.35 + r * 0.06));
        a.chez = { ...(m.get(v.i)?.chez || v.chez) }; a.rentre = false;
      });
    },
    // venues de loin : [{ i, chez, vers, delai, duree, courbe, rvis }] (secondes ; rvis :
    // distance à l'arrivée où la venue entre dans le regard)
    accourir(venues, maintenant) {
      const gardes = new Set(venues.map(v => v.i));
      for (const [i, a] of m) if (!gardes.has(i)) { partir(i, a.p, a.chez, Math.random() * 0.3, maintenant, (Math.random() < 0.5 ? -1 : 1) * 0.25); a.rentre = true; a.trajet = false; }
      for (const v of venues) {
        const avant = m.get(v.i);
        const a = partir(v.i, avant?.p || v.chez, v.vers, v.delai, maintenant, v.courbe);
        a.chez = { ...(avant?.chez || v.chez) }; a.rentre = false;
        a.trajet = true; a.duree = v.duree; a.rvis = v.rvis;
        a.L0 = Math.hypot(a.o.x - a.c.x, a.o.y - a.c.y);
        a.ang0 = Math.atan2(a.o.y - a.c.y, a.o.x - a.c.x);
        a.e0 = a.e;   // sa taille en partant ; elle prend celle du Z où elle arrive, avec lui
      }
    },
    // la personne la tient (pixels convertis en x, y de l'espace par florilege.js) : elle
    // reste où le doigt la pose ; glisser : elle y va d'elle-même (lâchée d'un geste vif)
    tenir(i, x, y, maintenant, { glisser = false } = {}) {
      const a = m.get(i);
      if (!a) return;
      a.trajet = false; a.courbe = 0; a.debut = maintenant;
      a.c = { ...a.c, x, y };
      if (!glisser) { a.p = { ...a.p, x, y }; a.v = { x: 0, y: 0, z: 0 }; }
      a.o = { ...a.p };
    },
    // elle seule rentre chez elle
    renvoyer(i, maintenant) {
      const a = m.get(i);
      if (!a) return;
      partir(i, a.p, a.chez, 0, maintenant, (Math.random() < 0.5 ? -1 : 1) * 0.2);
      a.rentre = true; a.trajet = false;
    },
    chez: i => m.get(i)?.chez,
    // chacune reprend sa place
    retour(maintenant) {
      for (const [i, a] of m) { partir(i, a.p, a.chez, Math.random() * 0.4, maintenant, (Math.random() < 0.5 ? -1 : 1) * 0.3); a.rentre = true; a.trajet = false; }
    },
    // avance d'un pas ; poser(i, x, y, z, echelle) pour chacune ; rend le nombre de mobiles
    pas(dt, maintenant, poser) {
      for (const [i, a] of m) {
        if (a.trajet) {
          const q = surTrajet(a, maintenant);
          if (q.u >= 1) { a.trajet = false; a.p = { ...a.c }; a.v = { x: 0, y: 0, z: 0 }; a.e = a.c.echelle; }
          else { a.p = { x: q.x, y: q.y, z: q.z }; a.e = q.ech; poser(i, q.x, q.y, q.z, q.ech); continue; }
        }
        if (maintenant >= a.debut) {
          for (const k of ['x', 'y', 'z']) { a.v[k] += (-K * (a.p[k] - a.c[k]) - C * a.v[k]) * dt; a.p[k] += a.v[k] * dt; }
          a.e += (a.c.echelle - a.e) * Math.min(1, dt * K_TAILLE);
        }
        // la courbe : un décalage perpendiculaire au trajet, nul aux deux bouts
        const dx = a.c.x - a.o.x, dy = a.c.y - a.o.y, L = Math.hypot(dx, dy) || 1;
        const u = Math.max(0, Math.min(1, ((a.p.x - a.o.x) * dx + (a.p.y - a.o.y) * dy) / (L * L)));
        const off = Math.sin(Math.PI * u) * a.courbe * L;
        const fini = Math.hypot(a.p.x - a.c.x, a.p.y - a.c.y, a.p.z - a.c.z) < 1e-4 * (1 + L) && Math.hypot(a.v.x, a.v.y, a.v.z) < 1e-3 * (1 + L);
        if (a.rentre && fini) { poser(i, a.chez.x, a.chez.y, a.chez.z, a.chez.echelle); m.delete(i); continue; }
        poser(i, a.p.x + (-dy / L) * off, a.p.y + (dx / L) * off, a.p.z, a.e);
      }
      return m.size;
    },
    indices: () => m.keys(),
    vider: () => m.clear(),   // la carte est reconstruite : plus personne en route
    bouge: i => m.has(i),
    // où en est le trajet de i : 0 au départ, 1 arrivé (ou immobile)
    progres(i, maintenant) {
      const a = m.get(i);
      if (!a) return 1;
      if (maintenant < a.debut) return 0;
      if (a.trajet) return surTrajet(a, maintenant).u;
      const L = Math.hypot(a.c.x - a.o.x, a.c.y - a.o.y, a.c.z - a.o.z);
      return L ? Math.max(0, Math.min(1, 1 - Math.hypot(a.p.x - a.c.x, a.p.y - a.c.y, a.p.z - a.c.z) / L)) : 1;
    },
    actif: () => m.size > 0,
    // vrai si toutes les venues sont rentrées ou en train de rentrer
    rentre: () => [...m.values()].every(a => a.rentre),
  };
}
