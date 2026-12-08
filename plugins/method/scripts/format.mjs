// PostToolUse hook (Edit|Write) of the method plugin: formats the file just changed with the repository's
// formatter (biome, else prettier, installed in its node_modules). Without a formatter, or for a file it does not
// take, nothing happens; the hook never fails.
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
