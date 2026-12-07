# methode : la méthode du Terrier pour Claude Code

Un plugin Claude Code (et sa place de marché) qui porte une façon de construire : ce qu'on promet se prouve
par une commande, ce qu'on veut garder est contrôlé, et Claude ne pousse ni ne déploie de lui-même.

| Partie | Ce qu'elle fait |
| --- | --- |
| Compétence `changement` | Spec à critères `AC-n` prouvés par une commande, plan en tranches, statuts `draft` → `validated` → `delivered` |
| Compétence `voie-courte` | Le petit correctif : issue, test rouge d'abord, correction, contrôles, étiquette `fix` |
| Compétence `regles` | Le savoir en règles `docs/rules/*.yaml`, chacune avec un contrôle qui la fait tenir |
| Agent `verificateur` | Relit une branche contre sa spec et les règles, sans le raisonnement de qui a codé ; `verdict: ok` ou `refus` |
| `scripts/prove.mjs` | `<dossier>` : joue les preuves d'une spec ; `--check` : refuse une spec mal formée |
| Hook de garde | Refuse `git push` sur `main`, en force, et `gh workflow run` / `gh run rerun` ; si le dépôt déclare sa livraison dans `.claude/methode.json` (`{ "deliver": "npm run deliver" }`), refuse tout `git push` direct |
| Hook d’état | À la fin de chaque réponse, une ligne : la branche, ce qui n’est pas enregistré, ce qui n’est pas envoyé |
| Hook de mise en forme | Met en forme chaque fichier modifié avec le formateur du dépôt (biome, sinon prettier) |

## Installer

Dans Claude Code :

```
/plugin marketplace add sebchevallier/claude-methode
/plugin install methode@methode
```

Pour qu'un dépôt le charge partout (Claude Code sur le web compris), dans son `.claude/settings.json` :

```json
{
  "extraKnownMarketplaces": {
    "methode": { "source": { "source": "github", "repo": "sebchevallier/claude-methode" } }
  },
  "enabledPlugins": { "methode@methode": true }
}
```

Le hook de mise en forme utilise le formateur installé dans `node_modules` : sur le web, faire lancer
`npm ci` au démarrage de l'environnement.

## Tests

```
node --test plugins/methode/scripts/*.test.mjs
```

Licence MIT.
