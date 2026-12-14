// Les lemmes dehors (Perig, 14 déc. 2026 : « mettre des notes (lemmes) sur n'importe quel
// contenu hors de Florilège, de la même manière qu'on met la pastille Flora elle-même :
// on ne touche pas le code de la page, on est dessus, et c'est un véritable florilink »).
//
// On entoure un passage avec la pastille, n'importe où (une page dans Chrome, une
// application) ; Flora propose ✿ Lemme ; on écrit son commentaire. Deux bouts :
// - dehors, au bout du passage, une petite fleur rose au cœur d'or, aussi petite qu'un
//   chiffre en exposant (le lien sort : exposant, fin du passage), posée par-dessus la page
//   par l'application (Liseuse.java), qui la retrouve quand on revient ;
// - dans Florilège, le lemme, à son heure : une carte sur la nuit, comme une fleur, avec
//   en tête une fleur d'or au cœur rose, en indice (le lien arrive : indice, début).
// Le passage est retrouvé par sa citation et quelques mots avant et après (la manière
// des annotations du web), jamais par le code de la page.
//
// Le lemme est un écrit (florilege-ecrits-v1) qui porte son ancre dans `dehors` : la
// sauvegarde, la corbeille et le sens le traitent comme les autres écrits.

// Les deux fleurs (Perig : A hors de Florilège, B dans Florilège ; « une signalétique »)
export const ROSE = '#C8186E', OR = '#FFD678', OR_PETALE = '#E8C468';
export const FLEUR_DEHORS = { petale: ROSE, coeur: OR };   // A
export const FLEUR_DEDANS = { petale: OR_PETALE, coeur: ROSE };   // B

const blancs = s => String(s || '').replace(/\s+/g, ' ').trim();

// un lemme : sa tête dit « Lemme » (comme une fleur dit « Fleur »)
const TETE = /^[^\p{L}\p{N}]*lemme\s*(?:[·:—–-]|$)/iu;
export function estLemme(texte) { return TETE.test(String(texte || '').split('\n')[0]); }

export function hote(url) {
  try { return new URL(/^[a-z]+:\/\//i.test(url) ? url : 'https://' + url).hostname.replace(/^www\./, ''); }
  catch (_) { return ''; }
}

// L'ancre, d'après ce que le lasso a lu (Liseuse.lire) : le passage précis quand
// l'application donne la place de chaque lettre, sinon les textes touchés en entier.
export function ancre(lasso = {}) {
  const p = lasso.passage || {};
  const citation = blancs(p.texte || lasso.texte);
  if (!citation) return null;
  return {
    citation,
    fin: blancs(p.fin) || citation.slice(-48),   // la fin dans le dernier texte touché : là où va la fleur
    avant: blancs(p.avant).slice(-40),
    apres: blancs(p.apres).slice(0, 40),
    precis: !!p.precis,
    ...(Number.isInteger(p.indice) ? { indice: p.indice } : {}),   // le surligneur : la fin par son indice dans le texte
    paquet: lasso.paquet || '',
    app: lasso.app || '',
    url: lasso.url || '',
    hote: lasso.url ? hote(lasso.url) : '',
    titre: blancs(lasso.titre),
  };
}

// Le texte de l'écrit : la tête, le commentaire, la citation, l'adresse
export function texteLemme(commentaire, a) {
  const ou = a.titre || a.hote || a.app || 'dehors';
  const cit = a.citation.length > 600 ? a.citation.slice(0, 600) + '…' : a.citation;
  return [`✿ Lemme · ${ou}`, String(commentaire || '').trim(), '', `> « ${cit} »`, ...(a.url ? ['', a.url] : [])].join('\n');
}

// Le commentaire seul (entre la tête et la citation)
export function commentaire(texte) {
  const l = String(texte || '').split('\n').slice(1);
  const k = l.findIndex(x => /^>\s*«/.test(x));
  return (k < 0 ? l : l.slice(0, k)).join('\n').trim();
}

export const idEcrit = e => 'ecrit:' + e.t + (e.n ? '-' + e.n : '');

// Ce que l'application garde pour retrouver les passages dehors : un bout de la fin de
// la citation (où va la fleur), ce qui la suit, et de quoi reconnaître la page.
export function pourAndroid(ecrits = []) {
  return ecrits.filter(e => e && e.dehors && e.dehors.citation).map(e => {
    const a = e.dehors, c = a.citation;
    return {
      id: idEcrit(e), quand: e.t,
      fin: a.fin || c.slice(-48), debut: c.slice(0, 48), longueur: c.length,
      avant: a.avant || '', apres: a.apres || '',
      ...(Number.isInteger(a.indice) ? { indice: a.indice } : {}),
      paquet: a.paquet || '', hote: a.hote || '',
    };
  });
}

// La petite fleur, en SVG (page vivante, fil) : cinq pétales, un cœur
export function fleurSVG({ petale, coeur }, t = 12) {
  const c = t / 2, r = t * 0.19, d = t * 0.26;
  let s = `<svg class="fleur-lemme" width="${t}" height="${t}" viewBox="0 0 ${t} ${t}" aria-hidden="true">`;
  for (let k = 0; k < 5; k++) {
    const a = -Math.PI / 2 + k * 2 * Math.PI / 5;
    s += `<circle cx="${(c + d * Math.cos(a)).toFixed(2)}" cy="${(c + d * Math.sin(a)).toFixed(2)}" r="${r.toFixed(2)}" fill="${petale}"/>`;
  }
  return s + `<circle cx="${c}" cy="${c}" r="${(t * 0.13).toFixed(2)}" fill="${coeur}"/></svg>`;
}

// La même, sur un canvas (la carte dans l'espace) : centre (x, y), diamètre t
export function peindreFleur(ctx, x, y, t, { petale, coeur }) {
  const r = t * 0.19, d = t * 0.26;
  ctx.fillStyle = petale;
  for (let k = 0; k < 5; k++) {
    const a = -Math.PI / 2 + k * 2 * Math.PI / 5;
    ctx.beginPath(); ctx.arc(x + d * Math.cos(a), y + d * Math.sin(a), r, 0, 2 * Math.PI); ctx.fill();
  }
  ctx.fillStyle = coeur;
  ctx.beginPath(); ctx.arc(x, y, t * 0.13, 0, 2 * Math.PI); ctx.fill();
}
