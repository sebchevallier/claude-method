---
status: validated
merge: auto
issue: 21
---

# Un seul oui par changement, une seule livraison, les tests hors de la limite du fix

## Contexte

Demande du propriétaire (08/12/2026) : un cycle plus rapide, aussi sûr, plus économe en tokens. Sur `main` (0.7.3), un changement issu d'un prototype s'arrête quatre fois pour le propriétaire et joue deux ou trois livraisons complètes :

- **deux « oui »** : « Je passe le prototype en spec ? » (`plugins/method/skills/prototype/SKILL.md:55`), puis « Je passe la spec en validated ? » dans une autre session (`plugins/method/skills/change/SKILL.md:73`) ;
- **un `/clear` au milieu**, précédé d'une livraison du brouillon pour ne rien perdre (`skills/prototype/SKILL.md:58-61`, `skills/change/SKILL.md:63-66`, `scripts/routing.mjs:18`) ;
- **la livraison avant le vérificateur** (`skills/change/SKILL.md:79-82`) : un refus coûte une deuxième livraison complète ;
- **la fusion attend le propriétaire**, même pour un fix (`skills/fix/SKILL.md:17`, `skills/change/SKILL.md:83`), alors que la livraison de l'application fusionne déjà un fix une fois vert (`npm run deliver -- --fix`, règle LIV-7 de weasels) ;
- **la limite des 200 lignes compte les tests** (`scripts/guard.mjs:321` : seuls la documentation et les fichiers de verrouillage sont exclus), alors que la voie fix exige un test rouge d'abord : un bon test fait basculer un petit correctif en spec ;
- **toucher un critère renvoie en draft** (`skills/change/SKILL.md:52`), même pour en ajouter un plus strict découvert en codant.

Ce qui ne bouge pas : la preuve par commande, le test rouge d'abord, la garde, le vérificateur au contexte neuf, une fois.

## Ce qui change pour le propriétaire

- **Un seul arrêt par changement** : il juge les écrans (ou la spec, sans prototype) et répond à une seule question, qui peut aussi donner la fusion : « Les écrans sont bons : je fige la spec et j'enchaîne le code (et je fusionne si tout est vert) ? ». La question revient seulement si l'écriture des critères fait apparaître une décision nouvelle.
- **Plus de `/clear` à taper au milieu** : après le oui, le code part à un agent au contexte neuf.
- **Un fix se fusionne seul** une fois vert, quand la livraison du dépôt le fait ; un changement aussi, s'il l'a demandé avec son oui.

## Critères d'acceptation

- **AC-1** — Sur une branche sans dossier de changement, les fichiers de test (`*.test.*`, `*.spec.*`, `tests/**`, `__tests__/**`, instantanés, et ce que le dépôt ajoute dans `tests` de `.claude/method.json`) ne comptent pas dans les 200 lignes ; 150 lignes de code et 300 de test passent, 250 lignes de code sont refusées.
  Preuve : `node --test --test-reporter=tap --test-name-pattern "les tests ne comptent pas" plugins/method/scripts/guard.test.mjs 2>&1 | tr '\n' ' ' | grep -qE '# pass [1-9][0-9]* # fail 0 '`
- **AC-2** — Une spec peut porter `merge: auto` ; `prove --check` refuse toute autre valeur de `merge`.
  Preuve : `node --test --test-reporter=tap --test-name-pattern "merge: auto" plugins/method/scripts/changes.test.mjs 2>&1 | tr '\n' ' ' | grep -qE '# pass [1-9][0-9]* # fail 0 '`
- **AC-3** — Le rappel de démarrage dit un seul oui (la question unique, la fusion qu'elle peut donner), l'agent au contexte neuf après le oui dans le même dossier, sans worktree, et ne demande plus de `/clear` entre le oui et le code (seulement après une fusion).
  Preuve : `node --test --test-reporter=tap --test-name-pattern "un seul oui" plugins/method/scripts/routing.test.mjs 2>&1 | tr '\n' ' ' | grep -qE '# pass [1-9][0-9]* # fail 0 '`
- **AC-4** — Les compétences prototype et change disent la question unique, la spec écrite après le oui et passée `validated` sans nouvelle question si elle n'ouvre aucune décision, `merge: auto` quand le propriétaire a donné la fusion, et plus de livraison du brouillon avant `/clear`.
  Preuve : `node --test --test-reporter=tap --test-name-pattern "un seul oui" plugins/method/scripts/skills.test.mjs 2>&1 | tr '\n' ' ' | grep -qE '# pass [1-9][0-9]* # fail 0 '`
- **AC-5** — La compétence change et le vérificateur disent l'ordre de fin : `prove`, le vérificateur sur la branche locale avec ce tableau, les corrections, puis une seule livraison.
  Preuve : `node --test --test-reporter=tap --test-name-pattern "vérificateur avant la livraison" plugins/method/scripts/skills.test.mjs 2>&1 | tr '\n' ' ' | grep -qE '# pass [1-9][0-9]* # fail 0 '`
- **AC-6** — La compétence change dit qu'ajouter un critère plus strict garde la spec `validated` (dit dans le compte rendu), et que modifier ou retirer un critère la renvoie en `draft`.
  Preuve : `node --test --test-reporter=tap --test-name-pattern "critère ajouté" plugins/method/scripts/skills.test.mjs 2>&1 | tr '\n' ' ' | grep -qE '# pass [1-9][0-9]* # fail 0 '`
- **AC-7** — La compétence fix dit la fusion par la livraison une fois verte quand le dépôt la fait, sinon à la demande ; le rappel de démarrage ne range plus la fusion dans ce qui reste au propriétaire, mais l'essai, la prod et une dépense, si.
  Preuve : `node --test --test-reporter=tap --test-name-pattern "fusion seule" plugins/method/scripts/skills.test.mjs plugins/method/scripts/routing.test.mjs 2>&1 | tr '\n' ' ' | grep -qE '# pass [1-9][0-9]* # fail 0 '`
- **AC-8** — Non-régression : toute la suite du plugin passe.
  Preuve : `npm test 2>&1 | tr '\n' ' ' | grep -qE '# pass [1-9][0-9]* # fail 0 '`

## Hors périmètre

- La livraison de l'application (brouillon sans contrôles, attestation sur l'application seule, fusion d'un changement `merge: auto`) : sebchevallier/weasels#313.
- Une garde qui comparerait les critères d'une spec `validated` à ceux de `main` : la règle de l'AC-6 reste dite, relue par le vérificateur.
- Les étapes du prototype avant le oui (écrans, board, décisions) : inchangées.

## Décisions à prendre

1. **La fusion d'un changement** : seulement si le propriétaire la donne avec son oui (`merge: auto` écrit dans la spec). Recommandé : oui, et jamais par défaut ; elle part en prod la nuit suivante, l'essai se regarde avant.
2. **Le code après le oui** : un agent au contexte neuf (outil Agent, Sonnet), dans le même dossier, la session l'attend sans écrire. Recommandé : oui ; un worktree réinstallerait les dépendances, la session qui garde les captures du prototype relirait tout à chaque appel.
3. **Les tests par défaut hors de la limite** : `**/*.test.*`, `**/*.spec.*`, `tests/**`, `**/__tests__/**`, `**/__snapshots__/**`, `**/*.snap`, plus `tests` dans `.claude/method.json`. Recommandé : oui.
4. **La version** : 0.8.0 (le parcours change). Recommandé : oui.

## Risques

- Les critères ne sont plus relus avant le code : ils se tirent des écrans (un par point visible), la pull request les montre, le vérificateur juge s'ils prouvent ; une décision nouvelle repose la question.
- Une fusion automatique part en prod la nuit suivante : seulement sur mandat, après la CI verte et le vérificateur ok ; l'essai se regarde avant.
- Un « petit » correctif avec beaucoup de tests : le code de production reste sous 200 lignes ; les tests ne font pas de choix.
