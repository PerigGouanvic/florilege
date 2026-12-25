// node outils/tests/test_flora_wiki.mjs
// Le wiki de Flora : sa forme, ses exemples (ils se lisent vraiment), les pages qui s'ouvrent
// pour une demande, et ce que la personne y change.
process.env.TZ = 'America/Toronto';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const W = await import('../../docs/app/flora-wiki.js');
const { GESTES, LECTURES, EN_COURT, DU_HARNAIS } = await import('../../docs/app/flora-catalogue.js');
const { lireJson } = await import('../../docs/app/flora-cerveau-actions.js');
const { sansLigne, lesGestes, consigne } = await import('../../docs/app/flora-consigne.js');
const { periodeDans } = await import('../../docs/app/flora-periodes.js');
const ICI = new Date(2026, 11, 10, 14, 20).getTime();
const pages = W.lirePages(readFileSync(new URL('../../docs/app/flora-wiki.md', import.meta.url), 'utf8'));

// ── la forme ──
assert.ok(pages.length > 30); assert.equal(new Set(pages.map(p => p.cle)).size, pages.length, 'deux pages du même nom');
const noms = new Set(pages.map(p => p.nom)), geste = { ...GESTES, ...LECTURES };
for (const p of pages) {
  assert.ok(p.quand.length || p.toujours, `« ${p.nom} » ne s'ouvre jamais`);
  assert.ok(p.texte.length > 40 && p.texte.length < 1500, `« ${p.nom} » : ${p.texte.length} caractères`);
  for (const g of p.gestes) assert.ok(GESTES[g], `« ${p.nom} » : le geste ${g} n'existe pas`);
  for (const l of p.lectures) assert.ok(LECTURES[l], `« ${p.nom} » : la lecture ${l} n'existe pas`);
  for (const v of p.voir) assert.ok(noms.has(v), `« ${p.nom} » renvoie à « ${v} », qui n'existe pas`);
  // un exemple est ce que l'IA imite : ses lignes doivent être lisibles, et parler de ses propres gestes
  for (const e of p.exemples) for (const m of e.repond.matchAll(/^ACTION (\S+) (.*)$/gm)) {
    assert.ok(geste[m[1]], `« ${p.nom} », exemple « ${e.dit} » : ${m[1]}`);
    assert.ok(lireJson(m[2]), `« ${p.nom} », exemple « ${e.dit} » : ${m[2]}`);
  }
}
// chaque geste a sa ligne courte, et au moins une page (les gestes de l'entrevue ont leur consigne à eux)
assert.deepEqual(sansLigne().filter(n => n !== 'enchainer'), []);
const dits = new Set(pages.flatMap(p => [...p.gestes, ...p.lectures]));
assert.deepEqual([...Object.keys(EN_COURT), ...Object.keys(LECTURES)].filter(n => !dits.has(n) && n !== 'page'), [], 'sans page');
assert.ok(DU_HARNAIS.has('mission')); assert.ok(!/- (?:voler|chercher)\b/.test(lesGestes({ carte: false })));

// ── la bonne page pour la demande ──
const ouvre = (message, page, plus = {}) => {
  const d = new Set([periodeDans(message, ICI) && 'periode', ...(plus.drapeaux || [])].filter(Boolean));
  const c = W.choisir(pages, { message, ...plus, drapeaux: d, max: 3, budget: 2400 }).map(x => x.page.nom);
  assert.ok(c.includes(page), `« ${message} » ouvre ${c.join(', ')}, pas « ${page} »`);
};
ouvre('Où est ma conversation sur les volets ?', 'Retrouver une carte');
ouvre('Montre-moi l\'automne 2023', 'Aller à une période');
ouvre('Qu\'est-ce que je faisais en mars 2024 ?', 'Raconter une période');
ouvre('Relie ces deux cartes', 'Relier des cartes');
ouvre('Fais-moi un dossier sur le toit', 'Mener une mission');
ouvre('Préviens-moi quand je reparle du toit', 'Guetter pour elle');
ouvre('Combien de fois j\'ai parlé du toit ?', 'Compter');
ouvre('Combien de jours entre le 2 mai et le 9 juin ?', 'Calculer');
ouvre('Ramène-moi où j\'étais', 'Revenir où elle était');
ouvre('Fais venir ces deux-là puis relie-les', 'Plusieurs gestes à la suite');
ouvre('Je suis épuisée ce soir', 'Présence');
ouvre('Merci beaucoup', 'Converser');
ouvre('Comment est-ce que je plie le temps ?', 'Mode d\'emploi');
ouvre('Résume ça', 'La page qu\'elle lit', { drapeaux: ['page'] });
ouvre('la deuxième', 'Une réponse courte', { drapeaux: ['reponse'] });
{ // rien ne convient : des pages de repli, jamais rien ; et un budget tenu
  const c = W.choisir(pages, { message: 'xyzzy', drapeaux: new Set(), max: 3, budget: 2400 }); assert.ok(c.length && c.every(x => x.repli));
  for (const m of ['Où est ma note, puis relie-la et range mes photos de mai', 'Rassemble, efface, relie, plie tout']) assert.ok(consigne({ pages: W.choisir(pages, { message: m, max: 3, budget: 2400 }).map(x => x.page) }).length < 7600, 'le noyau et les pages tiennent dans le téléphone');
}
{ // ce qui est déjà cherché ne se remontre pas en exemple
  const p = pages.find(x => x.nom === 'Retrouver une carte'); assert.match(W.dire(p), /ACTION chercher/); assert.match(W.dire(p, { lu: 'rien' }), /Je ne trouve rien/); assert.doesNotMatch(W.dire(p), /Je ne trouve rien/); assert.doesNotMatch(W.dire(p, { lu: 'trouvé' }), /^ACTION chercher/m); assert.match(W.dire(p, { lu: 'trouvé' }), /ACTION voler/);
}
{ // ce que la personne change : endormir, ajouter, retirer
  const m = new Map(), st = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  const relire = () => W.assembler(pages, W.lireReglages(st));
  W.changerEtat('compter', 'endormie', st); assert.equal(W.eveillee(relire().find(p => p.cle === 'compter')), false);
  assert.ok(!W.choisir(relire(), { message: 'Combien de fois j\'ai parlé du toit ?' }).some(x => x.page.cle === 'compter'), 'endormie : jamais ouverte');
  const p = W.ajouterPage({ nom: 'Le matin', texte: 'Quand elle parle de sa routine, cherche ses notes du matin.' }, st);
  assert.ok(p && W.choisir(relire(), { message: 'où en est ma routine du matin' }).some(x => x.page.nom === 'Le matin'), 'sa page s\'ouvre avec ses mots');
  assert.equal(W.trouver(relire(), 'le matin').nom, 'Le matin'); W.retirerPage(p.cle, st); assert.equal(relire().length, pages.length);
}
console.log(`flora-wiki : tout passe (${pages.length} pages, ${pages.filter(p => !W.eveillee(p)).length} endormies)`);

{ // une réponse toujours la même, écrite dans la page
  const [p] = W.lirePages('## Le four\n- quand : four\n- repond : Le four est à gauche.\n\nIl est à gauche.'); assert.equal(p.repond, 'Le four est à gauche.');
}
