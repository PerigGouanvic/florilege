// Les sessions tenues ailleurs : les conversations qu'on mène avec Claude,
// ChatGPT, Kagi… dans un navigateur ou dans leur application, chacune chez
// elle, avec l'abonnement de la personne (pas d'API). Florilège ne lit pas
// leurs pages (les fournisseurs l'interdisent ; essai du 28 nov.) ; il note
// seulement, comme l'historique d'un navigateur, l'adresse et le titre de
// l'onglet d'IA où l'on passe (Liseuse.java, par l'accessibilité), et il
// écoute les notifications des applications d'IA (Veilleur.java), avec la
// permission de la personne. Depuis le 12 déc. (Perig, choix 4b), l'application garde aussi
// une photo de la page telle qu'on l'a quittée (Liseuse.photoDeSession), dans le téléphone :
// une image en haut de la carte, rien de lu. Dans une application d'IA, il note le titre de la
// conversation affiché en haut de l'écran (Perig, 10 déc., choix 4a) : elle n'a
// pas d'adresse, sa clé est son titre. Chaque session devient une carte à
// l'heure de la dernière visite : tant qu'on y revient, elle descend avec le
// présent ; on la touche pour la rouvrir chez elle, dans le navigateur où on
// l'a vue (l'application d'IA attraperait le lien, peut-être sur un autre
// compte ; choix 3), ou dans son application (Perig, 10 déc., choix 5a).

const CLE = 'florilege-sessions-v1';   // { sessions: { cle: session }, ecartees: [], notifs: [], sansId: [] }
const MINUTE = 6e4;
export const ECART = 10 * MINUTE;      // deux passages plus proches : une seule visite
const MAX_VISITES = 300, MAX_NOTIFS = 100, MAX_SANS_ID = 20;

// ─── Les services, reconnus à leur adresse ───────────────────────────────
// hotes : sans « www. » ; motifs : le chemin d'une conversation (l'identifiant entre parenthèses).
// Les mêmes hôtes sont dans android/…/Sessions.java (un essai vérifie qu'ils concordent).
export const SERVICES = [
  { nom: 'Claude', hotes: ['claude.ai'], motifs: [/^\/chat\/([0-9a-f][0-9a-f-]{7,})/i, /^\/code\/(session_[\w-]{6,})/i] },
  { nom: 'ChatGPT', hotes: ['chatgpt.com', 'chat.openai.com'], motifs: [/^\/(?:g\/[^/]+\/)?c\/([\w-]{8,})/i] },
  { nom: 'Gemini', hotes: ['gemini.google.com'], motifs: [/^\/(?:u\/\d+\/)?app\/([0-9a-f]{8,})/i] },
  { nom: 'Perplexity', hotes: ['perplexity.ai'], motifs: [/^\/search\/([^/?#]{6,})/i] },
  // Kagi : kagi.com/assistant/<id>, et depuis déc. 2026 assistant.kagi.com/chat/<id> (Perig, 11 déc.)
  { nom: 'Kagi', hotes: ['kagi.com', 'assistant.kagi.com'], motifs: [/^\/assistant\/([\w-]{6,})/i, /^\/chat\/([\w-]{6,})/i] },
  { nom: 'DeepSeek', hotes: ['chat.deepseek.com'], motifs: [/^\/(?:a\/)?chat\/s\/([\w-]{6,})/i] },
  { nom: 'Le Chat', hotes: ['chat.mistral.ai'], motifs: [/^\/chat\/([\w-]{6,})/i] },
  { nom: 'Grok', hotes: ['grok.com'], motifs: [/^\/(?:c|chat)\/([\w-]{6,})/i] },
  { nom: 'Copilot', hotes: ['copilot.microsoft.com'], motifs: [/^\/chats\/([\w-]{6,})/i] },
];
// Les applications d'IA dont on écoute les notifications (les mêmes que dans Sessions.java).
export const APPLIS = {
  'com.anthropic.claude': 'Claude', 'com.openai.chatgpt': 'ChatGPT', 'com.google.android.apps.bard': 'Gemini',
  'ai.perplexity.app.android': 'Perplexity', 'com.kagi.search': 'Kagi', 'com.deepseek.chat': 'DeepSeek',
  'ai.mistral.chat': 'Le Chat', 'ai.x.grok': 'Grok', 'com.microsoft.copilot': 'Copilot',
};
export const hotes = () => SERVICES.flatMap(s => s.hotes);
// Dans une application d'IA, l'adresse de la conversation n'est pas lisible : on prenait pour
// titre le texte le plus large du haut de l'écran, et la liste des conversations ou le début
// d'un message, passant par là, devenaient des sessions (Perig, 11 déc. : 152 cartes en deux
// jours, « des choses qui ont été inscrites alors que je n'ai rien fait dedans »). Coupé
// jusqu'à une lecture sûre ; les onglets du navigateur, eux, ont l'adresse.
export const LIRE_APPLIS_IA = false;

const sansWww = h => String(h || '').toLowerCase().replace(/^(www|m)\./, '');
function enUrl(adresse) {
  const a = String(adresse || '').trim();
  if (!a) return null;
  try { return new URL(/^[a-z]+:\/\//i.test(a) ? a : 'https://' + a); } catch (_) { return null; }
}
// Le service d'une adresse (même sans conversation), ou null.
export function serviceDe(adresse) {
  const u = enUrl(adresse);
  if (!u) return null;
  const h = sansWww(u.hostname);
  return SERVICES.find(s => s.hotes.includes(h)) || null;
}
// Une adresse → { service, id, cle, adresse } si c'est une conversation ; sinon null.
export function reconnaitre(adresse) {
  const u = enUrl(adresse), s = serviceDe(adresse);
  if (!u || !s) return null;
  for (const m of s.motifs) {
    const r = u.pathname.match(m);
    if (r) return { service: s.nom, id: r[1], cle: s.nom + ':' + r[1], adresse: `https://${u.hostname}${u.pathname}` };
  }
  return null;
}

// Le titre d'un onglet, sans le nom du service ; vide s'il ne dit rien de la conversation.
const NOMS = 'Claude|ChatGPT|Gemini|Google Gemini|Perplexity|Kagi Assistant|Kagi|DeepSeek|Le Chat|Le Chat Mistral|Mistral AI|Grok|Microsoft Copilot|Copilot';
const FIN = new RegExp(`\\s*[-–—|·:]\\s*(?:${NOMS})\\s*$`, 'i');
const DEBUT = new RegExp(`^(?:${NOMS})\\s*[-–—|·:]\\s*`, 'i');
// le haut d'un écran d'application qui n'est pas une conversation (la liste, les réglages),
// ou le seul nom du modèle (« ChatGPT 5 », « Opus 5.5 »)
const MODELE = '(?:opus|sonnet|haiku|fable|gpt[-\\s]?[\\w.]*|o\\d[\\w-]*|pro|plus|max|go|free|gratuit|flash|thinking|[\\w.]*\\d[\\w.]*)';
const ECRANS = 'new chat|nouvelle conversation|nouveau chat|nouvelle discussion|untitled|sans titre|loading…?|chargement…?|chats?|recents?|récents?|discussions?|conversations?|historique|history|settings|paramètres|réglages|projects?|projets?|search|recherche|rechercher|nouveau|new|menu';
const VIDE = new RegExp(`^(?:(?:${NOMS})(?:\\s+${MODELE})*|${MODELE}(?:\\s+${MODELE})*|${ECRANS})$`, 'i');
export function nettoyerTitre(titre) {
  let t = String(titre || '').replace(/\s+/g, ' ').trim();
  t = t.replace(FIN, '').replace(DEBUT, '').trim();
  if (!t || VIDE.test(t) || /^https?:\/\//i.test(t) || /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(t)) return '';
  return t.slice(0, 200);
}

// ─── Les passages, venus de l'application ────────────────────────────────
// [{ url, titre?, navigateur?, paquet?, photo?, t }] d'un navigateur (paquet : le navigateur,
// pour y rouvrir ; photo : la photo de la page à cette heure, Liseuse.photoDeSession), ou
// [{ appli, titre, t }] d'une application d'IA (texte JSON) → liste propre, triée.
export const RE_PHOTO = /^[0-9a-f]{16}-[0-9a-z]{6,12}\.jpg$/;
// La photo d'une session, gardée par l'application (Images.servirSession).
export const urlPhoto = nom => (typeof location !== 'undefined' ? new URL(`../__session/${nom}`, location.href).href : `../__session/${nom}`);
export function lirePassages(texte) {
  let d;
  try { d = typeof texte === 'string' ? JSON.parse(texte) : texte; } catch (_) { return []; }
  return (Array.isArray(d) ? d : []).filter(p => p && (p.url || APPLIS[p.appli]) && Number.isFinite(+p.t)).map(p => ({
    url: String(p.url || ''), appli: APPLIS[p.appli] ? String(p.appli) : '', titre: String(p.titre || ''),
    navigateur: String(p.navigateur || '').trim(), paquet: String(p.paquet || ''), t: +p.t,
    ...(RE_PHOTO.test(String(p.photo || '')) ? { photo: String(p.photo) } : {}),
  })).sort((a, b) => a.t - b.t);
}
// Une conversation vue dans une application d'IA : pas d'adresse, sa clé est son titre.
export function enAppli(p) {
  const service = APPLIS[p.appli], titre = nettoyerTitre(p.titre);
  if (!service || !titre) return null;
  return { service, id: '', cle: `${service}:appli:${plier(titre)}`, adresse: '', appli: p.appli };
}

// Range des passages dans les sessions gardées. Une visite : [début, fin], deux passages
// à moins de dix minutes l'un de l'autre font la même. Rend { sessions, change, sansId } :
// change dit si l'espace doit être reposé (session nouvelle, visite nouvelle, titre changé),
// pas quand une visite s'allonge ; visitees, les clés des sessions qui ont une visite neuve ;
// sansId, les adresses d'un service sans conversation (la page d'accueil, ou une barre
// d'adresse qui ne montre que le domaine) ; appli, le dernier titre lu dans une application
// d'IA, retenu ou non (pour l'épreuve : ce que la Liseuse prend pour le titre).
export function ranger(sessions, passages, { applis = LIRE_APPLIS_IA } = {}) {
  const res = { ...(sessions || {}) };
  let change = false, appli = null;
  const sansId = [], visitees = new Set();
  for (const p of passages) {
    const r = p.appli ? enAppli(p) : reconnaitre(p.url);
    if (p.appli) appli = { service: APPLIS[p.appli], titre: p.titre.slice(0, 80), retenu: !!r && applis, t: p.t };
    if (p.appli && !applis) continue;
    if (!r) { if (!p.appli && serviceDe(p.url)) sansId.push({ url: p.url, t: p.t }); continue; }
    const avant = res[r.cle];
    const s = avant ? { ...avant, visites: avant.visites.map(v => v.slice()), navigateurs: avant.navigateurs.slice() }
      : { cle: r.cle, service: r.service, id: r.id, adresse: r.adresse, titre: '', navigateurs: [], visites: [], ...(r.appli ? { appli: r.appli } : {}) };
    if (!avant) change = true;
    const titre = nettoyerTitre(p.titre);
    if (titre && titre !== s.titre) { s.titre = titre; change = true; }
    if (!p.appli && p.navigateur && !s.navigateurs.includes(p.navigateur)) s.navigateurs.push(p.navigateur);
    if (!p.appli && p.paquet) s.paquet = p.paquet;   // le dernier navigateur où on l'a vue : on l'y rouvrira
    // sa photo, telle qu'on l'a quittée (Perig, 12 déc., 4b) : la plus récente
    if (p.photo && !(s.photoT >= p.t)) { s.photo = p.photo; s.photoT = p.t; change = true; }
    s.adresse = r.adresse;
    const der = s.visites[s.visites.length - 1];
    if (der && p.t <= der[1] + ECART) { if (p.t > der[1]) der[1] = p.t; if (p.t < der[0]) der[0] = p.t; }
    else { s.visites.push([p.t, p.t]); s.visites.sort((a, b) => a[0] - b[0]); change = true; visitees.add(r.cle); }
    if (s.visites.length > MAX_VISITES) s.visites.splice(0, s.visites.length - MAX_VISITES);
    res[r.cle] = s;
  }
  return { sessions: res, change, sansId, visitees, appli };
}

// ─── Les notifications des applications d'IA ─────────────────────────────
// [{ paquet, app, titre, texte, sous, t }] → liste propre, chacune avec son service.
export function lireNotifs(texte) {
  let d;
  try { d = typeof texte === 'string' ? JSON.parse(texte) : texte; } catch (_) { return []; }
  return (Array.isArray(d) ? d : []).filter(n => n && Number.isFinite(+n.t)).map(n => {
    const o = { paquet: String(n.paquet || ''), app: String(n.app || ''), titre: String(n.titre || ''), texte: String(n.texte || ''), sous: String(n.sous || ''), t: +n.t };
    o.service = serviceDeNotif(o);
    return o;
  }).filter(n => n.service).sort((a, b) => a.t - b.t);
}
// Le service d'une notification : son application, sinon le site qu'elle nomme (une
// notification d'un navigateur, pour un site ouvert dans un onglet).
export function serviceDeNotif(n) {
  if (APPLIS[n.paquet]) return APPLIS[n.paquet];
  const tout = `${n.sous} ${n.titre} ${n.texte}`.toLowerCase();
  const s = SERVICES.find(x => x.hotes.some(h => tout.includes(h)));
  return s ? s.nom : '';
}
const plier = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
// La session d'une notification : celle du même service dont le titre y paraît (le plus long
// l'emporte), de préférence du même côté (l'application d'IA pour ses notifications, un
// navigateur pour les siennes : deux comptes, un de chaque côté) ; sinon aucune (la
// notification compte pour le service seulement).
export function sessionDeNotif(sessions, n) {
  const dans = plier(`${n.titre} ${n.texte}`), deLAppli = !!APPLIS[n.paquet];
  let meilleure = null, score = 0;
  for (const s of Object.values(sessions || {})) {
    if (s.service !== n.service) continue;
    const t = plier(s.titre);
    if (t.length < 6 || !dans.includes(t)) continue;
    const sc = t.length + (!!s.appli === deLAppli ? 1000 : 0);
    if (sc > score) { meilleure = s; score = sc; }
  }
  return meilleure;
}
// Range des notifications : chaque session reconnue garde l'heure de sa dernière réponse.
// Rend { sessions, reconnues: [session] }.
export function noter(sessions, notifs) {
  const res = { ...(sessions || {}) };
  const reconnues = [];
  for (const n of notifs) {
    const s = sessionDeNotif(res, n);
    if (!s) continue;
    if (!(s.repondu >= n.t)) { res[s.cle] = { ...res[s.cle], repondu: n.t }; reconnues.push(res[s.cle]); }
  }
  return { sessions: res, reconnues };
}

// ─── Une session → une carte ─────────────────────────────────────────────
const fmtJour = new Intl.DateTimeFormat('fr-CA', { weekday: 'long', day: 'numeric', month: 'long' });
const fmtJourCourt = new Intl.DateTimeFormat('fr-CA', { day: 'numeric', month: 'long' });
const fmtHeure = new Intl.DateTimeFormat('fr-CA', { hour: 'numeric', minute: '2-digit' });
export const heure = t => fmtHeure.format(t).replace(/\s+/g, ' ').replace(/ h 00$/, ' h');
const echapper = t => String(t).replace(/[*_\[\]#`]/g, '\\$&');
export const derniere = s => s.visites[s.visites.length - 1];
// La session attend-elle ? Une réponse annoncée après la fin de la dernière visite.
export const attend = s => !!s.repondu && s.repondu > derniere(s)[1];

// La face de la carte (Perig, 12 déc., choix 4b) : la photo de la page telle qu'on l'a quittée en
// haut, puis le titre et le début du sommaire ; de près, la même chose, et le reste.
export function texteDe(s) {
  const [debut] = derniere(s);
  const l = [`**${echapper(s.service)}**${s.appli ? ' (appli)' : ''} · ${s.titre ? echapper(s.titre) : '*(titre pas encore lu)*'}`];
  if (attend(s)) l.push(`● A répondu à ${heure(s.repondu)}`);
  l.push(`Dernière visite : ${fmtJour.format(debut)}, ${heure(debut)}` + (s.navigateurs.length ? ` (${s.navigateurs.join(', ')})` : ''));
  if (s.visites.length > 1) l.push(`${s.visites.length} visites depuis le ${fmtJourCourt.format(s.visites[0][0])}`);
  const som = sommaire(s);
  if (som) l.splice(1, 0, `*Sommaire du ${fmtJourCourt.format(som.t)}, ${heure(som.t)} :*`, som.texte);
  if (s.photo) l.unshift(`![](${urlPhoto(s.photo)})`);
  return l.join('\n\n');
}
// Le sommaire d'une session (Perig, 12 déc.) : demandé par Perig à l'IA elle-même (« où on en
// était, où on s'en va »), pris au lasso sur la page, posé ici. Florilège n'en écrit aucun.
// Le dernier est sur la carte, en entier : la face en montre le début, de près il se lit tout
// (Perig, 12 déc. : un sommaire peut dépasser l'écran) ; les précédents au dos.
export const MAX_SOMMAIRES = 12;
export const sommaire = s => (s.sommaires && s.sommaires.length ? s.sommaires[s.sommaires.length - 1] : null);
export function avecSommaire(sessions, adresse, titre, texte, t = Date.now()) {
  const r = reconnaitre(adresse);
  texte = String(texte || '').trim();
  if (!r || !texte) return null;
  const res = sessions[r.cle] ? { ...sessions } : ranger(sessions, [{ url: adresse, titre: titre || '', t }], { applis: false }).sessions;
  const s = { ...res[r.cle] };
  s.sommaires = [...(s.sommaires || []).filter(x => x.texte !== texte), { texte: texte.slice(0, 20000), t }].slice(-MAX_SOMMAIRES);
  res[r.cle] = s;
  return { sessions: res, cle: r.cle, nouvelle: !sessions[r.cle] };
}

// La carte : un écrit à l'heure du début de la dernière visite (elle descend avec le
// présent tant qu'on y revient), plantée à la première.
export function enSpica(s) {
  const [debut] = derniere(s);
  return {
    ecrit: true, session: true, cle: s.cle, lien: 'session:' + s.cle, t: debut, tPlantation: s.visites[0][0], fundus: false,
    texte: texteDe(s), titre: s.titre, service: s.service, adresse: s.adresse, navigateurs: s.navigateurs,
    appli: s.appli || '', paquet: s.paquet || '', visites: s.visites, repondu: s.repondu || 0, attend: attend(s),
    sommaires: s.sommaires || [],
    photoSession: s.photo || '', photoT: s.photoT || 0,   // (pas « photo » : dans l'espace, c'est une photo du téléphone)
  };
}

// Pour déboguer (Perig, 11 déc.) : tout ce que Florilège sait de chacune, en texte à coller.
const fmtVisite = new Intl.DateTimeFormat('fr-CA', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
export function pourCopier(liste) {
  return (liste || []).map(s => [`${s.service}${s.appli ? ' (appli ' + s.appli + ')' : ''} · ${s.titre || '(sans titre)'}`,
    s.adresse ? '  ' + s.adresse : '', s.navigateurs?.length ? '  navigateur : ' + s.navigateurs.join(', ') : '',
    '  visites : ' + (s.visites || []).map(([a, b]) => fmtVisite.format(a) + (b - a > 60e3 ? ` (${Math.round((b - a) / 60e3)} min)` : '')).join(' ; '),
    s.sommaires?.length ? `  sommaires : ${s.sommaires.length}, le dernier du ${fmtVisite.format(sommaire(s).t)}` : '',
    s.photo ? `  photo : ${fmtVisite.format(s.photoT)}` : '']
    .filter(Boolean).join('\n')).join('\n\n');
}

// ─── Dans le téléphone ───────────────────────────────────────────────────
// l'espace inventé (visite-isolement.js) ne lit ni n'écrit les vraies sessions
const pont = () => (typeof window !== 'undefined' && !window.florilegeVisite && window.Florilege && typeof window.Florilege.sessions === 'function') ? window.Florilege : null;
export const possible = () => !!pont();
const lireGarde = () => { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch (_) { return {}; } };
let garde = typeof localStorage === 'undefined' ? {} : lireGarde();
function garder() { try { localStorage.setItem(CLE, JSON.stringify(garde)); } catch (_) { /* plein : en mémoire */ } }

export function spicae() {
  const ecartees = new Set(garde.ecartees || []);
  return Object.values(garde.sessions || {}).filter(s => !ecartees.has(s.cle) && s.visites && s.visites.length).map(enSpica);
}
export const toutes = () => Object.values(garde.sessions || {});

// Ce que l'application sait : la lecture des onglets (Liseuse) et les notifications (Veilleur).
export function etat() {
  const p = pont();
  if (!p || typeof p.sessionsEtat !== 'function') return { onglets: false, notifications: false };
  try { const e = JSON.parse(p.sessionsEtat()); return { onglets: !!e.onglets, notifications: !!e.notifications }; }
  catch (_) { return { onglets: false, notifications: false }; }
}
// Rouvrir une session chez elle : dans le navigateur où on l'a vue, ou dans son application.
// Rend false sans l'application Florilège (la page ouvre alors le lien elle-même).
export function rouvrir(s) {
  const p = pont();
  if (!p || typeof p.ouvrirSession !== 'function') return false;
  try { p.ouvrirSession(s.adresse || '', s.appli || s.paquet || ''); return true; } catch (_) { return false; }
}
export function permettreNotifications() { try { pont()?.permettreNotifications(); } catch (_) { /* rien */ } }
export function ouvrirAccessibilite() { try { pont()?.ouvrirAccessibilite(); } catch (_) { /* rien */ } }

// Prend ce que l'application a noté depuis la dernière fois (passages et notifications).
// Rend { change, reconnues } : change si l'espace doit être reposé, reconnues les sessions
// dont une réponse vient d'être annoncée.
let sommaireVu = garde.majSommaire || 0;   // le dernier sommaire que l'espace a repris
export function relire() {
  // la bulle par-dessus l'écran a pu écrire (un sommaire posé) : repartir de ce qui est gardé
  garde = lireGarde();
  const sommaireNeuf = (garde.majSommaire || 0) !== sommaireVu;
  sommaireVu = garde.majSommaire || 0;
  const p = pont();
  if (!p) return { change: sommaireNeuf, reconnues: [] };
  let passages = [], notifs = [];
  try { passages = lirePassages(p.sessions()); } catch (_) { /* rien */ }
  try { notifs = typeof p.notifsIA === 'function' ? lireNotifs(p.notifsIA()) : []; } catch (_) { /* rien */ }
  const r = recevoir(passages, notifs);
  return sommaireNeuf ? { ...r, change: true } : r;
}
// Poser le sommaire d'une session (depuis n'importe quelle fenêtre : la carte, la bulle).
// Rend { cle, nouvelle, titre } ou null si l'adresse n'est pas celle d'une conversation.
export function poserSommaire(adresse, titre, texte, t = Date.now()) {
  garde = lireGarde();
  const r = avecSommaire(garde.sessions || {}, adresse, titre, texte, t);
  if (!r) return null;
  garde = { ...garde, sessions: r.sessions, majSommaire: t, ecartees: (garde.ecartees || []).filter(c => c !== r.cle) };
  garder();
  return { cle: r.cle, nouvelle: r.nouvelle, titre: r.sessions[r.cle].titre, service: r.sessions[r.cle].service };
}
// (séparé pour les essais : des passages et des notifications inventés)
export function recevoir(passages, notifs = []) {
  if (!passages.length && !notifs.length) return { change: false, reconnues: [] };
  const r = ranger(garde.sessions, passages);
  const n = noter(r.sessions, notifs);
  garde = {
    ...garde, sessions: n.sessions,
    ecartees: (garde.ecartees || []).filter(c => !r.visitees.has(c)),   // on y est retourné : elle revient
    notifs: [...(garde.notifs || []), ...notifs.map(({ service, app, titre, t }) => ({ service, app, titre: titre.slice(0, 120), t }))].slice(-MAX_NOTIFS),
    sansId: [...(garde.sansId || []), ...r.sansId].slice(-MAX_SANS_ID),
    ...(r.appli ? { appli: r.appli } : {}),
  };
  garder();
  return { change: r.change || n.reconnues.length > 0, reconnues: n.reconnues };
}

// Écarter une session de l'espace (elle reste chez elle) ; elle revient si on y retourne.
export function ecarter(cle) {
  garde = { ...garde, ecartees: [...new Set([...(garde.ecartees || []), cle])] };
  garder();
}
export function reprendre(cle) {
  garde = { ...garde, ecartees: (garde.ecartees || []).filter(x => x !== cle) };
  garder();
}

// Pour les Mesures : sessions par service, notifications par service, adresses sans conversation.
export function bilan() {
  const par = new Map(), notifs = new Map();
  let appli = 0;
  for (const s of toutes()) { par.set(s.service, (par.get(s.service) || 0) + 1); if (s.appli) appli++; }
  for (const n of garde.notifs || []) notifs.set(n.service, (notifs.get(n.service) || 0) + 1);
  const der = (garde.notifs || []).slice(-1)[0];
  return { sessions: toutes().length, par, appli, dernierAppli: garde.appli || null, notifs, derniereNotif: der || null, sansId: (garde.sansId || []).length, dernierSansId: (garde.sansId || []).slice(-1)[0] || null };
}
