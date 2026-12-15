// PreToolUse hook (Bash) of the method plugin (hooks/hooks.json): refuses what the method forbids.
// - Pushing: to main, by force, re-running a publication oneself; and, when the repository declares its delivery
//   in `.claude/method.json` (`{ "deliver": "npm run deliver" }`), any direct `git push` but the deletion of a branch other than main.
// - Recording (`git commit`): code on a branch that is not `claude/<issue>-<topic>`; code outside the interface
//   paths during a prototype; code before the « oui » (spec in `draft`); without a change folder, a signal that a
//   choice may hide there (a `durable` file, a large diff) and no line « Sans choix : … » saying why there is none.
// Settings and specs are read in the command's repository (its folder, `cd`, or `git -C`), pushes included;
// a text (quotes, heredoc) is not a command. Receives the tool's JSON
// on stdin; exits 2 with the reason to refuse, 0 otherwise.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { readSpec } from './changes-lib.mjs';

/** Why a push or a publication is refused, or '' when it may run. `deliver`: the repository's delivery. */
export function refusal(command, { deliver = '' } = {}) {
  const c = ` ${command.replace(/\s+/g, ' ')} `;
  if (/ git( -C \S+)? push\b/.test(c)) {
    const args = c.split(/ push\b/)[1] ?? '';
    if (/ (--force|--force-with-lease|-f)( |=)/.test(args) || / \+\S/.test(args)) return 'Pousser en force est interdit.';
    if (/^( -\S+)* \S+ (\S+:)?(main|master)\b/.test(args) || / HEAD:(main|master)\b/.test(args))
      return 'Pousser sur main est interdit : une branche et une pull request.';
    // Deleting a branch delivers nothing: allowed, except main.
    const words = args.trim().split(' ');
    const end = words.findIndex((w) => /^(&&|\|\||;|\|)$/.test(w) || /[;&|]$/.test(w));
    const own = end < 0 ? words : words.slice(0, end + (/[;&|]$/.test(words[end]) ? 1 : 0));
    const refs = own.map((w) => w.replace(/[;&|]+$/, '')).filter((w) => w && !w.startsWith('-'));
    const flagged = own.some((w) => w === '--delete' || w === '-d');
    const deleted = flagged ? refs.slice(1) : refs.slice(1).filter((r) => r.startsWith(':'));
    if (deleted.length && (flagged || deleted.length === refs.length - 1)) {
      if (deleted.some((r) => /^:?(refs\/heads\/)?(main|master)$/.test(r)))
        return 'Supprimer main est interdit.';
      return '';
    }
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

/** Documentation: what may always be recorded, before any « oui »; `extra`: what the repository adds. */
export const DOCS = ['docs/**', '**/*.md', '.gitignore', '**/.gitignore', '.claude/**', '.vscode/**', '.github/ISSUE_TEMPLATE/**'];
const isDocOf = (extra = []) => {
  const tests = [...DOCS, ...extra].map(glob);
  return (f) => tests.some((t) => t(f));
};

/** Lock files: written by the package manager, not counted in the size signal. */
export const isLock = (f) =>
  /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|Cargo\.lock|poetry\.lock|Gemfile\.lock|composer\.lock|go\.sum)$/.test(f);

/** Tests: not counted in the size signal either. */
export const TESTS = ['**/*.test.*', '**/*.spec.*', 'tests/**', '**/__tests__/**', '**/__snapshots__/**', '**/*.snap'];
const isTestOf = (extra = []) => {
  const tests = [...TESTS, ...extra].map(glob);
  return (f) => tests.some((t) => t(f));
};

/** Beyond this many lines of code, a fix says why it holds no choice: a signal, not a limit. */
export const SIZE_SIGNAL = 200;

/** The line of a commit message that says why a fix holds no choice, in at least a few words. */
export const saysNoChoice = (text) => /Sans choix\s*:\s*[^\s<…][^\n]{14,}/i.test(text ?? '');

/** The change that holds for an issue: the one not delivered yet, else the latest. */
const changeOf = (specs, issue) => {
  const mine = specs.filter((s) => s.issue === issue).sort((a, b) => b.dir.localeCompare(a.dir));
  return mine.find((s) => s.status !== 'delivered') ?? mine[0];
};

/**
 * Why a commit is refused, or '' when it may be recorded.
 * `files`: what the commit records; `specs`: the repository's changes ({ status, issue, dir }); `lines`: the
 * code (neither documentation, tests nor lock files) the branch changes against main once this commit is in;
 * `prototype`: the repository's interface paths; `docs`: what the repository adds to the documentation;
 * `durable`: the files that are costly to undo (stored schemas, access rules, contracts); `said`: the branch's
 * commit messages and the command, where a fix says it holds no choice.
 */
export function commitRefusal({ branch, files, specs, lines, prototype = {}, docs = [], durable = [], said = '' }) {
  const isDoc = isDocOf(docs);
  const code = files.filter((f) => !isDoc(f));
  if (!code.length) return '';
  const issue = /^claude\/(\d+)-[a-z0-9][a-z0-9-]*$/.exec(branch)?.[1];
  if (!issue && !/^claude\/fix-[a-z0-9][a-z0-9-]*$/.test(branch))
    return `Du code s'enregistre sur \`claude/<issue>-<sujet>\`, ou \`claude/fix-<sujet>\` pour un fix sans issue (ici : \`${branch || 'détachée'}\`) : \`git branch -m\`.`;
  const spec = issue && changeOf(specs, issue);
  if (!spec) {
    const isDurable = durable.map(glob);
    const isTest = isTestOf();
    const touched = code.filter((f) => !isTest(f) && isDurable.some((d) => d(f)));
    const signals = [
      ...(touched.length ? [`fichiers durables (${touched.join(', ')})`] : []),
      ...(lines > SIZE_SIGNAL ? [`${lines} lignes de code`] : []),
    ];
    return signals.length && !saysNoChoice(said)
      ? `Signal d'un choix possible : ${signals.join(' ; ')}. S'il reste un choix, passer par un prototype ou une spec (docs/changes/). Sinon, le dire dans le message du commit (-m) : « Sans choix : <pourquoi> ».`
      : '';
  }
  if (spec.status === 'prototype') {
    const allowed = (prototype.paths ?? []).map(glob);
    const outside = code.filter((f) => !allowed.some((ok) => ok(f)));
    return outside.length
      ? `Prototype (${spec.dir}) : l'interface seulement, le métier reste simulé. Hors de \`prototype.paths\` : ${outside.join(', ')}.`
      : '';
  }
  if (spec.status === 'draft')
    return `La spec ${spec.dir} est en draft : pas de code avant le « oui » du propriétaire, à la question unique (compétence \`change\`) : « La spec est bonne : je la fige et j'enchaîne le code (et je fusionne si tout est vert) ? »`;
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
  return r.status === 0 ? r.stdout.replace(/\n$/, '') : null;
};

const list = (text) => (text ?? '').split('\n').filter(Boolean);

/** A command without the bodies of its heredocs (`<<'EOF' … EOF`): text, not commands. */
export function withoutHeredocs(command) {
  const lines = command.split('\n');
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    out.push(lines[i]);
    for (const m of lines[i].matchAll(/<<(-?)\s*(['"]?)([A-Za-z_][\w-]*)\2/g)) {
      const tabs = m[1] === '-';
      while (++i < lines.length && (tabs ? lines[i].replace(/^\t+/, '') : lines[i]) !== m[3]);
      // The closing line of a heredoc inside `$(…)` may carry the rest of the command (`EOF\n)"`).
    }
  }
  return out.join('\n');
}

/**
 * A shell command as segments of words: quotes keep their content in one word (a quoted « git commit » is
 * never a command), `&&`, `||`, `;`, `|` and new lines separate segments.
 */
export function segments(command) {
  command = withoutHeredocs(command);
  const out = [[]];
  let word = null;
  let quote = '';
  const end = () => {
    if (word !== null) out[out.length - 1].push(word);
    word = null;
  };
  for (let i = 0; i < command.length; i++) {
    const ch = command[i];
    if (quote) {
      if (ch === quote) quote = '';
      else if (ch === '\\' && quote === '"' && i + 1 < command.length) word += command[++i];
      else word += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      word ??= '';
    } else if (ch === '\\' && i + 1 < command.length) word = (word ?? '') + command[++i];
    else if (/\s/.test(ch) && ch !== '\n') end();
    else if (ch === '\n' || ch === ';' || ch === '|' || ch === '&') {
      end();
      if (ch === '&' && command[i + 1] !== '&') continue; // `cmd &`: the same segment, sent to the background
      if (command[i + 1] === ch) i++;
      out.push([]);
    } else word = (word ?? '') + ch;
  }
  end();
  return out.filter((s) => s.length);
}

/** The words of a segment without its redirections (`2>&1`, `> out`, `<<EOF`, `< in`). */
export function withoutRedirections(words) {
  const out = [];
  for (let i = 0; i < words.length; i++) {
    const m = /^\d*(<<-?|<<<|>>|<|>)(&\d+|&-)?(.*)$/.exec(words[i]);
    if (!m) out.push(words[i]);
    else if (!m[2] && !m[3]) i++; // `> out`: the target is the next word
  }
  return out;
}

/** Where `cd` leads: `~` is the home folder, as the shell has it. */
const cdTo = (here, to) => resolve(here, (to ?? '~').replace(/^~(?=\/|$)/, process.env.HOME ?? '~'));

/** Git's own options before its subcommand (`-C dir`, `-c k=v`, `--no-pager`…): the folder and the rest. */
function gitCall(words, cwd) {
  let i = 1;
  let dir = cwd;
  while (i < words.length && words[i].startsWith('-')) {
    const w = words[i];
    if (w === '-C') dir = resolve(dir, words[++i] ?? '.');
    else if (w === '-c' || w === '--git-dir' || w === '--work-tree' || w === '--namespace') i++;
    i++;
  }
  return { dir, sub: words[i] ?? '', args: words.slice(i + 1) };
}

/** Options of `git commit` that take a value. */
const COMMIT_VALUED = new Set(['-m', '-F', '-C', '-c', '-t', '--message', '--file', '--reuse-message', '--reedit-message', '--template', '--author', '--date', '--fixup', '--squash', '--cleanup', '--trailer', '--pathspec-from-file']);
const SHORT_VALUED = 'mFCct';

/** What a `git commit` asks: every changed file (`-a`), the paths it names, a dry run. */
function commitArgs(args) {
  const out = { all: false, dryRun: false, include: false, paths: [] };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--') {
      out.paths.push(...args.slice(i + 1));
      break;
    }
    if (a === '--all') out.all = true;
    else if (a === '--dry-run') out.dryRun = true;
    else if (a === '-i' || a === '--include') out.include = true;
    else if (COMMIT_VALUED.has(a)) i++;
    else if (a.startsWith('--')) continue;
    else if (a.startsWith('-') && a.length > 1) {
      for (const [k, letter] of [...a.slice(1)].entries()) {
        if (letter === 'a') out.all = true;
        if (letter === 'i') out.include = true;
        if (SHORT_VALUED.includes(letter)) {
          if (k === a.length - 2) i++; // `-am msg`: the value is the next word
          break; // `-mmsg`: the rest is the value
        }
      }
    } else out.paths.push(a);
  }
  return out;
}

/**
 * Under a path given to git (a file, a folder, `.`): relative to the repository's root. The folder is taken
 * without its symbolic links, as git gives the root (macOS: `/var` is `/private/var`).
 */
const under = (root, cwd, path) => {
  const r = relative(root, resolve(existsSync(cwd) ? realpathSync(cwd) : cwd, path)).split(sep).join('/');
  return (f) => r === '' || f === r || f.startsWith(`${r}/`);
};

/** The files git shows as changed (`git status`): tracked changes, and the untracked ones apart. */
function changedOf(root) {
  const tracked = [];
  const untracked = [];
  for (const line of list(git(root, 'status', '--porcelain', '-uall', '--no-renames'))) {
    const f = line.slice(3);
    (line.startsWith('??') ? untracked : tracked).push(f);
  }
  return { tracked, untracked };
}

/** Lines changed in a file not committed yet (tracked: against HEAD; untracked: all its lines). */
function pendingLines(root, f, untracked) {
  if (untracked) {
    try {
      return readFileSync(join(root, f), 'utf8').split('\n').filter((l, i, all) => l || i < all.length - 1).length;
    } catch {
      return 0;
    }
  }
  return count(git(root, 'diff', '--numstat', 'HEAD', '--', f));
}

/** The added and removed lines of a `git diff --numstat`, for the files `keep` accepts. */
const count = (numstat, keep = () => true) =>
  list(numstat)
    .map((l) => l.split('\t'))
    .filter(([, , f]) => keep(f))
    .reduce((n, [a, d]) => n + (Number(a) || 0) + (Number(d) || 0), 0);

/**
 * Every commit a shell command would make, read in its repository: its branch, the files it records (a
 * `git add` / `git rm` earlier in the same command counts), and the code lines the branch would then change
 * against main. `docs`: the repository's own documentation globs, read from its settings.
 */
export function commitsOf(command, cwd) {
  const out = [];
  let here = cwd;
  const staged = new Map(); // repository root → paths added earlier in the command (null: everything)
  for (let words of segments(command)) {
    words = withoutRedirections(words);
    while (/^\w+=/.test(words[0] ?? '')) words = words.slice(1);
    if (words[0] === 'direnv' && words[1] === 'exec') words = words.slice(3);
    if (words[0] === 'cd') {
      here = cdTo(here, words[1]);
      continue;
    }
    if (words[0] !== 'git') continue;
    const { dir, sub, args } = gitCall(words, here);
    const root = git(dir, 'rev-parse', '--show-toplevel');
    if (!root) continue;
    if (sub === 'add' || sub === 'rm' || sub === 'stage') {
      const opts = args.filter((a) => a.startsWith('-'));
      const paths = args.filter((a) => !a.startsWith('-'));
      const everything = opts.some((o) => ['-A', '--all', '-u', '--update'].includes(o)) || paths.some((p) => p === ':/');
      const before = staged.get(root);
      if (everything || before === null) staged.set(root, null);
      else staged.set(root, [...(before ?? []), ...paths.map((p) => under(root, dir, p))]);
      continue;
    }
    if (sub !== 'commit') continue;
    const c = commitArgs(args);
    if (c.dryRun) continue;
    const { tracked, untracked } = changedOf(root);
    const added = staged.get(root);
    const files = new Set(list(git(root, 'diff', '--cached', '--name-only', '--no-renames')));
    if (added === null) for (const f of [...tracked, ...untracked]) files.add(f);
    else if (added) for (const f of [...tracked, ...untracked]) if (added.some((t) => t(f))) files.add(f);
    if (c.all) for (const f of tracked) files.add(f);
    let recorded = [...files];
    if (c.paths.length) {
      const named = c.paths.map((p) => under(root, dir, p));
      const pathsFiles = tracked.filter((f) => named.some((t) => t(f)));
      recorded = c.include ? [...new Set([...recorded, ...pathsFiles])] : pathsFiles;
    }
    const settings = settingsOf(root);
    const isDoc = isDocOf(settings.docs);
    const isTest = isTestOf(settings.tests);
    const isCode = (f) => !isDoc(f) && !isLock(f) && !isTest(f);
    const base = git(root, 'merge-base', 'HEAD', 'origin/main') ?? git(root, 'merge-base', 'HEAD', 'main');
    const committed = base ? count(git(root, 'diff', '--numstat', '--no-renames', base, 'HEAD'), isCode) : 0;
    const pending = recorded.filter(isCode).reduce((n, f) => n + pendingLines(root, f, untracked.includes(f)), 0);
    out.push({
      root,
      branch: git(root, 'rev-parse', '--abbrev-ref', 'HEAD') ?? '',
      files: recorded,
      lines: committed + pending,
      said: base ? (git(root, 'log', '--format=%B', `${base}..HEAD`) ?? '') : '',
    });
  }
  return out;
}

/**
 * Why the sending in a shell command is refused, or '': each `git push` is judged in the repository it sends
 * (after `cd`, with `git -C`), with that repository's settings; text (quotes, heredocs) is not a command (#6).
 */
export function sendRefusal(command, cwd) {
  let here = cwd;
  for (let words of segments(command)) {
    words = withoutRedirections(words);
    while (/^\w+=/.test(words[0] ?? '')) words = words.slice(1);
    if (words[0] === 'direnv' && words[1] === 'exec') words = words.slice(3);
    if (words[0] === 'cd') {
      here = cdTo(here, words[1]);
      continue;
    }
    let why = '';
    if (words[0] === 'gh') why = refusal(words.join(' '));
    else if (words[0] === 'git') {
      const { dir, sub, args } = gitCall(words, here);
      if (sub === 'push')
        why = refusal(['git', 'push', ...args].join(' '), settingsOf(git(dir, 'rev-parse', '--show-toplevel') ?? dir));
    }
    if (why) return why;
  }
  return '';
}

/** The first commit a shell command would make, or null (kept for its callers). */
export const commitOf = (command, cwd) => commitsOf(command, cwd)[0] ?? null;

if (import.meta.url === `file://${process.argv[1]}`) {
  let input = {};
  try {
    input = JSON.parse(readFileSync(0, 'utf8'));
  } catch {
    process.exit(0);
  }
  const command = input.tool_input?.command ?? '';
  const cwd = input.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd();
  let why = sendRefusal(command, cwd);
  for (const commit of why ? [] : commitsOf(command, cwd)) {
    const { prototype, docs, durable } = settingsOf(commit.root);
    const said = `${commit.said}\n${command}`;
    why = commitRefusal({ ...commit, said, specs: specsOf(commit.root), prototype, docs, durable });
    if (why) break;
  }
  if (why) {
    process.stderr.write(`Refusé par le plugin method : ${why}\n`);
    process.exit(2);
  }
}
