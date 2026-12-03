// node outils/tests/test_conversations.mjs
// Les conversations importées : lecture du fichier léger, sans doublon,
// réimportation, et l'outil qui fabrique ce fichier depuis des .md inventés.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lireFichier, fusionner, enSpica, nomSource, FORMAT } from '../../docs/app/conversations.js';

const ici = dirname(fileURLToPath(import.meta.url));

// ─── Des conversations inventées, au format Markdown avec en-tête YAML ───
function md({ uuid, cree, maj = cree, titre, question, reponse, n = 2, modele = 'essai' }) {
  return `---
chat_source: sourcefictive
chat_uuid: ${uuid}
conversation_length: ${n}
date_created: '${cree}'
date_updated: '${maj}'
direct_access_url: https://exemple.org/c/${uuid}
model_used: ${modele}
title: ${titre}
tags: []
---

# ${titre}

**Source :** Source fictive
**Messages :** ${n}

---

## 👤 Utilisateur

${question}

---

## 🔮 Assistant

${reponse}

### Sources

1. [Une page](https://exemple.org/page)
`;
}
const dossier = mkdtempSync(join(tmpdir(), 'conv-'));
writeFileSync(join(dossier, '01 - jardin.md'), md({
  uuid: 'aaaa-1', cree: '2024-03-01T10:00:00.000Z', titre: 'Quand planter les tomates ?',
  question: 'Quand planter les tomates ?',
  reponse: '**Les tomates** se plantent après les gelées.[1][2]\n\n## Le calendrier\n\n- En [mai](https://exemple.org/mai), au nord.\n- Plus tôt au sud.',
}));
writeFileSync(join(dossier, '02 - chats.md'), md({
  uuid: 'bbbb-2', cree: '2025-07-14T08:30:00.000Z', maj: '2025-07-15T09:00:00.000Z', n: 6,
  titre: 'Pourquoi les chats ronronnent-ils…', question: 'Pourquoi les chats ronronnent-ils quand on les caresse, et aussi quand ils ont mal ?',
  reponse: 'Le ronronnement accompagne le bien-être, mais aussi la douleur.',
}));
// la même conversation (même identifiant), plus récente : elle remplace l'autre
writeFileSync(join(dossier, '03 - chats bis.md'), md({
  uuid: 'bbbb-2', cree: '2025-07-14T08:30:00.000Z', maj: '2025-07-20T09:00:00.000Z', n: 8,
  titre: 'Pourquoi les chats ronronnent-ils…', question: 'Pourquoi les chats ronronnent-ils quand on les caresse, et aussi quand ils ont mal ?',
  reponse: 'Version plus récente de la réponse.',
}));
writeFileSync(join(dossier, '04 - sans en-tete.md'), '# Une note sans en-tête\n\nRien à lire.');
writeFileSync(join(dossier, 'lisez-moi.txt'), 'pas une conversation');

const sortie = join(dossier, 'sortie.json');
const rapport = execFileSync('python3', [join(ici, '..', 'conversations-md.py'), dossier, sortie], { encoding: 'utf8' });
assert.match(rapport, /3 lues, 1 ignorées, 1 en double ; 2 conversations/);
const fichier = JSON.parse(readFileSync(sortie, 'utf8'));
assert.equal(fichier.format, FORMAT);
assert.equal(fichier.source, 'sourcefictive');                  // commune à toutes : montée dans l'en-tête
assert.equal(fichier.adresse, 'https://exemple.org/c/{uuid}');
const [tomates, chats] = fichier.conversations;                  // triées par date
assert.equal(tomates.uuid, 'aaaa-1');
assert.equal(tomates.t, Date.UTC(2024, 2, 1, 10));
assert.equal(tomates.question, undefined);                       // le titre la dit déjà
assert.equal(tomates.maj, undefined);
// le verso : la réponse entière (titres internes compris), sans marques, liens, renvois ni sources
assert.equal(tomates.verso, 'Les tomates se plantent après les gelées. En mai, au nord. Plus tôt au sud.');
assert.equal(chats.n, 8);                                        // la plus récente a gagné
assert.equal(chats.verso, 'Version plus récente de la réponse.');
assert.equal(chats.question, 'Pourquoi les chats ronronnent-ils quand on les caresse, et aussi quand ils ont mal ?');
assert.equal(chats.maj, Date.UTC(2025, 6, 20, 9));

// coupes : question et verso raccourcis à la demande
execFileSync('python3', [join(ici, '..', 'conversations-md.py'), dossier, sortie, '--question', '30', '--verso', '20']);
const court = JSON.parse(readFileSync(sortie, 'utf8')).conversations;
assert.ok(court[1].question.length <= 31 && court[1].question.endsWith('…'), court[1].question);
assert.ok(court[0].verso.length <= 21, court[0].verso);

// ─── Dans la page : lire, fusionner, poser ───────────────────────────────
const liste = lireFichier(fichier);
assert.equal(liste.length, 2);
assert.equal(liste[0].adresse, 'https://exemple.org/c/aaaa-1');   // l'adresse refaite depuis son modèle
assert.equal(liste[0].source, 'sourcefictive');
assert.throws(() => lireFichier({ rien: true }));

// une seconde importation : les mêmes remplacées, les nouvelles ajoutées, rien en double
const nouvelle = { uuid: 'cccc-3', t: Date.UTC(2023, 0, 1), titre: 'Une plus ancienne' };
const changee = { ...liste[1], titre: 'Titre corrigé' };
const r = fusionner(liste, [changee, nouvelle]);
assert.equal(r.liste.length, 3);
assert.equal(r.ajoutees, 1); assert.equal(r.remplacees, 1);
assert.deepEqual(r.liste.map(c => c.uuid), ['cccc-3', 'aaaa-1', 'bbbb-2']);
assert.equal(r.liste[2].titre, 'Titre corrigé');
// réimporter le même fichier : rien ne change
const encore = fusionner(r.liste, r.liste);
assert.equal(encore.liste.length, 3); assert.equal(encore.ajoutees, 0);

const s = enSpica(liste[1]);
assert.equal(s.conv, true); assert.equal(s.lien, 'conv:bbbb-2'); assert.equal(s.t, liste[1].t);
assert.equal(s.verso, 'Version plus récente de la réponse.');
assert.equal(nomSource('sourcefictive'), 'Sourcefictive');
assert.equal(nomSource(''), 'Conversation');

console.log('conversations : lecture des .md, sans doublon, réimportation, spicae : bon');
