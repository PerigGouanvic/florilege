// node outils/tests/test_importeur.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { importerExportTikTok, lireDate, lireFichierExport, formesDuLien } from '../../docs/epreuve/importeur-tiktok.js';

assert.equal(lireDate('2024-07-08 21:14:03'), Date.UTC(2024, 6, 8, 21, 14, 3));

// Forme du faux export : les deux formes de clés connues, et le dédoublonnage par lien.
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
assert.ok(r.spicae.every(s => s.fundus && s.tiktok));

// Réimport : ce qui est déjà là est ignoré.
const r2 = importerExportTikTok(ex, { dejaLa: new Set(r.spicae.map(s => s.lien)) });
assert.equal(r2.spicae.length, 0);

// Export vide ou d'une autre forme : aucune erreur.
assert.equal(importerExportTikTok({}).spicae.length, 0);

// Forme du vrai export (liens inventés) : ❤️, ⭐ et 🔁, une spica par vidéo,
// posée à la date du premier geste.
const vrai = {
  'Likes and Favorites': {
    'Like List': { ItemFavoriteList: [
      { date: '2026-11-29 07:19:46', link: 'https://www.tiktokv.com/share/video/10/' },
      { date: '2026-11-28 07:00:00', link: 'https://www.tiktokv.com/share/video/11/' },
    ] },
    'Favorite Videos': { FavoriteVideoList: [
      { Date: '2026-11-20 12:00:00', Link: 'https://www.tiktokv.com/share/video/11/' },
      { Date: '2022-03-30 12:00:00', Link: 'https://www.tiktokv.com/share/video/12/' },
    ] },
  },
  'Your Activity': { Reposts: { RepostList: [
    { Date: '2026-11-29 08:00:00', Link: 'https://www.tiktokv.com/share/video/10/' },
  ] } },
};
const rv = importerExportTikTok(vrai);
assert.equal(rv.spicae.length, 3);
assert.deepEqual(rv.compte, { aimee: 2, favori: 2, repost: 1 });
const v11 = rv.spicae.find(s => s.lien.includes('/11/'));
assert.deepEqual(v11.gestes, ['aimee', 'favori']);
assert.equal(v11.t, Date.UTC(2026, 10, 20, 12));
assert.deepEqual(rv.spicae.find(s => s.lien.includes('/10/')).gestes, ['aimee', 'repost']);

// Lecture du fichier : .json seul, et .zip tel que TikTok l'envoie (un seul
// fichier, compressé en deflate, tailles dans le répertoire central).
function zip(nom, contenu) {
  const nomO = Buffer.from(nom), comp = deflateRawSync(contenu);
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8);
  local.writeUInt16LE(nomO.length, 26);
  const central = Buffer.alloc(46); central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(8, 10);
  central.writeUInt32LE(comp.length, 20); central.writeUInt32LE(contenu.length, 24);
  central.writeUInt16LE(nomO.length, 28); central.writeUInt32LE(0, 42);
  const debutCentral = local.length + nomO.length + comp.length;
  const fin = Buffer.alloc(22); fin.writeUInt32LE(0x06054b50, 0); fin.writeUInt16LE(1, 8); fin.writeUInt16LE(1, 10);
  fin.writeUInt32LE(central.length + nomO.length, 12); fin.writeUInt32LE(debutCentral, 16);
  return Buffer.concat([local, nomO, comp, central, nomO, fin]);
}
const texte = Buffer.from(JSON.stringify(vrai));
assert.deepEqual(await lireFichierExport(new Blob([texte])), vrai);
assert.deepEqual(await lireFichierExport(new Blob([zip('user_data_tiktok.json', texte)])), vrai);

assert.deepEqual(formesDuLien('https://www.tiktokv.com/share/video/10/'),
  ['https://www.tiktokv.com/share/video/10/', 'https://www.tiktok.com/@/video/10']);

// Le faux export de l'épreuve passe tout entier.
const petit = JSON.parse(readFileSync(new URL('../../docs/epreuve/donnees/user_data_tiktok_petit.json', import.meta.url)));
const rp = importerExportTikTok(petit);
assert.equal(rp.ignorees, 0);
assert.ok(rp.spicae.length > 4000);

console.log('importeur : tout passe');
