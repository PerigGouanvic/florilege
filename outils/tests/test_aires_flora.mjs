// node outils/tests/test_aires_flora.mjs
// Les aires de Flora, en conversation (aires-flora.js) : ce qu'elle comprend, ce qu'elle laisse à
// l'IA, la phrase, la naissance d'une aire, le flair carte par carte. Un faux fil, un faux espace,
// des thèmes et des cartes inventés.
import assert from 'node:assert/strict';
import * as A from '../../docs/app/aires.js';
import { brancher, lireEtat, demandeNaitre, demandeFlair, demandeAires, demandePlace, deLaMain, uneParSens, CLE } from '../../docs/app/aires-flora.js';
import { emettre } from '../../docs/app/flora-contrat.js';

const PHRASE = 'Voici :\n- **Jardinage** | 10 | la terre\n- Violon | 40 | ce que je travaille\n- Chant choral | 50 ? | avec eux\n- Chant des oiseaux | 60 | dehors\n- Marées | 90 | sans moi';
const etat = A.garderPhrase(A.etatVide(), A.lirePhrase(PHRASE), 1);

// ── ce qu'elle comprend ──
const naitre = (t) => { const d = demandeNaitre(t, etat); return d && [d.themes.map((x) => x.theme), d.franc]; };
for (const t of ['c\'est mon violon', 'C’est le violon.', 'ça c\'est du violon', 'Flora, c\'est mon thème violon stp', 'ce sont mes violons']) assert.deepEqual(naitre(t), [['Violon'], false], t);
for (const t of ['ces cartes, c\'est mon violon', 'toute cette zone c\'est le violon', 'Les cartes reliées ici sont du violon', 'appelle cette zone violon', 'mets ces cartes dans violon', 'fais une aire violon', 'crée-moi une aire pour le violon', 'tout ça c\'est violon']) assert.deepEqual(naitre(t), [['Violon'], true], t);
assert.deepEqual(naitre('c\'est le chant'), [['Chant choral', 'Chant des oiseaux'], false]);
assert.deepEqual(naitre('cette zone, c\'est la plongée'), [[], true]);   // elle répond, sans deviner
// le reste va à l'IA
for (const t of ['c\'est la plongée', 'c\'est quoi le violon ?', 'c\'est bien', 'c\'est pas mon violon', 'c\'est à cause du violon que je n\'ai pas dormi hier', 'parle-moi du violon', 'mets cette zone à gauche', 'range mes notes du mois', 'est-ce que ces cartes sont du violon ?', ''])
  assert.equal(demandeNaitre(t, etat), null, t);
assert.equal(demandeNaitre('c\'est mon violon', A.etatVide()), null);
const eau = A.garderPhrase(etat, A.lirePhrase('H²O | 5\nL\'IA et ses modèles | 60'), 2);   // un exposant, un article dans le nom
assert.deepEqual([demandeNaitre('c\'est H2O', eau), demandeNaitre('c\'est l\'IA', eau), demandePlace('mets H²O à droite de l\'IA', eau)].map((x) => x.themes?.[0].theme || x.theme), ['H²O', 'L\'IA et ses modèles', 'H²O']);

for (const t of ['qu\'est-ce que tu attirerais ?', 'Qu’attirerais-tu ?', 'quelles cartes tu attirerais', 'Flora, quelles cartes attirerais-tu ?', 'qu\'est-ce que tes aires attireraient ?', 'montre-moi ton flair', 'flaire mes derniers dépôts']) assert.ok(demandeFlair(t), t);
for (const t of ['est-ce que tu attirerais cette carte ?', 'tu m\'attires', 'je suis attiré par la physique', 'qu\'est-ce que tu sais faire ?', 'il a du nez']) assert.ok(!demandeFlair(t), t);
for (const t of ['mes aires', 'montre-moi tes aires', 'redis-moi ma phrase', 'quelles sont mes aires ?']) assert.ok(demandeAires(t), t);
for (const t of ['corrige ma phrase', 'mes aires de jeu préférées', 'ma phrase est trop longue']) assert.ok(!demandeAires(t), t);

const place = (t) => demandePlace(t, etat);
assert.deepEqual(place('mets les marées à gauche du violon'), { theme: 'Marées', cote: 'gauche', de: 'Violon' });
assert.deepEqual(place('le violon à droite des marées'), { theme: 'Violon', cote: 'droite', de: 'Marées' });
assert.deepEqual(place('Mets le violon tout à gauche'), { theme: 'Violon', cote: 'debut', de: null });
assert.deepEqual(place('mets le jardinage à la fin de la phrase'), { theme: 'Jardinage', cote: 'fin', de: null });
assert.deepEqual(place('mets le violon à droite du chant').flou.themes.map((t) => t.theme), ['Chant choral', 'Chant des oiseaux']);
for (const t of ['mets cette carte à gauche', 'mets la plongée à droite du violon', 'j\'ai écouté du violon à la fin', 'mets le violon à droite du violon', 'le violon']) assert.equal(place(t), null, t);

assert.deepEqual(deLaMain([{ a: 'a', b: 'b' }, { a: 'b', b: 'c', sorte: 'contiguite' }, { a: 'c', b: 'loin' }], ['a', 'b', 'c']), ['a', 'b']);
assert.deepEqual(uneParSens([{ id: 1, sens: 's' }, { id: 2, sens: 's' }, { id: 3, sens: 's' }, { id: 4 }, { id: 5, sens: 'r' }], new Set([2])).map((c) => c.id), [2, 4, 5]);

// ── la conversation : un faux fil, un faux espace ──
let graine = 7;
const alea = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
const normal = () => Math.sqrt(-2 * Math.log(alea())) * Math.cos(2 * Math.PI * alea());
const vec = () => Float32Array.from({ length: 64 }, normal), autour = (v) => v.map((x) => 1.6 * x + normal());
const SUJET = { violon: vec(), jardin: vec() }, FOND = Array.from({ length: 20 }, vec);
const JOUR = 864e5, T = Date.UTC(2031, 4, 20, 15);
const cartes = [];
const poser = (id, v, jours, plus = {}) => cartes.push({ id, sorte: 'note', genre: 'note', v, depose: T - jours * JOUR, ...plus });
for (let i = 0; i < 400; i++) poser('f' + i, autour(FOND[i % 20]), 100 + i);
for (let i = 0; i < 8; i++) poser('v' + i, autour(SUJET.violon), 50 + i);
for (let i = 0; i < 6; i++) poser('j' + i, autour(SUJET.jardin), 60 + i);
for (let i = 0; i < 3; i++) poser('nv' + i, autour(SUJET.violon), 1 + i / 10);
poser('nj0', autour(SUJET.jardin), 1.5);
poser('entre', SUJET.violon.map((x, k) => 1.6 * (x + SUJET.jardin[k]) + normal()), 1.6);
for (let i = 0; i < 4; i++) poser('ne' + i, autour(vec()), 2 + i);
poser('photo', undefined, 2, { sorte: 'photo', genre: 'photo' });
cartes.push({ id: 'rdv', sorte: 'agenda', genre: 'agenda', v: autour(SUJET.violon), depose: null, sens: 'agenda:1' });

const m = new Map(), stock = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { if (stock.plein) throw new Error('plein'); m.set(k, String(v)); } };
const main = (l) => l.slice(1).map((b, i) => ({ a: l[i], b }));
let lesLiens = [...main(['v0', 'v1', 'v2', 'v3', 'v4', 'v5']), ...main(['v5', 'v6', 'v7']).map((x) => ({ ...x, sorte: 'contiguite' })), ...main(['j0', 'j1', 'j2', 'j3', 'j4', 'j5'])];
let zone = { erreur: 'rien' };
const fil = [], vues = [];
let interc = null, horloge = T;
const lu = (c) => ({ ...c, texte: c.texte.replace(/\u00a0/g, ' ') });   // les guillemets tiennent à leur titre
const direChoix = (c) => { const id = 'c' + fil.length; fil.push({ id, ...lu(c) }); return id; };
const dernier = () => fil.at(-1);
brancher({
  intercepter: (f, o) => { assert.equal(o.premier, true); interc = f; },
  direChoix, remplacerChoix: (id, plus) => Object.assign(fil.find((x) => x.id === id), lu(plus)),
  dire: (texte) => fil.push(lu({ texte })), stock, maintenant: () => ++horloge,
  espace: { zone: () => zone, liens: () => lesLiens, cartes: async () => cartes, nom: (id) => 'note : « ' + id + ' »', titre: (id) => id, pluriel: (g) => g + 's', montrer: (ids, aller) => vues.push(['montrer', ids.length, !!aller]), aller: (id) => vues.push(['aller', id]) },
});
const choisir = (cle, c = dernier()) => { assert.ok(c.choix.some((x) => x[0] === cle), `${cle} dans ${JSON.stringify(c.choix)}`); emettre('flora:choix', { id: c.id, source: 'aires', cle }); };
const attendre = (ms = 90) => new Promise((ok) => setTimeout(ok, ms));
const e = () => lireEtat(stock);

// sans phrase
assert.equal(interc('bonjour'), false);
assert.equal(interc('c\'est mon violon'), false);
assert.ok(interc('qu\'est-ce que tu attirerais ?')); assert.match(dernier().texte, /je n'ai pas ta phrase.*thème \| place/);
assert.ok(interc('cette zone, c\'est le violon')); assert.match(dernier().texte, /pas encore ta phrase/);
assert.ok(interc('Violon | 40 | seul')); assert.match(dernier().texte, /Un seul thème/);
assert.equal(m.size, 0);

// la phrase
assert.ok(interc(PHRASE));
assert.match(dernier().texte, /^De gauche à droite : Jardinage · Violon · Chant choral \? · Chant des oiseaux · Marées\.$/);
choisir('oublier'); assert.equal(e().phrases.length, 0);
interc(PHRASE); interc(PHRASE);
assert.match(dernier().texte, /C'est déjà ta phrase/); assert.equal(e().phrases.length, 1);
interc('mets les marées à gauche du violon');
assert.match(dernier().texte, /Jardinage · Marées · Violon/); assert.equal(e().phrases.length, 2);
interc('mets le violon à droite du chant'); assert.match(dernier().texte, /plusieurs thèmes : « Chant choral », « Chant des oiseaux »/);
interc('mes aires'); assert.match(dernier().texte, /Aucune aire encore/);
interc('qu\'est-ce que tu attirerais ?'); await attendre(); assert.match(dernier().texte, /aucune aire/);

// la naissance : la zone qu'on regarde, ses liens de la main et les autres
interc('c\'est mon violon'); assert.match(dernier().texte, /pas de quelles cartes/);
zone = { centre: 'v0', cartes: ['v0', 'v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7'] };
interc('c\'est mon violon');
assert.match(dernier().texte, /\*\*Violon\*\*, c'est cette zone \? 8 cartes reliées/);
assert.match(dernier().texte, /6 tiennent par des liens faits de ta main ; les 2 autres/);
assert.deepEqual(dernier().choix.map((x) => x[1]), ['Les 8', 'Les 6 de ma main', 'Laisser']);
assert.deepEqual(vues.at(-1), ['montrer', 8, false]);
choisir('non'); assert.equal(e().aires.length, 0);
interc('c\'est mon violon'); choisir('tout'); await attendre();
assert.equal(A.cartesDe(e().aires[0]).length, 8);
assert.match(dernier().texte, /\*\*Violon\*\* : 8 cartes.*\n\nQuand je lui cache ses cartes une à une, j'en reconnais \d sur 8/);
choisir('defaire'); assert.equal(e().aires.length, 0);
interc('ces cartes sont du violon'); choisir('main'); await attendre();
assert.equal(A.cartesDe(e().aires[0]).length, 6);
zone = { centre: 'v0', cartes: ['v0', 'v1'] }; interc('c\'est mon violon'); assert.match(dernier().texte, /déjà \*\*Violon\*\* : 6 cartes/);
// un nom qui manque ou qui hésite : ses thèmes, à toucher
zone = { centre: 'j0', cartes: ['j0', 'j1', 'j2', 'j3', 'j4', 'j5'] };
interc('cette zone, c\'est la plongée'); assert.match(dernier().texte, /Je ne vois pas « plongee »/); assert.equal(dernier().choix.length, 6);
interc('c\'est le chant'); assert.deepEqual(dernier().choix.map((x) => x[1]), ['Chant choral', 'Chant des oiseaux', 'Laisser']);
interc('c\'est mon jardinage'); assert.deepEqual(dernier().choix.map((x) => x[1]), ['Oui, les 6', 'Laisser']);
choisir('tout'); await attendre();

// ── le flair ──
const avant = m.get(CLE), liensAvant = JSON.stringify(lesLiens);
interc('qu\'est-ce que tu attirerais ?'); await attendre(300);
const intro = dernier();
assert.match(intro.texte, /j'en reconnais : \*\*Violon\*\* \d sur 6, \*\*Jardinage\*\* \d sur 6\./); assert.match(intro.texte, /depuis le \d/);
assert.match(intro.texte, /1 carte de la même période \(1 photo\) n'a pas encore de sens/);
assert.equal(m.get(CLE), avant, 'flairer ne garde rien'); assert.equal(JSON.stringify(lesLiens), liensAvant);
choisir('autres', intro); assert.ok(dernier().liste && dernier().choix.length >= 3); choisir(dernier().choix[0][0]); assert.equal(vues.at(-1)[0], 'aller');
choisir('suite', intro);
const c = dernier(), n = +c.texte.match(/^\*\*1 sur (\d+)\*\*/)[1];
assert.ok(n >= 4, c.texte);
const vus = new Map();
for (let k = 1; k <= n; k++) {
  assert.match(c.texte, new RegExp(`^\\*\\*${k} sur ${n}\\*\\*`));
  const id = c.texte.match(/note : « (\w+) »/)[1];
  if (k === 2) { choisir('avant', c); assert.match(c.texte, /Tu as dit oui/); choisir('oui:0', c); assert.match(c.texte, /^\*\*2 sur/); }
  if (/se la disputent/.test(c.texte)) { assert.equal(id, 'entre'); assert.deepEqual(c.choix.slice(0, 2).map((x) => x[1]).sort(), ['Jardinage', 'Violon']); choisir('non', c); vus.set(id, 'dispute'); }
  else { assert.match(c.texte, id === 'nj0' ? /\*\*Jardinage\*\* la réclame : proche de « j\d », que tu y as mise/ : /\*\*Violon\*\* la réclame/); choisir('aller:' + id, c); assert.deepEqual(vues.at(-1), ['aller', id]); choisir('oui:0', c); vus.set(id, 'oui'); }
}
assert.match(c.texte, /Depuis le début : /); assert.deepEqual(c.choix, []);
const oui = [...vus].filter(([, x]) => x === 'oui').map(([id]) => id);
assert.deepEqual(e().reponses.filter((r) => r.oui).map((r) => r.carte).sort(), oui.sort());
if (vus.has('entre')) assert.equal(e().reponses.filter((r) => r.carte === 'entre' && !r.oui).length, 2);
// répondu : elles ne reviennent pas ; un lien de la main fait entrer une carte, un lien proposé non
lesLiens = [...lesLiens, { a: 'v0', b: 'ne0' }, { a: 'v1', b: 'ne1', sorte: 'contiguite' }];
interc('montre-moi ton flair'); await attendre(300);
assert.match(dernier().texte, /Tes liens ont fait entrer 1 carte dans \*\*Violon\*\*/);
assert.ok(A.cartesDe(e().aires[0]).includes('ne0') && !A.cartesDe(e().aires[0]).includes('ne1'));
if (dernier().choix.some((x) => x[0] === 'suite')) { choisir('suite'); assert.ok(!oui.some((id) => dernier().texte.includes(`« ${id} »\n`))); choisir('fin'); assert.match(dernier().texte, /On s'arrête là/); }
// mes aires : les voir, en vider une
interc('mes aires'); assert.deepEqual(dernier().choix.map((x) => x[1]), ['Jardinage · 6 cartes · 1 oui sur 1', '✕', `Violon · 7 cartes · ${oui.length - 1} oui sur ${oui.length - 1 + (vus.has('entre') ? 1 : 0)}`, '✕'].map((x, k) => (k === 0 && vus.has('entre') ? 'Jardinage · 6 cartes · 1 oui sur 2' : x)));
choisir('aller:Jardinage'); assert.deepEqual(vues.at(-1), ['montrer', 6, true]);
choisir('x:Jardinage'); assert.equal(A.cartesDe(e().aires.find((a) => a.theme === 'Jardinage')).length, 0);
// plus de place : elle le dit, et rien n'est perdu
const plein = m.get(CLE); stock.plein = true; interc('mets le violon à la fin'); assert.match(dernier().texte, /pas pu le garder/); assert.equal(m.get(CLE), plein); stock.plein = false;

// ── la bulle seule : la phrase, et le renvoi à Florilège ──
const m2 = new Map(), dit = [];
let seule = null;
brancher({ intercepter: (f) => { seule = f; }, direChoix: (x) => dit.push(x.texte), remplacerChoix() {}, dire: (x) => dit.push(x), stock: { getItem: (k) => m2.get(k) ?? null, setItem: (k, v) => m2.set(k, v) } });
assert.ok(seule(PHRASE)); assert.ok(m2.has(CLE)); assert.match(dit.at(-1), /De gauche à droite/);
assert.ok(seule('c\'est mon violon')); assert.match(dit.at(-1), /Ouvre Florilège/);
m2.set(CLE, 'abîmé'); assert.equal(lireEtat({ getItem: (k) => m2.get(k) }).phrases.length, 0);
console.log(`aires, en conversation : ok (${n} dépôts réclamés ou disputés, dispute ${vus.has('entre') ? 'vue' : 'non vue'})`);
