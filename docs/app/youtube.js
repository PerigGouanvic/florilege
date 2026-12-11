// YouTube : ce qu'une vidéo vaut, avant de la regarder (Perig, 11 déc. : « on se bat pour
// notre attention avec des titres qui interpellent mais ce n'est pas toujours à la
// hauteur ; une vidéo ne vaut souvent qu'une phrase ou deux »). On entoure son titre avec
// le lasso de la pastille ; d'ici viennent la vidéo (par son adresse, sinon en cherchant
// son titre), ses infos et sa transcription, que Flora interprète (flora.js) avant qu'on
// décide de la regarder.
//
// Rien ici ne parle au réseau : chercher(url, { corps, entetes }) → { statut, texte } est
// donné (chercher.js : l'application lit pour la page, qui n'en a pas le droit).
// Les adresses de YouTube sont celles de son application (l'API « innertube ») : elles
// peuvent changer sans prévenir ; tout ce qui les lit est ici, et la page se corrige
// sans réinstaller l'application.

const API = 'https://www.youtube.com/youtubei/v1/';
const CLIENT_WEB = { clientName: 'WEB', clientVersion: '2.20251201.01.00', hl: 'fr', gl: 'CA' };
// Les clients de l'application de YouTube qu'on essaie pour une vidéo, l'un après l'autre :
// tous ne donnent pas les sous-titres de toutes les vidéos (certaines pistes demandent un
// jeton qu'on n'a pas ; un client trop ancien est refusé). Le premier qui donne une
// transcription l'emporte ; la page de la vidéo vient en dernier.
const client = (nom, c, ua, n) => ({
  nom, client: { ...c, hl: 'fr', gl: 'CA' },
  entetes: { 'Content-Type': 'application/json', 'User-Agent': ua, 'X-YouTube-Client-Name': n, 'X-YouTube-Client-Version': c.clientVersion },
});
export const CLIENTS = [
  client('android', { clientName: 'ANDROID', clientVersion: '20.10.38', androidSdkVersion: 34, osName: 'Android', osVersion: '14' },
    'com.google.android.youtube/20.10.38 (Linux; U; Android 14) gzip', '3'),
  client('vr', { clientName: 'ANDROID_VR', clientVersion: '1.62.27', deviceMake: 'Oculus', deviceModel: 'Quest 3', androidSdkVersion: 32, osName: 'Android', osVersion: '12L' },
    'com.google.android.apps.youtube.vr.oculus/1.62.27 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip', '28'),
  client('ios', { clientName: 'IOS', clientVersion: '20.10.4', deviceMake: 'Apple', deviceModel: 'iPhone16,2', osName: 'iPhone', osVersion: '18.3.2.22D82' },
    'com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)', '5'),
  client('tv', { clientName: 'TVHTML5', clientVersion: '7.20250312.16.00' }, 'Mozilla/5.0 (ChromiumStylePlatform) Cobalt/Version', '7'),
];
export const urlVideo = id => 'https://www.youtube.com/watch?v=' + id;

// l'identifiant d'une vidéo dans une adresse (watch, shorts, live, embed, youtu.be)
export function idDe(texte) {
  const m = String(texte || '').match(/(?:youtube\.com\/(?:watch\?(?:[^#\s]*?&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})(?![\w-])/i);
  return m ? m[1] : null;
}
// un lasso dans YouTube (l'application, le site), ou autour d'une adresse de vidéo
export function estYouTube({ app = '', url = '', texte = '' } = {}) {
  return /youtube/i.test(app) || /(?:^|\/\/|\.)(?:youtube\.com|youtu\.be)(?:[/:?#]|$)/i.test(String(url)) || !!idDe(texte) || ressembleAYouTube(texte);
}
// un lasso court qui porte les marques d'une vidéo (des vues, et une date ou une durée) :
// dans un navigateur, l'application peut ne pas se nommer YouTube
export function ressembleAYouTube(texte) {
  const t = String(texte || '');
  return t.length <= 600 && /\d[\d\s,.]*\s*(?:k|m|md|g|mille|millions?)?\.?\s*(?:de\s+)?(?:vues|views)\b/i.test(t)
    && /\bil y a \d|\b\d+\s+\w+\s+ago\b|(?:^|\s)\d{1,2}:\d{2}(?::\d{2})?(?:\s|$)/im.test(t);
}

// Le titre, dans ce que le lasso a pris : sans la chaîne, les vues, la date, la durée,
// les boutons (« Lire la vidéo », « Plus d'options »…). Une ligne (ou une description
// « Titre - Chaîne - 1,2 k vues - il y a 3 jours - 12 minutes - lire la vidéo ») garde
// ce qui précède le premier morceau de bruit ; la première ligne qui reste est le titre.
const BRUIT = new RegExp([
  String.raw`^[\d\s,.]+\s*(?:k|m|md|g|mille|millions?|milliards?)?\.?\s*(?:de\s+)?(?:vues?|views?|visionnements?|abonnés|subscribers|commentaires?|comments?|j.aime|likes?)\b`,
  String.raw`\bil y a \d|\b\d+\s+\w+\s+ago\b|^(?:en direct|live|streamed\b.*|diffusé\b.*|premi[eè]re\b.*)$`,
  String.raw`^\d+(?:[:h]\d{2}){1,2}$|^\d+\s*(?:heures?|h|minutes?|min|secondes?|s)\b(?:[\s,et]+\d+\s*(?:heures?|minutes?|secondes?)\b)*`,
  String.raw`^(?:lire|lancer|play|action|menu|plus d.options|more actions?|partager|share|enregistrer|save|télécharger|download|remix|s.abonner|subscribe|vidéo suivante|next)\b`,
  String.raw`^(?:shorts?|#\w+)$`,
].join('|'), 'i');
export function nettoyer(texte) {
  const lignes = [];
  for (const brute of String(texte || '').split('\n')) {
    const parts = brute.replace(/\s+/g, ' ').trim().split(/\s+[-–—•·|]\s+/);
    const garde = [];
    for (const p of parts) { if (BRUIT.test(p.trim())) break; garde.push(p.trim()); }
    const l = garde.join(' - ').trim();
    if (l.length >= 3 && !/^https?:\/\//.test(l)) lignes.push(l);
  }
  const t = lignes.find(l => l.length >= 8) || lignes[0] || '';
  return t.length > 150 ? t.slice(0, 150).replace(/\s+\S*$/, '') : t;
}

// le texte d'un champ de YouTube : { simpleText }, { runs: [{ text }] }, { content }
export function texteDe(x) {
  if (x == null) return '';
  if (typeof x === 'string') return x;
  if (typeof x.simpleText === 'string') return x.simpleText;
  if (Array.isArray(x.runs)) return x.runs.map(r => r.text || '').join('');
  if (typeof x.content === 'string') return x.content;
  return '';
}

// ── chercher la vidéo par son titre ──
export function requeteRecherche(q) {
  return { url: API + 'search?prettyPrint=false', corps: JSON.stringify({ context: { client: CLIENT_WEB }, query: q }), entetes: { 'Content-Type': 'application/json' } };
}
// les vidéos d'une réponse de recherche (ou d'une page), dans l'ordre : tout objet qui a
// un videoId et un titre (videoRenderer, compactVideoRenderer, videoWithContextRenderer…)
export function resultatsRecherche(o) {
  const sortie = [], vus = new Set();
  const marcher = (x, prof) => {
    if (!x || typeof x !== 'object' || prof > 40) return;
    if (Array.isArray(x)) { for (const y of x) marcher(y, prof + 1); return; }
    if (typeof x.videoId === 'string' && /^[\w-]{11}$/.test(x.videoId) && (x.title || x.headline) && !vus.has(x.videoId)) {
      vus.add(x.videoId);
      sortie.push({
        id: x.videoId, titre: texteDe(x.title || x.headline), chaine: texteDe(x.ownerText || x.longBylineText || x.shortBylineText),
        duree: texteDe(x.lengthText), vues: texteDe(x.viewCountText || x.shortViewCountText), quand: texteDe(x.publishedTimeText),
      });
      return;
    }
    for (const k in x) marcher(x[k], prof + 1);
  };
  marcher(o, 0);
  return sortie.filter(r => r.titre);
}
const mots = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w.length >= 3);
// les mots communs, dans les deux sens (un titre court contenu dans un long lasso ne suffit pas)
export function ressemblance(titre, texte) {
  const a = new Set(mots(titre)), b = new Set(mots(texte));
  if (!a.size || !b.size) return 0;
  return 2 * [...a].filter(w => b.has(w)).length / (a.size + b.size);
}
// la vidéo dont le titre est celui du lasso (ou le lasso entier) ; null si aucune ne lui ressemble assez
export function meilleur(resultats, titre, texte = titre, seuil = 0.6) {
  let m = null, s = 0;
  for (const r of resultats.slice(0, 12)) {
    const x = Math.max(ressemblance(r.titre, titre), ressemblance(r.titre, texte));
    if (x > s) { s = x; m = r; }
  }
  return m && s >= seuil ? { ...m, ressemblance: s } : null;
}

// ── la vidéo : ses infos et ses pistes de sous-titres ──
export function requetePlayer(id, c = CLIENTS[0]) {
  return {
    url: API + 'player?prettyPrint=false',
    corps: JSON.stringify({ context: { client: c.client }, videoId: id, contentCheckOk: true, racyCheckOk: true }),
    entetes: c.entetes,
  };
}
// la réponse du lecteur (ou ytInitialPlayerResponse de la page) → { id, titre, chaine, … , pistes }
export function lirePlayer(o) {
  const d = o?.videoDetails;
  if (!d || !d.videoId) return null;
  const pistes = (o.captions?.playerCaptionsTracklistRenderer?.captionTracks || [])
    .filter(p => p && p.baseUrl)
    .map(p => ({ url: p.baseUrl, langue: p.languageCode || '', nom: texteDe(p.name), auto: p.kind === 'asr' }));
  const mf = o.microformat?.playerMicroformatRenderer || {};
  return {
    id: d.videoId, titre: d.title || texteDe(mf.title), chaine: d.author || texteDe(mf.ownerChannelName),
    secondes: Number(d.lengthSeconds) || 0, vues: Number(d.viewCount) || 0, description: d.shortDescription || texteDe(mf.description),
    direct: !!d.isLiveContent, publiee: mf.publishDate || '', etat: o.playabilityStatus?.status || 'OK', pistes,
  };
}
// dans la page d'une vidéo : ytInitialPlayerResponse
export function playerDansPage(html) {
  const s = String(html || '');
  const i = s.indexOf('ytInitialPlayerResponse');
  if (i < 0) return null;
  const a = s.indexOf('{', i);
  if (a < 0) return null;
  // l'objet, jusqu'à son accolade fermante (en sautant les chaînes)
  let prof = 0, dans = false, echap = false;
  for (let k = a; k < s.length; k++) {
    const c = s[k];
    if (dans) { if (echap) echap = false; else if (c === '\\') echap = true; else if (c === '"') dans = false; continue; }
    if (c === '"') dans = true;
    else if (c === '{') prof++;
    else if (c === '}' && --prof === 0) { try { return JSON.parse(s.slice(a, k + 1)); } catch (_) { return null; } }
  }
  return null;
}

// La piste : faite à la main en français ou en anglais, sinon l'automatique (la langue
// parlée), sinon n'importe laquelle.
export function choisirPiste(pistes = [], langues = ['fr', 'en']) {
  const base = p => p.langue.split('-')[0];
  for (const l of langues) { const p = pistes.find(x => !x.auto && base(x) === l); if (p) return p; }
  return pistes.find(x => x.auto) || pistes[0] || null;
}
// le format simple (<text start dur>) : sans le fmt demandé par le lecteur
export const urlTranscription = p => p.url.replace(/([?&])fmt=[^&]*&?/, '$1').replace(/[?&]$/, '');

const ENTITES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decoder = t => {
  let s = String(t), avant;
  do {   // parfois deux fois codé (&amp;#39;)
    avant = s;
    s = s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e) => e[0] === '#'
      ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10))
      : (ENTITES[e.toLowerCase()] ?? m));
  } while (s !== avant);
  return s;
};
// la transcription : [{ t (secondes), texte }], depuis le XML simple, srv3 ou json3
export function lireTranscription(brut) {
  const s = String(brut || '').trim();
  const segs = [];
  if (s.startsWith('{')) {
    try {
      for (const e of JSON.parse(s).events || []) {
        const t = (e.segs || []).map(x => x.utf8 || '').join('').replace(/\s+/g, ' ').trim();
        if (t) segs.push({ t: (e.tStartMs || 0) / 1000, texte: t });
      }
    } catch (_) { /* rien */ }
    return segs;
  }
  const re = /<text\b[^>]*?\bstart="([\d.]+)"[^>]*>([\s\S]*?)<\/text>|<p\b[^>]*?\bt="(\d+)"[^>]*>([\s\S]*?)<\/p>/g;
  for (let m; (m = re.exec(s));) {
    const t = m[1] !== undefined ? Number(m[1]) : Number(m[3]) / 1000;
    const texte = decoder(String(m[2] ?? m[4]).replace(/<[^>]+>/g, '')).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (texte) segs.push({ t, texte });
  }
  return segs;
}

export const minutage = sec => {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(s).padStart(2, '0');
};
export const dureeLisible = sec => !sec ? '' : sec < 60 ? `${sec} s` : sec < 3600 ? `${Math.round(sec / 60)} min` : `${Math.floor(sec / 3600)} h ${String(Math.round(sec % 3600 / 60)).padStart(2, '0')}`;
// la transcription en paragraphes d'une demi-minute, chacun avec son minutage
export function texteTranscription(segs, pas = 30) {
  const paras = [];
  for (const s of segs) {
    const der = paras[paras.length - 1];
    if (der && s.t - der.t < pas) der.texte += ' ' + s.texte;
    else paras.push({ t: s.t, texte: s.texte });
  }
  return paras.map(p => `[${minutage(p.t)}] ${p.texte}`).join('\n');
}
// au plus max caractères : le début, le milieu et la fin, quand c'est plus long
export function resserrer(texte, max = 48000) {
  if (texte.length <= max) return texte;
  const a = Math.floor(max * 0.42), b = Math.floor(max * 0.29), m = Math.floor(texte.length / 2 - b / 2);
  return texte.slice(0, a) + '\n[…]\n' + texte.slice(m, m + b) + '\n[…]\n' + texte.slice(texte.length - b);
}

// ce que Flora reçoit (comme la page qu'on regarde : flora-cerveau.js)
export function pourFlora({ video: v, piste, segments = [] }) {
  const infos = [v.chaine && 'Chaîne : ' + v.chaine, v.secondes && 'Durée : ' + dureeLisible(v.secondes),
    v.vues && 'Vues : ' + v.vues.toLocaleString('fr-CA'), v.publiee && 'Publiée le ' + v.publiee, v.direct && 'En direct'].filter(Boolean).join(' · ');
  return [`Vidéo YouTube : « ${v.titre} »`, infos, 'Adresse : ' + urlVideo(v.id),
    v.description ? 'Description :\n' + v.description.slice(0, 1500) : '',
    segments.length ? `Transcription (${piste?.auto ? 'automatique' : 'sous-titres'}${piste?.langue ? ', ' + piste.langue : ''}) :\n` + resserrer(texteTranscription(segments))
      : 'Pas de transcription : tu ne sais pas ce que dit cette vidéo. Ne le devine pas, ne le résume pas : seuls le titre et la description sont là.'].filter(Boolean).join('\n');
}
// ce qu'on demande à Flora : ce que la vidéo dit vraiment, puis s'il faut la regarder.
// Seulement avec une transcription : sans elle, Flora inventerait (Perig, 11 déc. : « un
// résumé fictif sur autre chose qui avait l'air vrai »).
export const consigne = titre => `Je n'ai pas encore regardé la vidéo YouTube « ${titre} » : sa transcription est jointe ci-dessous. `
  + 'Ne t\'appuie que sur cette transcription : n\'ajoute rien qu\'elle ne dise pas, et si elle ne correspond pas au titre, dis-le. '
  + 'Dis-moi d\'abord, en une ou deux phrases, ce qu\'elle dit vraiment (pas ce que promet son titre). '
  + 'Puis, en une ligne : tient-elle la promesse de son titre ? Vaut-elle d\'être regardée, et par qui ? '
  + 'S\'il y a un moment qui vaut le détour, donne son minutage. Court, en français, sans formule d\'introduction.';

// Du lasso à la vidéo lue : { video, piste, segments, trouvee?, essais } ou { erreur, … }.
// erreur : 'titre' (rien à chercher), 'pont' (application trop ancienne), 'reseau',
// 'introuvable' (aucun titre ne ressemble au lasso ; proches), 'video' (illisible).
// essais : ce qui a été tenté pour la transcription, en mots courts (montré sans elle).
export async function regarder({ texte = '', url = '' } = {}, chercher) {
  const json = t => { try { return JSON.parse(t); } catch (_) { return null; } };
  let id = idDe(url) || idDe(texte), trouvee = null;
  if (!id) {
    const titre = nettoyer(texte);
    if (!titre) return { erreur: 'titre' };
    const q = requeteRecherche(titre);
    const r = await chercher(q.url, q);
    if (r.sansPont) return { erreur: 'pont' };
    if (r.statut !== 200) return { erreur: 'reseau', statut: r.statut };
    const res = resultatsRecherche(json(r.texte));
    trouvee = meilleur(res, titre, texte);
    if (!trouvee) return { erreur: 'introuvable', titre, proches: res.slice(0, 3) };
    id = trouvee.id;
  }
  const essais = [];
  let video = null, piste = null, segments = [], statut = 0, repondu = false;
  // les sous-titres d'une réponse du lecteur : true s'ils se lisent
  const sousTitres = async (v, nom, ua) => {
    const p = choisirPiste(v.pistes);
    if (!p) { essais.push(`${nom} : ${v.etat !== 'OK' ? v.etat + ', ' : ''}pas de piste`); return false; }
    const t = await chercher(urlTranscription(p), ua ? { entetes: { 'User-Agent': ua } } : {});
    const s = t.statut === 200 ? lireTranscription(t.texte) : [];
    if (s.length) { piste = p; segments = s; return true; }
    const n = v.pistes.length;
    essais.push(`${nom} : ${n} piste${n > 1 ? 's' : ''}, ${t.statut !== 200 ? 'réponse ' + t.statut : t.texte ? 'illisible' : 'vide'}${/[?&]exp=xpe/.test(p.url) ? ' (jeton)' : ''}`);
    return false;
  };
  for (const c of CLIENTS) {
    const q = requetePlayer(id, c);
    const r = await chercher(q.url, q);
    if (r.sansPont) return { erreur: 'pont' };
    statut = r.statut; repondu ||= r.statut === 200;
    const o = r.statut === 200 ? json(r.texte) : null;
    const v = lirePlayer(o);
    if (!v || !v.titre) { essais.push(`${c.nom} : ${r.statut !== 200 ? 'réponse ' + r.statut : o?.playabilityStatus?.status || 'illisible'}`); continue; }
    if (!video) video = v;
    if (await sousTitres(v, c.nom, c.entetes['User-Agent'])) break;
  }
  if (!segments.length) {   // la page de la vidéo : ses infos si aucun client n'en a donné, ses pistes
    const p = await chercher(urlVideo(id) + '&hl=fr');
    const v = p.statut === 200 ? lirePlayer(playerDansPage(p.texte)) : null;
    if (v?.titre) { if (!video) video = v; await sousTitres(v, 'page'); }
    else essais.push(`page : ${p.statut !== 200 ? 'réponse ' + p.statut : 'sans lecteur'}`);
  }
  if (!video) return { erreur: !repondu && statut !== 200 ? 'reseau' : 'video', statut, id, trouvee, essais };
  return { video, piste: segments.length ? piste : null, segments, trouvee, essais };
}
