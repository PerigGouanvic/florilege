// node outils/tests/test_corps.mjs
// Le corps des conversations : l'outil le rend (tour par tour, verbatim, sans
// Sources), compressé ; la page le relit ligne à ligne, compressé ou non.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { corpsDuFichier, lignes, FORMAT } from '../../docs/app/corps.js';

const ici = dirname(fileURLToPath(import.meta.url));

// Une conversation inventée de trois échanges ; la réponse a ses propres
// intertitres `## ` (qui ne sont pas des tours) et une rubrique Sources.
const md = `---
chat_source: sourcefictive
chat_uuid: cccc-3
date_created: '2025-02-01T09:00:00.000Z'
title: Le compost en hiver
---

# Le compost en hiver

---

## 👤 Utilisateur

Le compost gèle-t-il ?

---

## 🔮 Assistant

**Oui**, en surface.[1]

## Ce qui continue

- Le cœur reste tiède.

### Sources

1. [Une page](https://exemple.org/page)

---

## 👤 Utilisateur

Et les vers ?

---

## 🔮 Assistant

Ils descendent.

---

## 👤 Utilisateur

Merci.

---

## 🔮 Assistant

Avec plaisir.
`;

const dossier = mkdtempSync(join(tmpdir(), 'corps-'));
writeFileSync(join(dossier, 'compost.md'), md);
writeFileSync(join(dossier, 'pas-une-conversation.md'), '# rien\n');
const leger = join(dossier, 'sortie.json'), fichierCorps = join(dossier, 'corps.jsonl.gz');
execFileSync('python3', [join(ici, '..', 'conversations-md.py'), dossier, leger, '--corps', fichierCorps]);

// ─── L'outil ─────────────────────────────────────────────────────────────
const octets = readFileSync(fichierCorps);
assert.equal(octets[0], 0x1f, 'compressé (gzip)');
const recu = [];
for await (const c of corpsDuFichier(new Blob([octets]))) recu.push(c);
assert.equal(recu.length, 1);
const [c] = recu;
assert.equal(c.uuid, 'cccc-3');
assert.deepEqual(c.tours.map(t => t[0]), ['personne', 'ia', 'personne', 'ia', 'personne', 'ia'], 'six tours, rôles alternés');
assert.equal(c.tours[0][1], 'Le compost gèle-t-il ?');
assert.ok(c.tours[1][1].startsWith('**Oui**, en surface.[1]'), 'Markdown verbatim');
assert.ok(c.tours[1][1].includes('## Ce qui continue'), 'un intertitre de la réponse reste dans la réponse');
assert.ok(!c.tours[1][1].includes('Sources') && !c.tours[1][1].includes('exemple.org'), 'sans la rubrique Sources');
assert.ok(!c.tours[1][1].endsWith('---'), 'sans le filet final');
// les références mises à part : [n, titre, adresse, extrait]
assert.ok(Array.isArray(c.tours[1][2]) && c.tours[1][2].length >= 1, 'les références du tour');
assert.equal(c.tours[1][2][0][0], 1);
assert.match(c.tours[1][2][0][2], /^https:\/\/exemple\.org/);
assert.equal(c.tours[0].length, 2, 'un tour sans Sources : pas de références');
assert.equal(c.tours[5][1], 'Avec plaisir.');
// le fichier léger, lui, ne change pas de forme
assert.equal(JSON.parse(readFileSync(leger, 'utf8')).conversations[0].uuid, 'cccc-3');

// ─── La lecture côté page ────────────────────────────────────────────────
// non compressé aussi, et une ligne coupée entre deux morceaux du flux
const brut = `{"format":"${FORMAT}","n":2}\n{"uuid":"x1","tours":[["personne","a\\nb"],["ia","é ✓"]]}\n\n{"uuid":"x2","tours":[]}`;
const vus = [];
for await (const k of corpsDuFichier(new Blob([brut.slice(0, 37), brut.slice(37)]))) vus.push(k);
assert.deepEqual(vus.map(k => k.uuid), ['x1', 'x2']);
assert.equal(vus[0].tours[0][1], 'a\nb');
assert.equal(vus[0].tours[1][1], 'é ✓');
// compressé à la main : même résultat
const vus2 = [];
for await (const k of corpsDuFichier(new Blob([gzipSync(brut)]))) vus2.push(k);
assert.deepEqual(vus2, vus);
// un autre fichier est refusé
await assert.rejects(async () => { for await (const _ of corpsDuFichier(new Blob(['{"format":"autre"}\n']))) {} }, /pas un corps/);
let n = 0; for await (const _ of lignes(new Blob(['a\n\nb\n']))) n++;
assert.equal(n, 2, 'lignes vides sautées');

console.log('test_corps : tout passe');
