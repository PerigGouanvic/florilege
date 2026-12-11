// Le lasso dans Florilège (comme celui de la pastille par-dessus l'écran) :
// appui long sur Flora, puis on la promène autour de quelques mots d'une
// fenêtre à roulette. Un trait doré la suit ; lâchée, la boucle se ferme et
// les mots entourés sont rendus : { f, k, texte, portes } (la fenêtre, son tour, le
// texte entouré, du premier au dernier mot pris dans la boucle, et les portes prises :
// renvois [n] { n } et liens { url, texte }).
// Sans mots pris, les cartes entourées (Perig, 11 déc. : effacer « passerait par
// Flora avec le lasso ») : cartes(boucle) les trouve, entoure(liste) les reçoit.
//
//   const l = creerLasso({ fenetres: () => [f, …], choisi: ({ f, k, texte }) => …, rien: () => …,
//                          cartes: boucle => [i, …], entoure: [i, …] => … });
//   l.debut(x, y) ; l.suivre(x, y) ; l.fin()

const NS = 'http://www.w3.org/2000/svg';

// un point dans un polygone (lancer de rayon)
export function dedans(x, y, pts) {
  let oui = false;
  for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) {
    const [xa, ya] = pts[a], [xb, yb] = pts[b];
    if ((ya > y) !== (yb > y) && x < (xb - xa) * (y - ya) / (yb - ya) + xa) oui = !oui;
  }
  return oui;
}

export function creerLasso({ fenetres, choisi, rien = () => {}, cartes = () => [], entoure = () => {} }) {
  let svg = null, trace = null, pts = [];

  function debut(x, y) {
    effacer();
    svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'lasso-carte');
    Object.assign(svg.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', zIndex: '18', pointerEvents: 'none', transition: 'opacity 0.18s' });
    svg.innerHTML = '<defs><filter id="lasso-lueur"><feGaussianBlur stdDeviation="3"/></filter></defs>';
    const lueur = document.createElementNS(NS, 'path'); lueur.setAttribute('filter', 'url(#lasso-lueur)');
    trace = document.createElementNS(NS, 'path');
    for (const [p, l, o] of [[lueur, 7, 0.55], [trace, 3, 1]]) {
      p.setAttribute('fill', 'none'); p.setAttribute('stroke', '#e8c468'); p.setAttribute('stroke-width', l);
      p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round'); p.setAttribute('stroke-opacity', o);
      svg.append(p);
    }
    trace.lueur = lueur;
    document.body.append(svg);
    pts = [[x, y]];
    dessiner();
  }
  function suivre(x, y) {
    if (!svg) return;
    const [px, py] = pts[pts.length - 1];
    if (Math.hypot(x - px, y - py) < 4) return;
    pts.push([x, y]);
    dessiner();
  }
  function dessiner(ferme = false) {
    const d = 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L') + (ferme ? ' Z' : '');
    trace.setAttribute('d', d); trace.lueur.setAttribute('d', d);
    if (ferme) trace.setAttribute('fill', 'rgba(232,196,104,0.12)');
  }
  function effacer() { if (svg) svg.remove(); svg = null; trace = null; }

  function fin() {
    if (!svg) return;
    dessiner(true);
    // il s'efface aussitôt (Perig, 7 déc. : resté par-dessus, il ne suivait plus sa sélection) ;
    // les mots pris restent marqués en or dans leur fenêtre
    const s = svg; s.style.transition = 'opacity 0.18s'; requestAnimationFrame(() => { s.style.opacity = '0'; }); setTimeout(() => s.remove(), 260);
    svg = null;
    const choix = pts.length >= 3 ? lire(pts) : null;
    if (choix) { choisi(choix); return; }
    const prises = pts.length >= 3 ? cartes(pts) : [];
    if (prises.length) entoure(prises); else rien();
  }

  // les mots des fenêtres pris dans la boucle ; on garde le tour qui en a le plus
  function lire(boucle) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of boucle) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    let meilleur = null;
    for (const f of fenetres()) {
      if (!f || !f.el || !f.el.classList.contains('visible')) continue;
      for (const tour of f.el.querySelectorAll('.tour')) {
        const rt = tour.getBoundingClientRect();
        if (rt.right < x0 || rt.left > x1 || rt.bottom < y0 || rt.top > y1) continue;
        const pris = motsPris(tour, boucle, [x0, y0, x1, y1]);
        if (pris && (!meilleur || pris.n > meilleur.n)) meilleur = { f, k: +tour.dataset.k, ...pris };
      }
    }
    return meilleur && meilleur.texte ? { f: meilleur.f, k: meilleur.k, texte: meilleur.texte, portes: meilleur.portes } : null;
  }

  // dans un tour : le texte du premier au dernier mot dont le centre est dans la boucle
  function motsPris(tour, boucle, [x0, y0, x1, y1]) {
    const r = document.createRange();
    const marche = document.createTreeWalker(tour, NodeFilter.SHOW_TEXT);
    let premier = null, dernier = null, n = 0;
    for (let t = marche.nextNode(); t; t = marche.nextNode()) {
      const el = t.parentElement;
      if (!el) continue;
      const re = el.getBoundingClientRect();
      if (re.right < x0 || re.left > x1 || re.bottom < y0 || re.top > y1) continue;
      const v = t.nodeValue, mot = /[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu;
      let m;
      while ((m = mot.exec(v))) {
        r.setStart(t, m.index); r.setEnd(t, m.index + m[0].length);
        const b = r.getBoundingClientRect();
        if (!b.width || !dedans(b.left + b.width / 2, b.top + b.height / 2, boucle)) continue;
        if (!premier) premier = [t, m.index];
        dernier = [t, m.index + m[0].length];
        n++;
      }
    }
    if (!premier) return null;
    r.setStart(premier[0], premier[1]); r.setEnd(dernier[0], dernier[1]);
    // les portes : dans le passage pris, ou dans la boucle (un renvoi juste après le dernier mot)
    const portes = [], vues = new Set();
    for (const p of tour.querySelectorAll('.renvoi, a[href]')) {
      const b = p.getBoundingClientRect();
      if (!r.intersectsNode(p) && !(b.width && dedans(b.left + b.width / 2, b.top + b.height / 2, boucle))) continue;
      const porte = p.classList.contains('renvoi') ? { n: +p.dataset.n } : { url: p.href, texte: p.textContent.trim() };
      const cle = porte.url || 'n' + porte.n;
      if (!vues.has(cle)) { vues.add(cle); portes.push(porte); }
    }
    // le texte, sans les numéros des renvois (« en mai 1 » → « en mai »)
    const copie = r.cloneContents();
    for (const x of copie.querySelectorAll('.renvoi')) x.remove();
    return { n, texte: copie.textContent.replace(/\s+/g, ' ').replace(/\s+([.,;:!?])/g, '$1').trim(), portes };
  }

  return { debut, suivre, fin, effacer };
}
