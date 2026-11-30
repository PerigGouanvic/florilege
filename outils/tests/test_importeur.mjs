// node outils/tests/test_importeur.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { importerExportTikTok, lireDate } from '../../docs/epreuve/importeur-tiktok.js';

assert.equal(lireDate('2024-07-08 21:14:03'), Date.UTC(2024, 6, 8, 21, 14, 3));

// Les deux formes de clés connues, et le dédoublonnage par lien.
const ex = {
  Activity: { 'Like List': { ItemFavoriteList: [
    { date: '2025-01-02 10:00:00', link: 'https://www.tiktokv.com/share/video/1/' },
    { Date: '2025-01-01 10:00:00', VideoLink: 'https://www.tiktokv.com/share/video/2/' },
    { date: '2025-01-01 09:00:00', link: 'https://www.tiktokv.com/share/video/1/' },
    { date: 'pas une date', link: 'x' },
  ] } },
};
const r = importerExportTikTok(ex, { tPlantation: 5 });
assert.equal(r.spicae.length, 2);
assert.equal(r.ignorees, 2);
assert.equal(r.spicae[0].tPlantation, 5);
assert.ok(r.spicae.every(s => s.fundus));

// Réimport : ce qui est déjà là est ignoré.
const r2 = importerExportTikTok(ex, { dejaLa: new Set(r.spicae.map(s => s.lien)) });
assert.equal(r2.spicae.length, 0);

// Export vide ou d'une autre forme : aucune erreur.
assert.equal(importerExportTikTok({}).spicae.length, 0);

// Le faux export de l'épreuve passe tout entier.
const petit = JSON.parse(readFileSync(new URL('../../docs/epreuve/donnees/user_data_tiktok_petit.json', import.meta.url)));
const rp = importerExportTikTok(petit);
assert.equal(rp.ignorees, 0);
assert.ok(rp.spicae.length > 4000);

console.log('importeur : tout passe');
