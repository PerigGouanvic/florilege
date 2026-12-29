// Les outils de Flora qui n'ont pas besoin de l'espace, ou qui s'appuient sur ce qu'il prête :
// calculer (une petite IA compte mal), et chercher mieux qu'au mot près. Logique seule ;
// essai : outils/tests/test_flora_outils.mjs.

import { periodeDe } from './flora-periodes.js?v=20261229-2';
import { contenu, racine, plat } from './flora-apprend.js?v=20261229-2';

const J = 864e5;
const f0 = n => Number(n).toLocaleString('fr-CA', { maximumFractionDigits: 6 }).replace(/\u00a0/g, ' ');
const enLettres = t => new Date(t).toLocaleDateString('fr-CA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const minuit = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };

// ── calculer ─────────────────────────────────────────────────────────────────
// Une opération : + - * / ^ % et les parenthèses, lue à la main (jamais exécutée).
export function operation(s) {
  s = String(s || '').replace(/[×x]/g, '*').replace(/[÷:]/g, '/').replace(/,(?=\d)/g, '.').replace(/(\d)[\s\u00a0\u202f](?=\d{3}\b)/g, '$1').replace(/\s+/g, '').replace(/−/g, '-').replace(/=$/, '');
  if (!/^[\d.+\-*/^%()]+$/.test(s) || s.length > 120) return null;
  let i = 0;
  const atome = () => {
    if (s[i] === '(') { i++; const v = somme(); if (s[i++] !== ')') throw 0; return v; }
    if (s[i] === '-') { i++; return -atome(); }
    if (s[i] === '+') { i++; return atome(); }
    const m = s.slice(i).match(/^\d+(?:\.\d+)?|^\.\d+/);
    if (!m) throw 0;
    i += m[0].length;
    if (s[i] === '%' && !/[\d(]/.test(s[i + 1] || '')) { i++; return +m[0] / 100; }
    return +m[0];
  };
  const puissance = () => { const a = atome(); if (s[i] === '^') { i++; return a ** puissance(); } return a; };
  const produit = () => { let a = puissance(); while ('*/%'.includes(s[i] || ' ')) { const o = s[i++], b = puissance(); a = o === '*' ? a * b : o === '/' ? a / b : a % b; } return a; };
  const somme = () => { let a = produit(); while ('+-'.includes(s[i] || ' ')) { const o = s[i++], b = produit(); a = o === '+' ? a + b : a - b; } return a; };
  try { const v = somme(); return i === s.length && Number.isFinite(v) ? v : null; } catch (_) { return null; }
}
// { de, a } | { jour } | { calcul } → une phrase
export function calculer(args, maintenant = Date.now()) {
  if (args.calcul && !args.de) {
    const v = operation(args.calcul);
    return v == null ? `calculer : « ${args.calcul} » ne se lit pas ; seulement des nombres, + - * / et des parenthèses.` : `calculer : ${args.calcul} = ${f0(v)}`;
  }
  const un = v => v == null ? [maintenant, maintenant] : periodeDe(v, maintenant);
  if (args.jour && !args.de && !args.a) {
    const p = un(args.jour);
    if (!p) return `calculer : la date « ${args.jour} » ne se lit pas ; écris-la AAAA-MM-JJ.`;
    const d = Math.round((minuit(p[0]) - minuit(maintenant)) / J);
    return `calculer : ${args.jour}, c'est le ${enLettres(p[0])}${d === 0 ? ', aujourd\'hui' : d > 0 ? `, dans ${f0(d)} jour${d > 1 ? 's' : ''}` : `, il y a ${f0(-d)} jour${d < -1 ? 's' : ''}`}.`;
  }
  const a = un(args.de), b = un(args.a);
  if (!a || !b) return `calculer : la date « ${!a ? args.de : args.a} » ne se lit pas ; écris-la AAAA-MM-JJ.`;
  const n = Math.round((minuit(b[0]) - minuit(a[0])) / J), k = Math.abs(n);
  let [x, y] = n >= 0 ? [new Date(a[0]), new Date(b[0])] : [new Date(b[0]), new Date(a[0])];
  let mois = (y.getFullYear() - x.getFullYear()) * 12 + y.getMonth() - x.getMonth();
  if (y.getDate() < x.getDate()) mois--;
  const ans = Math.floor(mois / 12), m = mois % 12;
  const enGros = [ans ? `${ans} an${ans > 1 ? 's' : ''}` : '', m ? `${m} mois` : ''].filter(Boolean).join(' et ');
  return `calculer : du ${enLettres(a[0])} au ${enLettres(b[0])}, ${f0(k)} jour${k > 1 ? 's' : ''}${k >= 14 ? `, soit ${f0(Math.floor(k / 7))} semaines${enGros ? `, ou ${enGros}` : ''}` : ''}.`;
}

// ── chercher mieux ───────────────────────────────────────────────────────────
// La recherche de la carte veut tous les mots, tels quels. Ici, on desserre un cran à la fois :
// les mots ; leurs racines (« tomates » → « tomat ») ; les mots que Flora a appris ; puis mot par
// mot, les plus rares comptant davantage. scene.chercher(mots) → [{ id, … }].
// → { cartes, comment: 'exact' | 'racines' | 'appris' | 'separes' | 'rien', avec }
// propres : les noms propres de la phrase ; mot par mot, une carte qui n'en a aucun ne compte pas.
// voisins : pour un mot absent de la carte, ceux qui le valent (flora-mots-dici.js)
export function chercherMieux(scene, mots, { autres = [], propres = [], max = 12, voisins = null } = {}) {
  const lire = q => { try { return scene?.chercher?.(q) || []; } catch (_) { return []; } };
  const q = String(mots || '').trim();
  let r = lire(q);
  if (r.length) return { cartes: r.slice(0, max), comment: 'exact', avec: q };
  const w = contenu(q);
  if (!w.length) return { cartes: [], comment: 'rien', avec: q };
  // les accents et les apostrophes ne gênent pas la recherche ; les finales, si
  const court = x => { const c = racine(x); return c.length >= 4 ? c : x; };
  const rac = w.map(court).join(' ');
  if (rac !== plat(q)) { r = lire(rac); if (r.length) return { cartes: r.slice(0, max), comment: 'racines', avec: w.join(' ') }; }
  for (const a of autres) { r = lire(a); if (!r.length) r = lire(contenu(a).map(court).join(' ')); if (r.length) return { cartes: r.slice(0, max), comment: 'appris', avec: a }; }
  if (w.length < 2 && !voisins) return { cartes: [], comment: 'rien', avec: q };
  const score = new Map(), fiche = new Map(), noms = new Set(propres.map(plat)), avecNom = new Set();
  for (const x of new Set(w)) {
    const l = lire(court(x));
    for (const c of l) { score.set(c.id, (score.get(c.id) || 0) + 1 / Math.log2(2 + l.length)); if (!fiche.has(c.id)) fiche.set(c.id, c); if (noms.has(x)) avecNom.add(c.id); }
    if (!l.length && voisins) for (const v of voisins([x])) { const lv = lire(v.length > 5 ? court(v) : v); if (lv.length <= 15) for (const c of lv) { score.set(c.id, (score.get(c.id) || 0) + 0.6 / Math.log2(2 + lv.length)); if (!fiche.has(c.id)) fiche.set(c.id, c); } }
  }
  const ordre = [...score].filter(([id]) => !avecNom.size || avecNom.has(id)).sort((a, b) => b[1] - a[1]).slice(0, Math.min(max, 8)).map(([id]) => fiche.get(id));
  return { cartes: ordre, comment: ordre.length ? 'separes' : 'rien', avec: w.join(', ') };
}

// Les mots d'une demande qui valent d'être cherchés d'avance : ce dont elle parle, sans la
// tournure. ignorer : les mots de la page ouverte (« retrouve », « rassemble »…), une période.
const TOURNURES = new Set(('coudonc tits tit tite tites met mettait mettaient laisse laisser raconte raconter essais jusqu jusque histoire nom appelait donc proche cote ben plait annees disait disaient fallait rendu rendue ajoute ajouter prends prend prennent prendre place vivais vivait retrouve retrouver cherche chercher trouve trouver montre montrer dis dire disais dit parle parler parlais parlait pense penser pensais pensait sais savoir voir vois revoir veux vouloir '
  + 'carte cartes note notes conversation conversations video videos photo photos espace florilege flora truc trucs chose choses moment moments jour jours fois idee idees sujet question questions reponse '
  + 'premiere premier derniere dernier depuis quand combien comment pourquoi temps souviens rappelle rappelles amene emmene ramene viens venir mets mettre fais faire faisait garde garder gardee garde ecrit ecrire ecrivais ecris '
  + 'resume resumer explique supprime supprimer efface effacer jette jeter rassemble rassembler reunis approche range ranger bouquet dossier bilan chronologie mission aide aimerais voudrais pourrais peux possible besoin '
  + 'autre autres celle celui ceux celles deux trois quatre cinq six dix plusieurs quelque quelques vraiment encore toujours jamais aussi tres trop bien mieux beaucoup peut-etre avant apres pendant ensemble pres loin ici la commence commencer debute arrete arreter parti partie autres lesquelles laquelle premier note noter appelle signifie rapproche avance recule ouvre lie relie entoure enleve retire pose poser compte compter calcule guette renvoie disperse chez place elles remets defais deplacer coup sert servir rien personne matin soir hier demain aujourd hui regroupe utile inutile liste faut ' + 'aller allait prendre pris prend donner donne passer passait passe changer change demander demande sortir revoir remettre mise mis genre finalement affaire affaires juste pus bon bonne petit petite grand grande gros grosse belle beau nouveau nouvelle vieux vieille maudit maudite pis fait faite tout tous toute toutes entre reste rester aimer aime oublie gens monde bout sortes sorte dodos bonjour salut merci interesse interessait attache attacher pousse tasse pars appelle passee dernier faisais allais avais').split(' ').map(racine));
export function motsDAvance(message, { ignorer = '' } = {}) {
  const hors = new Set(plat(ignorer).split(' '));
  return [...new Set(contenu(message).filter(w => w.length >= 3 && !TOURNURES.has(racine(w)) && !hors.has(w) && !/^\d{1,2}$/.test(w)))].slice(0, 5);
}

// Les noms propres : une majuscule au milieu d'une phrase (« l'arrivée de Biscuit »).
export function nomsPropres(message) {
  return [...new Set([...String(message || '').matchAll(/(?<=[\p{Ll}\d,;:)»]\s+(?:[dl]['’])?)(\p{Lu}[\p{L}-]{2,})/gu)].map(m => m[1]).filter(w => !/^(?:TikTok|YouTube|ChatGPT|Claude|Gemini|Perplexity|Florilège|Flora|Google)$/i.test(w)))];
}
