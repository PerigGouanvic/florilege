// « Y a-t-il une nouvelle version ? », « es-tu à jour ? » : la question reconnue sans l'IA, qui
// n'a aucun moyen de le savoir (Perig, 22 déc. 2026). La réponse vient de Releases : florilege.js
// dans l'espace, flora.js dans la bulle seule.

const plat = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// La phrase entière doit être faite de ces mots : « une nouvelle version de mon texte » ou
// « la dernière version de Python » n'en sont pas.
const MOTS = new Set(('a ai as avez avons est es sont suis etre y il elle on tu te toi t je j me moi m l la le les un une de d du des ce c que qu qui quelle quel '
  + 'si s pour en ici la bien vraiment encore deja maintenant aujourd hui flora florilege stp plait merci ok bon alors et donc dis '
  + 'sais peux peut pourrais veux voudrais verifie verifier regarde regarder cherche chercher trouve telecharge telecharger installe installer mets met mettre '
  + 'nouvelle nouvelles nouveau derniere dernieres plus recente recentes bonne version versions appli application mise mises jour maj sortie parue disponible existe').split(' '));
const CHOSE = /\b(?:version|versions|appli|application|mises? a jour|maj)\b/;
const NEUVE = /\b(?:nouvelles?|nouveau|dernieres?|recentes?|bonne|quelle|mises? a jour|maj|telecharger?|mets|mettre)\b/;
const A_JOUR = /\b(?:es tu|tu es|suis je|je suis|t es|est tu|toi|appli|application|florilege|flora|est elle|version) (?:\w+ )?a jour\b/;
export function demande(texte) {
  const p = plat(texte), mots = p.split(' ');
  if (!p || mots.length > 18 || !mots.every(m => MOTS.has(m))) return false;
  return A_JOUR.test(p) || (CHOSE.test(p) && NEUVE.test(p));
}

// ── ce qui est publié ──
const RELEASE_APK = 'https://api.github.com/repos/PerigGouanvic/florilege/releases/tags/apk';
export const APK = 'https://github.com/PerigGouanvic/florilege/releases/download/apk/florilege.apk';
export function versionApk(release) {
  for (const a of (release && release.assets) || []) {
    const m = /^florilege-appli-(\d{4})-(\d{2})-(\d{2})-(\d{2})h(\d{2})\.apk$/.exec(a.name || '');
    if (m) return `${m[1]}${m[2]}${m[3]}-${m[4]}${m[5]}`;
  }
  return null;
}
export async function lireRelease() {   // { v } ou { raison }
  try {
    const r = await fetch(RELEASE_APK, { cache: 'no-store' });
    if (!r.ok) return { raison: `GitHub répond ${r.status}`, refus: r.status === 403 || r.status === 429 };
    const v = versionApk(await r.json());
    return v ? { v } : { raison: 'aucune application datée dans Releases' };
  } catch (_) { return { raison: 'pas de réseau, ou GitHub ne répond pas' }; }
}
export function dateVersion(texte) {   // AAAAMMJJ-HHMM → « 1 déc. 13 h 06 »
  const m = /(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})/.exec(texte || '');
  if (!m) return null;
  const mois = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'][+m[2] - 1];
  return `${+m[3]} ${mois} ${m[4]} h ${m[5]}`;
}

// ── la version installée, retenue pour la bulle seule (son pont ne la connaît pas) ──
const CLE_ICI = 'florilege-appli-ici';
export const retenir = v => { try { if (/^\d{8}-\d{4}$/.test(v || '')) localStorage.setItem(CLE_ICI, v); } catch (_) { /* rien */ } };
// la réponse dans la bulle seule : une carte de Flora (direChoix)
export async function repondreSeule() {
  const { v, raison } = await lireRelease();
  let ici = null; try { ici = dateVersion(localStorage.getItem(CLE_ICI)); } catch (_) { /* rien */ }
  const mienne = ici ? ` La dernière fois que Florilège s'est ouvert, il avait celle du ${ici}.` : '';
  if (v && ici === dateVersion(v)) return { source: 'appli', texte: `Tu as la dernière application (celle du ${ici}).` };
  return { source: 'appli', choix: [['telecharger', 'Télécharger'], ['plus-tard', 'Plus tard']],
    texte: v ? `La dernière application est celle du ${dateVersion(v)}.${mienne} Veux-tu la télécharger ?` : `Je n'ai pas pu savoir s'il y en a une nouvelle (${raison}).${mienne} Veux-tu télécharger la dernière quand même ?` };
}
