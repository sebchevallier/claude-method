// Hook PostToolUse (Edit|Write) du plugin method : met en forme le fichier qu'on vient de modifier, avec le
// formateur du dépôt (biome, sinon prettier, installés dans son node_modules), puis joue le contrôle que le dépôt
// déclare pour un fichier (`.claude/method.json` → `"check": "npm run -s comments:check -- {file}"`) : ce qu'il
// refuse revient tout de suite à Claude (sortie 2), au lieu d'attendre la livraison. Sans formateur ni contrôle,
// ou pour un fichier qu'ils ne prennent pas, rien ne se passe.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { settingsOf } from './guard.mjs';

/** The repository's check for one file, `{file}` replaced by its path from the root; null without one. */
export function fileCheck(settings, file) {
  const check = typeof settings?.check === 'string' ? settings.check : '';
  if (!check.includes('{file}')) return null;
  return check.replaceAll('{file}', `'${file.replaceAll("'", "'\\''")}'`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const root = resolve(process.env.CLAUDE_PROJECT_DIR || process.cwd());
  let file = '';
  try {
    const input = JSON.parse(readFileSync(0, 'utf8'));
    file = input.tool_response?.filePath ?? input.tool_input?.file_path ?? '';
  } catch {}
  const bin = (name) => join(root, 'node_modules/.bin', name);
  if (file.startsWith(root) && /\.(ts|tsx|js|mjs|cjs|jsx|json|jsonc|css|md|yaml|yml|html)$/.test(file)) {
    const run = (cmd, args) => spawnSync(cmd, args, { cwd: root, stdio: 'ignore', timeout: 20_000 });
    if (existsSync(bin('biome'))) {
      if (/\.(ts|tsx|js|mjs|cjs|jsx|json|jsonc|css)$/.test(file))
        run(bin('biome'), ['format', '--write', '--no-errors-on-unmatched', file]);
    } else if (existsSync(bin('prettier'))) run(bin('prettier'), ['--write', '--ignore-unknown', file]);
  }
  const command = file.startsWith(root) ? fileCheck(settingsOf(root), relative(root, file)) : null;
  if (command) {
    const r = spawnSync('sh', ['-c', command], { cwd: root, encoding: 'utf8', timeout: 20_000 });
    if (r.status !== 0 && r.status !== null) {
      process.stderr.write(`${r.stdout ?? ''}${r.stderr ?? ''}`.trim() || `Contrôle refusé : ${command}`);
      process.exit(2);
    }
  }
}
