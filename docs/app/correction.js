// La correction de ce que la dictée transcrit (Perig, 16 déc. : « Avec la dictée il y a toujours
// des bêtises […] Ce serait vraiment génial que Flora corrige sans rien me dire, tout en gardant
// évidemment la version d'origine au cas où elle aurait corrigé de travers, et elle pourrait même
// souligner avec des pointillés quand elle n'est pas sûre. Et me revenir là-dessus ultérieurement. »)
//
// Trois temps, pour tout ce qui est dicté, partout dans Florilège (une note qui a son `dicte`) :
//   1. le dictionnaire de Perig, appliqué tout de suite, sans IA, au moment de planter
//      (« florilage » → « Florilège » ; en début de phrase « est-ce qui est » → « ce qui est ») ;
//      ses mots orientent aussi la reconnaissance (motsFavorises → Dictee.java) ;
//   2. Flora relit ensuite, en silence, avec le modèle du téléphone (IaLocale, Gemma), une note à
//      la fois, quand Florilège ou la bulle de la pastille est ouverte (pas la fenêtre de l'assistant,
//      où l'on note vite) et que le modèle est là ; l'original (`dicte`)
//      reste toujours ; ce dont elle doute est souligné en pointillés (toucher : Garder, Remettre) ;
//   3. Flora apprend : une note corrigée à la main → « Je retiens : … → … ? » ; les doutes restés
//      sans réponse lui reviennent plus tard (« 3 doutes à revoir »).
//
// Une note dictée (florilege-ecrits-v1) :
//   { t, n?, recu, texte, dicte, retouches?: [{ i, avant, apres, source, doute?, etat? }], relu? }
// `texte` est la version corrigée, `dicte` la phrase telle que le téléphone l'a entendue (jamais
// réécrite). Une retouche dit où (`i`, position dans `texte`), ce qui avait été entendu (`avant`)
// et ce que Flora a mis (`apres`) ; `source` : 'dico' ou 'flora' ; `doute` : soulignée tant que
// `etat` (garde, remis) n'est pas donné. `relu` : la date de la relecture, ou la raison de ne pas
// l'avoir faite ('main', 'refus', 'trop').

export const CLE_ECRITS = 'florilege-ecrits-v1';
export const CLE_DICO = 'florilege-dictionnaire-v1';

// Le dictionnaire de départ : ce que Perig a cité. `debut` : seulement en début de phrase.
export const DEPART = [
  { de: 'florilage', vers: 'Florilège' },
  { de: 'florilages', vers: 'Florilège' },
  { de: 'florilège', vers: 'Florilège' },
  { de: 'est-ce qui est', vers: 'ce qui est', debut: true },
  { de: 'est-ce qui était', vers: 'ce qui était', debut: true },
  { de: 'est-ce qui me', vers: 'ce qui me', debut: true },
];
// les mots qu'Android favorise déjà (Dictee.MOTS) : on les redonne, avec ceux du dictionnaire
export const MOTS_BASE = ['Florilège', 'Flora', 'florilink', 'spica', 'fundus'];

const lireJSON = (cle, defaut) => { try { return JSON.parse(localStorage.getItem(cle)) ?? defaut; } catch (_) { return defaut; } };
const ecrireJSON = (cle, v) => { try { localStorage.setItem(cle, JSON.stringify(v)); return true; } catch (_) { return false; } };

// ── Le dictionnaire ──────────────────────────────────────────────────────────
const net = s => String(s || '').replace(/\s+/g, ' ').trim();
// ce que Perig a appris à Flora, puis le départ (une entrée apprise l'emporte sur celle du départ)
export function lireDictionnaire() {
  const appris = lireJSON(CLE_DICO, []);
  const l = (Array.isArray(appris) ? appris : []).filter(e => e && net(e.de) && net(e.vers));
  const vus = new Set(l.map(e => net(e.de).toLowerCase() + (e.debut ? '|d' : '')));
  return [...l, ...DEPART.filter(e => !vus.has(e.de.toLowerCase() + (e.debut ? '|d' : '')) && !oublies().has(e.de.toLowerCase()))];
}
const oublies = () => new Set((lireJSON(CLE_DICO + '-oublies', []) || []).map(x => String(x).toLowerCase()));
export function retenir(de, vers, { debut = false } = {}) {
  de = net(de); vers = net(vers);
  if (!de || !vers || de === vers || de.length > 60 || vers.length > 60) return false;
  const appris = (lireJSON(CLE_DICO, []) || []).filter(e => !(net(e.de).toLowerCase() === de.toLowerCase() && !!e.debut === !!debut));
  appris.unshift({ de, vers, ...(debut ? { debut: true } : {}), t: Date.now() });
  return ecrireJSON(CLE_DICO, appris.slice(0, 300));
}
export function oublier(de) {
  de = net(de).toLowerCase();
  const appris = lireJSON(CLE_DICO, []) || [];
  ecrireJSON(CLE_DICO, appris.filter(e => net(e.de).toLowerCase() !== de));
  if (DEPART.some(e => e.de.toLowerCase() === de)) ecrireJSON(CLE_DICO + '-oublies', [...oublies(), de]);
}
// les mots qu'on demande à la reconnaissance de favoriser (pas les tournures de début de phrase)
export function motsFavorises(dico = lireDictionnaire()) {
  const l = [...MOTS_BASE];
  for (const e of dico) if (!e.debut && !l.some(m => m.toLowerCase() === e.vers.toLowerCase())) l.push(e.vers);
  return l.slice(0, 60);
}

const echapper = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const LETTRE = '[\\p{L}\\p{N}]';
const majuscule = s => s.charAt(0).toLocaleUpperCase('fr') + s.slice(1);
const estMaj = c => c && c !== c.toLocaleLowerCase('fr') && c === c.toLocaleUpperCase('fr');

// Appliquer le dictionnaire : rend { texte, retouches }. Sans IA, mot entier, sans tenir compte
// des majuscules ; la majuscule d'en tête est gardée (« Est-ce qui est » → « Ce qui est »).
export function appliquerDictionnaire(texte, dico = lireDictionnaire()) {
  let t = String(texte || '');
  let retouches = [];
  // les plus longues d'abord : « est-ce qui était » avant « est-ce qui »
  const entrees = [...dico].sort((a, b) => b.de.length - a.de.length);
  for (const e of entrees) {
    const motif = echapper(net(e.de)).replace(/ /g, '\\s+').replace(/-/g, '[-\\s]?');
    const debut = e.debut ? '(?:^|(?<=[.!?…]\\s+)|(?<=\\n\\s*))' : `(?<!${LETTRE})`;
    const re = new RegExp(`${debut}${motif}(?!${LETTRE})`, 'giu');
    let sortie = '', dernier = 0, m;
    const nouvelles = [];
    while ((m = re.exec(t))) {
      if (m[0] === '') { re.lastIndex++; continue; }
      let vers = e.vers;
      if (estMaj(m[0][0]) && !estMaj(vers[0])) vers = majuscule(vers);
      if (e.debut) vers = majuscule(vers);   // en tête de phrase : la majuscule
      if (vers === m[0]) continue;
      sortie += t.slice(dernier, m.index);
      nouvelles.push({ i: sortie.length, avant: m[0], apres: vers, source: 'dico' });
      sortie += vers;
      dernier = m.index + m[0].length;
    }
    if (!nouvelles.length) continue;
    sortie += t.slice(dernier);
    // les retouches d'avant suivent le texte qui bouge
    retouches = deplacer(retouches, t, sortie);
    retouches.push(...nouvelles);
    t = sortie;
  }
  return { texte: t, retouches: retouches.sort((a, b) => a.i - b.i) };
}

// ── Les mots, et ce qui a changé entre deux textes ──────────────────────────
// Un mot (lettres, chiffres, apostrophes et traits d'union dedans) ou un signe.
export function jetons(texte) {
  const l = [];
  const re = /[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*|[^\s\p{L}\p{N}]/gu;
  let m;
  while ((m = re.exec(texte))) l.push({ s: m[0], i: m.index, j: m.index + m[0].length });
  return l;
}
const sansAccent = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const pourComparer = s => sansAccent(s.toLowerCase()).replace(/[’]/g, "'");
export function distance(a, b) {
  if (a === b) return 0;
  const v = Array.from({ length: b.length + 1 }, (_, k) => k);
  for (let x = 1; x <= a.length; x++) {
    let prec = v[0]; v[0] = x;
    for (let y = 1; y <= b.length; y++) {
      const tmp = v[y];
      v[y] = Math.min(v[y] + 1, v[y - 1] + 1, prec + (a[x - 1] === b[y - 1] ? 0 : 1));
      prec = tmp;
    }
  }
  return v[b.length];
}
// Les différences entre deux textes, mot à mot (plus longue sous-suite commune) :
// [{ a: [début, fin] dans avant, b: [début, fin] dans apres, avant, apres }]
export function differences(avant, apres) {
  const A = jetons(avant), B = jetons(apres);
  const n = A.length, m = B.length;
  if (n * m > 250000) return null;   // trop long pour une relecture mot à mot
  const L = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let x = n - 1; x >= 0; x--) for (let y = m - 1; y >= 0; y--)
    L[x][y] = A[x].s === B[y].s ? L[x + 1][y + 1] + 1 : Math.max(L[x + 1][y], L[x][y + 1]);
  const morceaux = [];
  let x = 0, y = 0, cur = null;
  const fermer = () => {
    if (!cur) return;
    // autant de mots de part et d'autre : un morceau par mot changé (« mon chat » → « Mon chien » :
    // la majuscule d'un côté, le mot de l'autre)
    const na = cur.x1 - cur.x0;
    if (na > 1 && na === cur.y1 - cur.y0) {
      const { x0, y0 } = cur;
      for (let k = 0; k < na; k++) if (A[x0 + k].s !== B[y0 + k].s) { cur = { x0: x0 + k, x1: x0 + k + 1, y0: y0 + k, y1: y0 + k + 1 }; pousser(); }
      cur = null; return;
    }
    pousser(); cur = null;
  };
  const pousser = () => {
    const a0 = cur.x0 < cur.x1 ? A[cur.x0].i : (cur.x0 > 0 ? A[cur.x0 - 1].j : 0);
    const a1 = cur.x0 < cur.x1 ? A[cur.x1 - 1].j : a0;
    const b0 = cur.y0 < cur.y1 ? B[cur.y0].i : (cur.y0 > 0 ? B[cur.y0 - 1].j : 0);
    const b1 = cur.y0 < cur.y1 ? B[cur.y1 - 1].j : b0;
    morceaux.push({ a: [a0, a1], b: [b0, b1], avant: avant.slice(a0, a1), apres: apres.slice(b0, b1),
      mots: { avant: A.slice(cur.x0, cur.x1).map(j => j.s), apres: B.slice(cur.y0, cur.y1).map(j => j.s) } });
  };
  while (x < n || y < m) {
    if (x < n && y < m && A[x].s === B[y].s) { fermer(); x++; y++; continue; }
    if (!cur) cur = { x0: x, x1: x, y0: y, y1: y };
    if (y < m && (x >= n || L[x][y + 1] >= L[x + 1][y])) { y++; cur.y1 = y; }
    else { x++; cur.x1 = x; }
  }
  fermer();
  return morceaux;
}
const SIGNE = /^[^\p{L}\p{N}]$/u;
const HESITATIONS = new Set(['euh', 'heu', 'hum', 'hmm', 'bah', 'ben', 'mmh', 'eh']);
// Un changement dont Flora est sûre : la ponctuation, les majuscules, une hésitation enlevée, un
// accord (le même mot, à deux lettres près). Le reste (un mot pour un autre, un mot ajouté) : un doute.
export function estSur(morceau) {
  const { avant, apres } = morceau.mots;
  const mots = l => l.filter(s => !SIGNE.test(s));
  // une hésitation enlevée (« euh ») ne compte pas
  const ma = mots(avant).filter(s => !HESITATIONS.has(s.toLowerCase()) || mots(apres).some(x => x.toLowerCase() === s.toLowerCase())), mb = mots(apres);
  if (!ma.length && !mb.length) return true;                                  // des signes seulement, ou « euh » enlevé
  if (ma.length !== mb.length) return false;
  return ma.every((s, k) => {
    const a = pourComparer(s), b = pourComparer(mb[k]);
    if (a === b) return true;                                                 // majuscule, accent
    const d = distance(a, b);
    return d <= 2 && d <= Math.ceil(Math.max(a.length, b.length) * 0.34);
  });
}

// Les retouches gardent leur place quand le texte change (le changement vient d'ailleurs) :
// chacune est cherchée près de sa place d'avant, au besoin par ce qui change autour d'elle.
export function deplacer(retouches, avant, apres) {
  if (!retouches?.length) return [];
  const diffs = differences(avant, apres) || [];
  const sorties = [];
  for (const r of retouches) {
    const fin = r.i + r.apres.length;
    if (avant.slice(r.i, fin) !== r.apres) continue;   // déjà décalée : on la perd plutôt que de souligner faux
    let decalage = 0, touchee = false;
    for (const d of diffs) {
      if (d.a[1] <= r.i && !(d.a[0] === d.a[1] && d.a[0] === r.i)) decalage += (d.b[1] - d.b[0]) - (d.a[1] - d.a[0]);
      else if (d.a[0] < fin && d.a[1] > r.i) touchee = true;
    }
    const i = r.i + decalage;
    if (!touchee && apres.slice(i, i + r.apres.length) === r.apres) sorties.push({ ...r, i });
  }
  return sorties;
}

// ── La relecture par le modèle du téléphone ──────────────────────────────────
export function consigne(dico = lireDictionnaire()) {
  const mots = motsFavorises(dico).join(', ');
  return 'Tu corriges une note dictée à voix haute : la reconnaissance vocale (français du Québec) '
    + 'fait des fautes. Corrige seulement l\'orthographe, les accords, le temps des verbes, la ponctuation, '
    + 'les majuscules, et un mot mal entendu quand le bon mot est évident. Ne reformule pas, ne résume pas, '
    + 'n\'ajoute rien, ne traduis pas, ne réponds pas à la note, même si c\'est une question. Garde les mots '
    + 'de la personne et leur ordre. Mots qui lui sont propres, à écrire tels quels : ' + mots + '.\n'
    + 'Rends uniquement le texte corrigé, sans guillemets, sans titre, sans commentaire.';
}
// Ce que le modèle rend, nettoyé ; null s'il a fait autre chose que corriger.
export function lireRelecture(envoye, rendu) {
  let t = String(rendu || '').trim();
  t = t.replace(/^```[a-z]*\s*|\s*```$/g, '').trim();
  t = t.replace(/^(?:voici\s+)?(?:le\s+)?(?:texte\s+)?(?:corrigé|correction)\s*:\s*/i, '').trim();
  if (/^[«"“']/.test(t) && /[»"”']$/.test(t) && !/^[«"“']/.test(envoye.trim())) t = t.slice(1, -1).trim();
  if (!t) return null;
  const rapport = t.length / Math.max(1, envoye.length);
  if (rapport < 0.6 || rapport > 1.6) return null;
  if ((t.match(/\n/g) || []).length > (envoye.match(/\n/g) || []).length + 1) return null;
  const diffs = differences(envoye, t);
  if (!diffs) return null;
  const n = Math.max(1, jetons(envoye).length);
  // ce qui compte : les mots changés pour d'autres (pas la ponctuation, les majuscules, les accords)
  const touches = diffs.filter(d => !estSur(d)).reduce((s, d) => s + Math.max(d.mots.avant.length, d.mots.apres.length), 0);
  if (touches / n > (n <= 4 ? 0.5 : 0.4)) return null;   // il a réécrit (ou répondu) : on garde la dictée
  return { texte: t, diffs };
}
// Les retouches d'une relecture : celles d'avant suivent, les nouvelles s'ajoutent
export function retouchesRelues(note, relue) {
  const anciennes = deplacer(note.retouches || [], note.texte, relue.texte);
  const nouvelles = relue.diffs.map(d => ({ i: d.b[0], avant: d.avant, apres: d.apres, source: 'flora', ...(estSur(d) ? {} : { doute: true }) }))
    .filter(r => r.apres !== '' || r.doute);   // un mot enlevé dont elle doute : souligné… sans rien à souligner
  // un mot enlevé : on souligne le mot d'à côté (rien ne se voit sinon)
  for (const r of nouvelles) if (r.apres === '' && r.doute) {
    const apres = relue.texte.slice(r.i).match(/^\s*([^\s]+)/);
    if (apres) { const k = relue.texte.indexOf(apres[1], r.i); r.avant = (r.avant + relue.texte.slice(r.i, k + apres[1].length)).replace(/\s+/g, ' ').trim(); r.apres = apres[1]; r.i = k; }
  }
  return [...anciennes, ...nouvelles.filter(r => r.apres)].sort((a, b) => a.i - b.i);
}

// ── Les notes ────────────────────────────────────────────────────────────────
export const lienDe = e => 'ecrit:' + e.t + (e.n ? '-' + e.n : '');
const lireEcrits = () => { const l = lireJSON(CLE_ECRITS, []); return Array.isArray(l) ? l : []; };
// changer une note (trouvée par son lien) ; rend la note changée, ou null
export function changerNote(lien, f) {
  const l = lireEcrits();
  const e = l.find(x => lienDe(x) === lien);
  if (!e || f(e) === false) return null;
  if (!ecrireJSON(CLE_ECRITS, l)) return null;
  // la carte et la page de la note se repeignent sur place (florilege.js), les doutes se recomptent
  try { window.dispatchEvent(new CustomEvent('florilege-ecrit-change', { detail: { lien } })); } catch (_) { /* hors page */ }
  return e;
}
export const doutesDe = e => (e.retouches || []).map((r, k) => ({ ...r, k })).filter(r => r.doute && !r.etat);
export function doutesARevoir(ecrits = lireEcrits()) {
  const l = [];
  for (const e of ecrits) if (e.dicte) for (const r of doutesDe(e)) l.push({ lien: lienDe(e), note: e, r });
  return l.sort((a, b) => (a.note.recu || a.note.t) - (b.note.recu || b.note.t));
}
// Garder : la correction de Flora reste, le pointillé s'en va
export function garder(lien, k) {
  return changerNote(lien, e => { const r = e.retouches?.[k]; if (!r) return false; r.etat = 'garde'; });
}
// Remettre : ce qui avait été entendu revient à sa place ; les autres retouches suivent
export function remettre(lien, k) {
  return remplacer(lien, k, null);
}
// Remplacer une retouche par un mot écrit à la main (null : ce qui avait été entendu)
export function remplacer(lien, k, mot) {
  return changerNote(lien, e => {
    const r = e.retouches?.[k];
    if (!r || e.texte.slice(r.i, r.i + r.apres.length) !== r.apres) return false;
    const nouveau = mot == null ? r.avant : String(mot);
    const avant = e.texte;
    let fin = r.i + r.apres.length;
    // un mot ajouté par Flora, remis à rien : pas deux espaces à la place
    if (!nouveau && /\s/.test(avant[r.i - 1] || '') && /\s/.test(avant[fin] || '')) fin++;
    e.texte = avant.slice(0, r.i) + nouveau + avant.slice(fin);
    const d = nouveau.length - (fin - r.i);
    e.retouches = e.retouches.map((x, j) => j === k ? null : x.i > r.i ? { ...x, i: x.i + d } : x).filter(Boolean);
    if (mot != null) e.retouches.push({ i: r.i, avant: r.avant, apres: nouveau, source: 'main', etat: 'garde' });
    e.retouches.sort((a, b) => a.i - b.i);
  });
}
// Corriger à la main toute la note : les retouches suivent ; ce qui a changé et ressemble à un
// mot mal entendu est rendu, pour que Flora propose de le retenir.
export function corrigerALaMain(lien, nouveau) {
  nouveau = String(nouveau || '').trim();
  let apprendre = [];
  const e = changerNote(lien, e => {
    if (!nouveau || nouveau === e.texte) return false;
    const diffs = differences(e.texte, nouveau) || [];
    apprendre = diffs.filter(d => {
      const ma = d.mots.avant.filter(s => !SIGNE.test(s)), mb = d.mots.apres.filter(s => !SIGNE.test(s));
      return ma.length && mb.length && ma.length <= 4 && mb.length <= 4 && pourComparer(ma.join(' ')) !== pourComparer(mb.join(' '));
    }).map(d => ({ de: d.mots.avant.filter(s => !SIGNE.test(s)).join(' ').replace(/ ([-'’]) /g, '$1'), vers: d.apres.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') }))
      .filter(x => x.de && x.vers);
    e.retouches = deplacer(e.retouches || [], e.texte, nouveau);
    e.texte = nouveau;
    e.corrigee = Date.now();
  });
  return e ? apprendre.slice(0, 3) : null;
}

// La note dictée, au moment de la planter : le dictionnaire, tout de suite
export function corrigerDictee(texte) {
  const brut = String(texte || '').trim();
  const r = appliquerDictionnaire(brut);
  return { texte: r.texte, plus: { dicte: brut, ...(r.retouches.length ? { retouches: r.retouches } : {}) } };
}

// Les notes à relire : dictées, pas encore relues, essayées moins de trois fois
export const aRelire = (ecrits = lireEcrits()) => ecrits.filter(e => e.dicte && !e.relu && (e.essais || 0) < 3 && e.texte);

// Relire une note avec `prise` ({ envoyer(messages) → texte }) ; rend 'relue', 'rien', 'refus' ou 'change'
export async function relire(lien, prise) {
  const e = lireEcrits().find(x => lienDe(x) === lien);
  if (!e || e.relu) return 'rien';
  const envoye = e.texte;
  if (envoye.length > 4000) { changerNote(lien, x => { x.relu = 'trop'; }); return 'refus'; }
  let rendu;
  try {
    rendu = await prise.envoyer([{ role: 'system', content: consigne() }, { role: 'user', content: envoye }]);
  } catch (err) {
    changerNote(lien, x => { x.essais = (x.essais || 0) + 1; });
    throw err;
  }
  const relue = lireRelecture(envoye, rendu);
  let resultat = 'relue';
  changerNote(lien, x => {
    if (x.texte !== envoye) { x.relu = 'main'; resultat = 'change'; return; }   // corrigée entre-temps : on n'y touche pas
    if (!relue) { x.relu = 'refus'; resultat = 'refus'; return; }
    x.retouches = retouchesRelues(x, relue);
    if (!x.retouches.length) delete x.retouches;
    x.texte = relue.texte;
    x.relu = Date.now();
  });
  return resultat;
}

// ── Dans les pages : souligner les doutes, les toucher ───────────────────────
// Dans un élément déjà rendu (le texte d'une note), entourer chaque doute d'un pointillé.
// Le doute est retrouvé par son rang parmi les mêmes mots du texte (le rendu peut ôter des signes).
export function souligner(el, note, { quandToucher } = {}) {
  const doutes = doutesDe(note);
  if (!el || !doutes.length) return 0;
  let n = 0;
  for (const r of doutes) {
    let rang = 0, p = note.texte.indexOf(r.apres);
    while (p >= 0 && p < r.i) { rang++; p = note.texte.indexOf(r.apres, p + 1); }
    if (p !== r.i) continue;
    const marcheur = el.ownerDocument.createTreeWalker(el, 4 /* NodeFilter.SHOW_TEXT */);
    let vu = 0, noeud;
    while ((noeud = marcheur.nextNode())) {
      if (noeud.parentElement?.closest('.doute')) continue;
      let q = noeud.data.indexOf(r.apres);
      while (q >= 0 && vu < rang) { vu++; q = noeud.data.indexOf(r.apres, q + 1); }
      if (q < 0) continue;
      const debut = noeud.splitText(q);
      debut.splitText(r.apres.length);
      const span = el.ownerDocument.createElement('span');
      span.className = 'doute'; span.dataset.k = r.k; span.title = 'On avait entendu : ' + r.avant;
      debut.replaceWith(span); span.append(debut);
      if (quandToucher) span.addEventListener('click', ev => { ev.stopPropagation(); quandToucher(r, span); });
      n++;
      break;
    }
  }
  return n;
}

// Un peu de la note autour d'un doute, le mot entre ** (pour la carte de Flora)
export function contexte(note, r, large = 40) {
  const t = note.texte;
  const a = Math.max(0, r.i - large), b = Math.min(t.length, r.i + r.apres.length + large);
  const avant = t.slice(a, r.i).replace(/^\S*\s/, a > 0 ? '' : '$&'), apres = t.slice(r.i + r.apres.length, b).replace(/\s\S*$/, b < t.length ? '' : '$&');
  return (a > 0 ? '…' : '') + avant + '**' + r.apres + '**' + apres + (b < t.length ? '…' : '');
}

// ── Avec Flora (flora.js la branche, dans la bulle comme dans l'espace) ──────
// outils : { direChoix, ecouter, intercepter, retirerNouvelles, seule, iaLocale, verrou, relire }
let outils = null, enRelecture = false, minuteur = 0, enRevue = false;
const CLE_NOUVELLE = 'doutes';
export function brancher(o) {
  outils = o;
  const { ecouter, intercepter } = o;
  // les choix de Flora : revoir les doutes, garder, remettre, corriger, retenir
  ecouter('flora:choix', ({ id, source, cle, mot } = {}) => {
    if (source === 'doutes') { if (cle === 'revoir') revoirSuivant(); return; }
    if (source === 'doute') {
      const [quoi, lien, k] = String(cle).split('|');
      if (quoi === 'garder') garder(lien, +k);
      else if (quoi === 'remettre') remettre(lien, +k);
      else if (quoi === 'corriger') {
        const note = lireEcrits().find(x => lienDe(x) === lien), r = note?.retouches?.[+k];
        if (mot && r) { remplacer(lien, +k, mot); proposerDeRetenir([{ de: r.avant, vers: mot }]); }
        // sans mot écrit dans la case : le même doute revient, la case attend le bon mot
      }
      if (quoi !== 'plus-tard') setTimeout(revoirSuivant, 250);
      else { enRevue = false; annoncerDoutes(); }
      return;
    }
    if (source === 'retenir') {
      const [quoi, de, vers] = String(cle).split('|');
      if (quoi === 'oui' && retenir(de, vers)) o.direChoix({ texte: `Retenu : « ${de} » s'écrira « ${vers} ».`, choix: [], source: 'retenir-dit', annonce: false });
      return;
    }
    if (source === 'dictionnaire' && String(cle).startsWith('x:')) { oublier(decodeURIComponent(String(cle).slice(2))); }
  });
  // les mots dits à Flora : « mes doutes », « dictionnaire », « retiens X → Y »
  intercepter?.(texte => {
    const t = texte.trim();
    if (/^(?:les |mes |tes )?doutes(?: à revoir)?\s*[.?!]*$/i.test(t)) { revoirSuivant(true); return true; }
    if (/^(?:le |mon |ton |les |tes )?(?:dictionnaire|mots appris)\s*[.?!]*$/i.test(t)) { montrerDictionnaire(); return true; }
    const m = /^retiens\s*:?\s*«?\s*(.+?)\s*»?\s*(?:→|->|=>|\bdevient\b|\bcomme\b|\bs'écrit\b)\s*«?\s*(.+?)\s*»?\s*[.!]*$/i.exec(t);
    if (m) {
      if (retenir(m[1], m[2])) o.direChoix({ texte: `Retenu : « ${m[1]} » s'écrira « ${m[2]} ».`, choix: [], source: 'retenir-dit' });
      return true;
    }
    return false;
  }, { nom: 'dictionnaire' });
  addEventListener('florilege-ecrits', () => { annoncerDoutes(); plusTard(); });
  addEventListener('florilege-ecrit-change', () => annoncerDoutes());
  addEventListener('florilege-dictee', () => plusTard());   // une note dictée vient d'être plantée
  addEventListener('storage', ev => { if (ev.key === CLE_ECRITS) plusTard(); });
  plusTard(6000);
  setTimeout(annoncerDoutes, 1500);
}
// « 3 doutes à revoir » : une nouvelle de Flora (mise de côté, jamais dans le chemin)
function annoncerDoutes() {
  if (!outils || outils.verrou || enRevue) return;   // pendant la revue, pas de nouvelle en plus
  const n = doutesARevoir().length;
  if (!n) { outils.retirerNouvelles?.(CLE_NOUVELLE); return; }
  outils.direChoix({
    texte: n > 1 ? `${n} doutes à revoir, dans ce que tu as dicté.` : 'Un doute à revoir, dans ce que tu as dicté.',
    choix: [['revoir', 'Revoir'], ['plus-tard', 'Plus tard']], source: 'doutes', nouvelle: CLE_NOUVELLE,
  });
}
// un doute à la fois : le mot dans sa phrase, ce qui avait été entendu, Garder / Remettre / un autre mot
function revoirSuivant(demande = false) {
  const l = doutesARevoir();
  enRevue = l.length > 0;
  if (!l.length) {
    outils.retirerNouvelles?.(CLE_NOUVELLE);
    if (demande) outils.direChoix({ texte: 'Aucun doute à revoir : tout ce que tu as dicté est relu.', choix: [], source: 'doutes-fini' });
    return;
  }
  const { lien, note, r } = l[0];
  const c = (cle) => `${cle}|${lien}|${r.k}`;
  outils.direChoix({
    texte: `« ${contexte(note, r)} »\nJ'ai mis « ${r.apres} » ; on avait entendu « ${r.avant} ».` + (l.length > 1 ? ` (encore ${l.length - 1} après)` : ''),
    choix: [[c('garder'), 'Garder'], [c('remettre'), 'Remettre'], [c('corriger'), 'Corriger'], [c('plus-tard'), 'Plus tard']],
    champ: 'ou le bon mot…', source: 'doute',
  });
}
export function proposerDeRetenir(liste) {
  for (const { de, vers } of liste.slice(0, 3)) {
    if (!de || !vers || de === vers || /\|/.test(de + vers)) continue;
    if (lireDictionnaire().some(e => e.de.toLowerCase() === de.toLowerCase() && e.vers === vers)) continue;
    outils?.direChoix({ texte: `Je retiens : « ${de} » → « ${vers} » ?`, choix: [[`oui|${de}|${vers}`, 'Oui'], ['non', 'Non']], source: 'retenir' });
  }
}
function montrerDictionnaire() {
  const d = lireDictionnaire();
  outils.direChoix({
    texte: 'Ce que je corrige tout de suite dans ce que tu dictes (✕ : je l\'oublie). Pour m\'en apprendre un : « retiens florilage → Florilège ».',
    choix: d.slice(0, 40).flatMap(e => {
      const k = encodeURIComponent(e.de);
      return [[`aller:${k}`, `${e.debut ? '(en tête) ' : ''}${e.de} → ${e.vers}`], [`x:${k}`, '✕']];
    }),
    source: 'dictionnaire', liste: true,
  });
}

// La relecture en silence : une note à la fois, quand le modèle du téléphone est là, jamais
// pendant qu'on dicte ni téléphone verrouillé. Rien n'est téléchargé pour elle.
function plusTard(ms = 4000) {
  clearTimeout(minuteur);
  minuteur = setTimeout(relireLaSuivante, ms);
}
async function relireLaSuivante() {
  const ia = outils?.iaLocale;
  if (!ia || outils.verrou || outils.relire === false || enRelecture || !ia.disponible()) return;
  const etat = ia.etat();
  if (!etat || !etat.present) return;
  if (document.documentElement.classList.contains('ecoute')) { plusTard(8000); return; }
  const note = aRelire()[0];
  if (!note) return;
  enRelecture = true;
  try {
    await relire(lienDe(note), ia.priseLocale({ temperature: 0.1, delai: 3 * 60000 }));
    annoncerDoutes();
  } catch (_) { /* elle réessaiera plus tard (trois fois au plus) */ }
  finally { enRelecture = false; }
  if (aRelire().length) plusTard(2000);
}
