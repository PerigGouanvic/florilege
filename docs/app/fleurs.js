// Les fleurs écrites ailleurs (une IA, une page), que Flora attrape quand on les
// entoure avec le lasso de la pastille (flora.js, recevoirLasso).
//
// Une fleur commence par sa tête, « 🌸 Fleur · AAAA-MM-JJ HH:MM », et finit au
// 🌸 suivant. Sans sa fin (coupée par le lasso), elle attend un lasso qui la
// prenne entière : on ne plante pas un morceau. L'heure de la tête est celle
// du téléphone ; c'est là que la fleur se pose dans l'espace.

const TETE = /🌸[\s*_]*fleur\b[^\d\n]{0,12}(\d{4})-(\d{2})-(\d{2})[ T]+(\d{1,2})[:h](\d{2})[*_]*/giu;
const deux = n => String(n).padStart(2, '0');

// { fleurs: [{ t, texte }], coupees } : texte commence par la tête, remise au propre
export function fleursDans(texte) {
  const s = String(texte || '');
  const tetes = [...s.matchAll(TETE)];
  const fleurs = [];
  let coupees = 0;
  tetes.forEach((m, k) => {
    const debut = m.index + m[0].length;
    const fin = s.indexOf('🌸', debut);
    if (fin < 0 || (k + 1 < tetes.length && fin === tetes[k + 1].index)) { coupees++; return; }
    const corps = s.slice(debut, fin)
      .replace(/^[\s—–:·-]+/, '')
      .replace(/\s+(?=bourgeon\s*:)/giu, '\n')   // l'autre visage, sur sa ligne
      .split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
    if (!corps) return;
    const [a, mo, j, h, mi] = m.slice(1, 6).map(Number);
    const d = new Date(a, mo - 1, j, h, mi);
    if (d.getFullYear() !== a || d.getMonth() !== mo - 1 || d.getDate() !== j || h > 23 || mi > 59) return;
    fleurs.push({ t: d.getTime(), texte: `🌸 Fleur · ${a}-${deux(mo)}-${deux(j)} ${deux(h)}:${deux(mi)}\n${corps}` });
  });
  return { fleurs, coupees };
}

// la même fleur, lue deux fois (les blancs peuvent changer d'un regard à l'autre)
const pareil = x => String(x || '').replace(/\s+/g, ' ').trim();
const cle = f => f.t + '|' + pareil(f.texte);

// celles qui ne sont pas déjà plantées (ecrits : la liste de florilege-ecrits-v1),
// sans doublon entre elles
export function nouvelles(fleurs, ecrits = []) {
  const vues = new Set((Array.isArray(ecrits) ? ecrits : []).map(cle));
  return fleurs.filter(f => { const c = cle(f); if (vues.has(c)) return false; vues.add(c); return true; });
}

// « 16 h 04 » ; « 9 déc., 16 h 04 » si ce n'est pas aujourd'hui
export function heure(t, maintenant = Date.now()) {
  const d = new Date(t), n = new Date(maintenant);
  const h = `${d.getHours()} h ${deux(d.getMinutes())}`;
  if (d.toDateString() === n.toDateString()) return h;
  return `${d.getDate()} ${['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'][d.getMonth()]}, ${h}`;
}

// la première ligne du corps, pour la nommer
export function debut(f, max = 70) {
  const l = String(f.texte || '').split('\n')[1] || '';
  return l.length > max ? l.slice(0, max - 1).replace(/\s+\S*$/, '') + '…' : l;
}
