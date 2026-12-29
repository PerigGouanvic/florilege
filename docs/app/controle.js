// Le contrôle avant le rangement (Perig, 29 déc. 2026 : « ça prend un contrôle en premier » ; « on peut pas
// mettre à égalité une vidéo convenablement transcrite et une autre qui aurait trois, quatre mots »).
//
// Pour les cartes d'une période, et d'elle seule : ce qui est au point, et ce qui manque.
//   l'image, pour la personne : une vidéo TikTok, une publication Instagram ou Facebook a la sienne, ou non ;
//   le texte, pour comparer : le même critère pour toutes. Ce que la personne a écrit suffit toujours ;
//     sinon il faut assez de mots à soi (paroles, vraie description), sans les mots-clics ni les @noms.
// Une carte dont le texte n'est pas au point n'est comparée à rien. L'image manquante est signalée, elle
// n'empêche pas de ranger.
//
// Un résumé automatique (dépôt transcriptions) n'a vu que ce même texte, jamais la vidéo : sur un texte mince,
// il répète ou devine. Il se montre donc, et ne compte qu'une fois confirmé (« C'est ça » l'écrit au dos).
//
// Les bornes : une période dite, jamais tout l'espace. Pur. Essais : outils/tests/test_controle.mjs.

export const MOTS_MIN = 12;
export const JOURS_MAX = 62;
const JOUR = 86400000;

// les mots qui disent quelque chose : ni #mots-clics, ni @noms, ni adresses, ni images
export function motsDe(texte) {
  const net = String(texte || '').replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/https?:\/\/\S+|www\.\S+/g, ' ').replace(/[#@][\p{L}\p{N}_.]+/gu, ' ');
  return (net.match(/\p{L}[\p{L}'’-]+/gu) || []).length;
}
// c : { texte (ce qui se compare), mien (ce que la personne a écrit), conv } → 'bon' | 'mince' | 'rien'
export function etatTexte(c) {
  if (c.conv || /\p{L}{3}/u.test(c.mien || '')) return 'bon';
  const n = motsDe(c.texte);
  return n >= MOTS_MIN ? 'bon' : n ? 'mince' : 'rien';
}
// d'où vient la carte, quand elle devrait avoir une image → 'TikTok' | 'Instagram' | 'Facebook' | null
export function sourceImage({ tiktok, adresse }) {
  if (tiktok) return 'TikTok';
  let h = '', p = '';
  try { const u = new URL(adresse); h = u.hostname.replace(/^(?:www|m|web|l|mbasic)\./, ''); p = u.pathname; } catch (_) { return null; }
  if (h === 'instagram.com') return /^\/(?:[\w.]+\/)?(?:p|reels?|tv|share|stories)\//i.test(p) ? 'Instagram' : null;
  if (h === 'fb.watch') return 'Facebook';
  return h === 'facebook.com' ? (/\/(?:reel|reels|watch|videos?|share|photo|posts|story\.php|permalink\.php)\b/i.test(p) ? 'Facebook' : null) : null;
}

// ── les bornes ──
// { debut, fin } → null si on peut y aller, sinon pourquoi : 'sans' | 'longue'
export function horsBornes({ debut = null, fin = null } = {}, maintenant = Date.now()) {
  if (!Number.isFinite(debut)) return 'sans';
  return Math.min(fin ?? maintenant, maintenant) - debut > (JOURS_MAX + 1) * JOUR ? 'longue' : null;
}
const leJour = (t, ici) => { const d = new Date(t); return d.toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', ...(d.getFullYear() === new Date(ici).getFullYear() ? {} : { year: 'numeric' }) }).replace(/^1 /, '1er '); };
export function direPeriode({ debut, fin }, maintenant = Date.now()) {
  const f = Math.min(fin ?? maintenant, maintenant), memeJour = new Date(debut).toDateString() === new Date(f).toDateString();
  return memeJour ? `le ${leJour(debut, maintenant)}` : `du ${leJour(debut, maintenant)} au ${leJour(f, maintenant)}`;
}
export const refusDe = (quoi, p, maintenant = Date.now()) => quoi === 'longue'
  ? `J'ai compris ${direPeriode(p, maintenant)} : c'est trop long, je m'arrête à deux mois. Donne-moi une période plus courte, de telle date à telle date.`
  : 'De quand à quand ? Dis-moi une période, je ne touche jamais à tout l\'espace. Par exemple « depuis trois jours », ou « du 3 au 12 décembre ».';

// ── le contrôle ──
// cartes : [{ id, source, image: 'bonne' | 'refus' | 'absente' | null, texte: 'bon' | 'mince' | 'rien', vecteur }]
export function controler(cartes) {
  const r = { total: cartes.length, pret: [], attente: [], mince: [], rien: [], images: { TikTok: [], Instagram: [], Facebook: [] }, refus: 0 };
  for (const c of cartes) {
    if (c.texte !== 'bon') r[c.texte].push(c.id); else (c.vecteur ? r.pret : r.attente).push(c.id);
    if (c.source && c.image !== 'bonne') { r.images[c.source].push(c.id); if (c.image === 'refus') r.refus++; }
  }
  return r;
}
const f0 = n => n.toLocaleString('fr-CA'), s = (n, un, des) => `${f0(n)} ${n > 1 ? des : un}`;
// ce que Flora est allée chercher elle-même
export function direRecolte(b) {
  if (!b?.total) return '';
  return `Je suis allée chercher ce qui manquait : trouvé pour ${b.trouvees === b.total ? (b.total > 1 ? `les ${f0(b.total)} cartes` : 'la seule carte') : `${s(b.trouvees, 'carte', 'cartes')} sur ${f0(b.total)}`}.`
    + Object.entries(b.sources || {}).filter(([, x]) => x.trouvees < x.total || x.arret).map(([nom, x]) => `\n- **${nom} : ${f0(x.trouvees)} sur ${f0(x.total + (x.arret || 0))}.** `
      + Object.entries(x.raisons).map(([r, n]) => `${f0(n)} fois : ${r}.`).join(' ') + (x.arret ? ` Trois refus de suite, j'ai laissé les ${f0(x.arret)} autres.` : '')).join('') + '\n\n';
}
export function dire(r, periode) {
  const titre = periode[0].toUpperCase() + periode.slice(1);
  if (!r.total) return `**${titre}** : aucune carte.`;
  const im = Object.entries(r.images).filter(([, l]) => l.length), nim = im.reduce((a, [, l]) => a + l.length, 0);
  return [`**${titre} : ${s(r.total, 'carte', 'cartes')}.** Je n'ai rien déplacé.`, '',
    `**À ranger dès maintenant : ${f0(r.pret.length)}.** Leur texte est assez riche pour les comparer.`, '',
    r.mince.length + r.rien.length ? `**Texte à compléter : ${f0(r.mince.length + r.rien.length)}.** ${[r.mince.length && s(r.mince.length, 'n\'a que quelques mots', 'n\'ont que quelques mots'), r.rien.length && s(r.rien.length, 'n\'a rien à lire', 'n\'ont rien à lire')].filter(Boolean).join(', ')}. Je ne les compare à rien.` : '**Texte :** rien à compléter.', '',
    ...(r.attente.length ? [`**Pas encore lues : ${f0(r.attente.length)}.** Leur texte est bon, il me reste à en calculer le sens.`, ''] : []),
    nim ? `**Images à prendre : ${f0(nim)}.** ${im.map(([k, l]) => `${k} ${f0(l.length)}`).join(', ')}${r.refus ? ` (dont ${s(r.refus, 'écran de refus', 'écrans de refus')})` : ''}.` : '**Images :** rien à prendre.'].join('\n').trim();
}
export function suites(r) {
  const c = [], t = r.images.TikTok.length, l = r.images.Instagram.length + r.images.Facebook.length, m = r.mince.length + r.rien.length;
  if (t) c.push(['images', `Prendre les images TikTok (${f0(t)})`]);
  if (l) c.push(['liens', `Voir les Instagram et Facebook (${f0(l)})`]);
  if (r.attente.length) c.push(['lire', `Faire lire celles qui attendent (${f0(r.attente.length)})`]);
  if (r.pret.length > 1) c.push(['ranger', `Ranger celles qui sont prêtes (${f0(r.pret.length)})`]);
  if (m) c.push(['textes', `Écrire moi-même un mot (${f0(m)})`]);
  return c;
}
// ce que Flora explique en montrant un texte à compléter
export function direCarte({ nom, texte, resume, k, n, source, lien = false, tiktok = false, retour = false }) {
  const court = t => { const x = String(t || '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\s+/g, ' ').trim(); return x.length > 280 ? x.slice(0, 279) + '…' : x; };
  const t = court(texte), v = court(resume);
  return `**${k} sur ${n}** · ${nom}${source ? ` · ${source}` : ''}\n\n${t ? `Tout ce que j'ai : « ${t} »` : 'Je n\'ai aucun texte.'}${v && v !== t ? `\n\nRésumé automatique, fait sans voir la vidéo : « ${v} »` : ''}\n\n${lien ? `${source || 'Le site'} ne m'a pas laissé lire la page. **Prendre sa légende sur la page** l'ouvre : touche **Garder le texte et l'image**, et c'est fini. Ou écris quelques mots toi-même.` : retour ? '**Te revoilà.** De quoi ça parlait ? Dicte ou écris quelques mots dans la case, puis **Garder au dos**. La suivante vient ensuite.' : tiktok ? 'Si tu ne sais plus de quoi ça parle, **Voir la vidéo dans TikTok**, puis reviens dans Florilège : cette carte t\'attendra, avec la case à remplir.' : 'De quoi ça parle ? Quelques mots suffisent.'}`;
}

const plat = t => ` ${String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
const VERBE = / (?:controles?|controler|controlez|valides?|valider|verifies?|verifier|inspecte[rs]?) /, QUOI = / (?:cartes?|videos?|tik ?toks?|reels?|instagram|facebook|images?|textes?|depots?|tout|espace|ce que j ai|ce qui) /;
export function demande(texte, avecPeriode) {
  const p = plat(texte);
  if (p.trim().split(' ').length > 20 || / (?:qui te|qui me|sous controle|controle de) /.test(p)) return false;
  return / (?:fais|lance|refais|reprends)(?: moi)? (?:le|un) controle /.test(p) || /^ (?:flora )?(?:le )?controle $/.test(p) || VERBE.test(p) && (QUOI.test(p) || avecPeriode);
}
