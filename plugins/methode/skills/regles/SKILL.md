---
name: regles
description: Le savoir en règles contrôlées : une règle par phrase dans un fichier YAML par sujet sous docs/rules, avec son pourquoi et au moins un contrôle qui la fait tenir (lint, test, étape de contrôle, CI), ou une date de transition. À lire avant d'écrire ou de changer une règle ou une décision.
---

# Les règles contrôlées

Une chose qu'on veut garder va dans **un test, une règle ou une décision** ; une décision se réécrit, elle ne
s'empile pas. Le code fait foi : une phrase de documentation qui le contredit se corrige.

## Une règle

Dans `docs/rules/<sujet>.yaml` (la vue `.md` à côté en est générée, jamais écrite à la main) :

```yaml
title: Livraison
rules:
  - id: LIV-1 # PREFIXE-n, unique
    rule: Une phrase.
    why: Ce qui casse sans elle.
    controls: # au moins un, sinon `until`
      - kind: test # biome, eslint, stylelint, control, test, gate-step, ci
        ref: chemin/du.test.ts::nom du test
        faulty: # facultatif : un cas fautif que le contrôle doit signaler
          src/zz-faulty.ts: |
            ...
  - id: LIV-2
    rule: Une règle encore jugée à la relecture.
    why: ...
    until: 2027-01-31 # transition : en avertissement jusqu'à cette date, puis bloquante
```

- **Chaque règle se termine par un contrôle** qui existe et se déclenche encore ; un contrôle qui ne prouve
  rien (cas fautif non signalé) est une erreur.
- Une règle sans contrôle n'est tolérée qu'avec `until` : la liste des transitions dit honnêtement ce qui n'est
  pas encore garanti.

## Une décision

`docs/adr/NNNN-<sujet>.md` : Contexte, Décision, Conséquences, Confirmation (comment on saura qu'elle tient).
On la lit avant de défaire un choix ; on la réécrit quand le choix change.

## Où va quoi

| Ce qu'on veut garder                    | Où                     |
| --------------------------------------- | ---------------------- |
| Ce que fait l'application               | un test                |
| Comment on construit                    | une règle contrôlée    |
| Pourquoi ce choix, avant de le défaire  | une décision (ADR)     |
| Ce qui est promis pour un changement    | une spec et ses preuves |
