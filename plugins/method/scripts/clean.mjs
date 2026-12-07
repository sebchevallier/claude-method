// Hook SessionStart du plugin method (hooks/hooks.json) : le ménage git, sans personne. Au début de chaque
// session : les branches fusionnées partent (supprimées sur le serveur depuis la dernière fois, et sans rien de
// plus en local), avec leur worktree s'il est propre ; une session assise sur l'une d'elles repart de la branche
// par défaut ; celle-ci se remet à jour quand elle le peut sans fusion. Rien qui ne soit déjà sur le serveur
// ne se perd : une branche jamais envoyée, ou avec un commit de plus, reste. Git seul ; n'échoue jamais.
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

/**
 * The local branches to delete: there on the server before the fetch, gone after it, and holding nothing the
 * server did not have. `before`, `after`, `local`: branch → commit; `isAncestor(sha, of)`.
 */
export function gone({ before, after, local, isAncestor }) {
  return Object.keys(local).filter(
    (b) => before[b] && !after[b] && (local[b] === before[b] || isAncestor(local[b], before[b])),
  );
}

/** The line for the person, '' when nothing was done. */
export function cleanLine({ deleted, worktrees, updated }) {
  const parts = [];
  if (deleted.length) parts.push(`branches fusionnées supprimées : ${deleted.join(', ')}`);
  if (worktrees.length) parts.push(`worktrees retirés : ${worktrees.join(', ')}`);
  if (updated) parts.push(`${updated} à jour`);
  return parts.length ? `Ménage git : ${parts.join(' ; ')}.` : '';
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = process.env.CLAUDE_PROJECT_DIR || process.cwd();
  const run = (cwd, ...args) => spawnSync('git', args, { cwd, encoding: 'utf8', timeout: 15000 });
  const git = (...args) => {
    const r = run(dir, ...args);
    return r.status === 0 ? r.stdout.trim() : null;
  };
  const refs = (prefix) =>
    Object.fromEntries(
      (git('for-each-ref', '--format=%(refname)%09%(objectname)', prefix) ?? '')
        .split('\n')
        .filter(Boolean)
        .map((l) => l.split('\t'))
        .map(([ref, sha]) => [ref.slice(prefix.length + 1), sha])
        .filter(([name]) => name !== 'HEAD'),
    );
  const top = git('rev-parse', '--show-toplevel');
  const clean = (cwd) => run(cwd, 'status', '--porcelain', '--untracked-files=no').stdout?.trim() === '';
  try {
    if (!top || !git('remote', 'get-url', 'origin')) process.exit(0);
    const before = refs('refs/remotes/origin');
    if (git('fetch', '--quiet', '--prune', 'origin') === null) process.exit(0);
    const after = refs('refs/remotes/origin');
    const main = (git('symbolic-ref', '--short', 'refs/remotes/origin/HEAD') ?? 'origin/main').replace(/^origin\//, '');
    const trees = (git('worktree', 'list', '--porcelain') ?? '').split('\n\n').map((block) => ({
      path: /^worktree (.+)$/m.exec(block)?.[1] ?? '',
      branch: /^branch refs\/heads\/(.+)$/m.exec(block)?.[1] ?? '',
    }));
    const deleted = [];
    const worktrees = [];
    const isAncestor = (sha, of) => run(dir, 'merge-base', '--is-ancestor', sha, of).status === 0;
    for (const b of gone({ before, after, local: refs('refs/heads'), isAncestor })) {
      if (b === main) continue;
      const tree = trees.find((t) => t.branch === b);
      if (tree && resolve(tree.path) === resolve(top)) {
        // The session sits on it: back to the default branch, if nothing is under way.
        if (!clean(top) || run(top, 'switch', '--quiet', main).status !== 0) continue;
      } else if (tree) {
        if (!clean(tree.path) || run(dir, 'worktree', 'remove', tree.path).status !== 0) continue;
        worktrees.push(tree.path);
      }
      if (run(dir, 'branch', '-D', b).status === 0) deleted.push(b);
    }
    let updated = '';
    if (git('branch', '--show-current') === main && clean(top) && after[main] && !isAncestor(after[main], 'HEAD'))
      if (run(top, 'merge', '--quiet', '--ff-only', `origin/${main}`).status === 0) updated = main;
    const line = cleanLine({ deleted, worktrees, updated });
    if (line)
      process.stdout.write(
        JSON.stringify({ systemMessage: line, hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: line } }),
      );
  } catch {}
}
