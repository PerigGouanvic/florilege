// La prise : la seule porte entre Flora et une IA.
//
// Une prise est un objet { nom, envoyer(messages) → Promise<texte> }, où
// messages est une liste { role: 'system'|'user'|'assistant', content }.
// Rien d'OpenRouter n'existe ailleurs : une IA locale (llama.cpp dans l'APK,
// par exemple) n'aura qu'à fournir le même objet.
//
// Celle-ci parle à OpenRouter avec la clé de la personne, en n'acceptant que
// les fournisseurs qui ne gardent rien et n'entraînent pas sur les données
// (paramètre provider : data_collection 'deny', zdr true).

export const ADRESSE_OPENROUTER = 'https://openrouter.ai/api/v1/chat/completions';

export class ErreurPrise extends Error {}

function messageErreur(statut, d) {
  if (statut === 401) return 'OpenRouter n\'accepte pas cette clé. Recolle-la dans ⋯ › Outils (elle commence par sk-or-v1-).';
  if (statut === 402) return 'Le crédit OpenRouter de cette clé est épuisé.';
  if (statut === 404) return 'Aucun fournisseur de ce modèle ne garantit de ne rien garder. Écris « modèle : » suivi d\'un autre nom de modèle OpenRouter.';
  if (statut === 429) return 'Trop de demandes pour l\'instant : réessaie dans un moment.';
  const detail = String(d?.error?.message || '').slice(0, 160);
  return `L'IA a répondu par une erreur (${statut})` + (detail ? ` : ${detail}` : '.');
}

// Une clé copiée depuis un courriel ou une page peut porter des caractères
// invisibles (espace insécable, saut de ligne, espace de largeur nulle) :
// le navigateur refuse alors d'envoyer la demande, sans dire pourquoi.
export const nettoyerCle = c => String(c || '').replace(/[^\x21-\x7E]/g, '');

// Les replis, dans l'ordre, quand le modèle choisi n'a aucun fournisseur sans
// rétention : OpenRouter essaie la liste (paramètre models). Vérifiés dans la
// liste des points d'accès sans rétention d'OpenRouter, 2 déc. 2026.
export const REPLIS = ['deepseek/deepseek-v3.2', 'google/gemma-4-31b-it', 'meta-llama/llama-3.3-70b-instruct'];

export function priseOpenRouter({ cle, modele, confidentialite = 'stricte', fetch: f = globalThis.fetch?.bind(globalThis), delai = 60000 }) {
  return {
    nom: 'openrouter:' + modele,
    async envoyer(messages) {
      const ctl = typeof AbortController === 'function' ? new AbortController() : null;
      const minuteur = ctl && setTimeout(() => ctl.abort(), delai);
      let r;
      try {
        r = await f(ADRESSE_OPENROUTER, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + nettoyerCle(cle) },
          body: JSON.stringify({
            models: [modele, ...REPLIS.filter(m => m !== modele)].slice(0, 3), messages, temperature: 0.4, max_tokens: 2000,
            // jamais de fournisseur qui entraîne ; sans aucune rétention, sauf si la personne
            // a permis la conservation de sécurité (Gemini par Google)
            provider: confidentialite === 'securite' ? { data_collection: 'deny' } : { data_collection: 'deny', zdr: true },
          }),
          signal: ctl?.signal,
        });
      } catch (e) {
        // la raison exacte, pour comprendre sur le téléphone sans console
        throw new ErreurPrise(e?.name === 'AbortError' ? 'L\'IA met trop de temps à répondre.'
          : `Pas de réseau, ou l'IA est injoignable (${String(e?.message || e).slice(0, 120)}).`);
      } finally { clearTimeout(minuteur); }
      let d = null;
      try { d = await r.json(); } catch (_) { /* rien */ }
      if (!r.ok) throw new ErreurPrise(messageErreur(r.status, d));
      const texte = d?.choices?.[0]?.message?.content;
      if (typeof texte !== 'string' || !texte.trim()) throw new ErreurPrise('L\'IA n\'a rien répondu.');
      return texte;
    },
  };
}
