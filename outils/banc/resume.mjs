// Réunir des sorties du banc : node resume.mjs a.json b.json [--rates] ; ou comparer : --contre=c.json,d.json
import { readFileSync } from 'node:fs';
const args = process.argv.slice(2), lire = l => l.flatMap(f => JSON.parse(readFileSync(f)).res);
const res = lire(args.filter(a => !a.startsWith('--'))), contre = args.find(a => a.startsWith('--contre='));
const part = l => `${l.filter(r => r.ok).length}/${l.length}`;
const pc = l => l.length ? Math.round(100 * l.filter(r => r.ok).length / l.length) + ' %' : '–';
const ms = l => l.reduce((s, r) => s + r.appels.reduce((x, a) => x + (a.ms || 0), 0), 0) / l.length / 1000;
const autre = contre ? lire(contre.slice(9).split(',')) : null;
const ligne = (nom, f) => console.log(nom.padEnd(12), part(res.filter(f)).padStart(7), pc(res.filter(f)).padStart(6), autre ? `  avant ${part(autre.filter(f)).padStart(7)} ${pc(autre.filter(f)).padStart(6)}` : '');
ligne('tout', () => true);
for (const c of ['lot', 'groupe']) for (const x of [...new Set(res.map(r => r[c]))]) ligne(x, r => r[c] === x);
console.log(`appels ${(res.reduce((s, r) => s + r.appels.length, 0) / res.length).toFixed(2)} par demande, ${ms(res).toFixed(1)} s ; jetons au premier appel : ${Math.round(res.reduce((s, r) => s + (r.appels[0]?.jetons || 0), 0) / res.length)}`);
if (args.includes('--rates')) for (const r of res.filter(r => !r.ok)) {
  console.log(`\n✗ ${r.id} (${r.lot}, ${r.graine}) « ${r.dit} »\n   manque : ${r.manques.join(' ; ')}`);
  for (const a of r.appels) console.log('   IA : ' + JSON.stringify((a.rep || a.erreur || '').slice(0, 330)));
}
