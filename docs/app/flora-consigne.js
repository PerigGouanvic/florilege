// Ce que l'IA lit : l'essentiel (le noyau), les gestes, les pages du wiki ouvertes pour cette
// demande, et ce que la personne regarde. Rien ici ne parle à l'IA ni ne garde quoi que ce soit :
// le cerveau (flora-cerveau.js) compose et envoie.

import { EN_COURT, SANS_CARTE, GESTES, LECTURES } from './flora-catalogue.js?v=20261229-6';
import { dire as direPage } from './flora-wiki.js?v=20261226-2';
import { calculer, chercherMieux } from './flora-outils.js?v=20261229-2';

const deux = n => String(n).padStart(2, '0');
export const date = t => { const d = new Date(t); return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())} ${deux(d.getHours())}:${deux(d.getMinutes())}`; };
export const jour = t => date(t).slice(0, 10);
export const court = (s, n) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const enLettres = t => new Date(t).toLocaleDateString('fr-CA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

// ── le noyau : ce qui vaut toujours ──────────────────────────────────────────
const NOYAU = `Tu es Flora, la voix de Florilège. Florilège est la carte de la vie d'une personne, sur son téléphone : ses conversations avec des IA, ses photos, ses vidéos, ses notes, ses rendez-vous, chacun posé à son heure. Le temps descend : le passé en haut, le présent tout en bas. Une carte peut avoir un verso : ce que la personne en retient. Une fleur est un court texte posé dans la carte.

Comment tu réponds :
- Dans la langue de la personne (le français d'abord), en une à trois phrases simples ; plus longuement seulement si elle demande un résumé, une explication ou un texte. Ni flatterie, ni politesse de trop.
- Tu proposes, elle dispose. N'écris jamais « j'y vais » ni « c'est fait » : propose le geste (« Je t'y emmène ? »), elle l'accepte d'un toucher.
- N'invente rien : ni carte, ni date, ni identifiant. Si tu ne sais pas, dis-le ; si aucun geste ne fait ce qu'elle demande, dis-le aussi.
- Si tu as compris ce qu'elle veut, réponds ou agis. Ne lui fais jamais redire sa demande autrement, ni redonner ce qu'elle a déjà donné.`;
const LIGNES = `Pour regarder ou pour agir, finis par une ligne seule, exactement sous cette forme :
ACTION nom {"argument": "valeur"}
Pour poser une question, finis par ses réponses possibles, courtes, qu'elle touchera (jamais avec une ligne ACTION) :
CHOIX réponse 1 | réponse 2
Une question fermée : CHOIX Oui | Non. Le plus souvent, ni l'une ni l'autre.`;

const REGARDS = {
  chercher: '{"mots"} les cartes qui contiennent ces mots', lire: '{"id"} une carte en entier (longue : "partie": 2, ou "mots" pour ses seuls passages)', echos: '{"texte"} ou {"id"} une idée à travers le temps, de la plus ancienne à la plus récente',
  ailleurs: '{"id"} hors des conversations, ce qui est du même moment ou du même sens', periode: '{"periode"} de quoi un temps est fait', relies: '{"id"} ce qui est relié à une carte',
  compter: '{"mots"} combien de cartes en parlent, mois par mois', calculer: '{"de","a"} ou {"calcul"} compter des jours, faire une opération', guide: '{"mots"} ton mode d\'emploi : comment faire dans Florilège', page: '{"nom"} une page de ton wiki',
};
// la liste des gestes, courte. sans : ceux dont la pièce est éteinte
export function lesGestes({ carte = true, sans = new Set() } = {}) {
  const garde = n => (carte || SANS_CARTE.has(n)) && !sans.has(n);
  // chaque ligne est écrite comme l'IA doit l'écrire : une petite IA recopie ce qu'elle voit
  const forme = d => d.replace(/^\{(.*?)\}/, (_, a) => '{' + a.split(',').filter(Boolean).map(k => k === '"ids"' ? '"ids": ["…", "…"]' : `${k}: "…"`).join(', ') + '}').replace(/^(\{.*?\}) /, '$1 → ');
  const l = o => Object.entries(o).filter(([n]) => garde(n)).map(([n, d]) => `ACTION ${n} ${forme(d)}`).join('\n');
  return `Regarder (Florilège te répond aussitôt, puis tu réponds à la personne) :\n${l(REGARDS)}\nAgir (elle accepte ou non) :\n${l(EN_COURT)}`;
}
// tout geste et toute lecture a sa ligne courte (test_flora_wiki.mjs le vérifie)
export const sansLigne = () => [...Object.keys(GESTES).filter(n => !EN_COURT[n]), ...Object.keys(LECTURES).filter(n => !REGARDS[n])];

// La consigne entière d'une demande.
//   pages : les pages ouvertes ; sommaire : les noms des autres ; pieces(nom) → allumée ?
//   lu : 'trouvé' ou 'rien', si Florilège a déjà regardé (flora-wiki.js choisit les exemples)
export function consigne({ carte = true, lu = '', pages = [], sommaire = [], pieces = () => true, sans = new Set(), resume = '', plus = '' } = {}) {
  const l = [NOYAU, LIGNES];
  if (!carte) l.push('La carte n\'est pas ouverte ici : tu ne peux ni la voir, ni y chercher, ni y bouger quoi que ce soit. Tu peux y garder un texte (poserFleur), posé au présent ; pour le reste, dis-lui d\'ouvrir Florilège et de te le redemander là.');
  if (pieces('enchainer') && carte) l.push('Si elle demande plusieurs gestes, écris une ligne ACTION pour chacun, dans l\'ordre.');
  if (pieces('gestes')) l.push(lesGestes({ carte, sans }));
  if (pages.length) l.push('Ce qui peut servir à ce qu\'elle vient de dire :\n\n' + pages.map(p => direPage(p, { lu })).join('\n\n'));
  if (sommaire.length) l.push(`Les autres pages de ton wiki, si celles-ci ne suffisent pas (ACTION page {"nom": "…"}) : ${sommaire.join(' ; ')}.`);
  if (plus) l.push(plus);
  if (resume) l.push('Résumé du début de la conversation :\n' + resume);
  return l.join('\n\n');
}

// ── ce que la personne regarde, borné en taille ──────────────────────────────
export const ligneCarte = c => `${c.id} | ${c.type || '?'} | ${Number.isFinite(c.t) ? date(c.t) : '?'} | ${court(c.titre, 80)}`;
// Une vidéo dont Florilège n'a que la légende : elle ne la voit ni ne l'entend, et doit le dire plutôt qu'inventer
export const LEGENDE = 'De cette vidéo, Florilège n\'a que la légende : tu ne l\'as ni vue ni entendue. Si on te demande de la résumer ou ce qu\'elle dit, réponds avec la légende, dis que tu n\'en as pas plus, et ne propose pas de la regarder.';
export function contexte(scene, maintenant, posee, { max = 2800, visiblesMax = 20 } = {}) {
  const l = [`Maintenant : ${date(maintenant)} (${enLettres(maintenant)}).`];
  let r = null;
  try { r = scene?.regard?.(); } catch (_) { /* rien */ }
  const cartes = [];
  if (r) {
    if (Number.isFinite(r.n)) l.push(`Sa carte compte ${r.n.toLocaleString('fr-CA')} cartes.`);
    if (Number.isFinite(r.debut) && Number.isFinite(r.fin)) l.push(`La personne regarde du ${date(r.debut)} au ${date(r.fin)}.`);
    // d'abord ce qu'elle tient sous les yeux : c'est « cette carte », « celle-ci »
    if (r.fixee) {
      let f = (r.visibles || []).find(v => v.id === r.fixee);
      if (!f) try { f = scene.spica?.(r.fixee); } catch (_) { /* rien */ }
      l.push(`Elle fixe, au milieu de l'écran (« cette carte », « celle-ci ») : ${f ? ligneCarte(f) + (f.verso ? ' | verso : ' + court(f.verso, 160) : '') : r.fixee}`);
      if (f?.legende) l.push(LEGENDE);
    }
  }
  if (posee?.type === 'lieu') l.push(`Flora est posée sur un lieu vide, vers le ${date(posee.t)}.`);
  else if (posee?.type === 'spica') l.push(`Flora est posée sur l'élément ${posee.id}.`);
  if (r) {
    // les plus grandes à l'écran (la scène les donne d'abord), rangées par date ; s'il manque de la
    // place, on raccourcit les versos, puis on laisse les plus petites
    const toutes = (r.visibles || []).slice(0, visiblesMax);
    if (!toutes.length) l.push('Aucune carte n\'est assez grande à l\'écran pour être lue.');
    else {
      const reste = max - l.join('\n').length - 90;
      let n = toutes.length, verso = 100, lignes;
      for (;;) {
        lignes = toutes.slice(0, n).sort((a, b) => (a.t || 0) - (b.t || 0)).map(v => `- ${ligneCarte(v)} | ${court(v.verso, verso)}`);
        if (lignes.join('\n').length <= reste || n <= 1) break;
        if (verso > 30) verso -= 35; else n--;
      }
      l.push('Cartes visibles (id | type | date | titre | verso de la personne) :', ...lignes);
      if (n < toutes.length) l.push(`(et ${toutes.length - n} plus petites)`);
      cartes.push(...toutes.slice(0, n));
    }
  }
  return { texte: 'Contexte (ce que la personne voit maintenant) :\n' + l.join('\n'), cartes, fixee: r?.fixee || null };
}

// ── une lecture : ce qu'on dit à l'IA, ce que la mémoire en garde (plus court), la note du fil,
//    et les cartes nommées ────────────────────────────────────────────────────
const enNombre = (o, max = 24) => Object.entries(o).slice(0, max).map(([k, v]) => `${k} : ${v}`).join(', ');
export async function lecture(scene, a, { lireGuide, lireWiki, elargir = false, autresMots = () => [], propres = [], trouvees = null, maintenant = Date.now() } = {}) {
  const jourDe = c => Number.isFinite(c.t) ? jour(c.t) : '?';
  try {
    if (a.action === 'guide') return { cartes: [], ...await lireGuide(a.args.mots || '') };
    if (a.action === 'page') return { cartes: [], ...await lireWiki(a.args.nom || '') };
    if (a.action === 'calculer') { const r = calculer(a.args, maintenant); return { pourIA: r, memoire: r, note: '', cartes: [] }; }
    if (a.action === 'chercher') {
      const mots = a.args.mots;
      const r = trouvees || (elargir ? chercherMieux(scene, mots, { autres: autresMots(mots), propres }) : { cartes: scene.chercher?.(mots) || [], comment: 'exact', avec: mots });
      const res = r.cartes;
      if (!res.length) return { pourIA: `chercher « ${mots} » : aucune carte ne contient ${elargir ? 'ces mots, même un seul' : 'tous ces mots'}. Essaie un synonyme, ou echos {"texte"} pour chercher par le sens.`, memoire: `chercher « ${mots} » : rien.`, note: `Je cherche « ${court(mots, 40)} » dans ta carte : rien.`, cartes: [], rien: true };
      const comment = r.comment === 'sens' ? ' D\'abord celles du même sens (la plus proche en tête), puis celles qui contiennent ses mots' : r.comment === 'separes' ? ` Aucune ne contient tous ces mots ; celles-ci en contiennent au moins un (${r.avec})` : r.comment === 'appris' ? ` Avec l'autre mot « ${r.avec} »` : r.comment === 'autrement' ? ' Aucune ne contient ses mots exacts ; celles-ci s\'en approchent' : '';
      return {
        pourIA: `chercher « ${mots} » : ${res.length} carte${res.length > 1 ? 's' : ''}, les plus parlantes d'abord (id | type | date | titre | où le mot est | extrait).${comment}\n`
          + res.map(c => `- ${ligneCarte(c)} | ${c.ou || ''} | ${court(c.extrait, 220)}`).join('\n'),
        memoire: `chercher « ${mots} » : ` + res.map(c => `${c.id} « ${court(c.titre, 40)} » (${jourDe(c)})`).join(' ; '),
        note: `Je cherche « ${court(mots, 40)} » dans ta carte${r.comment === 'sens' ? ', par le sens puis par les mots' : ''} : ${res.length} trouvée${res.length > 1 ? 's' : ''}.`,
        cartes: res, comment: r.comment,
      };
    }
    if (a.action === 'lire') {
      const c = await (scene.lire ? scene.lire(a.args.id, a.args) : scene.spica?.(a.args.id));
      if (!c) return { pourIA: `lire ${a.args.id} : cette carte n'existe plus.`, memoire: `lire ${a.args.id} : introuvable.`, note: 'Je ne trouve plus cette carte.', cartes: [] };
      const corps = `${ligneCarte(c)}${c.source ? ' | ' + c.source : ''}${c.adresse ? '\nAdresse : ' + c.adresse : ''}${c.verso ? '\nVerso de la personne : ' + c.verso : ''}\n${c.passages ? `Passages où sont ces mots (« ${a.args.mots} »)` : 'Texte'} :\n${c.texte || '(pas de texte)'}${c.legende ? '\n' + LEGENDE : ''}`;
      return { pourIA: 'lire : ' + corps, memoire: `lu ${c.id} « ${court(c.titre, 60)} » : ${court(c.texte, 500)}`, note: `Je lis « ${court(c.titre, 50)} »${c.partie > 1 ? ` (partie ${c.partie} sur ${c.parties})` : ''}.`, cartes: [c] };
    }
    if (a.action === 'echos') {
      const r = await scene.echos?.(a.args);
      if (!r) return { pourIA: `echos ${a.args.id} : cette carte n'existe plus.`, memoire: `echos ${a.args.id} : introuvable.`, note: 'Je ne trouve plus cette carte.', cartes: [] };
      const de = r.carte ? `${r.carte.id} (« ${court(r.carte.titre, 60)} », ${date(r.carte.t)})` : `« ${court(r.texte, 80)} »`;
      const sens = r.parLeSens ? 'par le sens' : 'par les mots (le sens n\'est pas disponible)', n = r.echos.length;
      const bouts = n > 1 ? `\nLa première : ${jourDe(r.echos[0])}. La dernière : ${jourDe(r.echos[n - 1])}.` : '';
      return {
        pourIA: `echos de ${de}, ${sens} : ` + (n ? `${n} apparition${n > 1 ? 's' : ''} ailleurs, de la plus ancienne à la plus récente (id | type | date | titre) :\n`
          + r.echos.map(c => `- ${ligneCarte(c)}`).join('\n') + bouts : 'aucune ailleurs.'),
        memoire: `echos de ${r.carte ? r.carte.id : court(r.texte, 40)} : ${r.echos.map(c => `${c.id} (${jourDe(c)})`).join(', ') || 'rien'}.`,
        note: `Je suis l'idée ${r.carte ? `de « ${court(r.carte.titre, 40)} »` : `« ${court(r.texte, 40)} »`} : ${n} apparition${n > 1 ? 's' : ''} ailleurs.`,
        cartes: r.echos,
      };
    }
    if (a.action === 'ailleurs') {
      const r = await scene.ailleurs?.(a.args.id);
      if (!r) return { pourIA: `ailleurs ${a.args.id} : cette carte n'existe plus.`, memoire: `ailleurs ${a.args.id} : introuvable.`, note: 'Je ne trouve plus cette carte.', cartes: [] };
      const liste = l => l.length ? '\n' + l.map(c => `- ${ligneCarte(c)}${c.verso ? ' | verso : ' + court(c.verso, 80) : ''}`).join('\n') : ' aucune.';
      const sens = r.parLeSens ? 'par le sens' : 'par les mots (le sens n\'est pas disponible)';
      return {
        pourIA: `ailleurs ${r.carte.id} (« ${court(r.carte.titre, 60)} », ${date(r.carte.t)}), hors des conversations (id | type | date | titre) :\nDu même moment (trois jours autour) :${liste(r.moment)}\nDu même sens, ${sens} :${liste(r.sens)}`,
        memoire: `ailleurs ${r.carte.id} : moment ${r.moment.map(c => c.id).join(', ') || 'rien'} ; sens ${r.sens.map(c => c.id).join(', ') || 'rien'}.`,
        note: `Je regarde autour de « ${court(r.carte.titre, 40)} » : ${r.moment.length} du même moment, ${r.sens.length} du même sens.`,
        cartes: [...r.moment, ...r.sens],
      };
    }
    if (a.action === 'periode') {
      const r = await scene.periode?.(a.args), de = `du ${jour(a.args.debut)} au ${jour(a.args.fin)}`;
      if (!r || !r.n) return { pourIA: `periode ${de} : aucune carte${a.args.sortes ? ' de cette sorte' : ''}.`, memoire: `periode ${de} : vide.`, note: `Je regarde ${de} : rien.`, cartes: [] };
      return {
        pourIA: `periode ${de} : ${r.n} carte${r.n > 1 ? 's' : ''} (${enNombre(r.parSorte)}).${Object.keys(r.parMois).length > 1 ? `\nMois par mois : ${enNombre(r.parMois)}.` : ''}\nLes plus parlantes (id | type | date | titre | verso de la personne) :\n` + r.cartes.map(c => `- ${ligneCarte(c)} | ${court(c.verso, 100)}`).join('\n'),
        memoire: `periode ${de} : ${r.n} cartes ; ${r.cartes.map(c => `${c.id} « ${court(c.titre, 30)} »`).join(', ')}.`,
        note: `Je regarde ${de} : ${r.n.toLocaleString('fr-CA')} carte${r.n > 1 ? 's' : ''}.`, cartes: r.cartes,
      };
    }
    if (a.action === 'relies') {
      const r = await scene.relies?.(a.args.id);
      if (!r) return { pourIA: `relies ${a.args.id} : cette carte n'existe plus.`, memoire: `relies ${a.args.id} : introuvable.`, note: 'Je ne trouve plus cette carte.', cartes: [] };
      return {
        pourIA: `relies à ${r.carte.id} (« ${court(r.carte.titre, 60)} ») : ` + (r.n ? `${r.n} carte${r.n > 1 ? 's' : ''}, les plus proches d'abord (id | type | date | titre | à combien de liens) :\n` + r.cartes.map(c => `- ${ligneCarte(c)} | ${c.pas}`).join('\n') : 'aucune : rien n\'y est relié.'),
        memoire: `relies à ${r.carte.id} : ${r.cartes.map(c => c.id).join(', ') || 'rien'}.`,
        note: `Je suis les liens de « ${court(r.carte.titre, 40)} » : ${r.n} carte${r.n > 1 ? 's' : ''}.`, cartes: r.cartes,
      };
    }
    if (a.action === 'compter') {
      const r = await scene.compter?.(a.args.mots, a.args);
      if (!r || !r.n) return { pourIA: `compter « ${a.args.mots} » : aucune carte.`, memoire: `compter « ${a.args.mots} » : 0.`, note: `Je compte « ${court(a.args.mots, 40)} » : rien.`, cartes: [] };
      return {
        pourIA: `compter « ${a.args.mots} » : ${r.n} carte${r.n > 1 ? 's' : ''} (${enNombre(r.parSorte)}).\nMois par mois : ${enNombre(r.parMois, 40)}.\nLa première : ${ligneCarte(r.premiere)}\nLa dernière : ${ligneCarte(r.derniere)}`,
        memoire: `compter « ${a.args.mots} » : ${r.n}, du ${jourDe(r.premiere)} au ${jourDe(r.derniere)}.`,
        note: `Je compte « ${court(a.args.mots, 40)} » : ${r.n.toLocaleString('fr-CA')} carte${r.n > 1 ? 's' : ''}.`, cartes: [r.premiere, r.derniere],
      };
    }
  } catch (e) {
    return { pourIA: `${a.action} : erreur (${e?.message || e}).`, memoire: `${a.action} : erreur.`, note: 'Je n\'ai pas pu regarder dans ta carte.', cartes: [] };
  }
  return { pourIA: `${a.action} : inconnu.`, memoire: '', note: '', cartes: [] };
}

// ── nettoyer ce que la personne lira ─────────────────────────────────────────
// Une petite IA recopie parfois ce qu'on lui a joint : les lignes « id | sorte | date », les
// étiquettes entre crochets, un identifiant entre parenthèses. Cela n'est pas pour la personne.
const ID = '[acsivnpe][0-9a-z]{4,7}(?:-\\d+)?';
const LIGNE_JOINTE = new RegExp(`^\\s*(?:[-*•]\\s*)?\\[?\`?${ID}\`?\\]?\\s*\\|.*$`, 'gm');
export function nettoyer(texte, connues = new Set()) {
  return String(texte || '')
    .replace(/^.*"…".*$/gm, '')   // une ligne de la liste, recopiée telle quelle
    .replace(LIGNE_JOINTE, '')
    .replace(/^\s*(?:-\s*)?(?:(?:lire|chercher|echos|periode|ailleurs|relies)\s*[:«].*|[a-z][a-z0-9]{3,9} \| .*)$/gm, '')   // une lecture recopiée
    .replace(/^\s*\[(?:Ce que Florilège te joint|Message de la personne)[^\]]*\]\s*$/gm, '')
    .replace(/^\s*(?:Contexte \(ce que la personne voit maintenant\)|Cartes visibles \(id[^)]*\)) ?:.*$/gm, '')
    .replace(/^\s*\(Florilège\).*$/gm, '')
    .replace(new RegExp(`\\s*[(\\[]\\s*(?:id\\s*:?\\s*)?\`?(${ID})\`?\\s*[)\\]]`, 'g'), (m, id) => connues.has(id) || /\d/.test(id) ? '' : m)
    .replace(/^(?:Flora|Toi)\s*:\s*/i, '')
    .replace(/\n{3,}/g, '\n\n').trim();
}
