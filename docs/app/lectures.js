// Les vidéos lues en entier (LectureVideo.java ; Perig, 29 déc. : « obtenir tout le texte du début à la
// fin », puis « je n'ai rien vu au sujet d'un texte »). L'application garde chaque lecture ; ici, le texte
// va au dos de la carte, et Flora dit ce qu'elle a lu, ou pourquoi elle n'a pas pu.
//
// Une lecture : { id, idv, auteur, ecrit, paroles, erreur?, erreurEcrit?, erreurParoles?, etat?, etape?, vivante? }
//   etat : 'en cours' tant qu'elle n'a pas fini ; vivante : l'application y travaille encore. En cours sans être
//   vivante : arrêtée en route (l'application a été fermée, faute de mémoire par exemple).
// Pur, sauf le stockage. Essais : outils/tests/test_lectures.mjs.

export const CLE_LECTURES = 'florilege-lectures-v1';
export const CLE_DITES = 'florilege-lectures-dites-v1';
const LONGUEUR = 20000;
const net = t => String(t || '').trim().slice(0, LONGUEUR);
const lire = (cle, vide, stock) => { try { return JSON.parse(stock.getItem(cle)) || vide; } catch (_) { return vide; } };

export const lireLectures = (stock = globalThis.localStorage) => lire(CLE_LECTURES, {}, stock);
export const enCours = l => l.etat === 'en cours' && !!l.vivante;
export const arretee = l => l.etat === 'en cours' && !l.vivante;

// Les lectures de l'application → { lues (numéro → texte, à jour), nouvelles (texte changé), aDire }
export function recevoir(liste, stock = globalThis.localStorage) {
  const lues = lireLectures(stock), dites = lire(CLE_DITES, [], stock), nouvelles = [], aDire = [];
  for (const l of [...(liste || [])].reverse()) {   // la plus ancienne d'abord : la dernière l'emporte
    const paroles = net(l.paroles), ecrit = net(l.ecrit), idv = String(l.idv || '');
    if (idv && (paroles || ecrit) && (lues[idv]?.paroles !== paroles || lues[idv]?.ecrit !== ecrit)
      && !(lues[idv] && String(l.id) < String(lues[idv].id))) {
      lues[idv] = { id: String(l.id), paroles, ecrit, auteur: String(l.auteur || '') };
      nouvelles.push(idv);
    }
    const cle = String(l.id) + (enCours(l) ? ':cours' : '');   // en route, puis finie : dite aux deux moments
    if (!dites.includes(cle)) { aDire.push(l); dites.push(cle); }
  }
  try {
    if (nouvelles.length) stock.setItem(CLE_LECTURES, JSON.stringify(lues));
    if (aDire.length) stock.setItem(CLE_DITES, JSON.stringify(dites.slice(-60)));
  } catch (_) { /* plein : redit la prochaine fois */ }
  return { lues, nouvelles, aDire };
}

// Le verso de machine d'une vidéo (ou rien), avec ce qui a été lu.
export function avecLecture(m, l) {
  if (!l || !(l.paroles || l.ecrit)) return m || null;
  const base = m && !m.erreur ? m : { description: '', auteur: l.auteur };
  const paroles = l.paroles || base.texte || '';
  return { ...base, texte: [paroles, l.ecrit].filter(Boolean).join('\n'), lecture: { paroles, ecrit: l.ecrit } };
}

const court = (t, n) => (t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + '…' : t);
// l'heure de l'essai et la version de l'application : on sait de quel essai elle parle
const quand = l => { const t = new Date(+l.id); return +l.id > 1e12 ? `\n\nEssai de ${t.getHours()} h ${String(t.getMinutes()).padStart(2, '0')}${l.appli ? `, appli ${l.appli}` : ''}.` : ''; };
export const dire = l => corps(l) + quand(l);
function corps(l) {
  const qui = l.auteur ? `la vidéo de @${l.auteur}` : 'la vidéo', paroles = net(l.paroles), ecrit = net(l.ecrit);
  if (enCours(l)) return `Je lis ${qui} en ce moment : ${l.etape || 'je commence.'} Je te dis ici quand c'est fini, tu n'as pas à attendre.`;
  const morceaux = [];
  if (paroles) morceaux.push(`**Les paroles** : ${court(paroles, 500)}`);
  if (ecrit) morceaux.push(`**Écrit dans l'image** : ${court(ecrit.replace(/\n/g, ' · '), 400)}`);
  const manque = [l.erreur, l.erreurEcrit && `l'écrit : ${l.erreurEcrit}`, l.erreurParoles && `les paroles : ${l.erreurParoles}`,
    arretee(l) && `je me suis arrêtée en route (${l.etape || 'sans savoir où'}) : le téléphone a fermé l'application, peut-être faute de mémoire`].filter(Boolean);
  if (!morceaux.length && !manque.length) return `J'ai regardé ${qui} : personne ne parle, et rien n'est écrit dans l'image.`;
  return [morceaux.length ? `J'ai lu ${qui}.` : `Je n'ai pas pu lire ${qui}.`, ...morceaux,
    ...(manque.length ? [`Ce qui n'a pas marché : ${manque.join(' ; ')}.`] : []),
    ...(morceaux.length && l.idv ? ['Le texte entier est au dos de sa carte.'] : [])].join('\n\n');
}
