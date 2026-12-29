// La visiteuse, une fille de Flora (Perig, 26 déc. 2026 : « une ancienne conversation qui revient
// visiter le présent : Flora ressort un passage exact du passé et me dit pourquoi il répond à ce
// que je vis maintenant »). Ici, son métier : chercher, choisir, se taire. Ce qu'on en voit dans la
// bulle est dans flora-visites.js.
//
//   seule, une fois par jour au plus   ce qui a été posé depuis deux jours, une carte après l'autre,
//                                      jusqu'à ce qu'un passage y réponde vraiment
//   demandée (« qu'est-ce que le passé en dit ? »)   jusqu'à trois passages
//
// Le harnais trouve les passages par le sens, vieux d'au moins trois mois, et les donne mot pour
// mot ; l'IA dit seulement lequel répond, ou aucun. La phrase qui dit pourquoi est à part, et ne
// vient que d'une IA en ligne : celle du téléphone interprète trop. Sans le sens, la visite du jour
// n'a pas lieu : mieux vaut rien que n'importe quoi.
//
// Essais : outils/tests/test_flora_visiteuse.mjs.

import { plat, racines } from './flora-apprend.js?v=20261229-2';
import { court } from './flora-consigne.js?v=20261229-7';
import { estLemme } from './lemmes-dehors.js?v=2';

const J = 864e5;
export const LOIN = 90 * J, RECENT = 2 * J, VISITES = 3;
const ANCRES = 6, ASSEZ = 40, PASSAGE = 420;
export const cleVisite = p => `visite:${p.id}:${p.tour}:${p.part}`;
export const dater = t => new Date(t).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ');

// ce qui a été dit, sans la tête d'un lemme ni les adresses
const propre = t => String(t || '').replace(/^[^\n]*\blemme\b[^\n]*\n/i, '').replace(/https?:\/\/\S+/g, ' ').replace(/\s+/g, ' ').trim();

// Un bout d'un long passage, mot pour mot : des phrases qui se suivent, celles qui parlent le plus de
// la même chose ; […] dit qu'il y en a d'autres.
export function extrait(passage, vers = '', max = PASSAGE) {
  const t = String(passage || '').trim();
  if (t.length <= max) return t;
  const l = t.split(/(?<=[.!?…»])\s+(?=[\p{Lu}«"“\d-])/u), la = new Set(racines(vers));
  const pese = l.map(x => new Set(racines(x).filter(m => la.has(m))).size);
  let bon = [0, 0], haut = -1;
  for (let a = 0; a < l.length; a++) for (let b = a, n = 0, s = 0; b < l.length; b++) {
    n += l[b].length + 1; s += pese[b];
    if (n > max && b > a) break;
    const v = s + Math.min(n, max) / max - a * 0.01;     // à égalité : le plus long, le plus tôt
    if (v > haut) { haut = v; bon = [a, b]; }
    if (n > max) break;
  }
  const s = l.slice(bon[0], bon[1] + 1).join(' ');
  return (bon[0] ? '[…] ' : '') + (s.length > max * 1.3 ? s.slice(0, s.lastIndexOf(' ', max)) + ' […]' : s + (bon[1] < l.length - 1 ? ' […]' : ''));
}

const qui = p => p.role === 'ia' ? `${p.source || 'une IA'} lui répondait` : 'la personne écrivait';
const citer = (p, n) => `(${dater(p.t)}, ${qui(p)}${p.role === 'ia' && p.question ? `, à « ${court(p.question, 120)} »` : ''}) « ${extrait(p.passage, '', n)} »`;
const present = a => a.sujet ? `La personne demande ce que son passé dit de « ${a.sujet} ».` : `Ce qu'une personne vit en ce moment (${dater(a.t)}) :\n« ${court(a.dit, 600)} »`;
export const demandeChoix = (a, l) => `${present(a)}\n\nDes passages de ses anciennes conversations et notes :\n${l.map((p, k) => `${k + 1}. ${citer(p, 320)}`).join('\n')}\n\nLequel lui répond vraiment aujourd'hui : il éclaire la même question, rappelle ce qu'elle avait compris ou décidé, ou montre ce qui a changé ? Parler du même sujet, ou avoir un mot en commun, ne suffit pas. Réponds seulement par son numéro, ou 0 si aucun.`;
// L'IA du téléphone se perd dans cette question-là (au banc : 1 passage juste sur 12). En deux
// petites, elle en trouve 7 sur 12 : lequel, « aucun » étant une ligne comme une autre ; puis, celui-là seul, oui ou non.
const petit = p => `(${dater(p.t)}) ${p.role === 'ia' && p.question ? `à la question « ${court(p.question, 120)} » : ` : ''}« ${extrait(p.passage, '', 280)} »`;
const ici = a => a.sujet ? `Une personne demande ce que son passé dit de « ${a.sujet} ».` : `Aujourd'hui, une personne écrit :\n« ${court(a.dit, 400)} »`;
export const petiteLequel = (a, l) => `${ici(a)}\n\nPlus tôt dans sa vie :\n${l.map((p, k) => `${k + 1}. ${petit(p)}`).join('\n')}\n${l.length + 1}. (aucun de ces passages n'a de rapport)\n\nQuel passage lui répond le mieux ? Réponds seulement par un numéro.`;
export const petiteSur = (a, p) => `${ici(a)}\n\nPlus tôt dans sa vie, ce passage :\n${petit(p)}\n\nEst-ce que ce passage peut lui servir aujourd'hui, pour ce qu'elle vit ? Réponds par un numéro.\n1. Oui, il parle de la même difficulté ou de la même question.\n2. Non, c'est autre chose.`;
// → le passage qui répond, ou null
async function choisir(x, a, l) {
  const numero = r => +(String(r).match(/\d+/) || [0])[0];
  if (x.forte) return l[numero(await x.demander(demandeChoix(a, l))) - 1] || null;
  const p = l[numero(await x.demander(petiteLequel(a, l))) - 1];
  return p && /^\D*1\b/.test(String(await x.demander(petiteSur(a, p)))) ? p : null;
}
export const demandePourquoi = (a, p) => `${present(a)}\n\nUn passage de son passé :\n${citer(p, 600)}\n\nEn une ou deux phrases simples, dis à cette personne (« tu ») pourquoi ce passage répond ${a.sujet ? 'à sa question' : 'à ce qu\'elle vit maintenant'}. Seulement ce qui est écrit : ni jugement, ni conseil, ni sentiment qu'elle n'a pas dit. Ne recopie pas le passage. Si ça ne lui répond pas clairement, écris : RIEN`;

// siens(c) : ce que la personne a écrit elle-même dans une carte ; phrase, tient, non : flora-filles.js
export const creerVisiteuse = ({ siens, phrase, tient, non }) => ({
  nom: 'visiteuse', cartes: ANCRES, ia: true, quoi: 'elle cherche dans tes anciennes conversations le passage qui répond à ce que tu vis maintenant',
  async partir(x) {
    const f = x.f;
    if (f.ancre?.id || f.ancre?.dit || f.sujet) return Array.from({ length: VISITES }, (_, k) => 'ici:' + k);
    const l = x.scene.depuis(x.maintenant - RECENT).filter(c => c.t > x.maintenant - RECENT && !/agenda|image|photo/.test(c.type || '') && !x.traces.has(c.t) && !estLemme(c.texte) && !(f.jour && x.vu('ancre:' + c.id)));
    return l.reverse().map(c => c.id).slice(0, 24).filter(id => propre(siens(x.scene.spica(id) || {})).length >= ASSEZ).slice(0, ANCRES);
  },
  // d'où l'on part : { id?, titre, t, dit } ou { sujet, dit, t }
  async ancre(x, id) {
    const f = x.f;
    if (f.sujet) return { sujet: f.sujet, titre: f.sujet, dit: f.sujet, t: x.maintenant };
    if (f.ancre?.dit) return { titre: court(f.ancre.dit, 60), dit: f.ancre.dit, t: x.maintenant };
    const c = await x.scene.lire(f.ancre?.id || id);
    if (!c) return null;
    const dit = propre(siens(c)) || propre([c.titre, c.verso].filter(Boolean).join('. '));
    return dit && { id: c.id, titre: c.titre, t: c.t, type: c.type, dit: /conversation|session/.test(c.type || '') ? dit.slice(-700) : dit.slice(0, 700) };
  },
  async pas(x, id) {
    const f = x.f, m = x.memoire, k = String(id).startsWith('ici:') ? 'ici' : id;
    if (f.recolte.length >= VISITES) return x.fini();
    const a = await this.ancre(x, id);
    if (!a) return;
    m[k] ??= await x.scene.passe({ id: a.id, texte: a.dit, avant: Math.min(a.t, x.maintenant) - LOIN, parMots: !f.jour });
    m.ecartes ??= new Set();
    if (f.jour && !m[k].parLeSens) return x.fini();         // sans le sens : rien, plutôt que deviner
    if (f.jour) x.voir('ancre:' + a.id);
    const l = m[k].passages.map(p => ({ ...p, cle: cleVisite(p) })).filter(p => !x.vu(p.cle) && !(f.jour && x.vu('vue:' + p.cle)) && !m.ecartes.has(p.cle) && !x.traces.has(p.t)
      && plat(p.passage).length >= 30 && p.id !== a.id).slice(0, 4);
    if (!l.length) return k === 'ici' ? x.fini() : undefined;
    const p = await choisir(x, a, l);
    if (!p) { for (const y of l) m.ecartes.add(y.cle); return; }
    let pourquoi = '';
    if (x.forte) {
      const r = await x.demander(demandePourquoi(a, p));
      if (non(r)) { m.ecartes.add(p.cle); return; }           // relu de près, il ne répond pas
      const e = phrase(r, 420);
      if (e && tient(e, [{ titre: a.titre, texte: a.dit, t: a.t }, { titre: p.titre, texte: [p.question, p.passage, p.avant, p.apres].join(' '), t: p.t }])) pourquoi = e;
    }
    x.trouver({ sorte: 'visite', cle: p.cle, cartes: [p, ...(a.id ? [a] : [])], passage: extrait(p.passage, a.dit), role: p.role, source: p.source || '', question: court(p.question, 160), avant: p.avant, apres: p.apres,
      tour: p.tour, part: p.part, dit: court(a.dit, 420), ...(a.sujet ? { sujet: a.sujet } : {}), pourquoi, liens: [p.lien, m[k].lien].filter(Boolean), texte: '' });
    m.ecartes.add(p.cle);
    if (f.jour) { x.voir('vue:' + p.cle); x.fini(); }
  },
});

// ── ce qu'on lui demande ─────────────────────────────────────────────────────
// → { quoi: 'visite', sujet? } ou { quoi: 'arreter' | 'reprendre' } (la visite du jour) ; null sinon
export function demandeVisite(texte) {
  const brut = String(texte || '').replace(/’/g, '\'').replace(/\s+/g, ' ').trim(), p = plat(brut).replace(/^(?:flora|et|ok|bon) /, '').replace(/ (?:stp|svp|s il te plait|merci|flora)$/, '');
  if (/^(?:arrete|cesse|stop|plus de|plus jamais de|je ne veux plus de|pas de) (?:avec )?(?:les |tes |ces )?visites?(?: du (?:passe|jour))?$|^(?:arrete|cesse) de me (?:faire|rendre|amener) (?:des |tes )?visites?(?: du passe)?$|^ne me rends plus (?:de )?visites?$/.test(p)) return { quoi: 'arreter' };
  if (/^(?:reprends|recommence|refais moi|remets) (?:les |tes |des )?visites?(?: du (?:passe|jour))?$/.test(p)) return { quoi: 'reprendre' };
  const PASSE = '(?:le |mon )?passe', SUR = '(?: (?:de|du|des|d|sur|a propos de|a propos du|a propos des|au sujet de|au sujet du) (.+))?';
  const m = p.match(new RegExp(`^(?:qu est ce que|que|quoi|et|est ce que|dis moi ce que|montre moi ce que|demande ce que) ?${PASSE} (?:en |y |me |peut (?:en |y |me )?)?(?:dit|dirait|dire|pense|repond|repondrait|repondre)(?: la dessus| de ca| a ca| de cela| a cela)?${SUR}$`))
    || p.match(new RegExp(`^(?:que|qu en) (?:dit|dirait|pense|repond) ${PASSE}(?: la dessus| de ca| a ca)?${SUR}$`))
    || p.match(new RegExp(`^${PASSE} (?:en |y )?(?:dit|dirait|repond) quoi${SUR}$`))
    || p.match(new RegExp(`^(?:(?:fais|laisse) (?:venir|parler)|appelle|reveille|interroge|demande a) (?:une visite du passe|une visite|${PASSE})${SUR}$`))
    || p.match(/^(?:est ce que )?j ai deja (?:vecu|traverse|connu) (?:ca|cela|une chose pareille|quelque chose comme ca)()$/);
  if (!m) return null;
  let s = m[1] || '';
  if (/^(?:ca|cela|tout ca|ce que je (?:vis|dis|viens de dire|regarde)|cette carte|ceci)$/.test(s)) s = '';
  // le sujet, repris dans la phrase d'origine, avec ses accents et ses apostrophes
  if (s) for (let k = 0; k < brut.length; k++) if ((!k || /[\s']/.test(brut[k - 1])) && plat(brut.slice(k)) === s) { s = brut.slice(k).replace(/[\s.!?…]+$/, ''); break; }
  return { quoi: 'visite', ...(s ? { sujet: s.slice(0, 80) } : {}) };
}

// ── la visite du jour ────────────────────────────────────────────────────────
export const CLE = 'florilege-flora-visites-v1';      // { visite: la dernière qui a été déposée, essai: le dernier départ }
const JOUR = 20 * 36e5, ESSAI = 4 * 36e5, ATTENTE = 3 * J;
export function lire(stock = globalThis.localStorage) { try { const x = JSON.parse(stock.getItem(CLE) || 'null'); return x && typeof x === 'object' ? x : {}; } catch (_) { return {}; } }
export function noter(plus, stock = globalThis.localStorage) { try { stock.setItem(CLE, JSON.stringify({ ...lire(stock), ...plus })); } catch (_) { /* demain, peut-être une de plus */ } }
// Peut-elle partir ? Une par jour, et pas tant que la dernière attend encore d'être vue.
export function cEstLHeure({ scene, filles = [], stock = globalThis.localStorage, maintenant = Date.now() }) {
  const v = lire(stock);
  if (!scene?.passe || maintenant - (v.visite || 0) < JOUR || maintenant - (v.essai || 0) < ESSAI) return false;
  if (filles.some(f => f.metier === 'visiteuse' && f.jour && maintenant - f.quand < ATTENTE && f.recolte.some(r => r.etat === 'attend'))) return false;
  return scene.depuis(maintenant - RECENT).length > 0;
}

// ── la dire, la garder ───────────────────────────────────────────────────────
// un titre coupé entre deux mots ; et le jour, comme on le dirait
const bref = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length <= n ? t : t.slice(0, t.lastIndexOf(' ', n) > n / 2 ? t.lastIndexOf(' ', n) : n).replace(/[\s,;:.]+$/, '') + '…'; };
const quand = (t, la) => { const j = d => new Date(d).toDateString(); return j(t) === j(la) ? 'aujourd\'hui' : j(t) === j(la - J) ? 'hier' : `le ${dater(t)}`; };
const bloc = t => String(t).split(/\n+/).map(x => '> ' + x).join('\n>\n');
export function direVisite(r, { tete = '', autour = false, maintenant = Date.now() } = {}) {
  const [p, a] = r.cartes;
  const dit = r.role === 'ia' ? `${r.question ? `Tu demandais : « ${r.question} » ` : ''}${r.source || 'L\'IA'} te répondait :` : 'Tu écrivais :';
  const passage = autour ? [r.avant && `[…] ${r.avant}`, `**${r.passage}**`, r.apres && `${r.apres} […]`].filter(Boolean).join('\n') : r.passage;
  const pour = r.sujet ? ` (tu demandais « ${r.sujet} »)` : a ? ` (« ${bref(a.titre, 46)} », ${quand(a.t, maintenant)})` : '';
  return `${tete}**Une visite du ${dater(p.t)}**${plat(p.titre) && !plat(r.passage).startsWith(plat(p.titre).slice(0, 24)) ? `, « ${bref(p.titre, 60)} »` : ''}\n\n${dit}\n\n${bloc(passage)}\n\n`
    + (r.pourquoi ? `**Pourquoi elle vient**${pour} : ${r.pourquoi}` : r.sujet || !r.dit ? `Elle vient pour « ${r.sujet || bref(a?.titre, 46)} ».` : `Et toi${a ? `, ${quand(a.t, maintenant)}` : ', maintenant'} :\n\n${bloc(court(r.dit, 280))}`);
}
// Une rencontre entre passé et présent laisse deux lemmes : l'extrait à son heure, et ici ce qu'il
// vient dire. libre(t) : une heure où rien d'autre n'est planté. → [{ texte, t }, { texte, t }]
export function lemmesDe(r, { maintenant, libre = t => t }) {
  const [p, a] = r.cartes, dit = r.role === 'ia' ? `${r.source || 'L\'IA'} répondait :` : 'J\'écrivais :';
  const t1 = libre(p.t + 1000), t2 = libre(maintenant);
  return [
    { t: t1, texte: `✿ Lemme · ${court(p.titre, 80) || 'une ancienne note'}\n${r.question && r.role === 'ia' ? `Je demandais : « ${r.question} »\n` : ''}${dit}\n\n> « ${r.passage} »` },
    { t: t2, texte: `✿ Lemme · ${court(a?.titre || r.sujet || r.dit, 80) || 'aujourd\'hui'}\n${r.pourquoi || `Un passage du ${dater(p.t)} répond ici.`}\n\nRéveillé : « ${court(p.titre, 80)} », du ${dater(p.t)}.` },
  ];
}
