import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { commitOf, commitRefusal, glob, refusal, specsOf } from './guard.mjs';

test('le hook refuse de pousser sur main, de pousser en force et de relancer une publication', () => {
  for (const c of [
    'git push origin main',
    'direnv exec . git push origin HEAD:main',
    'git push -u origin master',
    'git push --force origin claude/x',
    'git push -f',
    'git push origin +claude/x',
    'gh workflow run deploy.yml',
    'direnv exec /x gh run rerun 123',
  ])
    assert.notEqual(refusal(c), '', c);
});

test('un dépôt qui déclare sa livraison refuse tout git push direct', () => {
  const deliver = 'npm run deliver';
  assert.match(refusal('git push -u origin claude/x', { deliver }), /npm run deliver/);
  assert.match(refusal('direnv exec . git push', { deliver }), /npm run deliver/);
  assert.equal(refusal('npm run deliver', { deliver }), '');
});

test('le hook laisse passer une branche, la livraison et les lectures', () => {
  for (const c of [
    'git push -u origin claude/method-outillee',
    'direnv exec . git push',
    'npm run deliver',
    'gh run list --branch main',
    'git log origin/main',
  ])
    assert.equal(refusal(c), '', c);
});

const PROTOTYPE = { paths: ['**/*.tsx', '**/*.module.css', 'packages/design-system/**', 'tests/e2e/board/**'] };
const specs = [
  { issue: '12', status: 'prototype', dir: 'docs/changes/2026-12-07-accueil' },
  { issue: '13', status: 'draft', dir: 'docs/changes/2026-12-07-cave' },
  { issue: '14', status: 'validated', dir: 'docs/changes/2026-12-07-table' },
];
const commit = (branch, files, lines = 10) => commitRefusal({ branch, files, specs, lines, prototype: PROTOTYPE });

test("la branche de l'issue : du code ne s'enregistre que sur claude/<issue>-<sujet>", () => {
  assert.match(commit('claude/accueil-8a', ['apps/x/Hub.tsx']), /claude\/<issue>-<sujet>/);
  assert.match(commit('main', ['apps/x/Hub.tsx']), /claude\/<issue>-<sujet>/);
  assert.equal(commit('claude/accueil-8a', ['docs/changes/x/spec.md', 'README.md']), '');
  assert.equal(commit('claude/14-table', ['apps/x/Table.tsx']), '');
});

test('prototype sans métier : seulement les chemins d’interface que le dépôt déclare', () => {
  assert.equal(commit('claude/12-accueil', ['apps/terrier/src/Hub.tsx', 'apps/terrier/src/Hub.module.css']), '');
  assert.equal(commit('claude/12-accueil', ['packages/design-system/src/Dock.ts', 'tests/e2e/board/journeys.mjs']), '');
  const why = commit('claude/12-accueil', ['apps/terrier/src/Hub.tsx', 'apps/terrier/src/core/model/signals.ts']);
  assert.match(why, /Prototype/);
  assert.match(why, /signals\.ts/);
  assert.doesNotMatch(why, /Hub\.tsx/);
  assert.match(commitRefusal({ branch: 'claude/12-accueil', files: ['a.tsx'], specs, lines: 1 }), /prototype\.paths/);
});

test('pas de code avant le oui : une spec en draft ne laisse enregistrer que la documentation', () => {
  assert.match(commit('claude/13-cave', ['apps/x/Cave.tsx']), /validated \?/);
  assert.equal(commit('claude/13-cave', ['docs/changes/2026-12-07-cave/spec.md']), '');
});

test('la voie fix tient sous 200 lignes sans dossier de changement', () => {
  assert.equal(commit('claude/99-correctif', ['apps/x/a.ts'], 200), '');
  assert.match(commit('claude/99-correctif', ['apps/x/a.ts'], 201), /voie fix tient sous 200 lignes/);
});

test('glob : ** à toute profondeur, * dans un dossier', () => {
  assert.ok(glob('**/*.tsx')('a/b/C.tsx'));
  assert.ok(glob('**/*.tsx')('C.tsx'));
  assert.ok(!glob('**/*.tsx')('a/b/C.ts'));
  assert.ok(glob('packages/design-system/**')('packages/design-system/src/x.css'));
  assert.ok(!glob('src/*.ts')('src/a/b.ts'));
});

test('prototype sans métier : la garde lit un vrai commit, ses fichiers et la spec de la branche', () => {
  const root = mkdtempSync(join(tmpdir(), 'method-'));
  const g = (...args) => execFileSync('git', args, { cwd: root, stdio: 'pipe' });
  g('init', '-q', '-b', 'main');
  g('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '--allow-empty', '-m', 'init');
  g('checkout', '-q', '-b', 'claude/12-accueil');
  mkdirSync(join(root, 'docs/changes/2026-12-07-accueil'), { recursive: true });
  writeFileSync(join(root, 'docs/changes/2026-12-07-accueil/spec.md'), '---\nstatus: prototype\nissue: 12\n---\n');
  mkdirSync(join(root, '.claude'));
  writeFileSync(join(root, '.claude/method.json'), JSON.stringify({ prototype: PROTOTYPE }));
  writeFileSync(join(root, 'Hub.tsx'), 'x\n');
  writeFileSync(join(root, 'model.ts'), 'x\n');
  g('add', 'Hub.tsx', 'model.ts');
  const c = commitOf('git commit -m "x"', root);
  assert.deepEqual(c.files.sort(), ['Hub.tsx', 'model.ts']);
  assert.equal(c.branch, 'claude/12-accueil');
  assert.match(commitRefusal({ ...c, specs: specsOf(root), prototype: PROTOTYPE }), /model\.ts/);
  const hook = spawnSync('node', [join(import.meta.dirname, 'guard.mjs')], {
    input: JSON.stringify({ cwd: root, tool_input: { command: 'git commit -m "x"' } }),
    encoding: 'utf8',
  });
  assert.equal(hook.status, 2);
  assert.match(hook.stderr, /model\.ts/);
  assert.equal(commitOf('git status', root), null);
});
