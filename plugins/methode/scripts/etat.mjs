// Hook Stop du plugin methode (hooks/hooks.json) : à la fin de chaque réponse, une ligne pour la personne
// (systemMessage) : la branche où l'on travaille, ce qui n'est pas enregistré, ce qui n'est pas poussé.
// Qu'on sache toujours sur quoi une session travaille, sur le web aussi. Git seul ; n'échoue jamais.
import { spawnSync } from 'node:child_process';

const dir = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const git = (...args) => {
  const r = spawnSync('git', args, { cwd: dir, encoding: 'utf8', timeout: 5000 });
  return r.status === 0 ? r.stdout.trim() : null;
};

/** The line for the person, from what git says (null outside a repository). */
export function stateLine({ branch, changed, ahead, upstream }) {
  if (branch == null) return null;
  const parts = [`Branche : ${branch || '(détachée)'}`];
  if (changed) parts.push(`${changed} fichier(s) modifié(s), pas enregistrés`);
  if (!upstream) parts.push('jamais envoyée');
  else if (ahead) parts.push(`${ahead} commit(s) pas envoyés`);
  return parts.join(' · ');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const branch = git('rev-parse', '--abbrev-ref', 'HEAD');
  const upstream = branch ? git('rev-parse', '--abbrev-ref', '@{upstream}') : null;
  const line = stateLine({
    branch: branch === 'HEAD' ? '' : branch,
    changed: (git('status', '--porcelain') ?? '').split('\n').filter(Boolean).length,
    ahead: upstream ? Number(git('rev-list', '--count', '@{upstream}..HEAD') ?? 0) : 0,
    upstream,
  });
  if (line) process.stdout.write(JSON.stringify({ systemMessage: line }));
}
