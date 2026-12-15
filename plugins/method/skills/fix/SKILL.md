---
name: fix
description: La voie fix, quand il ne reste aucun choix à faire : bogue, retouche décrite, renommage, mise à jour, nettoyage, quelle que soit la taille. La preuve suit le risque, une seule livraison. À lire avant de corriger un bogue ou de faire une retouche.
---

# La voie fix

Pour ce qui ne laisse **aucun choix** : on sait quel résultat obtenir, et un retour en arrière suffirait à le
défaire. Le nombre de lignes ne décide pas : un renommage dans 40 fichiers est un fix, trois lignes qui changent
une donnée enregistrée n'en sont peut-être pas un.

## Le parcours

1. **La branche**, depuis `main` à jour : `claude/<issue>-<sujet>` si l'issue existe ou si le défaut mérite une
   trace (signalé par quelqu'un, cause à retenir) ; sinon `claude/fix-<sujet>`, sans issue.
2. **La preuve, selon ce qui change** :

   | Ce qui change | La preuve |
   | --- | --- |
   | un comportement (bogue, calcul, règle) | un test qui échoue avant, rouge, puis vert |
   | rien de visible (renommage, nettoyage, mise à jour) | les tests existants |
   | un texte, une couleur, un espacement | les contrôles ; une capture si l'œil doit juger |

3. **La correction**, rien d'autre. Pendant le travail, les seuls tests touchés.
4. **Une seule livraison**, celle du dépôt (`npm run deliver -- --fix` s'il l'a) : elle joue tous les contrôles ; ne pas
   les lancer avant. La pull request porte l'étiquette **fix** et se fusionne seule, une fois verte, quand la livraison du dépôt le fait ;
   sinon à la demande du propriétaire (`gh pr merge --squash --delete-branch`).

La session fait tout elle-même : ni agent, ni spec. Pas de vérificateur. Les petites retouches demandées ensemble font une seule
branche et une seule livraison.

## L'ajustement d'interface

Espacement, couleur, taille, place, libellé, ordre, élément ajouté ou retiré sur un écran existant : toujours un fix, même
décrit vaguement. Ni prototype, ni board avant / après, ni liste de décisions, ni question préalable.

1. Le faire au mieux, avec les composants et les jetons existants.
2. Montrer **une** capture de l'écran touché, et dire en une phrase ce qui a été choisi.
3. Les retours s'appliquent sur la même branche, sans rien relancer d'autre.
4. Livrer une fois, quand le propriétaire est content. S'il a demandé la retouche sans vouloir la voir, livrer directement.

## Les signaux

La garde demande une explication quand un fix touche un fichier `durable` du dépôt (`.claude/method.json`) ou
dépasse 200 lignes de code. Ce n'est pas un refus de la voie : s'il n'y a pas de choix, le message du commit le dit,
`Sans choix : renommage mécanique, aucun comportement ne change`. Jamais une formule vide : s'il faut
chercher ses mots, il y a un choix.

S'arrêter et changer de voie dès que deux solutions se défendent et que le propriétaire voudrait trancher.

Une **retouche d'interface** acceptée en prototype finit aussi ici : le dossier du prototype s'efface, un test
par point qui se mesure, l'avant / après accepté vaut pour le reste.
