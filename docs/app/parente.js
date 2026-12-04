// La parenté : quelles conversations parlent d'un passage, et où.
//
// À quoi ça sert : quand on touche un passage d'une conversation, celles qui
// en parlent viennent (fenêtres à roulette). Ce module ne sait que mesurer ;
// le mouvement, lui, ne connaît que l'interface :
//
//   const p = creerParente({ conversations, lireCorps });
//   await p.parents(texte, { exclure: uuid, max: 12 })
//     → [{ uuid, score (0 à 1, la plus parente vaut 1), tour (numéro du tour qui répond, ou -1) }]
//
// Pour l'instant, la parenté se mesure aux mots partagés (grossier, en
// attendant les vecteurs) : d'abord sur ce que la carte sait de chaque
// conversation (titre, question, début de réponse), puis, pour les mieux
// placées, tour par tour dans leur corps. Les vecteurs prendront la place de
// cette mesure sans rien changer à l'interface.

// Mots trop communs pour dire une parenté (français, anglais).
const VIDES = new Set(`
alors aussi mieux jour jours chaque toujours jamais rien peu beaucoup trop assez deja ainsi apres avant fois quelque quelques plutot cette ceci chez donc puis vraiment encore bon bonne bien merci oui non autre autres avant avec avoir bien cela celle celui cette ceux chaque comme comment dans depuis donc dont elle elles encore entre etre fait faire faut leur leurs mais meme moins notre nous peut plus pour pourquoi quand quel quelle quelles quels sans selon sera sont sous tous tout toute toutes tres une vers votre vous peux veux suis etait ont sur par pas que qui quoi ses son sa les des aux est cest ceci voici voila ici
about after again always never thing things really well good thanks there yes also been being between both could does doing each from have having here into just like make more most much only other over same should some such than that their them then there these they this those through very what when where which while will with would your yours
`.trim().split(/\s+/));

// Un texte → ses mots, en minuscules, sans accents, d'au moins quatre lettres.
export function mots(texte) {
  const r = [];
  const t = String(texte || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  for (const m of t.matchAll(/[a-z0-9]{4,}/g)) {
    const w = m[0];
    if (VIDES.has(w) || /^\d+$/.test(w)) continue;
    r.push(w.length > 6 ? w.slice(0, 6 + Math.floor((w.length - 6) / 2)) : w);   // une racine grossière : « courir », « courses »
  }
  return r;
}
const ensemble = texte => new Set(mots(texte));

// La parenté de deux ensembles de mots, pondérée par la rareté (idf).
function proximite(appel, doc, idf) {
  let commun = 0, total = 0;
  for (const w of appel) { const p = idf(w); total += p; if (doc.has(w)) commun += p; }
  return total ? commun / total : 0;
}

export function creerParente({ conversations, lireCorps = async () => null }) {
  let index = null;
  function construire() {
    const docs = conversations().map(c => ({ uuid: c.uuid, mots: ensemble(`${c.titre} ${c.titre} ${c.question || ''} ${c.verso || ''}`) }));
    const df = new Map();
    for (const d of docs) for (const w of d.mots) df.set(w, (df.get(w) || 0) + 1);
    const n = docs.length || 1;
    index = { docs, idf: w => Math.log(1 + n / (1 + (df.get(w) || 0))), n: docs.length };
  }

  async function parents(texte, { exclure = '', max = 12, lus = 24 } = {}) {
    if (!index || index.n !== conversations().length) construire();
    const appel = ensemble(texte);
    if (!appel.size) return [];
    // 1. sur ce que la carte sait de chaque conversation
    const premiers = [];
    for (const d of index.docs) {
      if (d.uuid === exclure) continue;
      const s = proximite(appel, d.mots, index.idf);
      if (s > 0) premiers.push({ uuid: d.uuid, s });
    }
    premiers.sort((a, b) => b.s - a.s);
    // 2. pour les mieux placées, le tour qui répond, dans le corps
    const r = [];
    for (const p of premiers.slice(0, lus)) {
      let tour = -1, meilleur = 0;
      const tours = await lireCorps(p.uuid);
      if (tours) tours.forEach(([, md], k) => {
        const s = proximite(appel, ensemble(md), index.idf);
        if (s > meilleur + 1e-9) { meilleur = s; tour = k; }
      });
      r.push({ uuid: p.uuid, brut: p.s * 0.5 + meilleur * 0.5 + (tours ? 0 : p.s * 0.5), tour });
    }
    r.sort((a, b) => b.brut - a.brut);
    const haut = r[0]?.brut || 1;
    return r.slice(0, max).map(x => ({ uuid: x.uuid, score: x.brut / haut, tour: x.tour }));
  }

  return { parents, oublier: () => { index = null; } };
}
