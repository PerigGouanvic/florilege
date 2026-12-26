// Que vaut l'oreille de Flora sur des phrases qu'elle n'a pas apprises ? node outils/oreille/mesurer.mjs
// On cache un tiers des phrases, on la bâtit avec le reste, on lui fait entendre le tiers caché ; trois fois.
import { performance } from 'node:perf_hooks';
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
import fs from 'node:fs';
const V = fs.readFileSync(new URL('../../docs/app/flora-parler.js', import.meta.url), 'utf8').match(/flora-oreille\.js(\?v=[\w-]+)/)[1];   // la même oreille que flora-parler.js
const O = await import('../../docs/app/flora-oreille.js' + V), P = await import('../../docs/app/flora-parler.js'), { PHRASES } = await import('../../docs/app/flora-oreille-phrases.js');
const ex = O.lirePhrases(PHRASES), RELANCES = P.RELANCES, voir = process.argv.includes('--voir');
let t0 = performance.now(); O.batir(ex); console.log(`${ex.length} phrases, bâtie en ${Math.round(performance.now() - t0)} ms`);
const elle = { n: 0, un: 0, trois: 0, oui: 0, ouiJuste: 0, choix: 0, choixJuste: 0, doute: 0, douteJuste: 0, rien: 0 }, carte = { n: 0, prises: 0, doute: 0 }, tranches = {}; let ms = 0;
for (let p = 0; p < 3; p++) {
  O.brancher(O.batir(ex.filter((_, i) => i % 3 !== p)));
  ex.forEach(([s, d], i) => {
    if (i % 3 !== p) return;
    const ouverte = RELANCES.has(s); t0 = performance.now(); const l = O.entendre(d); ms += performance.now() - t0;
    const r = P.parOreille(d, { ouverte, etat: { dernier: 'relier' } });
    if (s === 'carte') { carte.n++; if (r?.sur === 'oui') { carte.prises++; if (voir) console.log('prise :', r.sens.pouvoir || r.sens.quoi, '|', d.slice(0, 100)); } else if (r) carte.doute++; return; }
    elle.n++; if (l[0]?.[0] === s) elle.un++; if (l.slice(0, 3).some(x => x[0] === s)) elle.trois++;
    const el = l.filter(x => x[0] !== 'carte' && (ouverte || !RELANCES.has(x[0]))), net = (el[0]?.[1] || 0) / (el.reduce((a, x) => a + x[1], 0) || 1), t = tranches[Math.min(9, Math.floor(net * 10))] ||= [0, 0, 0]; t[0]++; if (el[0]?.[0] === s) t[1]++; if (el.slice(0, 3).some(x => x[0] === s)) t[2]++;
    if (!r) elle.rien++; else if (r.sens.quoi === 'preciser') { elle.choix++; if (r.sens.choix.includes(s)) elle.choixJuste++; } else if (r.sur === 'oui') { elle.oui++; if (r.sujet === s) elle.ouiJuste++; } else { elle.doute++; if (r.sujet === s) elle.douteJuste++; }
  });
}
console.log(`${(ms / ex.length).toFixed(2)} ms par phrase\nsur elle :`, elle, '\nvraies demandes :', carte, '\npar netteté (combien, le premier est bon, dans les trois) :', Object.entries(tranches).map(([k, t]) => `0,${k} : ${t.join('/')}`).join(' · '));
