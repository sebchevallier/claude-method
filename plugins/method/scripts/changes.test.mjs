import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readSpec, specFindings } from './changes-lib.mjs';

const good = `---
status: validated
issue: 123
---

# Un changement

- **AC-1** — Le résultat, au présent.
  Preuve : \`npm test -w @weasels/api -- src/x.test.mjs -t "x" 2>&1 | grep -qE 'Tests +[1-9][0-9]* passed'\`
- **AC-2** — Non-régression.
  Preuve : \`true\`
`;

test('une spec se lit : son statut, son issue, chaque critère et sa preuve', () => {
  const s = readSpec(good);
  assert.equal(s.status, 'validated');
  assert.equal(s.issue, '123');
  assert.deepEqual(
    s.criteria.map((c) => [c.id, c.proof]),
    [
      ['AC-1', `npm test -w @weasels/api -- src/x.test.mjs -t "x" 2>&1 | grep -qE 'Tests +[1-9][0-9]* passed'`],
      ['AC-2', 'true'],
    ],
  );
  assert.deepEqual(specFindings(s), []);
});

test('une spec sans issue, sans statut connu ou avec un critère sans preuve est refusée', () => {
  const bad = good
    .replace('status: validated', 'status: faite')
    .replace('issue: 123', '')
    .replace(/ {2}Preuve : `true`\n/, '');
  const found = specFindings(readSpec(bad)).join('\n');
  assert.match(found, /statut « faite »/);
  assert.match(found, /pas de numéro d’issue/);
  assert.match(found, /AC-2 sans preuve/);
});

test('statut prototype : un dossier en prototype est bien formé sans critère encore', () => {
  const proto = readSpec('---\nstatus: prototype\nissue: 12\n---\n\n# L’accueil, en prototype\n');
  assert.deepEqual(specFindings(proto), []);
  const draft = readSpec('---\nstatus: draft\nissue: 12\n---\n\n# Sans critère\n');
  assert.match(specFindings(draft).join('\n'), /aucun critère/);
});

test('merge: auto — la spec porte la fusion donnée avec le oui ; toute autre valeur est refusée', () => {
  const auto = readSpec(good.replace('issue: 123', 'issue: 123\nmerge: auto'));
  assert.equal(auto.merge, 'auto');
  assert.deepEqual(specFindings(auto), []);
  assert.equal(readSpec(good).merge, '');
  assert.deepEqual(specFindings(readSpec(good)), []);
  const bad = readSpec(good.replace('issue: 123', 'issue: 123\nmerge: oui'));
  assert.match(specFindings(bad).join('\n'), /merge « oui »/);
});
