// L'espace inventé de la visite (?visite=1) : un espace fictif où Flora montre
// ce qu'elle sait faire (Perig, 10 déc. : « toute la visite là-bas », « oublié
// en sortant »). Script ordinaire, lu avant les modules (index.html) : tout ce
// que la page garde dans le téléphone (localStorage, indexedDB) y est mis à
// part, sous un préfixe ; l'espace de la personne n'est ni lu ni touché.
//
// - ?visite=1&neuve=1 (posé par le guide en entrant) : on repart propre ;
//   « neuve » est ensuite retiré de l'adresse, pour qu'un rechargement garde
//   la visite en cours.
// - Restent partagés avec l'espace de la personne : l'état du guide (vus,
//   reprise, favoris, essais), la clé et le choix du cerveau de Flora, la place
//   de la pastille.
// - window.florilegeVisite : { retour, sortir() } ; sortir efface tout et
//   ramène à l'espace d'où l'on venait.
(function () {
  const params = new URLSearchParams(location.search);
  const PREFIXE = 'visite:';          // les clés de l'espace inventé
  const PREFIXE_BASE = 'visite-';     // ses bases indexedDB
  const CLE_BASES = PREFIXE + '__bases';             // les bases ouvertes, pour les effacer
  const CLE_RETOUR = 'florilege-visite-retour';      // d'où l'on venait (dans l'espace réel)
  const CLE_RENTREE = 'florilege-visite-rentree';    // on vient de rentrer : Flora le dit (guide.js)
  const PARTAGEES = new Set([
    'florilege-guide', 'florilege-guide-etat', 'florilege-guide-essais',
    'florilege-flora-cle-openrouter', 'florilege-flora-cerveau', 'florilege-flora-modele', 'florilege-flora-confidentialite',
    'florilege-flora-pos', CLE_RETOUR, CLE_RENTREE,
  ]);
  const vrai = window.localStorage;
  const vraiIDB = window.indexedDB;
  const cle = k => PARTAGEES.has(String(k)) ? String(k) : PREFIXE + k;
  let sorti = false;   // en partant, la page écrit encore (la caméra…) : plus rien n'est gardé

  function nettoyer() {
    const aOter = [];
    for (let i = 0; i < vrai.length; i++) { const k = vrai.key(i); if (k && k.startsWith(PREFIXE)) aOter.push(k); }
    let bases = [];
    try { bases = JSON.parse(vrai.getItem(CLE_BASES)) || []; } catch (_) { /* rien */ }
    for (const k of aOter) vrai.removeItem(k);
    // une ouverture qui suit l'effacement d'une base attend qu'il soit fini (même nom)
    for (const b of bases) { try { vraiIDB.deleteDatabase(PREFIXE_BASE + b); } catch (_) { /* rien */ } }
  }
  // Dans l'espace de la personne : un reste de visite (sortie brusque) est oublié, et rien d'autre ne change.
  if (params.get('visite') !== '1') {
    try {
      let reste = false;
      for (let i = 0; i < vrai.length && !reste; i++) reste = String(vrai.key(i)).startsWith(PREFIXE);
      if (reste) nettoyer();
    } catch (_) { /* rien */ }
    return;
  }
  if (params.get('neuve') === '1') {
    nettoyer();
    params.delete('neuve');
    const q = params.toString();
    history.replaceState(history.state, '', location.pathname + (q ? '?' + q : '') + location.hash);
  }

  // ── localStorage : les clés de la page, sous le préfixe ──
  const propres = () => {
    const l = [];
    for (let i = 0; i < vrai.length; i++) {
      const k = vrai.key(i);
      if (k && k.startsWith(PREFIXE) && k !== CLE_BASES) l.push(k.slice(PREFIXE.length));
      else if (k && PARTAGEES.has(k)) l.push(k);
    }
    return l;
  };
  const fausse = {
    getItem: k => vrai.getItem(cle(k)),
    setItem: (k, v) => { if (!sorti || PARTAGEES.has(String(k))) vrai.setItem(cle(k), String(v)); },
    removeItem: k => vrai.removeItem(cle(k)),
    key: i => propres()[i] ?? null,
    get length() { return propres().length; },
    clear: () => { for (const k of propres()) if (!PARTAGEES.has(k)) vrai.removeItem(PREFIXE + k); },
  };
  Object.defineProperty(window, 'localStorage', { configurable: true, get: () => fausse });

  // ── indexedDB : les bases de la page, sous le préfixe ──
  function noter(nom) {
    let bases = [];
    try { bases = JSON.parse(vrai.getItem(CLE_BASES)) || []; } catch (_) { /* rien */ }
    if (!bases.includes(nom)) { bases.push(nom); vrai.setItem(CLE_BASES, JSON.stringify(bases)); }
  }
  const fauxIDB = {
    // noter même après la sortie : l'espace réel l'effacera en se rouvrant
    open(nom, version) { noter(String(nom)); return version === undefined ? vraiIDB.open(PREFIXE_BASE + nom) : vraiIDB.open(PREFIXE_BASE + nom, version); },
    deleteDatabase: nom => vraiIDB.deleteDatabase(PREFIXE_BASE + nom),
    cmp: (a, b) => vraiIDB.cmp(a, b),
    databases: () => vraiIDB.databases().then(l => l.filter(d => d.name.startsWith(PREFIXE_BASE))
      .map(d => ({ ...d, name: d.name.slice(PREFIXE_BASE.length) }))),
  };
  Object.defineProperty(window, 'indexedDB', { configurable: true, get: () => fauxIDB });

  // ── sortir : tout est oublié, retour à l'espace d'où l'on venait ──
  const retour = vrai.getItem(CLE_RETOUR) || location.pathname;
  window.florilegeVisite = {
    retour,
    sortir() { sorti = true; nettoyer(); vrai.removeItem(CLE_RETOUR); vrai.setItem(CLE_RENTREE, '1'); location.href = retour; },
  };
  // toujours visible : on sait qu'on est dans un espace inventé, et comment en sortir
  addEventListener('DOMContentLoaded', () => {
    // ce qui ferait entrer les vraies données (la page d'importation n'est pas mise à part) : caché
    const st = document.createElement('style');
    st.textContent = 'html.visite a[href^="export.html"], html.visite #agenda, html.visite #sauvegarde { display: none !important; }';
    document.head.append(st);
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'visite-sortir';
    b.textContent = 'Espace inventé · Rentrer chez moi';
    b.style.cssText = 'position:fixed;top:calc(env(safe-area-inset-top, 0px) + 6px);left:50%;transform:translateX(-50%);z-index:40;'
      + 'font:600 12px system-ui,sans-serif;color:#1a1408;background:rgba(255,214,120,0.92);border:0;border-radius:14px;'
      + 'padding:5px 12px;box-shadow:0 2px 10px rgba(0,0,0,0.45);white-space:nowrap';
    b.addEventListener('click', e => { e.stopPropagation(); window.florilegeVisite.sortir(); });
    document.body.append(b);
  });
  document.documentElement.classList.add('visite');
})();
