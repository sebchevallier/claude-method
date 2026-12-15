---
name: prototype
description: La voie prototype, quand il reste un choix qui se voit, un nouvel écran ou un parcours repensé : les écrans codés dans la vraie application sur le métier simulé (données de démonstration, faux services, gestes à vide), montrés au propriétaire en conditions réelles, avant et après, avec les décisions à trancher ; rien de plus avant son oui. À lire avant de proposer une interface ; jamais pour un ajustement d'un écran existant, qui est un fix.
---

# Un prototype, de l'issue au « oui »

Seulement pour un **nouvel écran ou un parcours repensé**. Un ajustement d'un écran existant, même décrit vaguement,
est un fix : on le fait, on montre une capture, on ajuste.

On ne juge pas un écran sur une maquette dessinée : elle déçoit une fois codée. On le juge sur l'application
elle-même, ses vrais composants, à la taille d'un téléphone. Le prototype code donc **l'interface seulement**,
dans la vraie application, sur le **métier simulé** : les données de démonstration et les faux services du
dépôt, des gestes qui ne font rien de plus que d'ouvrir et fermer. Le métier (modèle, schéma, serveur, règles
de la base, IA) se code ensuite, par la voie `change`, une fois les écrans validés.

## Ce que le dépôt déclare

Dans `.claude/method.json` :

```json
"prototype": {
  "paths": ["**/*.tsx", "**/*.module.css", "packages/design-system/**", "tests/e2e/board/**", "docs/**"],
  "show": "npm run board -- --before --place <place>",
  "live": "npm run board -- --live"
}
```

- `paths` : ce que le prototype peut enregistrer. La garde du plugin refuse un commit qui en sort tant que le
  dossier du changement est en `prototype`.
- `show` : les écrans avant (sur `main`) et après (sur la branche), à envoyer au propriétaire.
- `live` : l'application sur le métier simulé, à toucher.

## Le parcours

1. **L'issue**, puis la branche `claude/<issue>-<sujet>` depuis `main` à jour, et le dossier
   `docs/changes/<AAAA-MM-JJ>-<sujet>/spec.md` avec `status: prototype` et `issue:` : ce qu'on cherche, pour qui,
   ce qui reste ouvert. La session dit sa branche.
2. **Charger** la compétence `frontend-design` si elle est là, le design system du dépôt (ses composants et ses
   jetons), ses principes d'interface et ses règles d'interface. On compose avec les composants existants ;
   un composant nouveau va dans le design system, pas dans l'écran.
3. **Coder les écrans** sur le métier simulé : de quoi les nourrir dans les données de démonstration, les gestes
   à vide. Rien hors de `paths`. Les parcours touchés ont leurs étapes dans le board du dépôt.
4. **Montrer** : `show` pour l'avant / après des écrans touchés seulement (`--place <lieu>` : un lieu à la
   fois, pas tout le board), `live` pour toucher. Peu de captures : celles qui portent une décision, pas une
   planche de plus à chaque retouche ; la session ne relit pas elle-même chaque image. Envoyer au propriétaire les
   captures et, à côté, la **liste des décisions** que la session aurait autrement prises seule : chacune en une
   ligne, avec la recommandation.
5. **S'arrêter.** Le propriétaire tranche écran par écran ; on reprend, on remontre. Rien d'autre ne se fait :
   ni métier, ni livraison, ni spec validée.
6. **Le « oui »** au prototype se demande en clair, et la question dit la sortie :
   - **Une retouche** (rien hors de `paths`, pas de métier à coder, pas de choix durable) :
     « Je livre la retouche en fix ? ». Alors la **voie `fix`** (compétence `fix`), dans la même session : le dossier du
     prototype s'efface (l'issue et la pull request gardent l'avant / après), un test par point qui se mesure
     (rien de coupé, rien qui dépasse, un élément présent ou absent), la livraison, l'étiquette `fix`. Ni spec ni
     vérificateur : l'avant / après accepté vaut pour ce qui ne se juge qu'à l'œil. Le nombre de lignes ne change pas la voie.
   - **Un changement** (du métier, un contrat, un choix durable suit) : **une seule question**, qui peut aussi
     donner la fusion :
     « Les écrans sont bons : je fige la spec et j'enchaîne le code (et je fusionne si tout est vert) ? ».
     Après le oui, dans la même session : le dossier passe en spec (compétence `change`) ; elle
     cite le prototype, met un critère par point visible, puis passe `validated` **sans nouvelle question** si
     elle n'ouvre aucune décision nouvelle (sinon la question se repose). Si le propriétaire a donné la
     fusion, la spec porte `merge: auto`. Le code part ensuite à un agent au contexte neuf, dans le même
     dossier, sans worktree, si la session est chargée de captures (compétence `change`). Pas de livraison du brouillon ni de `/clear` entre le oui et
     le code.

## Ce qui ne se fait pas

- Une maquette dessinée à côté (fichier HTML, image, artefact) : elle s'écarte de l'application.
- Du métier « pour voir » : s'il faut un comportement pour juger un écran, il se simule dans les données de
  démonstration ou les faux services.
- Une spec pour une retouche : le circuit complet coûte un ordre de grandeur de plus sans rien prouver de plus.
- Prendre l'enthousiasme pour un oui : « on y va », « on fait la cible » ne valident pas un prototype ; la question unique se pose en clair.
