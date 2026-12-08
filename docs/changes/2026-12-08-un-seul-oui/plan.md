# Plan

1. **Les tests hors de la limite du fix** (AC-1) : dans `scripts/guard.mjs`, `isTest` (les motifs par défaut, plus `tests` de `.claude/method.json`), exclu de `isCode` comme `isLock` ; le test d'abord, rouge, dans `guard.test.mjs`.
2. **`merge: auto`** (AC-2) : `readSpec` lit `merge`, `specFindings` refuse une autre valeur que `auto` ; test dans `changes.test.mjs`.
3. **Le rappel de démarrage** (AC-3, AC-7) : `routing.mjs` dit la question unique, l'agent au contexte neuf sans worktree, `/clear` après une fusion seulement, et ce qui reste au propriétaire (le oui, l'essai, la prod, une dépense) ; `routing.test.mjs` (le test du `/clear` après l'envoi de la spec est remplacé).
4. **Les compétences et le vérificateur** (AC-4 à AC-7) : `prototype` (la question unique, la spec écrite après le oui, `merge: auto`), `change` (les statuts, l'ordre prove → vérificateur → livraison, le critère ajouté, la fusion), `fix` (la fusion par la livraison), `agents/verifier.md` (la branche locale, avant la livraison) ; `skills.test.mjs` (les tests de 0.7.1 sur la nouvelle session et l'envoi avant `/clear` sont remplacés).
5. **README et version 0.8.0** ; `npm test` (AC-8), `prove` sur ce dossier, le vérificateur une fois.
