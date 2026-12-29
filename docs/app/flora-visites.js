// Les visites de la visiteuse (flora-visiteuse.js), dans la bulle : un passage du passé, mot pour mot,
// puis, à part, ce qu'il vient dire. « Faire venir » : l'ancienne carte traverse l'espace et s'ouvre au
// passage, près de celle d'aujourd'hui. « Garder » : deux lemmes reliés, un à chaque heure. « Non » :
// ce passage ne revient jamais. Tant qu'on n'a pas touché Garder, rien n'est écrit dans la carte.
//
// Demandée, elle répond dans le fil, là où l'on attend. La visite du jour, que personne n'a demandée,
// attend dans « Les nouvelles de Flora » ; si elle n'a rien trouvé de solide, elle n'en dit rien.
// Essais : outils/tests/test_flora_visiteuse.mjs, test_visiteuse_navigateur.py.

import { ecouter, emettre, laScene } from './flora-contrat.js';
import * as filles from './flora-filles.js?v=20261228-1';
import * as pieces from './flora-pieces.js?v=20261228-1';
import * as V from './flora-visiteuse.js?v=20261228-1';
import * as liens from './liens.js?v=20261222-1';
import { court } from './flora-consigne.js?v=20261228-1';

const GARDE = ['venir:', 'autour:', 'moins:', 'oui:', 'non:', 'suivante:'];
export function brancher({ intercepter, direChoix, remplacerChoix, dire, planter, ouvrirVue = () => {}, dernierMot = () => null, seule = false, allumee = () => true, stock = globalThis.localStorage, maintenant = () => Date.now() }) {
  const FERMEE = 'Ta carte n\'est pas ouverte ici. Ouvre Florilège (**↗**, en haut) et redemande-le-moi.';
  const laFille = id => filles.lire(stock).filles.find(f => f.id === id);
  const cartes = new Map(), vues = new Map();     // la fille → sa carte dans le fil ; ce qu'elle disait
  // refaire sa carte, ou en poser une
  function poser(f, id, carte, { neuve = true } = {}) {
    id = id || cartes.get(f.id);
    if (id && remplacerChoix(id, { garde: GARDE, ...carte }, { suivre: true, discret: !neuve })) { cartes.set(f.id, id); return; }
    cartes.set(f.id, direChoix({ source: 'visite', garde: GARDE, annonce: neuve, ...carte }));
  }
  function carteDe(f, r, { autour = false, mot = '' } = {}) {
    const l = filles.aVoir(f), n = f.recolte.length, cle = `${f.id}:${r.n}`;
    return { texte: (mot ? mot + '\n\n' : '') + V.direVisite(r, { autour, maintenant: maintenant(), tete: n > 1 ? `${f.recolte.indexOf(r) + 1} sur ${n} · ` : '' }),
      choix: [['venir:' + cle, 'Faire venir'], ['oui:' + cle, 'Garder'], ['non:' + cle, 'Non'], ...(r.avant || r.apres ? [autour ? ['moins:' + cle, 'Refermer'] : ['autour:' + cle, 'Autour']] : []), ...(l.length > 1 ? [['suivante:' + cle, 'La suivante ›']] : [])] };
  }

  // ── en chemin, et au retour ──
  function montrer(f) {
    const n = filles.aVoir(f).length, etat = f.etat + n;
    if (vues.get(f.id) === etat) return;
    vues.set(f.id, etat);
    if (f.jour) {
      if (f.etat === 'marche' && !f.vues) V.noter({ essai: maintenant() }, stock);
      if (f.etat !== 'finie' || !n) return;                // rien de solide : pas un mot
      V.noter({ visite: maintenant() }, stock);
      const c = carteDe(f, filles.aVoir(f)[0]);
      cartes.set(f.id, direChoix({ ...c, source: 'visite', garde: GARDE, nouvelle: 'visite' }));
      return;
    }
    if (n && f.etat === 'finie') return poser(f, null, carteDe(f, filles.aVoir(f)[0]));
    if (filles.vivante(f)) { if (!cartes.has(f.id)) poser(f, null, { texte: `**La visiteuse**\nJe cherche dans ton passé ce qui répond${f.sujet ? ` à « ${f.sujet.replace(/[«»]/g, '').trim()} »` : f.ancre?.titre ? ` à « ${f.ancre.titre} »` : ' à ce que tu vis en ce moment'}…`, choix: [['rappeler:' + f.id, 'Laisse']] }, { neuve: false }); return; }
    if (f.etat === 'pause') return poser(f, null, { texte: `**La visiteuse**\n${filles.ouEnEst(f)}`, choix: [['reprendre:' + f.id, 'Qu\'elle reparte'], ['laisser:' + f.id, 'Laisser']] });
    if (f.etat === 'vide') return poser(f, null, { texte: f.total ? 'Rien d\'assez solide : aucun passage de plus de trois mois n\'y répond vraiment. J\'aime mieux me taire que de forcer.' : 'Dis-m\'en un peu plus, ou ouvre une carte : je n\'ai rien de récent d\'où partir.', choix: [] });
    if (f.etat === 'arretee') poser(f, null, { texte: 'D\'accord, je laisse.', choix: [] });
  }
  // la première visite qui attend, ou le mot de la fin
  function recolte(f, id, mot = '') {
    const r = filles.aVoir(f)[0];
    if (r) return poser(f, id, carteDe(f, r, { mot }), { neuve: false });
    const tard = f.recolte.filter(x => x.etat === 'tard').length;
    poser(f, id, { texte: mot || (f.recolte.length ? 'Tu as vu toutes ses visites.' : 'Elle n\'a rien rapporté.'), choix: tard ? [['revoir:' + f.id, `Revoir ${tard > 1 ? 'les autres' : 'l\'autre'}`]] : [] }, { neuve: false });
  }

  // ── garder : deux lemmes, reliés l'un à l'autre et chacun à sa carte ──
  function libre(t) {
    let l = [];
    try { l = JSON.parse(stock.getItem('florilege-ecrits-v1') || '[]') || []; } catch (_) { /* rien d'écrit */ }
    const pris = new Set(l.map(e => e.t));
    while (pris.has(t)) t++;
    return t;
  }
  async function garder(f, r) {
    const [a, b] = V.lemmesDe(r, { maintenant: maintenant(), libre }), PLEIN = 'Je n\'ai pas pu les garder dans le téléphone (plus de place ?).';
    if (!planter(a.texte, a.t, { discret: true })) return { ok: false, message: PLEIN };
    if (!planter(b.texte, b.t, { discret: true })) return { ok: false, message: PLEIN };
    const e = x => 'ecrit:' + x.t, [vieux, neuf] = r.liens || [];
    const paires = [[e(a), e(b)], ...(vieux ? [[e(a), vieux]] : []), ...(neuf ? [[e(b), neuf]] : [])];
    const s = laScene(), x = s ? await s.executer('relierLiens', { paires }) : { ok: !!liens.relierTous(paires, maintenant(), stock) };
    filles.repondre(f.id, r.n, 'oui', { trace: [a.t, b.t] }, stock);
    return { ok: true, message: x?.ok ? '' : ' Le lien entre les deux n\'a pas pu se poser.' };
  }

  async function faireVenir(f, r) {
    const s = laScene();
    if (!s) return dire(FERMEE);
    ouvrirVue();
    const [p, a] = r.cartes, x = await s.executer('visite', { id: p.id, ...(a ? { pres: a.id } : {}), tour: r.tour, part: r.part, dit: r.dit, ...(r.etat === 'attend' ? { cle: `${f.id}:${r.n}` } : {}) });
    if (!x?.ok) dire(`Elle n'a pas pu venir${x?.message ? ' : ' + x.message : '.'}`);
  }

  ecouter('flora:choix', async ({ id, source, cle } = {}) => {
    if (source !== 'visite') return;
    const [quoi, a, b] = String(cle || '').split(':'), f = a && laFille(a), r = f?.recolte.find(x => x.n === +b);
    if (quoi === 'laisser') return;
    if (quoi === 'rappeler' || quoi === 'reprendre') { if (seule) dire(FERMEE); else { vues.delete(a); emettre('flora:filles-geste', { geste: quoi, id: a }); } return; }
    if (!f) return dire('Je n\'ai plus cette visite.');
    if (quoi === 'revoir') { for (const x of f.recolte) if (x.etat === 'tard') filles.repondre(a, x.n, 'attend', {}, stock); return recolte(laFille(a), id); }
    if (!r) return;
    if (quoi === 'venir') return faireVenir(f, r);
    if (quoi === 'autour' || quoi === 'moins') return poser(f, id, carteDe(f, r, { autour: quoi === 'autour' }), { neuve: false });
    if (quoi === 'suivante') { filles.repondre(a, r.n, 'tard', {}, stock); return recolte(laFille(a), id); }
    if (quoi === 'oui' || quoi === 'non') return repondre(f, r, quoi, id);
  });
  async function repondre(f, r, quoi, id) {
    if (r.etat === 'oui') return '';                       // deux touchers ne plantent pas quatre lemmes
    let mot = 'D\'accord. Ce passage ne reviendra plus.';
    if (quoi === 'oui') {
      const x = await garder(f, r);
      if (!x.ok) { dire(x.message); return x.message; }
      mot = `**Gardé.** Deux lemmes, reliés : le passage, au ${V.dater(r.cartes[0].t)} ; et ce qu'il vient dire, aujourd'hui.${x.message}`;
    } else filles.repondre(f.id, r.n, 'non', {}, stock);
    recolte(laFille(f.id), id, mot);
    return mot;
  }
  // Garder ou Non, touchés sur la carte, près de la conversation venue (florilege.js)
  ecouter('flora:visite-geste', async ({ cle, quoi } = {}) => {
    const [a, b] = String(cle || '').split(':'), f = laFille(a), r = f?.recolte.find(x => x.n === +b);
    if (!r) return;
    const mot = await repondre(f, r, quoi, cartes.get(a));
    if (mot) emettre('flora:visite-dite', { texte: mot.replace(/\*\*/g, '') });
  });

  // ── la demander ──
  // ce dont on part : ce qu'on vient de lui dire, sinon la carte qu'on regarde, sinon les deux derniers jours
  function ancreIci() {
    const m = dernierMot(), s = laScene();
    if (m && maintenant() - m.quand < 10 * 6e4 && m.texte.trim().length >= 40) return { dit: court(m.texte, 700), titre: court(m.texte, 60) };
    const id = s?.regard?.().fixee, c = id != null ? s.spica(id) : null;
    return c && !/agenda/.test(c.type || '') ? { id, titre: court(c.titre, 60) } : null;
  }
  intercepter(texte => {
    const x = V.demandeVisite(texte);
    if (!x) return false;
    if (x.quoi === 'arreter' || x.quoi === 'reprendre') {
      pieces.regler('elan', x.quoi === 'reprendre', stock);
      dire(x.quoi === 'arreter' ? 'D\'accord : plus de visite sans que tu la demandes. « Reprends les visites » les ramène.' : 'D\'accord. Une visite par jour au plus, dans mes nouvelles, et seulement si elle en vaut la peine.');
      return true;
    }
    if (!allumee()) { dire('La pièce « Les filles » est éteinte : dis « allume la pièce filles ».'); return true; }
    if (seule || !laScene()) { dire(FERMEE); return true; }
    const ancre = x.sujet ? null : ancreIci();
    emettre('flora:filles-geste', { geste: 'envoyer', metiers: ['visiteuse'], ...(x.sujet ? { sujet: x.sujet } : {}), ...(ancre ? { ancre } : {}) });
    return true;
  }, { premier: true, nom: 'visites' });

  // la visite du jour (flora-savoir.js, quand la carte vient de s'ouvrir)
  function duJour() {
    const s = laScene();
    if (seule || !allumee() || !V.cEstLHeure({ scene: s, filles: filles.lire(stock).filles, stock, maintenant: maintenant() })) return false;
    emettre('flora:filles-geste', { geste: 'envoyer', metiers: ['visiteuse'], jour: true });
    return true;
  }
  return { montrer, recolte, duJour };
}
