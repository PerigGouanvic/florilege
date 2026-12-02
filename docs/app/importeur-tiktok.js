// Importeur de l'export TikTok (format JSON, seul ou dans son archive .zip).
//
// À quoi il sert : transformer l'export qu'on demande à TikTok en une liste
// de spicae, une par vidéo, chacune avec sa date et son lien. Le même
// importeur lit le faux export de l'épreuve de charge et le vrai.
//
// Forme du vrai export (vérifiée le 30 nov. 2026) : un seul fichier
// user_data_tiktok.json, compressé dans une archive .zip. Trois listes nous
// servent, chacune un geste de l'usager :
//   - ❤️ aimée : Likes and Favorites → Like List → ItemFavoriteList
//     (clés "date"/"link" ; TikTok n'en garde que les 6000 dernières) ;
//   - ⭐ favori : Likes and Favorites → Favorite Videos → FavoriteVideoList
//     (clés "Date"/"Link" ; remonte plus loin, jusqu'en 2022 chez Perig) ;
//   - 🔁 repartagée : Your Activity → Reposts → RepostList ("Date"/"Link").
// Le faux export range les ❤️ sous Activity → Like List : on le lit aussi.
//
// Les dates n'indiquent pas de fuseau : ce sont des heures UTC (vérifié par
// Perig sur ses ❤️ de la nuit du 28 au 29 nov. 2026).
//
// Une même vidéo peut être aimée, mise en favori et repartagée : elle ne
// devient qu'une spica, posée à la date du premier geste, qui garde la liste
// de ses gestes. Tout ce que l'export contient est importé : on coupe à
// l'affichage, jamais à l'import.

function premiere(obj, cles) {
  if (!obj || typeof obj !== 'object') return undefined;
  for (const c of cles) if (obj[c] !== undefined) return obj[c];
  return undefined;
}

// "2024-07-08 21:14:03" : heure UTC.
export function lireDate(texte) {
  if (typeof texte !== 'string') return NaN;
  const m = texte.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);
  if (!m) return Date.parse(texte);
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
}

const chemin = (obj, ...etapes) => etapes.reduce((o, cles) => premiere(o, cles), obj);
const liste = v => (Array.isArray(v) ? v : []);

export const GESTES = {
  aimee: { signe: '❤️', nom: 'aimée' },
  favori: { signe: '⭐', nom: 'favori' },
  repost: { signe: '🔁', nom: 'repartagée' },
  // pas dans l'export : partagée vers Florilège depuis TikTok, sur le moment
  partagee: { signe: '↪', nom: 'partagée vers Florilège' },
};

// Les listes de l'export, par geste.
export function listesDeLExport(export_) {
  const lf = premiere(export_, ['Likes and Favorites']);
  const act = premiere(export_, ['Your Activity', 'Activity', 'activity']);
  const aimees = liste(chemin(lf, ['Like List'], ['ItemFavoriteList']));
  return {
    aimee: aimees.length ? aimees : liste(chemin(act, ['Like List', 'Likes', 'like_list'], ['ItemFavoriteList', 'itemFavoriteList', 'items'])),
    favori: liste(chemin(lf, ['Favorite Videos'], ['FavoriteVideoList'])),
    repost: liste(chemin(act, ['Reposts'], ['RepostList'])),
  };
}
export const listeDesAimees = export_ => listesDeLExport(export_).aimee;

// Rend { spicae, ignorees, compte } ; chaque spica :
// { lien, t, tPlantation, fundus, tiktok: true, gestes: ['aimee', …] }.
// `dejaLa` : ensemble des liens déjà présents (réimport, partage direct).
export function importerExportTikTok(export_, { tPlantation = Date.now(), dejaLa = new Set() } = {}) {
  const parLien = new Map();
  const compte = { aimee: 0, favori: 0, repost: 0 };
  let ignorees = 0;
  for (const [geste, entrees] of Object.entries(listesDeLExport(export_))) {
    for (const e of entrees) {
      const lien = premiere(e, ['link', 'Link', 'VideoLink', 'video_link']);
      const t = lireDate(premiere(e, ['date', 'Date']));
      if (typeof lien !== 'string' || !Number.isFinite(t) || dejaLa.has(lien)) { ignorees++; continue; }
      const s = parLien.get(lien);
      if (!s) {
        parLien.set(lien, { lien, t, tPlantation, fundus: true, tiktok: true, gestes: [geste] });
        compte[geste]++;
      } else if (!s.gestes.includes(geste)) {
        s.gestes.push(geste);
        s.t = Math.min(s.t, t);
        compte[geste]++;
      } else ignorees++;   // le même geste deux fois sur la même vidéo
    }
  }
  return { spicae: [...parLien.values()], ignorees, compte };
}

// ─── Lire le fichier choisi : .json, ou .zip qui contient le .json ───────
// Pas de bibliothèque : l'archive de TikTok ne contient qu'un fichier,
// compressé de la manière ordinaire (deflate), que le navigateur sait
// décompresser lui-même (DecompressionStream).
async function decompresser(octets) {
  const flux = new Blob([octets]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(flux).arrayBuffer());
}

export async function extraireDuZip(octets, accepter = nom => /\.json$/i.test(nom)) {
  const dv = new DataView(octets.buffer, octets.byteOffset, octets.byteLength);
  // fin du répertoire central : signature 0x06054b50, dans les derniers 64 Ko
  let fin = -1;
  for (let o = octets.length - 22; o >= Math.max(0, octets.length - 65557); o--)
    if (dv.getUint32(o, true) === 0x06054b50) { fin = o; break; }
  if (fin < 0) throw new Error('archive .zip illisible');
  const n = dv.getUint16(fin + 10, true);
  let o = dv.getUint32(fin + 16, true);
  for (let k = 0; k < n; k++) {
    if (dv.getUint32(o, true) !== 0x02014b50) break;
    const methode = dv.getUint16(o + 10, true);
    const taille = dv.getUint32(o + 20, true);
    const lNom = dv.getUint16(o + 28, true), lExtra = dv.getUint16(o + 30, true), lCom = dv.getUint16(o + 32, true);
    const local = dv.getUint32(o + 42, true);
    const nom = new TextDecoder().decode(octets.subarray(o + 46, o + 46 + lNom));
    o += 46 + lNom + lExtra + lCom;
    if (!accepter(nom)) continue;
    const debut = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
    const donnees = octets.subarray(debut, debut + taille);
    if (methode === 0) return { nom, octets: donnees };
    if (methode === 8) return { nom, octets: await decompresser(donnees) };
    throw new Error(`méthode de compression ${methode} inconnue`);
  }
  throw new Error("pas de fichier .json dans l'archive");
}

// `fichier` : un File (ou Blob) choisi par l'usager. Rend l'objet JSON.
export async function lireFichierExport(fichier) {
  let octets = new Uint8Array(await fichier.arrayBuffer());
  if (octets[0] === 0x50 && octets[1] === 0x4b) octets = (await extraireDuZip(octets)).octets;   // "PK"
  return JSON.parse(new TextDecoder().decode(octets));
}

// ─── oEmbed : quelques demandes, pour savoir quelle forme de lien rend une vignette ─
// Les liens de l'export (tiktokv.com/share/video/N/) ne sont pas acceptés tels
// quels. On essaie plusieurs formes, sur trois vidéos (une vidéo retirée ou
// privée ne rend rien), et on rapporte ce que chaque réponse contient.
export function formesDuLien(lien) {
  const m = lien.match(/\/video\/(\d+)/);
  if (!m) return { export: lien };
  return {
    export: lien,
    '@/video': `https://www.tiktok.com/@/video/${m[1]}`,
    '/video': `https://www.tiktok.com/video/${m[1]}`,
    'm.tiktok': `https://m.tiktok.com/v/${m[1]}.html`,
  };
}
export async function sonderOEmbed(liens) {
  const resultats = [];
  for (const lien of liens) {
    const ligne = [];
    for (const [nom, forme] of Object.entries(formesDuLien(lien))) {
      try {
        const r = await fetch('https://www.tiktok.com/oembed?url=' + encodeURIComponent(forme));
        if (!r.ok) { ligne.push(`${nom} HTTP ${r.status}`); continue; }
        const j = await r.json();
        const cles = Object.keys(j).filter(k => j[k] !== '' && j[k] != null);
        ligne.push(`${nom} ok${j.thumbnail_url ? ' AVEC VIGNETTE' : ''} (${cles.join(', ')})`);
      } catch (e) {
        ligne.push(`${nom} bloqué`);
      }
    }
    resultats.push(ligne.join(' · '));
  }
  return { ok: resultats.some(l => l.includes(' ok')), lignes: resultats };
}
