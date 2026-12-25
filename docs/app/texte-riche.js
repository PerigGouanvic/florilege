// Le texte riche : un Markdown simple, rendu sans jamais passer par innerHTML.
// Pour les fleurs, les messages qu'on pose et ceux de Flora.
//   # titre (1 à 3 niveaux), listes (- * +, ou 1.), > citation, --- trait,
//   **gras**, *italique* ou _italique_, ~~barré~~, `code`,
//   [texte](adresse), ![description](adresse d'image), adresses nues.
// Une adresse nue qui finit par .jpg .png .gif .webp… devient une image.
// Seules les adresses http(s) sont suivies.

const IMAGE = /\.(jpe?g|png|gif|webp|avif|svg)(\?[^\s]*)?$/i;
const sure = u => /^https?:\/\//i.test(u);

function lien(u, texte) {
  const a = document.createElement('a');
  a.href = u; a.target = '_blank'; a.rel = 'noopener';
  a.textContent = texte;
  return a;
}
// L'application garde les images des autres sites et les sert elle-même :
// elle règle ici l'adresse à laquelle les lire (images.js, adresseLisible).
let adresseImage = u => u;
export function reglerImages(f) { if (typeof f === 'function') adresseImage = f; }

function image(u, alt) {
  const img = document.createElement('img');
  img.src = adresseImage(u); img.alt = alt || ''; img.loading = 'lazy'; img.className = 'md-image';
  img.addEventListener('error', () => img.replaceWith(lien(u, alt || u)), { once: true });
  return img;
}

// Lire d'abord, montrer ensuite : la page vivante (rendre, ici) et la carte peinte
// (composition.js) partent de la même lecture, pour qu'une carte ait la même mise en
// forme de loin et de près (Perig, 25 déc.).
//
// Une marque précédée d'une barre oblique (« \_ », « \[ », comme les écrivent agenda.js et
// sessions.js) est une lettre comme les autres : mise à l'abri pendant la lecture, puis rendue.
const abriter = t => t.replace(/\\([\\*_[\]#`~>])/g, (_, c) => String.fromCharCode(0xE000 + c.charCodeAt(0)));
const RE_ABRI = /[\uE023-\uE07E]/g;
const sortir = t => t.replace(RE_ABRI, c => String.fromCharCode(c.charCodeAt(0) - 0xE000));

// Une ligne → des morceaux : un texte nu, ou { k, e } où k est strong, em, s, code, a ou
// img, et e les morceaux qu'il contient (a : u, l'adresse ; img : u, et alt).
const EN_LIGNE = /(!\[([^\]]*)\]\(([^)\s]+)\))|(\[([^\]]+)\]\(([^)\s]+)\))|(`([^`]+)`)|(\*\*([^*]+)\*\*)|(~~([^~]+)~~)|(\*([^*\s][^*]*)\*)|((?<![\w])_([^_\s][^_]*)_(?![\w]))|(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]])/g;
export function lireLigne(texte) {
  const r = [];
  let fin = 0;
  texte = abriter(texte);
  for (const m of texte.matchAll(EN_LIGNE)) {   // matchAll copie l'expression : l'appel imbriqué ne la dérange pas
    if (m.index > fin) r.push(sortir(texte.slice(fin, m.index)));
    fin = m.index + m[0].length;
    if (m[1]) r.push(sure(m[3]) ? { k: 'img', u: sortir(m[3]), alt: sortir(m[2]) } : sortir(m[0]));
    else if (m[4]) r.push(sure(m[6]) ? { k: 'a', u: sortir(m[6]), e: lireLigne(m[5]) } : sortir(m[5]));
    else if (m[7]) r.push({ k: 'code', e: [m[8].replace(RE_ABRI, c => '\\' + sortir(c))] });   // dans du code, la barre compte
    else if (m[9]) r.push({ k: 'strong', e: lireLigne(m[10]) });
    else if (m[11]) r.push({ k: 's', e: lireLigne(m[12]) });
    else if (m[13]) r.push({ k: 'em', e: lireLigne(m[14]) });
    else if (m[15]) r.push({ k: 'em', e: lireLigne(m[16]) });
    else if (m[17]) { const u = sortir(m[17]); r.push(IMAGE.test(u) ? { k: 'img', u, alt: '' } : { k: 'a', u, e: [u] }); }
  }
  if (fin < texte.length) r.push(sortir(texte.slice(fin)));
  return r;
}
// Un texte → des blocs : { t: 'titre', n, lignes }, { t: 'trait' }, { t: 'liste', ordonnee,
// debut, lignes } (une ligne par point), { t: 'citation', lignes }, { t: 'para', lignes }.
// Les lignes simples restent des lignes.
export function lireBlocs(texte) {
  const blocs = [];
  let cour = null;   // le bloc qu'on continue : un paragraphe, une liste ou une citation
  const ouvrir = b => { blocs.push(b); cour = b; };
  for (const l of String(texte ?? '').replace(/\r\n?/g, '\n').split('\n')) {
    let m;
    if (!l.trim()) { cour = null; continue; }
    if ((m = l.match(/^\s{0,3}(#{1,3})\s+(.*)$/))) { blocs.push({ t: 'titre', n: m[1].length, lignes: [lireLigne(m[2])] }); cour = null; continue; }
    if (/^\s{0,3}(-{3,}|\*{3,}|_{3,})\s*$/.test(l)) { blocs.push({ t: 'trait', lignes: [] }); cour = null; continue; }
    if ((m = l.match(/^\s*([-*+]|\d+[.)])\s+(.*)$/))) {
      const ordonnee = /\d/.test(m[1]);
      if (cour?.t !== 'liste' || cour.ordonnee !== ordonnee) ouvrir({ t: 'liste', ordonnee, debut: ordonnee ? parseInt(m[1], 10) : 1, lignes: [] });
      cour.lignes.push(lireLigne(m[2])); continue;
    }
    if ((m = l.match(/^\s*>\s?(.*)$/))) {
      if (cour?.t !== 'citation') ouvrir({ t: 'citation', lignes: [] });
      cour.lignes.push(lireLigne(m[1])); continue;
    }
    if (cour?.t === 'liste' && /^\s{2,}\S/.test(l)) { cour.lignes[cour.lignes.length - 1].push(' ', ...lireLigne(l.trim())); continue; }
    if (cour?.t !== 'para') ouvrir({ t: 'para', lignes: [] });
    cour.lignes.push(lireLigne(l));
  }
  return blocs;
}

function poserMorceaux(parent, morceaux) {
  for (const x of morceaux) {
    if (typeof x === 'string') parent.append(x);
    else if (x.k === 'img') parent.append(image(x.u, x.alt));
    else { const el = x.k === 'a' ? lien(x.u, '') : document.createElement(x.k); poserMorceaux(el, x.e); parent.append(el); }
  }
}
// Rend `texte` dans `cible` (vidée d'abord).
export function rendre(cible, texte) {
  cible.replaceChildren();
  cible.classList.add('md');
  for (const b of lireBlocs(texte)) {
    if (b.t === 'trait') { cible.append(document.createElement('hr')); continue; }
    const el = document.createElement(b.t === 'titre' ? 'h' + (b.n + 2) : b.t === 'liste' ? (b.ordonnee ? 'ol' : 'ul') : b.t === 'citation' ? 'blockquote' : 'p');
    if (b.ordonnee && b.debut !== 1) el.start = b.debut;
    b.lignes.forEach((l, k) => {
      if (b.t === 'liste') { const li = document.createElement('li'); poserMorceaux(li, l); el.append(li); return; }
      if (k) el.append(document.createElement('br'));
      poserMorceaux(el, l);
    });
    cible.append(el);
  }
}

// Le texte sans ses marques, pour le dessiner sur une carte vue de loin.
export function brut(texte) {
  return sortir(abriter(String(texte ?? ''))
    .replace(/!\[([^\]]*)\]\([^)\s]+\)/g, (_, a) => a ? '[' + a + ']' : '')
    .replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1')
    .replace(/^\s{0,3}#{1,3}\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s{0,3}(-{3,}|\*{3,}|_{3,})\s*$/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '• ')
    .replace(/\*\*([^*]+)\*\*/g, '$1').replace(/~~([^~]+)~~/g, '$1')
    .replace(/\*([^*\s][^*]*)\*/g, '$1').replace(/(?<![\w])_([^_\s][^_]*)_(?![\w])/g, '$1')
    .replace(/`([^`]+)`/g, '$1'));
}
