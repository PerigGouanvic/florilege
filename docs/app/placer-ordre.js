// Placer les cartes dans l'ordre de la personne (Perig, 29 déc. 2026 : « je veux placer les choses comme
// il est établi qu'elles doivent être placées »).
//
// Ce qui est établi :
//   - X appartient à la personne : l'ordre des thèmes vient d'elle (sa phrase, ou ses jardins). La
//     ressemblance dit à quel thème une carte tient, jamais la gauche et la droite ;
//   - un thème réclame nettement la carte, ou s'abstient : jamais de moyenne entre deux places ;
//   - deux thèmes se la disputent, ou aucun n'en veut : elle attend à part, et Flora demande ;
//   - on n'apprend que des gestes de la personne (ses cartes, ses oui, ses non), jamais des propositions ;
//   - ni colonnes ni bords : dans la zone d'un thème, une carte penche du côté des thèmes voisins qui lui
//     ressemblent, et les zones se fondent l'une dans l'autre ; un jardin vide garde sa place vide ;
//   - ce qui a été déplacé à la main ne bouge pas, ce qui est relié reste d'un seul tenant.
//
// Logique seule : ni page, ni réseau, ni mémoire. Essais : outils/tests/test_placer_ordre.mjs.

export const REGLAGES = {
  seuil: 2,          // de combien (en écarts types, dans sa sorte) une carte doit ressortir pour un thème
  net: 0.6,          // et de combien il doit devancer le suivant
  sorteMin: 20,      // moins de cartes d'une sorte : comparées à tout l'espace
  parCouloir: 45,    // cartes par couloir (sens-x.js : « une bonne densité »)
  zoneMin: 3, vide: 14, max: 1100,
};
export const nomCle = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

// L'ordre qui sert : le plus récent des deux, la phrase (aires.js) ou les jardins (jardins.js).
// → { source, t, themes: [{ theme, l }] } (un thème sans nom : une place gardée vide) ou null
export function ordreDe({ phrase = null, jardins = null } = {}) {
  const p = phrase && phrase.themes?.length > 1 ? { source: 'phrase', t: phrase.t || 0, themes: phrase.themes.map(x => ({ theme: x.theme, l: 1 })) } : null;
  const j = jardins && jardins.jardins?.filter(x => x.nom).length > 1 ? { source: 'jardins', t: jardins.t || 0, themes: jardins.jardins.map(x => ({ theme: x.nom || '', l: x.l || 1 })) } : null;
  return p && j ? (j.t > p.t ? j : p) : p || j;
}

const norme = v => { let q = 0; for (let k = 0; k < v.length; k++) q += v[k] * v[k]; q = Math.sqrt(q) || 1; for (let k = 0; k < v.length; k++) v[k] /= q; return v; };
const scal = (a, b) => { let s = 0; for (let k = 0; k < a.length; k++) s += a[k] * b[k]; return s; };

// À quel thème chaque carte tient.
//   cartes  : [{ id, sorte, v?, sens? }] (sens : les fois d'un même événement ne comptent qu'une)
//   themes  : [{ theme, v?, pour: [id], contre: [id] }] ; v : le sens de son nom ; pour : ses cartes, dites
//             par la personne ; contre : ses non
// → Map id → { e: 'dite' | 'nette' | 'disputee' | 'part' | 'sans', t, u, notes }
//   t : le rang du thème (le plus proche, même quand il ne l'emporte pas) ; u : le suivant ; penche : -1 à 1
export function juger(cartes, themes, reglages = {}) {
  const R = { ...REGLAGES, ...reglages }, r = new Map(), dites = new Map();
  themes.forEach((th, k) => { for (const id of th.pour || []) dites.set(id, k); });
  const refus = themes.map(th => new Set(th.contre || []));
  const d = cartes.find(c => c.v && c.v.length)?.v.length || 0, avec = cartes.filter(c => d && c.v && c.v.length === d);
  // chaque sorte recentrée : ce que toutes les vidéos ont en commun n'est pas une ressemblance
  const parSorte = new Map(), uniques = new Set(), vus = new Set();
  for (const c of avec) { if (c.sens && vus.has(c.sens)) continue; if (c.sens) vus.add(c.sens); uniques.add(c); }
  const compte = new Map();
  for (const c of uniques) compte.set(c.sorte, (compte.get(c.sorte) || 0) + 1);
  const de = c => (compte.get(c.sorte) || 0) >= R.sorteMin ? c.sorte : '*';
  for (const c of avec) { const s = de(c); if (!parSorte.has(s)) parSorte.set(s, []); parSorte.get(s).push(c); }
  const centre = new Map();
  for (const [s, l] of parSorte) {
    const m = new Float64Array(d), u = l.filter(c => uniques.has(c));
    for (const c of u) { let q = 0; for (let k = 0; k < d; k++) q += c.v[k] * c.v[k]; q = Math.sqrt(q) || 1; for (let k = 0; k < d; k++) m[k] += c.v[k] / q / u.length; }
    for (const c of l) { const w = Float32Array.from(c.v); norme(w); if (u.length >= R.sorteMin) for (let k = 0; k < d; k++) w[k] -= m[k]; centre.set(c.id, norme(w)); }
  }
  // de combien chaque carte ressort pour un vecteur, dans sa sorte
  const ecarts = q => {
    const z = new Map();
    for (const l of parSorte.values()) {
      // l'ordinaire se mesure du côté de celles qui ne ressemblent pas : un thème qui remplit la vie d'une
      // personne ne doit pas passer pour l'ordinaire et cesser de ressortir
      const s = l.map(c => scal(centre.get(c.id), q)), t = Float64Array.from(s.filter((_, i) => uniques.has(l[i]))).sort();
      const m = t[Math.floor(0.5 * (t.length - 1))], e = Math.max(m - t[Math.floor(0.16 * (t.length - 1))], 1e-4);
      l.forEach((c, i) => z.set(c.id, (s[i] - m) / e));
    }
    return z;
  };
  const moyenne = ids => { const l = ids.map(id => centre.get(id)).filter(Boolean); if (!l.length) return null; const m = new Float32Array(d); for (const v of l) for (let k = 0; k < d; k++) m[k] += v[k] / l.length; return m; };
  const notes = themes.map(th => {
    const nom = th.v && th.v.length === d ? ecarts(norme(Float32Array.from(th.v))) : null;
    const pour = (th.pour || []).filter(id => centre.has(id)), p = pour.length ? moyenne(pour) : null, c = moyenne((th.contre || []).filter(id => centre.has(id)));
    if (p && c) for (let k = 0; k < d; k++) p[k] -= 0.4 * c[k];
    const siennes = p ? ecarts(norme(p)) : null;
    if (!siennes) return nom;
    if (!nom) return pour.length > 1 ? siennes : null;
    const w = Math.min(2, pour.length / 3);   // plus elle a dit de cartes, plus ce sont elles qui parlent
    return new Map([...nom].map(([id, x]) => [id, (x + w * siennes.get(id)) / (1 + w)]));
  });
  for (const c of cartes) {
    const l = [];
    if (centre.has(c.id)) notes.forEach((z, k) => { if (z && !refus[k].has(c.id)) l.push([z.get(c.id), k]); });
    l.sort((a, b) => b[0] - a[0]);
    const dite = dites.get(c.id), t = dite ?? l[0]?.[1];
    let penche = 0;
    if (t !== undefined && l.length > 1) { let s = 0, w = 0; const h = l[0][0]; for (const [z, k] of l) if (k !== t) { const p = Math.exp(z - h); w += p; s += p * Math.sign(k - t); } penche = s / (w || 1); }
    const e = dite !== undefined ? 'dite' : !l.length ? 'sans' : l[0][0] < R.seuil ? 'part' : l.length > 1 && l[0][0] - l[1][0] < R.net ? 'disputee' : 'nette';
    r.set(c.id, { e, t, u: l.find(x => x[1] !== t)?.[1], penche });
  }
  return r;
}

const hasard = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; return (h >>> 0) / 4294967296; };
// une cloche plutôt qu'une boîte : le bord d'une zone s'amincit et se mêle à la suivante
const cloche = q => { const p = Math.min(0.995, Math.max(0.005, q)); return Math.log(p / (1 - p)) / 5.3; };   // -1 à 1

// Où chaque carte se pose, en couloirs autour de 0. themes : [{ theme, l }], de gauche à droite.
// → { x: Map id → couloir, zones: [{ theme, g, l, n }], part: { g, l, n } }
export function etendre(juges, themes, reglages = {}) {
  const R = { ...REGLAGES, ...reglages }, chez = themes.map(() => []), dehors = [];
  for (const [id, j] of juges) (j.e === 'dite' || j.e === 'nette' ? chez[j.t] : dehors).push([id, j]);
  // la place d'un thème : ce qu'il lui faut, et la largeur que la personne lui a donnée
  const besoin = chez.map(l => Math.max(R.zoneMin, l.length / R.parCouloir)), moyen = besoin.reduce((a, b) => a + b, 0) / (besoin.length || 1);
  const largeurs = themes.map((th, k) => Math.max(besoin[k] * Math.max(1, th.l || 1), (th.l || 1) !== 1 || !th.theme ? moyen * (th.l || 1) : 0));
  const lp = dehors.length ? Math.max(R.zoneMin, dehors.length / R.parCouloir) : 0, tot = largeurs.reduce((a, b) => a + b, 0) + (lp ? R.vide + lp : 0);
  const k = Math.min(1, R.max / tot), x = new Map(), zones = [];
  let g = -tot * k / 2;
  const poser = (liste, a, l, cle) => {
    const tri = liste.map(([id, j]) => [id, cle(j) + 0.35 * (hasard(id) - 0.5)]).sort((p, q) => p[1] - q[1]);
    tri.forEach(([id], i) => x.set(id, Math.round(a + l / 2 + cloche((i + 0.5) / tri.length) * l * 0.6)));
  };
  themes.forEach((th, i) => { const l = largeurs[i] * k; zones.push({ theme: th.theme, g, l, n: chez[i].length }); poser(chez[i], g, l, j => j.penche); g += l; });
  // à part : à droite, après un vide ; dans le même ordre, pour que ce qui se ressemble y soit voisin
  const part = { g: g + (lp ? R.vide * k : 0), l: lp * k, n: dehors.length };
  poser(dehors, part.g, part.l, j => j.t === undefined ? themes.length / 2 : j.t + 0.5 * j.penche);
  return { x, zones, part };
}

// Ce que la personne a fait de ses mains, au moment de changer d'ordre. couloir(id) : où est la carte ;
// maillages : [[id]] (les cartes reliées) ; mains : Set des cartes déplacées à la main.
//   un ensemble qui a une carte déplacée à la main reste où il est, tout entier ;
//   les autres vont d'un bloc chez le thème de la plupart de leurs cartes, sans se déformer ; si aucun ne
//   l'emporte, ils restent où ils sont.
// → Map id → couloir (celles qu'on tient ; les autres suivent leur thème)
export function tenir({ juges, zones, couloir, maillages, mains }) {
  const r = new Map();
  for (const m of maillages) {
    const ids = m.filter(id => couloir(id) !== undefined);
    if (ids.length < 2) continue;
    const l = ids.map(couloir).sort((a, b) => a - b), mil = l[l.length >> 1];
    let vers = mil;
    if (!ids.some(id => mains.has(id))) {
      const voix = new Map();
      for (const id of ids) { const j = juges.get(id); if (j && (j.e === 'nette' || j.e === 'dite')) voix.set(j.t, (voix.get(j.t) || 0) + 1); }
      const [t, n] = [...voix].sort((a, b) => b[1] - a[1])[0] || [];
      if (n > ids.length / 3) vers = Math.round(zones[t].g + zones[t].l / 2);
    }
    for (const id of ids) r.set(id, couloir(id) + vers - mil);
  }
  for (const id of mains) if (!r.has(id) && couloir(id) !== undefined) r.set(id, couloir(id));
  return r;
}

// Où on en est. tenues : Set des cartes tenues de sa main ou par ses liens ; laissees : à part, dit par elle
export function compter(juges, { tenues = new Set(), laissees = new Set(), themes = [] } = {}) {
  const c = { total: 0, toi: 0, flora: 0, disputee: 0, part: 0, sans: 0, parTheme: themes.map(() => 0) };
  for (const [id, j] of juges) {
    c.total++;
    if (j.e === 'dite' || j.e === 'nette') c.parTheme[j.t]++;
    if (j.e === 'dite' || tenues.has(id) || laissees.has(id)) c.toi++;
    else if (j.e === 'nette') c.flora++;
    else c[j.e]++;
  }
  return c;
}
const f0 = n => n.toLocaleString('fr-CA');
export function direCompte(c) {
  const p = k => !c.total || !k ? '0 %' : k / c.total < 0.01 ? 'moins de 1 %' : `${Math.min(k === c.total ? 100 : 99, Math.round(100 * k / c.total))} %`;
  return [`**${f0(c.total)} cartes, dans ton ordre.**`,
    `- **${f0(c.toi)}** placées par toi (${p(c.toi)}) : ton oui, ta main ou tes liens ;`,
    `- **${f0(c.flora)}** placées par moi (${p(c.flora)}), parce qu'un seul thème les réclame : à toi de corriger ;`,
    `- **${f0(c.disputee)}** que deux thèmes se disputent : elles attendent à part ;`,
    `- **${f0(c.part)}** dont aucun thème ne veut : à part aussi ;`,
    `- **${f0(c.sans)}** dont je n'ai pas le sens (photos, liens seuls, pas encore lues) : à part aussi.`].join('\n');
}

const DEMANDE = /^(?:(?:ok|bon|alors|et|flora|stp|je veux|je voudrais|on peut|tu peux|peux tu|que tu|vas y) )*(?:place[rsz]?|range[rsz]?|mets|mettre|pose[rsz]?|dispose[rsz]?)(?: moi)? (?:(?:toutes )?(?:mes|les) cartes|mon espace|tout)(?: tout)? (?:dans|selon|d apres|suivant|a partir de) (?:mon ordre|l ordre de (?:ma phrase|mes (?:themes|jardins))|ma phrase|mes (?:jardins|themes))(?: (?:stp|s il te plait|merci|flora))*$/;
export const demande = texte => DEMANDE.test(nomCle(texte));
