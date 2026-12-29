// node outils/tests/test_flora_cerveau.mjs
// Le cerveau de Flora avec une fausse IA (fetch simulé) et une fausse scène :
// aucune vraie clé, aucune requête réseau. Réponses bonnes, mal formées, action
// inconnue, identifiant inexistant, erreur du réseau : le harnais doit tenir.
import assert from 'node:assert/strict';
import { emettre, ecouter, enregistrerScene, CLES, MODELE_PAR_DEFAUT } from '../../docs/app/flora-contrat.js';
import { extraire, lireJson, enTemps, verifier, reponses, aToucher } from '../../docs/app/flora-cerveau-actions.js';
import { priseOpenRouter, ADRESSE_OPENROUTER } from '../../docs/app/flora-cerveau-prise.js';
import { demarrerCerveau } from '../../docs/app/flora-cerveau.js';

// ── un faux téléphone, une fausse scène, une fausse IA ──
const stockage = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m }; };
const SPICAE = {
  s1: { id: 's1', type: 'photo', t: Date.UTC(2023, 4, 2), titre: 'Pique-nique au parc', verso: 'Un après-midi de soleil, des fraises.' },
  s2: { id: 's2', type: 'ecrit', t: Date.UTC(2024, 0, 9), titre: 'Idée de jardin', verso: 'Planter des courges.', texte: 'Planter des courges le long du mur.' },
};
const scene = {
  regard: () => ({ debut: Date.UTC(2023, 0, 1), fin: Date.UTC(2024, 11, 31), visibles: Object.values(SPICAE), posee: null }),
  spica: id => SPICAE[id] || null,
  chercher: () => [],
  executer: async () => ({ ok: true }),
};
function fausseIA(reponses) {
  const appels = [];
  const f = async (url, init) => {
    appels.push({ url, corps: JSON.parse(init.body), entetes: init.headers });
    const r = reponses.shift();
    if (r instanceof Error) throw r;
    if (typeof r === 'object') return { ok: false, status: r.statut, json: async () => ({ error: { message: 'non' } }) };
    return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: r } }] }) };
  };
  return { f, appels };
}
function journal() {
  const ev = [];
  const arrets = ['flora:etat', 'flora:message', 'flora:proposition', 'flora:executer', 'flora:extraits-partis'].map(t => ecouter(t, d => ev.push({ t, ...d })));
  return { ev, de: t => ev.filter(e => e.t === t), arreter: () => arrets.forEach(f => f()) };
}
const pause = (ms = 0) => new Promise(r => setTimeout(r, ms));

// ── une phrase qu'elle ferait redire devient une réponse à toucher (25 déc.) ──
assert.deepEqual(aToucher('Pour le savoir, demande-moi « où en sont les DOI ? », mot pour mot.'), { texte: 'Pour le savoir, touche « où en sont les DOI ? ».', reponses: ['où en sont les DOI ?'] });
assert.deepEqual(aToucher('Redis-moi « mes jardins ».'), { texte: 'Touche « mes jardins ».', reponses: ['mes jardins'] });
for (const t of ['Dis-moi « le site sera exemple.org ».', 'Dis-moi « retiens que… ».', 'Elle a dit « bonjour ».', 'Dis-moi ce que tu cherches.']) assert.deepEqual(aToucher(t), { texte: t, reponses: [] }, t);

// ── Flora sait où en sont ses fonctions (flora-fiches.js), et l'IA aussi ──
{
  const FF = await import('../../docs/app/flora-fonctions.js?v=20261229-2');
  await import('../../docs/app/flora-fiches.js?v=20261229-8');
  const vrai = { doi: FF.fiche('doi').etat, images: FF.fiche('images').etat };
  FF.declarer({ nom: 'doi', etat: () => ({ dit: '32 DOI reçus en tout, 28 encore à coller. Le site : biblio.example.', ia: '32 DOI reçus en tout, 28 encore à coller, 4 déjà collés' }) });
  FF.declarer({ nom: 'images', etat: () => '3 de tes 10 vidéos n\'ont pas encore d\'image.' });
  const attendre = async (j, n = 1) => { for (let k = 0; k < 150 && j.de('flora:message').filter(m => m.de === 'flora').length < n; k++) await pause(10); return j.de('flora:message').filter(m => m.de === 'flora'); };
  const essai = async (dits, reponses, voir) => {
    const st = stockage(); st.setItem(CLES.cleIA, 'cle-inventee');
    const { f, appels } = fausseIA(reponses), j = journal(), lances = [], a = ecouter('flora:lancer', x => lances.push(x));
    const c = demarrerCerveau({ stockage: st, fetch: f });
    let n = 0;
    for (const d of dits) { if (typeof d === 'function') { d(); await pause(10); continue; } emettre('flora:dire', { texte: d }); await attendre(j, ++n); }
    await pause(20);
    voir({ m: j.de('flora:message').filter(m => m.de === 'flora'), appels, lances, j });
    a(); j.arreter(); c?.arreter?.();
  };

  // l'état accompagne la question ; ce qui est privé dans l'état reste dans le téléphone
  await essai(['Pourquoi les DOI ne se collent pas ?'], ['Il en reste 28. Dis-moi « mes DOI » pour les voir.'], ({ m, appels }) => {
    assert.match(appels[0].corps.messages.at(-1).content, /32 DOI reçus en tout, 28 encore à coller, 4 déjà collés/);
    assert.doesNotMatch(JSON.stringify(appels[0].corps), /biblio\.example/, 'le site reste dans le téléphone');
    assert.match(appels[0].corps.messages[0].content, /Ne lui fais jamais redire/);
    assert.equal(m[0].texte, 'Il en reste 28. Touche « mes DOI » pour les voir.');
    assert.deepEqual(m[0].reponses, ['mes DOI']);
  });
  // l'IA dit ne pas savoir, alors que l'état lui était joint : l'état, vrai
  await essai(['Dans le fond, mes DOI pour la bibliothèque du quartier, c\'est rendu où ?'], ['Je ne sais pas où tu en es. Redonne-moi la liste.'], ({ m }) => assert.match(m[0].texte, /^32 DOI reçus en tout, 28 encore à coller/));
  // des mots qu'aucune fiche ne connaît : le tableau de tout ce qui se suit, sans les jardins
  await essai(['Si tout s\'efface demain, je perds combien de jours ?'], ['Ça dépend de ta sauvegarde.'], ({ appels }) => {
    const t = JSON.stringify(appels.at(-1).corps);
    assert.match(t, /3 de tes 10 vidéos/); assert.doesNotMatch(t, /ses jardins|aires de pensée/);
  });
  // la vie n'emporte pas le tableau
  await essai(['Je suis fatiguée ce soir.'], ['Repose-toi.'], ({ appels }) => assert.doesNotMatch(JSON.stringify(appels[0].corps), /Où en sont tes fonctions/));
  // ce que Flora a dit sans l'IA, l'IA s'en souvient au tour suivant
  await essai([() => emettre('flora:dit-sans-ia', { nom: 'images', dit: 'combien d\'images manquantes', texte: '3 de tes 10 vidéos n\'ont pas encore d\'image.' }), 'Est-ce que c\'est normal ?'], ['Oui.'], ({ appels }) => {
    const l = appels[0].corps.messages.map(x => `${x.role} ${x.content}`).join('\n');
    assert.match(l, /user combien d'images manquantes[\s\S]*assistant 3 de tes 10 vidéos/);
  });
  // l'IA lance la fonction elle-même : tout de suite, sans carte à accepter
  await essai(['Mes vidéos de mars n\'ont plus d\'image, tu peux arranger ça ?'], ['Je compte celles de mars.\nACTION lancer {"nom": "images", "periode": "mars"}'], ({ lances, j }) => {
    assert.deepEqual(lances.map(x => [x.nom, x.periode]), [['images', 'mars']]);
    assert.equal(j.de('flora:proposition').length, 0);
  });
  assert.match(verifier('lancer', { nom: 'jardins' }, null).erreur, /doit être l'un de/, 'une fonction privée ne se lance pas par l\'IA');
  for (const [nom, etat] of Object.entries(vrai)) FF.declarer({ nom, etat });
}

// ── la lecture des actions, seule ──
{
  const { texte, brut } = extraire('Je te propose ceci.\n```\nACTION poserFleur {"texte": "a"}\n```');
  assert.equal(texte, 'Je te propose ceci.');
  assert.deepEqual(brut, { nom: 'poserFleur', args: '{"texte": "a"}' });
  assert.equal(extraire('Rien à faire.').brut, null);
  // json sur plusieurs lignes
  assert.deepEqual(lireJson(extraire('ACTION voler {\n "id": "s1"\n}').brut.args), { id: 's1' });
  // réparations évidentes
  assert.deepEqual(lireJson("{'id': 's1',}"), { id: 's1' });
  assert.deepEqual(lireJson('{id: "s1"}'), { id: 's1' });
  assert.deepEqual(lireJson('{“texte”: “x”}'), { texte: 'x' });
  assert.equal(lireJson('pas du json'), null);
  assert.equal(new Date(enTemps('1987')).getFullYear(), 1987);
  assert.equal(new Date(enTemps(1987)).getFullYear(), 1987);
  assert.equal(new Date(enTemps('1987-06')).getMonth(), 5);
  assert.equal(enTemps(1700000000), 1700000000000);
  assert.equal(enTemps('bientôt'), null);
  // vérification
  assert.equal(verifier('VOLER', { id: 's1' }, scene).action, 'voler');
  assert.match(verifier('voler', { id: 'zz' }, scene).erreur, /n'existe pas/);
  assert.match(verifier('danser', {}, scene).erreur, /inconnue/);
  assert.deepEqual(verifier('montrer', { ids: ['s1', 'zz'] }, scene).args, { ids: ['s1'] });
  assert.deepEqual(verifier('rassembler', { id: 's2' }, scene).args, { ids: ['s2'] });
  assert.deepEqual(verifier('avancer', { ids: ['s1', 'zz'] }, scene), { action: 'avancer', args: { ids: ['s1'] }, resume: 'Avancer « Pique-nique au parc »' });
  assert.equal(verifier('reculer', { id: 's2' }, scene).resume, 'Reculer « Idée de jardin »');
  assert.match(verifier('avancer', { ids: [] }, scene).erreur, /aucun/);
  assert.deepEqual(verifier('plier', { ids: ['s2', 's1'] }, scene), { action: 'plier', args: { ids: ['s2', 's1'] }, resume: 'Plier le temps entre « Idée de jardin » et « Pique-nique au parc »' });
  assert.deepEqual(verifier('plier', { a: 's1', b: 's2' }, scene).args, { ids: ['s1', 's2'] });
  assert.match(verifier('plier', { ids: ['s1', 'zz'] }, scene).erreur, /exactement deux/);
  assert.match(verifier('plier', { ids: ['s1', 's1'] }, scene).erreur, /exactement deux/);
  assert.deepEqual(verifier('deplier', {}, scene), { action: 'deplier', args: {}, resume: 'Défaire les plis du temps' });
  const c = verifier('cadrer', { debut: '2024', fin: '2023' }, scene);
  assert.ok(c.args.debut < c.args.fin);
  const f = verifier('poserFleur', { texte: 'x', pres: 'zz' }, scene, { pres: 's1' });
  assert.equal(f.args.pres, 's1');
  assert.match(verifier('poserFleur', {}, scene).erreur, /texte/);
  assert.equal(verifier('chercher', { mots: ['a', 'b'] }, scene).args.mots, 'a b');
}

// ── les réponses à toucher : la ligne CHOIX, sinon les termes de la question finale ──
{
  assert.deepEqual(reponses('Je regarde où ?\nCHOIX Les photos | Les vidéos | **les notes**'), { texte: 'Je regarde où ?', reponses: ['Les photos', 'Les vidéos', 'Les notes'] });
  assert.deepEqual(reponses('Voici.\nCHOIX : oui | non, plus tard').reponses, ['Oui', 'Non, plus tard']);
  assert.deepEqual(reponses('Veux-tu que je les rassemble, que je les entoure ou que je cadre la période ?').reponses, ['Que je les rassemble', 'Que je les entoure', 'Que je cadre la période']);
  assert.deepEqual(reponses('Tu préfères les photos, les vidéos ou les notes ?').reponses, ['Les photos', 'Les vidéos', 'Les notes']);
  assert.deepEqual(reponses('On regarde 2019 ou 2020 ? 🌸').reponses, ['2019', '2020']);
  assert.deepEqual(reponses('Veux-tu que je cherche encore ou non ?').reponses, ['Oui', 'Non'], 'x ou pas x : oui ou non');
  assert.deepEqual(reponses('J\'ai trouvé trois cartes. On y va ?').reponses, ['Oui', 'Non']);
  assert.deepEqual(reponses('Voilà, c\'est fait.'), { texte: 'Voilà, c\'est fait.', reponses: [] });
  assert.deepEqual(reponses('Les choix : un | deux').reponses, [], 'CHOIX en capitales seulement');
}

// ── la prise : OpenRouter, fournisseurs qui ne gardent rien ──
{
  const { f, appels } = fausseIA(['Bonjour.', { statut: 401 }, new Error('réseau')]);
  const p = priseOpenRouter({ cle: 'sk-or-v1-essai', modele: 'un/modele', fetch: f });
  assert.equal(await p.envoyer([{ role: 'user', content: 'x' }]), 'Bonjour.');
  assert.equal(appels[0].url, ADRESSE_OPENROUTER);
  assert.deepEqual(appels[0].corps.provider, { data_collection: 'deny', zdr: true });
  assert.equal(appels[0].corps.models[0], 'un/modele');   // le choix d'abord, puis les replis sans rétention
  assert.equal(appels[0].entetes.Authorization, 'Bearer sk-or-v1-essai');
  await assert.rejects(p.envoyer([]), /clé/);
  await assert.rejects(p.envoyer([]), /réseau/);
}

// ── sans clé : rien ──
{
  const st = stockage();
  const { f, appels } = fausseIA([]);
  const j = journal();
  const c = demarrerCerveau({ stockage: st, fetch: f });
  emettre('flora:dire', { texte: 'Bonjour' });
  await c.attendre(); await pause();
  assert.equal(appels.length, 0);
  assert.equal(j.ev.length, 0, 'sans clé, aucun événement : la bulle garde sa note');
  // la clé dite à Flora est gardée, et ne part pas à l'IA
  emettre('flora:dire', { texte: 'sk-or-v1-0123456789abcdef' });
  assert.equal(st.getItem(CLES.cleIA), 'sk-or-v1-0123456789abcdef');
  assert.match(j.de('flora:message')[0].texte, /Clé gardée/);
  assert.equal(c.memoire().tours.length, 0);
  emettre('flora:dire', { texte: 'modèle : autre/modele-7b' });
  assert.equal(st.getItem(CLES.modele), 'autre/modele-7b');
  c.arreter(); j.arreter();
}

// ── la bulle seule (sans scène) : conversation, aucune action ──
{
  const st = stockage(); st.setItem(CLES.cleIA, '"sk-or-v1-essai"');   // gardée en JSON : lue quand même
  const { f, appels } = fausseIA(['Bonjour, je t\'écoute.\nACTION voler {"id": "s1"}']);
  const j = journal();
  const c = demarrerCerveau({ stockage: st, fetch: f });
  emettre('flora:dire', { texte: 'Salut' });
  await c.attendre();
  assert.equal(appels.length, 1);
  assert.equal(appels[0].corps.models[0], MODELE_PAR_DEFAUT);
  assert.equal(appels[0].entetes.Authorization, 'Bearer sk-or-v1-essai');
  assert.match(appels[0].corps.messages[0].content, /La carte n'est pas ouverte ici/);
  assert.doesNotMatch(appels[0].corps.messages[0].content, /ACTION voler\b/);
  assert.deepEqual(j.de('flora:message').map(m => m.texte), ['Bonjour, je t\'écoute.']);
  assert.equal(j.de('flora:proposition').length, 0);   // voler retiré : pas d'espace
  assert.deepEqual(j.de('flora:etat').map(e => e.etat), ['repos', 'ecoute', 'reflechit', 'repos']);
  c.arreter(); j.arreter();
}

// ── une question : ses réponses partent avec le message, à toucher ; avec une action, non ──
{
  const st = stockage(); st.setItem(CLES.cleIA, 'sk-or-v1-essai');
  const { f, appels } = fausseIA(['Je cherche dans tes notes ou dans tes vidéos ?\nCHOIX Dans mes notes | Dans mes vidéos', 'D\'accord. Tu veux que je continue ?']);
  const j = journal();
  const c = demarrerCerveau({ stockage: st, fetch: f });
  emettre('flora:dire', { texte: 'Trouve mes idées de jardin' });
  await c.attendre();
  assert.match(appels[0].corps.messages[0].content, /CHOIX réponse 1 \| réponse 2/);
  const m = j.de('flora:message').at(-1);
  assert.equal(m.texte, 'Je cherche dans tes notes ou dans tes vidéos ?');
  assert.deepEqual(m.reponses, ['Dans mes notes', 'Dans mes vidéos']);
  assert.match(c.memoire().tours.at(-1).content, /CHOIX Dans mes notes/, 'la ligne reste dans la mémoire');
  emettre('flora:dire', { texte: 'Dans mes notes' });
  await c.attendre();
  assert.deepEqual(j.de('flora:message').at(-1).reponses, ['Oui', 'Non'], 'sans ligne CHOIX : oui ou non');
  c.arreter(); j.arreter();
}

// ── sans scène, garder une fleur reste possible : proposée, acceptée, exécutée (par la bulle) ──
{
  const st = stockage(); st.setItem(CLES.cleIA, 'sk-or-v1-essai');
  const { f } = fausseIA(['Voici le résumé.\nACTION poserFleur {"texte": "Résumé de la page.", "pres": "s1"}']);
  const j = journal();
  const c = demarrerCerveau({ stockage: st, fetch: f });
  const fini = ecouter('flora:executer', ({ id, action }) => { if (action === 'poserFleur') emettre('flora:fait', { id, ok: true }); });
  emettre('flora:dire', { texte: 'Peux-tu déposer ton résumé dans l\'espace ?' });
  await c.attendre();
  const p = j.de('flora:proposition');
  assert.equal(p.length, 1);
  assert.equal(p[0].action, 'poserFleur');
  assert.deepEqual(p[0].args, { texte: 'Résumé de la page.' });   // pas de voisin sans scène
  emettre('flora:reponse', { id: p[0].id, choix: 'accepte' });
  assert.equal(j.de('flora:executer').length, 1);
  await pause();
  assert.equal(c.etat(), 'repos');
  fini(); c.arreter(); j.arreter();
}

// ── sans scène, un geste annoncé : la carte n'est pas ouverte, elle le dit, sans redemander à l'IA ──
{
  const st = stockage(); st.setItem(CLES.cleIA, 'sk-or-v1-essai');
  const { f, appels } = fausseIA(['Je descends dans le présent.\nACTION cadrer {"debut": "2026", "fin": "2026"}']);
  const j = journal();
  const c = demarrerCerveau({ stockage: st, fetch: f });
  emettre('flora:dire', { texte: 'Vers aujourd\'hui' });
  await c.attendre();
  assert.equal(appels.length, 1);
  assert.match(j.de('flora:message')[0].texte, /rien n'a bougé : ta carte n'est pas ouverte ici/);
  c.arreter(); j.arreter();
}

enregistrerScene(scene);

// ── une bonne réponse : proposition, accord, exécution, fait ──
{
  const st = stockage(); st.setItem(CLES.cleIA, 'sk-or-v1-essai');
  const { f, appels } = fausseIA(['Je peux garder ça.\nACTION poserFleur {"texte": "Courges le long du mur."}', 'D\'accord.']);
  const j = journal();
  const c = demarrerCerveau({ stockage: st, fetch: f });
  emettre('flora:dire', { texte: 'Je veux des courges' });
  await c.attendre();
  // le contexte : ce que la personne regarde, borné
  const ctx = appels[0].corps.messages.at(-1);   // le contexte voyage avec la demande
  assert.equal(appels[0].corps.messages.filter(m => m.role === 'system').length, 1, 'un seul message système, en tête');
  assert.match(ctx.content, /Contexte/); assert.match(ctx.content, /Je veux des courges/);
  assert.match(ctx.content, /s1 \| photo/); assert.match(ctx.content, /Maintenant/);
  assert.match(appels[0].corps.messages[0].content, /ACTION nom/);
  const [p] = j.de('flora:proposition');
  assert.equal(p.action, 'poserFleur'); assert.match(p.resume, /Poser une fleur/);
  assert.equal(c.etat(), 'propose');
  assert.equal(j.de('flora:executer').length, 0, 'rien ne s\'exécute avant l\'accord');
  // la personne accepte en corrigeant
  emettre('flora:reponse', { id: p.id, choix: 'accepte', correction: 'Des courges, le long du mur sud.' });
  const [x] = j.de('flora:executer');
  assert.equal(x.id, p.id); assert.equal(x.args.texte, 'Des courges, le long du mur sud.');
  assert.equal(c.etat(), 'agit');
  emettre('flora:fait', { id: p.id, ok: true }); await pause();
  assert.equal(c.etat(), 'repos');
  // au tour suivant, l'IA sait que c'est fait
  emettre('flora:dire', { texte: 'Merci' });
  await c.attendre();
  assert.ok(appels[1].corps.messages.some(m => /\(Florilège\) Fait : Poser une fleur/.test(m.content)));
  // la mémoire est dans le téléphone
  assert.ok(JSON.parse(st.getItem(CLES.conversation)).tours.length >= 4);
  c.arreter(); j.arreter();
}

// ── refus ──
{
  const st = stockage(); st.setItem(CLES.cleIA, 'sk-or-v1-essai');
  const { f } = fausseIA(['ACTION voler {"id": "s1"}']);
  const j = journal();
  const c = demarrerCerveau({ stockage: st, fetch: f });
  emettre('flora:dire', { texte: 'Le parc ?' });
  await c.attendre();
  const [p] = j.de('flora:proposition');
  assert.equal(j.de('flora:message').length, 0, 'pas de message vide');
  emettre('flora:reponse', { id: p.id, choix: 'refuse' });
  assert.equal(j.de('flora:executer').length, 0);
  assert.match(c.memoire().tours.at(-1).content, /refusé/);
  assert.equal(c.etat(), 'repos');
  c.arreter(); j.arreter();
}

// ── action inconnue, puis bonne : redemandée une fois, en disant l'erreur ──
{
  const st = stockage(); st.setItem(CLES.cleIA, 'sk-or-v1-essai');
  const { f, appels } = fausseIA(['Voilà.\nACTION danser {}', 'Voilà.\nACTION Voler {id: "s2"}']);
  const j = journal();
  const c = demarrerCerveau({ stockage: st, fetch: f });
  emettre('flora:dire', { texte: 'Montre le jardin' });
  await c.attendre();
  assert.equal(appels.length, 2);
  assert.match(appels[1].corps.messages.at(-1).content, /inconnue « danser »/);
  const [p] = j.de('flora:proposition');
  assert.deepEqual([p.action, p.args.id], ['voler', 's2']);
  c.arreter(); j.arreter();
}

// ── identifiant inexistant deux fois : l'action est abandonnée, le texte reste ──
{
  const st = stockage(); st.setItem(CLES.cleIA, 'sk-or-v1-essai');
  const { f, appels } = fausseIA(['Allons-y.\nACTION voler {"id": "s9"}', 'Allons-y.\nACTION voler {"id": "s8"}']);
  const j = journal();
  const c = demarrerCerveau({ stockage: st, fetch: f });
  emettre('flora:dire', { texte: 'Vole' });
  await c.attendre();
  assert.equal(appels.length, 2);
  assert.equal(j.de('flora:proposition').length, 0);
  assert.deepEqual(j.de('flora:message').map(m => m.texte), ['Allons-y.\n\nEn fait, rien n\'a bougé : je n\'ai pas su le faire.'], 'elle annonce, rien ne part : elle le dit');
  assert.equal(c.etat(), 'repos');
  c.arreter(); j.arreter();
}

// ── un geste annoncé sans être lancé (22 déc.) : repris une fois ; sinon, Flora dit que rien n'a bougé ──
{
  const st = stockage(); st.setItem(CLES.cleIA, 'sk-or-v1-essai');
  const { f, appels } = fausseIA(['Je descends dans le présent.', 'Je t\'emmène au présent ?\nACTION allerAuPresent {}',
    'J\'y vais.', 'Voilà, j\'y vais.', 'Je descends.', new Error('coupé'), 'Voici ce que j\'en pense.']);
  const j = journal();
  const c = demarrerCerveau({ stockage: st, fetch: f });
  emettre('flora:dire', { texte: 'Le temps d\'aujourd\'hui, amène-nous-y' });
  await c.attendre();
  assert.match(appels[0].corps.messages[0].content, /ACTION allerAuPresent \{\}/);
  assert.match(appels[0].corps.messages[0].content, /le présent tout en bas/);
  assert.equal(appels.length, 2);
  assert.match(appels[1].corps.messages.at(-1).content, /Rien n'a bougé/);
  const [p] = j.de('flora:proposition');
  assert.deepEqual([p.action, p.resume], ['allerAuPresent', 'Aller au présent']);
  assert.deepEqual(j.de('flora:message').map(m => m.texte), ['Je t\'emmène au présent ?'], 'la fausse annonce n\'est pas dite');
  emettre('flora:reponse', { id: p.id, choix: 'accepte' });
  assert.equal(j.de('flora:executer')[0].action, 'allerAuPresent');
  emettre('flora:fait', { id: p.id, ok: true }); await pause();
  emettre('flora:dire', { texte: 'Encore' });
  await c.attendre();
  assert.equal(appels.length, 4, 'une seule reprise');
  assert.match(j.de('flora:message').at(-1).texte, /^Voilà, j'y vais\.\n\nEn fait, rien n'a bougé/);
  assert.match(c.memoire().tours.at(-1).content, /rien n'a bougé/, 'et la mémoire le garde');
  emettre('flora:dire', { texte: 'Encore' });
  await c.attendre();
  assert.match(j.de('flora:message').at(-1).texte, /^Je descends\.\n\nEn fait, rien n'a bougé/, 'reprise coupée par le réseau');
  emettre('flora:dire', { texte: 'Et toi ?' });
  await c.attendre();
  assert.equal(appels.length, 7, 'une réponse ordinaire n\'est pas reprise');
  c.arreter(); j.arreter();
}

// ── json illisible, puis erreur du réseau à la relance : texte gardé ──
{
  const st = stockage(); st.setItem(CLES.cleIA, 'sk-or-v1-essai');
  const { f } = fausseIA(['Hmm.\nACTION poserFleur {texte', new Error('coupé')]);
  const j = journal();
  const c = demarrerCerveau({ stockage: st, fetch: f });
  emettre('flora:dire', { texte: 'Pose' });
  await c.attendre();
  assert.deepEqual(j.de('flora:message').map(m => m.texte), ['Hmm.']);
  assert.equal(j.de('flora:proposition').length, 0);
  c.arreter(); j.arreter();
}

// ── erreur de l'IA : état erreur, message clair ──
{
  const st = stockage(); st.setItem(CLES.cleIA, 'sk-or-v1-essai');
  const { f } = fausseIA([{ statut: 404 }]);
  const j = journal();
  const c = demarrerCerveau({ stockage: st, fetch: f });
  emettre('flora:dire', { texte: 'Allô' });
  await c.attendre();
  assert.equal(c.etat(), 'erreur');
  assert.match(j.de('flora:message')[0].texte, /ne garantit de ne rien garder/);
  c.arreter(); j.arreter();
}

// ── le butinage : posée sur une spica, puis sur un lieu ; souvenir raconté ──
{
  const st = stockage(); st.setItem(CLES.cleIA, 'sk-or-v1-essai');
  const { f, appels } = fausseIA([
    'J\'en retiens les courges.\nACTION poserFleur {"texte": "Des courges le long du mur."}',
    'Je me souviens de ce lac.\nACTION poserFleur {"texte": "Je me souviens du lac, l\'été de mes dix ans.", "t": "1982"}',
  ]);
  const j = journal();
  const c = demarrerCerveau({ stockage: st, fetch: f });
  emettre('flora:posee', { cible: { type: 'spica', id: 's2' } });
  await c.attendre();
  assert.match(appels[0].corps.messages.at(-1).content, /Planter des courges le long du mur/);
  let [p] = j.de('flora:proposition');
  assert.equal(p.args.pres, 's2', 'la fleur se pose juste au-dessus de la spica');
  emettre('flora:posee', { cible: { type: 'lieu', t: Date.UTC(2020, 5, 1), x: 0 } });
  assert.match(j.de('flora:message').at(-1).texte, /Qu'est-ce qu'on y fait naître/);
  emettre('flora:levee', {});
  emettre('flora:dire', { texte: 'Je me rappelle le lac quand j\'avais dix ans, en 1982' });
  await c.attendre();
  p = j.de('flora:proposition')[1];
  assert.equal(new Date(p.args.t).getFullYear(), 1982);
  assert.equal(p.args.pres, undefined);
  c.arreter(); j.arreter();
}

// ── action sans réponse de l'espace : abandonnée après le délai ──
{
  const st = stockage(); st.setItem(CLES.cleIA, 'sk-or-v1-essai');
  const { f } = fausseIA(['ACTION disperser {}']);
  const c = demarrerCerveau({ stockage: st, fetch: f, delaiFait: 20 });
  const j = journal();
  emettre('flora:dire', { texte: 'Range' });
  await c.attendre();
  emettre('flora:reponse', { id: j.de('flora:proposition')[0].id, choix: 'accepte' });
  assert.equal(c.etat(), 'agit');
  await pause(40);
  assert.equal(c.etat(), 'repos');
  c.arreter(); j.arreter();
}

// ── la mémoire bornée : le début résumé ──
{
  const st = stockage(); st.setItem(CLES.cleIA, 'sk-or-v1-essai');
  const { f } = fausseIA(Array.from({ length: 20 }, (_, i) => `Réponse ${i}`));
  const c = demarrerCerveau({ stockage: st, fetch: f });
  for (let i = 0; i < 20; i++) emettre('flora:dire', { texte: `Message ${i}` });
  await c.attendre();
  const m = c.memoire();
  assert.equal(m.tours.length, 24);
  assert.match(m.resume, /Personne : Message 0/);
  c.arreter();
}

// ── les extraits : partent une fois avec la question suivante, puis restent dans la mémoire ──
{
  const st = stockage(); st.setItem(CLES.cleIA, 'sk-or-v1-essai');
  st.setItem(CLES.extraits, JSON.stringify([{ id: 'x1', texte: 'Un passage inventé sur les haies.', quand: Date.now() }]));
  const { f, appels } = fausseIA(['Le dernier mot est « haies ».', 'Oui.']);
  const j = journal();
  const c = demarrerCerveau({ stockage: st, fetch: f });
  emettre('flora:dire', { texte: 'Quel est le dernier mot de l\'extrait ?' });
  await c.attendre();
  assert.match(appels[0].corps.messages.at(-1).content, /passage inventé sur les haies/);
  assert.deepEqual(JSON.parse(st.getItem(CLES.extraits)), [], 'parti : retiré de la liste');
  assert.deepEqual(j.de('flora:extraits-partis')[0].ids, ['x1']);
  emettre('flora:dire', { texte: 'Et ensuite ?' });
  await c.attendre();
  const dernier = appels[1].corps.messages.at(-1).content;
  assert.doesNotMatch(dernier, /haies/, 'pas rejoint au tour suivant');
  assert.ok(appels[1].corps.messages.some(m => m.role === 'user' && /haies/.test(m.content)), 'mais gardé dans la mémoire');
  c.arreter(); j.arreter();
}

// ── les lectures (10 déc.) : Flora cherche et lit elle-même dans la carte, puis propose ──
{
  const st = stockage(); st.setItem(CLES.cleIA, 'sk-or-v1-essai');
  const cherches = [];
  scene.chercher = mots => { cherches.push(mots); return /courge/i.test(mots) ? [{ ...SPICAE.s2, ou: 'écrit', extrait: 'Planter des courges le long du mur.' }] : []; };
  scene.lire = async id => SPICAE[id] ? { ...SPICAE[id], texte: id === 's2' ? 'Planter des courges le long du mur, au sud, en mai.' : '' } : null;
  const { f, appels } = fausseIA([
    'Je regarde.\nACTION chercher {"mots": "courges"}',
    'J\'ai trouvé « Idée de jardin » (2024-01-09). J\'y vais ?\nACTION voler {"id": "s2"}',
  ]);
  const j = journal();
  const c = demarrerCerveau({ stockage: st, fetch: f });
  emettre('flora:dire', { texte: 'Où est mon idée de courges ?' });
  await c.attendre();
  assert.equal(appels.length, 2, 'la recherche, puis la réponse');
  assert.deepEqual(cherches, ['courges']);
  const m2 = appels[1].corps.messages;
  assert.equal(m2.at(-2).role, 'assistant'); assert.match(m2.at(-2).content, /ACTION chercher/);
  assert.equal(m2.at(-1).role, 'user'); assert.match(m2.at(-1).content, /\(Florilège\) chercher « courges » : 1 carte/);
  assert.match(m2.at(-1).content, /s2 \| ecrit \| 2024-01-09/);
  assert.match(m2.at(-1).content, /le long du mur/);
  assert.ok(j.de('flora:message').some(x => x.de === 'note' && /Je cherche « courges » dans ta carte : 1 trouvée/.test(x.texte)), 'la note dans le fil');
  assert.equal(j.de('flora:message').filter(x => x.de === 'flora').length, 1, 'un seul message de Flora : sa réponse');
  assert.match(j.de('flora:message').find(x => x.de === 'flora').texte, /Idée de jardin/);
  const [p] = j.de('flora:proposition');
  assert.equal(p.action, 'voler'); assert.equal(p.args.id, 's2'); assert.match(p.resume, /Aller voir « Idée de jardin »/);
  assert.equal(j.de('flora:executer').length, 0, 'chercher ne demande pas d\'accord, voler si');
  // la mémoire garde la recherche, en court
  const tours = JSON.parse(st.getItem(CLES.conversation)).tours;
  assert.ok(tours.some(t => t.role === 'user' && /chercher « courges » : s2 « Idée de jardin » \(2024-01-09\)/.test(t.content)));
  assert.equal(tours.at(-1).role, 'assistant'); assert.match(tours.at(-1).content, /ACTION voler/);
  // lire : le texte entier arrive à l'IA
  appels.length = 0;
  const ia2 = ['ACTION lire {"id": "s2"}', 'Tu voulais les planter au sud, en mai.'];
  const { f: f2, appels: appels2 } = fausseIA(ia2);
  c.arreter();
  const c2 = demarrerCerveau({ stockage: st, fetch: f2 });
  emettre('flora:dire', { texte: 'Qu\'est-ce que j\'avais écrit exactement ?' });
  await c2.attendre();
  assert.equal(appels2.length, 2);
  assert.match(appels2[1].corps.messages.at(-1).content, /lire : s2 .*\nVerso de la personne : Planter des courges\.\nTexte :\nPlanter des courges le long du mur, au sud, en mai\./s);
  assert.ok(j.de('flora:message').some(x => x.de === 'note' && /Je lis « Idée de jardin »/.test(x.texte)));
  c2.arreter();
  // trois lectures au plus : la quatrième est abandonnée, la réponse est dite
  const { f: f3, appels: appels3 } = fausseIA(['ACTION chercher {"mots": "a"}', 'ACTION chercher {"mots": "b"}', 'ACTION chercher {"mots": "c"}', 'ACTION chercher {"mots": "d"}']);
  const c3 = demarrerCerveau({ stockage: st, fetch: f3 });
  const avant = j.de('flora:message').length;
  emettre('flora:dire', { texte: 'Cherche encore' });
  await c3.attendre();
  assert.equal(appels3.length, 4, 'la demande, puis trois relances');
  assert.ok(j.de('flora:message').slice(avant).some(x => x.de === 'flora' && /pas trouvé/.test(x.texte)));
  assert.equal(c3.etat(), 'repos');
  c3.arreter();
  // lire un identifiant inconnu : l'erreur est redite une fois à l'IA
  const { f: f4, appels: appels4 } = fausseIA(['ACTION lire {"id": "zz"}', 'Je ne la trouve pas.']);
  const c4 = demarrerCerveau({ stockage: st, fetch: f4 });
  emettre('flora:dire', { texte: 'Lis la carte zz' });
  await c4.attendre();
  assert.equal(appels4.length, 2);
  assert.match(appels4[1].corps.messages.at(-1).content, /lire : l'identifiant « zz » n'existe pas/);
  c4.arreter();
  // ailleurs : hors des conversations, le même moment et le même sens
  const demandesAilleurs = [];
  scene.ailleurs = async id => { demandesAilleurs.push(id); return SPICAE[id] ? { carte: { ...SPICAE[id] }, parLeSens: false,
    moment: [{ id: 'p7', type: 'photo', t: SPICAE[id].t + 3600e3, titre: 'IMG_0412.jpg', verso: '' }],
    sens: [{ id: 'v9', type: 'vidéo TikTok', t: SPICAE[id].t - 90 * 864e5, titre: 'Tailler les courges', verso: 'à essayer' }] } : null; };
  const { f: f5, appels: appels5 } = fausseIA(['ACTION ailleurs {"id": "s2"}', 'Le même jour, une photo ; et une vidéo sur la taille des courges.']);
  const c5 = demarrerCerveau({ stockage: st, fetch: f5 });
  emettre('flora:dire', { texte: 'Qu\'est-ce que je faisais à ce moment-là ?' });
  await c5.attendre();
  assert.deepEqual(demandesAilleurs, ['s2']);
  assert.equal(appels5.length, 2);
  const vu5 = appels5[1].corps.messages.at(-1).content;
  assert.match(vu5, /\(Florilège\) ailleurs s2 \(« Idée de jardin », 2024-01-09/);
  assert.match(vu5, /Du même moment \(trois jours autour\) :\n- p7 \| photo \| 2024-01-09/);
  assert.match(vu5, /Du même sens, par les mots \(le sens n'est pas disponible\) :\n- v9 \| vidéo TikTok \| 2023-10-11 [0-9:]+ \| Tailler les courges \| verso : à essayer/);
  assert.ok(j.de('flora:message').some(x => x.de === 'note' && /Je regarde autour de « Idée de jardin » : 1 du même moment, 1 du même sens/.test(x.texte)));
  const tours5 = JSON.parse(st.getItem(CLES.conversation)).tours;
  assert.ok(tours5.some(t => /ailleurs s2 : moment p7 ; sens v9\./.test(t.content)), 'la mémoire, en court');
  c5.arreter();
  // echos : les apparitions d'une idée, de la plus ancienne à la plus récente
  const demandesEchos = [];
  scene.echos = async a => { demandesEchos.push(a); return { carte: a.id ? { ...SPICAE[a.id] } : null, texte: a.texte || '', parLeSens: true,
    echos: [{ id: 'c4', type: 'conversation', t: Date.UTC(2023, 2, 3), titre: 'Le mur du sud', verso: '' }, { id: 'n8', type: 'note', t: Date.UTC(2024, 5, 1), titre: 'Courges, bilan', verso: '' }] }; };
  const { f: f6, appels: appels6 } = fausseIA(['ACTION echos {"id": "s2"}', 'Tu en parlais déjà le 3 mars 2023.\nACTION montrer {"ids": ["s2"]}']);
  const c6 = demarrerCerveau({ stockage: st, fetch: f6 });
  emettre('flora:dire', { texte: 'Depuis quand je pense à ça ?' });
  await c6.attendre();
  assert.deepEqual(demandesEchos, [{ id: 's2' }]);
  const vu6 = appels6[1].corps.messages.at(-1).content;
  assert.match(vu6, /\(Florilège\) echos de s2 \(« Idée de jardin », 2024-01-09[^)]*\), par le sens : 2 apparitions ailleurs, de la plus ancienne à la plus récente/);
  assert.match(vu6, /- c4 \| conversation \| 2023-03-03 [0-9:]+ \| Le mur du sud\n- n8 \| note \| 2024-06-01/);
  assert.ok(j.de('flora:message').some(x => x.de === 'note' && /Je suis l'idée de « Idée de jardin » : 2 apparitions ailleurs/.test(x.texte)));
  c6.arreter();
  // guide : Flora relit son propre guide (sans l'espace aussi : la bulle seule)
  const demandesGuide = [];
  const lireGuide = async mots => { demandesGuide.push(mots); return { pourIA: `guide « ${mots} » :\n### Plier le temps à la main\nDeux doigts…`, memoire: `guide « ${mots} » : Plier le temps à la main.`, note: 'Je relis mon guide : « Plier le temps à la main ».' }; };
  for (const avecScene of [true, false]) {
    if (!avecScene) enregistrerScene(null);
    const { f: f7, appels: appels7 } = fausseIA(['ACTION guide {"mots": "plier"}', 'Pose deux doigts sur deux moments, attends la vibration, puis rapproche-les.']);
    const c7 = demarrerCerveau({ stockage: st, fetch: f7, lireGuide });
    emettre('flora:dire', { texte: 'Comment je plie le temps ?' });
    await c7.attendre();
    assert.equal(appels7.length, 2, 'la demande, puis la réponse après lecture');
    assert.match(appels7[1].corps.messages.at(-1).content, /^\(Florilège\) guide « plier » :\n### Plier le temps à la main/);
    assert.match(appels7[0].corps.messages[0].content, /ACTION guide \{"mots": "…"\} → ton mode d'emploi/);
    assert.ok(j.de('flora:message').some(x => x.de === 'flora' && /rapproche-les/.test(x.texte)));
    c7.arreter();
  }
  assert.deepEqual(demandesGuide, ['plier', 'plier']);
  enregistrerScene(scene);
  assert.deepEqual(verifier('guide', {}, null), { action: 'guide', args: { mots: '' }, resume: 'Relire le guide', lecture: true });
  // echos d'un texte, sans carte
  assert.deepEqual(verifier('echos', { texte: 'les courges' }, scene), { action: 'echos', args: { texte: 'les courges' }, resume: 'Suivre l\'idée « les courges »', lecture: true });
  assert.match(verifier('echos', { id: 'zz' }, scene).erreur, /« zz » n'existe pas/);
  j.arreter();
  assert.match(appels5[0].corps.messages[0].content, /ACTION ailleurs \{"id": "…"\} → hors des conversations/);
  // les consignes disent les lectures et les actions
  assert.match(appels[0]?.corps?.messages?.[0]?.content || appels2[0].corps.messages[0].content, /ACTION chercher \{"mots": "…"\}/);
  assert.match(appels2[0].corps.messages[0].content, /ACTION rassembler \{"ids": \["…", "…"\]\} → faire venir des cartes/);
}


// ── supprimer une carte (22 déc.) : l'action effacer nomme ce qu'elle jettera ──
{
  const { verifier } = await import('../../docs/app/flora-cerveau-actions.js');
  const cartes = { n1: { type: 'note', t: new Date(2026, 11, 3, 9).getTime(), titre: 'Courges inventées' }, n2: { type: 'photo', t: new Date(2026, 10, 1, 9).getTime(), titre: 'Zinnias' } };
  const scene = { spica: id => cartes[id] || null };
  assert.deepEqual(verifier('effacer', { ids: ['n1'] }, scene), { action: 'effacer', args: { ids: ['n1'] }, resume: 'Mettre à la corbeille « Courges inventées » (note, 2026-12-03)' });
  assert.equal(verifier('effacer', { ids: ['n1', 'n2', 'n1', 'zz'] }, scene).resume, 'Mettre ces 2 cartes à la corbeille : « Courges inventées » (note, 2026-12-03), « Zinnias » (photo, 2026-11-01)');
  assert.match(verifier('effacer', { id: 'zz' }, scene).erreur, /aucun de ces identifiants/);
  assert.match(verifier('effacer', { ids: Array.from({ length: 21 }, (_, k) => 'x' + k) }, { spica: () => cartes.n1 }).erreur, /20 cartes au plus/);
}

// ── ce que le harnais répare après une petite IA (25 déc.) ──
{
  const { completer, nommeesDans, accorder, aDefaut, offreGeste } = await import('../../docs/app/flora-cerveau.js');
  const { verifier, enchainer } = await import('../../docs/app/flora-cerveau-actions.js?v=20261225-1');
  const t = new Date(2026, 11, 3, 9).getTime(), cartes = { n1: { id: 'n1', type: 'note', t, titre: 'Courges inventées au sud' }, n2: { id: 'n2', type: 'photo', t, titre: 'Zinnias' }, n3: { id: 'n3', type: 'note', t, titre: 'Le pain du matin' } };
  const scene = { spica: id => cartes[id] || null }, toutes = Object.values(cartes), quand = new Date(2026, 11, 10).getTime();
  // les cartes nommées : par le titre, ou par l'identifiant
  assert.deepEqual(nommeesDans('Je vois « Courges inventées au sud » et n3.', toutes).map(c => c.id), ['n1', 'n3']);
  // le geste offert sans sa ligne ACTION
  assert.ok(offreGeste('C\'est « Zinnias ». Je t\'y emmène ?')); assert.ok(!offreGeste('Laquelle je te montre ?'));
  assert.deepEqual(completer('C\'est « Zinnias ». Je t\'y emmène ?', toutes, scene, quand).args, { id: 'n2' });
  assert.deepEqual(completer('Il y a « Zinnias » et « Le pain du matin ». Je les fais venir ?', toutes, scene, quand).args, { ids: ['n2', 'n3'] });
  assert.equal(completer('Je t\'emmène en mai 2024 ?', toutes, scene, quand).action, 'cadrer');
  assert.equal(completer('Je mets « Zinnias » à la corbeille ?', toutes, scene, quand), null, 'jamais effacer à la place de l\'IA');
  // le geste qui ne répond pas à la demande
  const v = (a, x) => { const r = verifier(a, x, scene, { maintenant: quand }); assert.ok(!r.erreur, r.erreur); return r; };
  const guide = { gestes: [], lectures: ['guide'] }, entourer = { gestes: ['montrer'], lectures: ['chercher'] };
  const relie = v('relier', { ids: ['n1', 'n2'] }), vole = v('voler', { id: 'n1' });
  assert.equal(accorder(relie, { dit: 'Comment je fais pour lier deux cartes ?', page: guide, scene }), null);
  assert.equal(accorder(relie, { dit: 'Lie ces deux cartes', page: { gestes: ['relier'], lectures: [] }, scene }), relie);
  assert.deepEqual(accorder(vole, { dit: 'Lesquelles parlent de jardin, à l\'écran ?', page: entourer, aLecran: ['n1', 'n2'], scene, maintenant: quand }).args, { ids: ['n1', 'n2'] });
  const trois = enchainer([v('poserFleur', { texte: 'Arroser.' }), v('poserFleur', { texte: 'Réponds avec cela ; ne cherche de nouveau que si la réponse n\'y est pas.' }), v('poserFleur', { texte: 'Biner.' })]);
  assert.equal(accorder(trois, { dit: 'Fais-moi une fleur avec ces conseils', scene, maintenant: quand }).args.texte, 'Arroser.\nBiner.', 'une seule fleur, sans les mots de Florilège');
  assert.equal(accorder(trois, { dit: 'Fais-moi des fleurs avec ces conseils', scene, maintenant: quand }).args.etapes.length, 2);
  assert.equal(accorder(v('poserFleur', { texte: 'Juin 2024' }), { dit: 'Emmène-moi en juin 2024', voulue: { gestes: ['cadrer'], lectures: [] } }), null, 'carte fermée : rien d\'écrit à la place');
  // rien d'utilisable : ce qui a été trouvé, ou le geste évident de la page
  assert.equal(aDefaut([], [], { page: { gestes: ['disperser'] }, scene, maintenant: quand }).action.action, 'disperser');
  assert.match(aDefaut([cartes.n1], [{ mots: 'courges', n: 1 }], { scene, maintenant: quand }).texte, /Courges inventées au sud/);
}

// ── l'aiguillage, la fiche du guide, le geste que rien n'appelait (avec le modèle du téléphone) ──
{
  const { readFileSync } = await import('node:fs');
  const lu = f => readFileSync(new URL('../../docs/app/' + f, import.meta.url), 'utf8');
  const wiki = await import('../../docs/app/flora-wiki.js'), guide = await import('../../docs/app/guide.js?v=20261225-2');
  const pages = wiki.lirePages(lu('flora-wiki.md')), G = guide.assembler(lu('guide.md'), lu('manuel.md'));
  const cartes = { c1: { id: 'c1', type: 'conversation', t: new Date(2026, 4, 2).getTime(), titre: 'La cuisson des châtaignes', texte: 'Vingt minutes à 200 degrés.' }, v1: { id: 'v1', type: 'vidéo TikTok', t: new Date(2026, 4, 3).getTime(), titre: 'Châtaignes sur le feu' } };
  const jouer = async (dit, reponses, { page = '1', fiche = '0', carte = '1', autres = '', avecCarte = true } = {}) => {
    const st = stockage(), demandes = [], rep = [...reponses];
    enregistrerScene(avecCarte ? { regard: () => ({ n: 2, visibles: [], fixee: null }), chercher: q => /chataigne|cuisson/.test(q.normalize('NFD').replace(/[\u0300-\u036f]/g, '')) ? [cartes.v1, cartes.c1] : [], spica: id => cartes[id] || null, lire: async id => cartes[id] } : null);
    const c = demarrerCerveau({ stockage: st, lirePages: async () => pages, guideEntier: async () => G, fabriquerPrise: () => ({ nom: 'essai', local: true, envoyer: async ms => { const q = ms.map(m => m.content).join('\n'); demandes.push(q); return /^Une personne parle/.test(q) ? String(page) : /^Voici les fiches/.test(q) ? String(fiche) : /^Voici des cartes de la vie/.test(q) ? String(carte) : /^Quelqu'un cherche/.test(q) ? autres : rep.shift() ?? 'Bien.'; } }) }), j = journal();
    emettre('flora:dire', { texte: dit }); await c.attendre();
    const r = { demandes, messages: j.de('flora:message').filter(m => !m.systeme), propositions: j.de('flora:proposition'), trace: JSON.parse(st.getItem('florilege-flora-trace') || 'null') };
    c.arreter(); j.arreter(); enregistrerScene(null);
    return r;
  };
  const numero = (q, texte) => Number(q.split('\n').find(l => l.includes(texte)).match(/^\d+/)[0]);
  const question = wiki.aiguillage(pages).question('…');
  // rien dans les mots ne dit quoi : la petite IA donne un chiffre, et la page s'ouvre
  let r = await jouer('Ça me pèse, tout ce fouillis de photos', ['On les trie ?\nACTION ranger {"sorte": "photo"}'], { page: numero(question, 'trier ses notes') });
  assert.match(r.demandes[0], /Réponds seulement par le numéro/); assert.equal(r.trace.aiguille, 'Ranger ce qu\'elle a posé'); assert.equal(r.propositions[0].action, 'ranger');
  // les mots suffisent : une demande de moins
  r = await jouer('Range mes photos de la semaine et trie mes notes', ['On les trie ?\nACTION ranger {"sorte": "photo"}']);
  assert.equal(r.demandes.length, 0, 'deux ordres clairs : la voie courte, sans l\'IA'); assert.equal(r.propositions[0].action, 'enchainer'); assert.deepEqual(r.propositions[0].args.etapes.map(e => e.args.sorte ?? e.args.sortes?.[0]), ['photo', 'note']);
  // « comment je… » : la fiche, telle quelle, sans que l'IA la redise
  const fiche = G.fiches.find(f => f.titre === 'La sauvegarde'), qg = guide.aiguillage(G).question('…');
  r = await jouer('Comment je fais une sauvegarde ?', [], { fiche: numero(qg, '. La sauvegarde') });
  assert.equal(r.messages.at(-1).texte, fiche.texte); assert.equal(r.propositions.length, 0);
  // une fiche que rien dans ses mots ne rappelle n'est pas crue
  r = await jouer('Comment je change la couleur du ciel ?', ['Je ne peux pas changer cette couleur.'], { fiche: numero(qg, '. La sauvegarde') });
  assert.match(r.messages.at(-1).texte, /ne peux pas/);
  // la réponse est dans la carte : elle est lue d'avance, la conversation avant la vidéo
  r = await jouer('C\'est quoi déjà la cuisson des châtaignes que ChatGPT m\'avait donnée ?', ['Vingt minutes à 200 degrés.']);
  assert.match(r.demandes.find(q => /^Voici des textes/.test(q)) || '', /^Voici des textes[\s\S]*Vingt minutes[\s\S]*NON\.\n\nRéponse :$/); assert.match(r.messages.at(-1).texte, /^Vingt minutes[\s\S]*C'est dans « /); assert.equal(r.propositions[0].action, 'voler');
  // elle n'y est pas : Flora le dit, et montre la carte
  r = await jouer('C\'est quoi déjà la cuisson des châtaignes que ChatGPT m\'avait donnée ?', ['NON']);
  assert.match(r.messages.at(-1).texte, /^(?:Dans « |Je ne trouve pas la réponse dans ta carte\. Le plus proche : « La cuisson)/); assert.equal(r.propositions[0].action, 'voler');
  // une petite IA qui répond dans une autre écriture n'a rien dit
  r = await jouer('Je suis vidée ce soir.', ['読みました。ノートに書かれている通りです。', 'Grosse journée.']);
  assert.doesNotMatch(r.messages.at(-1).texte, /読/);
  // un geste que rien n'appelait tombe, avec la phrase qui l'annonçait
  r = await jouer('Je suis vidée ce soir.', ['Grosse journée. Je t\'emmène au présent ?\nACTION allerAuPresent {}']);
  assert.equal(r.propositions.length, 0); assert.equal(r.messages.at(-1).texte, 'Grosse journée.');
  // un souvenir : à son époque, avec ses mots, même si l'IA propose autre chose
  r = await jouer('En 1996 on vivait au-dessus d\'une boulangerie.', ['ACTION cadrer {"periode": "1996"}']);
  assert.equal(r.propositions[0].action, 'poserFleur'); assert.equal(new Date(r.propositions[0].args.t).getFullYear(), 1996);
  // la commande recopiée dans la fleur : écrire est demandé à part, avec le texte seul
  r = await jouer('Résume la cuisson des châtaignes dans une fleur', ['ACTION lire {"id": "c1"}', 'ACTION poserFleur {"texte": "Résume la cuisson des châtaignes dans une fleur"}', '- Fendre.\n- Vingt minutes à 200 degrés.']);
  assert.match(r.demandes.at(-1), /^Texte :[\s\S]*Écris seulement/); assert.equal(r.propositions[0].args.texte, 'Fendre.\nVingt minutes à 200 degrés.');
  // sans texte à lire : reprise une fois
  r = await jouer('Garde les étapes de la recette dans une fleur', ['ACTION poserFleur {"texte": "Garde les étapes de la recette dans une fleur"}', 'ACTION poserFleur {"texte": "Fendre. Rôtir. Peler."}']);
  assert.equal(r.propositions[0].args.texte, 'Fendre. Rôtir. Peler.');
  const { recopie } = await import('../../docs/app/flora-cerveau.js');
  assert.ok(recopie('Je garde les conseils de la conversation en liste.', 'Garde les conseils en liste')); assert.ok(!recopie('Je prends le train à huit heures demain.', 'Note : je prends le train à huit heures demain'));
  // la page sert à un geste, l'IA parle d'autre chose : le geste de la page, avec ce qui a été trouvé
  r = await jouer('Amène-moi tout ce qui parle de châtaignes', ['J\'ai regardé.', 'J\'ai regardé.']);
  assert.equal(r.propositions[0].action, 'rassembler'); assert.deepEqual([...r.propositions[0].args.ids].sort(), ['c1', 'v1']);
  // rien n'est venu qu'un geste qui n'existe pas : la demande est redite seule
  r = await jouer('Rédige une consigne pour une autre IA : m\'aider à planter un figuier', ['ACTION écrire {"texte": "Rédige une consigne"}', 'Aide-moi à planter un figuier en pot.', 'Aide-moi à planter un figuier en pot.']);
  assert.equal(r.messages.at(-1).texte, 'Aide-moi à planter un figuier en pot.'); assert.equal(r.propositions.length, 0);
  assert.ok(recopie('Trois faits importants.', 'Plante les trois faits importants, un par ligne')); assert.ok(!recopie('Deux points à revoir', 'Note : deux points à revoir'));
  // « l'arrivée de… » : la plus ancienne d'abord ; « la dernière fois » : la plus récente ; sinon, l'ordre trouvé
  const { preferer } = await import('../../docs/app/flora-cerveau.js'), l3 = [{ id: 'b', t: 2 }, { id: 'c', t: 3 }, { id: 'a', t: 1 }], ordre = d => preferer(l3, d).map(c => c.id).join('');
  assert.equal(ordre('C\'était quand, l\'arrivée du chat ?'), 'abc'); assert.equal(ordre('La dernière fois que j\'ai vu le chat'), 'cba'); assert.equal(ordre('Où est le chat ?'), 'bca');
  // « ajoute aussi… » poursuit le geste d'avant, sans aiguillage
  assert.ok(wiki.poursuit('Ajoute aussi ma note de ce matin')); assert.ok(!wiki.poursuit('Range mes notes'));
}

// ── on parle d'elle : l'oreille, la question à toucher, et le doute (flora-oreille.js) ──
{
  const wiki = await import('../../docs/app/flora-wiki.js'), { EN_MOTS } = await import('../../docs/app/flora-pouvoirs.js?v=1');
  const pages = wiki.lirePages((await import('node:fs')).readFileSync(new URL('../../docs/app/flora-wiki.md', import.meta.url), 'utf8'));
  const converser = async (dits, { local = true, rep = () => 'Bien.' } = {}) => {
    const st = stockage(), demandes = [], textes = [];
    enregistrerScene({ regard: () => ({ n: 2, visibles: [], fixee: null }), chercher: () => [], spica: () => null, lire: async () => null });
    const c = demarrerCerveau({ stockage: st, lirePages: async () => pages, guideEntier: async () => null, fabriquerPrise: () => ({ nom: 'essai', local, envoyer: async ms => { demandes.push(ms.map(m => m.content).join('\n')); return rep(ms); } }) }), j = journal();
    for (const d of dits) { const n = demandes.length; emettre('flora:dire', { texte: d }); await c.attendre(); const m = j.de('flora:message').filter(x => !x.systeme).at(-1); textes.push({ texte: m.texte, reponses: m.reponses || [], appels: demandes.length - n, demande: demandes.at(-1) || '' }); }
    c.arreter(); j.arreter(); enregistrerScene(null);
    return { textes, memoire: JSON.parse(st.getItem('florilege-flora-memoire-v1') || '{}') };
  };
  // aucune règle ne connaît cette tournure : l'oreille, sans un seul appel à la petite IA
  let r = await converser(['si mon cell tombe dans l\'eau, tu perds-tu toute ma vie']);
  assert.match(r.textes[0].texte, /Sauvegarde/); assert.equal(r.textes[0].appels, 0);
  // elle hésite : elle demande, avec des réponses à toucher ; touchée, elle répond et retient la phrase
  const P = await import('../../docs/app/flora-parler.js?v=1'), O = await import('../../docs/app/flora-oreille.js?v=1'); await O.charger();
  const entend = d => P.comprendre(d, {}) ? null : P.parOreille(d), hesite = ['tu fais quoi avec ça toi', 'toi pis tes affaires de machine, ça se passe comment', 'dis-moi donc, c\'est quoi ton histoire à toi avec mes choses'].find(d => entend(d)?.sur === 'oui' && entend(d).sens.quoi === 'preciser');
  assert.ok(hesite, 'une phrase où elle hésite');
  r = await converser([hesite]); const b = r.textes[0].reponses;
  assert.match(r.textes[0].texte, /Tu me demandes :$/); assert.ok(b.length >= 2 && b.every(x => Object.values(EN_MOTS).some(m => m.toLowerCase() === x.toLowerCase())), b.join());
  r = await converser([hesite, b[1], hesite]);
  assert.doesNotMatch(r.textes[1].texte, /Tu me demandes/); assert.equal(r.memoire.tournures[0].dit, hesite); assert.doesNotMatch(r.textes[2].texte, /Tu me demandes/, 'la deuxième fois, elle sait');
  // en ligne : l'IA parle, avec de quoi parler d'elle sous les yeux, même dans le doute
  const doute = ['combien de temps ça prend ton affaire', 'les affaires de même, ça finit-tu par finir', 'c\'est long ces patentes-là'].find(d => entend(d)?.sur === 'peut-être'); assert.ok(doute, 'une phrase douteuse');
  r = await converser([doute], { local: false }); assert.match(r.textes[0].demande, /Il se peut qu'on te parle de toi/);
  // en ligne aussi, « de quoi es-tu capable ? » reçoit la liste complète, sans l'IA, qui n'en garde que le début en mémoire ; « 3b » l'ouvre
  r = await converser(['Qu\'est-ce que tu es capable de faire ?', '3b', 'et quoi d\'autre ?', 'Il fait beau'], { local: false });
  assert.deepEqual(r.textes.map(x => x.appels), [0, 0, 0, 1]); assert.match(r.textes[0].texte, /^Voici tout ce que je sais faire/); assert.match(r.textes[0].texte, /C'est tout/); assert.match(r.textes[1].texte, /^\*\*3b\.\*\*/); assert.match(r.textes[2].texte, /^C'est tout/);
  assert.doesNotMatch(r.textes[3].demande, /\*\*5b/, 'la liste entière ne repart pas à l\'IA'); assert.match(r.textes[3].demande, /a donné la liste complète/);
  // sur le téléphone, dans le doute, elle cherche d'abord dans la carte ; rien : elle demande si on parlait d'elle
  let vaine = '';
  for (vaine of ['c\'est quoi le nom de la patente', 'c\'est quoi le nom de l\'affaire', 'c\'est quoi le nom du bidule en arrière', 'c\'est quoi la marque de la bébelle', 'c\'est quoi le but de la patente', 'c\'est quoi le nom de ton patenteux']) { if (entend(vaine)?.sur !== 'peut-être') continue; r = await converser([vaine, 'je parle de toi']); if (/^Je ne trouve rien/.test(r.textes[0].texte)) break; }
  assert.match(r.textes[0].texte, /^Je ne trouve rien là-dessus dans ta carte\. Si tu me demandais plutôt .+, dis « je parle de toi »\. /);
  assert.doesNotMatch(r.textes[1].texte, /Je ne trouve/); assert.equal(r.textes[1].appels, 0); assert.equal(r.memoire.tournures[0].dit, vaine);
}

// ── en ligne, le sens d'abord, puis les mots ; sur le téléphone, la phrase n'en sort pas (28 déc.) ──
{
  const wiki = await import('../../docs/app/flora-wiki.js'), { readFileSync } = await import('node:fs');
  const lePages = wiki.lirePages(readFileSync(new URL('../../docs/app/flora-wiki.md', import.meta.url), 'utf8'));
  const loin = { id: 'z9', type: 'conversation', t: Date.UTC(2022, 5, 1, 12), titre: 'Une miche', verso: '', extrait: 'elle chante en refroidissant', force: 0.8 };
  const jouer = async (local, { alEchos = async () => ({ parLeSens: true, echos: [loin] }) } = {}) => {
    const demandes = [], vus = [], st = stockage();
    enregistrerScene({ ...scene, spica: id => id === 'z9' ? loin : SPICAE[id] || null, lire: async () => loin, chercher: m => /courges/.test(m) ? [{ ...SPICAE.s2, extrait: 'des courges' }] : [], echos: async a => { demandes.push(a.texte); return alEchos(a); } });
    const c = demarrerCerveau({ stockage: st, lirePages: () => wiki.assembler(lePages), fabriquerPrise: () => ({ nom: 'x', local, envoyer: async ms => { vus.push(ms.at(-1).content); return 'Voilà.'; } }) });
    emettre('flora:dire', { texte: 'Retrouve la conversation sur les courges' });
    await c.attendre(); c.arreter(); enregistrerScene(null);
    return { demandes, vus };
  };
  const enLigne = await jouer(false);
  assert.equal(enLigne.demandes.length, 1);
  assert.match(enLigne.vus[0], /chercher « [^\n]*\n- z9 \|[^\n]*\n- s2 \|/, 'le sens avant les mots');
  assert.match(enLigne.vus[0], /elle chante en refroidissant/);
  assert.match(enLigne.vus[0], /D'abord celles du même sens/);
  assert.deepEqual((await jouer(true)).demandes, [], 'sur le téléphone, rien ne sort');
  const sans = await jouer(false, { alEchos: async () => ({ parLeSens: false, echos: [] }) });
  assert.match(sans.vus[0], /des courges/); assert.doesNotMatch(sans.vus[0], /même sens/);
}
// ── « combien » : un compte exact, sans l'IA ; et l'IA n'en fait jamais un rangement (Perig, 29 déc.) ──
{
  const demandes = [];
  const jouer = async (dits, reponses, local = false) => {
    let appels = 0; const j = journal();
    enregistrerScene({ ...scene, periode: async a => { demandes.push(a); return { n: 47, reliees: 4, parSorte: { photo: 20, 'vidéo TikTok': 27 }, parMois: {}, cartes: [] }; } });
    const c = demarrerCerveau({ stockage: stockage(), fabriquerPrise: () => ({ nom: 'x', local, envoyer: async () => { appels++; return reponses.shift() || 'Voilà.'; } }) });
    for (const d of dits) { emettre('flora:dire', { texte: d }); await c.attendre(); }
    c.arreter(); j.arreter(); enregistrerScene(null);
    return { appels, propositions: j.de('flora:proposition').map(p => p.action), dit: j.de('flora:message').filter(m => m.de === 'flora').at(-1)?.texte };
  };
  for (const local of [false, true]) {
    const r = await jouer(['compte simplement combien il y en a depuis trois jours'], [], local);
    assert.equal(r.appels, 0); assert.deepEqual(r.propositions, []);
    assert.match(r.dit, /^47 cartes, depuis le [^:]+ : 27 vidéos TikTok et 20 photos\. 4 sont déjà reliées\.$/);
    const { debut, fin } = demandes.at(-1);
    assert.ok(fin - debut > 3 * 864e5 - 36e5 && fin - debut < 4 * 864e5 + 36e5 && fin <= Date.now(), 'trois jours entiers, jusqu\'à maintenant');
  }
  // un sujet reste à l'IA, mais elle ne range pas à la place de compter
  const s = await jouer(['combien de cartes parlent du jardin depuis trois jours'], ['Je regarde.\nACTION ranger {"periode": "ces trois derniers jours"}']);
  assert.ok(s.appels >= 1); assert.ok(!s.propositions.includes('ranger'), s.propositions.join());
  // juste après un rangement demandé, « et il y en a combien ? » reprend sa période
  const e = await jouer(['range mes cartes depuis trois jours', 'et il y en a combien ?'], ['ACTION ranger {"periode": "ces trois derniers jours"}']);
  assert.ok(e.propositions.includes('ranger'), e.propositions.join()); assert.match(e.dit, /^47 cartes, depuis le /);
}
console.log('flora-cerveau : tout passe');
