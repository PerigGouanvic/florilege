// La voie courte, étape par étape : chaque étape regarde la demande et, si elle sait y répondre
// sans la grande question à l'IA, répond et rend true. La première qui sait gagne ; si aucune ne
// sait, le cerveau (flora-cerveau.js) pose la grande question, avec ce qui a déjà été trouvé.
//
// Les règles de langue sont dans flora-reponses.js et flora-court.js ; ici, l'ordre, et les cartes.
//   voieCourte(x) → { fini, trouvaille }
//   x : { dit, per, quand, scene, regard, premiere, aiguille, rappel, toutes, parlees, avant, derniere,
//         proposees, piece, finir(texte, geste, choix), sur([, geste, args]), trouverPour(phrase, page, période, …),
//         demander(question), nommees, essais }
// Essais : outils/tests/test_flora_cerveau.mjs, et le banc (outils/banc).
import { plat, racine } from './flora-apprend.js?v=20261229-2';
import { motsDAvance, calculer } from './flora-outils.js?v=20261229-2';
import { periodeDans } from './flora-periodes.js?v=20261229-2';
import { jour, court } from './flora-consigne.js?v=20261229-7';
import { motsDIci } from './flora-mots-dici.js?v=20261229-2';
import { enchainer } from './flora-cerveau-actions.js?v=20261229-7';
import * as voie from './flora-court.js?v=20261229-2';
import * as sures from './flora-reponses.js?v=20261229-2';
import * as wiki from './flora-wiki.js?v=20261226-2';

const SORTES = [[/ (?:chatgpt|chat gpt|claude|gemini|perplexity|conversations?|l ia|une ia|discut\w*|demande[er]?) /, 'conversation'], [/ (?:videos?|tiktok|youtube) /, 'video'], [/ (?:photos?|images?) /, 'photo'], [/ (?:notes?|note|ecrit|fleurs?) /, 'note'], [/ (?:rendez vous|agenda) /, 'agenda']];
export const lesSortesDites = dit => SORTES.filter(([re]) => re.test(` ${plat(dit)} `)).map(x => x[1]);
export const laSorte = dit => lesSortesDites(dit)[0] || null;
// le nom que la scène donne à une sorte (sorteDe, flora-scene.js)
export const lesSortes = s => s === 'video' ? ['vidéo TikTok', 'vidéo partagée'] : [s];
export const enMots = t => new Date(t).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ');
const NOMS_DES_SORTES = 'photo photos image images video videos note notes fleur fleurs conversation conversations rendez vous agenda';
export const CECI = / (?:cette|cet|celle ci|celui ci|celles ci|ici|ce moment|ce jour|cette epoque|a ce moment la) /;

const nom = c => `« ${court(c.titre, 60)} »`;
const bord = dit => ` ${plat(dit)} `;
const compte = (a, quand) => calculer(a, quand).replace(/^calculer : (?:.*?, c'est )?/, '');
const elueDe = r => r?.choisies?.length ? r.cartes.find(c => c.id === r.choisies[0]) : r?.comment === 'exact' ? r.cartes[0] : null;
const oublier = x => { x.nommees.length = 0; x.essais.length = 0; };
const periodeOu = (x, phrase) => x.piece('dates') ? periodeDans(phrase, x.quand) : null;
const direLeGeste = (x, g) => { const v = x.sur(g); if (v) x.finir(g[0], v); return !!v; };
const laquelle = (x, l) => { x.nommees.push(...l); x.finir(`Laquelle ?\n${l.map(c => `- ${nom(c)} (${enMots(c.t)})`).join('\n')}`, null); return true; };

// ── ce qui se garde ──
function retenir(x) {
  const t = voie.memoire(x.dit), v = t && x.sur(['', 'retenir', { texte: t }]);
  if (v) x.finir('Je le retiens ?', v);
  return !!v;
}
// « …, garde-moi ça » : ses mots, et leur jour si elle en nomme un d'avant aujourd'hui
function garderSesMots(x) {
  const age = sures.anneeDAge(x.dit), dite = sures.aGarder(x.dit) || (!voie.morceaux(x.dit) && sures.noteQue(x.dit)) || null, t = age && dite ? sures.sansNaissance(dite) : dite, minuit = new Date(x.quand).setHours(0, 0, 0, 0), avant = x.per && x.per.fin < minuit + 1;
  if (t && age) return direLeGeste(x, [`C'était en ${age.annee}, si je compte bien. Je garde ça là, avec tes mots ?`, 'poserFleur', { texte: t, t: `${age.annee}-${String(age.mois).padStart(2, '0')}-15` }]);
  return !!t && direLeGeste(x, [avant ? `Je garde ça au ${enMots(x.per.debut)}, avec tes mots ?` : 'Je garde ça, avec tes mots ?', 'poserFleur', { texte: t, ...(avant ? { t: jour(x.per.debut) } : {}) }]);
}

// ── la vue ──
function decaler(x) {
  // « avance dans le temps, je veux voir les jours qui s'en viennent » : ce temps-là
  if (x.per && / (?:avanc\w*|recul\w*|remont\w*|descend\w*|va|vas) (?:donc |un peu |moi )*(?:dans le (?:temps|passe|futur)|plus (?:loin|tard|tot)) /.test(bord(x.dit)) && direLeGeste(x, [`Du ${enMots(x.per.debut)} au ${enMots(x.per.fin)} : je t'y emmène ?`, 'cadrer', { debut: jour(x.per.debut), fin: jour(x.per.fin) }])) return true;
  const la = sures.decalage(x.dit, x.regard) || (!x.per && sures.elargir(x.dit, x.regard));
  return !!la && direLeGeste(x, [`Du ${enMots(la.debut)} au ${enMots(la.fin)} : je t'y emmène ?`, 'cadrer', { debut: jour(la.debut), fin: jour(la.fin) }]);
}
// « c'est qui qui m'avait dit ça » : la conversation d'où venait la réponse
async function quiADit(x) {
  if (!/ qui (?:est ce )?(?:qui |c est )*(?:m a|m avait|m avais|a) (?:\w+ )?(?:dit|repondu|donne|conseille|suggere) (?:ca|cela)(?: deja)? $/.test(bord(x.dit))) return false;
  const la = [x.regard?.fixee && x.scene.spica?.(x.regard.fixee), ...x.parlees.map(c => x.scene.spica?.(c.id)), ...(!x.parlees.length && x.avant ? (await x.trouverPour(x.avant, null, periodeOu(x, x.avant), { large: true }))?.cartes || [] : [])].filter(Boolean).find(c => c.source);
  if (!la) { oublier(x); return false; }
  x.finir(`C'est ${la.source}, dans ${nom(la)} (${enMots(la.t)}).`, x.sur(['', 'voler', { id: la.id }]));
  return true;
}
// « emmène-moi à ma plus vieille carte »
function laPremiere(x) {
  if (!x.scene.periode || !sures.laPlusVieille(x.dit) || voie.morceaux(x.dit)) return false;
  const s = laSorte(x.dit), c = x.scene.periode({ debut: -9e12, fin: 9e12, sortes: s ? lesSortes(s) : [], max: 12 }).cartes[0];
  if (!c) return false;
  x.nommees.push(c);
  return direLeGeste(x, [`La plus ancienne, c'est ${nom(c)} (${enMots(c.t)}). Je t'y emmène ?`, 'voler', { id: c.id }]);
}
// « c'est quoi la dernière note que je me suis écrite » : la dernière, et ce qu'elle dit
async function laDerniere(x) {
  const { dit, scene, quand } = x, s = laSorte(dit);
  if (!scene.dernieres || !s || s === 'agenda' || x.per || !/ derniere? (?:note|photo|video|conversation) /.test(bord(dit)) || !/ (?:quoi|quelle|quel|lis|dis|disait|dit) /.test(bord(dit)) || !scene.dernieres({ sorte: s, avant: quand }).length) return false;
  if (motsDAvance(dit, { ignorer: `${NOMS_DES_SORTES} derniere dernier ecrite ecrit prise pris meme faite garde gardee mise` }).length) return false;
  const [c] = scene.dernieres({ sorte: s, avant: quand }); let t = ''; try { t = sures.citation(await scene.lire(c.id)); } catch (_) { /* le titre suffira */ }
  x.nommees.push(c); x.essais.push({ mots: '', n: 1, comment: 'exact', ids: [c.id] });
  x.finir(`Ta dernière ${s === 'video' ? 'vidéo' : s}, le ${enMots(c.t)} : ${t && plat(t) !== plat(c.titre) ? `${s === 'note' ? '' : `${nom(c)}, `}« ${t} »` : nom(c)}. Je t'y emmène ?`, x.sur(['', 'voler', { id: c.id }]));
  return true;
}
// « c'est trop gros, remets-la comme avant »
function commeAvant(x) {
  if (!sures.commeAvant(x.dit)) return false;
  const m = String(x.derniere).match(/ACTION (avancer|reculer) (\{[^\n]*\})/), p = bord(x.dit);
  let ids = x.proposees, g = m ? (m[1] === 'avancer' ? 'reculer' : 'avancer') : / trop (?:gros|grosse|pres) /.test(p) ? 'reculer' : / trop (?:petit|petite|loin) /.test(p) ? 'avancer' : '';
  if (m) try { const a = JSON.parse(m[2]); ids = [].concat(a.ids || a.id || []); } catch (_) { /* celles proposées */ }
  // ce que Florilège a noté du geste fait : « Fait : Avancer « neige.jpg ». »
  const f = !m && String(x.fait).match(/(Avancer|Reculer)[^«]*((?:«[^»]+»[^«]*)+)/);
  if (f) { g = f[1] === 'Avancer' ? 'reculer' : 'avancer'; if (!ids.length) ids = [...f[2].matchAll(/«\s*([^»]+?)\s*»/g)].map(k => (x.scene.chercher?.(k[1]) || []).find(c => plat(c.titre).startsWith(plat(k[1]).slice(0, 30)))?.id).filter(Boolean); }
  if (!ids.length && x.parlees.length === 1) ids = [x.parlees[0].id];
  return !!g && !!ids.length && direLeGeste(x, [g === 'reculer' ? 'Je la recule, comme avant ?' : 'Je l\'avance, comme avant ?', g, { ids }]);
}
function toutVoir(x) {
  if (!sures.demandeTout(x.dit) || !x.scene.periode) return false;
  const premier = x.scene.periode({ debut: -9e12, fin: 9e12, max: 12 }).cartes[0];
  return !!premier && direLeGeste(x, [`Tout, depuis le ${enMots(premier.t)} : je t'y emmène ?`, 'cadrer', { debut: jour(premier.t), fin: jour(x.quand) }]);
}
// rien à l'écran : le dire, au lieu de décrire ce qui n'y est pas
function rienALEcran(x) {
  const r = x.regard;
  if (!/^ce qu.elle regarde$/i.test(x.premiere?.nom || '') || !r || r.visibles?.length) return false;
  x.finir(`Rien : aucune carte à l'écran.${Number.isFinite(r.debut) ? ` Tu regardes autour du ${enMots((r.debut + r.fin) / 2)}.` : ''}`, null);
  return true;
}
// « juste avant que je déménage » : ce moment-là, et le mois d'à côté
async function acoteDe(x) {
  const rp = !x.per && sures.repere(x.dit), c = rp && elueDe(await x.trouverPour(rp.phrase, null, null, { seule: true }));
  if (c) { const e = sures.autourDe(c.t, rp.sens); if (direLeGeste(x, [`${nom(c)}, c'est le ${enMots(c.t)}. Je te montre le mois ${rp.sens < 0 ? 'd\'avant' : 'd\'après'} ?`, 'cadrer', { debut: jour(e.debut), fin: jour(e.fin) }])) return true; }
  if (rp) oublier(x);
  return false;
}

// ── lire et compter, sans l'IA ──
async function lireTelQuel(x) {
  if (!x.regard?.fixee || !sures.demandeLecture(x.dit)) return false;
  let c = null; try { c = await x.scene.lire(x.regard.fixee); } catch (_) { /* l'IA essaiera */ }
  const t = String(c?.texte || '').trim();
  if (!t || c.type === 'conversation' || t.length > 1500) return false;
  x.nommees.push(c); x.finir(`${enMots(c.t)} :\n${t}`, null); return true;
}
function ceQuiVient(x) {
  if (!x.scene.periode || !sures.demandeAgenda(x.dit, x.per, x.quand)) return false;
  const debut = Math.max(x.per.debut, x.quand), l = x.scene.periode({ debut, fin: x.per.fin, max: 8 }).cartes;
  x.nommees.push(...l);
  x.finir(sures.agenda(l, { debut, fin: x.per.fin }) + (l.length === 1 ? ' Je t\'y emmène ?' : ''), l.length === 1 ? x.sur(['', 'voler', { id: l[0].id }]) : null);
  return true;
}
function combien(x) {
  const { dit, per, quand } = x, s = laSorte(dit);
  if (!x.scene.periode || !s || !sures.demandeCombien(dit) || motsDAvance(dit, { ignorer: `${per?.mots || ''} ${NOMS_DES_SORTES} mis mise mets ai as` }).length) return false;
  const r = x.scene.periode({ debut: per?.debut ?? 0, fin: per?.fin ?? 9e12, sortes: lesSortes(s), max: 6 });
  x.nommees.push(...r.cartes);
  x.finir(sures.combienDe(s, r.n, r.cartes, per ? `du ${enMots(per.debut)} au ${enMots(Math.min(per.fin, Math.max(quand, per.debut)))}` : 'dans ta carte'), null);
  return true;
}
// « la fin de semaine passée, j'avais mis quoi comme vidéos » : celles de ce temps-là
function lesquelles(x) {
  const { dit, per } = x, s = laSorte(dit);
  if (!x.scene.periode || !s || !per || !sures.demandeLesquelles(dit) || motsDAvance(dit, { ignorer: `${per.mots} ${NOMS_DES_SORTES} mis mise mets ai as prises pris` }).length) return false;
  const r = x.scene.periode({ debut: per.debut, fin: per.fin, sortes: lesSortes(s), max: 10 });
  x.nommees.push(...r.cartes);
  if (!r.n) { x.finir(`Aucune, du ${enMots(per.debut)} au ${enMots(per.fin)}.`, null); return true; }
  x.finir(`${r.n > 1 ? `${r.n}, dans l'ordre :\n` : ''}${r.cartes.map(c => `${r.n > 1 ? '- ' : ''}${nom(c)} (${enMots(c.t)})`).join('\n')}`, r.cartes.length > 1 ? x.sur(['', 'montrer', { ids: r.cartes.map(c => c.id) }]) : x.sur(['', 'voler', { id: r.cartes[0].id }]));
  return true;
}
// « garde Orion pis la bûche, les deux autres tu peux les jeter »
async function lesAutres(x) {
  const { dit, per, scene, regard } = x, q = sures.saufCelles(dit), s = laSorte(dit);
  if (!q?.gardees.length) return false;
  const tout = (per && scene.periode ? scene.periode({ debut: per.debut, fin: per.fin, sortes: s ? lesSortes(s) : [], max: 20 }).cartes : (regard?.visibles || []).filter(c => !s || plat(c.type).startsWith(s)));
  if (tout.length < 2 || (!per && !s)) return false;
  const la = [];
  for (const g of q.gardees) { const c = elueDe(await x.trouverPour(g, null, null, { seule: true, parmi: tout, entre: per ? [per.debut, per.fin] : null })); if (!c || !tout.some(y => y.id === c.id)) { oublier(x); return laquelle(x, tout); } la.push(c.id); }
  const l = tout.filter(c => !la.includes(c.id));
  if (!l.length) { oublier(x); return false; }
  x.nommees.push(...l);
  return direLeGeste(x, [`Les autres : ${l.map(nom).join(', ')}. ${q.geste === 'effacer' ? `Je ${l.length > 1 ? 'les' : 'la'} mets à la corbeille ?` : `Je ${l.length > 1 ? 'les' : 'la'} recule ?`}`, q.geste, { ids: l.map(c => c.id) }]);
}
// « bon, je te laisse, bye » : rien à faire, un mot suffit
async function auRevoir(x) {
  if (!sures.auRevoir(x.dit)) return false;
  let t = ''; try { t = sures.sansAnnonce(await x.demander(`Un ami te dit : « ${court(x.dit, 200)} »\n\nRéponds-lui en français, en le tutoyant, d'une seule phrase courte et simple, sans question.`)); } catch (_) { /* le mot par défaut */ }
  x.finir(t && t.length <= 160 && !/\?/.test(t) && !sures.autreEcriture(t, x.dit) && !sures.pretend(t) ? t : 'À plus tard.', null);
  return true;
}
// « supprime une des vidéos de la semaine » : laquelle ? jamais au hasard
function uneDes(x) {
  const { dit, per, scene, regard } = x, s = laSorte(dit);
  if (!/ (?:supprim|effac|jett?|enlev|debarrass)\w* (?:moi )?(?:de )?une? (?:des|de (?:mes|ces|tes)) /.test(bord(dit)) || !scene.periode || !(per || regard?.visibles?.length)) return false;
  const l = (per ? scene.periode({ debut: per.debut, fin: per.fin, sortes: s ? lesSortes(s) : [], max: 6 }).cartes : regard.visibles.filter(c => !s || plat(c.type).startsWith(s))).slice(0, 6);
  return l.length > 1 && laquelle(x, l);
}

// ── les cartes nommées ──
// deux cartes, l'une après l'autre : chacune se cherche à part
async function deuxCartes(x) {
  const { dit, per, premiere, quand } = x, deux = sures.deuxCartes(dit);
  const g = deux && (sures.gesteDeLaPaire(dit) || (premiere?.lectures[0] === 'calculer' ? 'calculer' : premiere?.gestes[0]));
  // « relie A à B, puis emmène-moi à C » : deux ordres, dont une paire (plusieursOrdres)
  if (deux && (voie.morceaux(dit) || []).some(m => sures.deuxCartes(m))) return false;
  if (!deux || per?.mots?.includes(' et ') || (g === 'calculer' && per) || !/^(?:relier|plier|rassembler|calculer|bouquet)$/.test(g || '')) return false;
  const l = [];
  for (const m of deux) { const c = elueDe(await x.trouverPour(m, premiere, periodeOu(x, m), { seule: true, sauf: l.map(y => y.id) })); if (c && !l.some(y => y.id === c.id)) l.push(c); }
  if (l.length === 2) {
    const [a, b] = l.slice().sort((m, n) => m.t - n.t);
    if (g === 'calculer') { x.finir(`Entre ${nom(a)} et ${nom(b)} : ${compte({ de: jour(a.t), a: jour(b.t) }, quand)}`, null); return true; }
    if (direLeGeste(x, voie.geste({ gestes: [g] }, { dit, cartes: [a, b] }))) return true;
  }
  oublier(x);
  return false;
}
// « la deuxième », dans ce que Flora vient de dire
async function dansLOrdre(x) {
  const { dit, premiere, scene } = x;
  let c = null;
  if (x.piece('sures') && !x.parlees.length) { const l = sures.items(x.derniere), k = voie.rang(dit, l.length); if (k >= 0) c = elueDe(await x.trouverPour(l[k], null, null, { seule: true })); }
  const k = voie.rang(dit, x.parlees.length), c0 = c || (k >= 0 && scene.spica?.(x.parlees[k].id));
  if (!c0) return false;
  x.nommees.push(c0);
  const o = { dit, cartes: [c0] };
  return direLeGeste(x, (premiere?.gestes.length && voie.geste(premiere, o)) || voie.geste({ gestes: ['voler'] }, o));
}
// « non, pas celle-là : celle de cet été » : la même demande, sans celle-là
async function pasCelleLa(x) {
  const r = x.avant && sures.reprise(x.dit);
  if (!r || (!r.precise && !x.proposees.length)) return false;
  const per = periodeOu(x, r.precise), t = await x.trouverPour(`${x.avant} ${per ? '' : r.precise}`.trim(), null, per, { seule: true, sauf: x.proposees }), c = elueDe(t) || (t?.cartes.length === 1 ? t.cartes[0] : null);
  if (c) return direLeGeste(x, voie.geste({ gestes: ['voler'] }, { dit: x.dit, cartes: [c] }));
  if (per) return direLeGeste(x, ['Je ne suis pas sûre de laquelle. Je t\'emmène à ce moment-là ?', 'cadrer', { debut: jour(per.debut), fin: jour(per.fin) }]);
  oublier(x);
  return false;
}

// ── deux ordres dans une phrase : un à un, puis proposés ensemble ──
async function plusieursOrdres(x) {
  const l = x.piece('enchainer') && !voie.estQuestion(x.dit) ? voie.morceaux(x.dit) : null;
  if (!l) return false;
  const faits = [];
  let avantCartes = [], avantMots = '', page = null, manque = '';
  for (const m of l) {
    const note = x.piece('sures') && sures.noteQue(m), vn = note && x.sur(['', 'poserFleur', { texte: note }]);
    if (vn) { faits.push(vn); avantMots = motsDAvance(m).slice(0, 1).join(' '); continue; }
    const paire = x.piece('sures') && sures.deuxCartes(m), gp = paire && (sures.gesteDeLaPaire(m) || 'relier');
    if (paire) {
      const l2 = []; for (const p of paire) { const c = elueDe(await x.trouverPour(p, null, periodeOu(x, p), { seule: true, sauf: l2.map(c => c.id) })); if (c) l2.push(c); }
      const v = l2.length === 2 && x.sur(voie.geste({ gestes: [gp] }, { dit: m, cartes: l2 }));
      if (v) { faits.push(v); avantCartes = l2; avantMots = ''; continue; }
    }
    const pm = periodeOu(x, m), y = wiki.choisir(x.toutes, { message: m, drapeaux: new Set(pm ? ['periode'] : []), max: 1, budget: 5000 }).find(z => !z.page.toujours && !z.repli);
    page = y && y.score >= 1.2 ? y.page : page;
    if (!page?.gestes.length || page.lectures[0] === 'periode') break;
    const siens = motsDAvance(m, { ignorer: wiki.motsDeTournure([page], m) });
    const memes = voie.parleDesMemes(m) && avantCartes.length, aLier = page.gestes[0] === 'relier' && avantCartes.length === 1 && siens.length, sansCarte = (memes && !aLier) || /^(?:cadrer|ranger|retenir)$/.test(page.gestes[0]);
    let r = sansCarte ? null : await x.trouverPour(m, page, pm, { seule: !!aLier, sauf: aLier ? avantCartes.map(c => c.id) : [] });
    // « … pis la manquée en arrière » : la manquée de quoi ? de ce que disait l'ordre d'avant
    if (!sansCarte && avantMots && (!r?.cartes.length || (r.comment !== 'exact' && (r.loin || siens.length < 2)))) r = await x.trouverPour(`${avantMots} : ${m}`, page, pm, { sauf: avantCartes.map(c => c.id) }) || r;
    // … et de la même sorte : une photo, après une photo
    if (!sansCarte && avantCartes.length === 1 && r?.cartes.length > 1 && !laSorte(m)) { const l2 = r.cartes.filter(c => c.type === avantCartes[0].type); if (l2.length === 1) r = { ...r, cartes: l2, choisies: [l2[0].id] }; }
    avantMots = siens.slice(-1).join(' ');
    const trouvees = r?.choisies?.length ? r.cartes.filter(c => r.choisies.includes(c.id)) : r?.comment === 'exact' ? r.cartes : [];
    const cartes = aLier && trouvees.length ? [avantCartes[0], trouvees[0]] : memes ? avantCartes : trouvees;   // « attache-la au concert »
    const v = x.sur(voie.geste(page, { dit: m, per: pm, cartes, sorte: laSorte(m) || '' }));
    if (!v) { if (r && !cartes.length) manque = m; break; }
    faits.push(v); if (cartes.length) avantCartes = cartes;
  }
  // la première est claire, la carte de la seconde ne se trouve pas : la première, et le dire
  if (faits.length === 1 && l.length === 2 && manque) { x.finir(`Je peux faire la première chose : ${faits[0].resume[0].toLowerCase()}${faits[0].resume.slice(1).replace(/[.\s]+(?=»?$)/, ' ')}. Pour « ${manque} », je ne trouve pas la carte. Je fais la première ?`, faits[0]); return true; }
  if (faits.length === l.length) { x.finir(`Je fais les ${faits.length === 2 ? 'deux' : 'trois'}, l'un après l'autre ?`, enchainer(faits)); return true; }
  oublier(x);
  return false;
}

// ── compter les jours : la carte donne la date, Florilège compte ──
async function compterLesJours(x) {
  const { dit, scene, quand } = x;
  if (x.per || /\d/.test(dit) || !(x.piece('sures') ? sures.demandeCalcul(dit) : x.premiere?.lectures[0] === 'calculer')) return false;
  // « avant la piqûre du chien » : une chose qui s'en vient, si la phrase attend
  const attend = / (?:reste combien|il reste|dodos|dans combien|d ici|avant) /.test(bord(dit)) && scene.periode?.({ debut: quand, fin: 9e12, max: 12 });
  const page = x.premiere?.lectures[0] === 'calculer' ? x.premiere : x.toutes.find(p => p.lectures[0] === 'calculer') || null;
  const r = await x.trouverPour(dit, page, null, attend?.n ? { entre: [quand, 9e12], parmi: attend.cartes } : {});
  const l = r?.choisies?.length ? r.cartes.filter(c => r.choisies.includes(c.id)).sort((a, b) => a.t - b.t) : [];
  if (l.length === 2) { x.finir(`Entre ${nom(l[0])} et ${nom(l[1])} : ${compte({ de: jour(l[0].t), a: jour(l[1].t) }, quand)}`, null); return true; }
  if (l.length === 1) { x.finir(`${nom(l[0])}, c'est ${compte({ jour: jour(l[0].t) }, quand)}`, x.sur(['', 'voler', { id: l[0].id }])); return true; }
  oublier(x);
  return false;
}

// « Odile revient dans combien de mes affaires » : compté dans toute la carte
function compterLesCartes(x) {
  const { dit, scene, per } = x, m = motsDAvance(dit, { ignorer: `${per?.mots || ''} revient reviens revenait` });
  if (!scene.compter || !sures.demandeCompte(dit) || !m.length || laSorte(dit) === 'video' || laSorte(dit) === 'photo') return false;
  const r = scene.compter(m.join(' '), per ? { debut: per.debut, fin: per.fin } : {}), l = r.n ? (scene.chercher(m.join(' ')) || []).filter(c => !per || (c.t >= per.debut && c.t <= per.fin)).slice(0, 12) : [];
  if (!r.n) return false;
  x.nommees.push(...l); x.essais.push({ mots: m.join(' '), n: r.n, comment: 'exact', ids: l.map(c => c.id) });
  const s = Object.entries(r.parSorte || {}).sort((a, b) => b[1] - a[1]).map(([g, n]) => `${n} × ${g}`).join(', ');
  x.finir(`« ${m.join(' ')} » est dans ${r.n} carte${r.n > 1 ? 's' : ''}${s ? ` (${s})` : ''}${r.n > 1 && r.premiere && r.derniere ? `, du ${enMots(r.premiere.t)} au ${enMots(r.derniere.t)}` : ''}.${l.length > 1 ? ' Je les rassemble ?' : ''}`, l.length > 1 ? x.sur(['', 'rassembler', { ids: l.map(c => c.id) }]) : l.length ? x.sur(['', 'voler', { id: l[0].id }]) : null);
  return true;
}
// « du pain avant ou après la musique » : la plus ancienne carte de chaque côté
async function avantOuApres(x) {
  const deux = sures.avantOuApres(x.dit), l = [];
  if (!deux) return false;
  for (const m of deux) {
    const r = await x.trouverPour(m, null, null, { ensemble: true }), c = r?.cartes.length ? r.cartes.filter(c => !r.choisies?.length || r.choisies.includes(c.id)).sort((a, b) => a.t - b.t)[0] : null;
    if (!c || (l[0] && l[0].id === c.id)) { oublier(x); return false; }
    l.push(c);
  }
  const [a, b] = l, sujet = t => motsDAvance(t).join(' ') || t;
  x.finir(`${a.t < b.t ? 'Avant' : 'Après'}, d'après ta carte. Le plus ancien que j'y trouve : pour « ${sujet(deux[0])} », ${nom(a)} (${enMots(a.t)}) ; pour « ${sujet(deux[1])} », ${nom(b)} (${enMots(b.t)}).`, null);
  return true;
}
// « fais-moi le tour de mon automne » : des choses nommées, dans l'ordre
async function raconter(x) {
  const { dit, per, scene, quand, premiere: P } = x;
  if (!per || !scene.periode || P?.lectures[0] !== 'periode' || !/^raconter/i.test(P.nom) || motsDAvance(dit, { ignorer: `${per.mots} ${wiki.motsDeTournure([P], dit)} phrases mots lignes` }).length) return false;
  const tout = scene.periode({ debut: per.debut, fin: Math.min(per.fin, quand), max: 60 }).cartes;
  if (tout.length < 4) return false;
  const l = sures.varier(tout, 16), ou = `du ${enMots(per.debut)} au ${enMots(Math.min(per.fin, quand))}`;
  x.nommees.push(...l);
  x.essais.push({ mots: per.mots, n: tout.length, comment: 'exact', ids: l.map(c => c.id) });
  let t = ''; try { t = sures.sansAnnonce(await x.demander(sures.questionRecit(l, dit, ou))); } catch (_) { /* la liste suffira */ }
  if (!t || sures.autreEcriture(t, dit) || sures.nommeesPar(t, l) < 3 || !sures.nombresSurs(t, `${l.map(c => `${c.titre} ${c.extrait || ''} ${enMots(c.t)}`).join(' ')} ${dit}`)) {
    const q = sures.varier(l, 7);
    t = `Il y a eu ${q.map((c, k) => `${k && k === q.length - 1 ? 'et ' : ''}${nom(c)}`).join(', ')}.`.replace(', et ', ' et ');
  }
  x.finir(`${t}\nJe te montre ce temps-là ?`, x.sur(['', 'cadrer', { debut: jour(per.debut), fin: jour(Math.min(per.fin, quand)) }]));
  return true;
}

// « un résumé de tout mon bout avec le violoncelle, du début à là »
async function resumerUnSujet(x) {
  const { dit, per, scene, premiere: P } = x;
  if (per || !sures.demandeResume(dit) || / (?:cette|dossier|mission|bilan) /.test(bord(dit))) return false;
  const sien = sures.sujetDe(dit), r = await x.trouverPour(sien && motsDAvance(sien).length ? sien : dit, P, null, { ensemble: true });
  if (!r || r.cartes.length < 2 || !/^(?:exact|racines|appris)$/.test(r.comment)) { oublier(x); return false; }
  const l = r.cartes.slice(0, 6).sort((a, b) => a.t - b.t), sujet = r.avec || r.mots;
  for (const c of l) { let t = ''; try { t = String((await scene.lire(c.id))?.texte || ''); } catch (_) { /* son titre */ } c.passage = sures.passage(t || c.extrait || '', sujet.split(/[ ,;]+/), 480); }
  let t = ''; try { t = sures.sansAnnonce(await x.demander(sures.questionResume(l, sujet))); } catch (_) { return false; }
  if (!t || sures.autreEcriture(t, dit) || !sures.nombresSurs(t, l.map(c => `${c.titre} ${c.passage} ${enMots(c.t)}`).join(' '))) t = l.map(c => `- ${enMots(c.t)} : ${nom(c)}`).join('\n');
  x.finir(`${t}\nC'est tiré de ${l.length} cartes. Je les rassemble ?`, x.sur(['', 'rassembler', { ids: l.map(c => c.id) }]));
  return true;
}

// ── une question dont la réponse est dans une carte ──────────────────────────
// Les meilleures cartes, lues d'un coup : la réponse, et d'où elle vient.
const SA_VIE = / (?:mon|ma|mes|notre|nos|j ai|j avais|on a|on avait|m a|m avait|m avais|disait|disaient|avait dit|avais ecrit|il faut|faut que|fallait) /;
// « ça là, faut je le nourrice combien de fois » : la carte ouverte, d'abord
async function surCelleCi(x) {
  const { dit, regard, scene } = x;
  let c = null; try { c = await scene.lire(regard.fixee); } catch (_) { /* illisible */ }
  const texte = String(c?.texte || '').trim();
  if (texte.length < 40) return false;
  if (/ (?:qui (?:c est )?(?:qui )?(?:m a|m avait|a) (?:dit|repondu)|c est qui) /.test(bord(dit)) && c.source) { x.finir(`C'est ${c.source}, dans ${nom(c)} (${enMots(c.t)}).`, null); return true; }
  let rep = ''; try { rep = await x.demander(sures.questionLecture(sures.passage(texte, motsDAvance(dit), 2400), dit)); } catch (_) { return false; }
  const bonne = sures.reponseLue(rep, dit);
  if (!bonne || !sures.nombresSurs(bonne, `${texte} ${dit}`)) return false;
  x.nommees.push(scene.spica?.(regard.fixee) || c);
  x.finir(bonne, null);
  return true;
}
async function questionALaCarte(x) {
  const { dit, per, scene, quand, premiere: P } = x, p = bord(dit), liste = sures.demandeListe(dit);
  if (!liste && !x.rappel && !sures.interroge(dit)) return false;
  if (/^(?:ce qu.elle regarde|réparer les images)$/i.test(P?.nom || '') || / (?:evolu\w*|au fil d\w+|change d avis) /.test(p)) return false;
  if (sures.demandeLaCarte(dit) || sures.demandeQuand(dit)) return false;
  if (x.regard?.fixee && /^(?:ailleurs|relies|periode|echos)$/.test(P?.lectures[0] || '') && CECI.test(p)) return false;   // « à ce moment-là » : ce qu'il y a autour
  if (x.regard?.fixee && (CECI.test(p) || /^ (?:flora |ok |pis )*(?:ca|lui|elle|celle|celui) la /.test(p) || (dit.split(/\s+/).length <= 11 && / (?:la dedans|la dessus|ca|elle|lui) $/.test(p) && !x.avant))) return surCelleCi(x);
  const lec = P?.lectures[0] || '', g = P?.gestes[0] || '', aVenir = per && per.fin - quand > quand - per.debut, montant = / combien /.test(p) && !!per;
  const devinee = !!P && x.aiguille === P.nom;   // un numéro de la petite IA : une question reste une question
  if (!(!P || P.repli || devinee || montant || x.rappel || liste || aVenir || g === 'voler' || lec === 'lire' || lec === 'calculer')) return false;
  const mots = motsDAvance(dit, { ignorer: per?.mots || '' }), ici = motsDIci(mots), vues = new Set(), sienne = x.rappel || liste || SA_VIE.test(p) || aVenir;
  if (!mots.length && !per && !x.avant) return false;
  const lireLa = async c => { let t = ''; try { t = String((await scene.lire(c.id))?.texte || ''); } catch (_) { /* illisible : son titre */ } return t || c.extrait || ''; };
  let r0 = null;   // la recherche qui a donné ces cartes : par le sens, une réponse n'a pas à reprendre ses mots
  const essayer = async (l, siens, avant = '') => {
    let lues = [];
    for (const c of l) { if (vues.has(c.id) || lues.length >= 8) continue; vues.add(c.id); const texte = await lireLa(c); lues.push({ c, texte, n: sures.couverture(mots, `${c.titre} ${texte}`) + 0.6 * sures.couverture(ici, `${c.titre} ${texte}`) }); }
    lues.sort((a, b) => b.n - a.n);
    // une carte porte bien plus de ses mots que les autres : elle, d'abord, et plus longuement
    if (!liste && lues.length > 1 && lues[0].n >= 2 && lues[0].n > lues[1].n) { const r = await demanderA([lues[0]], siens, 2400, avant); if (r) return r; lues = lues.slice(1); }
    return demanderA(lues.slice(0, 5), siens, lues.length === 1 ? 2400 : 620, avant);
  };
  const demanderA = async (l, siens, large, avant) => {
    if (!l.length) return null;
    const cartes = l.map(({ c, texte }) => ({ ...c, passage: sures.passage(texte, [...mots, ...ici, ...siens.flatMap(s => s.split(' '))], large) }));
    // une petite IA ne sait pas que « brasser », ici, c'est remuer : le lui dire, quand la carte emploie l'autre mot
    const lu = plat(cartes.map(c => `${c.titre} ${c.passage}`).join(' ')), y = w => lu.includes(racine(w).slice(0, 7)), glose = mots.filter(w => !y(w)).map(w => [w, motsDIci([w]).find(y)]).filter(g => g[1]).map(g => `« ${g[0]} » : ${g[1]}`).join(', ');
    let rep = ''; try { rep = await x.demander(sures.questionCartes(cartes, glose ? `${dit} (${glose})` : dit, { liste, avant })); } catch (_) { return null; }
    const r = sures.reponseCartes(rep, dit, cartes.length), tout = cartes.map(c => `${c.titre} ${c.passage} ${enMots(c.t)}`).join(' ');
    if (!r || sures.manqueLeNombre(dit, r.texte) || (sures.demandeNom(dit) && !sures.nomNeuf(r.texte, dit)) || !sures.nombresSurs(r.texte, `${tout} ${dit}`)) return null;
    const dOu = r.ks.length ? r.ks.map(k => cartes[k]) : cartes.length === 1 ? cartes : sures.lesPlusProches(r.texte, cartes);
    if (!liste && !aVenir && !avant && r0?.comment !== 'sens' && !sures.appuyee(r.texte, dOu[0], dit, siens, sienne ? ici : [])) return null;
    return liste || !(await x.autreSujet(avant ? `${avant} ${dit}` : dit, r.texte)) ? { ...r, cartes: dOu } : null;
  };
  let r = mots.length ? await x.trouverPour(dit, null, per && !aVenir ? per : null, { large: true }) : null;
  r0 = r;
  if (liste && r && r.cartes.length < 2 && x.piece('autrement')) r = await x.trouverPour(dit, null, null, { large: true, autrement: true }) || r;
  // une seule carte a ses mots, et elle est courte : la voilà, telle quelle, sans rien demander à l'IA
  if (!liste && r?.comment === 'exact' && r.cartes.length === 1 && r.cartes[0].type !== 'conversation') {
    let c = null; try { c = await scene.lire(r.cartes[0].id); } catch (_) { /* on lira autrement */ }
    const t = String(c?.texte || '').trim();
    if (t.length > 12 && t.length <= 260 && /note|photo|agenda/.test(plat(r.cartes[0].type))) { x.finir(`Le ${enMots(r.cartes[0].t)}, tu as gardé : « ${t.replace(/\s+/g, ' ')} » Je t'y emmène ?`, x.sur(['', 'voler', { id: r.cartes[0].id }])); return true; }
  }
  // « pis c'était quoi la solution » : de ce dont on parlait à l'instant
  if (x.avant && dit.split(/\s+/).length <= 9 && r?.comment !== 'exact') {
    const la = x.parlees.length ? x.parlees.slice(0, 3) : (await x.trouverPour(x.avant, null, periodeOu(x, x.avant) || periodeOu(x, x.derniere), { large: true }))?.cartes.slice(0, 6) || [], lu = la.length && await essayer(la, [], x.avant);
    if (lu) return rendre(x, lu, liste);
    // la suite demande autre chose que ce qui vient d'être dit : les mêmes cartes, sans celle d'où venait la réponse d'avant
    if (la.length > 1 && x.derniere) {
      const w = motsDAvance(x.derniere), n = []; for (const c of la) n.push(sures.couverture(w, `${c.titre} ${await lireLa(c)}`));
      const max = Math.max(...n), reste = la.filter((c, k) => n[k] < max);
      vues.clear();
      const lu2 = reste.length && await essayer(reste, [], x.avant);
      if (lu2) return rendre(x, lu2, liste);
      vues.clear();
    }
  }
  const duTemps = per && scene.periode ? scene.periode({ debut: per.debut, fin: per.fin, max: 5 }).cartes : [];
  x.nommees.push(...duTemps);
  const premieres = [...(aVenir ? duTemps : []), ...(r?.cartes || []), ...(aVenir ? [] : duTemps)];
  let lu = await essayer(premieres, r?.autres || []);
  // les mots exacts n'ont pas suffi : d'autres mots, d'autres cartes
  if (!lu && r && /^(?:exact|racines|appris)$/.test(r.comment) && !(r.comment === 'exact' && r.cartes.length <= 2 && !/ (?:quoi|combien|quel\w*|lequel|laquelle|comment|pourquoi) /.test(p)) && x.piece('autrement')) { const r2 = await x.trouverPour(dit, null, null, { large: true, autrement: true }); if (r2?.cartes.length) lu = await essayer(r2.cartes, r2.autres || []); }
  if (lu) return rendre(x, lu, liste);
  if (!sienne) { oublier(x); return false; }
  const c = premieres[0];
  if (!c) { x.finir(RIEN, null); return true; }
  // pas de réponse sûre : les mots mêmes de la carte, s'ils sont courts, ou la carte
  let dedans = ''; try { const e = await scene.lire(c.id), t = sures.citation(e); dedans = r?.comment === 'exact' || (e?.type !== 'conversation' && String(e?.texte || '').length <= 260 && plat(t) !== plat(c.titre)) ? t : ''; } catch (_) { /* le titre suffira */ }
  if (dedans && r?.comment !== 'exact') { const pres = sures.couverture(mots, dedans) >= 2; x.finir(`${pres ? 'Je ne suis pas sûre' : 'Je ne trouve pas la réponse dans ta carte'}. Le plus proche${pres ? ' que je trouve' : ''}, ${nom(c)} (${enMots(c.t)}), dit : « ${dedans} » Je t'y emmène ?`, x.sur(['', 'voler', { id: c.id }])); return true; }
  x.finir(dedans ? `Dans ${nom(c)} (${enMots(c.t)}) : « ${dedans} » Je t'y emmène ?` : `Je ne trouve pas la réponse dans ta carte. Le plus proche : ${nom(c)} (${enMots(c.t)}). Je t'y emmène ?`, x.sur(['', 'voler', { id: c.id }]));
  return true;
}
function rendre(x, lu, liste) {
  const l = lu.cartes.slice(0, 6), dou = l.length === 1 ? `C'est dans ${nom(l[0])} (${enMots(l[0].t)}).` : l.length ? `C'est dans ${l.map(nom).join(', ')}.` : '';
  x.finir([lu.texte, dou].filter(Boolean).join('\n'), l.length === 1 ? x.sur(['', 'voler', { id: l[0].id }]) : l.length > 1 && liste ? x.sur(['', 'rassembler', { ids: l.map(c => c.id) }]) : null);
  return true;
}
const RIEN = 'Je ne trouve rien là-dessus dans ta carte. Tu te souviens d\'un autre mot, ou d\'à peu près quand c\'était ?';

// ── le geste de la page ouverte ──────────────────────────────────────────────
const BOUGE = / (?:montre\w*|va|vas|vais|aller|allons|emmene\w*|amene\w*|ramene\w*|remont\w*|retourn\w*|voir|revoir|revivre|retrouver|cadre\w*|affiche\w*|saute\w*|descend\w*|revien\w*|place\w*|file|transporte\w*|direction) /;
async function gesteDeLaPage(x) {
  const { dit, per, premiere: P, quand } = x, g0 = P?.gestes[0], lec = P?.lectures[0] || '';
  if (!g0 || /^(?:guide|periode|echos|ailleurs|relies)$/.test(lec) || (P.gestes.includes('poserFleur') && !per)) return false;
  const devinee = x.aiguille === P.nom;   // la page vient d'un numéro de la petite IA, pas des mots
  const sans = voie.geste(P, { dit, per, sorte: laSorte(dit) || '' });
  if (sans && !voie.estQuestion(dit) && !(devinee && sans[1] !== 'cadrer') && !(sans[1] === 'cadrer' && !BOUGE.test(bord(dit)))) { if (direLeGeste(x, sans)) return true; }
  // à l'écran, « lesquelles… ? » : elle choisit parmi celles qu'on voit (dans le cerveau)
  if (sans || !/^(?:voler|rassembler|relier|bouquet|avancer|reculer|effacer|ouvrir|plier)$/.test(g0) || (devinee && g0 === 'bouquet')) return false;
  let t = await x.trouverPour(dit, P, per);
  // « pis c'était quoi la solution » : de ce dont on parlait à l'instant
  if (x.avant && dit.split(/\s+/).length <= 9 && t && (!t.cartes.length || t.loin)) { const r = await x.trouverPour(x.avant, P, periodeOu(x, x.derniere), { seule: true }); if (r?.choisies?.length) t = { ...r, mots: t.mots }; }
  // « toutes les fois que je dormais pas », et une seule trouvée : d'autres mots
  if (t && t.cartes.length < 2 && voie.plusieurs(P, dit) && / (?:toutes?|tous|les|mes) /.test(bord(dit)) && x.piece('autrement')) { const r = await x.trouverPour(dit, P, per, { autrement: true }); if (r?.cartes.length > 1) t = r; }
  x.trouvaille = t;
  if (t && !t.cartes.length) { x.finir(RIEN, null); return true; }
  // effacer : plusieurs portent ces mots, elle choisit
  if (g0 === 'effacer' && t?.comment === 'exact' && t.cartes.length > 1 && !per && x.piece('sures')) return laquelle(x, t.cartes.slice(0, 6));
  const cartes = t?.choisies?.length ? t.cartes.filter(c => t.choisies.includes(c.id)) : t && voie.plusieurs(P, dit) && t.comment === 'exact' ? t.cartes : [];
  if (!cartes.length) return false;
  if (g0 === 'voler' && x.piece('sures') && cartes.length === 1 && sures.demandeQuand(dit)) { x.finir(`${nom(cartes[0])}, c'est ${compte({ jour: jour(cartes[0].t) }, quand)}`, x.sur(['', 'voler', { id: cartes[0].id }])); return true; }
  if (g0 === 'voler' && voie.estQuestion(dit) && !(x.piece('sures') && sures.demandeLaCarte(dit))) return false;
  return direLeGeste(x, voie.geste(P, { dit, per, cartes, loin: t.loin }));
}

// une page dont la réponse est toujours la même (« repond ») : telle quelle
function direLaPage(x) {
  const { per, premiere: P } = x;
  if (P?.lance && x.aiguille !== P.nom && x.lancer) { x.lancer(P.lance, per?.mots || ''); return true; }   // « lance » : la fonction part d'elle-même
  if (!P?.repond || x.aiguille === P.nom) return false;
  x.finir(P.repond.replace('{période}', per && !/semaine/.test(per.mots) ? `du ${enMots(per.debut)} au ${enMots(per.fin)}` : 'de la semaine'), null);
  return true;
}

const SURES = [auRevoir, commeAvant, direLaPage, garderSesMots, laPremiere, laDerniere, quiADit, decaler, toutVoir, lireTelQuel, ceQuiVient, lesAutres, lesquelles, uneDes, rienALEcran, combien, pasCelleLa, deuxCartes, acoteDe];
export async function voieCourte(x) {
  x.trouvaille = null;
  if (retenir(x)) return { fini: true };
  if (!x.scene) return { fini: false, trouvaille: null };
  const s = x.piece('sures');
  for (const etape of [...(s ? SURES : []), dansLOrdre, plusieursOrdres, compterLesJours, ...(s ? [compterLesCartes, avantOuApres, raconter, resumerUnSujet, questionALaCarte] : []), gesteDeLaPage]) if (await etape(x)) return { fini: true };
  return { fini: false, trouvaille: x.trouvaille };
}

// ── une question sur la page qu'elle lit : la réponse est dans cette page ──
export async function questionALaPage(x, texte) {
  const { dit } = x;
  if (!texte || !sures.interroge(dit) || / (?:ma carte|mes (?:notes|photos|videos|conversations)|j avais) /.test(bord(dit))) return false;
  const p = sures.passage(texte, motsDAvance(dit), 3200);
  let rep = ''; try { rep = await x.demander(sures.questionLecture(p, dit)); } catch (_) { return false; }
  const bonne = sures.reponseLue(rep, dit);
  if (!bonne || !sures.nombresSurs(bonne, `${texte} ${dit}`)) return false;
  x.finir(bonne, null);
  return true;
}
