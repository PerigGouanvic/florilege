// La mise en page d'une carte écrite, la même de loin et de près.
//
// À quoi ça sert : de près, une carte est une page vivante (du HTML) ; de loin, une image
// peinte. Deux dessins qui se cherchaient : de loin le texte coulait d'un seul bloc, de près
// il avait ses gras, ses paragraphes, ses liens (Perig, 25 déc. : « ceux de proche sont plus
// beaux »). Ici, le texte lu par texte-riche.js (lireBlocs) est posé ligne par ligne aux
// mesures du CSS de la page (index.html, flora.css). La carte peint ces lignes ; la page
// prend la taille de texte trouvée ici. Changer une marge d'un côté : la changer de l'autre.
//
// Tout est en « em » (la taille du texte de la carte) : une mise en page vaut à toute échelle.
// `mesurer(texte, style)` rend la largeur d'un texte en em ; style : { gras, italique, code }.

const PARA = 0.55;                              // la marge sous un paragraphe, une liste, une citation (.md)
const TITRES = { 1: 1.22, 2: 1.1, 3: 1 };       // .md h3, h4, h5
export const CODE = { taille: 0.9, marge: 0.25 };
export const LISTE = 1.3, CITATION = 0.8, TRAIT = 0.05;

// Où une ligne peut se couper, en plus des espaces : après un trait d'union (« pré-|traduit »,
// jamais « -5 »), un tiret, un point d'interrogation collé à une lettre ; autour d'un emoji.
const COUPES = /(?<=\p{L}-)(?=\p{L})|(?<=[A-Za-z0-9]-)(?=\d)|(?<=[–—])|(?=—)|(?<=\?)(?=\p{L})|(?<=[\p{Extended_Pictographic}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\uFE0F])(?=[\p{L}\p{Extended_Pictographic}])|(?<=\p{L})(?=\p{Extended_Pictographic})/u;

// Des morceaux (lireLigne) → des bouts de texte d'un seul style.
function aplatir(morceaux, style, sortie = []) {
  for (const x of morceaux) {
    if (typeof x === 'string') { if (x) sortie.push({ x, style }); continue; }
    if (x.k === 'img') { if (x.alt) sortie.push({ x: `[${x.alt}]`, style }); continue; }
    const s = { ...style };
    if (x.k === 'strong') s.gras = true; else if (x.k === 'em') s.italique = true; else if (x.k === 's') s.barre = true;
    else if (x.k === 'a') s.lien = true; else if (x.k === 'code') s.code = true;
    aplatir(x.e, s, sortie);
  }
  return sortie;
}

// Une ligne du texte → des mots (ce qui ne se coupe pas), chacun fait de bouts mesurés,
// avec l'espace qui le précède. `espaces` : les espaces de suite comptent (white-space: pre-wrap).
function enMots(morceaux, base, mesurer, espaces) {
  const mots = [];
  let mot = null, blanc = 0, esp = '';
  const ajouter = (t, style, neuf) => {
    if (neuf || !mot) { mot = { blanc, esp, l: 0, bouts: [] }; mots.push(mot); blanc = 0; esp = ''; }
    const l = mesurer(t, style);
    mot.bouts.push({ t, style, l }); mot.l += l;
  };
  for (const { x, style } of aplatir(morceaux, base)) {
    if (style.code) { ajouter(x, style, false); mot.l += 2 * CODE.marge * CODE.taille; mot.bouts[mot.bouts.length - 1].l += 2 * CODE.marge * CODE.taille; continue; }
    for (const p of x.split(/([ \t]+)/)) {
      if (!p) continue;
      if (/^[ \t]/.test(p)) {
        const n = espaces ? p.length : blanc ? 0 : 1;
        blanc += n * mesurer(' ', style); esp += ' '.repeat(n); mot = null; continue;
      }
      p.split(COUPES).forEach((q, k) => { if (q) ajouter(q, style, k > 0); });
    }
  }
  if (!espaces && mots.length) { mots[0].blanc = 0; mots[0].esp = ''; }
  return mots;
}

// Un mot plus long que la ligne (une adresse) : coupé là où il déborde (overflow-wrap: anywhere).
function casser(mot, large, mesurer) {
  const parts = [];
  let part = { blanc: mot.blanc, esp: mot.esp, l: 0, bouts: [] };
  for (const b of mot.bouts) {
    if (b.style.code) { part.bouts.push(b); part.l += b.l; continue; }
    let reste = Array.from(b.t);
    while (reste.length) {
      const place = large - part.l;
      let bas = 0, haut = reste.length;   // le plus de lettres qui tiennent
      while (bas < haut) { const m = (bas + haut + 1) >> 1; if (mesurer(reste.slice(0, m).join(''), b.style) <= place) bas = m; else haut = m - 1; }
      if (!bas && !part.bouts.length) bas = 1;
      if (bas) { const t = reste.slice(0, bas).join(''), l = mesurer(t, b.style); part.bouts.push({ t, style: b.style, l }); part.l += l; reste = reste.slice(bas); }
      if (reste.length) { parts.push(part); part = { blanc: 0, esp: '', l: 0, bouts: [] }; }
    }
  }
  if (part.bouts.length) parts.push(part);
  return parts;
}

// Des mots → des lignes de bouts placés : [{ bouts: [{ t, style, x, l }], fin }].
function enLignes(mots, place, mesurer, combien = Infinity) {   // `combien` : au-delà, la carte est pleine
  const lignes = [], large = place * 1.001;   // le navigateur arrondit un peu en dessous
  let bouts = [], x = 0;
  const finir = () => { lignes.push({ bouts, fin: x }); bouts = []; x = 0; };
  const poser = m => {
    x += m.blanc;
    for (const b of m.bouts) {
      const p = bouts[bouts.length - 1];
      // le même style à la suite : un seul bout, pour que le trait d'un lien ne se coupe pas
      if (p && p.style === b.style && !b.style.code) { p.t += (b === m.bouts[0] ? m.esp : '') + b.t; p.l = x + b.l - p.x; }
      else bouts.push({ t: b.t, style: b.style, x, l: b.l });
      x += b.l;
    }
  };
  for (let m of mots) {
    if (lignes.length > combien) return lignes;
    if (bouts.length && x + m.blanc + m.l > large) { finir(); m = { ...m, blanc: 0, esp: '' }; }
    if (m.l > large) { const parts = casser(m, large, mesurer); parts.forEach((p, k) => { poser(p); if (k < parts.length - 1) finir(); }); } else poser(m);
  }
  finir();
  return lignes;
}

// Les blocs mesurés, une fois pour toutes les tailles : [{ haut, bas, taille, interligne, retrait, mots, … }].
// `tete` : la tête d'une fleur, en petit, avant le texte ({ taille, interligne, texte }).
export function preparer(blocs, mesurer, { interligne = 1.3, espaces = true, tete = null } = {}) {
  const r = [];
  for (const b of blocs) {
    if (b.t === 'trait') { r.push({ haut: 0.6, bas: 0.6, trait: true }); continue; }
    if (b.t === 'titre') { const c = TITRES[b.n]; r.push({ haut: 0.5 * c, bas: 0.3 * c, taille: c, interligne: 1.25, retrait: 0, lignes: b.lignes.map(l => enMots(l, { gras: true }, mesurer, espaces)) }); continue; }
    if (b.t === 'liste') {
      b.lignes.forEach((l, k) => r.push({ haut: 0.12, bas: k === b.lignes.length - 1 ? PARA : 0.12, basDernier: 0.12, taille: 1, interligne, retrait: LISTE,
        marque: b.ordonnee ? `${b.debut + k}.` : '•', lignes: [enMots(l, {}, mesurer, espaces)] }));
      continue;
    }
    r.push({ haut: 0, bas: PARA, taille: 1, interligne, retrait: b.t === 'citation' ? CITATION : 0, citation: b.t === 'citation', lignes: b.lignes.map(l => enMots(l, {}, mesurer, espaces)) });
  }
  if (r.length) { if (!r[0].marque) r[0].haut = 0; const d = r[r.length - 1]; d.bas = d.basDernier || 0; }
  if (tete) {
    const mots = enMots([tete.texte], { tete: true }, mesurer, false);
    if (mots.length && tete.retrait) mots[0].blanc = tete.retrait / tete.taille;
    r.unshift({ haut: 0, bas: 0, taille: tete.taille, interligne: tete.interligne, retrait: 0, tete: true, lignes: [mots] });
  }
  return r;
}

// Poser les blocs sur `large` em : { lignes, traits, barres, hauteur }. S'arrête passé `max` em.
// Chaque ligne : { x, y, h (sa hauteur), taille, bouts, fin, marque, citation, tete }.
export function placer(prepares, large, mesurer, max = Infinity) {
  const lignes = [], traits = [], barres = [];
  let y = 0, marge = 0;
  for (const b of prepares) {
    y += Math.max(marge, b.haut); marge = b.bas;   // deux marges qui se touchent n'en font qu'une
    if (b.trait) { traits.push(y); y += TRAIT; continue; }
    const y0 = y, h = b.taille * b.interligne;
    b.lignes.forEach((mots, n) => {
      if (y > max) return;
      enLignes(mots, (large - b.retrait) / b.taille, mesurer, (max - y) / h).forEach((l, k) => {
        lignes.push({ x: b.retrait, y, h, taille: b.taille, bouts: l.bouts, fin: l.fin, marque: n || k ? '' : b.marque || '', citation: !!b.citation, tete: !!b.tete });
        y += h;
      });
    });
    if (b.citation) barres.push([y0, y]);
    if (y > max) break;
  }
  return { lignes, traits, barres, large, hauteur: y + marge };
}

// La plus grande taille où le texte tient dans l × h (en largeurs de carte), entre max et min :
// { k (la taille, en part de la largeur), tient, … } avec la mise en page à cette taille.
export function composer(prepares, l, h, { max, min }, mesurer) {
  const essai = k => placer(prepares, l / k, mesurer, h / k);
  const tient = (p, k) => p.hauteur * k <= h * 0.99;
  let p = essai(max);
  if (tient(p, max)) return { k: max, tient: true, ...p };
  let bas = min, haut = max;
  for (let n = 0; n < 6; n++) { const m = (bas + haut) / 2; if (tient(essai(m), m)) bas = m; else haut = m; }
  const k = Math.max(min, bas * 0.97);   // un peu de marge : la page arrondit ses lignes au pixel
  p = essai(k);
  return { k, tient: tient(p, k), ...p };
}

// ─── Mesurer et peindre (le navigateur) ──────────────────────────────────

const policeDe = (style, taille, famille) => style.tete ? `600 ${taille}px system-ui, sans-serif`
  : style.code ? `${taille * CODE.taille}px ui-monospace, monospace`
  : `${style.italique ? 'italic ' : ''}${style.gras ? 700 : 400} ${taille}px ${famille}`;
const ESPACE_TETE = 0.03;   // letter-spacing de la tête d'une fleur (.tete)

// La mesure d'une police, en em. Chaque mot n'est mesuré qu'une fois.
export function creerMesure(ctx, famille) {
  let garde = new Map();
  const mesurer = (t, style) => {
    const cle = (style.tete ? 't' : style.code ? 'c' : (style.gras ? 'g' : '') + (style.italique ? 'i' : '')) + '|' + t;
    let l = garde.get(cle);
    if (l === undefined) {
      ctx.font = policeDe(style, 100, famille);
      l = ctx.measureText(t).width / 100 + (style.tete ? ESPACE_TETE * t.length : 0);
      if (garde.size > 20000) garde = new Map();
      garde.set(cle, l);
    }
    return l;
  };
  mesurer.famille = famille;
  const appuis = new Map();
  // où se pose le texte dans sa ligne, comme le fait le navigateur : au milieu, montée et descente comprises
  mesurer.appui = style => {
    const c = style.tete ? 't' : '';
    if (!appuis.has(c)) {
      ctx.font = policeDe(style, 100, famille);
      const m = ctx.measureText('x');
      appuis.set(c, (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 200);
    }
    return appuis.get(c);
  };
  return mesurer;
}

// Peindre une mise en page à partir de (x, y), `em` pixels par em. `traits` : vue de très loin,
// un trait à la place de chaque ligne, à la même place.
export function peindre(ctx, page, { x, y, em, mesurer, couleur, lien, tete = couleur, traits = false }) {
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'start';
  const forme = (...r) => { const o = ctx.shadowColor; ctx.shadowColor = 'transparent'; ctx.fillRect(...r); ctx.shadowColor = o; };   // (l'ombre est au texte)
  for (const l of page.lignes) {
    const t = em * l.taille, x0 = x + l.x * em, alpha = l.citation ? 0.8 : 1;
    ctx.fillStyle = l.tete ? tete : couleur;
    if (!l.bouts.length) continue;
    if (traits) {
      ctx.globalAlpha = alpha * 0.5;
      ctx.fillRect(x0 + l.bouts[0].x * t, y + (l.y + l.h / 2) * em - t * 0.28, Math.max(1, (l.fin - l.bouts[0].x) * t), Math.max(1, t * 0.5));
      ctx.globalAlpha = 1;
      continue;
    }
    ctx.globalAlpha = alpha;
    const base = y + (l.y + l.h / 2) * em + mesurer.appui(l.tete ? { tete: true } : {}) * t;
    if (l.marque === '•') { ctx.beginPath(); ctx.arc(x0 - 0.8 * em, base - 0.29 * em, 0.15 * em, 0, 2 * Math.PI); ctx.fill(); }
    else if (l.marque) { ctx.font = policeDe({}, t, mesurer.famille); ctx.textAlign = 'end'; ctx.fillText(l.marque, x0 - mesurer(' ', {}) * em, base); ctx.textAlign = 'start'; }
    for (const b of l.bouts) {
      const s = b.style, bx = x0 + b.x * t;
      if (s.code) {
        ctx.fillStyle = 'rgba(127,127,127,0.18)'; forme(bx, base - 0.85 * t, b.l * t, 1.1 * t);
      }
      ctx.fillStyle = s.lien ? lien : l.tete ? tete : couleur;
      ctx.font = policeDe(s, t, mesurer.famille);
      if (s.tete && 'letterSpacing' in ctx) ctx.letterSpacing = ESPACE_TETE * t + 'px';
      ctx.fillText(b.t, bx + (s.code ? CODE.marge * CODE.taille * t : 0), base);
      if (s.tete && 'letterSpacing' in ctx) ctx.letterSpacing = '0px';
      if (s.lien) ctx.fillRect(bx, base + 0.12 * t, b.l * t, 0.055 * t);
      if (s.barre) ctx.fillRect(bx, base - 0.27 * t, b.l * t, 0.055 * t);
    }
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = couleur;
  ctx.globalAlpha = 0.8;
  for (const [a, b] of page.barres) forme(x, y + a * em, 0.1 * em, (b - a) * em);
  ctx.globalAlpha = 0.3;
  for (const t of page.traits) forme(x, y + t * em, page.large * em, TRAIT * em);
  ctx.globalAlpha = 1;
}
