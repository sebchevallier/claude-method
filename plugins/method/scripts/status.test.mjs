import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stateLine } from './status.mjs';

test('la ligne d’état dit la branche, ce qui n’est pas enregistré et ce qui n’est pas envoyé', () => {
  assert.equal(
    stateLine({ branch: 'claude/155-fiche', changed: 2, ahead: 1, upstream: 'origin/claude/155-fiche' }),
    'Branche : claude/155-fiche · 2 fichier(s) modifié(s), pas enregistrés · 1 commit(s) pas envoyés',
  );
  assert.equal(stateLine({ branch: 'claude/x', changed: 0, ahead: 0, upstream: null }), 'Branche : claude/x · jamais envoyée');
  assert.equal(stateLine({ branch: 'main', changed: 0, ahead: 0, upstream: 'origin/main' }), 'Branche : main');
  assert.equal(stateLine({ branch: null }), null);
});
