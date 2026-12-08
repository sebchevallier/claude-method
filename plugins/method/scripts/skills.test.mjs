import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const root = join(import.meta.dirname, '..');
const skill = (name) => readFileSync(join(root, 'skills', name, 'SKILL.md'), 'utf8');
const head = (text) => Object.fromEntries([.../^---\n([\s\S]*?)\n---/.exec(text)[1].matchAll(/^(\w+): (.*)$/gm)].map((m) => [m[1], m[2]]));

test('les compétences ont des noms anglais, chacune le sien, et une description sans chevrons', () => {
  const names = readdirSync(join(root, 'skills')).sort();
  assert.deepEqual(names, ['change', 'fix', 'prototype', 'rules']);
  for (const n of names) {
    const h = head(skill(n));
    assert.equal(h.name, n);
    assert.ok(h.description.length > 40 && h.description.length < 1024, n);
    assert.doesNotMatch(h.description, /[<>]/, n);
  }
  assert.equal(head(readFileSync(join(root, 'agents/verifier.md'), 'utf8')).name, 'verifier');
  assert.ok(!existsSync(join(root, 'agents/verificateur.md')));
});

test('la voie prototype : frontend-design, le métier simulé, show et live, les décisions, l’arrêt au oui', () => {
  const s = skill('prototype');
  for (const part of ['frontend-design', 'métier simulé', '`show`', '`live`', 'liste des décisions', 'S\'arrêter', 'status: prototype', 'paths', "**L'issue**", 'claude/<issue>-<sujet>', 'design system', 'principes d\'interface'])
    assert.ok(s.includes(part), part);
});

test('une retouche validée au board se livre en fix, sans spec ni vérificateur ; un changement passe en spec', () => {
  const p = skill('prototype');
  for (const part of ['Je livre la retouche en fix ?', 'Je passe le prototype en spec ?', 'voie `fix`', 's\'efface', '200 lignes'])
    assert.ok(p.includes(part), part);
  assert.ok(skill('fix').includes('retouche d\'interface'));
});

test('le oui se demande : la voie change exige la question en clair, une phrase d’élan ne vaut pas validation', () => {
  const s = skill('change');
  assert.ok(s.includes('Je passe la spec en validated ?'));
  assert.ok(s.includes('« on y va »'));
  assert.ok(s.includes('`prototype`'));
});

test('la sobriété : le vérificateur léger, une fois, sans rejouer ; le prototype ne montre que ce qu’il touche', () => {
  const v = readFileSync(join(root, 'agents/verifier.md'), 'utf8');
  assert.equal(head(v).model, 'sonnet');
  for (const part of ['tableau de `prove`', 'ne le rejoue pas', 'sans contrôle', 'contournements', 'fichier de verrouillage'])
    assert.ok(v.includes(part), part);
  const c = skill('change');
  for (const part of ['une seule fois', 'tableau de `prove`', 'nouvelle session']) assert.ok(c.includes(part), part);
  assert.ok(skill('fix').includes('Pas de vérificateur'));
  const p = skill('prototype');
  for (const part of ['--place', 'écrans touchés', 'nouvelle session']) assert.ok(p.includes(part), part);
});
