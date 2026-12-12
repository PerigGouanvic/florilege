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
// Gardé dans le téléphone (CLE_LEGENDES) : { numéro: { legende, auteur, source, quand } }
// ou { vide: true, statut, quand } si rien n'a été trouvé.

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

// Le verso de machine d'une légende (comme ceux du dépôt : description, auteur), et son
// texte pour le sens : l'auteur compte (Perig : les mêmes auteurs font des zones cohérentes).
export const enVerso = l => (l && !l.vide && l.legende ? { description: l.legende, auteur: l.auteur || '', legende: true } : null);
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
export function aDemander(l, maintenant = Date.now()) {
  if (!l) return true;
  return !!l.vide && maintenant - (l.quand || 0) > REESSAI_VIDE;
}
