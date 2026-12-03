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

// Le texte d'une ligne : les marques en ligne, de gauche à droite.
const EN_LIGNE = /(!\[([^\]]*)\]\(([^)\s]+)\))|(\[([^\]]+)\]\(([^)\s]+)\))|(`([^`]+)`)|(\*\*([^*]+)\*\*)|(~~([^~]+)~~)|(\*([^*\s][^*]*)\*)|((?<![\w])_([^_\s][^_]*)_(?![\w]))|(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]])/g;
function enLigne(parent, texte) {
  let fin = 0;
  for (const m of texte.matchAll(EN_LIGNE)) {   // matchAll copie l'expression : l'appel imbriqué ne la dérange pas
    if (m.index > fin) parent.append(texte.slice(fin, m.index));
    fin = m.index + m[0].length;
    if (m[1]) parent.append(sure(m[3]) ? image(m[3], m[2]) : m[0]);
    else if (m[4]) { if (sure(m[6])) { const a = lien(m[6], ''); enLigne(a, m[5]); parent.append(a); } else parent.append(m[5]); }
    else if (m[7]) { const c = document.createElement('code'); c.textContent = m[8]; parent.append(c); }
    else if (m[9]) { const b = document.createElement('strong'); enLigne(b, m[10]); parent.append(b); }
    else if (m[11]) { const s = document.createElement('s'); enLigne(s, m[12]); parent.append(s); }
    else if (m[13]) { const i = document.createElement('em'); enLigne(i, m[14]); parent.append(i); }
    else if (m[15]) { const i = document.createElement('em'); enLigne(i, m[16]); parent.append(i); }
    else if (m[17]) parent.append(IMAGE.test(m[17]) ? image(m[17], '') : lien(m[17], m[17]));
  }
  if (fin < texte.length) parent.append(texte.slice(fin));
}

// Rend `texte` dans `cible` (vidée d'abord). Les lignes simples restent des lignes.
export function rendre(cible, texte) {
  cible.replaceChildren();
  cible.classList.add('md');
  const lignes = String(texte ?? '').replace(/\r\n?/g, '\n').split('\n');
  let para = null, liste = null, citation = null;
  const fermer = () => { para = null; liste = null; citation = null; };
  for (const l of lignes) {
    let m;
    if (!l.trim()) { fermer(); continue; }
    if ((m = l.match(/^\s{0,3}(#{1,3})\s+(.*)$/))) {
      fermer(); const h = document.createElement('h' + (m[1].length + 2)); enLigne(h, m[2]); cible.append(h); continue;
    }
    if (/^\s{0,3}(-{3,}|\*{3,}|_{3,})\s*$/.test(l)) { fermer(); cible.append(document.createElement('hr')); continue; }
    if ((m = l.match(/^\s*([-*+]|\d+[.)])\s+(.*)$/))) {
      const ordonnee = /\d/.test(m[1]);
      if (!liste || (liste.tagName === 'OL') !== ordonnee) {
        para = null; citation = null;
        liste = document.createElement(ordonnee ? 'ol' : 'ul');
        if (ordonnee && parseInt(m[1], 10) !== 1) liste.start = parseInt(m[1], 10);
        cible.append(liste);
      }
      const li = document.createElement('li'); enLigne(li, m[2]); liste.append(li); continue;
    }
    if ((m = l.match(/^\s*>\s?(.*)$/))) {
      if (!citation) { para = null; liste = null; citation = document.createElement('blockquote'); cible.append(citation); }
      else citation.append(document.createElement('br'));
      enLigne(citation, m[1]); continue;
    }
    if (liste && /^\s{2,}\S/.test(l)) { liste.lastElementChild.append(' '); enLigne(liste.lastElementChild, l.trim()); continue; }
    if (!para) { liste = null; citation = null; para = document.createElement('p'); cible.append(para); }
    else para.append(document.createElement('br'));
    enLigne(para, l);
  }
}

// Le texte sans ses marques, pour le dessiner sur une carte vue de loin.
export function brut(texte) {
  return String(texte ?? '')
    .replace(/!\[([^\]]*)\]\([^)\s]+\)/g, (_, a) => a ? '[' + a + ']' : '')
    .replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1')
    .replace(/^\s{0,3}#{1,3}\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s{0,3}(-{3,}|\*{3,}|_{3,})\s*$/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '• ')
    .replace(/\*\*([^*]+)\*\*/g, '$1').replace(/~~([^~]+)~~/g, '$1')
    .replace(/\*([^*\s][^*]*)\*/g, '$1').replace(/(?<![\w])_([^_\s][^_]*)_(?![\w])/g, '$1')
    .replace(/`([^`]+)`/g, '$1');
}
