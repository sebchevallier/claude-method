// Hook PreToolUse (Bash) du plugin method (hooks/hooks.json) : refuse ce que la méthode interdit.
// - L'envoi : pousser sur main, pousser en force, relancer soi-même une publication ; et, quand le dépôt déclare
//   sa livraison dans `.claude/method.json` (`{ "deliver": "npm run deliver" }`), tout `git push` direct.
// - L'enregistrement (`git commit`) : du code sur une branche qui n'est pas `claude/<issue>-<sujet>` ; du code
//   hors des chemins d'interface pendant un prototype ; du code avant le « oui » (spec en `draft`) ; plus de
//   200 lignes sans dossier de changement (la voie fix).
// Les réglages et les specs se lisent dans le dépôt de la commande (son dossier, ou `git -C`). Reçoit le JSON
// de l'outil sur l'entrée ; sort 2 avec la raison pour refuser, 0 sinon.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';
import { readSpec } from './changes-lib.mjs';

/** Why a push or a publication is refused, or '' when it may run. `deliver`: the repository's delivery. */
export function refusal(command, { deliver = '' } = {}) {
  const c = ` ${command.replace(/\s+/g, ' ')} `;
  if (/ git( -C \S+)? push\b/.test(c)) {
    const args = c.split(/ push\b/)[1] ?? '';
    if (/ (--force|--force-with-lease|-f)( |=)/.test(args) || / \+\S/.test(args)) return 'Pousser en force est interdit.';
    if (/^( -\S+)* \S+ (\S+:)?(main|master)\b/.test(args) || / HEAD:(main|master)\b/.test(args))
      return 'Pousser sur main est interdit : une branche et une pull request.';
    if (deliver)
      return `Ce dépôt se livre par \`${deliver}\` (contrôles, attestation, envoi) : pas de git push à la main.`;
  }
  if (/ gh (workflow run|run rerun)\b/.test(c))
    return 'Relancer soi-même une publication est interdit : on ne déploie que main, à la demande du propriétaire.';
  return '';
}

/** A glob (`**` any depth, `*` within one folder) as a test on a path. */
export function glob(pattern) {
  const re = pattern
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*\//g, '\u0000')
    .replace(/\*\*/g, '\u0001')
    .replace(/\*/g, '[^/]*')
    .replace(/\?/g, '[^/]')
    .replace(/\u0000/g, '(?:.*/)?')
    .replace(/\u0001/g, '.*');
  return (path) => new RegExp(`^${re}$`).test(path);
}

/** Documentation: what may always be recorded, before any « oui ». */
const isDoc = (f) => f.startsWith('docs/') || f.endsWith('.md');

export const FIX_LIMIT = 200;

/**
 * Why a commit is refused, or '' when it may be recorded.
 * `files`: what the commit records; `specs`: the repository's changes ({ status, issue, dir }); `lines`: what
 * the branch changes against main once this commit is in; `prototype`: the repository's interface paths.
 */
export function commitRefusal({ branch, files, specs, lines, prototype = {} }) {
  const code = files.filter((f) => !isDoc(f));
  if (!code.length) return '';
  const issue = /^claude\/(\d+)-[a-z0-9][a-z0-9-]*$/.exec(branch)?.[1];
  if (!issue)
    return `Du code s'enregistre sur la branche de son issue, \`claude/<issue>-<sujet>\` (ici : \`${branch || 'détachée'}\`) : une issue, puis \`git branch -m claude/<issue>-<sujet>\`.`;
  const spec = specs.find((s) => s.issue === issue);
  if (!spec)
    return lines > FIX_LIMIT
      ? `La voie fix tient sous ${FIX_LIMIT} lignes (ici ${lines}) : passer par un prototype ou une spec (docs/changes/), validés par le propriétaire.`
      : '';
  if (spec.status === 'prototype') {
    const allowed = (prototype.paths ?? []).map(glob);
    const outside = code.filter((f) => !allowed.some((ok) => ok(f)));
    return outside.length
      ? `Prototype (${spec.dir}) : l'interface seulement, le métier reste simulé. Hors de \`prototype.paths\` : ${outside.join(', ')}.`
      : '';
  }
  if (spec.status === 'draft')
    return `La spec ${spec.dir} est en draft : pas de code avant le « oui » du propriétaire. Demandez-lui : « Je passe la spec en validated ? »`;
  return '';
}

/** The repository's own settings for the method (`.claude/method.json`; `.claude/methode.json` before 0.4). */
export function settingsOf(dir) {
  for (const name of ['.claude/method.json', '.claude/methode.json'])
    try {
      return JSON.parse(readFileSync(join(dir, name), 'utf8'));
    } catch {}
  return {};
}

/** Every change of a repository: its folder, status and issue. */
export function specsOf(root) {
  const dir = join(root, 'docs/changes');
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && existsSync(join(dir, e.name, 'spec.md')))
    .map((e) => ({ ...readSpec(readFileSync(join(dir, e.name, 'spec.md'), 'utf8')), dir: `docs/changes/${e.name}` }));
}

const git = (cwd, ...args) => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', timeout: 5000 });
  return r.status === 0 ? r.stdout.trim() : null;
};

/** The added and removed lines of a `git diff --numstat`. */
const count = (numstat) =>
  (numstat ?? '')
    .split('\n')
    .map((l) => l.split('\t'))
    .reduce((n, [a, d]) => n + (Number(a) || 0) + (Number(d) || 0), 0);

const lines = (text) => (text ?? '').split('\n').filter(Boolean);

/** What a `git commit` command would record, read in its repository; null for any other command. */
export function commitOf(command, cwd) {
  const c = ` ${command.replace(/\s+/g, ' ')} `;
  const m = / git(?: -C (\S+))? commit\b(.*)/.exec(c);
  if (!m) return null;
  const where = m[1] ? (isAbsolute(m[1]) ? m[1] : resolve(cwd, m[1])) : cwd;
  const root = git(where, 'rev-parse', '--show-toplevel');
  if (!root) return null;
  const options = (m[2] ?? '').split(/ (-m|-F|--message|--file)\b/)[0];
  const all = / (-a|--all|-[A-Za-z]*a[A-Za-z]*)\b/.test(options);
  const files = new Set(lines(git(root, 'diff', '--cached', '--name-only')));
  if (all) for (const f of lines(git(root, 'diff', '--name-only'))) files.add(f);
  const base = git(root, 'merge-base', 'HEAD', 'origin/main') ?? git(root, 'merge-base', 'HEAD', 'main');
  const changed =
    (base ? count(git(root, 'diff', '--numstat', base, 'HEAD')) : 0) +
    count(git(root, 'diff', '--cached', '--numstat')) +
    (all ? count(git(root, 'diff', '--numstat')) : 0);
  return { root, branch: git(root, 'rev-parse', '--abbrev-ref', 'HEAD') ?? '', files: [...files], lines: changed };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let input = {};
  try {
    input = JSON.parse(readFileSync(0, 'utf8'));
  } catch {
    process.exit(0);
  }
  const command = input.tool_input?.command ?? '';
  const cwd = input.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd();
  let why = refusal(command, settingsOf(git(cwd, 'rev-parse', '--show-toplevel') ?? cwd));
  if (!why) {
    const commit = commitOf(command, cwd);
    if (commit)
      why = commitRefusal({ ...commit, specs: specsOf(commit.root), prototype: settingsOf(commit.root).prototype });
  }
  if (why) {
    process.stderr.write(`Refusé par le plugin method : ${why}\n`);
    process.exit(2);
  }
}
