// node outils/tests/test_regle.mjs
// Les dates de l'échelle du temps (regle.js) : le coin, la date sous la tête, la place à
// l'arrivée, les pas de l'échelle, la date voisine, les années et les mois de la question.
import assert from 'node:assert/strict';
import { REGLE, dansLeCoin, placeDate, plusProche, arrondir, suivant, plancher, dateVoisine, nomMois, annees, moisDeLAnnee } from '../../docs/app/regle.js';

const Hs = 860;
const JOUR = 86400e3;

// le coin en bas à gauche, pas ailleurs
assert.ok(dansLeCoin(37, Hs - 37, Hs));
assert.ok(!dansLeCoin(37, Hs / 2, Hs), 'le bord gauche n\'est pas le coin');
assert.ok(!dansLeCoin(300, Hs - 37, Hs), 'le bas n\'est pas le coin');

// la date sous la tête : la plus proche (son nom est juste au-dessus de sa ligne), pas trop loin
const dates = [{ t: 1, y: 100 }, { t: 2, y: 160 }, { t: 3, y: 400 }];
assert.equal(plusProche(dates, 92).t, 1);
assert.equal(plusProche(dates, 140).t, 2);
assert.equal(plusProche(dates, 300), null, 'loin de toute date : rien');

// à l'arrivée : en haut de la place d'une carte au milieu
assert.ok(Math.abs(placeDate(0.65) - 0.175) < 1e-9);
assert.equal(placeDate(0.05), 0.475);
assert.equal(placeDate(1.2), 0.12, 'bornée en haut');

// les pas de l'échelle
const mois = { unite: 'm', n: 1, ms: 30.44 * JOUR }, trois = { unite: 'm', n: 3, ms: 91 * JOUR };
const an = { unite: 'a', n: 1, ms: 365.25 * JOUR }, cinq = { unite: 'a', n: 5, ms: 5 * 365.25 * JOUR };
const jour = { unite: 'j', n: 1, ms: JOUR }, h3 = { unite: 'h', n: 3, ms: 3 * 3600e3 };
const t = new Date(2024, 2, 17, 14, 30).getTime();
assert.equal(plancher(t, mois).getTime(), new Date(2024, 2, 1).getTime());
assert.equal(plancher(t, trois).getTime(), new Date(2024, 0, 1).getTime());
assert.equal(plancher(t, an).getTime(), new Date(2024, 0, 1).getTime());
assert.equal(plancher(t, cinq).getTime(), new Date(2020, 0, 1).getTime());
assert.equal(plancher(t, jour).getTime(), new Date(2024, 2, 17).getTime());
assert.equal(plancher(t, h3).getTime(), new Date(2024, 2, 17, 12).getTime());
for (const p of [mois, trois, an, cinq, jour, h3]) {
  const d = plancher(t, p);
  assert.equal(plancher(d.getTime(), p).getTime(), d.getTime(), 'un repère est son propre plancher');
  assert.ok(suivant(d, p).getTime() > t && arrondir(d.getTime(), p).getTime() === d.getTime());
}

// la date voisine : la période de la carte la plus proche de ce côté (les vides sautés)
const ts = [new Date(2021, 4, 2), new Date(2021, 4, 9), new Date(2023, 0, 5), new Date(2023, 10, 30), new Date(2024, 2, 3), new Date(2024, 2, 20), new Date(2026, 1, 1)].map(d => d.getTime());
const mars24 = new Date(2024, 2, 1).getTime();
assert.equal(dateVoisine(mars24, -1, mois, ts), new Date(2023, 10, 1).getTime(), 'plus ancienne : novembre 2023');
assert.equal(dateVoisine(mars24, 1, mois, ts), new Date(2026, 1, 1).getTime(), 'plus récente : février 2026 (mars 2024 compte pour lui-même)');
assert.equal(dateVoisine(new Date(2021, 4, 1).getTime(), -1, mois, ts), null, 'rien avant');
assert.equal(dateVoisine(new Date(2026, 1, 1).getTime(), 1, mois, ts), null, 'rien après');
assert.equal(dateVoisine(mars24, -1, an, ts), new Date(2023, 0, 1).getTime(), 'par années');
assert.equal(dateVoisine(new Date(2023, 0, 1).getTime(), 1, an, ts), new Date(2024, 0, 1).getTime());
assert.equal(dateVoisine(new Date(2024, 2, 3).getTime(), 1, jour, ts), new Date(2024, 2, 20).getTime(), 'par jours');
// d'une date qui n'est pas un repère (la vue arrivée par une carte) : depuis son repère
assert.equal(dateVoisine(new Date(2024, 2, 25).getTime(), -1, mois, ts), new Date(2023, 10, 1).getTime());

// les années où il y a des cartes, la plus récente d'abord ; les mois d'une année
assert.deepEqual(annees(ts), [{ an: 2026, nombre: 1 }, { an: 2024, nombre: 2 }, { an: 2023, nombre: 2 }, { an: 2021, nombre: 2 }]);
assert.deepEqual(moisDeLAnnee(ts, 2023), [{ mois: 0, nombre: 1 }, { mois: 10, nombre: 1 }]);
assert.deepEqual(moisDeLAnnee(ts, 2022), []);
assert.equal(nomMois(2), 'mars');
assert.ok(REGLE.xDates > 66, 'les dates à droite de la tête tenue au bord (centre à 37 px, rayon 29)');

console.log('dates de l\'échelle : le coin, la date sous la tête, la place à l\'arrivée, les pas, la date voisine, les années et les mois : bon');
