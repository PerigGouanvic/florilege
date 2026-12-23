// Les aires de Flora (Perig, 23 déc. 2026), étape 1 : la phrase, l'aire née de cartes
// reliées, le flair.
//
// La phrase : les thèmes d'une vie rangés du début (« je », ce qui fonde) à la fin
// (« quelque chose », l'autre), une ligne par thème, « thème | place de 0 à 100 | raison ».
// Une aire : un thème de la phrase et les cartes que la personne a reliées et désignées.
// Le flair : ce qu'une aire attirerait parmi les derniers dépôts, et pourquoi. L'ordre
// n'est jamais fixé pour de bon : on recolle, ou on dit à Flora de déplacer un thème.
//
// Logique seule : rien de la page, rien du réseau, rien de l'espace. Aucune
// fonction ne déplace, ne lie ni n'écrit sur une carte ; elles rendent des
// objets neufs, et c'est à l'appelant (aires-flora.js) de les garder.
//
// Le flair en quatre règles :
// 1. On compare une carte aux cartes de l'aire, une par une, jamais à leur
//    centre, et toujours à l'intérieur de sa sorte : une vidéo se mesure aux
//    vidéos, une conversation aux conversations. Ce qui compte n'est pas la
//    ressemblance brute, dont l'échelle change d'une sorte à l'autre, mais de
//    combien elle sort de l'ordinaire, puis le rang que cela lui donne.
// 2. Le frein : une aire ne peut réclamer qu'une petite part de l'espace, la
//    même quelle que soit sa taille. Élargie, elle doit donc être plus exigeante.
//    Et cette part rétrécit quand l'aire est disparate, c'est-à-dire quand elle
//    ne reconnaît pas ses propres cartes si on les lui cache.
// 3. Une carte doit aussi être au moins à mi-chemin entre l'ordinaire et ce que
//    les cartes de l'aire sont entre elles. Sans cela, une aire serrée dont rien
//    ne s'approche remplirait quand même sa part.
// 4. Une aire gagne ou s'abstient. Jamais de moyenne entre des places.

export const REGLAGES = {
  part: 0.02,        // part de l'espace qu'une aire peut réclamer, au plus
  appuis: 5,         // cartes de l'aire dont on écoute l'avis (les plus proches)
  proche: 0.5,       // à mi-chemin, au moins, de ce que les cartes de l'aire sont entre elles
  net: 0.7,          // une aire l'emporte si l'autre n'arrive pas à 70 % de sa note
  siennes: 0.25,     // une carte de l'aire est « reconnue » dans le quart le plus proche de l'espace
  reconnait: 0.5,    // moins de la moitié reconnues (le hasard en donne le quart) : trop disparate, elle se tait
  sorteMin: 100,     // moins de cartes d'une sorte : on compare à tout l'espace
};

// ---------------------------------------------------------------- la phrase

const nu = (s) => String(s)
  .replace(/[*_`~]+/g, '').replace(/^["«“\s]+|["»”\s]+$/g, '').replace(/\s+/g, ' ').trim();

// (NFKD : « H²O » et « H2O » sont le même mot)
const cle = (s) => nu(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[’']/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

// « 40 », « 40 ? », « ~40 », « 40/100 », « 40 % », « 40,5 ». Rien d'autre.
function lirePlace(s) {
  const m = nu(s).match(/^[~≈]?\s*(\d{1,3}(?:[.,]\d+)?)\s*(?:\/\s*100|%)?\s*(\?)?\s*(?:\/\s*100|%)?$/);
  if (!m) return null;
  const place = Number(m[1].replace(',', '.'));
  return place <= 100 ? { place, incertain: !!m[2] } : null;
}

// Rend { themes, rejets } ou null si le texte n'est pas une phrase. Il faut au
// moins deux lignes lisibles : une seule barre verticale dans un message
// ordinaire ne doit pas passer pour une phrase.
export function lirePhrase(texte) {
  const l = lireLignes(texte);
  return l.themes.length < 2 ? null : l;
}
// Une ligne de phrase toute seule : trop peu pour une phrase, mais assez pour ne pas
// la laisser partir à l'IA (ses thèmes restent dans le téléphone).
export const uneSeuleLigne = (texte) => !/\n/.test(String(texte || '').trim()) && lireLignes(texte).themes.length === 1;

function lireLignes(texte) {
  const themes = [], rejets = [], vus = new Map();
  for (let brute of String(texte || '').split(/\r?\n/)) {
    // un tableau copié une fois mis en forme : ses cases sont séparées par des tabulations
    if (!brute.includes('|') && brute.includes('\t')) brute = brute.replace(/\t+/g, ' | ');
    if (!brute.includes('|')) continue;
    const ligne = brute.trim()
      .replace(/^(?:>\s*)*/, '')
      .replace(/^(?:[-*+•–—]|\d{1,3}[.)])\s+/, '')
      .replace(/^\|/, '').replace(/\|$/, '');
    const cases = ligne.split('|').map(nu);
    if (cases.length < 2 || cases.every((c) => /^:?-*:?$/.test(c))) continue;
    const p = lirePlace(cases[1]), theme = cases[0];
    if (!p || !theme) {
      if (!/^(place|position|\d.*0.*100.*)$/i.test(cases[1])) rejets.push(brute.trim());
      continue;
    }
    const k = cle(theme);
    if (vus.has(k)) { rejets.push(brute.trim()); continue; }
    vus.set(k, true);
    themes.push({ theme, place: p.place, incertain: p.incertain, raison: cases.slice(2).join(' | ') });
  }
  themes.sort((a, b) => a.place - b.place);   // tri stable : à égalité, l'ordre du texte
  return { themes, rejets };
}

export function direPhrase({ themes, rejets = [] }) {
  let r = 'De gauche à droite : ' + themes.map((t) => t.theme + (t.incertain ? ' ?' : '')).join(' · ') + (themes[themes.length - 1].incertain ? '' : '.');
  if (rejets.length) r += ` Je n'ai pas su lire : ${rejets.map((l) => `« ${l} »`).join(', ')}.`;
  return r;
}

export const etatVide = () => ({ format: 1, phrases: [], aires: [], reponses: [] });

// La dernière phrase collée est la courante ; les autres restent. Une aire suit
// la place que la nouvelle phrase donne à son thème ; un thème qui n'y est plus
// garde son aire et sa dernière place. La même phrase recollée ne change rien.
export function garderPhrase(etat, phrase, t) {
  const avant = phraseCourante(etat);
  if (avant && JSON.stringify(avant.themes) === JSON.stringify(phrase.themes)) return etat;
  const place = new Map(phrase.themes.map((x) => [cle(x.theme), x.place]));
  return { ...etat, phrases: [...etat.phrases, { t, themes: phrase.themes }],
    aires: etat.aires.map((a) => (place.has(cle(a.theme)) ? { ...a, place: place.get(cle(a.theme)) } : a)) };
}
export const phraseCourante = (etat) => etat.phrases[etat.phrases.length - 1] || null;

// Les aires dont le thème n'est plus dans la phrase courante.
export function horsPhrase(etat) {
  const ph = phraseCourante(etat), dans = new Set(ph ? ph.themes.map((x) => cle(x.theme)) : []);
  return etat.aires.filter((a) => cartesDe(a).length && !dans.has(cle(a.theme)));
}

// Le thème que désignent ses mots. Rend la liste des thèmes possibles : un seul,
// c'est clair ; plusieurs, Flora demande ; aucun, elle le dit. Le singulier et le
// pluriel se valent.
const nombre = (s) => s.split(' ').map((w) => (w.length > 3 ? w.replace(/[sx]$/, '') : w)).join(' ');
export const memeTheme = (a, b) => cle(a) === cle(b);
export function themesNommes(etat, mots) {
  const ph = phraseCourante(etat), m = nombre(cle(mots)), de = (t) => nombre(cle(t.theme));
  if (!ph || !m) return [];
  const exact = ph.themes.filter((t) => de(t) === m);
  if (exact.length) return exact;
  const bord = (a, b) => ` ${a} `.includes(` ${b} `);
  return ph.themes.filter((t) => bord(m, de(t)) || bord(de(t), m));
}

// Déplacer un thème dans la phrase, sans la recoller : { theme, cote, de } où cote est
// 'gauche' ou 'droite' (d'un autre thème, `de`), 'debut' ou 'fin'. C'est une version de
// plus ; le thème prend une place entre ses deux nouveaux voisins, et n'est plus incertain
// (la personne vient de le dire).
export function deplacerTheme(etat, { theme, cote, de = null }, t) {
  const ph = phraseCourante(etat);
  const x = ph && ph.themes.find((y) => memeTheme(y.theme, theme));
  if (!x) return etat;
  const autres = ph.themes.filter((y) => y !== x);
  const j = de === null ? -1 : autres.findIndex((y) => memeTheme(y.theme, de));
  if ((cote === 'gauche' || cote === 'droite') && j < 0) return etat;
  const k = cote === 'debut' ? 0 : cote === 'fin' ? autres.length : cote === 'gauche' ? j : j + 1;
  if (ph.themes.indexOf(x) === k) return etat;   // il y est déjà
  const avant = k ? autres[k - 1].place : 0, apres = k < autres.length ? autres[k].place : 100;
  const themes = [...autres.slice(0, k), { ...x, place: Math.round((avant + apres) * 50) / 100, incertain: false }, ...autres.slice(k)];
  return garderPhrase(etat, { themes }, t);
}

// ------------------------------------------------------------------ l'aire

// Une aire par thème. Désigner un second ensemble pour le même thème l'ajoute au
// premier : une version de plus, rien d'effacé. Une carte n'est que dans une aire
// à la fois : la prendre ici l'ôte de l'autre, qui garde sa version d'avant.
export function naitre(etat, { theme, cartes, t }) {
  const ph = phraseCourante(etat);
  const th = ph && ph.themes.find((x) => cle(x.theme) === cle(theme));
  if (!th) return { etat, erreur: 'theme' };
  const prises = [...new Set(cartes)];
  if (prises.length < 2) return { etat, erreur: 'cartes' };
  const k = cle(th.theme), dedans = new Set(prises), otees = [];
  let connue = false;
  const aires = etat.aires.map((a) => {
    const avant = cartesDe(a);
    if (cle(a.theme) === k) {
      connue = true;
      return version({ ...a, theme: th.theme, place: th.place }, [...new Set([...avant, ...prises])], t);
    }
    const restent = avant.filter((c) => !dedans.has(c));
    if (restent.length < avant.length) otees.push({ theme: a.theme, n: avant.length - restent.length });
    return version(a, restent, t);
  });
  if (!connue) aires.push(version({ theme: th.theme, place: th.place, versions: [] }, prises, t));
  return { etat: { ...etat, aires, reponses: gesteNeuf(etat.reponses, k, dedans) }, otees };
}

// Une version ne garde que ce qui entre et ce qui sort : l'histoire d'une aire reste
// petite dans la mémoire du téléphone, même après cent liens.
function version(a, cartes, t) {
  const avant = new Set(cartesDe(a)), apres = new Set(cartes);
  const plus = [...apres].filter((c) => !avant.has(c)), moins = [...avant].filter((c) => !apres.has(c));
  return plus.length || moins.length ? { ...a, versions: [...a.versions, { t, plus, moins }] } : a;
}
// Les cartes d'une aire aujourd'hui, ou à sa n-ième version.
export function cartesDe(aire, n = aire.versions.length) {
  const s = new Set();
  for (const v of aire.versions.slice(0, n)) { for (const c of v.moins) s.delete(c); for (const c of v.plus) s.add(c); }
  return [...s];
}
// Défaire ce qui a été fait à l'instant t : la phrase collée, ou l'aire désignée, à ce moment-là.
export function defaire(etat, t) {
  const reste = { ...etat, phrases: etat.phrases.filter((p) => p.t !== t),
    aires: etat.aires.map((a) => ({ ...a, versions: a.versions.filter((v) => v.t !== t) })).filter((a) => a.versions.length) };
  const ph = phraseCourante(reste), place = new Map((ph ? ph.themes : []).map((x) => [cle(x.theme), x.place]));
  return { ...reste, aires: reste.aires.map((a) => (place.has(cle(a.theme)) ? { ...a, place: place.get(cle(a.theme)) } : a)) };
}
// Vider une aire : une version de plus, sans carte. Les liens et les cartes n'en savent rien.
export const vider = (etat, theme, t) => ({ ...etat, aires: etat.aires.map((a) => (memeTheme(a.theme, theme) ? version(a, [], t) : a)) });

// Le geste le plus récent l'emporte : relier une carte à la main lève un ancien non pour
// cette aire, et un ancien oui pour une autre.
const gesteNeuf = (reponses, k, cartes) => reponses.filter((r) => !cartes.has(r.carte) || r.oui === (cle(r.theme) === k));

// Les liens que la personne a faits À LA MAIN depuis (jamais ceux que Flora a
// proposés) prolongent les aires : [[idA, idB], …]. Une carte reliée à deux aires
// n'entre dans aucune, elle est rendue dans `ponts`.
export function prolonger(etat, paires, t) {
  const voisins = new Map(), mettre = (a, b) => { if (!voisins.has(a)) voisins.set(a, []); voisins.get(a).push(b); };
  for (const [a, b] of paires) { mettre(a, b); mettre(b, a); }
  const deja = new Map();
  etat.aires.forEach((a, i) => cartesDe(a).forEach((c) => deja.set(c, i)));
  const atteintes = new Map();
  etat.aires.forEach((a, i) => {
    const file = [...cartesDe(a)], vues = new Set(file);
    while (file.length) for (const v of voisins.get(file.pop()) || []) {
      if (vues.has(v) || deja.has(v)) continue;
      vues.add(v); file.push(v);
      atteintes.set(v, [...(atteintes.get(v) || []), i]);
    }
  });
  const ponts = [], neuves = etat.aires.map(() => []);
  for (const [c, l] of atteintes) if (l.length > 1) ponts.push(c); else neuves[l[0]].push(c);
  let reponses = etat.reponses;
  const aires = etat.aires.map((a, i) => {
    if (!neuves[i].length) return a;
    reponses = gesteNeuf(reponses, cle(a.theme), new Set(neuves[i]));
    return version(a, [...cartesDe(a), ...neuves[i]], t);
  });
  return { etat: { ...etat, aires, reponses }, ponts };
}

// Ses oui et ses non, la dernière réponse seulement pour chaque carte et aire.
// Les propositions de Flora sans réponse n'apprennent rien.
export function repondre(etat, { carte, theme, oui, part = null, t }) {
  const autres = etat.reponses.filter((r) => r.carte !== carte || (!memeTheme(r.theme, theme) && !(oui && r.oui)));
  return { ...etat, reponses: [...autres, { carte, theme, oui: !!oui, part, t }] };
}

function exemples(etat, aire) {
  const mien = etat.reponses.filter((r) => cle(r.theme) === cle(aire.theme));
  const non = mien.filter((r) => !r.oui).map((r) => r.carte), refus = new Set(non);
  const oui = mien.filter((r) => r.oui).map((r) => r.carte);
  return { pour: [...new Set([...cartesDe(aire), ...oui])].filter((c) => !refus.has(c)), contre: non, dits: new Set(oui) };
}

export function mesure(etat) {
  const par = new Map();
  for (const r of etat.reponses) {
    const m = par.get(r.theme) || { theme: r.theme, oui: 0, non: 0 };
    m[r.oui ? 'oui' : 'non']++;
    par.set(r.theme, m);
  }
  return [...par.values()];
}

// ----------------------------------------------------------------- le flair

// `cartes` : tout l'espace, [{ id, sorte, v }], v un tableau de nombres (ou rien).
// Chaque sorte est recentrée sur elle-même : ce que toutes les vidéos, ou toutes
// les conversations, ont en commun ne compte pas comme une ressemblance.
export function preparer(cartes, reglages = {}) {
  const R = { ...REGLAGES, ...reglages };
  // Des vecteurs d'une autre longueur que la plupart ne se comparent pas : comme s'ils manquaient.
  const parLongueur = new Map();
  for (const c of cartes) if (c.v && c.v.length) parLongueur.set(c.v.length, (parLongueur.get(c.v.length) || 0) + 1);
  const d = parLongueur.size ? [...parLongueur].sort((a, b) => b[1] - a[1])[0][0] : 0;
  const avec = cartes.filter((c) => d && c.v && c.v.length === d), n = avec.length;
  const sansVecteur = new Set(cartes.filter((c) => !(d && c.v && c.v.length === d)).map((c) => c.id));
  const M = new Float32Array(n * d), rang = new Map(), sorte = new Array(n);
  const tas = new Map();
  avec.forEach((c, i) => {
    rang.set(c.id, i);
    const s = c.sorte || '';
    if (!tas.has(s)) tas.set(s, []);
    tas.get(s).push(i);
  });
  for (const [s, ix] of tas) {
    const m = new Float64Array(d);
    for (const i of ix) { const v = avec[i].v; let q = 0; for (let k = 0; k < d; k++) q += v[k] * v[k]; q = Math.sqrt(q) || 1; for (let k = 0; k < d; k++) m[k] += v[k] / q / ix.length; }
    // Une sorte de quelques cartes n'a pas de « commun » fiable : pas de recentrage.
    const part = ix.length >= 20 ? 1 : 0;
    for (const i of ix) {
      const v = avec[i].v; let q = 0, w = 0;
      for (let k = 0; k < d; k++) q += v[k] * v[k];
      q = Math.sqrt(q) || 1;
      for (let k = 0; k < d; k++) { const x = v[k] / q - part * m[k]; M[i * d + k] = x; w += x * x; }
      w = Math.sqrt(w) || 1;
      for (let k = 0; k < d; k++) M[i * d + k] /= w;
      sorte[i] = ix.length >= R.sorteMin ? s : '*';
    }
  }
  const ids = avec.map((c) => c.id), groupes = new Map([['*', ids.map((_, i) => i)]]);
  for (const [s, ix] of tas) if (ix.length >= R.sorteMin) groupes.set(s, ix);
  return { R, M, d, n, ids, rang, sorte, groupes, sansVecteur };
}

function ressemblances(P, i) {
  const { M, d, n } = P, r = new Float32Array(n), a = i * d;
  for (let j = 0, b = 0; j < n; j++) { let s = 0; for (let k = 0; k < d; k++) s += M[a + k] * M[b + k]; r[j] = s; b += d; }
  return r;
}

// De combien chaque carte sort de l'ordinaire, vue d'une carte de l'aire et dans
// sa sorte : 0, ni plus ni moins proche que les autres ; 4, quatre écarts types.
function ecartsVusDe(P, i) {
  const s = ressemblances(P, i), r = new Float32Array(P.n);
  for (const [g, ix] of P.groupes) {
    let m = 0, q = 0, k = 0;
    for (const j of ix) if (j !== i) { m += s[j]; q += s[j] * s[j]; k++; }
    m /= k || 1;
    const e = Math.sqrt(Math.max(q / (k || 1) - m * m, 1e-12));
    for (const j of ix) if (P.sorte[j] === g) r[j] = (s[j] - m) / e;
  }
  return r;
}

// La note d'une carte pour une aire : la moyenne de ses `appuis` meilleurs
// écarts. Une seule carte très proche par hasard ne suffit pas.
function noter(ecarts, j, sauf, appuis) {
  const l = [];   // les meilleurs, dans l'ordre, `appuis` au plus
  for (let e = 0; e < ecarts.length; e++) {
    if (e === sauf) continue;
    const r = ecarts[e][j];
    if (l.length === appuis && r <= l[appuis - 1]) continue;
    let k = l.length < appuis ? l.push(r) - 1 : appuis - 1;
    while (k > 0 && l[k - 1] < r) { l[k] = l[k - 1]; k--; }
    l[k] = r;
  }
  let s = 0;
  for (const r of l) s += r;
  return s / l.length;
}

const mediane = (l) => { const t = [...l].sort((a, b) => a - b), m = t.length >> 1; return t.length % 2 ? t[m] : (t[m - 1] + t[m]) / 2; };
// Dans un tableau croissant, combien sont strictement au-dessus de x.
const auDessus = (t, x) => { let a = 0, b = t.length; while (a < b) { const m = (a + b) >> 1; if (t[m] <= x) a = m + 1; else b = m; } return t.length - a; };

// Ce qu'une aire sait d'elle-même avant de regarder les dépôts.
export function apprendre(P, etat, aire) {
  const { pour, contre, dits } = exemples(etat, aire);
  const ix = pour.filter((c) => P.rang.has(c)).map((c) => P.rang.get(c));
  const r = { theme: aire.theme, place: aire.place, total: pour.length, lues: ix.length };
  if (ix.length < 2) return { ...r, muette: 'cartes' };
  const ecarts = ix.map((i) => ecartsVusDe(P, i)), dedans = new Set(ix);
  const non = contre.filter((c) => P.rang.has(c)).map((c) => ecartsVusDe(P, P.rang.get(c)));
  const appuis = P.R.appuis;
  // Les notes de tout ce qui n'est pas dans l'aire, par sorte.
  const dehors = new Map();
  for (const [g, l] of P.groupes) {
    dehors.set(g, Float64Array.from(l.filter((j) => !dedans.has(j)), (j) => noter(ecarts, j, -1, appuis)).sort());
  }
  const part = (j, note) => { const t = dehors.get(P.sorte[j]); return (auDessus(t, note) + 1) / (t.length + 1); };
  // On lui cache ses cartes une à une : les reconnaît-elle ?
  const siennes = ix.map((j, e) => noter(ecarts, j, e, appuis));
  const reconnues = ix.filter((j, e) => part(j, siennes[e]) <= P.R.siennes).length;
  const reconnait = reconnues / ix.length;
  const aire2 = { ...r, reconnues, reconnait, ix, ecarts, non, dits, dedans, dehors, part,
    limite: P.R.proche * mediane(siennes), partMax: P.R.part * reconnait };
  return reconnait < P.R.reconnait ? { ...aire2, muette: 'disparate' } : aire2;
}

function sentir(P, A, j) {
  const note = noter(A.ecarts, j, -1, P.R.appuis), part = A.part(j, note);
  const proches = A.ix.map((i, e) => ({ carte: P.ids[i], ecart: A.ecarts[e][j], dite: A.dits.has(P.ids[i]) })).sort((a, b) => b.ecart - a.ecart);
  const refus = A.non.some((r) => r[j] > note);
  return { theme: A.theme, note, part, proches: proches.slice(0, 2), refus,
    veut: part <= A.partMax && note >= A.limite && !refus };
}

// Les cartes qui ont déjà leur aire : celles que la personne y a mises, et ses oui.
export function lesPrises(etat) {
  const prises = new Set(), vivantes = etat.aires.filter((a) => cartesDe(a).length);
  for (const a of vivantes) for (const c of cartesDe(a)) prises.add(c);
  for (const r of etat.reponses) if (r.oui && vivantes.some((a) => memeTheme(a.theme, r.theme))) prises.add(r.carte);
  return prises;
}

// Les n derniers dépôts à flairer, du plus récent au plus ancien : ceux dont on a le sens
// et qu'aucune aire n'a déjà. `cartes` : [{ id, v, depose }], depose l'heure du dépôt (rien :
// ce n'est pas un dépôt). Rend aussi, sur la même période, ceux dont on n'a pas le sens.
export function derniersDepots(cartes, prises, { n = 20, maintenant = Infinity } = {}) {
  const l = cartes.filter((c) => c.depose && c.depose <= maintenant && !prises.has(c.id)).sort((a, b) => b.depose - a.depose);
  const depots = [], sans = [];
  let depuis = null;
  for (const c of l) {
    if (!(c.v && c.v.length)) { sans.push(c); continue; }
    if (depots.length === n) break;
    depots.push(c); depuis = c.depose;
  }
  return { depots, sans: depuis === null ? sans.slice(0, n) : sans.filter((c) => c.depose >= depuis), depuis };
}

// Le flair : pour chaque dépôt, une des trois réponses, ou l'aveu qu'on ne sait pas.
//   { carte, reponse: 'reclamee', theme, part, proches }
//   { carte, reponse: 'disputee', entre: [deux aires], ... }
//   { carte, reponse: 'aucune', refus }
//   { carte, reponse: 'sans vecteur' }
export function flairer(P, etat, depots) {
  const aires = etat.aires.filter((a) => cartesDe(a).length).map((a) => apprendre(P, etat, a));
  const prises = lesPrises(etat);
  const parlent = aires.filter((a) => !a.muette);
  const reponses = depots.filter((c) => !prises.has(c)).map((carte) => {
    if (!P.rang.has(carte)) return { carte, reponse: 'sans vecteur' };
    const j = P.rang.get(carte);
    const sens = parlent.map((A) => sentir(P, A, j)).sort((a, b) => b.note - a.note);
    const veulent = sens.filter((s) => s.veut);
    if (!veulent.length) return { carte, reponse: 'aucune', refus: sens.filter((s) => s.refus && s.part <= P.R.part).map((s) => s.theme) };
    const [un, deux] = veulent;
    if (deux && deux.note > P.R.net * un.note) return { carte, reponse: 'disputee', entre: [un, deux] };
    return { carte, reponse: 'reclamee', ...un };
  });
  return { reponses, aires: aires.map(({ theme, place, total, lues, reconnues, reconnait, muette, partMax }) =>
    ({ theme, place, total, lues, reconnues, reconnait, muette, partMax })) };
}

// ------------------------------------------------------------- ce qu'elle dit

// `nom(id)` rend le nom lisible d'une carte.
const citer = (s, nom) => `proche de « ${nom(s.proches[0].carte)} »${s.proches[0].dite ? ', à qui tu as dit oui' : ', que tu y as mise'}`;

export function direReponse(r, nom) {
  if (r.reponse === 'reclamee') return `**${r.theme}** la réclame : ${citer(r, nom)}.`;
  if (r.reponse === 'disputee') return `Deux aires se la disputent : ${r.entre.map((s) => `**${s.theme}** (${citer(s, nom)})`).join(' et ')}.`;
  if (r.reponse === 'sans vecteur') return "Je n'ai pas encore son sens en mémoire : je n'en dis rien.";
  if (r.refus.length) return `Aucune aire n'en veut. ${r.refus.join(' et ')} l'aurai${r.refus.length > 1 ? 'en' : ''}t prise, mais tu as dit non à une carte qui lui ressemble davantage.`;
  return "Aucune aire n'en veut.";
}

// Ce qu'une aire sait d'elle-même, dit avant tout le reste.
export function direAire(a) {
  if (a.muette === 'cartes') return `**${a.theme}** : il me faut au moins deux cartes dont j'ai le sens, j'en ai ${a.lues} sur ${a.total}.`;
  const vu = `quand je lui cache ses cartes une à une, j'en reconnais ${a.reconnues} sur ${a.lues}`;
  return a.muette ? `**${a.theme}** : ${vu}. Elles se ressemblent trop peu à mes yeux, je me tais pour elle.` : `**${a.theme}** : ${vu}.`;
}
