// La prise locale : Flora répond avec un modèle qui tourne dans le téléphone
// (Gemma 4 E2B par LiteRT-LM, dans l'APK : IaLocale.java), sans réseau.
//
// Même forme que la prise OpenRouter ({ nom, envoyer(messages) → texte }) :
// le cerveau ne voit pas la différence. L'application rend la réponse par
// morceaux (window.florilegeIa(id, sorte, texte)) ; on les assemble ici.
//
// Un petit modèle a peu de place (8 192 jetons ici, consigne et réponse
// comprises) : on garde la consigne, la question, et ce qui tient de la
// conversation et de la page jointe, en coupant ce qui dépasse.

import { ErreurPrise } from './flora-cerveau-prise.js?v=20261225-1';

const pont = () => (typeof window === 'undefined' ? null
  : window.Florilege?.iaDemander ? window.Florilege : window.FloraBulle?.iaDemander ? window.FloraBulle : null);
export const disponible = () => !!pont();

export function etat() {
  try { return JSON.parse(pont()?.iaEtat?.() || 'null'); } catch (_) { return null; }
}
export const telecharger = (wifi = true) => pont()?.iaTelecharger?.(!!wifi);
export const effacer = () => pont()?.iaEffacer?.();

const BUDGET = 20000;   // caractères envoyés au modèle, à peu près 6 000 jetons en français
const MARQUE = '[Message de la personne]';

// Les messages ramenés au budget : d'abord les vieux tours, puis ce qui est joint à la question
// (la page vue), puis une longue lecture. La question elle-même reste toujours entière.
export function reduire(messages, budget = BUDGET) {
  const ms = messages.map(m => ({ ...m, content: String(m.content ?? '') }));
  const total = () => ms.reduce((n, m) => n + m.content.length, 0);
  const question = () => { for (let i = ms.length - 1; i >= 0; i--) if (ms[i].role === 'user' && ms[i].content.includes(MARQUE)) return i; return ms.length - 1; };
  // les tours du milieu, du plus ancien au plus récent ; ni la question, ni ce qui la suit (les lectures)
  while (total() > budget) {
    const q = question(), k = ms.findIndex((m, i) => i > 0 && i < q && m.role !== 'system');
    if (k < 0) break;
    ms.splice(k, 1);
  }
  const couper = '\n[… la suite est coupée : trop longue pour le modèle du téléphone]\n\n';
  if (total() > budget) {
    const q = ms[question()], i = q.content.lastIndexOf(MARQUE);
    const reste = Math.max(2000, budget - (total() - q.content.length));
    const queue = i >= 0 ? q.content.slice(i) : q.content.slice(-1500), tete = i >= 0 ? q.content.slice(0, i) : q.content.slice(0, -1500);
    const place = Math.max(0, reste - queue.length - 40);
    if (tete.length > place) q.content = tete.slice(0, place) + couper + queue;
  }
  if (total() > budget) {
    const l = ms.slice(question() + 1).sort((a, b) => b.content.length - a.content.length)[0];
    if (l) { const place = Math.max(1500, l.content.length - (total() - budget) - couper.length); if (l.content.length > place) l.content = l.content.slice(0, place) + couper.trimEnd(); }
  }
  return ms;
}

const attentes = new Map();   // id → { morceaux, resoudre, rejeter, minuteur }
export let derniereMesure = null;
if (typeof window !== 'undefined') {
  window.florilegeIa = (id, sorte, texte) => {
    const a = attentes.get(id);
    if (!a) return;
    if (sorte === 'etape') { a.surEtape?.(texte); return; }
    if (sorte === 'images') { try { a.surImages?.(JSON.parse(texte)); } catch (_) { /* rien */ } return; }
    if (sorte === 'morceau') {
      // l'application rend des morceaux ; si un morceau contient déjà tout ce qui précède, il remplace
      a.texte = texte.startsWith(a.texte) && a.texte ? texte : a.texte + texte;
      a.surMorceau?.(a.texte);
      return;
    }
    attentes.delete(id);
    clearTimeout(a.minuteur);
    if (sorte === 'fin') {
      try { derniereMesure = JSON.parse(texte || 'null'); } catch (_) { derniereMesure = null; }
      if (a.texte.trim()) a.resoudre(a.texte); else a.rejeter(new ErreurPrise('Le modèle du téléphone n\'a rien répondu.'));
    } else a.rejeter(new ErreurPrise((id.startsWith('rg') ? '' : 'Le modèle du téléphone : ') + (texte || 'erreur')));
  };
}

let n = 0;
export function priseLocale({ delai = 10 * 60000, surMorceau, temperature = 0.4 } = {}) {
  return {
    nom: 'local:gemma-4-e2b', local: true,   // le harnais lui mâche davantage le travail (flora-pieces.js)
    envoyer(messages) {
      const p = pont();
      if (!p) return Promise.reject(new ErreurPrise('Cette page n\'est pas dans l\'application : pas de modèle sur le téléphone ici.'));
      const e = etat();
      if (e && !e.present) return Promise.reject(new ErreurPrise(e.telecharge != null
        ? `Le modèle arrive : ${Math.round(100 * e.telecharge / (e.total || e.tailleAttendue || 1))} %. Encore un peu de patience.`
        : 'Le modèle n\'est pas encore sur le téléphone : ⋯ › tout › Outils › Flora sur le téléphone › Télécharger.'));
      const id = 'ia' + Date.now().toString(36) + (n++).toString(36);
      return new Promise((resoudre, rejeter) => {
        const minuteur = setTimeout(() => { attentes.delete(id); p.iaAnnuler?.(id); rejeter(new ErreurPrise('Le modèle du téléphone met trop de temps.')); }, delai);
        attentes.set(id, { texte: '', resoudre, rejeter, minuteur, surMorceau });
        try { p.iaDemander(id, JSON.stringify({ messages: reduire(messages), temperature })); }
        catch (err) { attentes.delete(id); clearTimeout(minuteur); rejeter(new ErreurPrise('L\'application refuse : ' + err.message)); }
      });
    },
  };
}

// Essai : Flora regarde une vidéo TikTok (l'application en tire une dizaine
// d'images du fichier que joue le lecteur TikTok) et le modèle du téléphone dit ce qu'il y voit.
export const peutRegarder = () => !!pont()?.iaRegarder;
export const CONSIGNE_REGARD = 'You are given one short TikTok video: frames taken in order wherever the picture changes, '
  + 'and, if present, its sound in clips of 30 seconds, in order. Answer in three parts, in the language of the video:\n'
  + '1. Speech: transcribe what is said, verbatim, in its original language. If there is no speech (only music or silence), write "no speech".\n'
  + '2. On screen: copy every piece of text written on screen, verbatim, once each, in order.\n'
  + '3. About: two or three sentences on what the video shows and what it is about.\n'
  + 'Say only what you can hear and see; never guess.';
export function regarder(numero, { consigne = CONSIGNE_REGARD, delai = 15 * 60000, surEtape, surImages, surMorceau } = {}) {
  const p = pont();
  if (!p?.iaRegarder) return Promise.reject(new ErreurPrise('Cette version de l\'application ne sait pas encore regarder une vidéo.'));
  const id = 'rg' + Date.now().toString(36) + (n++).toString(36);
  return new Promise((resoudre, rejeter) => {
    const minuteur = setTimeout(() => { attentes.delete(id); p.iaAnnuler?.(id); rejeter(new ErreurPrise('Le regard prend trop de temps.')); }, delai);
    attentes.set(id, { texte: '', resoudre, rejeter, minuteur, surMorceau, surEtape, surImages });
    try { p.iaRegarder(id, String(numero), consigne); }
    catch (err) { attentes.delete(id); clearTimeout(minuteur); rejeter(new ErreurPrise('L\'application refuse : ' + err.message)); }
  });
}
