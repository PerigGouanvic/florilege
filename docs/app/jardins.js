// Les jardins (Perig, 23 déc. 2026) : l'axe X d'une vie, dessiné dans l'abstrait, sans aucune
// carte. « C'est la carte qui va venir ensuite poser ses éléments à l'intérieur. »
//
// Une vie est une suite de jardins, de « je » à « quelque chose », chacun avec sa largeur. Ils se
// touchent : pas de trou entre deux. Un vide, c'est un jardin plus grand que ce qui y pousse, ou
// un jardin encore sans nom. Le milieu de la vie est à 0 : c'est là qu'est le verbe.
//
// Deux façons de donner de la place, et ce n'est pas la même chose (Perig : « Les deux sont possibles ») :
//   agrandir    la vie s'élargit, les autres gardent leur taille et se poussent ;
//   tirerBord   la vie garde sa largeur, les voisins sont écrasés, jamais effacés.
//
// Logique seule, sans page ni mémoire : chaque fonction rend une liste neuve. La vue est dans
// jardins-vue.js. Un jardin : { id, nom, l, y, c } ; l, sa largeur (1 à la naissance) ; y, sa
// hauteur à l'écran, de 0 à 1, qui ne veut rien dire ; c, sa couleur.

export const CLE = 'florilege-jardins-v1';
export const MINI = 0.25, MAXI = 12;      // écrasé, un jardin reste là ; agrandi, il reste une part de la vie
export const HORIZON = 5;                 // une vie plus étroite laisse voir le vide autour d'elle
export const COULEURS = 8;
const REPRISE = 30 * 60000;               // des gestes à moins d'une demi-heure d'écart font une seule version

// ── La mémoire : des versions datées, la dernière est la courante ──
export const etatVide = () => ({ format: 1, versions: [], appris: {} });
export const courants = (etat) => etat.versions[etat.versions.length - 1]?.jardins || [];
export function garder(etat, jardins, t) {
  const v = etat.versions, der = v[v.length - 1];
  return { ...etat, versions: der && t - der.t < REPRISE ? [...v.slice(0, -1), { t: der.t, jardins }] : [...v, { t, jardins }] };
}
export function lire(texte) {
  try {
    const e = JSON.parse(texte || 'null');
    if (e && e.format === 1 && Array.isArray(e.versions)) return { appris: {}, ...e };
  } catch (_) { /* illisible : on repart à neuf */ }
  return etatVide();
}

// ── Où est chaque jardin ──
export const largeur = (js) => js.reduce((s, j) => s + j.l, 0);
export function places(js) {
  let x = -largeur(js) / 2;
  return js.map((j) => { const g = x; x += j.l; return { id: j.id, g, d: x, x: g + j.l / 2 }; });
}
// De quel mot de la phrase il est le plus près : 0 je, 1 fais, 2 quelque chose.
export function mot(js, id) {
  const p = places(js).find((q) => q.id === id), h = Math.max(HORIZON, largeur(js));
  return Math.max(0, Math.min(2, Math.floor((p.x / h + 0.5) * 3)));
}
// Entre quels jardins une place de l'horizon tombe : le rang qu'y prendrait un nouveau.
export const rangA = (js, x) => places(js).filter((p) => p.x < x).length;

// ── Les gestes ──
const borne = (l) => Math.max(MINI, Math.min(MAXI, l));

// Les noms arrivent dans l'ordre où ils sont dits, au rang donné (au milieu si on n'en dit rien).
export function naitre(js, noms, rang = Math.ceil(js.length / 2)) {
  let suite = js.slice(), n = js.reduce((m, j) => Math.max(m, j.id), 0);
  noms.forEach((nom, i) => {
    const k = Math.min(suite.length, rang + i), id = ++n;
    suite.splice(k, 0, { id, nom, l: 1, y: hauteurLibre(suite, k), c: (id - 1) % COULEURS });
  });
  return suite;
}
// La hauteur la plus loin de celles de ses voisins : les noms se lisent même serrés.
function hauteurLibre(js, k) {
  let mieux = 0.5, note = -1;
  for (const y of [0.5, 0.26, 0.74, 0.12, 0.88, 0.38, 0.62]) {
    let n = 1;
    for (let r = 1; r <= 3; r++) for (const v of [js[k - r], js[k + r - 1]]) if (v) n = Math.min(n, Math.abs(v.y - y) * r);
    if (n > note + 1e-9) { note = n; mieux = y; }
  }
  return mieux;
}
export function agrandir(js, id, l) { return js.map((j) => (j.id === id ? { ...j, l: borne(l) } : j)); }

// Tirer un bord de `de` (positif : vers dehors). Vers dehors, il prend au voisin, puis au suivant
// quand celui-ci est au plus petit ; au bout de la vie, il n'y a personne à écraser : elle
// s'élargit. Vers dedans, il rend sa place au voisin.
export function tirerBord(js, id, cote, de) {
  const i = js.findIndex((j) => j.id === id), pas = cote === 'gauche' ? -1 : 1;
  if (i < 0 || !de) return js;
  const l = js.map((j) => j.l), voisin = i + pas;
  if (de < 0) {
    const rend = Math.min(-de, l[i] - MINI, js[voisin] ? MAXI - l[voisin] : Infinity);
    if (rend <= 0) return js;
    l[i] -= rend;
    if (js[voisin]) l[voisin] += rend;
  } else {
    let reste = Math.min(de, MAXI - l[i]);
    if (!js[voisin]) l[i] += reste;
    else for (let k = voisin; js[k] && reste > 1e-9; k += pas) {
      const pris = Math.max(0, Math.min(reste, l[k] - MINI));
      l[k] -= pris; l[i] += pris; reste -= pris;
    }
  }
  return js.map((j, k) => (l[k] === j.l ? j : { ...j, l: l[k] }));
}
// Migrer : le jardin prend ce rang parmi les autres ; aucune taille ne change.
export function deplacer(js, id, rang) {
  const j = js.find((x) => x.id === id);
  if (!j) return js;
  const autres = js.filter((x) => x !== j);
  return [...autres.slice(0, rang), j, ...autres.slice(rang)];
}
export const changer = (js, id, plus) => js.map((j) => (j.id === id ? { ...j, ...plus } : j));
export const retirer = (js, id) => js.filter((j) => j.id !== id);

// ── Ce qu'on lui dit ──
// « mon travail, les enfants et le jardin » → trois noms. Une ligne par nom si le texte a des
// lignes. Dictée, la phrase n'a souvent aucune virgule : « mon travail les enfants le jardin » se
// coupe alors devant les articles, sauf après un petit mot ou un verbe (« la garde de la maison »).
const DEBUT = /^(?:(?:alors|bon|ben|euh|et|puis|aussi|surtout|il y a|j ai|j'ai|y a|c'est|ce sont|en ce moment|ces temps-ci)[\s,:]+)+/i;
const DETERMINANT = /^(?:mon|ma|mes|le|la|les|un|une)$/i;
const RETIENT = /^(?:de|à|avec|pour|dans|sur|chez|par|sans|vers|sous|contre|entre|tout|tous|toute|toutes|et|ou|que|c'est|\S+(?:er|ir))$/i;
export function lireNoms(texte) {
  const t = String(texte || '').replace(/[’]/g, "'").trim().replace(DEBUT, '');
  let bouts;
  if (/\n/.test(t)) bouts = t.split(/\n+/);
  else if (/[,;]/.test(t)) { bouts = t.split(/[,;]+/); bouts.push(...bouts.pop().split(/\s+et\s+/i)); }
  else bouts = t.split(/\s+et\s+/i).flatMap(couperDictee);
  const vus = new Set(), noms = [];
  for (const b of bouts) {
    const n = b.trim().replace(/^(?:[-*•–—]|\d{1,2}[.)])\s+/, '').replace(DEBUT, '').replace(/[\s.!…]+$/, '').replace(/\s+/g, ' ').slice(0, 60).trim();
    const cle = n.toLowerCase();
    if (!n || vus.has(cle)) continue;
    vus.add(cle);
    noms.push(n[0].toUpperCase() + n.slice(1));
  }
  return noms;
}
function couperDictee(bout) {
  const mots = bout.trim().replace(DEBUT, '').split(/\s+/);
  if (!DETERMINANT.test(mots[0])) return [bout];
  const parts = [[mots[0]]];
  for (let i = 1; i < mots.length; i++) {
    if (DETERMINANT.test(mots[i]) && !RETIENT.test(mots[i - 1])) parts.push([mots[i]]);
    else parts[parts.length - 1].push(mots[i]);
  }
  return parts.map((p) => p.join(' '));
}
// La phrase déjà donnée à Flora (aires.js) : ses thèmes, dans leur ordre, tous de la même taille.
export const depuisPhrase = (themes) => naitre([], [...themes].sort((a, b) => a.place - b.place).map((t) => t.theme));

// « mes jardins », « montre-moi mes jardins »… dit à Flora. La phrase entière, et rien d'autre.
const plat = (t) => String(t || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const DEMANDE = /^(?:(?:ok|bon|alors|et|flora|stp|je veux|je voudrais|on peut|tu peux|peux tu) )*(?:(?:me |m )?(?:montre|montrer|ouvre|ouvrir|voir|dessine|dessiner|dessinons|affiche|va dans)(?: moi)? )?(?:(?:mes|les|tes) jardins|(?:les |mes )?jardins de ma vie|mon horizon(?: de vie)?|l horizon de ma vie)(?: (?:stp|s il te plait|merci|flora))*$/;
export const demande = (texte) => DEMANDE.test(plat(texte));
