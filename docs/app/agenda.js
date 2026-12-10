// L'agenda du téléphone dans l'espace : chaque événement, passé ou à venir,
// devient une carte posée à son heure. Le temps de Florilège et celui de
// l'agenda sont le même axe : l'agenda donne à l'espace son futur, l'espace
// donne à l'agenda la mémoire de ce qui entourait chaque moment.
//
// L'application lit l'agenda du téléphone elle-même (permission « Agenda »),
// tous les agendas qui y sont synchronisés, en direct : quand on ajoute un
// événement à venir dans l'agenda, Flora le voit arriver et en accuse
// réception, avec la possibilité de l'écarter de l'espace.
//
// L'agenda fait foi : un événement déplacé se déplace, un événement supprimé
// disparaît. Florilège n'en garde que ce qu'il faut pour le montrer.
// Un événement qui se répète donne une carte par fois (à calibrer plus tard).

const CLE = 'florilege-agenda-v1';   // { evenements, ecartes, lu }
export const JOUR = 864e5;
export const FENETRE = { passe: 365 * JOUR, avenir: 365 * JOUR };   // à calibrer plus tard

// ─── Le pur : des événements lus vers des cartes ─────────────────────────

// Ce que l'application rend (texte JSON) → une liste d'événements propres.
// Chaque événement : { id, titre, debut, fin, journee, lieu, description,
// invites: [noms], agenda (nom de l'agenda) }. L'id dit aussi la fois
// (événement + heure de début), pour qu'une répétition fasse une carte par fois.
export function lireEvenements(texte) {
  let d;
  try { d = typeof texte === 'string' ? JSON.parse(texte) : texte; } catch (_) { return []; }
  const liste = Array.isArray(d) ? d : (d && Array.isArray(d.evenements) ? d.evenements : []);
  return liste.filter(e => e && e.id != null && Number.isFinite(+e.debut)).map(e => ({
    id: String(e.id),
    titre: String(e.titre || '').trim() || '(sans titre)',
    debut: +e.debut,
    fin: Number.isFinite(+e.fin) && +e.fin > +e.debut ? +e.fin : +e.debut,
    journee: !!e.journee,
    lieu: String(e.lieu || '').trim(),
    description: String(e.description || '').trim(),
    invites: Array.isArray(e.invites) ? e.invites.map(x => String(x).trim()).filter(Boolean) : [],
    agenda: String(e.agenda || '').trim(),
    agendaId: e.agendaId == null ? '' : String(e.agendaId),
  })).sort((a, b) => a.debut - b.debut);
}

const fmtJour = new Intl.DateTimeFormat('fr-CA', { weekday: 'long', day: 'numeric', month: 'long' });
const fmtJourAn = new Intl.DateTimeFormat('fr-CA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fmtHeure = new Intl.DateTimeFormat('fr-CA', { hour: 'numeric', minute: '2-digit' });
// « 15 h », « 15 h 30 »
export const heure = t => fmtHeure.format(t).replace(/\s+/g, ' ').replace(/ h 00$/, ' h');
export function quand(e, maintenant = Date.now()) {
  const memeAn = new Date(e.debut).getFullYear() === new Date(maintenant).getFullYear();
  const jour = (memeAn ? fmtJour : fmtJourAn).format(e.debut);
  if (e.journee) {
    const jours = Math.round((e.fin - e.debut) / JOUR);
    return jours > 1 ? `${jour}, ${jours} jours` : `${jour}, toute la journée`;
  }
  return `${jour}, ${heure(e.debut)}${e.fin > e.debut ? ' à ' + heure(e.fin) : ''}`;
}

const echapper = t => t.replace(/[*_\[\]#`]/g, '\\$&');
// Le texte de la carte : le titre, le moment, le lieu, les personnes, la description.
export function texteDe(e, maintenant = Date.now()) {
  const l = [`**${echapper(e.titre)}**`, quand(e, maintenant)];
  if (e.lieu) l.push('📍 ' + echapper(e.lieu));
  if (e.invites.length) l.push('Avec ' + e.invites.map(echapper).join(', '));
  let t = l.join('\n\n');
  if (e.description) t += '\n\n' + e.description;
  return t;
}

// Un événement → une spica. Elle se lit comme un écrit (un texte de près),
// sur un papier à elle, et reste à l'heure de son début.
export function enSpica(e, maintenant = Date.now()) {
  return {
    ecrit: true, agenda: true, lien: 'agenda:' + e.id, t: e.debut, tPlantation: e.debut, fundus: false,
    texte: texteDe(e, maintenant), titre: e.titre, fin: e.fin, journee: e.journee, lieu: e.lieu,
    invites: e.invites, nomAgenda: e.agenda, adresse: '', description: e.description,   // la description : pour le sens (vecteurs-elements.js)
  };
}

// Les agendas du téléphone, tels que l'application les rend → une liste propre,
// rangée par compte : { id, nom, compte, couleur, choisi }.
export function lireAgendas(texte) {
  let d;
  try { d = typeof texte === 'string' ? JSON.parse(texte) : texte; } catch (_) { return []; }
  return (Array.isArray(d) ? d : []).filter(a => a && a.id != null).map(a => ({
    id: String(a.id), nom: String(a.nom || '').trim() || '(sans nom)', compte: String(a.compte || '').trim(),
    couleur: /^#[0-9a-f]{6}$/i.test(a.couleur || '') ? a.couleur : '#888888', choisi: !!a.choisi,
  }));
}

// Ce qui vient d'arriver dans l'agenda, à venir : ni connu à la lecture
// précédente, ni déjà passé. Rien à la toute première lecture (tout serait nouveau).
export function arrives(connus, liste, maintenant = Date.now()) {
  if (!connus) return [];
  const vus = new Set(connus);
  return liste.filter(e => !vus.has(e.id) && e.fin >= maintenant);
}

// Ce que Flora dit quand un événement à venir arrive.
export function phraseArrivee(nouveaux, maintenant = Date.now()) {
  if (!nouveaux.length) return '';
  if (nouveaux.length === 1) return `Planté ${quand(nouveaux[0], maintenant)} : « ${nouveaux[0].titre} ».`;
  return `${nouveaux.length} événements plantés dans l'avenir : ` + nouveaux.slice(0, 3).map(e => `« ${e.titre} »`).join(', ') + (nouveaux.length > 3 ? '…' : '.');
}

// ─── Dans le téléphone ───────────────────────────────────────────────────
// l'espace inventé (visite-isolement.js) ne lit ni n'écrit le vrai agenda
const pont = () => (typeof window !== 'undefined' && !window.florilegeVisite && window.Florilege && typeof window.Florilege.agendaLire === 'function') ? window.Florilege : null;
export const possible = () => !!pont();
export const permis = () => { try { return !!pont() && pont().agendaPermis(); } catch (_) { return false; } };
export function demander() { try { pont() && pont().agendaDemander(); } catch (_) { /* rien */ } }

function lireGarde() {
  try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch (_) { return {}; }
}
function garder(g) {
  try { localStorage.setItem(CLE, JSON.stringify(g)); } catch (_) { /* plein : on garde en mémoire */ }
}
let garde = typeof localStorage === 'undefined' ? {} : lireGarde();

// Les cartes, sans celles qu'on a écartées de l'espace.
export function spicae(maintenant = Date.now()) {
  if (!Array.isArray(garde.choisis)) return [];   // rien tant qu'on n'a pas choisi ses agendas
  const ecartes = new Set(garde.ecartes || []);
  return (garde.evenements || []).filter(e => !ecartes.has(e.id)).map(e => enSpica(e, maintenant));
}
export const nombre = () => (garde.evenements || []).length;
export const actif = () => !!garde.lu;
// La personne a-t-elle déjà choisi ses agendas ?
export const choisi = () => Array.isArray(garde.choisis);

// Les agendas du téléphone, pour choisir ceux qui entrent dans l'espace.
export function agendas() {
  const p = pont();
  if (!p || !permis() || typeof p.agendaListe !== 'function') return [];
  try { return lireAgendas(p.agendaListe()); } catch (_) { return []; }
}
// Garder le choix (l'application le garde aussi, pour la pastille). La lecture
// qui suit n'annonce rien : ce qui entre par un nouvel agenda n'est pas « arrivé ».
export function choisir(ids) {
  const p = pont();
  try { p && typeof p.agendaChoisir === 'function' && p.agendaChoisir(JSON.stringify(ids.map(Number))); } catch (_) { /* rien */ }
  garde = { ...garde, choisis: ids.map(String), lu: null };
  garder(garde);
}

// Relit l'agenda du téléphone. Rend { change, arrives } : change si la liste
// n'est plus la même, arrives les événements à venir apparus depuis la fois d'avant.
export function relire(maintenant = Date.now()) {
  const p = pont();
  if (!p || !permis()) return { change: false, arrives: [] };
  let liste;
  try { liste = lireEvenements(p.agendaLire(maintenant - FENETRE.passe, maintenant + FENETRE.avenir)); }
  catch (_) { return { change: false, arrives: [] }; }
  const pris = new Set(garde.choisis || []);
  liste = liste.filter(e => pris.has(e.agendaId));   // seulement les agendas choisis
  const avant = garde.evenements || [];
  const neufs = arrives(garde.lu ? avant.map(e => e.id) : null, liste, maintenant);
  const change = JSON.stringify(avant) !== JSON.stringify(liste);
  garde = { ...garde, evenements: liste, lu: maintenant };
  garder(garde);
  return { change, arrives: neufs };
}

// Écarter un événement de l'espace (il reste dans l'agenda).
export function ecarter(id) {
  garde = { ...garde, ecartes: [...new Set([...(garde.ecartes || []), id])] };
  garder(garde);
}

// Mettre une fleur à l'agenda : le formulaire d'ajout de l'agenda du
// téléphone s'ouvre, déjà rempli ; la personne valide.
export function mettreALAgenda({ titre, debut, fin, description = '' }) {
  const p = pont();
  if (!p || typeof p.agendaAjouter !== 'function') return false;
  try { p.agendaAjouter(JSON.stringify({ titre, debut, fin: fin || debut + 3600e3, description })); return true; }
  catch (_) { return false; }
}
