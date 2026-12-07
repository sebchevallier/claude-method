---
name: fix
description: La voie fix, celle d'un petit correctif (moins de 200 lignes, sans choix nouveau) : issue, test rouge d'abord, correction, mise en forme, contrôles, étiquette fix. À lire avant de corriger un bogue ou une retouche.
---

# La voie fix

Un correctif de **moins de 200 lignes**, **sans choix nouveau** (pas de contrat, de schéma ni de décision
touchés), n'a pas de spec. Sinon : compétence `change` (ou `prototype` si ce qui se voit n'est pas encore décidé). La garde du plugin refuse,
sur une branche sans dossier de changement, un commit qui la porterait au-delà de 200 lignes.

1. Une issue (une demande = une issue), puis une branche `claude/<issue>-<sujet>` depuis `main` à jour ; la session dit sa branche et sa pull request.
2. **Un test qui échoue avant** : il montre le défaut, rouge.
3. La correction, qui le rend vert ; rien d'autre dans le même commit.
4. La mise en forme et les corrections automatiques du dépôt (`npm run fix` s'il existe).
5. Tous les contrôles du dépôt (`npm run check`, ou sa livraison : `npm run deliver`).
6. La pull request porte l'étiquette **fix** ; elle se fusionne à la demande du propriétaire.

Les petites retouches se groupent dans une seule pull request en brouillon.

Si la correction grossit, touche un contrat ou demande de trancher : arrêter, et passer par une spec (ou un prototype).
