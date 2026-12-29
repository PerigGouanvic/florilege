// « Flora sur elle-même » : reconnaît-elle qu'on lui demande où en est une de ses fonctions, ou de la lancer ?
// Des phrases inventées, écrites sans voir le code : { nom, veut: 'etat' | 'faire' | 'autre', dit }.
//   dite   : Flora répond elle-même, sans l'IA, sur la bonne fonction
//   jointe : l'IA répond, avec l'état de la bonne fonction sous les yeux
//   manquée : l'IA répondrait sans rien savoir (c'était le cas partout, sauf pour les DOI)
// Usage : node outils/soi/mesurer.mjs [--voir] [fichier.json…]   (par défaut, les lots d'ici)
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
if (!globalThis.localStorage) globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const F = await import('../../docs/app/flora-fonctions.js?v=20261229-2'); await import('../../docs/app/flora-fiches.js?v=20261229-5');

export function mesurer(lot) {
  const r = { etat: { n: 0, dite: 0, jointe: 0 }, faire: { n: 0, dite: 0, jointe: 0 }, autre: { n: 0, prise: 0 }, ratees: [] };
  for (const x of lot) {
    const c = F.comprendre(x.dit), s = r[x.veut]; s.n++;
    if (x.veut === 'autre') { if (c?.sur) { s.prise++; r.ratees.push(`prise à tort (${c.nom}, ${c.veut}) : ${x.dit}`); } continue; }
    const bonne = c && (c.nom === x.nom || c.autres?.includes(x.nom));
    // demander où ça en est quand on voulait le faire : l'état, et son bouton
    if (c?.sur && c.nom === x.nom && (c.veut === x.veut || c.veut === 'etat')) s.dite++;
    else if (c?.sur) r.ratees.push(`FAUX (${c.nom}, ${c.veut}) au lieu de ${x.nom}, ${x.veut} : ${x.dit}`);
    else if (bonne) { s.jointe++; r.ratees.push(`jointe (${x.nom}) : ${x.dit}`); }
    else r.ratees.push(`manquée (${x.nom}${c ? `, pris pour ${c.nom}` : ''}) : ${x.dit}`);
  }
  return r;
}
export const lots = () => ['lot-1.json', 'lot-2.json'].map(f => fileURLToPath(new URL(f, import.meta.url))).filter(f => fs.existsSync(f));
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), voir = a.includes('--voir'), l = a.filter(x => !x.startsWith('--'));
  for (const f of l.length ? l : lots()) {
    const { etat: e, faire: g, autre: o, ratees } = mesurer(JSON.parse(fs.readFileSync(f)));
    console.log(`${f.split('/').pop()} : où en est-elle, dites ${e.dite} + jointes ${e.jointe} sur ${e.n} ; fais-le, ${g.dite} + ${g.jointe} sur ${g.n} ; prises à tort ${o.prise} sur ${o.n}`);
    if (voir) console.log(ratees.map(x => '  ' + x).join('\n'));
  }
}
