// Lire l'action que propose l'IA, sans dépendre de l'appel d'outils natif.
//
// L'IA répond en texte ; au plus une action, seule sur sa ligne :
//   ACTION nom {"arg": valeur}
// On la lit, on la vérifie (action connue, arguments valides, identifiants qui
// existent dans la scène), on la répare quand c'est évident (casse du nom,
// guillemets simples, virgule en trop, clés sans guillemets, une année pour
// une date, un id seul pour une liste) ; sinon on rend une erreur, que le
// harnais redit une fois à l'IA avant d'abandonner l'action.

import * as contrat from './flora-contrat.js';
import { sorteDuMot, SORTES, ACTIONS_RANGER } from './ranger.js?v=20261217-1';
import { ACTIONS_PRESENT } from './present.js?v=2';
import { ACTIONS_EFFACER, EFFACER_MAX } from './effacer.js?v=1';
const ACTIONS = { ...contrat.ACTIONS, ...ACTIONS_RANGER, ...ACTIONS_PRESENT, ...ACTIONS_EFFACER }, LECTURES = contrat.LECTURES || {};   // un contrat en cache n'a pas encore les lectures

const LIGNE = /^[\s>*_`-]*ACTION\b\s*:?\s*([A-Za-z_]+)\s*(.*)$/i;

// Sépare le texte pour la personne de la (première) ligne ACTION.
export function extraire(reponse) {
  const lignes = String(reponse ?? '').split('\n');
  const garde = [];
  let brut = null;
  for (let i = 0; i < lignes.length; i++) {
    const l = lignes[i];
    if (/^\s*```\s*\w*\s*$/.test(l)) continue;           // clôtures de code
    const m = l.match(LIGNE);
    if (!m) { garde.push(l); continue; }
    let args = m[2];
    // un json étalé sur plusieurs lignes : on le suit jusqu'à l'accolade fermante
    const solde = s => (s.match(/\{/g) || []).length - (s.match(/\}/g) || []).length;
    while (solde(args) > 0 && i + 1 < lignes.length) args += '\n' + lignes[++i];
    if (!brut) brut = { nom: m[1], args: args.replace(/`+/g, '').trim() };
  }
  return { texte: garde.join('\n').replace(/\n{3,}/g, '\n\n').trim(), brut };
}

// JSON un peu abîmé → objet, ou null.
export function lireJson(s) {
  s = String(s ?? '').trim();
  if (!s) return {};
  const debut = s.indexOf('{'), fin = s.lastIndexOf('}');
  if (debut < 0 || fin < debut) return null;
  s = s.slice(debut, fin + 1);
  const essais = [
    s,
    s.replace(/[“”«»]/g, '"').replace(/,\s*([}\]])/g, '$1'),
  ];
  essais.push(essais[1].replace(/([{,]\s*)([A-Za-z_]\w*)\s*:/g, '$1"$2":'));
  if (!essais[1].includes('"')) essais.push(essais[1].replace(/'/g, '"').replace(/([{,]\s*)([A-Za-z_]\w*)\s*:/g, '$1"$2":'));
  for (const e of essais) {
    try { const o = JSON.parse(e); if (o && typeof o === 'object' && !Array.isArray(o)) return o; } catch (_) { /* suivant */ }
  }
  return null;
}

// Une date en ms : nombre (ms, secondes, ou année), « 1987 », « 1987-06 », ISO.
export function enTemps(v) {
  if (typeof v === 'number' && Number.isFinite(v)) {
    if (v >= 1000 && v < 10000) return new Date(v, 6, 1, 12).getTime();
    if (v > 1e11) return v;
    if (v > 1e8) return v * 1000;
    return null;
  }
  if (typeof v !== 'string') return null;
  const s = v.trim().replace(/^vers\s+/i, '');
  let m;
  if ((m = s.match(/^(\d{4})$/))) return new Date(+m[1], 6, 1, 12).getTime();
  if ((m = s.match(/^(\d{4})-(\d{1,2})$/))) return new Date(+m[1], +m[2] - 1, 15, 12).getTime();
  if (/^\d+$/.test(s)) return enTemps(+s);
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/))) return new Date(+m[1], +m[2] - 1, +m[3], 12).getTime();
  const t = Date.parse(s);
  return Number.isFinite(t) ? t : null;
}

// une date, un mois ou une année, en entier : [premier instant, dernier instant], heure locale
export function bornes(v) {
  const s = String(v ?? '').trim();
  let m;
  if ((m = s.match(/^(\d{4})$/))) return [new Date(+m[1], 0, 1).getTime(), new Date(+m[1] + 1, 0, 1).getTime() - 1];
  if ((m = s.match(/^(\d{4})-(\d{1,2})$/))) return [new Date(+m[1], +m[2] - 1, 1).getTime(), new Date(+m[1], +m[2], 1).getTime() - 1];
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/))) return [new Date(+m[1], +m[2] - 1, +m[3]).getTime(), new Date(+m[1], +m[2] - 1, +m[3] + 1).getTime() - 1];
  const t = enTemps(v);
  return t == null ? null : [t, t];
}

const court = (s, n = 60) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

// Vérifie et répare une action ; rend { action, args, resume } ou { erreur }.
// defauts : { pres?, t? } ajoutés à poserFleur quand l'IA les oublie.
// Une lecture (chercher, lire) rend en plus lecture: true : le harnais la fait aussitôt.
export function verifier(nomBrut, args, scene, defauts = {}) {
  const noms = [...Object.keys(ACTIONS), ...Object.keys(LECTURES)];
  const action = noms.find(n => n.toLowerCase() === String(nomBrut).toLowerCase());
  if (!action) return { erreur: `action inconnue « ${nomBrut} » ; les actions possibles sont : ${noms.join(', ')}` };
  if (!args) return { erreur: `les arguments de ${action} ne sont pas un objet JSON valide` };
  const fiche = id => { if (id == null || id === '') return null; try { return scene?.spica?.(String(id)) || null; } catch (_) { return null; } };
  const titre = id => court(fiche(id)?.titre || id, 40);
  const ids = v => (Array.isArray(v) ? v : v == null ? [] : String(v).split(/[\s,]+/)).filter(x => x !== '').map(String);

  switch (action) {
    case 'voler': {
      const id = args.id ?? ids(args.ids)[0];
      if (!fiche(id)) return { erreur: `voler : l'identifiant « ${id} » n'existe pas` };
      return { action, args: { id: String(id) }, resume: `Aller voir « ${titre(id)} »` };
    }
    case 'cadrer': {
      let debut = enTemps(args.debut), fin = enTemps(args.fin);
      if (debut == null || fin == null) return { erreur: 'cadrer : debut et fin doivent être des dates (AAAA-MM-JJ) ou des années' };
      if (debut > fin) [debut, fin] = [fin, debut];
      if (debut === fin) fin = debut + 86400e3;
      const j = t => new Date(t).toISOString().slice(0, 10);
      return { action, args: { debut, fin }, resume: `Montrer la période du ${j(debut)} au ${j(fin)}` };
    }
    case 'allerAuPresent':
      return { action, args: {}, resume: 'Aller au présent' };
    case 'montrer':
    case 'rassembler': {
      const demandes = ids(args.ids ?? args.id);
      const bons = demandes.filter(fiche);
      if (!bons.length) return { erreur: `${action} : aucun de ces identifiants n'existe (${demandes.join(', ') || 'liste vide'})` };
      const quoi = bons.length === 1 ? `« ${titre(bons[0])} »` : `${bons.length} éléments`;
      return { action, args: { ids: bons }, resume: (action === 'montrer' ? 'Désigner ' : 'Rassembler près de toi ') + quoi };
    }
    case 'disperser':
      return { action, args: {}, resume: 'Tout renvoyer à sa place' };
    case 'avancer':
    case 'reculer': {
      const demandes = ids(args.ids ?? args.id);
      const bons = demandes.filter(fiche);
      if (!bons.length) return { erreur: `${action} : aucun de ces identifiants n'existe (${demandes.join(', ') || 'liste vide'})` };
      const quoi = bons.length === 1 ? `« ${titre(bons[0])} »` : `${bons.length} éléments`;
      return { action, args: { ids: bons }, resume: (action === 'avancer' ? 'Avancer ' : 'Reculer ') + quoi };
    }
    case 'effacer': {
      const demandes = ids(args.ids ?? args.id);
      const bons = [...new Set(demandes.filter(fiche))];
      if (!bons.length) return { erreur: `effacer : aucun de ces identifiants n'existe (${demandes.join(', ') || 'liste vide'})` };
      if (bons.length > EFFACER_MAX) return { erreur: `effacer : ${EFFACER_MAX} cartes au plus à la fois` };
      // la personne doit reconnaître la carte : sa sorte, sa date, son titre
      const nom = id => { const c = fiche(id), d = new Date(c.t); return `« ${titre(id)} » (${[c.type, Number.isFinite(c.t) ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : ''].filter(Boolean).join(', ')})`; };
      const plus = bons.length - 6;
      return { action, args: { ids: bons }, resume: bons.length === 1 ? `Mettre à la corbeille ${nom(bons[0])}`
        : `Mettre ces ${bons.length} cartes à la corbeille : ${bons.slice(0, 6).map(nom).join(', ')}${plus > 0 ? ` et ${plus} autre${plus > 1 ? 's' : ''}` : ''}` };
    }
    case 'plier': {
      const demandes = ids(args.ids ?? [args.a, args.b].filter(x => x != null));
      const bons = [...new Set(demandes.filter(fiche))];
      if (bons.length !== 2) return { erreur: `plier : il faut exactement deux identifiants existants (reçu : ${demandes.join(', ') || 'rien'})` };
      return { action, args: { ids: bons }, resume: `Plier le temps entre « ${titre(bons[0])} » et « ${titre(bons[1])} »` };
    }
    case 'deplier':
      return { action, args: {}, resume: 'Défaire les plis du temps' };
    case 'bouquet': {
      const geste = String(args.geste ?? args.faire ?? args.action ?? '').trim().toLowerCase();
      if (/^(vider|vide)/.test(geste)) return { action, args: { geste: 'vider' }, resume: 'Vider le bouquet' };
      const demandes = ids(args.ids ?? args.id);
      if (/^(retirer|retire|enlever|enleve|ôter)/.test(geste)) {
        if (!demandes.length) return { erreur: 'bouquet : retirer demande des "ids"' };
        return { action, args: { geste: 'retirer', ids: demandes }, resume: demandes.length === 1 ? 'Retirer une fleur du bouquet' : `Retirer ${demandes.length} fleurs du bouquet` };
      }
      if (!/^(mettre|met|ajouter|ajoute|poser|pose)/.test(geste)) return { erreur: 'bouquet : "geste" doit être mettre, retirer ou vider' };
      const bons = [...new Set(demandes.filter(fiche))].slice(0, 20);
      if (!bons.length) return { erreur: `bouquet : aucun de ces identifiants n'existe (${demandes.join(', ') || 'liste vide'})` };
      const quoi = bons.length === 1 ? `« ${titre(bons[0])} »` : `${bons.length} éléments`;
      return { action, args: { geste: 'mettre', ids: bons }, resume: `Mettre ${quoi} dans le bouquet` };
    }
    case 'ranger': {
      const brut = Array.isArray(args.sorte ?? args.sortes) ? (args.sorte ?? args.sortes) : [args.sorte ?? args.sortes].filter(x => x != null && x !== '');
      const sortes = [...new Set(brut.map(sorteDuMot).filter(Boolean))];
      if (brut.length && !sortes.length) return { erreur: `ranger : sorte inconnue (${brut.join(', ')}) ; les sortes : ${Object.keys(SORTES).join(', ')}` };
      const bd = args.debut != null ? bornes(args.debut) : null, bf = args.fin != null ? bornes(args.fin) : null;
      if ((args.debut != null && !bd) || (args.fin != null && !bf)) return { erreur: 'ranger : debut et fin doivent être des dates (AAAA-MM-JJ) ou des années' };
      let debut = bd ? bd[0] : null, fin = bf ? bf[1] : null;
      if (debut != null && fin != null && debut > fin) [debut, fin] = [bf[0], bd[1]];
      const sujet = String(args.sujet ?? args.mots ?? '').trim();
      if (!sortes.length && debut == null && fin == null && !sujet) return { erreur: 'ranger : il faut au moins une sorte, une période (debut, fin) ou un sujet' };
      const a = { ...(sortes.length ? { sortes } : {}), ...(debut != null ? { debut } : {}), ...(fin != null ? { fin } : {}), ...(sujet ? { sujet } : {}) };
      const j = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
      const pluriel = x => x === 'agenda' ? 'l\'agenda' : 'les ' + x.split(' ').map((w, k) => k === 0 || /e$|ée$|ue$/.test(w) ? w + 's' : w).join(' ');
      const quoi = sortes.length ? sortes.map(pluriel).join(', ') : 'les cartes';
      const quand = debut != null && fin != null ? ` du ${j(debut)} au ${j(fin)}` : debut != null ? ` depuis le ${j(debut)}` : fin != null ? ` jusqu'au ${j(fin)}` : '';
      return { action, args: a, resume: `Ranger ${quoi}${quand}${sujet ? ` sur « ${court(sujet, 40)} »` : ''}` };
    }
    case 'selectionner': {
      const id = args.id ?? ids(args.ids)[0];
      if (!fiche(id)) return { erreur: `selectionner : l'identifiant « ${id} » n'existe pas` };
      return { action, args: { id: String(id) }, resume: `Entourer tout ce qui est relié à « ${titre(id)} »` };
    }
    case 'poserFleur': {
      const texte = String(args.texte ?? args.text ?? '').trim();
      if (!texte) return { erreur: 'poserFleur : il faut un "texte" non vide' };
      const a = { texte };
      const t = args.t != null ? enTemps(args.t) : null;
      if (t != null) a.t = t; else if (defauts.t != null) a.t = defauts.t;
      const pres = fiche(args.pres) ? String(args.pres) : (fiche(defauts.pres) ? String(defauts.pres) : null);
      if (pres) a.pres = pres;
      const quand = a.t != null ? ` (${new Date(a.t).toISOString().slice(0, 10)})` : '';
      return { action, args: a, resume: `Poser une fleur${quand} : « ${court(texte, 80)} »` };
    }
    case 'chercher': {
      const mots = (Array.isArray(args.mots) ? args.mots.join(' ') : String(args.mots ?? args.q ?? args.texte ?? '')).trim();
      if (!mots) return { erreur: 'chercher : il faut des "mots"' };
      return { action, args: { mots }, resume: `Chercher « ${court(mots, 40)} »`, lecture: true };
    }
    case 'lire': {
      const id = args.id ?? ids(args.ids)[0];
      if (!fiche(id)) return { erreur: `lire : l'identifiant « ${id} » n'existe pas` };
      return { action, args: { id: String(id) }, resume: `Lire « ${titre(id)} »`, lecture: true };
    }
    case 'echos': {
      const texte = String(args.texte ?? args.mots ?? '').trim();
      const id = args.id ?? ids(args.ids)[0];
      if (id != null && fiche(id)) return { action, args: { id: String(id) }, resume: `Suivre l'idée de « ${titre(id)} »`, lecture: true };
      if (texte) return { action, args: { texte }, resume: `Suivre l'idée « ${court(texte, 40)} »`, lecture: true };
      return { erreur: id != null ? `echos : l'identifiant « ${id} » n'existe pas` : 'echos : il faut un "id" ou un "texte"' };
    }
    case 'ailleurs': {
      const id = args.id ?? ids(args.ids)[0];
      if (!fiche(id)) return { erreur: `ailleurs : l'identifiant « ${id} » n'existe pas` };
      return { action, args: { id: String(id) }, resume: `Chercher autour de « ${titre(id)} »`, lecture: true };
    }
    case 'guide': {
      const mots = (Array.isArray(args.mots) ? args.mots.join(' ') : String(args.mots ?? args.q ?? args.texte ?? '')).trim();
      return { action, args: { mots }, resume: mots ? `Relire le guide : « ${court(mots, 40)} »` : 'Relire le guide', lecture: true };
    }
  }
  return { erreur: `action ${action} non prise en charge` };
}

// Tout d'un coup : { texte, action?, erreur? }
export function lireReponse(reponse, scene, defauts) {
  const { texte, brut } = extraire(reponse);
  if (!brut) return { texte };
  const v = verifier(brut.nom, lireJson(brut.args), scene, defauts);
  return v.erreur ? { texte, erreur: v.erreur } : { texte, action: v };
}

// La forme canonique, pour garder dans la mémoire ce que l'IA a proposé.
export const ligneAction = a => `ACTION ${a.action} ${JSON.stringify(a.args)}`;

// Les réponses que Flora propose à sa question, à toucher (Perig, 12 déc. : « Flora demande :
// veux-tu x, y ou z, ou veux-tu x ou non x, ce qui ne me permet jamais de dire oui ou non. Il
// faut que les options qu'elle propose soient cliquables, toujours »). L'IA les écrit seules sur
// la dernière ligne : CHOIX Oui | Non, ou CHOIX Les photos | Les vidéos | Les notes. Sans cette
// ligne, une question finale donne les siennes : ses termes (« x, y ou z ? »), sinon Oui | Non.
// Rend { texte (sans la ligne CHOIX), reponses : [] si elle ne finit pas par une question }.
const LIGNE_CHOIX = /^[\s>*_`-]*CHOIX\b[*_`]*\s*:?\s*(.*)$/;
const REPONSES_MAX = 6, REPONSE_MAX = 60;
const propre = r => String(r).replace(/[*_`«»"]/g, '').replace(/^[\s\-–—•·,;:]+|[\s?.!,;:]+$/g, '').replace(/\s+/g, ' ').trim();
const capitale = r => r.charAt(0).toUpperCase() + r.slice(1);
export function reponses(texte) {
  const garde = [];
  let liste = null;
  for (const l of String(texte ?? '').split('\n')) {
    const m = l.match(LIGNE_CHOIX);
    if (m && !liste) { liste = m[1].split(/\s*[|\/]\s*/).map(propre).filter(Boolean); continue; }
    garde.push(l);
  }
  texte = garde.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  if (liste && liste.length >= 2) return { texte, reponses: [...new Set(liste.map(r => capitale(r).slice(0, REPONSE_MAX)))].slice(0, REPONSES_MAX) };
  return { texte, reponses: devinees(texte) };
}
// La question finale (« … ? », à la fin) : « x, y ou z ? » → [x, y, z] ; « x ou non ? », ou
// sans « ou » → Oui | Non.
export function devinees(texte) {
  const fin = String(texte ?? '').replace(/[\s\p{Extended_Pictographic}‍️]+$/u, '');
  if (!fin.endsWith('?')) return [];
  const phrases = fin.split(/(?<=[.!?…:])\s+|\n+/);
  const q = phrases[phrases.length - 1].replace(/\?+$/, '').trim();
  const OUI_NON = ['Oui', 'Non'];
  if (!/\sou\s/i.test(q)) return OUI_NON;
  const parts = q.split(/\s*,\s*|\s+ou\s+(?:bien\s+)?/i).map(propre).filter(Boolean);
  if (parts.length < 2 || parts.length > REPONSES_MAX) return OUI_NON;
  if (parts.slice(1).some(p => /^(?:non|pas|rien|autre chose)\b/i.test(p))) return OUI_NON;
  // le cadre de la question (« Veux-tu que je … ») ne reste pas sur le premier terme :
  // on le coupe au premier mot du terme suivant (« que je… », « les… »), sinon à sa longueur
  const premier = parts[0], mots = premier.split(/\s+/), suivant = parts[1].split(/\s+/);
  const k = mots.map(m => m.toLowerCase()).lastIndexOf(suivant[0].toLowerCase());
  parts[0] = k > 0 ? mots.slice(k).join(' ') : mots.length > suivant.length ? mots.slice(-suivant.length).join(' ') : premier;
  if (parts.some(p => p.length > REPONSE_MAX)) return OUI_NON;
  return parts.map(capitale);
}
