import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { routingText } from './routing.mjs';

test('routing : la session reçoit les trois voies, la règle de la compétence et celle du oui', () => {
  const t = routingText();
  for (const s of ['charger sa compétence', 'Avant toute modification', 'method:prototype', 'method:change', 'method:fix', 'claude/<issue>-<sujet>', 'plusieurs demandes', 'Un défaut vu en passant', 'Le ménage git', '--delete-branch', 'Une session par tâche', '/clear', 'une retouche (l\'interface seulement) se livre par la voie fix'])
    assert.ok(t.includes(s), s);
});

test('routing : la session confie à Sonnet le travail borné et garde les choix', () => {
  const t = routingText();
  for (const s of ['Déléguer', 'model: sonnet', 'en arrière-plan', 'worktree', 'les choix, la relecture et la fusion'])
    assert.ok(t.includes(s), s);
});

test('routing : un seul oui par changement, le code à un agent au contexte neuf, /clear après une fusion seulement', () => {
  const t = routingText({ deliver: 'npm run deliver' });
  for (const s of ['Un seul « oui » par changement', 'Les écrans sont bons : je fige la spec et j\'enchaîne le code (et je fusionne si tout est vert) ?', '`merge: auto`', 'sans nouvelle question', 'agent au contexte neuf', 'même dossier', 'sans worktree', 'sans écrire'])
    assert.ok(t.includes(s), s);
  assert.ok(t.includes('(« on y va ») n\'est pas un « oui » : la question se pose'));
  assert.ok(!t.includes('Je passe la spec en validated ?'));
  assert.ok(!t.includes('Je passe le prototype en spec ?'));
  assert.ok(!t.includes('la spec en draft enregistrés et envoyés'));
  const clear = t.slice(t.indexOf('`/clear`') - 80, t.indexOf('`/clear`') + 40);
  assert.match(clear, /après une fusion/);
  assert.equal(t.split('`/clear`').length, 2);
});

test('routing : la fusion seule — ce qui reste au propriétaire est le oui, l\'essai, la prod et une dépense', () => {
  const t = routingText();
  assert.ok(t.includes('Restent au propriétaire : le « oui », l\'essai, la prod, une dépense'));
  assert.ok(!/Restent au propriétaire[^.]*fusion/.test(t));
  for (const s of ['un fix se fusionne seul', 'une fois vert', 'à sa demande', 'sur son mandat'])
    assert.ok(t.includes(s), s);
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
