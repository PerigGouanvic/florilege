// node outils/tests/test_regle.mjs
// La règle du temps : le coin, la correspondance règle ↔ espace, les graduations, les années (regle.js).
import assert from 'node:assert/strict';
import { REGLE, regle, dansLeCoin, versY, versPy, hauteurVue, moisDe, graduations, annees, moisDeLAnnee } from '../../docs/app/regle.js';

const Hs = 860;
const pres = (a, b, e = 1e-9) => Math.abs(a - b) <= e;

// le coin en bas à gauche, pas ailleurs
assert.ok(dansLeCoin(37, Hs - 37, Hs));
assert.ok(!dansLeCoin(37, Hs / 2, Hs), 'le bord gauche n\'est pas le coin');
assert.ok(!dansLeCoin(300, Hs - 37, Hs), 'le bas n\'est pas le coin');

// un espace de six ans : le présent en y = 0, le passé en haut (y grand)
const HEURE = 3600e3, maintenant = new Date(2026, 11, 13).getTime();
const yDe = t => (maintenant - t) / HEURE * 0.01;
const tAncien = new Date(2020, 3, 10).getTime(), tRecent = new Date(2026, 11, 1).getTime();
const r = regle(Hs, yDe(tRecent), yDe(tAncien));
assert.equal(r.haut, REGLE.haut); assert.equal(r.bas, Hs - REGLE.basMarge);
// le plus ancien en haut, le plus récent en bas ; aller-retour exact ; bornée
assert.ok(pres(versY(r.haut, r), r.yAncien) && pres(versY(r.bas, r), r.yRecent));
for (const py of [100, 333, 700]) assert.ok(pres(versPy(versY(py, r), r), py, 1e-9), `aller-retour ${py}`);
assert.ok(pres(versY(-50, r), r.yAncien) && pres(versY(Hs, r), r.yRecent), 'hors de la règle : ses bouts');
assert.ok(versY(300, r) > versY(500, r), 'plus haut, plus ancien');

// la hauteur montrée : la fenêtre autour de la tête, au moins quelques cartes
const hv = hauteurVue(r, 2);
assert.ok(pres(hv, (r.yAncien - r.yRecent) * REGLE.fenetre / (r.bas - r.haut)));
assert.equal(hauteurVue(regle(Hs, 0, 1), 5), 5, 'un tout petit espace : au moins');

// « mars 2024 »
assert.equal(moisDe(new Date(2024, 2, 17).getTime()), 'mars 2024');
assert.equal(moisDe(new Date(2023, 7, 1).getTime()), 'août 2023');

// les graduations : chaque année (écrite si la place le permet), des mois entre elles
const g = graduations(r, yDe, tAncien, tRecent);
const ans = g.filter(x => x.mois === 0);
assert.deepEqual(ans.map(x => x.an), [2021, 2022, 2023, 2024, 2025, 2026], 'les 1ers janviers dans l\'intervalle');
assert.ok(ans.every(x => x.ecrit), 'six ans sur 684 pixels : toutes écrites');
for (let k = 1; k < ans.length; k++) assert.ok(ans[k].py > ans[k - 1].py, 'plus récent, plus bas');
const mois = g.filter(x => x.mois > 0);
assert.ok(mois.length > 60 && mois.every(x => x.py >= r.haut && x.py <= r.bas), `des mois : ${mois.length}`);
// un long passé (60 ans, 11 pixels par an) : pas toutes les années écrites
const rl = regle(Hs, 0, yDe(new Date(1966, 0, 1).getTime()));
const gl = graduations(rl, yDe, new Date(1966, 0, 1).getTime(), maintenant).filter(x => x.mois === 0);
assert.ok(gl.filter(x => x.ecrit).length <= gl.length / 2 + 1 && gl.filter(x => x.ecrit).every(x => x.an % 2 === 0), 'de deux en deux ans');
assert.equal(graduations(r, yDe, 5, 5).length, 0, 'rien entre deux dates égales');
// le temps resserré : les trois dernières années prennent presque toute la règle, les 57 d'avant
// presque rien ; les dernières ont toutes leur nom (le pas se décide autour de chaque année)
const tPivot = new Date(2023, 0, 1).getTime();
const yDeR = t => t >= tPivot ? (maintenant - t) / 86400e3 : (maintenant - tPivot) / 86400e3 + (tPivot - t) / 86400e3 * 0.01;
const rr = regle(Hs, 0, yDeR(new Date(1966, 0, 1).getTime()));
const gr = graduations(rr, yDeR, new Date(1966, 0, 1).getTime(), maintenant).filter(x => x.mois === 0);
assert.ok([2023, 2024, 2025, 2026].every(a => gr.find(x => x.an === a)?.ecrit), 'resserré : les dernières années écrites');
const ecritsR = gr.filter(x => x.ecrit);
for (let k = 1; k < ecritsR.length; k++) assert.ok(ecritsR[k].py - ecritsR[k - 1].py >= 14, 'des noms qui ne se chevauchent pas');

// les années où il y a des cartes, la plus récente d'abord ; les mois d'une année
const ts = [new Date(2021, 4, 2), new Date(2021, 4, 9), new Date(2023, 0, 5), new Date(2023, 10, 30), new Date(2026, 1, 1)].map(d => d.getTime());
assert.deepEqual(annees(ts), [{ an: 2026, nombre: 1 }, { an: 2023, nombre: 2 }, { an: 2021, nombre: 2 }]);
assert.deepEqual(moisDeLAnnee(ts, 2023), [{ mois: 0, nombre: 1 }, { mois: 10, nombre: 1 }]);
assert.deepEqual(moisDeLAnnee(ts, 2022), []);

console.log('règle du temps : le coin, règle ↔ espace, la fenêtre, les graduations, les années et les mois : bon');
