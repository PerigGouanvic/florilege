// La correction de ce que la dictée transcrit (correction.js), sans téléphone : le dictionnaire,
// les mots favorisés, les différences mot à mot, ce dont Flora est sûre ou doute, la relecture
// par un faux modèle (acceptée, refusée quand il réécrit ou répond), Garder, Remettre, un mot
// écrit à la main, la correction à la main qui propose de retenir, les doutes à revoir.
// Usage : node outils/tests/test_correction.mjs
import assert from 'node:assert/strict';

const magasin = new Map();
globalThis.localStorage = {
  getItem: k => (magasin.has(k) ? magasin.get(k) : null),
  setItem: (k, v) => magasin.set(k, String(v)),
  removeItem: k => magasin.delete(k),
};
globalThis.window = { dispatchEvent() {} };
globalThis.CustomEvent = class { constructor(t, o) { this.type = t; this.detail = o?.detail; } };
const c = await import('../../docs/app/correction.js');

// ── le dictionnaire ──────────────────────────────────────────────────────────
let r = c.appliquerDictionnaire('Est-ce qui est intéressant avec florilage, c\'est le temps.');
assert.equal(r.texte, 'Ce qui est intéressant avec Florilège, c\'est le temps.');
assert.equal(r.retouches.length, 2);
for (const x of r.retouches) assert.equal(r.texte.slice(x.i, x.i + x.apres.length), x.apres, 'chaque retouche est à sa place');
// « est-ce qui est » au milieu d'une phrase n'est pas touché ; après un point, si
r = c.appliquerDictionnaire('Je me demande est-ce qui est vrai. est-ce qui est faux ?');
assert.equal(r.texte, 'Je me demande est-ce qui est vrai. Ce qui est faux ?');
// mot entier seulement ; déjà juste : rien
assert.equal(c.appliquerDictionnaire('Florilège et florilagent').texte, 'Florilège et florilagent');
assert.equal(c.appliquerDictionnaire('Florilège').retouches.length, 0);
// apprendre, oublier
assert.ok(c.retenir('flore à', 'Flora'));
assert.equal(c.appliquerDictionnaire('Demande à flore à de noter.').texte, 'Demande à Flora de noter.');
assert.ok(c.motsFavorises().includes('Flora') && c.motsFavorises().includes('Florilège'));
assert.ok(!c.motsFavorises().includes('ce qui est'), 'pas les tournures de début de phrase');
c.oublier('flore à');
assert.equal(c.appliquerDictionnaire('flore à').texte, 'flore à');
c.oublier('florilage');
assert.equal(c.appliquerDictionnaire('florilage').texte, 'florilage', 'même un mot du départ s\'oublie');
magasin.clear();

// ── différences et doutes ────────────────────────────────────────────────────
const d = c.differences('les chose que je veux faire demain', 'Les choses que je veux faire demain.');
assert.equal(d.length, 3, 'les → Les, chose → choses, le point');
assert.ok(d.every(c.estSur), 'majuscule, accord, point : sûr');
const d2 = c.differences('je vais au verre de terre', 'je vais au ver de terre');
assert.equal(d2.length, 1);
assert.ok(c.estSur(d2[0]), 'verre → ver : deux lettres, sûr');
const d3 = c.differences('il faut voir le pain', 'il faut voir le bain du chien');
assert.ok(!d3.every(c.estSur), 'des mots ajoutés : un doute');
const d4 = c.differences('euh je pense que oui', 'Je pense que oui.');
assert.ok(d4.every(c.estSur), 'une hésitation enlevée : sûr');
assert.ok(!c.estSur(c.differences('un chat dort', 'un chien dort')[0]), 'un mot pour un autre : un doute');

// ── la relecture ─────────────────────────────────────────────────────────────
const poser = (texte, t = 1000) => {
  const n = c.corrigerDictee(texte);
  const l = JSON.parse(localStorage.getItem(c.CLE_ECRITS) || '[]');
  l.push({ t, recu: t, texte: n.texte, ...n.plus });
  localStorage.setItem(c.CLE_ECRITS, JSON.stringify(l));
  return 'ecrit:' + t;
};
const lire = lien => JSON.parse(localStorage.getItem(c.CLE_ECRITS)).find(e => c.lienDe(e) === lien);
const prise = rendu => ({ envoyer: async ms => { prise.dernier = ms; return rendu; } });

let lien = poser('est-ce qui est beau avec florilage c\'est que les chat dort au soleil');
let e = lire(lien);
assert.equal(e.texte, 'Ce qui est beau avec Florilège c\'est que les chat dort au soleil');
assert.equal(e.dicte, 'est-ce qui est beau avec florilage c\'est que les chat dort au soleil', 'l\'original reste');
assert.equal(c.aRelire().length, 1);
const relue = 'Ce qui est beau avec Florilège, c\'est que les chiens dorment au soleil.';
assert.equal(await c.relire(lien, prise(relue)), 'relue');
assert.match(prise.dernier[0].content, /Florilège/, 'la consigne donne les mots propres');
e = lire(lien);
assert.equal(e.texte, relue);
assert.ok(e.relu > 0);
assert.equal(e.dicte, 'est-ce qui est beau avec florilage c\'est que les chat dort au soleil');
for (const x of e.retouches) assert.equal(e.texte.slice(x.i, x.i + x.apres.length), x.apres, 'retouche à sa place : ' + x.apres);
const doutes = c.doutesDe(e);
assert.ok(doutes.some(x => /chiens/.test(x.apres)), 'chat → chiens : un doute');
assert.ok(!doutes.some(x => x.apres === ','), 'la virgule : sûre');
assert.equal(c.aRelire().length, 0);
assert.equal(c.doutesARevoir().length, doutes.length);

// Remettre : ce qui avait été entendu revient, les autres retouches suivent
const k = doutes.find(x => /chiens/.test(x.apres)).k;
c.remettre(lien, k);
e = lire(lien);
assert.ok(/les chat/.test(e.texte), e.texte);
for (const x of e.retouches) assert.equal(e.texte.slice(x.i, x.i + x.apres.length), x.apres);
// Garder les autres
for (const x of c.doutesDe(e)) c.garder(lien, x.k);
assert.equal(c.doutesARevoir().length, 0);

// un mot écrit à la main à la place d'un doute
magasin.clear();
lien = poser('mon chat dort', 2000);
await c.relire(lien, prise('Mon chien dort.'));
e = lire(lien);
const dk = c.doutesDe(e)[0];
assert.equal(dk.apres, 'chien');
c.remplacer(lien, dk.k, 'chaton');
e = lire(lien);
assert.equal(e.texte, 'Mon chaton dort.');
assert.equal(c.doutesARevoir().length, 0);

// la relecture refusée : il réécrit, il répond, il entoure de guillemets
magasin.clear();
lien = poser('quelle heure est-il à Montréal maintenant', 3000);
assert.equal(await c.relire(lien, prise('Il est 15 h 20 à Montréal, en hiver, heure normale de l\'Est.')), 'refus');
assert.equal(lire(lien).texte, 'quelle heure est-il à Montréal maintenant', 'refusée : la dictée reste');
assert.equal(c.lireRelecture('je suis la', '« Je suis là. »').texte, 'Je suis là.');
assert.equal(c.lireRelecture('je suis la', 'Texte corrigé : Je suis là.').texte, 'Je suis là.');
// corrigée à la main pendant la relecture : on n'y touche pas
lien = poser('un texte ici', 4000);
const lente = { envoyer: async () => { c.corrigerALaMain(lien, 'Un texte à moi.'); return 'Un texte ici.'; } };
assert.equal(await c.relire(lien, lente), 'change');
assert.equal(lire(lien).texte, 'Un texte à moi.');
// une erreur du modèle : on réessaie, trois fois au plus
lien = poser('encore une note', 5000);
const panne = { envoyer: async () => { throw new Error('occupé'); } };
for (let i = 0; i < 3; i++) await assert.rejects(c.relire(lien, panne));
assert.ok(!c.aRelire().some(x => c.lienDe(x) === lien), 'après trois essais, elle attend');

// ── corriger à la main : Flora propose de retenir ───────────────────────────
magasin.clear();
lien = poser('on parlait de la fleur de spicat hier', 6000);
const apprendre = c.corrigerALaMain(lien, 'on parlait de la fleur de spica hier');
assert.deepEqual(apprendre, [{ de: 'spicat', vers: 'spica' }]);
assert.equal(lire(lien).texte, 'on parlait de la fleur de spica hier');
assert.equal(lire(lien).dicte, 'on parlait de la fleur de spicat hier', 'l\'original reste, même corrigé à la main');
assert.deepEqual(c.corrigerALaMain(lien, 'On parlait de la fleur de spica hier.'), [], 'majuscule et point : rien à retenir');

// ── souligner (un faux document minimal) ─────────────────────────────────────
const contexte = c.contexte({ texte: 'Le matin, le chien dort au soleil près de la porte.' }, { i: 14, apres: 'chien' }, 10);
assert.match(contexte, /\*\*chien\*\*/);

console.log('correction : tout va bien');
