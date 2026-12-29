// Tout ce que Flora sait faire (flora-inventaire.js) : la liste est complète, elle s'ouvre par numéro, et elle dit ce qui a changé.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const I = await import('../../docs/app/flora-inventaire.js'), P = await import('../../docs/app/flora-parler.js');
const n0 = x => ({ ...x, texte: x.texte.replace(/\u00a0/g, ' ') });   // les espaces insécables se lisent comme les autres
const lire = f => fs.readFileSync(new URL('../../docs/app/' + f, import.meta.url), 'utf8');
const { plat } = await import('../../docs/app/flora-apprend.js?v=20261229-2');
const SORTES = { '🟢': 'vert', '🟡': 'jaune', '🟠': 'orange', '🔴': 'rouge' };
const couleurs = Object.fromEntries([...lire('manuel.md').matchAll(/^### (🟢|🟡|🟠|🔴) (.+)$/gmu)].map(m => [m[2].trim(), SORTES[m[1]]]));
const fiches = Object.fromEntries(lire('guide.md').split(/^### /m).slice(1).map(b => [b.split('\n')[0].trim(), b.slice(b.indexOf('\n') + 1).split(/^## /m)[0].trim()]));

// ── complète : c'est la raison d'être de cette liste ──
const manquent = Object.keys(couleurs).filter(t => !I.TOUTES.includes(t)), deTrop = I.TOUTES.filter(t => !(t in couleurs));
assert.deepEqual(manquent, [], 'des fonctions du manuel que Flora tairait : les mettre dans un point de INVENTAIRE');
assert.deepEqual(deTrop, [], 'des fonctions que le manuel n\'a plus');
for (const g of I.INVENTAIRE) for (const x of g.points) { assert.ok(x.dit.length <= 190, `${x.dit.length} : ${x.dit}`); assert.ok(x.f.length); assert.ok(!x.p || P.lePouvoir(x.p), x.p); }
assert.ok(I.INVENTAIRE.length <= 9 && I.INVENTAIRE.every(g => g.points.length <= 8));

// ── la liste ──
let l = n0(I.laListe({ couleurs }));
assert.match(l.texte, new RegExp(`^Voici tout ce que je sais faire : ${Object.keys(couleurs).length} fonctions`)); assert.match(l.texte, /\*\*3b\.\*\*/); assert.match(l.texte, /je n'ai que la légende/); assert.match(l.texte, /C'est tout, rien n'y manque/);
assert.doesNotMatch(l.texte, /undefined|Depuis la dernière fois|Et aussi/); assert.ok(l.texte.length < 6200, String(l.texte.length));
// une fonction que la liste ignore encore est dite quand même
assert.match(n0(I.laListe({ couleurs: { ...couleurs, 'Le cerf-volant': 'orange' } })).texte, /\*\*Et aussi :\*\* le cerf-volant\./);
// ce qui a changé depuis
const J = 864e5, t0 = Date.parse('2027-01-03T12:00'); l = n0(I.laListe({ couleurs, maintenant: t0 }));
assert.match(n0(I.laListe({ couleurs, vue: l.vue, maintenant: t0 + 3 * J })).texte, /Depuis la dernière fois\*\* \(le 3 janvier\) : rien n'a changé/);
const plus = { ...couleurs, 'Le cerf-volant': 'orange', 'Une visite du passé': 'vert', 'Les jardins': 'rouge' };
let x = n0(I.laListe({ couleurs: plus, vue: l.vue, maintenant: t0 + 3 * J }));
assert.match(x.texte, /\(le 3 janvier\) : nouveau, le cerf-volant ; ça marche maintenant, une visite du passé ; en pause maintenant, les jardins\./);
assert.match(n0(I.laListe({ couleurs: plus, vue: x.vue, maintenant: t0 + 3 * J + 36e5 })).texte, /nouveau, le cerf-volant/, 'redemandée dans l\'heure, elle redit les nouvelles');
assert.match(n0(I.laListe({ couleurs: plus, vue: x.vue, maintenant: t0 + 5 * J })).texte, /\(le 6 janvier\) : rien n'a changé/);

// ── les numéros ──
const n = d => I.numeros(` ${d} `);
assert.deepEqual(n('3b'), [[3, 'b']]); assert.deepEqual(n('3 b'), [[3, 'b']]); assert.deepEqual(n('le 5'), [[5, '']]); assert.deepEqual(n('trois be'), [[3, 'b']]); assert.deepEqual(n('dis m en plus sur le 2a et 6c'), [[2, 'a'], [6, 'c']]); assert.deepEqual(n('c est quoi 4c'), [[4, 'c']]);
for (const d of ['9z', '12', 'j ai 3 chats', '3 h', 'retrouve 3b', 'trois fois par jour', '5e']) assert.equal(n(d), null, d);

// ── un ordre clair, comme la liste en cite ──
for (const d of ['emmène-moi en juin 2025', 'rassemble ce qui parle du jardin', 'relie ma note de ce matin avec la vidéo du pain', 'garde-moi ça : le fleuve était gelé', 'retiens que mon voisin s\'appelle Hubert', 'supprime la note sur les courges']) assert.ok(I.ordreClair(` ${plat(d)} `), d);
for (const d of ['raconte-moi mars', 'est-ce que je devrais relier ces deux idées ?', 'je me demande quoi garder']) assert.ok(!I.ordreClair(` ${plat(d)} `), d);

// ── chaque numéro s'ouvre, et dit chacune de ses fonctions ──
for (const [k, g] of I.INVENTAIRE.entries()) for (const [i, p] of g.points.entries()) {
  const o = n0(I.ouvrir([[k + 1, 'abcdefgh'[i]]], { couleurs, fiches, debut: P.debutDeFiche }));
  for (const t of p.f) { assert.ok(fiches[t], `au guide : ${t}`); assert.ok(o.texte.includes(`**${t}** (`), t); }
  assert.ok(o.texte.length < 4200, `${k + 1}${'abcdefgh'[i]} : ${o.texte.length}`);
}

// ── la conversation ──
let e = P.lire({ getItem: () => null }); const va = (d, o = {}) => { const s = P.comprendre(d, { etat: e, ouverte: !!e.fin }); assert.ok(s, d); const r = P.repliquer(s, e, { couleurs, fiches, sujet: 'levain', ouverte: !!e.fin, ...o }); e = r.etat; return n0(r); };
let r = va('Qu\'est-ce que tu sais faire ?'); assert.match(r.texte, /^Voici tout/); assert.ok(r.memoire.length < 400); assert.equal(r.essai, '');
r = va('qu\'est-ce que tu sais faire ?'); assert.match(r.texte, /^Voici tout/, 'la liste, au complet, autant de fois qu\'on la demande');
r = va('et quoi d\'autre ?'); assert.match(r.texte, /^C'est tout\./);
r = va('5b'); assert.match(r.texte, /^\*\*5b\.\*\* J'envoie mes filles/); assert.match(r.texte, /J'envoie la relieuse voir ce qui pourrait se relier \?$/); assert.equal(r.essai, 'envoie la relieuse');
r = va('ça me servirait à quoi ?'); assert.match(r.texte, /jardin/);
assert.equal(P.comprendre('3', { etat: e, ouverte: true }), null, 'un numéro seul, plus tard, ne parle plus de la liste'); assert.equal(P.comprendre('3b', { etat: e, ouverte: false }).quoi, 'numero');
assert.equal(P.comprendre('3b', { etat: P.lire({ getItem: () => null }) }), null, 'jamais donnée : 3b ne veut rien dire');
r = va('qu\'est-ce que tu sais faire de nouveau ?'); assert.match(r.texte, /^Rien n'a changé depuis ma liste du /);
console.log(`flora-inventaire : tout passe (${I.TOUTES.length} fonctions, ${I.INVENTAIRE.flatMap(g => g.points).length} points)`);
