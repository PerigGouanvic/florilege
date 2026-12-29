// L'oreille de Flora : reconnaître, dans une phrase dite comme elle vient (« moé les affaires qui disent
// "je peux tout faire", jcroé pas à ça »), de quoi on lui parle quand on parle d'elle.
//
// Des règles écrites à la main n'y suffisent pas : jugées à l'aveugle, elles ne comprenaient qu'une phrase sur
// cinq (25 déc. 2026). Ici, elle compare ce qu'on lui dit à des milliers de façons de dire, rangées par sujet dans
// flora-oreille-phrases.js : les plus ressemblantes votent, et chaque sujet pris en bloc compte aussi. Rien à calculer
// d'avance, aucun réseau, un instant. Elle ne pense pas et n'invente rien : elle donne des sujets et leurs chances ;
// Flora répond ensuite avec ses propres répliques (flora-pouvoirs.js).
//
// Pour lui apprendre un sujet ou une tournure : ajouter des lignes à flora-oreille-phrases.js, c'est tout.
// Quand elle demande « ceci, ou cela ? » et qu'on lui répond, elle garde aussi la phrase, avec le reste de ce qu'elle a
// appris (flora-apprend.js). Essais : outils/tests/test_flora_oreille.mjs ; mesure : outils/oreille/mesurer.mjs.
import { plat, racine } from './flora-apprend.js?v=20261229-2';

// ce qu'on écrit au téléphone, ramené à des mots
const ORAL = [
  [/ j(?=[bcdfgjklmnpqrstvxz]\w)/g, ' je '], [/ chus? /g, ' je suis '], [/ (?:t es|es|est) tu /g, ' es tu '], [/ mo[ei] /g, ' moi '],
  [/ (?:quequ chose|qqch|qqchose|queuqu chose|kekchose) /g, ' quelque chose '], [/ (?:cell|cel|tel) /g, ' telephone '], [/ (?:appli|application) /g, ' app '], [/ (?:pcq|pck) /g, ' parce que '],
  [/ (?:c koi|c quoi|cest quoi|kesse|kess|quesse) /g, ' c est quoi '], [/ ds /g, ' dans '], [/ (?:tt|toute|tous|toutes) /g, ' tout '], [/ (?:ya|y a) /g, ' il y a '],
  [/ (?:pis|pi|et|ben|bin|bon|ok|ouin|ouais|mais|la|le|les|un|une|de|du|des|l|d|euh|heille|hey|lol|haha) /g, ' '],
];
export function net(dit) { let p = ` ${plat(dit)} `; for (let k = 0; k < 3; k++) for (const [a, b] of ORAL) p = p.replace(a, b); return p.replace(/\s+/g, ' ').trim(); }
// les mots, les paires de mots, et des bouts de mots (une faute ne perd pas tout)
export function traits(dit) {
  const m = net(dit).split(' ').filter(Boolean), f = new Set(), r = m.map(w => w.length > 4 ? racine(w) : w);
  for (const w of r) f.add('m' + w);
  for (let i = 0; i + 1 < r.length; i++) f.add('b' + r[i] + ' ' + r[i + 1]);
  for (const w of m) if (w.length > 3) { const x = `_${w}_`; for (let i = 0; i + 4 <= x.length; i++) f.add('c' + x.slice(i, i + 4)); }
  return [...f];
}
const POIDS = { m: 1, b: 0.8, c: 0.6 }, VOISINS = 30, CLE = 'florilege-flora-oreille-v1', RETENUES = 200;

export const lirePhrases = md => { const o = []; let s = ''; for (const l of md.split('\n')) { const t = l.match(/^## +(\S+)/), m = l.match(/^- +(.+)/); if (t) s = t[1]; else if (m && s) o.push([s, m[1].trim()]); } return o; };

// une oreille à partir d'exemples [sujet, phrase]
export function batir(ex) {
  const F = ex.map(([, d]) => traits(d)), rare = new Map(), ou = new Map(), bloc = new Map(), long = {}, sujets = [...new Set(ex.map(e => e[0]))];
  for (const f of F) for (const t of f) rare.set(t, (rare.get(t) || 0) + 1);
  for (const [t, n] of rare) rare.set(t, Math.log((ex.length + 1) / n) * POIDS[t[0]]);
  F.forEach((f, i) => {
    const s = ex[i][0], n = Math.hypot(...f.map(t => rare.get(t))) || 1;
    for (const t of f) {
      const x = rare.get(t) / n; if (!ou.has(t)) { ou.set(t, []); bloc.set(t, {}); }
      ou.get(t).push([i, x]); const b = bloc.get(t); b[s] = (b[s] || 0) + x;
    }
  });
  for (const b of bloc.values()) for (const s in b) long[s] = (long[s] || 0) + b[s] ** 2;
  return dit => {
    const f = traits(dit).filter(t => rare.has(t)); if (f.length < 2) return [];
    const n = Math.hypot(...f.map(t => rare.get(t))) || 1, pres = new Map(), blocs = {}, vote = {};
    for (const t of f) { const x = rare.get(t) / n; for (const [i, y] of ou.get(t)) pres.set(i, (pres.get(i) || 0) + x * y); const b = bloc.get(t); for (const s in b) blocs[s] = (blocs[s] || 0) + x * b[s]; }
    let tv = 0, tb = 0;
    for (const [i, x] of [...pres].sort((a, b) => b[1] - a[1]).slice(0, VOISINS)) { vote[ex[i][0]] = (vote[ex[i][0]] || 0) + x ** 3; tv += x ** 3; }
    for (const s in blocs) tb += blocs[s] = (blocs[s] / Math.sqrt(long[s])) ** 5;
    return sujets.map(s => [s, 0.7 * (vote[s] || 0) / (tv || 1) + 0.3 * (blocs[s] || 0) / (tb || 1)]).sort((a, b) => b[1] - a[1]);
  };
}

let oreille = null, charge = null;
export const brancher = f => { oreille = f; };
export const charger = () => (charge ||= import('./flora-oreille-phrases.js?v=20261226-4').then(m => { oreille = batir(lirePhrases(m.PHRASES)); return true; }).catch(() => { charge = null; return false; }));
// les sujets possibles et leurs chances, du plus probable au moins probable ; [] tant que l'oreille n'est pas chargée
export const entendre = dit => oreille ? oreille(dit) : [];

// une phrase qu'on lui a déjà expliquée ([{ dit, sujet }], flora-apprend.js), à peu près dans les mêmes mots
export function dejaExpliquee(dit, tournures = []) {
  const a = new Set(traits(dit).filter(t => t[0] === 'm')); let mieux = null, max = 0.7;
  for (const x of tournures) { const b = traits(x.dit).filter(t => t[0] === 'm'), n = b.filter(t => a.has(t)).length / (new Set([...a, ...b]).size || 1); if (n >= max) { max = n; mieux = x; } }
  return mieux?.sujet || '';
}
