import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { cleanLine, gone } from './clean.mjs';

test('gone : une branche supprimée sur le serveur et sans rien de plus en local ; les autres restent', () => {
  const before = { main: 'm', 'claude/1-a': 'a', 'claude/2-b': 'b', 'claude/3-c': 'c' };
  const after = { main: 'm2', 'claude/3-c': 'c' };
  const local = { main: 'm', 'claude/1-a': 'a', 'claude/2-b': 'b2', 'claude/4-d': 'd' };
  // claude/2-b a un commit que le serveur n'a jamais eu : gardée.
  const isAncestor = (sha, of) => sha === of;
  assert.deepEqual(gone({ before, after, local, isAncestor }), ['claude/1-a']);
});

test('cleanLine : rien à dire quand rien n’a été fait', () => {
  assert.equal(cleanLine({ deleted: [], worktrees: [], updated: '' }), '');
  assert.match(cleanLine({ deleted: ['claude/1-a'], worktrees: [], updated: 'main' }), /claude\/1-a.*main/s);
});

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

/** An origin, and a clone with: a merged branch (deleted on the server), a branch with an unpushed commit, a
 * branch never pushed, a merged branch in a clean worktree, and the clone sitting on a merged branch. */
function repos() {
  const root = mkdtempSync(join(tmpdir(), 'method-clean-'));
  const origin = join(root, 'origin.git');
  const work = join(root, 'work');
  git(root, 'init', '-q', '--bare', '-b', 'main', origin);
  git(root, 'clone', '-q', origin, work);
  for (const [k, v] of [['user.name', 't'], ['user.email', 't@t'], ['commit.gpgsign', 'false']]) git(work, 'config', k, v);
  const commit = (msg) => {
    writeFileSync(join(work, `${msg}.txt`), msg);
    git(work, 'add', '.');
    git(work, 'commit', '-q', '-m', msg);
  };
  commit('init');
  git(work, 'push', '-q', 'origin', 'main');
  for (const b of ['claude/1-fusionnee', 'claude/2-en-plus', 'claude/3-arbre', 'claude/4-courante']) {
    git(work, 'switch', '-q', '-c', b, 'main');
    commit(b.replace('/', '-'));
    git(work, 'push', '-q', 'origin', b);
  }
  git(work, 'switch', '-q', 'claude/2-en-plus');
  commit('pas-envoye');
  git(work, 'switch', '-q', '-c', 'claude/5-jamais-envoyee', 'main');
  commit('local');
  git(work, 'switch', '-q', 'claude/4-courante');
  git(work, 'worktree', 'add', '-q', join(root, 'arbre'), 'claude/3-arbre');
  // GitHub, à la fusion : main avance, les branches fusionnées sont supprimées.
  const other = join(root, 'other');
  git(root, 'clone', '-q', origin, other);
  for (const [k, v] of [['user.name', 't'], ['user.email', 't@t'], ['commit.gpgsign', 'false']]) git(other, 'config', k, v);
  writeFileSync(join(other, 'fusion.txt'), 'x');
  git(other, 'add', '.');
  git(other, 'commit', '-q', '-m', 'fusion');
  git(other, 'push', '-q', 'origin', 'main');
  for (const b of ['claude/1-fusionnee', 'claude/2-en-plus', 'claude/3-arbre', 'claude/4-courante'])
    git(other, 'push', '-q', 'origin', '--delete', b);
  return { root, work };
}

test('le hook : les branches fusionnées et leur worktree partent, main se remet à jour, le reste reste', () => {
  const { root, work } = repos();
  const r = spawnSync('node', [join(import.meta.dirname, 'clean.mjs')], {
    env: { ...process.env, CLAUDE_PROJECT_DIR: work },
    encoding: 'utf8',
  });
  assert.equal(r.status, 0, r.stderr);
  const branches = git(work, 'branch', '--format=%(refname:short)').split('\n').sort();
  assert.deepEqual(branches, ['claude/2-en-plus', 'claude/5-jamais-envoyee', 'main']);
  assert.equal(existsSync(join(root, 'arbre')), false, 'le worktree de la branche fusionnée');
  assert.equal(git(work, 'branch', '--show-current'), 'main', 'la session repart de main');
  assert.equal(git(work, 'rev-parse', 'main'), git(work, 'rev-parse', 'origin/main'), 'main à jour');
  const out = JSON.parse(r.stdout);
  assert.equal(out.hookSpecificOutput.hookEventName, 'SessionStart');
  assert.match(out.systemMessage, /claude\/1-fusionnee/);
});

test('le hook : une branche courante avec des fichiers modifiés reste où elle est', () => {
  const { work } = repos();
  writeFileSync(join(work, 'en-cours.txt'), 'x');
  git(work, 'add', 'en-cours.txt');
  spawnSync('node', [join(import.meta.dirname, 'clean.mjs')], { env: { ...process.env, CLAUDE_PROJECT_DIR: work } });
  assert.equal(git(work, 'branch', '--show-current'), 'claude/4-courante');
});

test('le hook : hors d’un dépôt git, il ne dit rien et n’échoue pas', () => {
  const r = spawnSync('node', [join(import.meta.dirname, 'clean.mjs')], {
    env: { ...process.env, CLAUDE_PROJECT_DIR: mkdtempSync(join(tmpdir(), 'method-nogit-')) },
    encoding: 'utf8',
  });
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '');
});
