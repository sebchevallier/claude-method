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
  for (const part of ['Je livre la retouche en fix ?', 'voie `fix`', 's\'efface'])
    assert.ok(p.includes(part), part);
  assert.ok(skill('fix').includes('retouche d\'interface'));
});

test('un ajustement d’interface ne passe pas par le prototype ; la preuve du fix suit ce qui change', () => {
  assert.ok(skill('prototype').includes('nouvel écran ou un parcours repensé'));
  const f = skill('fix');
  for (const part of ["L'ajustement d'interface", 'même\ndécrit vaguement', '**une** capture', 'claude/fix-<sujet>', 'Sans choix :', 'un test qui échoue avant'])
    assert.ok(f.includes(part), part);
});

test('le oui se demande : la question en clair, une phrase d’élan ne vaut pas validation', () => {
  const s = skill('change');
  assert.ok(s.includes('« on y va »'));
  assert.ok(s.includes('`prototype`'));
  assert.ok(!s.includes('Je passe la spec en validated ?'));
  assert.ok(skill('prototype').includes('« on y va »'));
});

test('un seul oui : la question unique, la spec écrite après et validated sans nouvelle question, merge: auto, plus de /clear au milieu', () => {
  const q = 'Les écrans sont bons : je fige la spec et j\'enchaîne le code (et je fusionne si tout est vert) ?';
  const p = skill('prototype');
  const c = skill('change');
  assert.ok(p.includes(q));
  for (const t of [p, c]) {
    for (const part of ['sans nouvelle question', '`merge: auto`', 'agent au contexte neuf', 'sans worktree'])
      assert.ok(t.includes(part), part);
    assert.ok(!t.includes('nouvelle session'));
    assert.ok(!t.includes('Avant `/clear`'));
    assert.ok(!t.includes('Je passe le prototype en spec ?'));
    assert.ok(!t.includes('Je passe la spec en validated ?'));
  }
  assert.ok(p.includes('une décision nouvelle'));
  assert.ok(c.includes('un critère par point visible'));
  assert.ok(c.includes('(et je fusionne si tout est vert) ?'));
  assert.match(c, /Après la fusion, `\/clear`/);
});

test('le vérificateur avant la livraison : prove, le vérificateur sur la branche locale avec le tableau, les corrections, une seule livraison', () => {
  const c = skill('change');
  const i = c.indexOf('sur la branche locale');
  assert.ok(i > 0);
  assert.ok(c.indexOf('prove.mjs') < i);
  assert.ok(i < c.indexOf('Une seule livraison'));
  assert.ok(c.includes('avant la livraison'));
  const v = readFileSync(join(root, 'agents/verifier.md'), 'utf8');
  for (const part of ['branche locale', 'avant la livraison', 'tableau de `prove`'])
    assert.ok(v.includes(part), part);
  assert.ok(!v.includes('branche livrée'));
  assert.ok(!v.includes('la livraison vient de produire'));
});

test('critère ajouté : un critère plus strict garde validated (dit au compte rendu), modifier ou retirer renvoie en draft', () => {
  const c = skill('change');
  for (const part of ['critère plus strict', 'reste `validated`', 'compte rendu', 'modifier ou retirer un critère'])
    assert.ok(c.includes(part), part);
  assert.match(c, /modifier ou retirer un critère[^.]*`draft`/);
});

test('la fusion seule : le fix se fusionne par la livraison une fois vert quand le dépôt la fait, sinon à la demande ; un changement sur merge: auto', () => {
  const f = skill('fix');
  for (const part of ['se fusionne seule', 'une fois verte', 'quand la livraison du dépôt le fait', 'sinon à la demande du propriétaire'])
    assert.ok(f.includes(part), part);
  assert.ok(!f.includes('se fusionne à la demande du propriétaire (`gh'));
  const c = skill('change');
  for (const part of ['`merge: auto`', 'à la demande du propriétaire'])
    assert.ok(c.includes(part), part);
});

test('la sobriété : le vérificateur léger, une fois, sans rejouer ; le prototype ne montre que ce qu’il touche', () => {
  const v = readFileSync(join(root, 'agents/verifier.md'), 'utf8');
  assert.equal(head(v).model, 'sonnet');
  for (const part of ['tableau de `prove`', 'ne le rejoue pas', 'sans contrôle', 'contournements', 'fichier de verrouillage'])
    assert.ok(v.includes(part), part);
  const c = skill('change');
  for (const part of ['une seule fois', 'tableau de `prove`']) assert.ok(c.includes(part), part);
  assert.ok(skill('fix').includes('Pas de vérificateur'));
  const p = skill('prototype');
  for (const part of ['--place', 'écrans touchés']) assert.ok(p.includes(part), part);
});
