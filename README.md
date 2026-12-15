# method : la méthode du Terrier pour Claude Code

Un plugin Claude Code (et sa place de marché) qui porte une façon de construire : ce qu'on promet se prouve
par une commande, ce qu'on veut garder est contrôlé, et Claude ne pousse ni ne déploie de lui-même.

**La voie dépend du choix qui reste, pas de la taille** : aucun, `fix` ; un nouvel écran ou un parcours repensé,
`prototype` ; un choix durable, `change`.

| Partie | Ce qu'elle fait |
| --- | --- |
| Compétence `prototype` | Ce qui se voit et n'est pas décidé : les écrans dans la vraie application, métier simulé, montrés avant / après et à toucher ; s'arrête à un seul « oui » : une retouche se livre en fix, un changement passe en spec validée sans autre question, et le code part à un agent au contexte neuf |
| Compétence `change` | Spec à critères `AC-n` prouvés par une commande, plan en tranches, statuts `prototype` → `draft` → `validated` → `delivered` ; un seul « oui » par changement, qui peut donner la fusion (`merge: auto`), demandé en clair ; prove, vérificateur, puis une seule livraison |
| Compétence `fix` | Tout ce qui ne laisse aucun choix, quelle que soit la taille, et tout ajustement d'un écran existant : une preuve à la mesure du risque, une seule livraison, étiquette `fix` |
| Compétence `rules` | Le savoir en règles `docs/rules/*.yaml`, chacune avec un contrôle qui la fait tenir |
| Agent `verifier` | Relit une branche contre sa spec et les règles, sans le raisonnement de qui a codé ; sur un modèle léger, une seule fois, sans rejouer les preuves ; `verdict: ok` ou `refus` |
| `scripts/prove.mjs` | `<dossier>` : joue les preuves d'une spec ; `--check` : refuse une spec mal formée |
| Hook de démarrage (`routing.mjs`) | Au début de chaque session, en quelques lignes : la voie selon le choix qui reste (aucun, visible, durable), la session qui travaille elle-même, rester dans la demande |
| Hook de ménage (`clean.mjs`) | Au début de chaque session : les branches fusionnées (supprimées sur le serveur, sans rien de plus en local) et leur worktree propre partent, la session assise sur l'une d'elles repart de la branche par défaut, mise à jour sans fusion. Rien qui ne soit sur le serveur ne se perd. Cocher « Automatically delete head branches » sur le dépôt GitHub |
| Hook de garde (`guard.mjs`) | L'envoi : refuse `git push` sur `main`, en force, `gh workflow run` / `gh run rerun`, et tout `git push` si le dépôt déclare sa livraison, sauf la suppression d'une branche autre que `main` (`--delete`, `:branche`). L'enregistrement (`git commit`) : refuse du code hors d'une branche `claude/<issue>-<sujet>` ou `claude/fix-<sujet>`, hors de `prototype.paths` pendant un prototype, avant le « oui » (spec en `draft`), et, sans dossier de changement, un fichier `durable` ou plus de 200 lignes de code (tests, documentation et fichiers de verrouillage exclus) tant que le message ne dit pas « Sans choix : pourquoi » |
| Hook d'état (`status.mjs`) | À la fin de chaque réponse, une ligne : la branche, ce qui n'est pas enregistré, ce qui n'est pas envoyé |
| Hook de mise en forme | Met en forme chaque fichier modifié avec le formateur du dépôt (biome, sinon prettier) |

## Ce que le dépôt déclare

`.claude/method.json` (`.claude/methode.json` est encore lu) :

```json
{
  "deliver": "npm run deliver",
  "durable": ["firestore.rules", "src/model/stored.ts"],
  "prototype": {
    "paths": ["**/*.tsx", "**/*.module.css", "packages/design-system/**", "tests/e2e/board/**"],
    "show": "npm run board -- --before --place <place>",
    "live": "npm run board -- --live"
  }
}
```

`durable` (liste de motifs, facultative) : les fichiers coûteux à défaire, schémas enregistrés, droits d'accès,
contrats. Y toucher dans un fix demande une ligne « Sans choix : pourquoi » dans le message du commit.

Les fichiers de test ne comptent pas dans les 200 lignes : `**/*.test.*`, `**/*.spec.*`, `tests/**`,
`**/__tests__/**`, `**/__snapshots__/**`, `**/*.snap`, plus les motifs de `tests` (liste) dans
`.claude/method.json`.

## Ce que la garde ne voit pas

La garde lit la commande et le dépôt, pas la conversation : elle ne sait pas qui a dit oui. Une session qui
écrirait elle-même `status: validated` dans une spec passerait. Le « oui » reste celui du propriétaire, demandé
en clair (« Les écrans sont bons : je fige la spec et j'enchaîne le code (et je fusionne si tout est vert) ? ») ; la documentation (`docs/`, `*.md`, `.gitignore`, `.claude/`,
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
