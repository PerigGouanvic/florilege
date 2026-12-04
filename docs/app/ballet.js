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
    // chacune reprend sa place
    retour(maintenant) {
      for (const [i, a] of m) { partir(i, a.p, a.chez, Math.random() * 0.4, maintenant, (Math.random() < 0.5 ? -1 : 1) * 0.3); a.rentre = true; }
    },
    // avance d'un pas ; poser(i, x, y, z, echelle) pour chacune ; rend le nombre de mobiles
    pas(dt, maintenant, poser) {
      for (const [i, a] of m) {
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
      const L = Math.hypot(a.c.x - a.o.x, a.c.y - a.o.y, a.c.z - a.o.z);
      return L ? Math.max(0, Math.min(1, 1 - Math.hypot(a.p.x - a.c.x, a.p.y - a.c.y, a.p.z - a.c.z) / L)) : 1;
    },
    actif: () => m.size > 0,
    // vrai si toutes les venues sont rentrées ou en train de rentrer
    rentre: () => [...m.values()].every(a => a.rentre),
  };
}
