import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileCheck } from './format.mjs';

test('le contrôle d’un fichier : la commande déclarée, le chemin à la place de {file}', () => {
  assert.equal(fileCheck({ check: 'npm run -s c -- {file}' }, 'src/a.ts'), "npm run -s c -- 'src/a.ts'");
  assert.equal(fileCheck({ check: 'x {file}' }, "l'a.ts"), "x 'l'\\''a.ts'");
  assert.equal(fileCheck({ check: 'npm run lint' }, 'a.ts'), null);
  assert.equal(fileCheck({}, 'a.ts'), null);
});

test('un fichier refusé par le contrôle du dépôt revient à Claude (sortie 2, la raison)', () => {
  const root = mkdtempSync(join(tmpdir(), 'format-'));
  mkdirSync(join(root, '.claude'));
  writeFileSync(join(root, 'ok.md'), '');
  writeFileSync(join(root, 'ko.md'), '');
  writeFileSync(
    join(root, '.claude/method.json'),
    JSON.stringify({ check: 'case {file} in ko.md) echo "commentaire en français"; exit 1;; esac' }),
  );
  const hook = (file) =>
    spawnSync('node', [join(import.meta.dirname, 'format.mjs')], {
      input: JSON.stringify({ tool_input: { file_path: join(root, file) } }),
      env: { ...process.env, CLAUDE_PROJECT_DIR: root },
      encoding: 'utf8',
    });
  assert.equal(hook('ok.md').status, 0);
  const ko = hook('ko.md');
  assert.equal(ko.status, 2);
  assert.match(ko.stderr, /commentaire en français/);
});
