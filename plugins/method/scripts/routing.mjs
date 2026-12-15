// SessionStart hook of the method plugin (hooks/hooks.json): at the start of each session, the session gets the
// question that picks the lane and the rule « load the lane's skill before acting ». A skill is only read if one thinks of it;
// this reminder does not depend on thinking of it. Never fails.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** What the session is told at its start, from the repository's settings (`.claude/method.json`). */
export function routingText(settings = {}) {
  const shown = [settings.prototype?.show, settings.prototype?.live].filter(Boolean).map((c) => `\`${c}\``);
  const screens = shown.length ? ` (${shown.join(', ')})` : '';
  const deliver = settings.deliver ? ` Livrer par \`${settings.deliver}\`, jamais par un \`git push\` à la main.` : '';
  return [
    'Méthode du dépôt (plugin method). Avant de modifier du code, une question : **reste-t-il un choix à faire, et de quelle nature ?** Puis charger la compétence de la voie, elle seule :',
    "- aucun choix → `method:fix` : on sait quel résultat obtenir et un retour en arrière suffirait à le défaire. Quelle que soit la taille.",
    "- un ajustement d'interface (espacement, couleur, taille, place, libellé, ordre, élément ajouté ou retiré sur un écran existant) → toujours `method:fix`, même décrit vaguement : le faire au mieux, montrer une capture, ajuster sur la même branche, livrer une fois.",
    `- un choix qui se voit → \`method:prototype\` : un nouvel écran ou un parcours repensé, rien de moins. On le montre${screens} et on attend le « oui ».`,
    "- un choix durable → `method:change` : données enregistrées, contrat, droits d'accès, dépense, ou comportement que le propriétaire voudrait trancher. Une spec, puis son « oui », puis le code.",
    "Dans le doute entre deux voies, la plus légère ; on en change dès qu'un choix apparaît. Une question ou une remarque n'ouvre ni issue ni branche.",
    `Branche : \`claude/<issue>-<sujet>\`, ou \`claude/fix-<sujet>\` pour un fix sans issue.${deliver}`,
    "Sobriété : la session fait le travail elle-même. Un agent seulement pour des travaux indépendants en parallèle, une sortie volumineuse, ou un œil neuf ; jamais pour un correctif dont on sait la cause. Lancer les tests touchés, la suite complète une seule fois, à la livraison. Ne pas relire ce qu'on vient d'écrire. Un compte rendu court. `/clear` entre deux sujets sans rapport.",
    "Rester dans la demande : un défaut vu en passant se note en une ligne dans le compte rendu, et ne se corrige que s'il bloque ou si le propriétaire le demande.",
    "Ce qui est réversible et interne au dépôt se tranche seul et se dit après coup. Restent au propriétaire : le « oui », l'essai, la prod, une dépense, la fusion d'un changement (sauf `merge: auto`).",
  ].join('\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let settings = {};
  const dir = process.env.CLAUDE_PROJECT_DIR || process.cwd();
  for (const name of ['.claude/method.json', '.claude/methode.json'])
    try {
      settings = JSON.parse(readFileSync(join(dir, name), 'utf8'));
      break;
    } catch {}
  process.stdout.write(
    JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: routingText(settings) } }),
  );
}
