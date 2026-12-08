---
name: fix
description: La voie fix, celle d'un petit correctif (moins de 200 lignes, sans choix nouveau) : issue, test rouge d'abord, correction, mise en forme, contrôles, étiquette fix. À lire avant de corriger un bogue ou une retouche.
---

# La voie fix

Un correctif de **moins de 200 lignes**, **sans choix nouveau** (pas de contrat, de schéma ni de décision
touchés), n'a pas de spec. Sinon : compétence `change` (ou `prototype` si ce qui se voit n'est pas encore décidé). La garde du plugin refuse,
sur une branche sans dossier de changement, un commit qui la porterait au-delà de 200 lignes de code (les tests, la documentation et les fichiers de verrouillage ne comptent pas).

1. Une issue (celle de la tâche : une remarque ou une question n'en ouvre pas), puis une branche `claude/<issue>-<sujet>` depuis `main` à jour ; la session dit sa branche et sa pull request.
2. **Un test qui échoue avant** : il montre le défaut, rouge.
3. La correction, qui le rend vert ; rien d'autre dans le même commit.
4. La mise en forme et les corrections automatiques du dépôt (`npm run fix` s'il existe).
5. Tous les contrôles du dépôt (`npm run check`, ou sa livraison : `npm run deliver`).
6. La pull request porte l'étiquette **fix** ; elle se fusionne seule par la livraison une fois verte, quand la livraison du dépôt le fait ; sinon à la demande du propriétaire (`gh pr merge --squash --delete-branch`). Le reste du ménage (branches fusionnées, worktrees, `main` à jour) se fait seul au démarrage de la session suivante.

Une **retouche d'interface** validée sur le board (compétence `prototype`, « Je livre la retouche en fix ? »)
prend aussi cette voie : le dossier du prototype s'efface, ses tests sont ceux des points qui se mesurent,
l'avant / après accepté vaut pour le reste.

Un défaut vu en passant, pendant une autre tâche ou sur une autre branche, ne se contente pas d'être signalé : il prend cette voie, avec sa propre issue et sa branche depuis `main`, sans attendre le propriétaire ; la session le dit dans son compte rendu.

Pas de vérificateur ni de spec : pour un petit correctif, le circuit complet coûte un ordre de grandeur de plus
sans rien prouver de plus que le test et les contrôles.

Les petites retouches se groupent dans une seule pull request en brouillon.

Si la correction grossit, touche un contrat ou demande de trancher : arrêter, et passer par une spec (ou un prototype).
