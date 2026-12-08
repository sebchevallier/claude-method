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
    `Une tâche qui enregistre du code = une issue et sa branche \`claude/<issue>-<sujet>\` ; une session peut traiter plusieurs demandes, et une question ou une remarque n'ouvre pas d'issue.${deliver} La garde du plugin refuse un commit qui sort de la voie.`,
    "Un seul « oui » par changement : le propriétaire juge les écrans (ou la spec, sans prototype) et répond à une seule question, posée en clair : « Les écrans sont bons : je fige la spec et j'enchaîne le code (et je fusionne si tout est vert) ? ». Une phrase d'élan (« on y va ») n'est pas un « oui » : la question se pose. Son oui peut donner la fusion (`merge: auto` dans la spec), jamais par défaut. Après le oui, la spec s'écrit et passe `validated` sans nouvelle question si elle n'ouvre aucune décision ; le code part à un agent au contexte neuf (outil Agent, `model: sonnet`), dans le même dossier, sans worktree, et la session l'attend sans écrire. Une session par tâche : `/clear` après une fusion seulement, pas entre le oui et le code. Le vérificateur une seule fois, sur la branche locale avant la livraison, avec le tableau de `prove`.",
    "Déléguer, dès que possible : un travail borné et décrit sans ambiguïté (un correctif dont on sait la cause, une mise à jour, une recherche ou un tri dans le code, une relecture) part à un agent Sonnet (outil Agent, `model: sonnet`, en arrière-plan ; `isolation: worktree` s'il écrit), avec un brief complet : voie, issue, branche, fichiers, ce qui est exclu. Plusieurs en parallèle s'ils sont indépendants. La session garde les choix, la relecture et la fusion, et vérifie ce qu'un agent rapporte avant de le dire.",
    "Autonomie : le propriétaire n'est pas là tout le temps. Ce qui est réversible et interne au dépôt se tranche seul et se dit après coup. Un défaut vu en passant (sur une autre branche, un autre sujet) se traite : sa propre issue, sa branche depuis `main`, la voie fix, sans attendre. Le ménage git est fait par le plugin au démarrage ; une pull request se fusionne avec `--delete-branch`. Restent au propriétaire : le « oui », l'essai, la prod, une dépense. La fusion : un fix se fusionne seul par la livraison une fois vert quand le dépôt la fait, sinon à sa demande ; un changement, sur son mandat (`merge: auto`) seulement.",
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
