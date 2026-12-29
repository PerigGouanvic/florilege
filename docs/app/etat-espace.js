// Où en est l'espace, pour de vrai (Perig, 29 déc. 2026 : « une fonctionnalité qui permette de savoir où
// on en est pour de vrai. J'en peux plus de naviguer à vue »).
//
// Chaque carte est dans un seul état, et leur somme est le total : rien ne manque, rien ne compte deux fois.
//   reliee  : elle a au moins un lien fait ou accepté par la personne ;
//   prete   : Flora en lit le sens, elle n'est reliée à rien : elle peut se ranger ;
//   attente : elle a un texte, mais pas encore de vecteur : Flora ne l'a pas lue ;
//   muette  : rien à lire (une photo, un lien sans aperçu, une vidéo sans légende).
// Pur : les cartes arrivent toutes lues (florilege.js). Essais : outils/tests/test_etat_espace.mjs.

const JOUR = 86400000;
export const ETATS = ['reliee', 'prete', 'attente', 'muette'];
export const etatDe = c => c.reliee ? 'reliee' : c.vecteur ? 'prete' : c.texte ? 'attente' : 'muette';

// cartes : [{ t, sorte, reliee, vecteur, texte }] ; le futur (l'agenda à venir) ne compte pas
export function bilan(cartes, maintenant = Date.now()) {
  const minuit = new Date(maintenant); minuit.setHours(0, 0, 0, 0);
  const vide = () => ({ total: 0, reliee: 0, prete: 0, attente: 0, muette: 0 });
  const il = j => { const d = new Date(minuit); d.setDate(d.getDate() - j); return d.getTime(); };
  const temps = [
    { nom: 'Depuis trois jours', debut: il(3), ...vide() },
    { nom: 'Le reste du mois', debut: il(30), ...vide() },
    { nom: 'Le reste de l\'année', debut: il(365), ...vide() },
    { nom: 'Plus ancien', debut: -Infinity, ...vide() }];
  const tout = vide(), sortes = Object.fromEntries(ETATS.map(e => [e, {}]));
  for (const c of cartes) {
    if (!(c.t <= maintenant)) continue;
    const e = etatDe(c), p = temps.find(x => c.t >= x.debut);
    tout.total++; tout[e]++; p.total++; p[e]++;
    sortes[e][c.sorte] = (sortes[e][c.sorte] || 0) + 1;
  }
  return { tout, temps, sortes };
}

const n = x => x.toLocaleString('fr-CA');
const pluriel = (s, k) => k < 2 ? s : s.split(' ').map((m, i) => i === 0 || m === 'partagée' || m === 'reçue' ? m + 's' : m).join(' ');
const lesSortes = o => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([s, k]) => `${n(k)} ${pluriel(s, k)}`).join(', ');
// jamais « 0 % » pour quelques-unes, ni « 100 % » quand il en reste
export const part = (k, sur) => !k || !sur ? '0 %' : k === sur ? '100 %' : k / sur < 0.01 ? 'moins de 1 %' : `${Math.min(99, Math.round(100 * k / sur))} %`;

// avant : le dernier bilan gardé d'un autre jour ({ quand, total, reliee }), pour voir ce qui bouge
export function dire(b, { avant = null, jour = t => new Date(t).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long' }) } = {}) {
  const t = b.tout;
  if (!t.total) return 'Ton espace est vide.';
  const s = (k, un, des) => k > 1 ? des : un;
  const l = [`**${n(t.total)} ${s(t.total, 'carte', 'cartes')} dans ton espace.**`,
    `- **${n(t.reliee)} ${s(t.reliee, 'reliée', 'reliées')}** à d'autres (${part(t.reliee, t.total)}) ;`,
    `- **${n(t.prete)} ${s(t.prete, 'prête', 'prêtes')} à ranger** : j'en lis le sens, elles ne sont reliées à rien ;`,
    `- **${n(t.attente)} que je n'ai pas encore ${s(t.attente, 'lue', 'lues')}**${t.attente ? ` : ${lesSortes(b.sortes.attente)}` : ''} ;`,
    `- **${n(t.muette)} sans rien à lire**${t.muette ? ` : ${lesSortes(b.sortes.muette)}` : ''}.`, ''];
  for (const p of b.temps) if (p.total) l.push(`**${p.nom}** : ${n(p.total)}, dont ${[p.reliee && `${n(p.reliee)} ${s(p.reliee, 'reliée', 'reliées')}`, p.prete && `${n(p.prete)} à ranger`, p.attente && `${n(p.attente)} à lire`, p.muette && `${n(p.muette)} sans rien à lire`].filter(Boolean).join(', ')}.`, '');
  if (avant) {
    const dr = t.reliee - avant.reliee, dt = t.total - avant.total, signe = x => (x > 0 ? '+' : x < 0 ? '−' : '') + n(Math.abs(x));
    l.push(dr || dt ? `Depuis le ${jour(avant.quand)} : ${signe(dr)} ${s(Math.abs(dr), 'reliée', 'reliées')}, ${signe(dt)} ${s(Math.abs(dt), 'carte', 'cartes')}.` : `Rien n'a bougé depuis le ${jour(avant.quand)}.`);
  }
  return l.join('\n').trim();
}

// ce qu'on peut faire ensuite : le plus récent qui a de quoi se ranger, puis ce qui attend d'être lu
export function suites(b) {
  const p = b.temps.slice(0, 2).findIndex(x => x.prete > 1), c = [];   // jamais au-delà d'un mois (Perig, 29 déc.)
  if (p >= 0) c.push([`ranger:${p}`, `Ranger : ${b.temps[p].nom.toLowerCase()} (${n(b.temps[p].prete)})`]);
  if (b.tout.attente) c.push(['lire', `Lire celles qui attendent (${n(b.tout.attente)})`]);
  return c;
}

// un bilan par jour, le dernier mois
export function garder(liste, b, maintenant = Date.now()) {
  const jour = t => new Date(t).toDateString(), l = (Array.isArray(liste) ? liste : []).filter(x => x && Number.isFinite(x.quand) && x.quand <= maintenant && jour(x.quand) !== jour(maintenant));
  return { avant: l.at(-1) || null, liste: [...l, { quand: maintenant, total: b.tout.total, reliee: b.tout.reliee }].filter(x => maintenant - x.quand < 31 * JOUR) };
}

// « où en est mon espace ? », « l'état de mon espace », « mon espace est un bordel »
const LIEU = '(?:(?:mon|l|ton|cet) espace|ma carte|mon florilege|mes cartes)';
const DEMANDE = new RegExp(` (?:ou en (?:est|sont|suis je dans|est on dans|on est dans) ${LIEU}|ou (?:j|on) en (?:suis|est) (?:dans|avec) ${LIEU}|(?:etat|bilan|portrait) (?:reel )?(?:de|des|du) (?:${LIEU}|lieux)|${LIEU} (?:est|c est|sont) (?:\\w+ ){0,3}(?:bordel|desordre|fouillis|chaos|foutoir|bazar)) `);
export function demande(texte) {
  const p = ` ${String(texte || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
  return p.split(' ').length <= 18 && DEMANDE.test(p);
}
