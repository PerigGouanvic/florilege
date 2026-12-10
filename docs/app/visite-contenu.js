// Le contenu inventé de l'espace de la visite (visite-isolement.js) : posé en
// entrant, avant que la carte ne lise ce qu'elle garde (premier import de
// florilege.js : l'agenda et les écrits sont lus dès le chargement des modules).
// Écrits et agenda : tout de suite (localStorage) ; conversations et corps :
// dans les bases (contenuPret, attendu avant de lire les conversations).
// Hors de la visite : rien.
import { contenu } from './donnees/visite.js?v=1';
import * as conversations from './conversations.js?v=20261203-0500';
import * as corps from './corps.js?v=20261206-2300';

const CLE_SEMEE = 'florilege-visite-semee';
let pret = Promise.resolve(false);
if (typeof window !== 'undefined' && window.florilegeVisite) {
  try {
    if (!localStorage.getItem(CLE_SEMEE)) {
      localStorage.setItem(CLE_SEMEE, String(Date.now()));
      const c = contenu(Date.now());
      localStorage.setItem('florilege-ecrits-v1', JSON.stringify(c.ecrits));
      localStorage.setItem('florilege-agenda-v1', JSON.stringify(c.agenda));
      pret = (async () => {
        await conversations.ranger(JSON.stringify(c.conversations), 'visite');
        const lignes = [{ format: corps.FORMAT, n: c.corps.length }, ...c.corps].map(x => JSON.stringify(x)).join('\n');
        await corps.ranger(new Blob([lignes], { type: 'application/x-ndjson' }));
        return true;
      })().catch(() => false);
    }
  } catch (_) { /* rien : la visite sans contenu inventé */ }
}
export const contenuPret = pret;

// Les photos inventées ne sont pas gardées (comme les vraies, elles vivent en mémoire) :
// la carte les ajoute à ce qu'elle pose, datées depuis l'entrée dans la visite.
export function photosDeLaVisite() {
  if (typeof window === 'undefined' || !window.florilegeVisite) return [];
  try { return contenu(+localStorage.getItem(CLE_SEMEE) || Date.now()).photos; } catch (_) { return []; }
}
