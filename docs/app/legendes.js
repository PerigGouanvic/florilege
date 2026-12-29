// Les légendes des vidéos TikTok partagées (Perig, 12 déc. 2026, en lisant le passé
// récent : « Ces TikToks sont-ils pris en compte ? Je ne le vois pas. C'est là
// l'essentiel. »). Une vidéo partagée n'arrive qu'avec un lien : son numéro et son
// auteur, sans un mot de ce qu'elle dit. Son verso de machine venait d'un dépôt à
// part, pour l'export seulement ; sans texte, elle n'a pas de sens (pas de vecteur).
//
// On demande sa légende (ce que l'auteur a écrit sous la vidéo) : d'abord à la porte
// publique d'intégration de TikTok (oEmbed, que la page peut lire elle-même), qui en
// novembre ne la donnait plus ; sinon, l'application lit la page de la vidéo pour nous
// (Apercu.java, comme l'aperçu d'un lien), dont la description dit l'auteur et la
// légende. Une vidéo à la fois, lentement. Rien n'est envoyé ailleurs.
//
// Depuis le 29 déc. : la page lue telle quelle (Chercheur.java, chercher.js), avec son script. TikTok ne met la
// légende que là ; l'aperçu d'un lien ôte les scripts et ne la trouvait donc jamais. Le même script donne l'auteur,
// l'image de la vidéo et les sous-titres (les paroles). Vérifié sur 26 vraies pages, lues comme un téléphone.
//
// Gardé dans le téléphone (CLE_LEGENDES) : { numéro: { legende, auteur, paroles?, image?, source, quand, lu } }
// ou { vide: true, statut, quand, lu } si rien n'a été trouvé. lu : la façon de lire (LU), pour relire une fois ce
// qu'une ancienne façon avait manqué.

import { metas, decoder } from './apercus.js?v=1';

export const CLE_LEGENDES = 'florilege-legendes-tiktok-v1';
export const REESSAI_VIDE = 7 * 864e5;   // une vidéo sans légende trouvée : redemandée une semaine plus tard
const LONGUEUR = 800;

export const adresseVideo = (id, auteur = '') => `https://www.tiktok.com/@${String(auteur || '').replace(/^@/, '')}/video/${id}`;
export const adresseOembed = (id, auteur = '') => 'https://www.tiktok.com/oembed?url=' + encodeURIComponent(adresseVideo(id, auteur));

const ligne = t => decoder(String(t || '')).replace(/\s+/g, ' ').trim();
const couper = t => (t.length > LONGUEUR ? t.slice(0, LONGUEUR - 1).replace(/\s+\S*$/, '') + '…' : t);
const auteurDe = t => (String(t || '').match(/@([\w.]{2,})/) || [])[1] || '';
// ce que TikTok met quand il ne dit rien de la vidéo
const GENERIQUE = /^(tiktok|tiktok\s*[-–|·]\s*make your day|make your day|tiktok\s*[-–|·]\s*.*(log ?in|connexion|se connecter).*|(log ?in|sign ?in|connexion|se connecter|s'inscrire|sign up)( (to|à|sur) tiktok)?)$/i;

// La réponse d'oEmbed (JSON) → { legende, auteur } ou null. Le titre est la légende ;
// sans titre, le code à intégrer peut la porter (<blockquote …><section> @auteur la
// légende #mots ♬ son </section>) ; en novembre, il n'y avait plus qu'un lecteur.
export function depuisOembed(j) {
  if (!j || typeof j !== 'object') return null;
  const auteur = String(j.author_unique_id || '') || auteurDe(j.author_url) || '';
  let legende = ligne(j.title);
  if (!legende || GENERIQUE.test(legende)) legende = legendeDuCode(j.html);
  if (!legende || GENERIQUE.test(legende)) return null;
  return { legende: couper(legende), auteur };
}
function legendeDuCode(html) {
  const sec = /<section[^>]*>([\s\S]*?)<\/section>/i.exec(String(html || ''));
  if (!sec) return '';
  return ligne(sec[1].replace(/<a\b[^>]*>\s*(?:@|♬)[\s\S]*?<\/a>/gi, ' ').replace(/<[^>]*>/g, ' '));
}

// La légende dans la description de la page, en anglais ou en français :
//   « 1.2M Likes, 30 Comments. TikTok video from Nom (@pseudo): "la légende #mots". son. »
//   « 1,2 M J'aime, 30 commentaires. Vidéo TikTok de Nom (@pseudo) : « la légende ». son. »
const FERME = { '"': '"', '«': '»', '“': '”', '„': '“', "'": "'" };
export function legendeDeDescription(d) {
  const t = ligne(d);
  const m = /\(@([\w.]+)\)\s*:?\s*/.exec(t);
  if (!m) return null;
  const auteur = m[1];
  let reste = t.slice(m.index + m[0].length);
  const q = reste[0];
  let legende;
  if (FERME[q]) {
    const fin = reste.lastIndexOf(FERME[q]);
    legende = fin > 0 ? reste.slice(1, fin) : reste.slice(1);
  } else legende = reste.replace(/\.\s*[^.]*$/, '');   // sans guillemets : jusqu'à la dernière phrase (le son)
  legende = legende.replace(/^\s*[«“"]\s*|\s*[»”"]\s*$/g, '').trim();
  return { legende, auteur };
}

// Ce que l'application a lu de la page de la vidéo ({ statut, url, html }) → { legende, auteur } ou null.
export function depuisPage(rep) {
  if (!rep || !rep.statut || rep.statut >= 400 || !rep.html) return null;
  const html = String(rep.html);
  const m = metas(html);
  const auteurUrl = auteurDe(rep.url);
  for (const d of [m.description, m['og:description'], m['twitter:description']]) {
    const l = d && legendeDeDescription(d);
    if (l && l.legende) return { legende: couper(l.legende), auteur: l.auteur || auteurUrl };
  }
  // sinon le titre : souvent la légende elle-même (« la légende | TikTok »)
  const titre = ligne(m['og:title'] || m['twitter:title'] || (/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html) || [])[1] || '')
    .replace(/\s*[|–-]\s*TikTok\s*$/i, '').trim();
  if (titre && !GENERIQUE.test(titre) && !/^TikTok\s*·/i.test(titre)) return { legende: couper(titre), auteur: auteurUrl };
  return null;
}

// ── La page telle quelle ──
export const LU = 2;
const PAROLES = 1200;   // ce qui se compare (vecteurs-elements.js) ; gardé dans le téléphone pour chaque vidéo
// Le script de la page → { legende, auteur, image, piste } ; { retiree: true } si TikTok dit que la vidéo n'est
// plus là ou se refuse ; null si la page n'a pas son script (un refus, une page de connexion).
export function depuisScript(html, id) {
  const m = /<script[^>]*id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/.exec(String(html || ''));
  if (!m) return null;
  let d;
  try { d = JSON.parse(m[1])?.__DEFAULT_SCOPE__; } catch (_) { return null; }
  const details = [d?.['webapp.video-detail'], d?.['webapp.reflow.video.detail']].filter(Boolean);
  const v = details.map(x => x.itemInfo?.itemStruct).find(x => x && (!id || String(x.id) === String(id)));
  if (!v) return details.some(x => x.statusCode) ? { retiree: true, statut: details.find(x => x.statusCode).statusCode } : null;
  const photo = v.imagePost?.images?.[0]?.imageURL?.urlList?.[0] || '';
  return { legende: couper(String(v.desc || '').replace(/\s+/g, ' ').trim()), auteur: String(v.author?.uniqueId || ''),
    image: [photo, v.video?.originCover, v.video?.cover].find(u => /^https:\/\//.test(u || '')) || '', piste: choisirPiste(v.video?.subtitleInfos) };
}
// Les paroles : ce qui a été entendu ou écrit par l'auteur, plutôt qu'une traduction automatique (MT)
export function choisirPiste(l) {
  const p = (Array.isArray(l) ? l : []).filter(x => /^https:\/\//.test(x?.Url || '') && /vtt/i.test(x.Format || ''));
  return (p.find(x => x.Source !== 'MT') || p[0])?.Url || '';
}
export function enParoles(vtt) {
  if (!/^\uFEFF?WEBVTT/.test(String(vtt || ''))) return '';
  const l = [];
  for (const x of String(vtt).split(/\r?\n/).slice(1)) {
    const t = x.replace(/<[^>]+>/g, '').trim();
    if (t && !/-->/.test(t) && !/^\d+$/.test(t) && !/^(?:NOTE|Kind:|Language:)/.test(t) && t !== l.at(-1)) l.push(t);
  }
  const t = decoder(l.join(' ')).replace(/\s+/g, ' ').trim();
  return t.length > PAROLES ? t.slice(0, PAROLES).replace(/\s+\S*$/, '') + '…' : t;
}
// Une page est venue, mais sans la vidéo : ce qu'elle était, en une ligne (Perig le voit sur son téléphone, sans console).
export function raisonDe({ statut, texte = '', url = '' } = {}) {
  const t = String(texte), m = /<script[^>]*id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/.exec(t);
  const titre = ligne((/<title[^>]*>([\s\S]*?)<\/title>/i.exec(t) || [])[1] || '').slice(0, 60);
  let donnees = 'sans données';
  if (m) try {
    const d = JSON.parse(m[1])?.__DEFAULT_SCOPE__ || {}, v = Object.keys(d).filter(k => /detail/.test(k));
    donnees = v.length ? `données ${v.join(', ')} : ${v.some(k => d[k]?.itemInfo?.itemStruct) ? 'autre vidéo' : 'vidéo absente'}` : `données ${Object.keys(d).slice(0, 4).join(', ') || 'vides'}`;
  } catch (_) { donnees = 'données illisibles'; }
  let chemin = ''; try { chemin = new URL(url).pathname.replace(/\d{6,}/g, 'N').replace(/@[^/]*/, '@').slice(0, 40); } catch (_) { /* sans adresse */ }
  return `page sans la vidéo (réponse ${statut}, ${t.length} caractères, « ${titre || 'sans titre'} », ${donnees}${chemin ? `, ${chemin}` : ''})`;
}
// chercher(url) → { statut, texte } ; garderImage(url) → son nom dans le téléphone, ou ''
// → { l } (à garder) ou { statut } (rien : 0 hors ligne ou refus, à redemander plus tard)
export async function lireVideo(id, auteur, { chercher, garderImage = async () => '' }) {
  const r = await chercher(adresseVideo(id, auteur));
  if (!(r?.statut > 0) || r.statut >= 400 && r.statut !== 404) return { statut: 0, refus: r?.statut > 0, raison: r?.statut > 0 ? `réponse ${r.statut}` : r?.delai ? 'aucune réponse en 45 secondes' : r?.statut === -1 ? 'adresse refusée' : 'aucune réponse' };
  const d = r.statut === 404 ? { retiree: true, statut: 404 } : depuisScript(r.texte, id);
  if (!d) return { statut: 0, refus: true, raison: raisonDe(r) };
  if (d.retiree) return { l: { vide: true, statut: d.statut, lu: LU }, raison: `vidéo retirée ou restreinte (${d.statut})` };
  const [vtt, image] = await Promise.all([d.piste ? chercher(d.piste).catch(() => null) : null, d.image ? garderImage(d.image).catch(() => '') : '']);
  const paroles = vtt?.statut === 200 ? enParoles(vtt.texte) : '';
  const l = { legende: d.legende, auteur: d.auteur, ...(paroles ? { paroles } : {}), ...(image ? { image } : {}), source: 'script', lu: LU };
  return { l: d.legende || paroles ? l : { ...l, vide: true, statut: 200 } };
}

// Le verso de machine d'une légende (comme ceux du dépôt : description, auteur), et son
// texte pour le sens : l'auteur compte (Perig : les mêmes auteurs font des zones cohérentes).
export const enVerso = l => (l && !l.vide && (l.legende || l.paroles) ? { description: l.legende || '', auteur: l.auteur || '', ...(l.paroles ? { texte: l.paroles } : {}), legende: true } : null);
export const texteLegende = l => (l && !l.vide && l.legende ? (l.auteur ? `@${l.auteur} : ` : '') + l.legende : '');

export function lireLegendes(stockage = globalThis.localStorage) {
  try { return JSON.parse(stockage.getItem(CLE_LEGENDES)) || {}; } catch (_) { return {}; }
}
export function garderLegende(id, l, stockage = globalThis.localStorage) {
  const tout = lireLegendes(stockage);
  tout[id] = { ...l, quand: Date.now() };
  try { stockage.setItem(CLE_LEGENDES, JSON.stringify(tout)); return true; } catch (_) { return false; }
}
// À demander : pas de légende, ou une recherche vide d'il y a plus d'une semaine.
export function aDemander(l, maintenant = Date.now(), lu = 0) {
  if (!l || (l.lu || 0) < lu) return true;
  return !!l.vide && maintenant - (l.quand || 0) > REESSAI_VIDE;
}
