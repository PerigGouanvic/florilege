// node outils/tests/test_temps.mjs
import assert from 'node:assert/strict';
import { hauteurVide, bPourNuit, construireTemps, dureeCourte, HEURE, JOUR, NUIT } from '../../docs/app/temps.js';

const r = 4 / HEURE;               // 4 unités par heure, comme florilege.js
const CARTE = 0.8;
const b = bPourNuit(2 * CARTE, r); // une nuit ≈ 2 cartes

// les hauteurs annoncées à Perig
const cartes = g => hauteurVide(g, r, b) / CARTE;
assert.ok(Math.abs(cartes(10 * 60e3) - 10 / 60 * 4 / CARTE) < 1e-9, 'un vide court reste intact');
assert.ok(Math.abs(cartes(NUIT) - 2) < 1e-9, 'une nuit : deux cartes');
assert.ok(cartes(HEURE) > 1.3 && cartes(HEURE) < 1.8, `une heure : ${cartes(HEURE)}`);
assert.ok(cartes(7 * JOUR) > 2.3 && cartes(7 * JOUR) < 2.9, `une semaine : ${cartes(7 * JOUR)}`);
assert.ok(cartes(365 * JOUR) > 3.2 && cartes(365 * JOUR) < 3.9, `un an : ${cartes(365 * JOUR)}`);
// jamais plus haut que le temps droit, et plus long reste plus haut
for (let g = 1e3; g < 1e11; g *= 1.7) {
  assert.ok(hauteurVide(g, r, b) <= g * r + 1e-12);
  assert.ok(hauteurVide(g * 1.7, r, b) > hauteurVide(g, r, b));
}
// b très grand : le temps droit
assert.ok(Math.abs(hauteurVide(NUIT, r, 1e6) - NUIT * r) < 1e-9);

// l'ordre ne change jamais, et le présent est à 0
const maintenant = Date.UTC(2026, 11, 8, 12);
const ts = [];
for (let j = 0; j < 30; j++) for (const h of [8, 9, 9.1, 13, 22, 23.5]) ts.push(maintenant - j * JOUR - h * HEURE);
ts.push(maintenant - 400 * JOUR, maintenant - 400 * JOUR);   // doublon, et un long vide
const { yDe, grandsVides } = construireTemps(ts, maintenant, r, b);
assert.equal(yDe(maintenant), 0);
assert.ok(yDe(maintenant + HEURE) < 0, "l'avenir est sous le présent");
let avant = -Infinity;
for (let t = maintenant + JOUR; t > maintenant - 500 * JOUR; t -= 997e3) {
  const y = yDe(t); assert.ok(y > avant, `ordre rompu à ${t}`); avant = y;
}
// un soir et le matin suivant (8 h 30 sans rien) : proches
const hier = yDe(maintenant - 32 * HEURE), matin = yDe(maintenant - 23.5 * HEURE);
assert.ok((hier - matin) / CARTE < 4, `nuit trop haute : ${(hier - matin) / CARTE} cartes`);
// les longs vides : un seul (de 30 à 400 jours)
assert.equal(grandsVides.length, 1);
assert.ok(grandsVides[0].b - grandsVides[0].a > 360 * JOUR);

assert.equal(dureeCourte(3 * JOUR), '3 j');
assert.equal(dureeCourte(21 * JOUR), '3 sem.');
assert.equal(dureeCourte(150 * JOUR), '5 mois');
assert.equal(dureeCourte(3 * 365 * JOUR), '3 ans');
console.log('temps resserré : ok');
