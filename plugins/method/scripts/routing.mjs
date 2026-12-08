// SessionStart hook of the method plugin (hooks/hooks.json): at the start of each session, the session gets the
// three lanes and the rule « load the lane's skill before acting ». A skill is only read if one thinks of it;
// this reminder does not depend on thinking of it. Never fails.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** What the session is told at its start, from the repository's settings (`.claude/method.json`). */
export function routingText(settings = {}) {
  const show = settings.prototype?.show ? ` (\`${settings.prototype.show}\`` : '';
  const live = settings.prototype?.live ? `${show ? ', ' : ' ('}\`${settings.prototype.live}\`` : '';
  const deliver = settings.deliver ? ` La livraison passe par \`${settings.deliver}\`, jamais par un \`git push\` à la main.` : '';
  return [
    'Méthode du dépôt (plugin method). Avant toute modification, choisir la voie et charger sa compétence :',
    `- prototype (compétence \`method:prototype\`) : ce qu'on voit change, ou le choix n'est pas fait. Les écrans dans la vraie application, métier simulé, montrés au propriétaire${show}${live}${show || live ? ')' : ''} ; rien de plus avant son « oui ». Après le « oui », une retouche (l'interface seulement) se livre par la voie fix, sans spec ; ce qui demande du métier ou un choix durable passe en spec.`,
    "- change (compétence `method:change`) : un choix, un contrat, un schéma, plusieurs familles. Issue, spec et plan en draft ; pas de code avant `validated`.",
    '- fix (compétence `method:fix`) : moins de 200 lignes, sans choix nouveau. Issue, test rouge d’abord, correction.',
    `Une tâche qui enregistre du code = une issue et sa branche \`claude/<issue>-<sujet>\` ; une session peut traiter plusieurs demandes, et une question ou une remarque n'ouvre pas d'issue. Une phrase d'élan (« on y va ») n'est pas un « oui » : demander « Je passe la spec en validated ? ».${deliver} La garde du plugin refuse un commit qui sort de la voie.`,
    "Une session par tâche : après le « oui » d'un prototype qui passe en spec, une fois le prototype et la spec en draft enregistrés et envoyés (la livraison, en brouillon ; branche et pull request dites), ou après une fusion, proposer `/clear` ; la suite repart du dossier du changement, qui doit donc être sur la branche distante. Le vérificateur une seule fois, sur une branche sûre, avec le tableau de `prove`.",
    "Déléguer, dès que possible : un travail borné et décrit sans ambiguïté (un correctif dont on sait la cause, une mise à jour, une recherche ou un tri dans le code, une relecture) part à un agent Sonnet (outil Agent, `model: sonnet`, en arrière-plan ; `isolation: worktree` s'il écrit), avec un brief complet : voie, issue, branche, fichiers, ce qui est exclu. Plusieurs en parallèle s'ils sont indépendants. La session garde les choix, la relecture et la fusion, et vérifie ce qu'un agent rapporte avant de le dire.",
    "Autonomie : le propriétaire n'est pas là tout le temps. Ce qui est réversible et interne au dépôt se tranche seul et se dit après coup. Un défaut vu en passant (sur une autre branche, un autre sujet) se traite : sa propre issue, sa branche depuis `main`, la voie fix, sans attendre. Le ménage git est fait par le plugin au démarrage ; une pull request se fusionne avec `--delete-branch`. Restent au propriétaire : le « oui » d'un prototype ou d'une spec, la fusion, l'essai, la prod, une dépense.",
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
