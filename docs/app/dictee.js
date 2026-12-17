// La dictée de l'assistant (Perig, 16 déc. : « noter les choses aussi rapidement que possible à voix
// haute, même quand le téléphone est fermé »). Florilège choisi comme assistant : le geste ouvre
// Flora, la case de saisie a le focus, le clavier monte, et le téléphone écoute (SpeechRecognizer
// d'Android côté Java : la WebView n'a pas de reconnaissance vocale). Les mots viennent en direct
// dans la case ; après une pause de silence réglable (5 s au départ : on cherche ses mots), la
// phrase finie est plantée aussitôt (choix 5a) : une note datée de maintenant, Flora dit « Noté. »,
// la phrase brute gardée à part (`dicte`) pour la correction.
//
// Téléphone verrouillé (?verrou=1, choix 4a) : note seule. La case, la dictée, « Noté » : ni
// conversation, ni cartes, ni réponses de Flora, et l'écran du téléphone n'est pas lu.
//
// Sans micro (accord pas donné, pas de service de reconnaissance) : le clavier reste, et la
// case le dit. Le pont Android (FloraBulle) vient d'AssistantSession.java ; sans lui, rien ne
// se branche (la page ordinaire n'a pas de dictée).

const MOTS = {
  'sans-micro': 'Le micro n\'est pas autorisé. Touche 🎙 pour l\'autoriser, puis rappelle-moi.',
  'sans-micro-verrou': 'Le micro n\'est pas autorisé : déverrouille et ouvre-moi une fois pour l\'autoriser. Le clavier marche.',
  'indisponible': 'Ce téléphone n\'a pas de reconnaissance vocale : le clavier seul.',
  'erreur': 'La dictée a eu un accroc. Touche 🎙 pour reprendre, ou écris.',
  'rien': 'Rien entendu. Touche 🎙 pour reprendre.',
};

// noter(texte, { dicte, discret }) rend vrai si la note est gardée (flora.js, noterDictee)
// mots : ceux que la reconnaissance doit favoriser (le dictionnaire de Perig, correction.js)
export function brancherDictee({ noter, verrou = false, fenetre = window, mots = [] } = {}) {
  const pont = fenetre.FloraBulle;
  if (!pont?.dicter) return null;
  const doc = fenetre.document;
  const champ = doc.getElementById('texte');
  const bouton = doc.getElementById('dicter');
  const etat = doc.getElementById('dictee-etat');
  const chip = doc.getElementById('dictee-pause');
  const racine = doc.documentElement;
  if (!champ || !bouton || !etat) return null;
  bouton.hidden = false;
  if (chip) chip.hidden = false;
  if (verrou) racine.classList.add('verrou');

  // La pause : combien de silence avant de noter. Android finit la phrase au moindre arrêt (et la
  // plupart des téléphones ignorent le réglage qu'on lui passe) : Perig cherche ses mots, et un
  // bout de phrase était noté. C'est donc Flora qui décide de la fin : chaque phrase qu'Android rend
  // s'ajoute aux précédentes, l'écoute reprend, et la note n'est plantée qu'après la pause de silence
  // choisie (3, 5, 8 ou 15 s ; 5 s au départ, gardée dans le téléphone), ou quand on touche 🎙.
  let session = false;       // une note est en cours de dictée (de la première écoute à la note)
  let ecoute = false;        // Android écoute en ce moment (entre deux relances : non)
  let base = '';             // ce qui était déjà dans la case, écrit au clavier
  let segments = [];         // les phrases rendues par Android depuis le début de la note
  let partiel = '';          // la phrase en cours, pas encore finie
  let minuteur = null, secours = null;
  let fin = false;           // la pause est écoulée (ou 🎙 touché) : le prochain résultat est le dernier
  const PAUSES = [3000, 5000, 8000, 15000];
  const lirePause = () => {
    let v = 5000;
    try { v = parseInt(localStorage.getItem('florilege-dictee-pause'), 10) || 5000; } catch (_) { /* défaut */ }
    return Math.max(300, v);
  };
  const secondes = ms => (ms < 1000 ? (ms / 1000).toFixed(1) : String(Math.round(ms / 1000))).replace('.', ',') + ' s';
  const dire = (texte, classe = '') => { etat.textContent = texte; etat.className = classe; };
  const montrerEcoute = () => racine.classList.toggle('ecoute', session);
  const grandir = () => champ.dispatchEvent(new Event('input'));   // le champ grandit avec le texte (flora.js)
  const brut = () => [base, ...segments].filter(Boolean).join(' ');
  const montrerPause = () => { if (chip) chip.textContent = '⏱ ' + secondes(lirePause()); };
  const mot = () => `J'écoute… je note après ${secondes(lirePause())} de silence.`;

  // la case a le focus et le clavier monte : le focus côté page, puis on le dit à Android
  // (une WebView ne fait pas monter le clavier toute seule sans geste)
  const clavier = () => { champ.focus(); try { pont.clavier?.(); } catch (_) { /* pas de clavier */ } };

  const armer = () => {
    clearTimeout(minuteur);
    if (session) minuteur = setTimeout(terminer, lirePause());
  };
  // les mots favorisés, donnés une fois à Android (Dictee.java, Android 13 et plus)
  try { if (mots.length) pont.dicterMots?.(JSON.stringify(mots)); } catch (_) { /* une APK d'avant */ }
  const lancer = () => {
    try { if (pont.dicterPause) pont.dicterPause(lirePause()); else pont.dicter(); } catch (_) { /* rien */ }
  };
  const microAccorde = () => { try { return !!pont.micro?.(); } catch (_) { return false; } };

  function demarrer() {
    if (!microAccorde()) { dire(verrou ? MOTS['sans-micro-verrou'] : MOTS['sans-micro'], 'avis'); return; }
    base = champ.value.trim(); segments = []; partiel = ''; fin = false; session = true;
    montrerEcoute(); dire(mot(), 'ecoute'); armer(); lancer();
  }

  // la pause est écoulée, ou 🎙 touché : on demande le dernier résultat à Android, qui le rend ;
  // s'il n'écoute pas à ce moment (entre deux relances), on plante ce qu'on a
  function terminer() {
    if (!session) return;
    clearTimeout(minuteur);
    fin = true;
    if (ecoute) { try { pont.dicterArreter?.(); } catch (_) { /* rien */ } clearTimeout(secours); secours = setTimeout(planter, 2500); }
    else planter();
  }

  // la note : la phrase finie est plantée aussitôt ; vide, elle ne plante rien
  function planter() {
    clearTimeout(minuteur); clearTimeout(secours);
    if (!session) return;
    session = false; ecoute = false; fin = false; montrerEcoute();
    if (partiel) segments.push(partiel);
    const phrase = brut();
    const rien = segments.length === 0;
    base = ''; segments = []; partiel = '';
    if (rien) { champ.value = phrase; grandir(); dire(MOTS.rien, 'avis'); return; }
    if (noter(phrase, { dicte: true, discret: verrou })) { champ.value = ''; grandir(); dire('Noté.', 'note'); }
    else dire('Je n\'ai pas pu le garder dans le téléphone.', 'avis');
  }

  // ce que dit Android (AssistantSession.java → Dictee.java), un objet à la fois
  fenetre.florilegeDictee = e => {
    if (!e || (!session && e.t !== 'etat')) return;
    if (e.t === 'partiel') {
      partiel = e.texte || '';
      champ.value = [brut(), partiel].filter(Boolean).join(' '); grandir();
      armer();
    } else if (e.t === 'final') {
      ecoute = false; partiel = '';
      const t = String(e.texte || '').trim();
      if (t) { segments.push(t); champ.value = brut(); grandir(); armer(); }
      if (fin) planter();
      else setTimeout(() => { if (session && !fin && !ecoute) lancer(); }, 150);   // Android a fini une phrase : on continue d'écouter
    } else if (e.t === 'etat') {
      if (!session && (e.v === 'ecoute' || e.v === 'repos')) return;
      if (e.v === 'ecoute') { ecoute = true; dire(mot(), 'ecoute'); }
      else if (e.v === 'repos') { if (fin) planter(); else setTimeout(() => { if (session && !fin && !ecoute) lancer(); }, 150); }
      else {
        // pas de micro, pas de service, un accroc : la note en cours est gardée telle quelle
        const eu = segments.length > 0 || partiel;
        ecoute = false;
        if (eu) planter();
        else { session = false; clearTimeout(minuteur); montrerEcoute(); }
        dire((eu ? 'Noté. ' : '') + (e.v === 'sans-micro' && verrou ? MOTS['sans-micro-verrou'] : (MOTS[e.v] || MOTS.erreur)), 'avis');
      }
    }
  };

  // 🎙 : une note en cours → on la finit (ce qui est dit est noté) ; sinon on (re)lance ;
  // sans accord du micro, une activité transparente pose la question (impossible depuis la session)
  bouton.addEventListener('click', () => {
    if (session) { terminer(); return; }
    if (!microAccorde() && !verrou) { pont.demanderMicro?.(); return; }
    champ.value = ''; grandir();
    demarrer();
  });

  // la pause se règle d'un toucher : 3, 5, 8, 15 secondes (retenue)
  chip?.addEventListener('click', () => {
    const k = PAUSES.indexOf(lirePause());
    const v = PAUSES[(k + 1) % PAUSES.length];
    try { localStorage.setItem('florilege-dictee-pause', String(v)); } catch (_) { /* pas retenue */ }
    montrerPause();
    if (session) { dire(mot(), 'ecoute'); armer(); }
  });
  montrerPause();

  const abandonner = () => {
    if (!session) return;
    try { pont.dicterAnnuler?.(); } catch (_) { /* rien */ }
    clearTimeout(minuteur); clearTimeout(secours);
    session = false; ecoute = false; fin = false; base = ''; segments = []; partiel = ''; montrerEcoute(); dire('');
  };

  // envoyer à Flora pendant l'écoute : la dictée est annulée (rien n'est noté de ce qu'elle entendait)
  doc.getElementById('poser')?.addEventListener('click', () => {
    abandonner();
  }, true);

  // Téléphone verrouillé : note seule. Ce qu'on tape se plante comme une note (pas de conversation).
  // Ces écouteurs sont posés avant ceux de flora.js, qui ne voient plus rien.
  if (verrou) {
    const planter = () => {
      const texte = champ.value.trim();
      if (!texte) { champ.focus(); return; }
      abandonner();
      if (noter(texte, { dicte: false, discret: true })) { champ.value = ''; grandir(); dire('Noté.', 'note'); }
      else dire('Je n\'ai pas pu le garder dans le téléphone.', 'avis');
    };
    doc.getElementById('poser')?.addEventListener('click', e => { e.stopImmediatePropagation(); planter(); }, true);
    champ.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.stopImmediatePropagation(); planter(); }
    }, true);
  }

  // ouverture : la case a le focus, le clavier monte (une seconde fois, il glisse), puis l'écoute
  clavier();
  setTimeout(clavier, 300);
  demarrer();
  return { demarrer, terminer, session: () => session };
}
