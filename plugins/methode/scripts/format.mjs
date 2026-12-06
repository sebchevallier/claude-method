// Hook PostToolUse (Edit|Write) du plugin methode : met en forme le fichier qu'on vient de modifier, avec le
// formateur du dépôt (biome, sinon prettier, installés dans son node_modules). Sans formateur, ou pour un
// fichier qu'il ne prend pas, rien ne se passe ; le hook n'échoue jamais.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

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
