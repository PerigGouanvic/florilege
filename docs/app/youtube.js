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
const VERSION_ANDROID = '20.10.38';
const CLIENT_ANDROID = { clientName: 'ANDROID', clientVersion: VERSION_ANDROID, androidSdkVersion: 34, hl: 'fr', gl: 'CA' };
const CLIENT_WEB = { clientName: 'WEB', clientVersion: '2.20251201.01.00', hl: 'fr', gl: 'CA' };
const ENTETES_ANDROID = {
  'Content-Type': 'application/json', 'User-Agent': `com.google.android.youtube/${VERSION_ANDROID} (Linux; U; Android 14) gzip`,
  'X-YouTube-Client-Name': '3', 'X-YouTube-Client-Version': VERSION_ANDROID,
};
export const urlVideo = id => 'https://www.youtube.com/watch?v=' + id;

// l'identifiant d'une vidéo dans une adresse (watch, shorts, live, embed, youtu.be)
export function idDe(texte) {
  const m = String(texte || '').match(/(?:youtube\.com\/(?:watch\?(?:[^#\s]*?&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})(?![\w-])/i);
  return m ? m[1] : null;
}
// un lasso dans YouTube (l'application, le site), ou autour d'une adresse de vidéo
export function estYouTube({ app = '', url = '', texte = '' } = {}) {
  return /youtube/i.test(app) || /(?:^|\/\/|\.)(?:youtube\.com|youtu\.be)(?:[/:?#]|$)/i.test(String(url)) || !!idDe(texte);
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
// la part des mots du titre trouvé qui sont dans ce que le lasso a pris
export function ressemblance(titre, texte) {
  const a = mots(titre), b = new Set(mots(texte));
  if (!a.length) return 0;
  return a.filter(w => b.has(w)).length / a.length;
}
// la vidéo dont le titre est dans le lasso ; null si aucune ne lui ressemble assez
export function meilleur(resultats, texte, seuil = 0.6) {
  let m = null, s = 0;
  for (const r of resultats.slice(0, 12)) { const x = ressemblance(r.titre, texte); if (x > s) { s = x; m = r; } }
  return m && s >= seuil ? { ...m, ressemblance: s } : null;
}

// ── la vidéo : ses infos et ses pistes de sous-titres ──
export function requetePlayer(id, cle = '') {
  return {
    url: API + 'player?prettyPrint=false' + (cle ? '&key=' + encodeURIComponent(cle) : ''),
    corps: JSON.stringify({ context: { client: CLIENT_ANDROID }, videoId: id, contentCheckOk: true, racyCheckOk: true }),
    entetes: ENTETES_ANDROID,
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
    direct: !!d.isLiveContent, publiee: mf.publishDate || '', jouable: (o.playabilityStatus?.status || 'OK') === 'OK', pistes,
  };
}
// dans la page d'une vidéo : la clé de l'API, et ytInitialPlayerResponse
export function cleDansPage(html) {
  const m = String(html || '').match(/"INNERTUBE_API_KEY":\s*"([\w-]+)"/);
  return m ? m[1] : '';
}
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
      : 'Pas de transcription : seulement le titre et la description.'].filter(Boolean).join('\n');
}
// ce qu'on demande à Flora : ce que la vidéo dit vraiment, puis s'il faut la regarder
export const CONSIGNE = "Je n'ai pas encore regardé cette vidéo YouTube : tu as son titre, ses infos et sa transcription sous les yeux. "
  + 'Dis-moi d\'abord, en une ou deux phrases, ce qu\'elle dit vraiment (pas ce que promet son titre). '
  + 'Puis, en une ligne : tient-elle la promesse de son titre ? Vaut-elle d\'être regardée, et par qui ? '
  + 'S\'il y a un moment qui vaut le détour, donne son minutage. Court, en français, sans formule d\'introduction.';

// Du lasso à la vidéo lue : { video, piste, segments, trouvee? } ou { erreur, … }.
// erreur : 'titre' (rien à chercher), 'pont' (application trop ancienne), 'reseau',
// 'introuvable' (aucun titre ne ressemble au lasso ; proches), 'video' (illisible).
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
    trouvee = meilleur(res, texte);
    if (!trouvee) return { erreur: 'introuvable', titre, proches: res.slice(0, 3) };
    id = trouvee.id;
  }
  const q = requetePlayer(id);
  const r = await chercher(q.url, q);
  if (r.sansPont) return { erreur: 'pont' };
  let video = r.statut === 200 ? lirePlayer(json(r.texte)) : null;
  let page = null;
  const lirePage = async () => {
    if (page) return page;
    const p = await chercher(urlVideo(id) + '&hl=fr');
    page = p.statut === 200 ? p.texte : '';
    return page;
  };
  if (!video || !video.titre) {   // repli : la page de la vidéo
    const h = await lirePage();
    video = lirePlayer(playerDansPage(h));
    if (!video && cleDansPage(h)) {
      const q2 = requetePlayer(id, cleDansPage(h));
      const r2 = await chercher(q2.url, q2);
      video = r2.statut === 200 ? lirePlayer(json(r2.texte)) : null;
    }
  }
  if (!video || !video.titre) return { erreur: r.statut && r.statut !== 200 ? 'reseau' : 'video', id, trouvee };
  let piste = choisirPiste(video.pistes), segments = [];
  if (piste) {
    const t = await chercher(urlTranscription(piste));
    if (t.statut === 200) segments = lireTranscription(t.texte);
  }
  if (!segments.length && video.pistes.length) {   // les pistes de la page, si celles du lecteur ne répondent pas
    const autre = choisirPiste(lirePlayer(playerDansPage(await lirePage()))?.pistes || []);
    if (autre && autre.url !== piste?.url) {
      const t = await chercher(urlTranscription(autre));
      if (t.statut === 200) { segments = lireTranscription(t.texte); if (segments.length) piste = autre; }
    }
  }
  return { video, piste: segments.length ? piste : null, segments, trouvee };
}
