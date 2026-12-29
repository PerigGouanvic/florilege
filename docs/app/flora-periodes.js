// Les périodes dites avec des mots : « juin 2026 », « la semaine dernière », « l'été
// 2025 », « il y a deux ans », « 2022-2023 » → [premier instant, dernier instant], à
// l'heure du téléphone.
//
// Une IA faible compte mal les jours (« la semaine dernière » devient n'importe quoi).
// Elle recopie donc les mots de la personne, et Florilège compte. Logique seule, sans la
// page : essai outils/tests/test_flora_periodes.mjs.

const J = 864e5;
const plat = t => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[’']/g, ' ').replace(/([a-z])-(?=[a-z])/g, '$1 ').replace(/[«»"“”.,;!?()]/g, ' ').replace(/\s+/g, ' ').trim();

const MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
const ABREGE = { janv: 0, jan: 0, fev: 1, fevr: 1, avr: 3, juil: 6, sept: 8, sep: 8, oct: 9, nov: 10, dec: 11,
  january: 0, february: 1, march: 2, april: 3, may: 4, june: 5, july: 6, august: 7, september: 8, october: 9, november: 10, december: 11 };
const RE_MOIS = '(' + [...MOIS, ...Object.keys(ABREGE)].sort((a, b) => b.length - a.length).join('|') + ')';
const moisDe = m => { const k = MOIS.indexOf(m); return k >= 0 ? k : ABREGE[m]; };
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const NOMBRES = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, quinze: 15, vingt: 20, trente: 30, quelques: 3 };
const RE_N = '(\\d+|' + Object.keys(NOMBRES).join('|') + ')';
const nombre = s => /^\d+$/.test(s) ? +s : NOMBRES[s];

const debutJour = (a, m, j) => new Date(a, m, j).getTime();
const jours = (a, m, j, n = 1) => [debutJour(a, m, j), debutJour(a, m, j + n) - 1];
const leMois = (a, m) => [debutJour(a, m, 1), debutJour(a, m + 1, 1) - 1];
const lAnnee = a => [debutJour(a, 0, 1), debutJour(a + 1, 0, 1) - 1];
// l'hiver 2025 : celui qui commence en décembre 2024 (celui qu'on a vécu surtout en 2025)
const saison = (nom, a) => nom === 'printemps' ? [debutJour(a, 2, 20), debutJour(a, 5, 21) - 1] : nom === 'ete' ? [debutJour(a, 5, 21), debutJour(a, 8, 22) - 1]
  : nom === 'automne' ? [debutJour(a, 8, 22), debutJour(a, 11, 21) - 1] : [debutJour(a - 1, 11, 21), debutJour(a, 2, 20) - 1];

// les fêtes : celle de l'année dite, sinon la plus récente (ou celle qui vient dans dix jours)
function paques(a) { const b = a % 19, c = Math.floor(a / 100), d = a % 100, h = (19 * b + c - Math.floor(c / 4) - Math.floor((c - Math.floor((c + 8) / 25) + 1) / 3) + 15) % 30, l = (32 + 2 * (c % 4) + 2 * Math.floor(d / 4) - h - d % 4) % 7, m = Math.floor((b + 11 * h + 22 * l) / 451), x = h + l - 7 * m + 114; return [Math.floor(x / 31) - 1, x % 31 + 1]; }
const nieme = (a, m, jour, n) => 1 + (jour - new Date(a, m, 1).getDay() + 7) % 7 + 7 * (n - 1);
const lundis = (a, m, n) => nieme(a, m, 1, n), dimanches = (a, m, n) => nieme(a, m, 0, n);
const FETES = '(?:temps des )?fetes|noel|jour de l an|nouvel an|paques|halloween|saint jean|saint valentin|action de grace|fete du travail|fete des meres|fete des peres|(?:temps des |saison des )?sucres|(?:semaine de )?relache';
function laFete(nom, a, ici) {
  const de = y => /fetes/.test(nom) ? [debutJour(y, 11, 15), debutJour(y + 1, 0, 7) - 1] : nom === 'noel' ? jours(y, 11, 23, 4) : /l an$/.test(nom) || nom === 'nouvel an' ? jours(y - (a ? 1 : 0), 11, 31, 2)
    : nom === 'paques' ? (([m, j]) => jours(y, m, j - 2, 4))(paques(y)) : nom === 'halloween' ? jours(y, 9, 31) : nom === 'saint jean' ? jours(y, 5, 23, 2)
    : nom === 'action de grace' ? jours(y, 9, lundis(y, 9, 2) - 2, 3) : nom === 'fete du travail' ? jours(y, 8, lundis(y, 8, 1) - 2, 3) : nom === 'fete des meres' ? jours(y, 4, dimanches(y, 4, 2)) : nom === 'fete des peres' ? jours(y, 5, dimanches(y, 5, 3))
    : /sucres$/.test(nom) ? [debutJour(y, 2, 1), debutJour(y, 4, 1) - 1] : /relache$/.test(nom) ? jours(y, 2, lundis(y, 2, 1) - 2, 9) : jours(y, 1, 14);
  if (a) return de(a);
  const A = new Date(ici).getFullYear();
  return [A + 1, A, A - 1].map(de).find(p => p[0] <= ici + 10 * J);
}

// un seul moment ou une seule période, sans « de … à … »
function une(s, ici) {
  const n = new Date(ici), A = n.getFullYear(), M = n.getMonth(), D = n.getDate();
  const lundi = D - ((n.getDay() + 6) % 7);
  // « … en a depuis trois jours » : jusqu'à maintenant, pas ce seul jour-là (Perig, 29 déc.)
  const dep = s.match(/^(?:tout |tous |toute |toutes |ca |ce |que |qu |il |en |y |a |ont |ai )*depuis (.+)$/);
  if (dep) { const a = une(dep[1], ici); return a ? [a[0], Math.max(ici, a[0] + J)] : null; }
  s = s.replace(/^(?:toute? |tous |pendant |durant |dans |en |au |aux |a |vers |autour de |autour du |le |la |les |l |cours de |du |de la |de l |de |des |mois de |mois d |annee (?=\d)|courant )+/, '').trim();
  let m;
  // « en août, il y a deux ans », « l'été d'il y a trois ans », « Pâques, cette année » : le moment, puis son année
  if ((m = s.match(new RegExp(`^(.+?) (?:d )?(?:il )?y a (?:de ca )?${RE_N} ans?$`))) && !/\d{4}/.test(m[1])) { const p = une(`${m[1]} ${A - nombre(m[2])}`, ici); if (p) return p; }
  if ((m = s.match(new RegExp(`^(?:il )?y a (?:de ca )?${RE_N} ans? (?:en|au|aux|a|dans|pendant|vers) (.+)$`))) && !/\d{4}/.test(m[2])) { const p = une(`${m[2].replace(/^(?:mois d |mois de |l |le |la )/, '')} ${A - nombre(m[1])}`, ici); if (p) return p; }
  if ((m = s.match(/^(.+?) (?:de )?cette annee$/)) && !/\d{4}/.test(m[1])) { const p = une(`${m[1]} ${A}`, ici); if (p) return p; }
  // « janvier 98 », « l'été 24 » : l'année en deux chiffres
  if ((m = s.match(new RegExp(`^(${RE_MOIS}|printemps|ete|automne|hiver|noel|fetes|paques) (\\d{2})$`)))) { const y = +s.slice(-2), a = y <= A % 100 + 1 ? 2000 + y : y > 31 ? 1900 + y : 0; if (a) s = s.slice(0, -2) + a; }
  if ((m = s.match(new RegExp(`^(${FETES})(?: (?:de )?(\\d{4})| (?:de )?l an(?:nee)? (?:dernier|derniere|passe|passee)| (dernier|derniere|passe|passee))?$`)))) return laFete(m[1], m[2] ? +m[2] : / l an/.test(s.slice(m[1].length)) ? A - 1 : 0, ici);
  if ((m = s.match(/^(\d{4})$/))) return lAnnee(+m[1]);
  if ((m = s.match(/^(\d{4})[-/](\d{1,2})$/)) && +m[2] >= 1 && +m[2] <= 12) return leMois(+m[1], +m[2] - 1);
  if ((m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[t ].*)?$/)) && +m[2] >= 1 && +m[2] <= 12) return jours(+m[1], +m[2] - 1, +m[3]);
  if ((m = s.match(new RegExp(`^(?:(?:${JOURS.join('|')}) )?(\\d{1,2})(?:er)? ${RE_MOIS}(?: (\\d{4}))?$`)))) {
    const mo = moisDe(m[2]);
    let a = m[3] ? +m[3] : A;
    if (!m[3] && debutJour(a, mo, +m[1]) > ici + 60 * J) a--;     // sans année : le plus récent, ou bientôt
    return jours(a, mo, +m[1]);
  }
  if ((m = s.match(new RegExp(`^(?:(debut|mi|milieu|fin)(?: de| d)?[ -])?${RE_MOIS}(?: (?:de )?(\\d{4}|l an dernier|l an passe|l annee derniere|dernier|passe|prochain))?$`)))) {
    const mo = moisDe(m[2]);
    let a = /^\d{4}$/.test(m[3] || '') ? +m[3] : /^l an/.test(m[3] || '') ? A - 1 : m[3] === 'prochain' ? (mo > M ? A : A + 1) : mo > M || (m[3] && mo === M) ? A - 1 : A;
    const [d, f] = leMois(a, mo);
    return !m[1] ? [d, f] : m[1] === 'debut' ? jours(a, mo, 1, 10) : m[1] === 'fin' ? [debutJour(a, mo, 21), f] : jours(a, mo, 11, 10);
  }
  if ((m = s.match(/^(printemps|ete|automne|hiver)(?: (?:de )?(\d{4})(?:-\d{2,4})?| (dernier|passe|prochain)| (?:de )?l an(?:nee)? (?:dernier|derniere|passe|passee))?$/))) {
    if (m[2]) return saison(m[1], +m[2]);
    if (/ l an/.test(s)) return saison(m[1], A - 1);
    let [d, f] = saison(m[1], A);
    if (m[1] === 'hiver' && ici > saison('hiver', A + 1)[0]) [d, f] = saison('hiver', A + 1);
    if (m[3] === 'prochain') return d > ici ? [d, f] : saison(m[1], A + 1);
    return m[3] ? (f < ici ? [d, f] : saison(m[1], A - 1)) : d > ici ? saison(m[1], A - 1) : [d, f];
  }
  if ((m = s.match(/^(printemps|ete|automne|hiver) (?:de cette annee|cette annee)$/))) return saison(m[1], A);
  if (/^(?:aujourd hui|ce jour|ce matin|ce soir|cet apres midi|journee|cette journee)$/.test(s)) return jours(A, M, D);
  if (/^avant hier(?: soir| matin)?$/.test(s)) return jours(A, M, D - 2);
  if (/^hier(?: soir| matin| apres midi)?$/.test(s) || /^(?:cette |nuit derniere)/.test(s) && /nuit/.test(s)) return jours(A, M, D - 1, /nuit/.test(s) ? 2 : 1);
  if (/^demain$/.test(s)) return jours(A, M, D + 1);
  if (/^(?:cette semaine|semaine|semaine en cours|ces jours ci|ces derniers jours|derniers jours)$/.test(s)) return /jours/.test(s) ? jours(A, M, D - 6, 7) : jours(A, M, Math.min(lundi, D - 6), D - Math.min(lundi, D - 6) + 1);
  if (/^semaine (?:derniere|passee|precedente|d avant)$/.test(s)) return jours(A, M, lundi - 7, 7);
  if (/^(?:l )?autre (?:jour|soir|nuit|matin|fois)$/.test(s)) return jours(A, M, D - 14, 15);
  if (/^(?:prochains jours|jours (?:a venir|qui (?:s en )?viennent|qui arrivent)|(?:ce|tout ce) qui (?:s en vient|arrive|vient))$/.test(s)) return jours(A, M, D, 15);
  if (/^semaine prochaine$/.test(s)) return jours(A, M, lundi + 7, 7);
  if (/^(?:ce week end|week end)(?: dernier| passe)?$/.test(s)) return jours(A, M, lundi - 2, 2);
  if (/^(?:ce mois|ce mois ci|mois en cours|mois)$/.test(s)) return leMois(A, M);
  if (/^mois (?:dernier|passe|precedent)$/.test(s)) return leMois(A, M - 1);
  if (/^(?:cette annee|annee en cours|an ci)$/.test(s)) return lAnnee(A);
  if (/^(?:an|annee) (?:dernier|derniere|passe|passee|precedente)$/.test(s)) return lAnnee(A - 1);
  if ((m = s.match(new RegExp(`^(?:ces |les )?${RE_N}? ?(?:derniers|dernieres|passes|passees)? ?${'(jours|semaines|mois|ans|annees)'}(?: (?:derniers|dernieres|passes|passees))?$`))) && /dern|pass/.test(s)) {
    const k = m[1] ? nombre(m[1]) : 3;
    return m[2] === 'jours' ? jours(A, M, D - k + 1, k) : m[2] === 'semaines' ? jours(A, M, D - 7 * k + 1, 7 * k)
      : m[2] === 'mois' ? [debutJour(A, M - k, D), debutJour(A, M, D + 1) - 1] : [debutJour(A - k, M, D), debutJour(A, M, D + 1) - 1];
  }
  if ((m = s.match(new RegExp(`^(?:(?:il )?y a (?:de ca )?|depuis )?(?:environ |a peu pres |presque )?${RE_N} (jour|semaine|mois|an|annee)s?$`)))) {
    const k = nombre(m[1]), u = m[2];
    return u === 'jour' ? jours(A, M, D - k) : u === 'semaine' ? jours(A, M, lundi - 7 * k, 7) : u === 'mois' ? leMois(A, M - k) : lAnnee(A - k);
  }
  if ((m = s.match(new RegExp(`^(${JOURS.join('|')})(?: (dernier|passe|prochain))?$`)))) {
    const k = JOURS.indexOf(m[1]);
    let e = (n.getDay() - k + 7) % 7;
    if (m[2] === 'prochain') return jours(A, M, D + ((k - n.getDay() + 7) % 7 || 7));
    if (!e && m[2]) e = 7;
    return jours(A, M, D - e);
  }
  if ((m = s.match(/^annees (\d{2,4})$/))) { const d = m[1].length === 4 ? +m[1] : 1900 + +m[1]; return [debutJour(d, 0, 1), debutJour(d + 10, 0, 1) - 1]; }
  // « le début de l'année », « la fin de l'été passé », « début 2025 » : le premier ou le dernier tiers
  if ((m = s.match(/^(debut|commencement|milieu|fin)(?: (?:du|de la|de l|des|de|d))? (.+)$/))) {
    if (m[1] === 'fin' && /^semaine(?: ci)?$/.test(m[2])) return une('cette fin de semaine', ici);   // au Québec, samedi et dimanche
    const q = { annee: 'cette annee', an: 'cette annee', mois: 'ce mois', 'mois ci': 'ce mois', semaine: 'cette semaine', 'semaine ci': 'cette semaine', ete: 'cet ete', hiver: 'cet hiver', automne: 'cet automne', printemps: 'ce printemps' }[m[2]] || m[2], a = une(q, ici), k = m[1] === 'fin' ? 2 : m[1] === 'milieu' ? 1 : 0;
    if (!a) return null;
    const tiers = (a[1] - a[0]) / 3, d = new Date(a[0] + k * tiers), f = new Date(a[0] + (k + 1) * tiers);
    return [k ? new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() : a[0], k === 2 ? a[1] : new Date(f.getFullYear(), f.getMonth(), f.getDate()).getTime() - 1];
  }
  if (/^(?:toujours|debut|tout|toute ma vie|toute la vie|toute une vie)$/.test(s)) return null;
  return null;
}

// texte : ce que dit la personne ou l'IA. → [debut, fin] en ms, ou null si ce n'est pas clair.
export function periodeDe(texte, maintenant = Date.now()) {
  if (typeof texte === 'number') return texte >= 1000 && texte < 3000 ? lAnnee(texte) : null;
  const s = plat(texte);
  if (!s) return null;
  // « depuis juin », « depuis trois mois » : jusqu'à maintenant
  let m = s.match(/^(?:depuis|a partir de|a partir du) (.+)$/);
  if (m) { const a = une(m[1], maintenant); return a ? [/^(?:environ )?\S+ (?:jours?|semaines?|mois|ans?|annees?)$/.test(m[1]) && !/^(?:janv|fevr|mars|avr|mai|juin|juil|aout|sept|octo|nove|dece)\w* \d{4}$/.test(m[1]) ? Math.max(a[0], 0) : a[0], Math.max(maintenant, a[0] + J)] : null; }
  // « de mars à juin 2025 », « du 3 au 9 mai », « entre 2022 et 2023 », « 2022-2023 »
  m = s.match(/^(?:de |du |d |entre |depuis )?(.+?) (?:a|au|et|jusqu a|jusqu au|jusqu en|-|–|→) (?:la |le |l )?(.+)$/) || s.match(/^(\d{4}) ?[-–] ?(\d{4})$/);
  if (m) {
    let [, x, y] = m;
    const an = y.match(/\b(\d{4})$/), mo = y.match(new RegExp(`\\b${RE_MOIS}\\b`));
    if (/^\d{1,2}(?:er)?$/.test(x) && mo) x += ' ' + mo[1];                 // « du 3 au 9 mai »
    if (an && !/\d{4}/.test(x)) x += ' ' + an[1];                             // « de mars à juin 2025 »
    const a = une(x, maintenant), b = une(y, maintenant);
    if (a && b) return a[0] <= b[1] ? [a[0], b[1]] : [b[0], a[1]];
  }
  return une(s, maintenant);
}

const AVENIR = / (?:faut|faudra\w*|vais|va|vas|dois|doit|j ai (?:tu )?(?:quoi|quelque chose|rendez vous)|qu est ce que j ai (?=\S+ $|mardi|lundi|mercredi|jeudi|vendredi|samedi|dimanche)|\w+rai|\w+ra|prevu|attend|que j amene|j amene|j apporte) /;
const PASSE = / (?:j ai|j avais|j etais|on a|on avait|on etait|c etait|\w+ais|a fait|s est) /;
// Une période dans une phrase entière (« montre-moi tout juin 2026 ») : les mots les plus longs d'abord.
export function periodeDans(phrase, maintenant = Date.now()) {
  // « à hier, pas à aujourd'hui » : ce qu'elle refuse n'est pas ce qu'elle demande
  const s = plat(phrase).replace(/\bpas (?:a |au |en |de |d |pour )?(?:aujourd hui|hier|demain|maintenant|ce (?:matin|soir|mois)|cette (?:semaine|annee))\b/g, ' ').replace(/\s+/g, ' ').trim();
  const mots = s.replace(/\bpremier (?=(?:janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\b)/g, '1er ').replace(/\b(\d{1,2}(?:er)? [a-z]+) de cette annee\b/g, `$1 ${new Date(maintenant).getFullYear()}`).split(' ');
  for (let n = Math.min(9, mots.length); n >= 1; n--) for (let i = 0; i + n <= mots.length; i++) {
    const bout = mots.slice(i, i + n).join(' ');
    if (n === 1 && !/^(?:\d{4}|hier|demain|aujourd|printemps|ete|automne|hiver|noel|paques|halloween|dimanche|lundi|mardi|mercredi|jeudi|vendredi|samedi)$/.test(bout) && moisDe(bout) === undefined) continue;
    if (n === 1 && /^(?:mars|ete|mai|dec|sept|may|march)$/.test(bout) && !/\b(?:en|de|d|l|au|cet)$/.test(mots.slice(0, i).join(' '))) continue;   // « j'ai été », « sept cartes »
    if (/^(?:semaine|mois|week end|journee|jours?|an|annee|un \w+|une \w+|(?:debut|fin|milieu)(?: \w+)? (?:journee|soiree|jours?|matinee|repas))$/.test(bout)) continue;   // trop vague seul
    // « mardi, faut que j'amène quoi » : celui qui vient ; « j'ai mangé quoi, mardi » : le dernier
    const seul = n === 1 && JOURS.includes(bout) && (AVENIR.test(` ${s} `) ? ' prochain' : PASSE.test(` ${s} `) ? ' passe' : '');
    if (n === 1 && JOURS.includes(bout) && !seul) continue;
    const p = periodeDe(bout + (seul || ''), maintenant);
    if (p) return { debut: p[0], fin: p[1], mots: bout };
  }
  return null;
}
