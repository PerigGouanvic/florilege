// « Approche-moi toutes les cartes qui parlent de X » (Perig, 22 déc. 2026) : pour lier deux
// cartes éloignées, Flora les rapproche d'abord par le sens, puis on touche les deux.
//
// Dit en toutes lettres, sans passer par l'IA qui converse ni demander « Oui » : la recherche se
// fait par le sens (florilege.js, echosParLeSens ; sinon par les mots), et les cartes viennent
// autour de celle qu'on regarde, comme les sœurs. Ici, la logique seule : comprendre la phrase,
// donner la page. Essai : outils/tests/test_approcher.mjs.

export const PAR_PAGE = 6;   // cartes autour de celle du milieu : assez grandes pour les lire et les toucher

const plat = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const SORTES = { note: 'note', conversation: 'conv', echange: 'conv', video: 'video', tiktok: 'video', photo: 'photo', image: 'photo' };

const AVANT = '(?:(?:ok|bon|alors|et|flora|stp|s[ \']il te plait|maintenant)[ ,]+)*'
  + '(?:(?:est[ -]ce que )?(?:tu peux|peux[ -]tu|tu pourrais|pourrais[ -]tu|tu veux|veux[ -]tu|je veux que tu|je voudrais que tu|j[ \']aimerais que tu) (?:bien )?)?';
const VERBE = '(?:(?:me|m[ \']|nous) ?)?(?:rapproche[rs]?|approche[rs]?|rassemble[rs]?|reuni[rst]|reunisse[s]?|amene[rs]?|ramene[rs]?|apporte[rs]?|(?:fai[st]|faire|fasses) venir|appelle[rs]?|appeler)(?:[ -](?:moi|nous))?(?: (?:ici|pres de moi|a cote|autour de moi|vers moi))?';
const QUOI = '(?:(?:a|de) )?(?:tou(?:te|t)?s? )?(?:(?:les|mes|des|ces|de) |l[ \']ensemble des )?(?:(cartes?|elements?|choses|celles?|ceux|tout ce|ce|notes?|conversations?|echanges?|videos?|tiktoks?|photos?|images?) )';
const LIEN = '(?:que j[ \']ai (?:(?:ecrit|note|garde|dit|mis) )?(?:sur |a propos de )|qui (?:me )?(?:parle(?:nt)?|traite(?:nt)?|discute(?:nt)?) (?:de |d[ \']|du |des )|qui (?:concerne(?:nt)?|touche(?:nt)?|evoque(?:nt)?|mentionne(?:nt)?) |(?:ou|dans lesquelles) (?:il est question|on parle|je parle|ca parle) (?:de |d[ \']|du |des )|(?:a propos|au sujet|autour) (?:de |d[ \']|du |des )|sur |liees? (?:a |au |aux )|reliees? (?:a |au |aux )|en rapport avec |qui ont rapport (?:a |au |aux |avec ))';
const DEMANDE = new RegExp(`^${AVANT}${VERBE} ${QUOI}${LIEN}(.+)$`);

// → { sujet, sorte } ; sorte : null (toutes), 'note', 'conv', 'video' ou 'photo' ; null si ce n'en est pas une
export function demande(texte) {
  const brut = String(texte || '').replace(/’/g, "'").replace(/\s+/g, ' ').trim().normalize('NFC');
  const p = plat(brut);
  if (p.length !== brut.length) return null;   // (une lettre qui se défait en deux : on laisse à l'IA)
  const m = DEMANDE.exec(p);
  if (!m) return null;
  // le sujet, repris dans la phrase d'origine, avec ses accents
  const sujet = brut.slice(p.length - m[2].length).replace(/[\s,]*(?:s'il te pla[iî]t|stp|merci|flora)?[\s.!?…]*$/i, '').replace(/^(?:l'|le |la |les )/i, '').trim();
  if (sujet.length < 2) return null;
  return { sujet, sorte: SORTES[m[1].replace(/s$/, '')] || null };
}

// « de X, Y et Z » : trois sujets, cherchés chacun ; « de X et Y », sans virgule, reste un seul.
export function sujets(sujet) {
  if (!sujet.includes(',')) return [sujet];
  const l = sujet.split(/\s*,\s*(?:et |ou )?|\s+(?:et|ou)\s+/i).map(x => x.replace(/^(?:de |du |des |d')?(?:l'|le |la |les )?/i, '').trim()).filter(x => x.length > 1);
  return l.length ? [...new Set(l)] : [sujet];
}
// Les trouvailles de plusieurs sujets en une liste : la meilleure note de chacune, un peu plus
// pour celle qui parle de plusieurs ; la plus proche d'abord.
export function reunir(listes) {
  const m = new Map();
  for (const l of listes) for (const x of l) {
    const a = m.get(x.i);
    if (!a) m.set(x.i, { ...x }); else { const s = Math.max(a.score, x.score) + 0.1; m.set(x.i, { ...(x.score > a.score ? x : a), score: s }); }
  }
  return [...m.values()].sort((a, b) => b.score - a.score);
}

// La page k d'une liste rangée de la plus proche à la moins proche : { ici, k, de, a, total, suite }
export function page(liste, k, n = PAR_PAGE) {
  const pages = Math.max(1, Math.ceil(liste.length / n)), q = ((k % pages) + pages) % pages;
  const ici = liste.slice(q * n, q * n + n);
  return { ici, k: q, de: ici.length ? q * n + 1 : 0, a: q * n + ici.length, total: liste.length, suite: pages > 1 };
}

// Où elles se posent, à l'écran (pixels) : celle du milieu, et n autour, chacune entière, sans se
// recouvrir, hors de la barre du bas (bas : ce qu'elle prend). Écran debout : une rangée au-dessus,
// une au-dessous ; couché : à gauche et à droite. La première place est la plus haute à gauche.
// rapport : largeur / hauteur d'une carte. → { milieu: { x, y, h }, places: [{ x, y, h }] } (centres)
// egales : deux cartes de même taille (une visite, qu'on vient lire) : une seule rangée, au-dessus ou à gauche.
export function placer(n, { w, h, bas = 0, haut = 0, rapport = 0.57, ecart = 10, egales = false }) {
  const H = h - bas - haut, n1 = Math.ceil(n / 2), n2 = n - n1;
  const rang = (combien, hc) => Array.from({ length: combien }, (_, k) => (k - (combien - 1) / 2) * (hc * rapport + ecart));
  if (egales && n === 1) {
    const debout = w <= h, c = debout ? Math.min((H - 3 * ecart) / 2, (w - 2 * ecart) / rapport) : Math.min(H - 2 * ecart, (w - 3 * ecart) / 2 / rapport), d = (debout ? c : c * rapport) / 2 + ecart / 2;
    return debout ? { milieu: { x: w / 2, y: haut + H / 2 + d, h: c }, places: [{ x: w / 2, y: haut + H / 2 - d, h: c }] }
      : { milieu: { x: w / 2 + d, y: haut + H / 2, h: c }, places: [{ x: w / 2 - d, y: haut + H / 2, h: c }] };
  }
  if (w <= h) {
    const rangees = n2 ? 2 : 1;
    const hc = Math.min((H - ecart * (rangees + 1)) / (rangees + 1.4), ((w - ecart * (n1 + 1)) / n1) / rapport);
    const hm = Math.min(hc * 1.8, H - rangees * (hc + ecart) - 2 * ecart, (w - 2 * ecart) / rapport);
    const tout = hm + rangees * (hc + ecart), y0 = haut + (H - tout) / 2;
    const ym = y0 + hc + ecart + hm / 2;
    return { milieu: { x: w / 2, y: ym, h: hm }, places: [
      ...rang(n1, hc).map(dx => ({ x: w / 2 + dx, y: y0 + hc / 2, h: hc })),
      ...rang(n2, hc).map(dx => ({ x: w / 2 + dx, y: ym + hm / 2 + ecart + hc / 2, h: hc }))] };
  }
  const y = haut + H / 2, hm = Math.min(H - 2 * ecart, (w - ecart * (2 * n1 + 2)) / (1 + 2 * n1 / 1.4) / rapport), hc = hm / 1.4;
  const cote = (combien, s) => Array.from({ length: combien }, (_, k) => w / 2 + s * (hm * rapport / 2 + ecart + hc * rapport / 2 + k * (hc * rapport + ecart)));
  return { milieu: { x: w / 2, y, h: hm }, places: [...cote(n1, -1).reverse(), ...cote(n2, 1)].map(x => ({ x, y, h: hc })) };
}
