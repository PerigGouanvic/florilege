// Importeur de l'export TikTok (format JSON).
//
// À quoi il sert : transformer l'export qu'on demande à TikTok en une liste
// de spicae, une par vidéo aimée, chacune avec sa date et son lien. Le même
// importeur lit le faux export de l'épreuve de charge et lira le vrai.
//
// Chemin des vidéos aimées : Activity → Like List → ItemFavoriteList.
// Les exports connus écrivent tantôt "date"/"link", tantôt "Date"/"Link"
// ou "VideoLink" : l'importeur accepte toutes ces formes. Le nom exact des
// clés est à vérifier sur l'export réel.
//
// Tout ce que l'export contient est importé : on coupe à l'affichage,
// jamais à l'import. Une vidéo déjà présente (même lien) n'est pas reposée.

function premiere(obj, cles) {
  if (!obj || typeof obj !== 'object') return undefined;
  for (const c of cles) if (obj[c] !== undefined) return obj[c];
  return undefined;
}

// "2024-07-08 21:14:03" : l'export ne dit pas le fuseau, on lit en UTC.
export function lireDate(texte) {
  if (typeof texte !== 'string') return NaN;
  const m = texte.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);
  if (!m) return Date.parse(texte);
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
}

export function listeDesAimees(export_) {
  const activite = premiere(export_, ['Activity', 'Your Activity', 'activity']);
  const likes = premiere(activite, ['Like List', 'Likes', 'like_list']);
  const liste = premiere(likes, ['ItemFavoriteList', 'itemFavoriteList', 'items']);
  return Array.isArray(liste) ? liste : [];
}

// Rend { spicae, ignorees } ; chaque spica : { lien, t, tPlantation, fundus }.
// `dejaLa` : ensemble des liens déjà présents (réimport, partage direct).
export function importerExportTikTok(export_, { tPlantation = Date.now(), dejaLa = new Set() } = {}) {
  const vus = new Set(dejaLa);
  const spicae = [];
  let ignorees = 0;
  for (const e of listeDesAimees(export_)) {
    const lien = premiere(e, ['link', 'Link', 'VideoLink', 'video_link']);
    const t = lireDate(premiere(e, ['date', 'Date']));
    if (typeof lien !== 'string' || !Number.isFinite(t) || vus.has(lien)) {
      ignorees++;
      continue;
    }
    vus.add(lien);
    spicae.push({ lien, t, tPlantation, fundus: true });
  }
  return { spicae, ignorees };
}
