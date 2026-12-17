// Le contrat de Flora : ce que se disent ses trois parties.
//
//   le harnais (flora-cerveau.js) : parle à l'IA, sait ce que la personne
//     regarde, propose des actions ; rien ne se fait sans l'accord de la personne
//     (« Flora propose, l'utilisateur dispose ») ;
//   la bulle (flora.js, index.html) : la pastille-tête et sa conversation à la
//     Messenger ; elle montre les messages et les propositions, reçoit ce qu'on écrit ;
//   l'espace (flora-espace.js, branché dans florilege.js) : Flora posée dans la carte,
//     le butinage, le rassemblement par décalage d'affichage, les voyages.
//
// Les trois ne s'appellent pas directement : ils passent par ce bus d'événements
// et par l'objet « scène » que l'espace enregistre. On peut donc construire
// chaque partie seule, avec des événements simulés dans ses essais.

export const bus = new EventTarget();
export const emettre = (type, detail = {}) => bus.dispatchEvent(new CustomEvent(type, { detail }));
export const ecouter = (type, f) => {
  const h = e => f(e.detail);
  bus.addEventListener(type, h);
  return () => bus.removeEventListener(type, h);
};

// ── Les événements ───────────────────────────────────────────────────────────
// émis par la bulle :
//   'flora:dire'       { texte }                         la personne écrit à Flora
//   'flora:reponse'    { id, choix: 'accepte'|'refuse', correction? }
//                                                      réponse à une proposition
//   'flora:lachee'     { px, py }                        la pastille est lâchée sur la carte
//                                                      (pixels CSS de son centre)
//   'flora:levee'      {}                                la pastille est reprise du doigt
//   'flora:portee'     { px, py }                        la pastille est emportée, son centre est là
//                                                      (12 déc. : la carte dessous peut s'allumer)
//   'flora:cle'        {}                                la clé ou le modèle viennent de changer
//                                                      (relire CLES.cleIA et CLES.modele)
// (ajout du 2 déc.) « Corriger » une proposition : la bulle émet 'flora:reponse'
//   { id, choix: 'refuse', correction: texte } et non 'flora:dire' ; au harnais
//   d'en tenir compte et, s'il le veut, de proposer à nouveau.
// émis par l'espace :
//   'flora:posee'      { cible }                         ce sur quoi la pastille est posée :
//                        { type: 'spica', id } ou { type: 'lieu', t, x }  (t en ms, x de la carte)
//   'flora:suivre'     { px, py, visible }               où dessiner la pastille quand elle est
//                                                      accrochée à un point de l'espace (à chaque image)
//   'flora:decrocher'  {}                                la pastille redevient libre à l'écran
//   'flora:fait'       { id, ok, message? }              une action est terminée
// émis par le harnais :
//   'flora:etat'       { etat }                          'repos' | 'ecoute' | 'reflechit' | 'propose'
//                                                      | 'agit' | 'erreur' | 'sans-ia'
//   'flora:message'    { id, de: 'flora'|'personne', texte, quand, replie? }
//                      replie : court message à montrer à côté de la tête, bulle fermée
//   'flora:proposition' { id, action, args, resume }     une action à faire accepter
//                                                      (resume : une phrase pour la personne)
//   'flora:executer'   { id, action, args }              après accord : l'espace exécute

// ── Les actions (exécutées par l'espace) ─────────────────────────────────────
// Toute action est proposée par le harnais, montrée par la bulle, acceptée par
// la personne, puis exécutée par l'espace, qui répond 'flora:fait'.
export const ACTIONS = {
  voler:      'emmener sa vue jusqu\'à une carte                     { id }',
  cadrer:     'lui montrer une période                               { debut, fin }  (dates)',
  montrer:    'entourer d\'or des cartes, sans bouger sa vue         { ids }',
  rassembler: 'faire venir des cartes (12 au plus) près de celle qu\'elle regarde ; elle les renvoie en touchant deux fois le vide { ids }',
  disperser:  'renvoyer chez elles les cartes venues                 {}',
  avancer:    'faire avancer des cartes vers elle (plus grandes, gardées ainsi) { ids }',
  reculer:    'faire reculer des cartes au fond (plus petites, gardées ainsi)   { ids }',
  plier:      'plier le temps entre deux cartes éloignées, pour les voir ensemble { ids: [a, b] }',
  deplier:    'défaire tous les plis du temps                        {}',
  poserFleur: 'poser un texte (une fleur) dans sa carte              { texte, t?, pres? }  t : heure, défaut maintenant ; pres : id d\'une carte voisine',
  bouquet:    'tenir son bouquet ouvert (des extraits de sa carte, à coller dans une autre IA) { geste: "mettre" | "retirer" | "vider", ids }  mettre : 20 cartes au plus ; ids inutiles pour vider',
};
// (ranger et selectionner, du 17 déc., sont dans ranger.js, ACTIONS_RANGER : ce fichier,
// importé sans numéro de version, reste parfois en cache dans le téléphone ; le cerveau les ajoute.)
// Les lectures (10 déc.) : Flora regarde elle-même dans la carte, sans rien
// demander à la personne ; la scène répond aussitôt, puis l'IA reprend.
export const LECTURES = {
  chercher: 'les cartes qui contiennent tous ces mots (titre, texte, verso, résumé…) { mots }',
  lire:     'une carte en entier (une conversation : ses premiers tours)            { id }',
  echos:    'les apparitions d\'une idée dans toute la carte, par le sens, de la plus ancienne à la plus récente { id } (celle d\'une carte) ou { texte }',
  ailleurs: 'hors des conversations (photos, vidéos, notes, agenda), ce qui est du même moment qu\'une carte et ce qui a le même sens { id }',
  guide:    'ton propre guide : ce que tu sais faire dans Florilège et comment le faire, pour une question { mots } (sans mots : tous les sujets)',
};

// ── La scène, enregistrée par l'espace ──────────────────────────────────────
// api.regard()        → { debut, fin, visibles: [{ id, type, t, titre, verso }], fixee, n }
//                       ce que la personne regarde (au plus une cinquantaine de cartes, les
//                       plus grandes d'abord ; fixee : celle du milieu de l'écran, ou null)
// api.spica(id)       → { id, type, t, titre, verso, texte? } ou null
// api.chercher(mots)  → [{ id, type, t, titre, verso, ou, extrait }]
// api.lire(id)        → Promise<{ id, type, t, titre, verso, texte }> ou null (conversation : ses tours)
// api.executer(action, args) → Promise<{ ok, message? }>
let scene = null;
export const enregistrerScene = api => { scene = api; emettre('flora:scene', {}); };
export const laScene = () => scene;

// 'flora:ecran' { url?, titre?, app?, texte? } : ce que l'assistant du téléphone a vu à
// l'écran (bulle seule) ; le cerveau le garde comme contexte du prochain échange.

// ── Réglages gardés dans le téléphone ───────────────────────────────────────
// localStorage ; cleIA et modele sont des chaînes brutes (pas du JSON) ;
// modele absent : MODELE_PAR_DEFAUT.
export const CLES = {
  cleIA: 'florilege-flora-cle-openrouter',   // la clé, saisie par la personne dans la bulle
  modele: 'florilege-flora-modele',          // nom OpenRouter du modèle
  conversation: 'florilege-flora-conversation',
  // 'stricte' (défaut) : fournisseurs sans aucune rétention ; 'securite' : permet aussi
  // la conservation de sécurité (Gemini par Google : messages signalés gardés un temps, jamais pour entraîner)
  confidentialite: 'florilege-flora-confidentialite',
  // [{ id, texte, quand }] : les extraits que la personne a donnés à Flora (« → Flora »)
  extraits: 'florilege-flora-extraits',
  // 'openrouter' (défaut) ou 'local' : le modèle qui tourne dans le téléphone (APK, flora-ia-locale.js)
  cerveau: 'florilege-flora-cerveau',
};
export const MODELE_PAR_DEFAUT = 'deepseek/deepseek-v3.2';   // a des fournisseurs sans rétention (les modèles Google servis par Vertex gardent les échanges depuis le 18 oct. 2026)
