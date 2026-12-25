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

// Ce qui passe tout seul en attendant un peu : trop de demandes, ou une panne du fournisseur.
const PASSAGER = new Set([408, 425, 429, 500, 502, 503, 504, 520, 522, 524, 529]);
const attendre = ms => new Promise(r => setTimeout(r, ms));

// trace : un objet du cerveau, où noter ce qui s'est passé (le modèle qui a vraiment répondu, les jetons)
export function priseOpenRouter({ cle, modele, confidentialite = 'stricte', fetch: f = globalThis.fetch?.bind(globalThis), delai = 60000, pause = 1500, essais = 2 }) {
  async function une(messages, trace) {
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const minuteur = ctl && setTimeout(() => ctl.abort(), delai);
    let r, d = null;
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
      // le délai vaut aussi pour la réponse : elle peut commencer, puis ne jamais finir
      try { d = await r.json(); } catch (e) { if (e?.name === 'AbortError') throw e; }
    } catch (e) {
      // la raison exacte, pour comprendre sur le téléphone sans console
      throw new ErreurPrise(e?.name === 'AbortError' ? 'L\'IA met trop de temps à répondre.'
        : `Pas de réseau, ou l'IA est injoignable (${String(e?.message || e).slice(0, 120)}).`);
    } finally { clearTimeout(minuteur); }
    // OpenRouter rend parfois l'erreur du fournisseur dans une réponse 200
    const statut = r.ok && d?.error ? Number(d.error.code) || 502 : r.status;
    if (!r.ok || d?.error) throw Object.assign(new ErreurPrise(messageErreur(statut, d)), { statut });
    const c = d?.choices?.[0], texte = c?.message?.content;
    if (typeof texte !== 'string' || !texte.trim()) throw Object.assign(new ErreurPrise('L\'IA n\'a rien répondu.'), { statut: 502 });
    if (trace) { trace.modele = d.model || modele; trace.jetons = (trace.jetons || 0) + (d.usage?.total_tokens || 0); if (c.finish_reason === 'length') trace.coupee = true; }
    return texte;
  }
  return {
    nom: 'openrouter:' + modele,
    // une panne passagère : on attend un peu, on réessaie une fois, sans le dire
    async envoyer(messages, trace) {
      for (let k = 1; ; k++) {
        try { return await une(messages, trace); }
        catch (e) { if (k >= essais || !PASSAGER.has(e?.statut)) throw e; await attendre(pause * k); }
      }
    },
  };
}
