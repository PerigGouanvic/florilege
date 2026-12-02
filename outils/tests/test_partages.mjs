// node outils/tests/test_partages.mjs
// Les vidéos TikTok partagées vers Florilège : lien court, lien long, texte ordinaire.
import assert from 'node:assert/strict';
import { lienTikTok, numeroDans, auteurDans, enVideo, aResoudre } from '../../docs/app/partages.js';

const court = { partage: true, t: 1000, texte: 'https://vt.tiktok.com/ZSabcdEF/' };
assert.equal(lienTikTok(court.texte), 'https://vt.tiktok.com/ZSabcdEF/');
assert.equal(aResoudre(court), 'https://vt.tiktok.com/ZSabcdEF/');
assert.equal(enVideo(court), court);   // numéro inconnu : reste un texte

// une fois le numéro trouvé par l'application : une carte vidéo à la même heure
const v = enVideo({ ...court, idv: '7300000000000000001', auteur: 'quelquun' });
assert.equal(v.tiktok, true); assert.equal(v.ecrit, false); assert.equal(v.videoPartagee, true);
assert.equal(v.t, 1000); assert.deepEqual(v.gestes, ['partagee']);
assert.equal(v.lien, 'https://www.tiktok.com/@/video/7300000000000000001');
assert.equal(v.auteur, 'quelquun');
assert.equal(aResoudre({ ...court, idv: '1' }), undefined);

// un lien long porte déjà son numéro et son auteur : rien à suivre
const long = { partage: true, t: 5, texte: 'Regarde ça https://www.tiktok.com/@une.personne/video/42?is_from_webapp=1' };
assert.equal(aResoudre(long), undefined);
assert.equal(numeroDans(lienTikTok(long.texte)), '42');
assert.equal(auteurDans(lienTikTok(long.texte)), 'une.personne');
assert.equal(enVideo(long).idv, '42');

// ni un écrit, ni un partage d'ailleurs ne changent
const ecrit = { texte: 'https://vt.tiktok.com/x/', t: 1 };
assert.equal(enVideo(ecrit), ecrit); assert.equal(aResoudre(ecrit), undefined);
const keep = { partage: true, texte: 'Une note https://keep.google.com/x', t: 1 };
assert.equal(enVideo(keep), keep); assert.equal(aResoudre(keep), undefined);
assert.equal(lienTikTok('https://faux-tiktok.com.exemple.org/video/1'), undefined);

console.log('partages : lien court suivi puis carte vidéo, lien long direct, autres partages intacts');
