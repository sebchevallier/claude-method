---
name: change
description: La méthode d'un changement qui demande un choix, touche un contrat, un schéma ou plusieurs familles : spec à critères AC prouvés par une commande, plan en tranches, prove, vérificateur. À lire avant d'écrire une spec, de coder un changement non trivial ou de déclarer qu'il est fini.
---

# Un changement, de l'issue à la fusion

Un changement qui demande un choix, touche un contrat, un schéma ou plusieurs familles a son dossier
`docs/changes/<AAAA-MM-JJ>-<sujet>/`, avec `spec.md` et `plan.md`. Un petit correctif sans choix nouveau suit la
voie **fix** (compétence `fix`). Ce qui se voit et n'est pas encore décidé passe d'abord par la voie **prototype**
(compétence `prototype`).

Après un prototype validé, la spec reprend son dossier : elle le cite (les écrans montrés, les décisions
tranchées), met **un critère par point visible** et liste dans « Décisions à prendre » tout ce qui s'en écarte.

## La spec

En tête :

```markdown
---
status: draft
issue: 123
---
```

Puis : Contexte (avec les preuves dans le code, `fichier:ligne`), Ce qui change pour les gens, Critères
d'acceptation, Hors périmètre, Décisions à prendre, Risques.

Un critère tient sur **une ligne**, sa preuve sur la suivante :

```markdown
- **AC-1** — Résultat observable, au présent.
  Preuve : `npx vitest run src/x.test.ts -t "nom du test" 2>&1 | grep -qE 'Tests +[1-9][0-9]* passed'`
```

- La preuve est une commande **déterministe, hors ligne**, qui rend 0 quand le critère tient ; jamais un
  déploiement ni un envoi.
- Le `grep` : Vitest rend 0 quand `-t` ne trouve aucun test ; sans lui, la preuve d'un test pas encore écrit
  passerait.
- Un critère de résultat **échoue avant** le changement : son test s'écrit d'abord, rouge. Un critère de
  non-régression le dit et passe avant comme après.
- L'IA est simulée dans les tests : on prouve ce que le code envoie, garantit et fait de la réponse, jamais le
  jugement du modèle.

## Les statuts

| Statut      | Quand                                                                                     |
| ----------- | ----------------------------------------------------------------------------------------- |
| `prototype` | les écrans se montrent, codés sur le métier simulé (compétence `prototype`) ; pas encore de critère |
| `draft`     | écrite, pas encore relue par le propriétaire                                              |
| `validated` | le propriétaire a dit oui ; les critères ne changent plus (les réviser : retour à draft) |
| `delivered` | toutes les preuves passent sur la branche à jour de `main` ; fusionné                    |

**Une spec `delivered` ne se réécrit pas** : ce qui la change (même demandé par le propriétaire) a sa propre spec, qui dit quels critères elle remplace ; dans l'ancienne, ces critères deviennent une ligne « remplacé par … » sans preuve.

## La branche

Une tâche = une branche **`claude/<numéro de l'issue>-<sujet>`** (jamais un nom tiré au hasard), créée depuis `main` à jour ; la pull request en brouillon dès le premier envoi. La session **dit sa branche et sa pull request** dès qu'elle les a, et dans chaque compte rendu. Un nom reçu tout fait (session sur le web) se renomme avant le premier envoi : `git branch -m claude/<issue>-<sujet>`.

## Le parcours

**Une session par tâche.** Le prototype a sa session ; après son « oui », la spec en `draft` s'écrit, puis le
prototype et la spec sont enregistrés et envoyés par la livraison (en brouillon) ; alors seulement `/clear`, et la
validation et le code se font dans une nouvelle session qui part du dossier du changement (tout y est, sur la
branche distante). Après la fusion, `/clear` avant
la tâche suivante : un contexte qui enchaîne les sujets se relit en entier à chaque appel.

1. L'issue, puis la spec et le plan en `draft`. **On ne code pas** avant `validated` : la garde du plugin refuse un
   commit de code quand la spec de la branche est en `draft`.

   **Le oui se demande en clair.** Une phrase d'élan (« on y va », « on fait la cible ») ou un accord sur autre
   chose n'est pas un « oui » à la spec. La session montre la spec et demande : « Je passe la spec en validated ? ».
   Seule la réponse à cette question fait passer la spec en `validated`.
2. Une tranche = un commit relisible seul, tests verts : le test du critère d'abord, puis le code. On joue les
   tests que la tranche touche ; la suite complète tourne une fois, à la livraison.
3. `node ${CLAUDE_PLUGIN_ROOT}/scripts/prove.mjs <dossier>` (ou `npm run prove -- <dossier>` si le dépôt l'a) :
   le tableau des critères ; tous tiennent avant de livrer.
4. La livraison du dépôt (`.claude/method.json` la nomme, par exemple `npm run deliver` : contrôles, attestation, envoi ; jamais un `git push` à la main), la pull request, puis l'agent **verifier**, **une seule fois**, quand la
   branche est sûre : on lui donne le dossier de la spec, la branche et le tableau de `prove` de la livraison (il
   ne rejoue ni les contrôles ni les preuves). Il rend `verdict: ok` ou `refus` ; ses écarts se corrigent dans un
   commit, une seule relivraison, sans le relancer pour un détail.
5. La fusion, à la demande du propriétaire seulement (`gh pr merge --squash --delete-branch`) ; la spec passe `delivered`. Le ménage git se fait seul au démarrage de la session suivante.

`node ${CLAUDE_PLUGIN_ROOT}/scripts/prove.mjs --check` refuse une spec sans statut connu, sans issue ou avec un
critère sans preuve : à brancher dans les contrôles du dépôt.

Une décision durable prise dans une spec va aussi dans `docs/adr/` et, si elle se contrôle, dans
`docs/rules/` (compétence `rules`).
