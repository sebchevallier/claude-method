import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { routingText } from './routing.mjs';

test('routing : la voie se choisit selon le choix qui reste, jamais selon la taille', () => {
  const t = routingText();
  for (const s of ['reste-t-il un choix', 'method:fix', 'method:prototype', 'method:change', 'Quelle que soit la taille', 'la plus légère', 'claude/<issue>-<sujet>', 'claude/fix-<sujet>'])
    assert.ok(t.includes(s), s);
  assert.doesNotMatch(t, /\d+ lignes/);
});

test('routing : un ajustement d’interface est toujours un fix, montré par une capture', () => {
  const t = routingText();
  for (const s of ["un ajustement d'interface", 'toujours `method:fix`, même décrit vaguement', 'une capture', 'livrer une fois'])
    assert.ok(t.includes(s), s);
});

test('routing : sobre — la session travaille elle-même, reste dans la demande, et le rappel reste court', () => {
  const t = routingText({ deliver: 'npm run deliver', prototype: { show: 'npm run board', live: 'npm run live' } });
  for (const s of ['la session fait le travail elle-même', 'jamais pour un correctif', 'se note en une ligne', '`/clear`'])
    assert.ok(t.includes(s), s);
  assert.ok(t.length < 2900, `${t.length} caractères`);
});

test('routing : ce qui reste au propriétaire', () => {
  assert.ok(routingText().includes("Restent au propriétaire : le « oui », l'essai, la prod, une dépense, la fusion d'un changement"));
});

test('routing : avec les réglages du dépôt, les commandes du prototype et de la livraison', () => {
  const t = routingText({ deliver: 'npm run deliver', prototype: { show: 'npm run board -- --before', live: 'npm run board -- --live' } });
  assert.ok(t.includes('`npm run board -- --before`, `npm run board -- --live`'));
  assert.ok(t.includes('`npm run deliver`'));
});

test('routing : le hook rend le contexte de démarrage attendu par Claude Code', () => {
  const dir = mkdtempSync(join(tmpdir(), 'method-'));
  mkdirSync(join(dir, '.claude'));
  writeFileSync(join(dir, '.claude/method.json'), JSON.stringify({ deliver: 'npm run deliver' }));
  const r = spawnSync('node', [join(import.meta.dirname, 'routing.mjs')], {
    env: { ...process.env, CLAUDE_PROJECT_DIR: dir },
    encoding: 'utf8',
  });
  const out = JSON.parse(r.stdout);
  assert.equal(out.hookSpecificOutput.hookEventName, 'SessionStart');
  assert.match(out.hookSpecificOutput.additionalContext, /npm run deliver/);
});
