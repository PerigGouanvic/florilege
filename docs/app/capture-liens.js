// Lier dès la capture (Perig, 20 déc. 2026 : « si tout se passe depuis la pastille Flora
// système, on peut dès la capture établir des liens » ; « cette vidéo est semblable à telle
// autre que tu as capturée il y a 5 minutes, est-ce que je les lie ? »).
//
// Une vidéo gardée par la pastille dans TikTok (GardeTikTok.java) arrive dans la bulle par-dessus
// l'écran avec ce que la Liseuse a lu à l'écran (description, mots-clics, son). Flora la compare,
// par le sens, aux captures de la même série : en remontant les captures de la pastille tant que
// rien d'autre n'a été déposé entre-temps (Perig : « 24 heures ou plus si rien d'autre n'a été
// fait entre-temps »). Le texte comparé : le mot de Perig au verso, la légende TikTok, le texte lu.
//
// Ici, la logique seule (essai : outils/tests/test_capture_liens.mjs) ; la carte de Flora est
// dans flora.js (recevoirGarde). Les liens et les versos ne peuvent pas encore viser une carte
// (la page de l'espace la crée au retour dans Florilège) : ils attendent, rangés par numéro de
// vidéo, et la page les pose (resoudre, appelé par florilege.js).

export const CLE_CAPTURES = 'florilege-captures-pastille-v1';
export const CLE_LIENS_ATTENTE = 'florilege-liens-capture-v1';
export const CLE_VERSOS_ATTENTE = 'florilege-versos-capture-v1';
export const CAPTURES_MAX = 150;      // les plus récentes (un vecteur de 256 nombres chacune)
export const SEUIL = 0.45;            // ressemblance (cosinus) au-dessous de laquelle Flora ne propose rien : à régler à l'essai
const LONGUEUR = 1200;

const lireJSON = (stock, cle, defaut) => { try { const v = JSON.parse(stock.getItem(cle) || 'null'); return v ?? defaut; } catch (_) { return defaut; } };
const ecrireJSON = (stock, cle, v) => { try { stock.setItem(cle, JSON.stringify(v)); return true; } catch (_) { return false; } };

// ─── Le texte lu à l'écran ───────────────────────────────────────────────
// Ce que TikTok affiche autour de la vidéo : les onglets, les compteurs, les boutons ne disent
// rien de la vidéo ; restent la description, les mots-clics, le son.
const BRUIT = /^(pour toi|for you|suivis|abonnements|following|amis|friends|explorer|explore|accueil|home|boîte de réception|boite de reception|inbox|profil|profile|rechercher|search|live|shop|boutique|partager|share|j'aime|like|commentaires?|comments?|favoris|favorites|enregistrer|save|ajouter un commentaire.*|add comment.*|plus|more|voir plus|see more|suivre|follow|traduire|translate|son original|original sound|lecture|play|pause|stem|nouveau|new|sous-titres|captions)$/i;
export function nettoyerEcran(texte) {
  const vus = new Set(), garde = [];
  for (let l of String(texte || '').split('\n')) {
    l = l.replace(/\s+/g, ' ').trim();
    if (!l || vus.has(l.toLowerCase())) continue;
    vus.add(l.toLowerCase());
    if ((l.match(/\p{L}/gu) || []).length < 3) continue;                 // compteurs, icônes
    if (/^[\d\s.,]+\s*[kKmM]?$/.test(l) || BRUIT.test(l)) continue;
    if (/^\d+\s*(s|min|h|j|d|sem|w)\b/i.test(l) && l.length < 12) continue;   // « 3 j », « 2h »
    garde.push(l);
  }
  return garde.join('\n');
}

// Le texte d'une capture, pour le sens : le mot de Perig d'abord (ce sont ses mots), la
// légende, puis le texte lu à l'écran.
export function texteCapture(c) {
  return [c?.mot, c?.legende, nettoyerEcran(c?.ecran)].map(s => String(s || '').trim()).filter(Boolean)
    .filter((s, i, a) => a.indexOf(s) === i).join('\n').slice(0, LONGUEUR);
}

// ─── Les captures gardées ────────────────────────────────────────────────
export function lireCaptures(stock = globalThis.localStorage) {
  const l = lireJSON(stock, CLE_CAPTURES, []);
  return Array.isArray(l) ? l : [];
}
export function ecrireCaptures(l, stock = globalThis.localStorage) {
  const net = [...l].sort((a, b) => a.t - b.t).slice(-CAPTURES_MAX);
  return ecrireJSON(stock, CLE_CAPTURES, net);
}
// ajoute ou met à jour une capture (par son numéro de vidéo) ; rend la capture
export function noterCapture(c, stock = globalThis.localStorage) {
  const l = lireCaptures(stock), i = l.findIndex(x => x.idv === c.idv);
  const neuve = i >= 0 ? { ...l[i], ...c, t: l[i].t } : { ...c };
  if (i >= 0) l[i] = neuve; else l.push(neuve);
  ecrireCaptures(l, stock);
  return neuve;
}
export function changerCapture(idv, changement, stock = globalThis.localStorage) {
  const l = lireCaptures(stock), i = l.findIndex(x => x.idv === idv);
  if (i < 0) return null;
  l[i] = { ...l[i], ...changement };
  ecrireCaptures(l, stock);
  return l[i];
}

// ─── La série ────────────────────────────────────────────────────────────
// Les captures d'avant celle-ci, de la plus récente à la plus ancienne, tant qu'aucun autre
// dépôt (une note, une image, un partage qui n'est pas de la pastille : leurs heures dans
// `autres`) ne s'est glissé entre deux. Pas de limite d'heures.
export function serie(captures, courante, autres = []) {
  const avant = captures.filter(c => c.idv !== courante.idv && c.t <= courante.t).sort((a, b) => b.t - a.t);
  const res = [];
  let haut = courante.t;
  for (const c of avant) {
    if (autres.some(t => t > c.t && t < haut)) break;
    res.push(c);
    haut = c.t;
  }
  return res;
}
// Les heures des autres dépôts, d'après les écrits gardés par la page (florilege-ecrits-v1) :
// tout ce qui n'est pas une vidéo gardée par la pastille.
export function heuresAutres(ecrits) {
  return (Array.isArray(ecrits) ? ecrits : []).filter(e => e && !e.pastille).map(e => e.recu || e.t).filter(Number.isFinite);
}

// ─── La plus proche ──────────────────────────────────────────────────────
export function cosinus(a, b) {
  if (!a || !b || a.length !== b.length) return -1;
  let s = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { s += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return na && nb ? s / Math.sqrt(na * nb) : -1;
}
// la capture de la série qui ressemble le plus à la courante, au-dessus du seuil ; null sinon.
// sauf : les numéros à ne pas reproposer (déjà liées, refusées)
export function plusProche(courante, candidates, { seuil = SEUIL, sauf = new Set() } = {}) {
  let mieux = null;
  for (const c of candidates) {
    if (sauf.has(c.idv) || !c.v) continue;
    const s = cosinus(courante.v, c.v);
    if (s >= seuil && (!mieux || s > mieux.score)) mieux = { capture: c, score: s };
  }
  return mieux;
}
// un vecteur rangé court (4 décimales) : 256 nombres par capture
export const compacter = v => Array.from(v, x => Math.round(x * 1e4) / 1e4);

// « il y a 12 min », « il y a 3 h », « hier »
export function ilYa(t, maintenant = Date.now()) {
  const m = Math.max(0, Math.round((maintenant - t) / 6e4));
  if (m < 1) return 'à l\'instant';
  if (m < 60) return `il y a ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `il y a ${h} h`;
  const j = Math.round(h / 24);
  return j === 1 ? 'hier' : `il y a ${j} jours`;
}
// un extrait pour dire de quelle vidéo il s'agit
export function extrait(c, n = 90) {
  const t = String(c?.mot || c?.legende || nettoyerEcran(c?.ecran) || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : t;
}

// ─── Ce qui attend la page ───────────────────────────────────────────────
export function lireLiensAttente(stock = globalThis.localStorage) { const l = lireJSON(stock, CLE_LIENS_ATTENTE, []); return Array.isArray(l) ? l : []; }
export function lierEnAttente(a, b, quand = Date.now(), stock = globalThis.localStorage) {
  if (!a || !b || a === b) return false;
  const l = lireLiensAttente(stock);
  if (l.some(x => (x.a === a && x.b === b) || (x.a === b && x.b === a))) return true;
  l.push({ a, b, quand });
  return ecrireJSON(stock, CLE_LIENS_ATTENTE, l);
}
export function lireVersosAttente(stock = globalThis.localStorage) { const o = lireJSON(stock, CLE_VERSOS_ATTENTE, {}); return o && typeof o === 'object' ? o : {}; }
export function versoEnAttente(idv, texte, stock = globalThis.localStorage) {
  const o = lireVersosAttente(stock), t = String(texte || '').trim();
  if (!t) return false;
  o[idv] = o[idv] && !o[idv].includes(t) ? o[idv] + '\n' + t : t;
  return ecrireJSON(stock, CLE_VERSOS_ATTENTE, o);
}

// La taille du maillage d'une vidéo : les cartes reliées de proche en proche, par les liens
// posés (liens : [{ a, b }] en liens de cartes ; idDe : lien de carte → numéro de vidéo, ou
// null) et par les liens en attente (en numéros). Compte la vidéo elle-même.
export function tailleMaillage(idv, liens, attente, idDe = () => null) {
  const voisins = new Map(), ajout = (x, y) => { if (!voisins.has(x)) voisins.set(x, new Set()); voisins.get(x).add(y); };
  const nom = cle => { const id = idDe(cle); return id ? 'v:' + id : 'c:' + cle; };
  for (const l of liens || []) { const a = nom(l.a), b = nom(l.b); ajout(a, b); ajout(b, a); }
  for (const l of attente || []) { const a = 'v:' + l.a, b = 'v:' + l.b; ajout(a, b); ajout(b, a); }
  const depart = 'v:' + idv, vus = new Set([depart]), file = [depart];
  while (file.length) for (const y of voisins.get(file.pop()) || []) if (!vus.has(y)) { vus.add(y); file.push(y); }
  return vus.size;
}

// La page de l'espace pose ce qui attend, une fois les cartes là. lienDe : numéro de vidéo →
// lien de sa carte (ou null : pas encore là, ça attendra). relier(paires, quand) et
// verso(lien, texte) font le travail ; rend { liens, versos } : combien ont été posés.
export function resoudre({ lienDe, relier, verso, stock = globalThis.localStorage }) {
  let nl = 0, nv = 0;
  const reste = [];
  for (const l of lireLiensAttente(stock)) {
    const a = lienDe(l.a), b = lienDe(l.b);
    if (a && b) { relier([[a, b]], l.quand); nl++; } else reste.push(l);
  }
  if (nl) ecrireJSON(stock, CLE_LIENS_ATTENTE, reste);
  const vs = lireVersosAttente(stock), garde = {};
  for (const [idv, t] of Object.entries(vs)) {
    const lien = lienDe(idv);
    if (lien) { verso(lien, t); nv++; } else garde[idv] = t;
  }
  if (nv) ecrireJSON(stock, CLE_VERSOS_ATTENTE, garde);
  return { liens: nl, versos: nv };
}
