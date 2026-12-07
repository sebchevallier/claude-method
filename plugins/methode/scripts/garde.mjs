// Hook PreToolUse (Bash) du plugin methode (hooks/hooks.json) : refuse ce que la méthode interdit :
// pousser sur main, pousser en force, relancer soi-même une publication ; et, quand le dépôt déclare sa
// livraison dans `.claude/methode.json` (`{ "deliver": "npm run deliver" }`), tout `git push` direct :
// on livre par cette commande (contrôles, attestation, envoi), jamais en poussant à la main.
// Reçoit le JSON de l'outil sur l'entrée ; sort 2 avec la raison pour refuser, 0 sinon.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Why a shell command is refused, or '' when it may run. `deliver`: the repository's delivery command. */
export function refusal(command, { deliver = '' } = {}) {
  const c = ` ${command.replace(/\s+/g, ' ')} `;
  if (/ git push\b/.test(c)) {
    if (/ (--force|--force-with-lease|-f)( |=)/.test(c) || / \+\S/.test(c.split(' git push')[1] ?? ''))
      return 'Pousser en force est interdit.';
    if (/ git push( -\S+)* \S+ (\S+:)?(main|master)\b/.test(c) || / HEAD:(main|master)\b/.test(c))
      return 'Pousser sur main est interdit : une branche et une pull request.';
    if (deliver)
      return `Ce dépôt se livre par \`${deliver}\` (contrôles, attestation, envoi) : pas de git push à la main.`;
  }
  if (/ gh (workflow run|run rerun)\b/.test(c))
    return 'Relancer soi-même une publication est interdit : on ne déploie que main, à la demande du propriétaire.';
  return '';
}

/** The repository's own settings for the method (`.claude/methode.json`), or none. */
export function settingsOf(dir) {
  try {
    return JSON.parse(readFileSync(join(dir, '.claude/methode.json'), 'utf8'));
  } catch {
    return {};
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let input = {};
  try {
    input = JSON.parse(readFileSync(0, 'utf8'));
  } catch {
    process.exit(0);
  }
  const dir = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
  const why = refusal(input.tool_input?.command ?? '', settingsOf(dir));
  if (why) {
    process.stderr.write(`Refusé par le plugin methode : ${why}\n`);
    process.exit(2);
  }
}
