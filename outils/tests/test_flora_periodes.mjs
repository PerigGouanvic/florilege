// node outils/tests/test_flora_periodes.mjs
// Les périodes dites avec des mots, à une date fixe (jeudi 10 décembre 2026, 14 h 20).
process.env.TZ = 'America/Toronto';
import assert from 'node:assert/strict';
const { periodeDe, periodeDans } = await import('../../docs/app/flora-periodes.js');

const ICI = new Date(2026, 11, 10, 14, 20).getTime();
const d = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const va = (mots, de, a) => { const p = periodeDe(mots, ICI); assert.ok(p, `« ${mots} » n'est pas compris`); assert.deepEqual([d(p[0]), d(p[1])], [de, a], `« ${mots} »`); };
const non = mots => assert.equal(periodeDe(mots, ICI), null, `« ${mots} » ne devrait rien donner`);

va('2024', '2024-01-01', '2024-12-31');
va(2024, '2024-01-01', '2024-12-31');
va('toute l\'année 2024', '2024-01-01', '2024-12-31');
va('juin 2026', '2026-06-01', '2026-06-30');
va('en juin', '2026-06-01', '2026-06-30');
va('décembre', '2026-12-01', '2026-12-31');
va('juin dernier', '2026-06-01', '2026-06-30');
va('2026-06', '2026-06-01', '2026-06-30');
va('2026-06-14', '2026-06-14', '2026-06-14');
va('2026-06-14 18:00', '2026-06-14', '2026-06-14');
va('12 août 2025', '2025-08-12', '2025-08-12');
va('le 1er mars', '2026-03-01', '2026-03-01');
va('mardi 8 décembre', '2026-12-08', '2026-12-08');
va('la semaine dernière', '2026-11-30', '2026-12-06');
va('cette semaine', '2026-12-04', '2026-12-10');     // jeudi : les sept derniers jours, pas trois
va('ces derniers jours', '2026-12-04', '2026-12-10');
va('hier soir', '2026-12-09', '2026-12-09');
va('avant-hier', '2026-12-08', '2026-12-08');
va('aujourd\'hui', '2026-12-10', '2026-12-10');
va('mardi', '2026-12-08', '2026-12-08');
va('jeudi dernier', '2026-12-03', '2026-12-03');
va('le mois dernier', '2026-11-01', '2026-11-30');
va('l\'an dernier', '2025-01-01', '2025-12-31');
va('l\'année passée', '2025-01-01', '2025-12-31');
va('cette année', '2026-01-01', '2026-12-31');
va('l\'été 2025', '2025-06-21', '2025-09-21');
va('l\'été dernier', '2026-06-21', '2026-09-21');
va('l\'hiver 2025', '2024-12-21', '2025-03-19');
va('il y a deux ans', '2024-01-01', '2024-12-31');
// « depuis » va jusqu'à maintenant, même avec « il y en a » devant (Perig, 29 déc. : un seul jour était compté)
for (const t of ['combien il y en a depuis trois jours', 'compte ce qu\'il y a depuis trois jours', 'range tout depuis trois jours']) { const p = periodeDans(t, ICI); assert.deepEqual([d(p.debut), d(p.fin)], ['2026-12-07', '2026-12-10'], t); }
{ const p = periodeDans('il y a trois jours', ICI); assert.deepEqual([d(p.debut), d(p.fin)], ['2026-12-07', '2026-12-07']); }
va('il y a trois semaines', '2026-11-16', '2026-11-22');
va('les trois derniers mois', '2026-09-10', '2026-12-10');
va('début mai 2024', '2024-05-01', '2024-05-10');
va('fin novembre', '2026-11-21', '2026-11-30');
va('de 2022 à 2023', '2022-01-01', '2023-12-31');
va('2022-2023', '2022-01-01', '2023-12-31');
va('de mars à juin 2025', '2025-03-01', '2025-06-30');
va('du 3 au 9 mai', '2026-05-03', '2026-05-09');
va('entre janvier 2024 et mars 2024', '2024-01-01', '2024-03-31');
va('depuis juin', '2026-06-01', '2026-12-10');
va('depuis trois mois', '2026-09-01', '2026-12-10');
va('les années 80', '1980-01-01', '1989-12-31');
non('bientôt'); non(''); non('le pain'); non('toujours');

const dans = (p, de, a) => { const r = periodeDans(p, ICI); assert.ok(r, p); assert.deepEqual([d(r.debut), d(r.fin)], [de, a], p); };
dans('Montre-moi toute l\'année 2024.', '2024-01-01', '2024-12-31');
dans('Je voudrais revoir juin 2026', '2026-06-01', '2026-06-30');
dans('Emmène-moi à l\'été 2025', '2025-06-21', '2025-09-21');
dans('Je veux voir de 2022 à 2023 d\'un seul coup', '2022-01-01', '2023-12-31');
dans('Qu\'est-ce que je faisais la semaine dernière ?', '2026-11-30', '2026-12-06');
assert.equal(periodeDans('J\'ai été content de cette conversation', ICI), null);
assert.equal(periodeDans('Range ces sept cartes', ICI), null);
assert.equal(periodeDans('Merci, c\'est parfait', ICI), null);
console.log('périodes : ok');
