# method : la méthode du Terrier pour Claude Code

Un plugin Claude Code (et sa place de marché) qui porte une façon de construire : ce qu'on promet se prouve
par une commande, ce qu'on veut garder est contrôlé, et Claude ne pousse ni ne déploie de lui-même.

| Partie | Ce qu'elle fait |
| --- | --- |
| Compétence `prototype` | Ce qui se voit et n'est pas décidé : les écrans dans la vraie application, métier simulé, montrés avant / après et à toucher ; s'arrête au « oui », puis une retouche se livre en fix, un changement passe en spec |
| Compétence `change` | Spec à critères `AC-n` prouvés par une commande, plan en tranches, statuts `prototype` → `draft` → `validated` → `delivered` ; le « oui » se demande en clair |
| Compétence `fix` | Le petit correctif, ou la retouche d'interface validée au board : issue, test rouge d'abord, correction, contrôles, étiquette `fix` |
| Compétence `rules` | Le savoir en règles `docs/rules/*.yaml`, chacune avec un contrôle qui la fait tenir |
| Agent `verifier` | Relit une branche contre sa spec et les règles, sans le raisonnement de qui a codé ; sur un modèle léger, une seule fois, sans rejouer les preuves ; `verdict: ok` ou `refus` |
| `scripts/prove.mjs` | `<dossier>` : joue les preuves d'une spec ; `--check` : refuse une spec mal formée |
| Hook de démarrage (`routing.mjs`) | Au début de chaque session : les trois voies, charger la compétence avant d'agir, le « oui » qui se demande |
| Hook de ménage (`clean.mjs`) | Au début de chaque session : les branches fusionnées (supprimées sur le serveur, sans rien de plus en local) et leur worktree propre partent, la session assise sur l'une d'elles repart de la branche par défaut, mise à jour sans fusion. Rien qui ne soit sur le serveur ne se perd. Cocher « Automatically delete head branches » sur le dépôt GitHub |
| Hook de garde (`guard.mjs`) | L'envoi : refuse `git push` sur `main`, en force, `gh workflow run` / `gh run rerun`, et tout `git push` si le dépôt déclare sa livraison. L'enregistrement (`git commit`) : refuse du code hors d'une branche `claude/<issue>-<sujet>`, hors de `prototype.paths` pendant un prototype, avant le « oui » (spec en `draft`), et plus de 200 lignes sans dossier de changement |
| Hook d'état (`status.mjs`) | À la fin de chaque réponse, une ligne : la branche, ce qui n'est pas enregistré, ce qui n'est pas envoyé |
| Hook de mise en forme (`format.mjs`) | Met en forme chaque fichier modifié avec le formateur du dépôt (biome, sinon prettier), puis joue le contrôle `check` du dépôt sur ce fichier : ce qu'il refuse revient à Claude dès l'écriture, pas à la livraison |

## Ce que le dépôt déclare

`.claude/method.json` (`.claude/methode.json` est encore lu) :

```json
{
  "deliver": "npm run deliver",
  "check": "npm run -s comments:check -- {file}",
  "prototype": {
    "paths": ["**/*.tsx", "**/*.module.css", "packages/design-system/**", "tests/e2e/board/**"],
    "show": "npm run board -- --before --place <place>",
    "live": "npm run board -- --live"
  }
}
```

`check` (facultatif) : une commande jouée sur chaque fichier modifié, `{file}` remplacé par son chemin depuis la
racine ; elle rend 0 quand le fichier tient, sinon sa sortie dit à Claude quoi corriger. Rapide (20 s au plus) :
les règles qu'un fichier seul suffit à juger (langue des commentaires, noms), pas la suite de tests.

## Ce que la garde ne voit pas

La garde lit la commande et le dépôt, pas la conversation : elle ne sait pas qui a dit oui. Une session qui
écrirait elle-même `status: validated` dans une spec passerait. Le « oui » reste celui du propriétaire, demandé
en clair (« Je passe la spec en validated ? ») ; la documentation (`docs/`, `*.md`, `.gitignore`, `.claude/`,
`.vscode/`, `.github/ISSUE_TEMPLATE/`, et ce que `docs` ajoute dans `.claude/method.json`) s'enregistre toujours.

## Passer de methode à method

Le dépôt s'appelait `claude-methode` et le plugin `methode` jusqu'à la 0.3.1. Dans l'ordre :

1. Le dépôt est renommé en `claude-method` (fait le 07/12/2026 ; GitHub redirige l'ancienne adresse).
2. Dans chaque dépôt qui charge le plugin, `.claude/settings.json` : la place de marché `method`
   (`sebchevallier/claude-method`) et `"enabledPlugins": { "method@method": true }` ; renommer
   `.claude/methode.json` en `.claude/method.json` (l'ancien nom est encore lu).
3. Sur chaque poste : `/plugin marketplace update method` (ou retirer `methode` et ajouter `method`).

## Installer

Dans Claude Code :

```
/plugin marketplace add sebchevallier/claude-method
/plugin install method@method
```

Pour qu'un dépôt le charge partout (Claude Code sur le web compris), dans son `.claude/settings.json` :

```json
{
  "extraKnownMarketplaces": {
    "method": { "source": { "source": "github", "repo": "sebchevallier/claude-method" } }
  },
  "enabledPlugins": { "method@method": true }
}
```

Le hook de mise en forme utilise le formateur installé dans `node_modules` : sur le web, faire lancer
`npm ci` au démarrage de l'environnement.

## Tests

```
npm test
```

Licence MIT.
