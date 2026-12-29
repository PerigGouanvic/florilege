// Les filles de Flora (Perig, 25 déc. 2026 : « il faut que Flora puisse envoyer des filles pour
// faire du long travail de jardinage, analyse, etc. »). Une fille part dans la carte avec un
// métier, va d'une carte à l'autre, et revient avec une récolte. Elle ne touche à rien : chaque
// trouvaille attend un oui (flora-recolte.js).
//
//   relieuse     deux cartes qui se répondent et que rien ne relie → un lien, et pourquoi
//   glaneuse     une intention laissée en route (« il faudrait que… ») → la garder devant soi
//   désherbeuse  les doubles et les cartes vides → la corbeille ; sans l'IA
//   lectrice     un sujet au long cours, jusqu'à 36 cartes → un texte en chapitres datés
//   marcheuse    une carte, puis une autre qui lui répond, au hasard → ce qu'elles se disent
//   arpenteuse   toute la carte, mot à mot → ce qui revient, ce qui s'est tu ; sans l'IA
//   visiteuse    un passage d'autrefois qui répond à ce qu'on vit maintenant (flora-visiteuse.js)
//
// Comme pour les missions, l'IA ne voit jamais qu'une petite chose à la fois, et c'est le harnais
// qui tient le fil : il choisit les cartes, pose la question, vérifie la réponse contre la carte,
// garde l'état à chaque pas. Une fille s'arrête d'un mot, attend quand on parle à Flora, se repose
// quand elle a assez demandé à l'IA pour la journée, et repart où elle en était si l'application
// s'est fermée. Ce qui a été refusé une fois ne revient pas.
//
// Les métiers sont dans METIERS. Essai : outils/tests/test_flora_filles.mjs.

import { choisirCartes, noterCarte, extraireNotes, datesInconnues } from './flora-mission.js?v=20261229-2';
import { chercherMieux } from './flora-outils.js?v=20261229-2';
import { nettoyer, jour, court } from './flora-consigne.js?v=20261229-2';
import { plat, racines } from './flora-apprend.js?v=20261229-2';
import { creerVisiteuse } from './flora-visiteuse.js?v=20261229-2';

export const CLE = 'florilege-flora-filles-v1';       // { filles: [fille], refus: [cle], traces: [t], jour, appels }
export const GARDEES = 8, REFUS_MAX = 1500, TRACES_MAX = 600;
export const APPELS_JOUR = 240;                        // pour toutes les filles ensemble
const RATES_MAX = 3, J = 864e5;
const VIVANTES = new Set(['attend', 'marche']);
export const vivante = f => VIVANTES.has(f.etat);

export function lire(stock = globalThis.localStorage) {
  try { const x = JSON.parse(stock.getItem(CLE) || 'null'); if (Array.isArray(x?.filles)) return { refus: [], traces: [], ...x }; } catch (_) { /* aucune */ }
  return { filles: [], refus: [], traces: [] };
}
const ecrireTout = (x, stock) => { try { stock.setItem(CLE, JSON.stringify(x)); return true; } catch (_) { return false; } };

// ── les petites questions ────────────────────────────────────────────────────
const dater = t => new Date(t).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ');
const corps = (c, n) => court([c.verso, String(c.texte || '').replace(/^(Question|Réponse \(début\)|Description|Résumé|Paroles) : /gm, '')].filter(Boolean).join(' '), n);
const montrer = (c, n = 420) => `(${c.type}, ${dater(c.t)}) « ${court(c.titre, 100)} »${plat(corps(c, 200)) === plat(c.titre) ? '' : `\n${corps(c, n)}`}`;
const non = rep => /^\W*(?:non|rien|aucun\w*|0)\b/i.test(String(rep || '').trim());
// « Voici un résumé des notes : » n'est pas l'histoire
const sansTete = t => nettoyer(String(t || '')).replace(/^(?:voici|voilà|bien sûr|résumé|d'accord)\b[^\n]{0,120}?[:!]\s*\n+/i, '').trim();
// une phrase ou deux, sans l'emballage d'une petite IA
export function phrase(rep, max = 260) {
  let t = nettoyer(String(rep || '')).replace(/^\s*(?:oui|réponse|phrase)\s*[,.:]?\s*/i, '').replace(/\*\*/g, '').split(/\n\s*\n/)[0].replace(/\s+/g, ' ').trim().replace(/^["«“]\s*|\s*["»”]$/g, '');
  if (t.length > max) t = (t.slice(0, max).match(/^.*[.!?…](?=\s|$)/) || [''])[0];
  return t.length < 12 ? '' : t[0].toUpperCase() + t.slice(1);
}
// Une phrase tient-elle aux cartes ? Un nom propre ou un nombre qu'aucune ne contient : elle invente.
export function tient(texte, cartes) {
  const la = ` ${plat(cartes.map(c => [c.titre, c.verso, c.texte, dater(c.t), jour(c.t)].join(' ')).join(' '))} `;
  const noms = [...String(texte).matchAll(/(?<=[\p{L}\d,;:’']\s)\p{Lu}[\p{L}’'-]{2,}|\b\d+\b/gu)].map(m => plat(m[0]).split(' ').at(-1));
  return noms.every(x => !x || la.includes(` ${x} `) || la.includes(` ${x}`));
}

// ── les intentions laissées en route (glaneuse) ──────────────────────────────
// Le harnais trouve les phrases, avec les mots de la personne ; l'IA dit seulement laquelle.
const INTENTION = /\b(?:il faudrait|faudrait|il faut que je|faut que je|je devrais|je voudrais|j aimerais|j ai envie de|un jour|la prochaine fois|l an prochain|l annee prochaine|le mois prochain|bientot|a essayer|a verifier|a faire|a relire|a finir|penser a|ne pas oublier|promis|je vais|je veux|j irai|je ferai|je lui dirai|plus tard|a suivre|reste a|quand j aurai|je me demande|pas encore)\b/;
// posees : ses questions comptent aussi (dans une note ; dans une conversation, l'IA y a répondu)
export function intentions(texte, { posees = true } = {}) {
  const l = String(texte || '').split(/(?<=[.!?…])\s+|\n+/).map(x => x.trim()).filter(Boolean);
  return l.map((x, k) => !(INTENTION.test(plat(x)) && (posees || !/\?$/.test(x)) || posees && /^(?:pourquoi|comment|et si|est-ce que|qu['’]est-ce)\b.*\?$/i.test(x)) ? ''
    : x.length < 45 && k && l[k - 1].length < 140 ? `${l[k - 1]} ${x}` : x)      // « L'an prochain, une seule. » : avec la phrase d'avant
    .filter(x => x.length >= 14 && x.length <= 240).slice(0, 6);
}
// ce que la personne a écrit elle-même dans une carte
const siens = c => {
  if (!/conversation|session/.test(c.type || '')) return /note|partage|agenda/.test(c.type || '') ? String(c.texte || '') : String(c.verso || '');
  const t = String(c.texte || '');
  if (!/^## /m.test(t)) return (t.match(/^Question : (.*)$/m) || [])[1] || '';
  return t.split(/^## /m).slice(1).filter(x => /^(?:personne|moi|toi|vous|human|humain|user|utilisat)/i.test(x)).map(x => x.replace(/^.*\n/, '')).join('\n');
};

// ce qu'elle a dit de plus parlant dans une carte, mot pour mot ; vers : la carte à qui ça répond
export function sesMots(c, vers = null, max = 190) {
  const video = /vid[ée]o/.test(c.type || ''), brut = (siens(c) || String(c.verso || '') || (video || /note|partage/.test(c.type || '') ? String(c.titre || '') : '')).replace(/\s+/g, ' ').trim();
  if (!brut) return '';
  if (brut.length <= max) return brut;
  const l = brut.split(/(?<=[.!?…])\s+/), la = new Set(vers ? racines([vers.titre, vers.verso, vers.texte].join(' ')) : []);
  const k = l.map((x, i) => ({ i, s: racines(x).filter(m => la.has(m)).length - i * 0.05 })).sort((a, b) => b.s - a.s)[0].i;
  let t = l[k];
  if (l[k + 1] && t.length + l[k + 1].length < max) t += ' ' + l[k + 1];
  return court(t, max);
}
// Ce que deux cartes se disent : les mots de la personne, mot pour mot, de chaque côté. Une IA en
// ligne peut ajouter une phrase ; celle du téléphone interprète trop (au banc : « tu es obsédé… »).
async function seRepondent(x, p, q) {
  const loin = q.t - p.t > 45 * J, dit = [[p, q], [q, p]].map(([m, n]) => { const t = sesMots(m, n); return t && `${loin ? 'En ' + mois(m.t) : 'Le ' + dater(m.t)} : « ${t} »`; });
  if (!dit[0] || !dit[1]) return '';
  const t = dit.join('\n');
  if (!x.forte) return t;
  const e = phrase(await x.demander(`Deux moments de la vie d'une personne :\n${montrer(p)}\n\n${montrer(q)}\n\nEn une phrase simple, dis à cette personne (« tu ») ce que le deuxième répond au premier. Seulement ce qui est écrit : ni jugement, ni conseil, ni sentiment qu'elle n'a pas dit. Si ce n'est pas clair, écris : RIEN`));
  return e && !non(e) && tient(e, [p, q]) ? `${t}\n${e}` : t;
}

// ── les métiers ──────────────────────────────────────────────────────────────
//   nom, article ; quoi : ce qu'elle fait, dit à la personne ; ia : a-t-elle besoin de l'IA ;
//   cartes : combien elle en voit au plus ; partir(x) → la liste de ce qu'elle ira voir ;
//   pas(x) → une étape ; x.fini() quand elle a tout vu.
// x : { f, scene, demander, forte (l'IA est en ligne), trouver(trouvaille), refuse(cle), hasard, maintenant, traces }
const choisir = async ({ f, scene, hasard, traces }, n, plus = {}) => {
  const l = f.sujet || f.debut != null ? await choisirCartes(scene, f, { n }) : scene.piocher({ n, hasard, sauf: new Set(), ...plus });
  return l.filter(c => !traces.has(c.t));   // la trace d'une fille n'attire pas les filles
};
export const METIERS = {
  relieuse: {
    nom: 'relieuse', cartes: 24, ia: true, quoi: 'elle cherche les cartes qui se répondent sans être liées, et te propose de les relier',
    async partir(x) {
      // sans sujet : la moitié parmi les récentes, qui attendent encore leurs liens
      const l = await choisir(x, 24), neuves = x.f.sujet || x.f.debut != null ? [] : x.scene.depuis(x.maintenant - 30 * J).filter(c => !/agenda/.test(c.type) && !x.traces.has(c.t)).slice(-12);
      return [...new Map([...neuves, ...l].map(c => [c.id, c])).values()].slice(0, 24).map(c => c.id);
    },
    async pas(x, id) {
      const a = x.scene.spica(id), r = a && await x.scene.echos({ id });
      if (!r) return;
      const lies = new Set((x.scene.relies(id)?.cartes || []).map(c => c.id));
      const l = r.echos.filter(c => !lies.has(c.id) && !/agenda/.test(c.type) && !x.traces.has(c.t) && Math.abs(c.t - a.t) > J && !x.vu(cleLien(id, c.id))).sort((p, q) => q.force - p.force).slice(0, 4);
      if (!l.length) return;
      const l2 = l.map(c => x.scene.spica(c.id)).filter(Boolean);
      const k = await x.demander(`Une carte de la vie de quelqu'un :\n${montrer(a)}\n\nD'autres cartes :\n${l2.map((c, i) => `${i + 1}. ${montrer(c, 220)}`).join('\n')}\n\nLaquelle parle vraiment de la même chose que la première (la même personne, le même projet, le même lieu, la même idée) ? Un simple mot en commun ne suffit pas. Réponds seulement par son numéro, ou 0 si aucune.`);
      const n = +(String(k).match(/\d+/) || [0])[0], b = l2[n - 1];
      l2.forEach(c => x.voir(cleLien(id, c.id)));
      if (!b) return;
      const [p, q] = [a, b].sort((m, n2) => m.t - n2.t);
      x.trouver({ sorte: 'lien', cle: cleLien(p.id, q.id), cartes: [p, q], texte: await seRepondent(x, p, q) || 'Elles semblent parler de la même chose.' });
    },
  },
  glaneuse: {
    nom: 'glaneuse', cartes: 40, ia: true, quoi: 'elle relève ce que tu voulais faire et qui attend encore, avec tes mots',
    async partir(x) { return (await choisir(x, 40, { fin: x.maintenant - 2 * J })).map(c => c.id); },
    async pas(x, id) {
      const c = await x.scene.lire(id);
      if (!c) return;
      const l = intentions(siens(c), { posees: !/conversation|session/.test(c.type) }).filter(t => !x.vu(cleMots(t)));
      if (!l.length) return;                         // rien à demander : elle passe
      const k = await x.demander(`Des phrases écrites par une personne, le ${dater(c.t)}${plat(l[0]).includes(plat(c.titre).slice(0, 30)) ? '' : `, sous le titre « ${court(c.titre, 80)} »`} :\n${l.map((t, i) => `${i + 1}. ${t}`).join('\n')}\n\nDans laquelle dit-elle une chose qu'elle voulait faire, essayer ou comprendre plus tard ? Réponds seulement par son numéro, ou 0 si aucune.`);
      l.forEach(t => x.voir(cleMots(t)));
      const t = l[+(String(k).match(/\d+/) || [0])[0] - 1];
      if (!t) return;
      // une carte plus récente y répond peut-être déjà
      const suite = chercherMieux(x.scene, racines(t).slice(0, 4).join(' '), { max: 12 }), apres = suite.comment === 'separes' ? [] : suite.cartes.filter(y => y.t > c.t + J && y.id !== id && !x.traces.has(y.t));
      const d = apres.length ? x.scene.spica(apres.sort((p, q) => p.t - q.t)[0].id) : null;
      if (d) {
        const r = await x.demander(`Le ${dater(c.t)}, une personne écrit : « ${t} »\n\nPlus tard :\n${montrer(d)}\n\nEst-ce que c'est fait ? Réponds par un numéro.\n1. Oui, c'est fait.\n2. Non, ou on ne sait pas.`);
        if (/^\D*1/.test(String(r))) return;
      }
      x.trouver({ sorte: 'intention', cle: cleMots(t), cartes: [c, ...(d ? [d] : [])], texte: t });
    },
  },
  desherbeuse: {
    nom: 'désherbeuse', ia: false, quoi: 'elle cherche les cartes en double et les cartes vides, et te propose de les jeter',
    paquet: 250,
    async partir(x) { return Array.from({ length: Math.ceil(x.scene.combien() / 250) }, (_, k) => k); },
    async pas(x, k) {
      const m = x.memoire;
      m.signatures ??= new Map();
      // coupée en route, elle a perdu ce qu'elle avait vu : elle le relit d'abord
      for (let j = m.lu ?? 0; j <= k; j++) for (const c of x.scene.lot(j * 250, 250)) {
        if (x.f.sujet && !plat([c.titre, c.texte].join(' ')).includes(plat(x.f.sujet))) continue;
        if (x.f.debut != null && !(c.t >= x.f.debut && c.t <= x.f.fin)) continue;
        const s = signature(c);
        if (s === '') { if (!x.vu('vide:' + c.id)) x.trouver({ sorte: 'jeter', cle: 'vide:' + c.id, cartes: [c], texte: 'Cette carte est vide.' }); continue; }
        if (!s) continue;
        const deja = m.signatures.get(s);
        if (!deja) { m.signatures.set(s, { id: c.id, titre: c.titre, t: c.t, type: c.type }); continue; }
        // la première reste ; l'autre est le double
        const [reste, double] = deja.t <= c.t ? [deja, c] : [c, deja], cle = 'double:' + double.id;
        m.signatures.set(s, { id: reste.id, titre: reste.titre, t: reste.t, type: reste.type });
        if (!x.vu(cle)) x.trouver({ sorte: 'jeter', cle, cartes: [double], garde: { id: reste.id, titre: court(reste.titre, 80), t: reste.t }, texte: `Le même que celui du ${dater(reste.t)}, qui reste.` });
      }
      m.lu = k + 1;
    },
  },
  lectrice: {
    nom: 'lectrice', cartes: 36, ia: true, sujet: true, quoi: 'elle lit jusqu\'à 36 cartes, une à une, et t\'en écrit l\'histoire en chapitres datés',
    async partir(x) {
      x.f.cartes = (await choisir(x, 36)).map(c => ({ id: c.id, titre: court(c.titre, 80), t: c.t, type: c.type }));
      if (!x.f.cartes.length) return [];
      const n = x.f.cartes.length, part = n <= 9 ? n : Math.ceil(n / Math.ceil(n / 7)), l = [];
      for (let k = 0; k < n; k++) { l.push('lire:' + k); if ((k + 1) % part === 0 || k === n - 1) l.push(`chapitre:${k - k % part}:${k}`); }
      x.f.chapitres = [];
      return [...l, 'fin'];
    },
    async pas(x, quoi) {
      const [q, a, b] = quoi.split(':'), f = x.f;
      if (q === 'lire') { const c = f.cartes[+a]; c.note = court(await noterCarte({ scene: x.scene, demander: x.demander, sujet: f.sujet, c, quoi: 'Ce que cette carte dit du sujet : ce qui se passe, ce que la personne décide, ce qui change.' }), 420); return; }
      if (q === 'chapitre') {
        const l = f.cartes.slice(+a, +b + 1).filter(c => c.note);
        if (!l.length) return;
        const t = sansTete(await x.demander(`Des notes prises dans les cartes d'une personne${f.sujet ? `, sur « ${f.sujet} »` : ''} :\n\n${l.map(c => `[${dater(c.t)}] ${c.note}`).join('\n\n')}\n\nRaconte ce temps à cette personne en un court paragraphe (« tu »), avec des mots simples, dans l'ordre. Seulement ce qui est dans les notes ; ce qu'elle prévoit n'est pas encore fait.`)).slice(0, 1200);
        if (t) f.chapitres.push({ de: l[0].t, a: l.at(-1).t, texte: t, ids: l.map(c => c.id) });
        for (const c of l) c.lue = true;
        return;
      }
      if (!f.chapitres.length) return;
      let tete = '';
      if (f.chapitres.length > 1) tete = phrase(await x.demander(`L'histoire d'une personne${f.sujet ? ` avec « ${f.sujet} »` : ''}, en ${f.chapitres.length} temps :\n\n${f.chapitres.map(c => `${dater(c.de)} : ${court(c.texte, 420)}`).join('\n\n')}\n\nEn deux phrases simples, dis-lui (« tu ») ce qui a changé entre le début et la fin. Pas de conseil.`), 420);
      const titreDe = c => jour(c.de).slice(0, 7) === jour(c.a).slice(0, 7) ? mois(c.de) : `${mois(c.de)} – ${mois(c.a)}`;
      const texte = [tete, ...f.chapitres.map(c => `${f.chapitres.length > 1 ? `${titreDe(c)}\n` : ''}${c.texte}`)].filter(Boolean).join('\n\n');
      const lues = f.cartes.filter(c => c.lue);
      x.trouver({ sorte: 'texte', cle: 'texte:' + f.id, cartes: lues, titre: f.titre, texte, doutes: datesInconnues(texte, f.cartes.map(c => ({ ...c, note: c.note || '' }))) });
      for (const c of f.cartes) delete c.note;       // gardées dans le texte ; la mémoire du téléphone est petite
    },
  },
  marcheuse: {
    nom: 'marcheuse', cartes: 10, ia: true, quoi: 'elle marche de carte en carte, au hasard de ce qui se répond, et te rapporte ce qu\'elles se disent',
    async partir(x) {
      const l = await choisir(x, 6);
      if (!l.length) return [];
      x.f.ici = l[Math.floor(x.hasard() * l.length)].id; x.f.chemin = [x.f.ici];
      return Array.from({ length: 12 }, (_, k) => k);
    },
    async pas(x) {
      const f = x.f, a = x.scene.spica(f.ici), r = a && await x.scene.echos({ id: f.ici });
      const l = (r?.echos || []).filter(c => !f.chemin.includes(c.id) && !/agenda/.test(c.type) && !x.traces.has(c.t));
      if (!l.length) {   // rien ne répond ici : elle repart d'ailleurs
        const [c] = x.scene.piocher({ n: 1, hasard: x.hasard, sauf: new Set(f.chemin) });
        if (!c) return x.fini();
        f.ici = c.id; f.chemin.push(c.id); return;
      }
      // l'écho, le temps qui sépare, et le hasard : la plus proche n'est pas la plus parlante
      const haut = Math.max(...l.map(c => c.force || 0)) || 1;
      const l2 = l.map(c => ({ c, s: (c.force || 0) / haut * (1 + Math.log1p(Math.abs(c.t - a.t) / (30 * J)) / 3) * (0.4 + 0.6 * x.hasard()) })).sort((p, q) => q.s - p.s).slice(0, 4).map(y => x.scene.spica(y.c.id)).filter(Boolean);
      const k = await x.demander(`Tu marches dans la vie de quelqu'un. Tu es devant cette carte :\n${montrer(a, 300)}\n\nAutour :\n${l2.map((c, i) => `${i + 1}. ${montrer(c, 200)}`).join('\n')}\n\nLaquelle lui répond le mieux : elle la continue, la contredit, ou dit ce que c'est devenu ? Réponds seulement par son numéro, ou 0 si aucune.`);
      const b = l2[+(String(k).match(/\d+/) || [0])[0] - 1];
      if (!b) { const [c] = x.scene.piocher({ n: 1, hasard: x.hasard, sauf: new Set(f.chemin) }); if (!c) return x.fini(); f.ici = c.id; f.chemin.push(c.id); return; }
      f.ici = b.id; f.chemin.push(b.id);
      const cle = cleLien(a.id, b.id).replace('lien', 'marche');
      if (x.vu(cle)) return;
      x.voir(cle);
      const [p, q] = [a, b].sort((m, n) => m.t - n.t), t = await seRepondent(x, p, q);
      if (!t) return;
      x.trouver({ sorte: 'rencontre', cle, cartes: [p, q], texte: t });
    },
  },
  arpenteuse: {
    nom: 'arpenteuse', ia: false, quoi: 'elle mesure toute ta carte : ce qui revient d\'année en année, ce qui s\'est tu, ce qui est neuf',
    async partir(x) { return [...Array.from({ length: Math.ceil(x.scene.combien() / 250) }, (_, k) => k), 'fin']; },
    async pas(x, k) {
      const m = x.memoire;
      m.mots ??= new Map(); m.n ??= 0;
      const lireLot = j => { for (const c of x.scene.lot(j * 250, 250)) {
        if (/agenda/.test(c.type) || x.traces.has(c.t) || x.f.debut != null && !(c.t >= x.f.debut && c.t <= x.f.fin)) continue;
        m.n++;
        const brut = court([c.titre, corps(c, 160)].join(' '), 260);
        for (const [r, mot] of sujetsDe(brut)) { const y = m.mots.get(r) || { mots: {}, l: [] }; y.mots[mot] = (y.mots[mot] || 0) + 1; y.l.push([c.t, c.id]); m.mots.set(r, y); }
      } };
      const jusque = k === 'fin' ? Math.ceil(x.scene.combien() / 250) : k + 1;
      for (let j = m.lu ?? 0; j < jusque; j++) lireLot(j);
      m.lu = jusque;
      if (k !== 'fin') return;
      const { reviennent, tus, neufs } = arpenter(m.mots, m.n, x.maintenant);
      for (const [quoi, l] of [['tu', tus], ['neuf', neufs], ['revient', reviennent]]) for (const s of l) {
        const cle = `sujet:${quoi}:${s.r}`;
        if (x.vu(cle)) continue;
        const cartes = [s.ids[0], ...s.ids.slice(-3)].filter((y, i, t) => t.indexOf(y) === i).map(i => x.scene.spica(i)).filter(Boolean);
        x.trouver({ sorte: 'sujet', cle, cartes, sujet: s.mot, texte: quoi === 'tu' ? `« ${s.mot} » : ${s.ids.length} cartes de ${mois(s.de)} à ${mois(s.a)}, puis plus rien.` : quoi === 'neuf' ? `« ${s.mot} » est nouveau : ${s.ids.length} cartes depuis ${mois(s.de)}.` : `« ${s.mot} » revient depuis ${mois(s.de)} : ${s.ids.length} cartes, sur ${s.annees} années.` });
      }
    },
  },
  visiteuse: creerVisiteuse({ siens, phrase, tient, non }),
};
export const la = m => (/^[aeiouéè]/.test(METIERS[m].nom) ? 'l\'' : 'la ') + METIERS[m].nom;
const maj = t => t[0].toUpperCase() + t.slice(1);
export const JARDIN = ['desherbeuse', 'relieuse', 'glaneuse'];
const cleLien = (a, b) => 'lien:' + [a, b].sort().join('|');
const cleMots = t => 'mots:' + plat(t).slice(0, 70);
const mois = t => new Date(t).toLocaleDateString('fr-CA', { month: 'long', year: 'numeric' });

// '' : vide ; null : à ne pas comparer (une photo sans rien d'autre que son nom) ; sinon, ce qui dit que deux cartes sont la même
export function signature(c) {
  const t = plat([c.verso, String(c.texte || '')].join(' ')), titre = plat(c.titre);
  if (/^(?:note|partage)$/.test(c.type)) return !t && !titre ? '' : (t || titre).length >= 12 ? 'n:' + (t || titre) : null;
  if (/vid[ée]o/.test(c.type)) return c.adresse && /^https?:/.test(c.adresse) ? 'v:' + c.adresse.replace(/[?#].*$/, m => /[?&](?:v|id)=/.test(m) ? m : '') : null;
  if (/conversation/.test(c.type)) return t.length >= 200 ? 'c:' + titre + '|' + t.slice(0, 1200) : null;
  return null;                                      // rendez-vous, photos : deux pareils peuvent être voulus
}

// ── arpenter : ce que les mots disent de toute la carte ──────────────────────
const COMMUNS = new Set(('question questions idee idees chose choses truc trucs temps jour jours annee annees mois semaine semaines matin soir nuit heure heures minute minutes personne personnes gens monde vie texte page pages liste resume lettre message conversation video videos photo photos note notes image images lien site exemple exemples aide aider explique expliquer comprendre comprends sais savoir penser pense trouver trouve chercher cherche utiliser besoin envie facon maniere chercher premiere premier derniere dernier deuxieme nouvelle nouveau nouveaux nouvelles petite petit petites petits grande grand meilleur meilleure mieux moins beaucoup toujours jamais encore vraiment aussi avant apres pendant depuis entre sinon alors donc contre selon parce quelque quelques plusieurs chaque autre autres certains certaine francais anglais english about using create write help make demande demander faire creer ecrire parler parle donner donne prendre mettre passer rester devenir voir regarder aller venir pouvoir devoir vouloir version deux trois quatre cinq sept huit neuf onze douze quinze vingt trente quarante cinquante soixante cent mille moitie double partie point points facile difficile possible impossible important simple rapide different differente differences difference comment pourquoi combien aujourd hier demain janvier fevrier mars avril juin juillet aout septembre octobre novembre decembre lundi mardi mercredi jeudi vendredi samedi dimanche pourpre https http tiktok youtube chatgpt claude gemini').split(' '));
export function sujetsDe(texte) {
  const r = new Map();
  for (const mot of String(texte).toLowerCase().split(/[^\p{L}]+/u)) {
    const p = plat(mot);
    if (p.length < 5 || COMMUNS.has(p) || /(?:ment|ements|er|ez|ait|aient|erai|erais|ons)$/.test(p)) continue;
    const [k] = racines(mot);
    if (k && !r.has(k)) r.set(k, mot);
  }
  return [...r];
}
// mots : Map racine → { mots: { mot: n }, l: [[t, id]] } ; n : cartes lues
export function arpenter(mots, n, maintenant) {
  const l = [...mots].filter(([, y]) => y.l.length >= 4 && y.l.length <= Math.max(6, n * 0.06)).map(([r, y]) => {
    const t = [...y.l].sort((a, b) => a[0] - b[0]);
    return { r, mot: Object.entries(y.mots).sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)[0][0], de: t[0][0], a: t.at(-1)[0], ids: t.map(x => x[1]), annees: new Set(t.map(x => new Date(x[0]).getFullYear())).size };
  });
  const fort = (a, b) => b.ids.length - a.ids.length, pris = new Set();
  // deux mots qui sont toujours dans les mêmes cartes ne font qu'un sujet
  const garder = (x, max) => { const r = []; for (const s of x.sort(fort)) { if (r.length >= max) break; if (r.some(y => y.ids.filter(i => s.ids.includes(i)).length >= 0.6 * s.ids.length) || pris.has(s.r)) continue; pris.add(s.r); r.push(s); } return r; };
  return {
    neufs: garder(l.filter(s => maintenant - s.de < 75 * J), 3),
    tus: garder(l.filter(s => maintenant - s.a > 180 * J && s.a - s.de > 21 * J), 4),
    reviennent: garder(l.filter(s => s.annees >= 3 && maintenant - s.a < 180 * J), 3),
  };
}

// ── les envoyer ──────────────────────────────────────────────────────────────
// prise() → l'IA, ou null ; enFile(f) : la file du cerveau, où ce que dit la personne passe entre
// deux pas ; auCalme() : une promesse tenue quand elle a fini de parler ; emettre('flora:fille', { fille }).
export function creerFilles({ stockage = globalThis.localStorage, prise, laScene, emettre = () => {}, maintenant = () => Date.now(), enFile = f => f(), auCalme = async () => {}, hasard = Math.random, appelsJour = APPELS_JOUR } = {}) {
  let ferme = false, fini = null, enCours = null;
  const rappelees = new Set(), memoires = new Map();    // ce qu'une fille retient en marchant, trop grand pour le téléphone
  const tout = () => lire(stockage), une = id => tout().filles.find(f => f.id === id);
  const modifier = g => { const x = tout(); g(x); return ecrireTout(x, stockage); };
  function ranger(f) {
    f.touche = maintenant();
    modifier(x => { const k = x.filles.findIndex(y => y.id === f.id); if (k >= 0) x.filles[k] = f; else x.filles.push(f); x.filles = x.filles.slice(-GARDEES); });
    emettre('flora:fille', { fille: structuredClone(f) });
  }

  // ancre : d'où part la visiteuse, { id } d'une carte ou { dit } ; jour : la visite du jour, que personne n'attend
  function envoyer({ metier, sujet, debut, fin, ancre, jour: duJour }) {
    const M = METIERS[metier];
    if (!M) return { ok: false, message: 'je n\'ai pas de fille de ce métier' };
    if (!laScene()?.lot) return { ok: false, message: 'il faut que Florilège soit ouvert' };
    if (M.ia && !prise()) return { ok: false, message: 'il lui faut une IA pour lire' };
    if (tout().filles.some(f => vivante(f) && f.metier === metier && plat(f.sujet) === plat(sujet) && f.debut === debut && !f.jour === !duJour && JSON.stringify(f.ancre) === JSON.stringify(ancre))) return { ok: true, message: `${maj(la(metier))} y est déjà.` };
    const f = { id: 'fi' + maintenant().toString(36) + tout().filles.length.toString(36), metier, ...(sujet ? { sujet } : {}), ...(debut != null ? { debut, fin } : {}), ...(ancre ? { ancre } : {}), ...(duJour ? { jour: true } : {}), ...(metier === 'visiteuse' && !duJour ? { vite: true } : {}),
      titre: `${maj(la(metier))}${sujet ? ` sur « ${sujet} »` : ''}${debut != null ? ` (du ${jour(debut)} au ${jour(fin)})` : ''}`, etat: 'attend', reste: null, vues: 0, total: 0, appels: 0, rates: 0, recolte: [], quand: maintenant() };
    // les visites du jour ne prennent pas la place des récoltes : la dernière qui attend encore, pas plus
    if (duJour) modifier(x => { const garde = x.filles.filter(y => y.jour && aVoir(y).length).at(-1); x.filles = x.filles.filter(y => !y.jour || y === garde || vivante(y)); });
    ranger(f); mener();
    return { ok: true, message: 'Elle est partie. Tu peux continuer à me parler.', id: f.id };
  }

  // chacune son tour, un pas à la fois
  function mener() { if (!fini) fini = boucle().finally(() => { fini = null; }); return fini; }
  async function boucle() {
    let k = 0;
    for (;;) {
      const l = ferme ? [] : tout().filles.filter(f => vivante(f) || f.etat === 'pause' && f.reprend && maintenant() >= f.reprend);
      if (!l.length) return;
      // celle qu'on attend devant la bulle passe d'abord, sans laisser d'abord finir la conversation
      const prochaine = l.find(f => f.vite) || l[k++ % l.length];
      if (!prochaine.vite) await auCalme();
      if (ferme) return;
      const f = une(prochaine.id);
      if (f) await enFile(() => pas(f));
      await null;
    }
  }
  const changer = (f, etat, plus = {}) => { Object.assign(f, plus, { etat }); if (!vivante(f)) { memoires.delete(f.id); f.reste = etat === 'pause' || etat === 'arretee' ? f.reste : null; } ranger(f); };

  async function pas(f) {
    if (rappelees.delete(f.id)) return changer(f, 'arretee');
    const scene = laScene(), M = METIERS[f.metier];
    if (!scene?.lot) return changer(f, 'pause', { raison: 'Florilège est fermé', reprend: maintenant() + 60e3 });
    if (!M) return changer(f, 'arretee');
    enCours = f.id;
    const x = tout(), refus = new Set(x.refus), traces = new Set(x.traces), vus = [];
    let stop = false;
    const outils = {
      f, scene, hasard, maintenant: maintenant(), traces, memoire: memoires.get(f.id) || (memoires.set(f.id, {}), memoires.get(f.id)),
      vu: c => refus.has(c) || vus.includes(c) || f.recolte.some(r => r.cle === c), voir: c => { vus.push(c); }, fini: () => { stop = true; },
      trouver: t => { if (f.recolte.length < 30 && !f.recolte.some(r => r.cle === t.cle)) f.recolte.push({ ...t, n: f.recolte.length + 1, cartes: t.cartes.map(c => ({ id: c.id, titre: court(c.titre, 80), t: c.t, type: c.type })), etat: 'attend' }); },
      forte: M.ia && !prise()?.local,
      demander: async q => {
        const auj = jour(maintenant()), y = tout(), n = y.jour === auj ? y.appels || 0 : 0;
        if (n >= appelsJour) { const e = new Error('assez pour aujourd\'hui'); e.repos = true; throw e; }
        const p = prise();
        if (!p) throw new Error('plus d\'IA à qui demander');
        modifier(z => { z.jour = auj; z.appels = n + 1; }); f.appels++;
        return String(await p.envoyer(Array.isArray(q) ? q : [{ role: 'user', content: q }], {}));
      },
    };
    try {
      if (f.reste == null) {
        f.reste = await M.partir(outils); f.total = f.reste.length; f.vues = 0;
        return f.reste.length ? changer(f, 'marche') : changer(f, 'vide');
      }
      await M.pas(outils, f.reste[0]);
      f.reste.shift(); f.vues++; f.rates = 0;
      if (vus.length) modifier(z => { z.refus = [...z.refus, ...vus.filter(v => !z.refus.includes(v))].slice(-REFUS_MAX); });
      if (rappelees.delete(f.id)) return changer(f, 'arretee');
      if (stop || !f.reste.length) return changer(f, f.recolte.length ? 'finie' : 'vide', { finie: maintenant() });
      return changer(f, 'marche');
    } catch (e) {
      if (e?.repos) { const d = new Date(maintenant()); return changer(f, 'pause', { raison: 'j\'ai assez demandé à l\'IA pour aujourd\'hui', reprend: new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 6).getTime() }); }
      // une carte qui rate se saute ; trois de suite, elle se repose
      f.rates++; f.reste?.shift(); f.vues++;
      if (f.reste == null || f.rates >= RATES_MAX) return changer(f, 'pause', { raison: court(e?.message || e, 160), rates: 0 });
      return f.reste.length ? changer(f, 'marche') : changer(f, f.recolte.length ? 'finie' : 'vide', { finie: maintenant() });
    } finally { enCours = null; }
  }

  return {
    envoyer, mener,
    rappeler(id) {
      const l = tout().filles.filter(f => (!id || f.id === id) && (vivante(f) || f.etat === 'pause'));
      for (const f of l) if (enCours === f.id) rappelees.add(f.id); else changer(f, 'arretee');
      return l.length;
    },
    reprendre(id) { const f = une(id); if (!f || !/pause|arretee/.test(f.etat)) return false; changer(f, f.reste == null ? 'attend' : 'marche', { raison: '', reprend: 0 }); mener(); return true; },
    // ce que la personne a répondu à une trouvaille : oui, non ; une chose refusée ne revient pas
    repondre(id, n, etat, plus = {}) { return repondre(id, n, etat, plus, stockage); },
    liste: () => tout().filles, enCours: () => enCours, attendre: () => fini || Promise.resolve(),
    fermer() { ferme = true; },
  };
}
// (la bulle seule peut répondre aussi : la récolte est dans le téléphone)
export function repondre(id, n, etat, { trace } = {}, stock = globalThis.localStorage) {
  const x = lire(stock), f = x.filles.find(y => y.id === id), r = f?.recolte.find(y => y.n === n);
  if (!r) return null;
  r.etat = etat;
  if (etat === 'non' || etat === 'oui') x.refus = [...x.refus.filter(c => c !== r.cle), r.cle].slice(-REFUS_MAX);
  const neuves = [trace].flat().filter(Number.isFinite);
  if (neuves.length) x.traces = [...x.traces, ...neuves].slice(-TRACES_MAX);
  return ecrireTout(x, stock) ? r : null;
}
export function oublier(id, stock = globalThis.localStorage) { const x = lire(stock); x.filles = x.filles.filter(f => f.id !== id); return ecrireTout(x, stock); }
export const aVoir = f => f.recolte.filter(r => r.etat === 'attend');

// ── les dire ─────────────────────────────────────────────────────────────────
const pl = (n, un, plus) => `${n} ${n > 1 ? plus : un}`;
const SORTES = { lien: ['lien', 'liens'], intention: ['chose qui attend', 'choses qui attendent'], jeter: ['carte à jeter', 'cartes à jeter'], texte: ['texte', 'textes'], rencontre: ['rencontre', 'rencontres'], sujet: ['sujet', 'sujets'], visite: ['visite', 'visites'] };
export const recolteEnMots = f => { const n = {}; for (const r of f.recolte) n[r.sorte] = (n[r.sorte] || 0) + 1; return Object.entries(n).map(([s, k]) => pl(k, ...SORTES[s])).join(', '); };
export function ouEnEst(f) {
  const r = f.recolte.length ? ` Elle a déjà ${recolteEnMots(f)}.` : '';
  switch (f.etat) {
    case 'attend': return 'Elle se prépare.';
    case 'marche': return `En chemin : ${f.vues} sur ${f.total}.${r}`;
    case 'pause': return `Elle se repose${f.raison ? ` : ${f.raison}` : ''}.${f.reprend ? ' Elle repartira seule.' : ''}${r}`;
    case 'arretee': return `Rappelée${f.total ? ` après ${f.vues} sur ${f.total}` : ''}.${r || ' Elle n\'avait encore rien trouvé.'}`;
    case 'vide': return f.total ? 'Elle est revenue les mains vides : rien qui vaille la peine de te déranger.' : 'Elle n\'a trouvé aucune carte où aller.';
    case 'finie': return `Elle est revenue avec ${recolteEnMots(f)}.`;
  }
  return '';
}
const METIER_MOTS = [['relieuse', /reli|lien|couds|tiss|attach/], ['glaneuse', /glan|intention|promesse|projet|suspens|en plan|attend/], ['desherbeuse', /desherb|menage|double|nettoy|vide|sarcl/], ['lectrice', /lectrice|lire|lis\b|histoire|analys|etudi|long cours|fouill/], ['marcheuse', /march|promen|balad|butin|flan|hasard|rencontr/], ['visiteuse', /visit|\bpasse\b/], ['arpenteuse', /arpent|mesur|sujets|themes|statist|vue d ensemble|panorama/], ['jardin', /jardin|toutes/]];
export function metierDe(mot) { const m = plat(mot); return !m ? null : METIERS[m] ? m : METIER_MOTS.find(([, re]) => re.test(m))?.[0] || null; }
// ce qu'elle fera, dit avant de partir
export function plan({ metier, sujet, quand }) {
  const M = METIERS[metier];
  return `Envoyer ${la(metier)}${sujet ? ` sur « ${sujet} »` : ''}${quand ? ` (${quand})` : ''} : ${M.quoi}. ${M.ia ? 'Elle travaille pendant que tu fais autre chose, Florilège ouvert' : 'C\'est rapide, et sans l\'IA'} ; rien ne change sans ton oui`;
}
