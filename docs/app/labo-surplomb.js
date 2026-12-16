// Le labo du surplomb (Perig, 16 déc. : « évaluer comment une carte en surplomb peut
// couvrir un groupe de cartes sans que ça nous contraigne trop à descendre pour voir
// celles en dessous » ; sa crainte : « que l'écart en z soit insuffisant et que tout
// fasse des grosses piles qui cachent pour de vrai »).
//
// Dans l'espace inventé seulement (?visite=1&labo=surplomb, ou « labo surplomb » dit à
// Flora) : un panneau d'essai, qui n'est pas une carte, posé au-dessus de l'amas le plus
// serré de l'endroit regardé. Des curseurs règlent sa taille et son altitude (la règle
// de Florilège, où l'altitude suit la taille, jusqu'à six fois plus haut) ; il peut
// s'effacer quand on approche de son altitude, en gardant ses fils vers les cartes qu'il
// couvre ; des boutons font voler la vue de loin, juste au-dessus, dessous, et l'inclinent.
// Une ligne dit ce que l'écran montre : combien de cartes, combien du groupe, combien
// cachées par le panneau.
//
// ctx (florilege.js) : { THREE, scene, camera, S(), vue, ex(), N(), TAN, H, L, AVANCE, K_PROF,
// volerVers, rafraichir() }.

const TAILLE_GROUPE = 15;

export function ouvrir(ctx) {
  const { THREE, scene, camera, vue, TAN, H, L, AVANCE, K_PROF } = ctx;
  const etat = { taille: 1.15, monte: 1, fondu: true, groupe: [], c: null, opacite: 1, n: 0 };
  const objets = new THREE.Group();
  objets.renderOrder = 10;
  scene.add(objets);

  // ── l'amas le plus serré près de l'endroit regardé ──
  function choisirGroupe() {
    const ex = ctx.ex(), N = ctx.N(), S = ctx.S();
    const cx = vue.x * ex, cy = vue.y, rayonVue = Math.max(4, vue.dist * TAN * 1.5);
    const cote = 1.2, cases = new Map();
    for (let i = 0; i < N; i++) {
      const s = S[i]; if (!s) continue;
      const k = Math.floor(s.x * ex / cote) + ':' + Math.floor(s.y / cote);
      const c = cases.get(k) || { n: 0, x: 0, y: 0 };
      c.n++; c.x += s.x * ex; c.y += s.y; cases.set(k, c);
    }
    // l'amas le plus serré de l'endroit regardé, s'il en a un ; sinon de tout l'espace
    let ici = null, partout = null;
    for (const c of cases.values()) {
      if (!partout || c.n > partout.n) partout = c;
      const dedans = Math.abs(c.x / c.n - cx) < rayonVue && Math.abs(c.y / c.n - cy) < rayonVue;
      if (dedans && (!ici || c.n > ici.n)) ici = c;
    }
    const meilleure = ici && ici.n >= 6 ? ici : partout;
    if (!meilleure) return [];
    const mx = meilleure.x / meilleure.n, my = meilleure.y / meilleure.n;
    const proches = [];
    for (let i = 0; i < N; i++) {
      const s = S[i]; if (!s) continue;
      proches.push([Math.hypot(s.x * ex - mx, s.y - my), i]);
    }
    proches.sort((a, b) => a[0] - b[0]);
    return proches.slice(0, TAILLE_GROUPE).map(p => p[1]);
  }

  function boiteDuGroupe() {
    const ex = ctx.ex(), S = ctx.S();
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z = -Infinity;
    for (const i of etat.groupe) {
      const s = S[i], e = s.echelle || 1;
      x0 = Math.min(x0, s.x * ex - L * e / 2); x1 = Math.max(x1, s.x * ex + L * e / 2);
      y0 = Math.min(y0, s.y - H * e / 2); y1 = Math.max(y1, s.y + H * e / 2);
      z = Math.max(z, s.z || 0);
    }
    return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0, z };
  }

  // ── le panneau, ses bords, ses fils, et les cartes du groupe cerclées d'or ──
  const toile = document.createElement('canvas');
  const texture = new THREE.CanvasTexture(toile);
  const matPanneau = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const panneau = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), matPanneau);
  panneau.renderOrder = 11;
  const matBord = new THREE.LineBasicMaterial({ color: 0xffd678, transparent: true });
  const bord = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-0.5, -0.5, 0), new THREE.Vector3(0.5, -0.5, 0), new THREE.Vector3(0.5, 0.5, 0), new THREE.Vector3(-0.5, 0.5, 0)]), matBord);
  panneau.add(bord);
  const matFils = new THREE.LineBasicMaterial({ color: 0xffd678, transparent: true, opacity: 0.35, depthWrite: false });
  const fils = new THREE.LineSegments(new THREE.BufferGeometry(), matFils);
  const matCercles = new THREE.LineBasicMaterial({ color: 0xffd678, transparent: true, opacity: 0.8 });
  const cercles = new THREE.LineSegments(new THREE.BufferGeometry(), matCercles);
  objets.add(panneau, fils, cercles);

  function peindreToile(w, h) {
    const W = 512, Hp = Math.max(128, Math.min(1024, Math.round(512 * h / Math.max(w, 1e-6))));
    toile.width = W; toile.height = Hp;
    const g = toile.getContext('2d');
    g.fillStyle = 'rgba(22,24,34,0.94)'; g.fillRect(0, 0, W, Hp);
    g.fillStyle = '#f3ecd9'; g.font = '600 34px system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText('Panneau couvrant', W / 2, Hp / 2 - 14);
    g.font = '24px system-ui, sans-serif'; g.fillStyle = '#ffd678';
    g.fillText(`essai · il couvre ${etat.groupe.length} cartes`, W / 2, Hp / 2 + 26);
    texture.needsUpdate = true;
  }

  function poser() {
    if (!etat.groupe.length) return;
    const b = boiteDuGroupe();
    const w = Math.max(b.w, 0.5) * etat.taille, h = Math.max(b.h, 0.8) * etat.taille;
    // la règle de Florilège : la taille × e^(0,45 p), à 1,2 p devant le plan
    const p = Math.max(0.25, Math.log(h / H) / K_PROF);
    const altLiee = AVANCE * p, alt = altLiee * etat.monte;
    etat.c = { ...b, w, h, alt, altLiee, p, zp: b.z + alt };
    panneau.position.set(b.cx, b.cy, b.z + alt);
    panneau.scale.set(w, h, 1);
    peindreToile(w, h);
    const ex = ctx.ex(), S = ctx.S(), pf = [], pc = [];
    for (const i of etat.groupe) {
      const s = S[i], e = s.echelle || 1, x = s.x * ex, y = s.y, z = (s.z || 0) + 0.002;
      pf.push(b.cx, b.cy, b.z + alt, x, y, z);
      const a = L * e / 2 + 0.03, d = H * e / 2 + 0.03;
      const coins = [[x - a, y - d], [x + a, y - d], [x + a, y + d], [x - a, y + d]];
      for (let k = 0; k < 4; k++) { const u = coins[k], v = coins[(k + 1) % 4]; pc.push(u[0], u[1], z, v[0], v[1], z); }
    }
    fils.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pf, 3));
    cercles.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pc, 3));
    dire();
    ctx.rafraichir();
  }

  // ── ce que l'écran montre ──
  const v3 = new THREE.Vector3();
  const versEcran = (x, y, z) => { v3.set(x, y, z).project(camera); return { x: v3.x, y: v3.y, devant: v3.z < 1 && v3.z > -1 }; };
  function dansQuad(p, q) {   // q : quatre coins dans l'ordre
    let signe = 0;
    for (let k = 0; k < 4; k++) {
      const a = q[k], b = q[(k + 1) % 4];
      const c = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
      if (c !== 0) { if (signe && Math.sign(c) !== signe) return false; signe = Math.sign(c); }
    }
    return true;
  }
  function mesurer() {
    if (!etat.c) return null;
    const ex = ctx.ex(), N = ctx.N(), S = ctx.S(), c = etat.c;
    const camAuDessus = camera.position.z > c.zp;
    const quad = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([u, v]) => versEcran(c.cx + u * c.w, c.cy + v * c.h, c.zp));
    const cache = camAuDessus && etat.opacite > 0.5 && quad.every(q => q.devant);
    let ecran = 0, caches = 0, groupe = 0, groupeCache = 0;
    const dansGroupe = new Set(etat.groupe);
    for (let i = 0; i < N; i++) {
      const s = S[i]; if (!s) continue;
      const e = versEcran(s.x * ex, s.y, s.z || 0);
      if (!e.devant || Math.abs(e.x) > 1 || Math.abs(e.y) > 1) continue;
      ecran++;
      const g = dansGroupe.has(i); if (g) groupe++;
      if (cache && dansQuad(e, quad)) { caches++; if (g) groupeCache++; }
    }
    return { ecran, caches, groupe, groupeCache, hauteur: camera.position.z - c.z, au: camera.position.z - c.zp };
  }

  // ── le bandeau du labo ──
  const el = document.createElement('div');
  el.id = 'labo-surplomb';
  el.style.cssText = 'position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom, 0px) + 8px);z-index:45;'
    + 'background:rgba(18,20,28,0.94);color:#f3ecd9;border:1px solid rgba(255,214,120,0.6);border-radius:14px;'
    + 'padding:8px 12px;font:13px/1.35 system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,0.5)';
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'touchend', 'wheel', 'click']) el.addEventListener(t, e => e.stopPropagation());
  el.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
      <b style="color:#ffd678">Labo du surplomb</b>
      <span><button data-b="autre">Autre groupe</button> <button data-b="replier">▾</button></span>
    </div>
    <div data-corps>
      <label style="display:flex;gap:8px;align-items:center;margin-top:6px">Taille <input data-r="taille" type="range" min="0" max="100" style="flex:1"><span data-v="taille"></span></label>
      <label style="display:flex;gap:8px;align-items:center">Altitude <input data-r="monte" type="range" min="0" max="100" style="flex:1"><span data-v="monte"></span></label>
      <label style="display:flex;gap:8px;align-items:center"><input data-r="fondu" type="checkbox"> S'efface quand on approche de son altitude</label>
      <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:6px">
        <button data-b="loin">De loin</button><button data-b="dessus">Juste au-dessus</button><button data-b="dessous">Dessous</button><button data-b="incliner">Incliner</button>
      </div>
    </div>
    <div data-mesure style="margin-top:6px;color:#cfc8b6"></div>`;
  for (const b of el.querySelectorAll('button')) b.style.cssText = 'background:none;border:0;color:#ffd678;font:600 14px system-ui,sans-serif;padding:4px 0';
  document.body.append(el);
  const $ = s => el.querySelector(s);
  const curseurTaille = $('[data-r="taille"]'), curseurMonte = $('[data-r="monte"]'), caseFondu = $('[data-r="fondu"]');
  // taille : de 0,6 à 2 fois le groupe ; altitude : de 1 (la règle) à 6 fois, en échelle log
  const tailleDe = v => 0.6 * Math.pow(2 / 0.6, v / 100), monteDe = v => Math.pow(6, v / 100);
  curseurTaille.value = Math.round(100 * Math.log(etat.taille / 0.6) / Math.log(2 / 0.6));
  curseurMonte.value = 0; caseFondu.checked = etat.fondu;
  curseurTaille.addEventListener('input', () => { etat.taille = tailleDe(+curseurTaille.value); poser(); });
  curseurMonte.addEventListener('input', () => { etat.monte = monteDe(+curseurMonte.value); poser(); });
  caseFondu.addEventListener('change', () => { etat.fondu = caseFondu.checked; ctx.rafraichir(); });
  function dire() {
    $('[data-v="taille"]').textContent = `×${etat.taille.toFixed(2).replace('.', ',')}`;
    $('[data-v="monte"]').textContent = etat.monte < 1.02 ? 'la règle' : `×${etat.monte.toFixed(1).replace('.', ',')}`;
  }
  const ex0 = () => ctx.ex();
  const voler = (dist, incl = vue.incl) => {
    const c = etat.c; if (!c) return Promise.resolve();
    return ctx.volerVers({ x: c.cx / ex0(), y: c.cy, z: c.z, dist, incl }, 1400);
  };
  const actions = {
    autre: () => { etat.groupe = choisirGroupe(); poser(); },
    replier: () => { const corps = $('[data-corps]'); corps.hidden = !corps.hidden; $('[data-b="replier"]').textContent = corps.hidden ? '▴' : '▾'; },
    loin: () => voler(etat.c.alt + 4 * Math.max(etat.c.h, etat.c.w / camera.aspect) / (2 * TAN)),
    dessus: () => voler(etat.c.alt + 0.6 * etat.c.h / (2 * TAN)),
    dessous: () => voler(etat.c.alt * 0.85),
    incliner: () => voler(vue.dist, vue.incl > 0.3 ? 0 : 0.9),
  };
  for (const b of el.querySelectorAll('[data-b]')) b.addEventListener('click', () => actions[b.dataset.b]?.());

  // ── à chaque image : l'effacement ; toutes les dix : la mesure ──
  function image() {
    if (!etat.c) return;
    const dz = camera.position.z - etat.c.zp, a = etat.c.h;   // l'effacement se mesure à la taille du panneau
    const lisse = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
    etat.opacite = etat.fondu ? (dz <= 0 ? 0.06 : 0.06 + 0.88 * lisse(0.15 * a, 1.0 * a, dz)) : 0.94;
    matPanneau.opacity = etat.opacite;
    matBord.opacity = Math.max(0.5, etat.opacite);
    matFils.opacity = etat.fondu ? 0.25 + 0.6 * (1 - etat.opacite) : 0.3;
    if (++etat.n % 10) return;
    const m = mesurer(); if (!m) return;
    const r = m.hauteur > 0 ? (2 * m.hauteur * TAN / etat.c.h) : 0;
    $('[data-mesure]').textContent = `À l'écran : ${m.ecran} cartes, dont ${m.groupe}/${etat.groupe.length} du groupe · cachées par le panneau : ${m.caches}`
      + ` · caméra ${m.au >= 0 ? 'au-dessus' : 'sous'} le panneau · l'écran fait ${r.toFixed(1).replace('.', ',')} fois la hauteur du panneau`;
    etat.derniere = m;
  }

  etat.groupe = choisirGroupe();
  poser();
  if (etat.c) actions.loin();
  return {
    image,
    etat: () => ({ groupe: [...etat.groupe], c: etat.c && { ...etat.c }, opacite: etat.opacite, fondu: etat.fondu, taille: etat.taille, monte: etat.monte, mesure: etat.derniere || null }),
    regler: ({ taille, monte, fondu } = {}) => {
      if (taille != null) { etat.taille = taille; curseurTaille.value = Math.round(100 * Math.log(taille / 0.6) / Math.log(2 / 0.6)); }
      if (monte != null) { etat.monte = monte; curseurMonte.value = Math.round(100 * Math.log(monte) / Math.log(6)); }
      if (fondu != null) { etat.fondu = fondu; caseFondu.checked = fondu; }
      poser();
    },
    actions,
  };
}
