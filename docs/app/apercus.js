// L'aperçu des liens qu'on note ou qu'on partage, comme dans une messagerie
// (Perig, 9 déc.) : le titre, la description et l'image de la page.
//
// À quoi ça sert : une note qui n'est qu'un lien (une publication Instagram,
// une vidéo YouTube, un article) ne dit rien d'elle-même ; elle n'a ni image sur
// la carte, ni texte pour se placer par le sens. L'application (Apercu.java) lit
// la page à notre place, puisqu'une page n'a pas le droit de lire un autre site ;
// ici on en tire l'aperçu. Ce que l'application ne peut pas lire (Instagram
// demande souvent de se connecter) se revoit à la main, au dos de la carte
// (Reparation.java) : la personne y garde le texte et l'image.
//
// L'aperçu est gardé avec la note (florilege-ecrits-v1, champ `apercu`) :
// { titre?, description?, image? (nom gardé par l'application), site, quand, main? }
// ou { vide: true, site, quand } si la page ne dit rien. Le texte de la carte
// devient : la note, l'image, le titre en gras, la description (avecApercu).

const RE_INSTAGRAM = /^https?:\/\/(?:www\.|m\.)?instagram\.com\/(?:[\w.]+\/)?(?:p|reels?|tv)\/([\w-]+)/i;
const RE_FLEUR = /^.*fleur\b.*\d{4}-\d{2}-\d{2}[ T]\d{1,2}[:h]\d{2}/i;
const TITRE = 200, DESCRIPTION = 800;

export const hoteDe = adresse => { try { return new URL(adresse).hostname.replace(/^(www|m)\./, ''); } catch (_) { return ''; } };

// Une note dont on cherche l'aperçu : un lien, pas encore d'aperçu ; ni une image
// reçue, ni une vidéo TikTok (elles ont leur image), ni une fleur du développement
// (déjà pleine de texte, ses liens mènent au code).
export function aApercevoir(e, adresse) {
  if (!e || !adresse || e.apercu || e.image || e.idv) return false;
  if (/tiktok\.com/i.test(adresse)) return false;
  return !RE_FLEUR.test(String(e.texte || '').split('\n')[0]);
}

// La page à lire pour un lien : pour une publication Instagram, sa version à
// intégrer dans un site, qui montre la légende sans demander de se connecter.
export function pageALire(adresse) {
  const m = RE_INSTAGRAM.exec(adresse || '');
  return m ? `https://www.instagram.com/p/${m[1]}/embed/captioned/` : adresse;
}

const ENTITES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', eacute: 'é', egrave: 'è', ecirc: 'ê', agrave: 'à',
  acirc: 'â', ccedil: 'ç', ocirc: 'ô', icirc: 'î', ucirc: 'û', ugrave: 'ù', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”',
  laquo: '«', raquo: '»', hellip: '…', mdash: '—', ndash: '–', middot: '·', copy: '©' };
export function decoder(s) {
  return String(s || '').replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, c) => {
    if (c[0] === '#') {
      const n = c[1] === 'x' || c[1] === 'X' ? parseInt(c.slice(2), 16) : parseInt(c.slice(1), 10);
      try { return String.fromCodePoint(n); } catch (_) { return m; }
    }
    return ENTITES[c.toLowerCase()] ?? m;
  });
}
const enTexte = html => decoder(String(html || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li)>/gi, '\n').replace(/<[^>]*>/g, ''))
  .replace(/[ \t ]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
const ligne = t => decoder(t).replace(/\s+/g, ' ').trim();

// Les attributs d'une balise : { nom: valeur }.
function attributs(balise) {
  const a = {};
  for (const m of balise.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) a[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
  return a;
}
const BALISE = nom => new RegExp(`<${nom}\\b(?:[^>"']|"[^"]*"|'[^']*')*>`, 'gi');

// Les métadonnées d'une page : { 'og:title': …, description: …, … } (la première de chaque).
export function metas(html) {
  const m = {};
  for (const b of String(html || '').match(BALISE('meta')) || []) {
    const a = attributs(b);
    const nom = (a.property || a.name || a.itemprop || '').toLowerCase();
    if (nom && a.content != null && !(nom in m)) m[nom] = a.content;
  }
  for (const b of String(html || '').match(BALISE('link')) || []) {
    const a = attributs(b);
    if (/\bimage_src\b/i.test(a.rel || '') && a.href && !('image_src' in m)) m.image_src = a.href;
  }
  return m;
}

const plat = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const RE_CONNEXION = /\b(log ?in|sign ?up|sign ?in|create an account|se connecter|connecte[- ]toi|connectez[- ]vous|inscris[- ]toi|inscrivez[- ]vous)\b/i;
// Un titre qui ne dit que le nom du site, ou une page d'attente, d'erreur, de connexion.
export function generique(titre, site, hote) {
  const t = plat(titre);
  if (!t) return true;
  const court = String(hote || '').split('.').slice(-2, -1)[0] || '';
  if ([plat(site), plat(hote), plat(court)].includes(t)) return true;
  return /^(log ?in|sign ?in|connexion|se connecter|page not found|page introuvable|404|403|access denied|acces refuse|just a moment|attention required|un instant)\b/.test(t);
}

const couper = (t, n) => (t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : t);
const absolue = (u, base) => { try { return u ? new URL(decoder(u), base).href : ''; } catch (_) { return ''; } };
const jsonChaine = s => { try { return JSON.parse('"' + s + '"'); } catch (_) { return ''; } };

// La légende d'Instagram : « 12 likes, 3 comments - nom on December 1, 2026: "…" » → { auteur, texte }.
export function legendeInstagram(d) {
  let t = String(d || '').trim(), auteur = '';
  t = t.replace(/^[\d\s.,]*[kKmM]?\s*(likes?|j.aime|mentions? j.aime)\b[^-–]*[-–]\s*/i, '');
  const m = /^([\w.]+) (?:on|le|el|am) [^:]{3,40}:\s*/.exec(t);
  if (m) { auteur = m[1]; t = t.slice(m[0].length); }
  t = t.replace(/^["“«]\s*([\s\S]*?)\s*["”»]\s*\.?$/, '$1');
  return { auteur, texte: t.trim() };
}

// La page à intégrer d'Instagram : la légende, l'auteur, l'image.
function instagram(html, base) {
  const h = String(html || '');
  let auteur = ligne((/class="[^"]*\bCaptionUsername\b[^"]*"[^>]*>([\s\S]*?)<\/a>/i.exec(h) || [])[1] || '');
  let texte = '';
  const leg = /<div[^>]*class="[^"]*\bCaption\b[^"]*"[^>]*>([\s\S]*?)<div[^>]*class="[^"]*\bCaptionComments\b/i.exec(h);
  if (leg) texte = enTexte(leg[1].replace(/<a[^>]*\bCaptionUsername\b[^>]*>[\s\S]*?<\/a>/i, ''));
  if (!texte) {   // la légende dans les données de la page
    const j = /"edge_media_to_caption"\s*:\s*\{\s*"edges"\s*:\s*\[\s*\{\s*"node"\s*:\s*\{\s*"text"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(h);
    if (j) texte = jsonChaine(j[1]).trim();
  }
  if (!auteur) auteur = jsonChaine((/"owner"\s*:\s*\{[^{}]*?"username"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(h) || [])[1] || '');
  let image = '';
  const img = (h.match(BALISE('img')) || []).map(attributs).find(a => /\bEmbeddedMediaImage\b/.test(a.class || ''));
  if (img?.src) image = absolue(img.src, base);
  if (!image) { const j = /"display_url"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(h); if (j) image = absolue(jsonChaine(j[1]), base); }
  return { auteur, texte, image };
}

// Ce que l'application a lu ({ statut, url, type, html?, image? }) → l'aperçu à garder.
export function lireApercu(rep, adresse) {
  const hote = hoteDe(adresse);
  const vide = { vide: true, site: hote };
  if (!rep || !rep.statut || rep.statut >= 400) return vide;
  if (rep.image) return { site: hote, image: rep.image };   // le lien est une image
  const html = String(rep.html || '');
  if (!html) return vide;
  const base = rep.url || adresse;
  const m = metas(html);
  const site = ligne(m['og:site_name'] || '') || hote;
  let titre = ligne(m['og:title'] || m['twitter:title'] || (/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html) || [])[1] || '');
  let description = enTexte(m['og:description'] || m['twitter:description'] || m.description || '');
  let image = absolue(m['og:image'] || m['og:image:url'] || m['og:image:secure_url'] || m['twitter:image'] || m['twitter:image:src'] || m.image_src, base);
  if (RE_INSTAGRAM.test(adresse)) {
    const ig = instagram(html, base);
    if (ig.texte || ig.auteur) { titre = ig.auteur ? '@' + ig.auteur : ''; description = ig.texte; }
    else if (description) {
      const l = legendeInstagram(description);
      if (l.auteur) { titre = '@' + l.auteur; description = l.texte; }
    }
    if (ig.image) image = ig.image;
  }
  if (generique(titre, site, hote)) {
    titre = '';
    if (RE_CONNEXION.test(description)) description = '';
  }
  if (!titre && !description) return { vide: true, site };
  const a = { site };
  if (titre) a.titre = couper(titre, TITRE);
  if (description && plat(description) !== plat(titre)) a.description = couper(description, DESCRIPTION);
  if (image) a.imageAdresse = image;   // à faire garder par l'application, puis remplacée par son nom
  return a;
}

// Ce que la personne a gardé en revoyant le lien à la main ({ titre, description,
// texte (la légende visible), site, url, image? }) → l'aperçu.
export function depuisMain(info, adresse) {
  const hote = hoteDe(adresse);
  const i = info || {};
  const site = ligne(i.site || '') || hote;
  const visible = enTexte(String(i.texte || '').replace(/\n/g, '<br>'));
  let titre = ligne(i.titre || ''), description = enTexte(i.description || '');
  if (RE_INSTAGRAM.test(adresse)) {   // l'auteur dans la description ; la légende visible en entier
    const l = legendeInstagram(description);
    titre = l.auteur ? '@' + l.auteur : '';
    description = visible || l.texte;
  } else if (!description) description = visible;
  if (generique(titre, site, hote)) titre = '';
  if (RE_CONNEXION.test(description) && !titre) description = '';
  const a = { site, main: true };
  if (titre) a.titre = couper(titre, TITRE);
  if (description && plat(description) !== plat(titre)) a.description = couper(description, DESCRIPTION);
  if (i.image) a.image = String(i.image);
  if (!a.titre && !a.description && !a.image) return { vide: true, site, main: true };
  return a;
}

// Le texte d'une note avec son aperçu : la note, l'image, le titre en gras, la
// description (sans ce que la note dit déjà). `urlImage` : nom gardé → adresse.
export function avecApercu(e, urlImage = n => n) {
  const texte = String(e?.texte ?? '');
  const a = e?.apercu;
  if (!a || a.vide) return texte;
  const deja = plat(texte);
  const l = [texte.trim()];
  if (a.image) l.push(`![](${urlImage(a.image)})`);
  if (a.titre && !deja.includes(plat(a.titre))) l.push(`**${String(a.titre).replace(/\*/g, '')}**`);
  if (a.description && !deja.includes(plat(a.description))) l.push(a.description);
  return l.filter(Boolean).join('\n');
}
