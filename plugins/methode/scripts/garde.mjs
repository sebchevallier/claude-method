// Hook PreToolUse (Bash) du plugin methode (hooks/hooks.json) : refuse ce que les règles interdisent
// pousser sur main, pousser en force, relancer soi-même une publication.
// Reçoit le JSON de l'outil sur l'entrée ; sort 2 avec la raison pour refuser, 0 sinon.
import { readFileSync } from 'node:fs';

/** Why a shell command is refused, or '' when it may run. */
export function refusal(command) {
  const c = ` ${command.replace(/\s+/g, ' ')} `;
  if (/ git push\b/.test(c)) {
    if (/ (--force|--force-with-lease|-f)( |=)/.test(c) || / \+\S/.test(c.split(' git push')[1] ?? ''))
      return 'Pousser en force est interdit.';
    if (/ git push( -\S+)* \S+ (\S+:)?(main|master)\b/.test(c) || / HEAD:(main|master)\b/.test(c))
      return 'Pousser sur main est interdit : une branche et une pull request.';
  }
  if (/ gh (workflow run|run rerun)\b/.test(c))
    return 'Relancer soi-même une publication est interdit : on ne déploie que main, à la demande du propriétaire.';
  return '';
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let command = '';
  try {
    command = JSON.parse(readFileSync(0, 'utf8')).tool_input?.command ?? '';
  } catch {
    process.exit(0);
  }
  const why = refusal(command);
  if (why) {
    process.stderr.write(`Refusé par le hook du dépôt : ${why}\n`);
    process.exit(2);
  }
}
