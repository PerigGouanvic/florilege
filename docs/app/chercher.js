// Une adresse lue par l'application pour la page (Chercheur.java) : une page n'a pas le
// droit de lire un autre site. Pour YouTube d'abord (youtube.js), puis les pages web.
//
//   chercher(url, { corps, entetes }) → Promise<{ statut, url, texte }>
//   (statut 0 : pas de réponse ; sansPont : l'application est trop ancienne, ou absente)
// Un corps : POST en JSON (l'application ne le permet que vers l'API de YouTube).

const attente = new Map();
let n = 0;
const pont = () => {
  for (const p of [window.FloraBulle, window.Florilege]) if (p && typeof p.chercher === 'function') return p;
  return null;
};
export const possible = () => !!pont();

export function chercher(url, { corps = '', entetes = null, delai = 45000 } = {}) {
  const p = pont();
  if (!p) return Promise.resolve({ statut: 0, sansPont: true });
  const id = 'c' + Date.now().toString(36) + '-' + (n++);
  return new Promise(ok => {
    const fin = setTimeout(() => { attente.delete(id); ok({ statut: 0, delai: true }); }, delai);
    attente.set(id, r => { clearTimeout(fin); ok(r && typeof r === 'object' ? r : { statut: 0 }); });
    try { p.chercher(id, String(url), corps || '', entetes ? JSON.stringify(entetes) : ''); }
    catch (_) { attente.delete(id); clearTimeout(fin); ok({ statut: 0 }); }
  });
}
// la réponse de l'application
window.florilegeChercher = (id, r) => {
  const f = attente.get(id);
  if (f) { attente.delete(id); f(r); }
};
