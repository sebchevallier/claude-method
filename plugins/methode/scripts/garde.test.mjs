import assert from 'node:assert/strict';
import { test } from 'node:test';
import { refusal } from './garde.mjs';

test('le hook refuse de pousser sur main, de pousser en force et de relancer une publication', () => {
  for (const c of [
    'git push origin main',
    'direnv exec . git push origin HEAD:main',
    'git push -u origin master',
    'git push --force origin claude/x',
    'git push -f',
    'git push origin +claude/x',
    'gh workflow run deploy.yml',
    'direnv exec /x gh run rerun 123',
  ])
    assert.notEqual(refusal(c), '', c);
});

test('un dépôt qui déclare sa livraison refuse tout git push direct', () => {
  const deliver = 'npm run deliver';
  assert.match(refusal('git push -u origin claude/x', { deliver }), /npm run deliver/);
  assert.match(refusal('direnv exec . git push', { deliver }), /npm run deliver/);
  assert.equal(refusal('npm run deliver', { deliver }), '');
});

test('le hook laisse passer une branche, la livraison et les lectures', () => {
  for (const c of [
    'git push -u origin claude/methode-outillee',
    'direnv exec . git push',
    'npm run deliver',
    'gh run list --branch main',
    'git log origin/main',
  ])
    assert.equal(refusal(c), '', c);
});
