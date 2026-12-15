---
name: change
description: La méthode d'un changement qui porte un choix durable (données enregistrées, contrat, droits d'accès, dépense, comportement à trancher) : spec à critères AC prouvés par une commande, plan en tranches, prove, vérificateur. À lire avant d'écrire une spec, de coder un tel changement ou de déclarer qu'il est fini.
---

# Un changement, de l'issue à la fusion

Un changement qui porte un **choix durable** (coûteux à défaire, ou que le propriétaire voudrait trancher) a son
dossier `docs/changes/<AAAA-MM-JJ>-<sujet>/`, avec `spec.md`, et `plan.md` s'il faut plusieurs tranches. Sans choix, même
grand ou dans plusieurs familles, il suit la voie **fix** (compétence `fix`). La spec est à la mesure du choix : deux
critères et dix lignes suffisent souvent. Ce qui se voit et n'est pas encore décidé passe d'abord par la voie **prototype**
(compétence `prototype`).

Après un prototype validé (son oui unique, voir « Le parcours »), la spec reprend son dossier : elle le cite
(les écrans montrés, les décisions tranchées), met **un critère par point visible** et liste dans « Décisions à
prendre » tout ce qui s'en écarte. Si le propriétaire a donné la fusion avec son oui, l'en-tête porte
`merge: auto`.

## La spec

En tête :

```markdown
---
status: draft
issue: 123
---
```

`merge: auto` s'ajoute à l'en-tête seulement quand le propriétaire a donné la fusion avec son oui ; toute
autre valeur est refusée par `prove --check`.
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
| `draft`     | écrite, le propriétaire n'a pas encore dit oui                                            |
| `validated` | le propriétaire a dit oui ; modifier ou retirer un critère la renvoie en `draft` ; en ajouter un plus strict, non (voir ci-dessous) |
| `delivered` | toutes les preuves passent sur la branche à jour de `main` ; fusionné                    |

**Un critère ajouté** : en codant, on découvre parfois un critère plus strict que ceux de la spec. L'ajouter
(avec sa preuve) la spec reste `validated` ; le compte rendu le dit. Modifier ou retirer un critère la renvoie en `draft`, et
le oui se redemande.

**Une spec `delivered` ne se réécrit pas** : ce qui la change (même demandé par le propriétaire) a sa propre spec, qui dit quels critères elle remplace ; dans l'ancienne, ces critères deviennent une ligne « remplacé par … » sans preuve.

## La branche

Une tâche = une branche **`claude/<numéro de l'issue>-<sujet>`** (jamais un nom tiré au hasard), créée depuis `main` à jour ; la pull request en brouillon dès le premier envoi. La session **dit sa branche et sa pull request** dès qu'elle les a, et dans chaque compte rendu. Un nom reçu tout fait (session sur le web) se renomme avant le premier envoi : `git branch -m claude/<issue>-<sujet>`.

## Le parcours

**Un seul oui par changement.** Le propriétaire juge les écrans (compétence `prototype`) ou la spec, et répond à
une seule question, posée en clair. Après un prototype :
« Les écrans sont bons : je fige la spec et j'enchaîne le code (et je fusionne si tout est vert) ? ».
Sans prototype, la spec en `draft` est montrée : « La spec est bonne : je la fige et j'enchaîne le code (et je fusionne si tout est vert) ? ». Son oui peut donner la fusion, jamais par défaut : la spec porte alors `merge: auto`.

1. L'issue, puis la spec et le plan. **On ne code pas** avant `validated` : la garde du plugin refuse un commit de
   code quand la spec de la branche est en `draft`.

   **Le oui se demande en clair.** Une phrase d'élan (« on y va », « on fait la cible ») ou un accord sur autre
   chose n'est pas un « oui ». Après le oui, la spec s'écrit (un critère par point visible) et passe `validated`
   **sans nouvelle question** si elle n'ouvre aucune décision nouvelle ; une décision nouvelle repose la
   question.
2. La session code elle-même quand son contexte est léger. S'il est chargé (captures d'un prototype, longue
   discussion) et que le code prend plusieurs tranches, il part à un **agent au contexte neuf** (outil Agent,
   `model: sonnet`), dans le même dossier, sans worktree, qui réinstallerait les dépendances. La session l'attend sans écrire, avec un brief complet : issue, branche, dossier de la spec, ce
   qui est exclu. Pas de `/clear` entre le oui et le code.
3. Une tranche = un commit relisible seul, tests verts : le test du critère d'abord, puis le code. On joue les
   tests que la tranche touche ; la suite complète tourne une fois, à la livraison.
4. `node ${CLAUDE_PLUGIN_ROOT}/scripts/prove.mjs <dossier>` (ou `npm run prove -- <dossier>` si le dépôt l'a) :
   le tableau des critères ; tous tiennent. Puis l'agent **verifier**, **une seule fois**, sur la branche locale
   et avant la livraison : on lui donne le dossier de la spec, la branche et le tableau de `prove` (il ne rejoue ni les
   contrôles ni les preuves). Il rend `verdict: ok` ou `refus` ; ses écarts se corrigent dans des commits, sans le
   relancer pour un détail. Un refus coûte ainsi une correction, pas une livraison.
5. **Une seule livraison**, une fois le vérificateur ok : la livraison du dépôt (`.claude/method.json` la
   nomme, par exemple `npm run deliver` : contrôles, attestation, envoi ; jamais un `git push` à la main) et la pull request.
6. La fusion : avec `merge: auto`, une fois la CI verte et le vérificateur ok (`gh pr merge --squash
   --delete-branch`) ; sinon à la demande du propriétaire seulement. La spec passe `delivered`. Elle part en prod
   la nuit suivante : l'essai se regarde avant. Après la fusion, `/clear` avant la tâche suivante : un contexte
   qui enchaîne les sujets se relit en entier à chaque appel. Le ménage git se fait seul au démarrage de la
   session suivante.

`node ${CLAUDE_PLUGIN_ROOT}/scripts/prove.mjs --check` refuse une spec sans statut connu, sans issue, avec un `merge` autre
que `auto` ou avec un critère sans preuve : à brancher dans les contrôles du dépôt.

Une décision durable prise dans une spec va aussi dans `docs/adr/` et, si elle se contrôle, dans
`docs/rules/` (compétence `rules`).
