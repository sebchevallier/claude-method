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

test('supprimer une branche passe, sauf main, même quand le dépôt déclare sa livraison', () => {
  const deliver = 'npm run deliver';
  for (const c of [
    'git push origin --delete claude/12-x',
    'git push -d origin claude/12-x renovate/firebase',
    'direnv exec . git push origin :claude/12-x',
    'git -C /w push origin --delete claude/a claude/b',
  ])
    assert.equal(refusal(c, { deliver }), '', c);
  for (const c of [
    'git push origin --delete main',
    'git push origin :master',
    'git push -d origin claude/x main',
    'git push origin --delete claude/x --force',
  ])
    assert.notEqual(refusal(c, { deliver }), '', c);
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
  assert.match(commit('claude/13-cave', ['apps/x/Cave.tsx']), /je la fige et j'enchaîne le code/);
  assert.equal(commit('claude/13-cave', ['docs/changes/2026-12-07-cave/spec.md']), '');
});

test('la taille est un signal, pas une limite : au-delà de 200 lignes, le commit dit pourquoi il est sans choix', () => {
  assert.equal(commit('claude/99-correctif', ['apps/x/a.ts'], 200), '');
  assert.match(commit('claude/99-correctif', ['apps/x/a.ts'], 900), /Signal d'un choix possible : 900 lignes de code/);
  const say = (said) => commitRefusal({ branch: 'claude/99-correctif', files: ['apps/x/a.ts'], specs, lines: 900, said });
  assert.equal(say('Renommer\n\nSans choix : renommage mécanique, aucun comportement ne change'), '');
  for (const empty of ['', 'Sans choix :', 'Sans choix : oui', 'Sans choix : <pourquoi>']) assert.notEqual(say(empty), '', empty);
});

test('un fichier durable est un signal, même pour une ligne ; son test ne l’est pas, une spec validée le couvre', () => {
  const on = (branch, files, said = '') =>
    commitRefusal({ branch, files, specs, lines: 1, said, durable: ['firestore.rules', 'src/stored*'] });
  assert.match(on('claude/99-acces', ['firestore.rules']), /fichiers durables \(firestore\.rules\)/);
  assert.equal(on('claude/99-acces', ['firestore.rules'], 'Sans choix : faute de frappe dans un commentaire'), '');
  assert.equal(on('claude/99-acces', ['src/stored.test.ts', 'src/a.ts']), '');
  assert.equal(on('claude/14-table', ['firestore.rules']), '');
});

test('un fix sans issue a sa branche claude/fix-<sujet>', () => {
  assert.equal(commit('claude/fix-marge-accueil', ['apps/x/Hub.module.css']), '');
  assert.match(commit('claude/fix-', ['apps/x/Hub.tsx']), /claude\/fix-<sujet>/);
});

test('« Sans choix » vaut pour la branche : dit dans un commit, il ne se redemande pas', () => {
  const root = mkdtempSync(join(tmpdir(), 'method-'));
  const g = (...args) => execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...args], { cwd: root, stdio: 'pipe' });
  g('init', '-q', '-b', 'main');
  g('commit', '-q', '--allow-empty', '-m', 'init');
  g('checkout', '-q', '-b', 'claude/fix-renommage');
  mkdirSync(join(root, '.claude'));
  writeFileSync(join(root, '.claude/method.json'), JSON.stringify({ durable: ['db.rules'] }));
  writeFileSync(join(root, 'db.rules'), 'a');
  assert.equal(hook(root, 'git add -A && git commit -m x').status, 2);
  const said = 'Sans choix : renommage mécanique partout';
  assert.equal(hook(root, `git add -A && git commit -m x -m "${said}"`).status, 0);
  g('add', '-A');
  g('commit', '-q', '-m', 'x', '-m', said);
  writeFileSync(join(root, 'db.rules'), 'b');
  assert.equal(hook(root, 'git commit -am y').status, 0);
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

// A throwaway repository on `claude/12-accueil`, its change in prototype (interface: *.tsx): `model.ts`
// (business) and `Hub.tsx` (interface) changed and not staged, `new.ts` untracked.
function prototypeRepo(settings = { prototype: { paths: ['**/*.tsx'] } }) {
  const root = mkdtempSync(join(tmpdir(), 'method-'));
  const g = (...args) => execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...args], { cwd: root, stdio: 'pipe' });
  g('init', '-q', '-b', 'main');
  writeFileSync(join(root, 'model.ts'), 'a\n');
  writeFileSync(join(root, 'Hub.tsx'), 'a\n');
  g('add', '.');
  g('commit', '-q', '-m', 'init');
  g('checkout', '-q', '-b', 'claude/12-accueil');
  mkdirSync(join(root, 'docs/changes/2026-12-07-accueil'), { recursive: true });
  writeFileSync(join(root, 'docs/changes/2026-12-07-accueil/spec.md'), '---\nstatus: prototype\nissue: 12\n---\n');
  mkdirSync(join(root, '.claude'));
  writeFileSync(join(root, '.claude/method.json'), JSON.stringify(settings));
  g('add', '.');
  g('commit', '-q', '-m', 'spec');
  writeFileSync(join(root, 'model.ts'), 'b\n');
  writeFileSync(join(root, 'Hub.tsx'), 'b\n');
  writeFileSync(join(root, 'new.ts'), 'b\n');
  return root;
}
const hook = (cwd, command) =>
  spawnSync('node', [join(import.meta.dirname, 'guard.mjs')], { input: JSON.stringify({ cwd, tool_input: { command } }), encoding: 'utf8' });

test('les formes courantes d’un commit sont lues : add dans la même commande, chemins nommés, -a où qu’il soit, options de git, cd', () => {
  const root = prototypeRepo();
  const elsewhere = mkdtempSync(join(tmpdir(), 'ailleurs-'));
  for (const [cwd, command] of [
    [root, 'git add model.ts && git commit -m x'],
    [root, 'git add -A; git commit -m x'],
    [root, 'git add new.ts Hub.tsx && git commit -m "x"'],
    [root, 'git commit model.ts -m x'],
    [root, 'git commit -m x -- model.ts'],
    [root, 'git commit -o model.ts -m x'],
    [root, 'git commit -m x -a'],
    [root, 'git commit -m "x" --all'],
    [root, 'git -c user.name=t commit -am x'],
    [root, 'git --no-pager commit -am x'],
    [elsewhere, `cd ${root} && git commit -am x`],
    [elsewhere, `git -C ${root} commit -am x`],
  ]) {
    const r = hook(cwd, command);
    assert.equal(r.status, 2, command);
    assert.match(r.stderr, /model\.ts|new\.ts/, command);
  }
  // Interface only: it may be recorded.
  for (const command of ['git add Hub.tsx && git commit -m x', 'git commit Hub.tsx -m "model.ts"'])
    assert.equal(hook(root, command).status, 0, command);
});

test('pas de faux refus : texte entre guillemets, --dry-run, commit-tree', () => {
  const root = prototypeRepo();
  execFileSync('git', ['add', 'model.ts'], { cwd: root });
  for (const command of [
    'gh pr create --title t --body "puis git commit -m x"',
    "echo 'git commit -am x'",
    'git commit --dry-run -m x',
    'git commit-tree HEAD^{tree} -m x',
    'git commit-graph write',
  ])
    assert.equal(hook(root, command).status, 0, command);
});

test('la documentation s’enregistre toujours : docs, .md, .gitignore, .claude, .vscode, modèles d’issue, et ce que le dépôt déclare', () => {
  const at = (files, settings) => commitRefusal({ branch: 'main', files, specs: [], lines: 0, ...settings });
  for (const f of ['docs/a.txt', 'README.md', '.gitignore', '.claude/settings.json', '.vscode/settings.json', '.github/ISSUE_TEMPLATE/bug.md'])
    assert.equal(at([f]), '', f);
  assert.match(at(['notes/x.txt']), /claude\/<issue>-<sujet>/);
  assert.equal(at(['notes/x.txt'], { docs: ['notes/**'] }), '');
});

test('la voie fix compte le code : ni fichiers de verrouillage ni documentation dans les 200 lignes', () => {
  const root = mkdtempSync(join(tmpdir(), 'method-'));
  const g = (...args) => execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...args], { cwd: root, stdio: 'pipe' });
  g('init', '-q', '-b', 'main');
  g('commit', '-q', '--allow-empty', '-m', 'init');
  g('checkout', '-q', '-b', 'claude/99-montee');
  const many = (n) => Array.from({ length: n }, (_, i) => `${i}\n`).join('');
  writeFileSync(join(root, 'package-lock.json'), many(500));
  mkdirSync(join(root, 'docs'));
  writeFileSync(join(root, 'docs/notes.md'), many(300));
  writeFileSync(join(root, 'package.json'), many(10));
  assert.equal(hook(root, 'git add -A && git commit -m x').status, 0);
  writeFileSync(join(root, 'big.ts'), many(250));
  const r = hook(root, 'git add -A && git commit -m x');
  assert.equal(r.status, 2);
  assert.match(r.stderr, /Signal.*260 lignes de code/);
});

test('une issue à plusieurs dossiers : celui qui n’est pas livré compte', () => {
  const specs = [
    { issue: '12', status: 'delivered', dir: 'docs/changes/2026-12-01-accueil' },
    { issue: '12', status: 'draft', dir: 'docs/changes/2026-12-07-accueil-suite' },
  ];
  assert.match(commitRefusal({ branch: 'claude/12-accueil', files: ['a.ts'], specs, lines: 1 }), /draft/);
  // One « oui » only: the refusal asks the single question, never the former second one.
  const why = commitRefusal({ branch: 'claude/12-accueil', files: ['a.ts'], specs, lines: 1 });
  assert.ok(why.includes('je la fige et j\'enchaîne le code'));
  assert.ok(!why.includes('Je passe la spec en validated ?'));
  assert.match(
    commitRefusal({ branch: 'claude/12-accueil', files: ['a.ts'], specs: [...specs].reverse(), lines: 1 }),
    /draft/,
  );
});

test('un message en heredoc n’est pas lu comme des commandes, et le commit qui le suit est bien lu', () => {
  const root = prototypeRepo();
  const message = "Le titre\n\ngit add -A && git commit -am x\ncd /tmp; git commit -a\nEOF2\n";
  assert.equal(hook(root, `git add Hub.tsx && git commit -q -F - <<'EOF'\n${message}EOF\n`).status, 0);
  assert.equal(hook(root, `git add Hub.tsx && git commit -m "$(cat <<'EOF'\n${message}EOF\n)"`).status, 0);
  const r = hook(root, `git add -A && git commit -q -F - <<-EOF\n${message}\tEOF\ngit status`);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /model\.ts/);
});

test('les redirections ne sont pas des chemins', async () => {
  const { withoutRedirections } = await import('./guard.mjs');
  assert.deepEqual(withoutRedirections(['git', 'commit', '-F', '-', '<<-EOF', '2>&1', '>', 'out.txt', '>>log', 'x.ts']), ['git', 'commit', '-F', '-', 'x.ts']);
});

test("l'envoi se juge dans le dépôt qu'il envoie (cd, git -C), et pas sur du texte (#6)", () => {
  const root = mkdtempSync(join(tmpdir(), 'method-push-'));
  const [livre, libre] = [join(root, 'livre'), join(root, 'libre')];
  for (const d of [livre, libre]) execFileSync('git', ['init', '-q', d]);
  mkdirSync(join(livre, '.claude'));
  writeFileSync(join(livre, '.claude/method.json'), JSON.stringify({ deliver: 'npm run deliver' }));
  const hook = (command, cwd) =>
    spawnSync('node', [join(import.meta.dirname, 'guard.mjs')], {
      input: JSON.stringify({ tool_input: { command }, cwd }),
      encoding: 'utf8',
    }).status;
  const push = 'git push';
  assert.equal(hook(`${push} -u origin claude/1-x`, livre), 2, 'le dépôt qui se livre');
  assert.equal(hook(`cd ${libre} && ${push} -u origin claude/1-x`, livre), 0, 'cd vers un dépôt libre');
  assert.equal(hook(`git -C ${libre} push -u origin claude/1-x`, livre), 0, 'git -C vers un dépôt libre');
  assert.equal(hook(`direnv exec . git -C ${libre} push -q origin claude/1-x`, livre), 0, 'direnv exec');
  assert.equal(hook(`cd ${livre} && ${push}`, libre), 2, 'cd vers le dépôt qui se livre');
  assert.equal(hook(`git -C ${libre} push origin main`, livre), 2, 'main reste interdit partout');
  assert.equal(hook(`gh issue create --body "ne pas faire ${push} à la main"`, livre), 0, 'du texte');
  assert.equal(hook(`git commit -q -F - <<'EOF'\n${push} refusé\nEOF\n`, libre), 0, 'un message en heredoc');
  assert.equal(hook('gh workflow run deploy.yml', libre), 2, 'relancer une publication');
  const home = spawnSync('node', [join(import.meta.dirname, 'guard.mjs')], {
    input: JSON.stringify({ tool_input: { command: `cd ~/libre && ${push}` }, cwd: livre }),
    env: { ...process.env, HOME: root },
  }).status;
  assert.equal(home, 0, 'cd ~/…');
});

test('les tests ne comptent pas dans les 200 lignes : 150 de code et 300 de test passent, 250 de code non', () => {
  const root = mkdtempSync(join(tmpdir(), 'method-'));
  const g = (...args) => execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...args], { cwd: root, stdio: 'pipe' });
  g('init', '-q', '-b', 'main');
  g('commit', '-q', '--allow-empty', '-m', 'init');
  g('checkout', '-q', '-b', 'claude/98-tests');
  const many = (n) => Array.from({ length: n }, (_, i) => `${i}\n`).join('');
  mkdirSync(join(root, 'tests'));
  mkdirSync(join(root, 'src/__tests__'), { recursive: true });
  mkdirSync(join(root, 'e2e'));
  writeFileSync(join(root, 'code.ts'), many(150));
  writeFileSync(join(root, 'code.test.ts'), many(100));
  writeFileSync(join(root, 'code.spec.ts'), many(50));
  writeFileSync(join(root, 'tests/a.ts'), many(50));
  writeFileSync(join(root, 'src/__tests__/b.ts'), many(50));
  writeFileSync(join(root, 'a.snap'), many(50));
  assert.equal(hook(root, 'git add -A && git commit -m x').status, 0);
  // what the repository declares in `tests` does not count either
  mkdirSync(join(root, '.claude'));
  writeFileSync(join(root, '.claude/method.json'), JSON.stringify({ tests: ['e2e/**'] }));
  writeFileSync(join(root, 'e2e/flow.ts'), many(100));
  assert.equal(hook(root, 'git add -A && git commit -m x').status, 0);
  writeFileSync(join(root, 'more.ts'), many(100));
  const r = hook(root, 'git add -A && git commit -m x');
  assert.equal(r.status, 2);
  assert.match(r.stderr, /Signal.*250 lignes de code/);
});
