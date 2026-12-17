// La dictée de l'assistant (Perig, 16 déc. : « noter les choses aussi rapidement que possible à voix
// haute, même quand le téléphone est fermé »). Florilège choisi comme assistant : le geste ouvre
// Flora, la case de saisie a le focus, le clavier monte, et le téléphone écoute (SpeechRecognizer
// d'Android côté Java : la WebView n'a pas de reconnaissance vocale). Les mots viennent en direct
// dans la case ; au silence, la phrase finie est plantée aussitôt (choix 5a) : une note datée de
// maintenant, Flora dit « Noté. », la phrase brute gardée à part (`dicte`) pour la correction.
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
export function brancherDictee({ noter, verrou = false, fenetre = window } = {}) {
  const pont = fenetre.FloraBulle;
  if (!pont?.dicter) return null;
  const doc = fenetre.document;
  const champ = doc.getElementById('texte');
  const bouton = doc.getElementById('dicter');
  const etat = doc.getElementById('dictee-etat');
  const racine = doc.documentElement;
  if (!champ || !bouton || !etat) return null;
  bouton.hidden = false;
  if (verrou) racine.classList.add('verrou');

  let ecoute = false;
  let base = '';   // ce qui était déjà dans la case quand la dictée a commencé (écrit au clavier)
  const dire = (texte, classe = '') => { etat.textContent = texte; etat.className = classe; };
  const ecouter = oui => { ecoute = oui; racine.classList.toggle('ecoute', oui); };
  const grandir = () => champ.dispatchEvent(new Event('input'));   // le champ grandit avec le texte (flora.js)

  // la case a le focus et le clavier monte : le focus côté page, puis on le dit à Android
  // (une WebView ne fait pas monter le clavier toute seule sans geste)
  const clavier = () => { champ.focus(); try { pont.clavier?.(); } catch (_) { /* pas de clavier */ } };

  function demarrer() {
    let micro = false;
    try { micro = !!pont.micro?.(); } catch (_) { micro = false; }
    if (!micro) { dire(verrou ? MOTS['sans-micro-verrou'] : MOTS['sans-micro'], 'avis'); return; }
    base = champ.value.trim();
    dire('J\'écoute…', 'ecoute');
    pont.dicter();
  }

  // la phrase finie : plantée aussitôt ; vide, elle ne plante rien
  function fini(texte) {
    ecouter(false);
    const phrase = [base, String(texte || '').trim()].filter(Boolean).join(' ');
    base = '';
    if (!String(texte || '').trim()) { champ.value = phrase; grandir(); dire(MOTS.rien, 'avis'); return; }
    if (noter(phrase, { dicte: true, discret: verrou })) {
      champ.value = ''; grandir();
      dire('Noté.', 'note');
    } else dire('Je n\'ai pas pu le garder dans le téléphone.', 'avis');
  }

  // ce que dit Android (AssistantSession.java → Dictee.java), un objet à la fois
  fenetre.florilegeDictee = e => {
    if (!e) return;
    if (e.t === 'partiel') {
      champ.value = [base, e.texte].filter(Boolean).join(' '); grandir();
    } else if (e.t === 'final') fini(e.texte);
    else if (e.t === 'etat') {
      if (e.v === 'ecoute') { ecouter(true); dire('J\'écoute…', 'ecoute'); }
      else if (e.v === 'repos') { ecouter(false); dire(''); }
      else {
        ecouter(false);
        dire(e.v === 'sans-micro' && verrou ? MOTS['sans-micro-verrou'] : (MOTS[e.v] || MOTS.erreur), 'avis');
      }
    }
  };

  // 🎙 : écoute en cours → on arrête (ce qui est dit est noté) ; sinon on (re)lance ;
  // sans accord du micro, une activité transparente pose la question (impossible depuis la session)
  bouton.addEventListener('click', () => {
    if (ecoute) { pont.dicterArreter?.(); return; }
    let micro = false;
    try { micro = !!pont.micro?.(); } catch (_) { micro = false; }
    if (!micro && !verrou) { pont.demanderMicro?.(); return; }
    champ.value = ''; grandir();
    demarrer();
  });

  // envoyer à Flora pendant l'écoute : la dictée est annulée (rien n'est noté de ce qu'elle entendait)
  doc.getElementById('poser')?.addEventListener('click', () => {
    if (ecoute) { pont.dicterAnnuler?.(); ecouter(false); dire(''); base = ''; }
  }, true);

  // Téléphone verrouillé : note seule. Ce qu'on tape se plante comme une note (pas de conversation).
  // Ces écouteurs sont posés avant ceux de flora.js, qui ne voient plus rien.
  if (verrou) {
    const planter = () => {
      const texte = champ.value.trim();
      if (!texte) { champ.focus(); return; }
      if (ecoute) { pont.dicterAnnuler?.(); ecouter(false); }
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
  return { demarrer, fini, ecoute: () => ecoute };
}
