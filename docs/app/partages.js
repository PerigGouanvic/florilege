// Les vidéos TikTok partagées vers Florilège, au moment où on les regarde.
//
// À quoi ça sert : TikTok ne partage qu'un lien court (vt.tiktok.com/…), sans
// numéro de vidéo. Tant que l'application n'a pas suivi ce lien jusqu'au
// numéro, le partage reste un texte. Dès qu'on connaît le numéro, il devient
// une vraie carte vidéo : posée à l'heure du partage, photographiée en tête de
// file comme les vidéos de l'export, avec le geste ↪ « partagée vers Florilège ».

const RE_LIEN = /https?:\/\/(?:[a-z0-9-]+\.)*tiktok\.com\/[^\s<>"]+/i;
export const lienTikTok = texte => (RE_LIEN.exec(texte || '') || [])[0];
export const numeroDans = url => (/\/video\/(\d+)/.exec(url || '') || [])[1];
export const auteurDans = url => (/tiktok\.com\/@([\w.-]+)\/video\//.exec(url || '') || [])[1];

// Un écrit partagé, tel que la page le garde ({ texte, t, partage, idv?, auteur? }) :
// une carte vidéo si l'on connaît son numéro, sinon tel quel.
export function enVideo(e) {
  if (!e.partage) return e;
  const lien = lienTikTok(e.texte);
  if (!lien) return e;
  const idv = e.idv || numeroDans(lien);
  if (!idv) return e;
  return {
    ...e, ecrit: false, videoPartagee: true, tiktok: true, reelle: true, gestes: ['partagee'],
    lien: `https://www.tiktok.com/@/video/${idv}`, idv, auteur: e.auteur || auteurDans(lien),
  };
}

// Une vidéo gardée ou partagée deux fois (Perig, 22 déc. : « une carte inscrite deux fois ») n'a
// qu'une carte, à l'heure de la première fois. Les deux porteraient le même lien : relier, déplacer
// ou effacer l'une toucherait l'autre. Rien n'est retiré du téléphone, la seconde n'est pas posée.
export function sansDoubles(spicae) {
  const premiere = new Map();
  for (const s of spicae) if (s.videoPartagee && !(premiere.get(s.idv)?.t <= s.t)) premiere.set(s.idv, s);
  return spicae.filter(s => !s.videoPartagee || premiere.get(s.idv) === s);
}

// Le lien court d'un partage dont on ne connaît pas encore le numéro, ou rien.
export function aResoudre(e) {
  if (!e.partage || e.idv) return undefined;
  const lien = lienTikTok(e.texte);
  return lien && !numeroDans(lien) ? lien : undefined;
}
