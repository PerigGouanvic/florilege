// La porte des jardins : la page à part (jardins.html), ouverte par-dessus la carte ou la bulle
// sans les recharger. ✕ ou le retour du téléphone la referme. L'espace n'en sait rien.
let cadre = null, dansHistorique = false;

export function ouvrir() {
  if (cadre) return;
  cadre = document.createElement('iframe');
  cadre.id = 'jardins';
  cadre.title = 'Tes jardins';
  // l'espace inventé de la visite a sa propre mémoire (visite-isolement.js)
  cadre.src = `jardins.html?dedans=1${window.florilegeVisite ? '&visite=1' : ''}`;
  // la bulle par-dessus une autre application laisse sa place à la pastille (--haut)
  cadre.style.cssText = 'position:fixed;left:0;top:var(--haut,0px);width:100%;height:calc(100% - var(--haut,0px));border:0;z-index:60;background:#0d0f14';
  document.body.appendChild(cadre);
  cadre.addEventListener('load', () => cadre?.contentWindow?.focus());
  try { history.pushState({ jardins: 1 }, ''); dansHistorique = true; } catch (_) { dansHistorique = false; }
}
function fermer() {
  if (!cadre) return;
  cadre.remove(); cadre = null; dansHistorique = false;
}
if (typeof window !== 'undefined') {
  addEventListener('popstate', fermer);
  addEventListener('message', (e) => {
    if (!cadre || e.source !== cadre.contentWindow || e.data !== 'jardins:fermer') return;
    if (dansHistorique) history.back(); else fermer();
  });
}
