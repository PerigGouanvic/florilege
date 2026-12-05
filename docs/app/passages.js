// Découper une conversation entière en passages : l'unité qu'on vectorise.
//
// À quoi ça sert : une conversation exploratoire va loin de son point de
// départ ; on la vectorise entière, passage par passage. Les passages servent
// la parenté fine (2-3 phrases d'ici, qu'est-ce qui résonne ailleurs ?) ;
// leur moyenne sert les grands groupes de l'entrevue.
//
// Le grain (4 déc., à éprouver plus tard) : environ 600 caractères, sans le
// titre de la conversation. Découpage qui suit la structure : un tour ; s'il
// est long, des paragraphes consécutifs ; un paragraphe trop long, coupé aux
// fins de phrases. La question courte de la personne n'est pas un passage :
// elle reste attachée au début de la réponse qui suit.
//
// Le texte établi n'est jamais touché : on vectorise une copie nettoyée (sans
// liens, renvois, marques ni adresses). Même nettoyage que
// outils/conversations-md.py (nettoyer).

export const GRAIN = 'passages-600';
export const MAX = 600;
export const COURT = 400;    // en deçà, une intervention de la personne est une question
const QUESTION = 300;        // ce qu'on garde de la question devant la réponse

export function sansSources(md) {
  return String(md || '').split(/^#{2,4} +(?:Sources|Citations|Références|References)\b/im)[0].trim();
}

export function nettoyer(md) {
  let t = sansSources(md);
  t = t.replace(/^---[ \t]*$/gm, '');
  t = t.replace(/!\[[^\]]*\]\([^)]*\)/g, '');
  t = t.replace(/\[([^\]]+)\]\((?:[^()]|\([^)]*\))*\)/g, '$1');
  t = t.replace(/\[\d+(?:[,\s]*\d+)*\]/g, '');
  t = t.replace(/```[\s\S]*?```/g, ' ');
  t = t.replace(/`([^`]*)`/g, '$1');
  t = t.replace(/^\s{0,3}#{1,6}\s.*$/gm, '');
  t = t.replace(/^\s*>\s?/gm, '');
  t = t.replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm, '');
  t = t.replace(/^\s*\|?[-:| ]+\|[-:| ]*$/gm, '');
  t = t.replace(/\|/g, ' ');
  t = t.replace(/(\*\*|__|\*|_)(?=\S)(.+?)(?<=\S)\1/g, '$2');
  t = t.replace(/https?:\/\/\S+/g, '');
  return t.replace(/\s+/g, ' ').trim();
}

// Un texte nettoyé trop long → morceaux d'au plus `max`, coupés aux fins de
// phrases si possible, sinon aux espaces.
function couper(t, max) {
  const r = [];
  while (t.length > max) {
    let k = -1;
    for (const m of t.slice(0, max).matchAll(/[.!?…»)](?=\s)/g)) k = m.index + 1;
    if (k < max / 3) k = t.lastIndexOf(' ', max);
    if (k < max / 3) k = max;
    r.push(t.slice(0, k).trim()); t = t.slice(k).trim();
  }
  if (t) r.push(t);
  return r;
}

// Le Markdown d'un tour → groupes de paragraphes nettoyés, d'au plus `max`.
export function groupes(md, max = MAX) {
  const paras = [];
  for (const p of sansSources(md).split(/\n\s*\n/)) {
    const propre = nettoyer(p);
    if (propre) paras.push(...couper(propre, max));
  }
  const r = [];
  let cur = '';
  for (const p of paras) {
    if (cur && cur.length + p.length + 1 > max) { r.push(cur); cur = p; } else cur = cur ? cur + ' ' + p : p;
  }
  if (cur) r.push(cur);
  return r;
}

// tours : [[rôle ('personne' | 'ia'), Markdown], …] → [{ tour, part, role, texte }]
export function passages(tours) {
  const r = [];
  let question = '';
  (tours || []).forEach(([role, md], tour) => {
    if (role === 'personne') {
      const propre = nettoyer(md);
      if (!propre) return;
      question = propre.slice(0, QUESTION);
      if (propre.length < COURT) return;      // une question : elle attend sa réponse
    }
    groupes(md).forEach((g, part) => {
      if (g.length < 20) return;
      const texte = role !== 'personne' && part === 0 && question ? `${question}\n${g}` : g;
      r.push({ tour, part, role: role === 'personne' ? 'personne' : 'ia', texte });
    });
    if (role !== 'personne') question = '';
  });
  return r;
}
