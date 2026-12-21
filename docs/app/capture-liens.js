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
// Après le premier essai (Perig, 20 déc. : « il met en relation n'importe quoi avec n'importe quoi
// avec un score de 0,4 » ; le commentaire « ne doit pas obstruer la simple recherche de
// similarités ») : deux recherches séparées. Par le contenu (légende et texte lu), comparé sans
// ce que toutes les captures TikTok ont en commun (leur moyenne retirée) ; par le mot au verso,
// par analogie avec la légende ou le mot des autres. Une capture n'est proposée que si elle
// ressort nettement des autres (écarts à la moyenne), pas au-dessus d'un chiffre fixe.
//
// Ici, la logique (essai : outils/tests/test_capture_liens.mjs) ; la comparaison tourne en
// arrière-plan (capture.html, capture-fond.js), la carte de Flora est dans flora.js. Les liens et les versos ne peuvent pas encore viser une carte
// (la page de l'espace la crée au retour dans Florilège) : ils attendent, rangés par numéro de
// vidéo, et la page les pose (resoudre, appelé par florilege.js).

export const CLE_CAPTURES = 'florilege-captures-pastille-v1';
export const CLE_LIENS_ATTENTE = 'florilege-liens-capture-v1';
export const CLE_VERSOS_ATTENTE = 'florilege-versos-capture-v1';
export const CAPTURES_MAX = 150;      // les plus récentes (un vecteur de 256 nombres chacune)
export const ECARTS = 3;              // une capture doit ressortir d'autant d'écarts des autres (médiane, écart médian) : à régler à l'essai
export const ECART_MIN = 0.05;        // l'écart ne descend pas sous ceci (des références toutes pareilles)
export const SCORE_MIN = 0.25;        // et la ressemblance (sans le commun) doit au moins valoir ceci
export const REFERENCES_MIN = 8;      // moins de captures pour mesurer les écarts : un seuil fixe, haut
export const SEUIL_SEUL = 0.55;       // ce seuil (cosinus sans le commun), tant qu'il y a moins de REFERENCES_MIN captures
export const CLE_PROPOSITIONS = 'florilege-captures-propositions-v1';
// Le curseur « Liens proposés (TikTok) » de Voir (Perig, 20 déc. : « il va nous falloir un curseur pour
// le niveau de ressemblance parce qu'on manque trop de choses ») : une générosité de 1 (prudente) à
// 5 (généreuse) ; 3, les réglages ci-dessus. Gardée dans le téléphone, lue à chaque comparaison.
export const CLE_GENEROSITE = 'florilege-captures-generosite';
export const GENEROSITE = 3;
export function reglages(g = GENEROSITE) {
  const x = Math.min(5, Math.max(1, Number(g) || GENEROSITE)), d = GENEROSITE - x;   // d : 2 (prudente) … -2 (généreuse)
  return { ecarts: ECARTS + d, seuilSeul: SEUIL_SEUL + 0.1 * d, scoreMin: SCORE_MIN + 0.05 * d };
}
export function lireGenerosite(stock = globalThis.localStorage) {
  try { const g = parseFloat(stock.getItem(CLE_GENEROSITE)); return Number.isFinite(g) ? Math.min(5, Math.max(1, g)) : GENEROSITE; } catch (_) { return GENEROSITE; }
}
export function ecrireGenerosite(g, stock = globalThis.localStorage) { try { stock.setItem(CLE_GENEROSITE, String(g)); } catch (_) { /* rien */ } }
const LONGUEUR = 1200;

const lireJSON = (stock, cle, defaut) => { try { const v = JSON.parse(stock.getItem(cle) || 'null'); return v ?? defaut; } catch (_) { return defaut; } };
const ecrireJSON = (stock, cle, v) => { try { stock.setItem(cle, JSON.stringify(v)); return true; } catch (_) { return false; } };

// ─── Le texte lu à l'écran ───────────────────────────────────────────────
// Ce que TikTok affiche autour de la vidéo : les onglets, les compteurs, les boutons ne disent
// rien de la vidéo ; restent la description, les mots-clics, le son.
// Après l'essai (Perig, 20 déc. : l'extrait cité « Créer Messages Communauté Montréal Vidéo
// Attribuer un « J'aime » à la vidéo. 22 034 », « du texte pas informatif ») : aussi les onglets
// d'en bas, le lieu affiché en haut, et les étiquettes des boutons pour l'accessibilité (une
// action et son compte) ; un mot seul, sans # ni @, ne dit rien de la vidéo.
const ETIQUETTE = /(attribuer|retirer|ajouter|ouvrir|voir|lire|écouter|partager|enregistrer|j.aime|like|comment|favori|profil|bouton|button|son de|sound|musique|music)\b.*\d|^(attribuer|retirer|ajouter|ouvrir|voir|lire|écouter|aimer|partager|enregistrer|suivre|s.abonner)\b/i;
const BRUIT = /^(créer|create|messages?|communauté|community|vidéo|video|photo|images?|lieu|pour toi|for you|suivis|abonnements|following|amis|friends|explorer|explore|accueil|home|boîte de réception|boite de reception|inbox|profil|profile|rechercher|search|live|shop|boutique|partager|share|j'aime|like|commentaires?|comments?|favoris|favorites|enregistrer|save|ajouter un commentaire.*|add comment.*|plus|more|voir plus|see more|suivre|follow|traduire|translate|son original|original sound|lecture|play|pause|stem|nouveau|new|sous-titres|captions)$/i;
export function nettoyerEcran(texte) {
  const vus = new Set(), garde = [];
  for (let l of String(texte || '').split('\n')) {
    l = l.replace(/\s+/g, ' ').trim();
    if (!l || vus.has(l.toLowerCase())) continue;
    vus.add(l.toLowerCase());
    if ((l.match(/\p{L}/gu) || []).length < 3) continue;                 // compteurs, icônes
    if (/^[\d\s.,]+\s*[kKmM]?$/.test(l) || BRUIT.test(l)) continue;
    if (/^\d+\s*(s|min|h|j|d|sem|w)\b/i.test(l) && l.length < 12) continue;   // « 3 j », « 2h »
    if (ETIQUETTE.test(l)) continue;                                      // « Attribuer un « J'aime » à la vidéo. 22 034 »
    if (!/[#@]/.test(l) && l.split(' ').length <= 2 && l.length < 20) continue;   // un mot seul : un onglet, un lieu
    garde.push(l);
  }
  return garde.join('\n');
}

// Le texte d'une capture, pour le sens, sans le mot de Perig (il a sa propre recherche) :
// la légende, puis le texte lu à l'écran (sans le son : « son original - … » est partout).
export function texteBase(c) {
  const ecran = nettoyerEcran(c?.ecran).split('\n').filter(l => !/^(son original|original sound|♬)/i.test(l)).join('\n');
  return [c?.legende, ecran].map(s => String(s || '').trim()).filter(Boolean)
    .filter((s, i, a) => a.indexOf(s) === i).join('\n').slice(0, LONGUEUR);
}
export const texteMot = c => String(c?.mot || '').trim().slice(0, LONGUEUR);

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
const normer = v => { let n = 0; for (const x of v) n += x * x; n = Math.sqrt(n) || 1; return v.map(x => x / n); };
// la moyenne des vecteurs de contenu : ce que toutes les captures TikTok ont en commun
export function commun(captures) {
  const vs = captures.map(c => c.vb).filter(Boolean);
  if (vs.length < 2) return null;
  const m = new Array(vs[0].length).fill(0);
  for (const v of vs) for (let i = 0; i < m.length; i++) m[i] += v[i] / vs.length;
  return m;
}
export const sansCommun = (v, m) => (v && m ? normer(v.map((x, i) => x - m[i])) : v);

// La plus ressortante parmi les candidates (la série), mesurée contre toutes les autres captures
// (références) : score(c) → nombre, ou null si on ne peut pas comparer. Rend { capture, score,
// ecarts } ou null. Assez de références : il faut ressortir d'ECARTS écarts (médiane, écart médian) ; sinon, SEUIL_SEUL.
export function ressortante(candidates, references, score, { sauf = new Set(), reglage = reglages() } = {}) {
  const { ecarts, seuilSeul, scoreMin } = reglage;
  const tous = references.map(c => ({ c, s: score(c) })).filter(x => x.s != null);
  let mieux = null;
  for (const c of candidates) {
    if (sauf.has(c.idv)) continue;
    const s = score(c);
    if (s != null && (!mieux || s > mieux.score)) mieux = { capture: c, score: s };
  }
  if (!mieux) return null;
  if (tous.length < REFERENCES_MIN) return mieux.score >= seuilSeul ? { ...mieux, ecarts: null } : null;
  // médiane et écart médian (une série de vidéos semblables ne fait pas monter la mesure)
  const med = l => { const t = [...l].sort((a, b) => a - b), k = t.length >> 1; return t.length % 2 ? t[k] : (t[k - 1] + t[k]) / 2; };
  const m = med(tous.map(x => x.s));
  const et = Math.max(ECART_MIN, 1.4826 * med(tous.map(x => Math.abs(x.s - m))));
  const z = (mieux.score - m) / et;
  return z >= ecarts && mieux.score >= scoreMin ? { ...mieux, ecarts: z } : null;
}

// Les propositions pour une capture : par le contenu, par le mot, par l'auteur (une autre vidéo
// chaque fois). captures : toutes (avec vb, vm) ; serie : les candidates ; sauf : à ne pas proposer.
export function propositions(cour, captures, serie, sauf = new Set(), reglage = reglages()) {
  const autres = captures.filter(c => c.idv !== cour.idv);
  const m = commun(captures);
  const res = [];
  const deja = () => new Set([...sauf, ...res.map(r => r.capture.idv)]);
  if (cour.vb) {
    const q = sansCommun(cour.vb, m);
    const p = ressortante(serie, autres, c => (c.vb ? cosinus(q, sansCommun(c.vb, m)) : null), { sauf, reglage });
    if (p) res.push({ ...p, par: 'contenu' });
  }
  if (cour.vm) {
    // par analogie : le mot ressemble à la légende ou au mot d'une autre
    const s = c => { const l = [c.vb && cosinus(cour.vm, c.vb), c.vm && cosinus(cour.vm, c.vm)].filter(x => typeof x === 'number'); return l.length ? Math.max(...l) : null; };
    const p = ressortante(serie, autres, s, { sauf: deja(), reglage });
    if (p) res.push({ ...p, par: 'mot' });
  }
  // le même auteur, indépendamment du sens (Perig, 20 déc.) : la plus récente de la série
  const a = String(cour.auteur || '').toLowerCase();
  if (a) {
    const ex = deja();
    const meme = serie.filter(c => !ex.has(c.idv) && String(c.auteur || '').toLowerCase() === a).sort((x, y) => y.t - x.t)[0];
    if (meme) res.push({ capture: meme, score: 1, ecarts: null, par: 'auteur' });
  }
  return res;
}

// Toute la comparaison d'une capture (en arrière-plan, ou de nouveau après un mot au verso).
// vectoriser(textes) → vecteurs (256, normés) ; legende(c) → texte ou '' ; ecrits : les écrits de
// la page (pour couper la série). Rend les propositions neuves, gardées dans CLE_PROPOSITIONS.
export async function comparer({ idv, vectoriser, legende, ecrits = [], empreinte, stock = globalThis.localStorage, maintenant = Date.now() }) {
  let c = lireCaptures(stock).find(x => x.idv === idv);
  if (!c) return [];
  if (!c.legendeDemandee) c = changerCapture(idv, { legende: (await legende(c)) || '', legendeDemandee: true }, stock) || c;
  const serieAvant = serie(lireCaptures(stock), c, heuresAutres(ecrits));
  // les vecteurs qui manquent : le contenu (neuf), le mot (neuf ou changé), pour toutes les captures gardées
  const aFaire = [];
  for (const x of lireCaptures(stock)) {
    const b = texteBase(x), m = texteMot(x);
    if (b && x.hb !== empreinte(b)) aFaire.push([x.idv, 'b', b]);
    if (m && x.hm !== empreinte(m)) aFaire.push([x.idv, 'm', m]);
  }
  if (aFaire.length) {
    const vs = await vectoriser(aFaire.map(a => a[2]));
    const l = lireCaptures(stock);
    aFaire.forEach(([id, sorte, t], k) => {
      const x = l.find(y => y.idv === id);
      if (x) Object.assign(x, sorte === 'b' ? { vb: compacter(vs[k]), hb: empreinte(t) } : { vm: compacter(vs[k]), hm: empreinte(t) });
    });
    ecrireCaptures(l, stock);
  }
  if (!serieAvant.length) return [];
  const toutes = lireCaptures(stock), cour = toutes.find(x => x.idv === idv);
  const candidates = serieAvant.map(x => toutes.find(y => y.idv === x.idv)).filter(Boolean);
  const dejaProposees = lirePropositions(stock).filter(p => p.idv === idv).map(p => p.vers);
  const liees = lireLiensAttente(stock).filter(l => l.a === idv || l.b === idv).map(l => (l.a === idv ? l.b : l.a));
  const ps = propositions(cour, toutes, candidates, new Set([...(cour.refusees || []), ...dejaProposees, ...liees]), reglages(lireGenerosite(stock)));
  const neuves = ps.map((p, k) => ({ id: 'cap-' + maintenant.toString(36) + '-' + k, idv, vers: p.capture.idv, par: p.par,
    score: p.score, ecarts: p.ecarts, quand: maintenant, etat: 'attente' }));
  if (neuves.length) ecrirePropositions([...lirePropositions(stock), ...neuves], stock);
  return neuves;
}

// les propositions gardées : { id, idv, vers, par, score, ecarts, quand, etat: attente | montree | liee | non }
export function lirePropositions(stock = globalThis.localStorage) { const l = lireJSON(stock, CLE_PROPOSITIONS, []); return Array.isArray(l) ? l : []; }
export function ecrirePropositions(l, stock = globalThis.localStorage) { return ecrireJSON(stock, CLE_PROPOSITIONS, l.slice(-200)); }
export function changerProposition(id, changement, stock = globalThis.localStorage) {
  const l = lirePropositions(stock), i = l.findIndex(p => p.id === id);
  if (i < 0) return null;
  l[i] = { ...l[i], ...changement };
  ecrirePropositions(l, stock);
  return l[i];
}
// la phrase de Flora pour une proposition
export function phrase(p, autre, n = 1, maintenant = Date.now()) {
  const ext = extrait(autre), quand = ilYa(autre?.t ?? maintenant, maintenant);
  const fin = (ext ? ` : « ${ext} »` : '') + '.' + (n > 1 ? ` Elle est dans un maillage de ${n} cartes.` : '') + ' Je les lie ?';
  if (p.par === 'auteur') return `Du même auteur, @${autre?.auteur || '?'} : une vidéo gardée ${quand}` + fin + '\n*même auteur*';
  const force = p.ecarts != null ? `ressort de ${p.ecarts.toFixed(1).replace('.', ',')} écarts` : `ressemblance ${p.score.toFixed(2).replace('.', ',')}`;
  return `Semblable ${p.par === 'mot' ? 'par ton mot ' : ''}à ${autre?.auteur ? '@' + autre.auteur : 'une vidéo'}, gardée ${quand}`
    + fin + `\n*${p.par === 'mot' ? 'par ton mot' : 'par le contenu'}, ${force}*`;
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
  // le mot de Perig, sinon la légende, sinon la plus longue ligne lue (la description, d'habitude)
  const lignes = texteBase(c).split('\n').sort((a, b) => b.length - a.length);
  const t = String(c?.mot || c?.legende || lignes[0] || '').replace(/\s+/g, ' ').trim();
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
