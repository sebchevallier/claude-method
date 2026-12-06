// Les specs d'un dépôt (docs/changes/<AAAA-MM-JJ>-<sujet>/spec.md, compétence « changement ») :
//   node prove.mjs --check        chaque spec bien formée (statut, issue, une preuve sous chaque critère)
//   node prove.mjs <dossier>      joue chaque preuve d'une spec, un tableau de ce qui tient
// Travaille sur le dépôt ouvert (CLAUDE_PROJECT_DIR, sinon le dossier courant). Une preuve se lance depuis sa
// racine ; prove ne déploie jamais rien.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join, relative, resolve } from 'node:path';
import { readSpec, specFindings } from './changes-lib.mjs';

const root = resolve(process.env.CLAUDE_PROJECT_DIR || process.cwd());
const dir = join(root, 'docs/changes');
const specs = existsSync(dir)
  ? readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && existsSync(join(dir, d.name, 'spec.md')))
      .map((d) => ({ name: d.name, file: join(dir, d.name, 'spec.md') }))
  : [];

if (process.argv[2] === '--check') {
  let errors = 0;
  for (const s of specs) {
    for (const f of specFindings(readSpec(readFileSync(s.file, 'utf8')))) {
      console.log(`ERREUR docs/changes/${s.name}/spec.md : ${f}`);
      errors++;
    }
  }
  console.log(errors ? `${errors} erreur(s).` : `${specs.length} specs bien formées.`);
  process.exit(errors ? 1 : 0);
}

const wanted = process.argv[2];
const spec = wanted && specs.find((s) => s.name === basename(resolve(wanted)) || s.name.endsWith(wanted));
if (!spec) {
  console.log('Usage : node prove.mjs <dossier de docs/changes/> | --check');
  console.log(specs.map((s) => `  ${s.name}`).join('\n') || '  (aucune spec dans docs/changes/)');
  process.exit(2);
}
const { status, issue, criteria } = readSpec(readFileSync(spec.file, 'utf8'));
console.log(`${relative(root, spec.file)} (${status}, issue #${issue}) : ${criteria.length} critères\n`);
const rows = criteria.map((c) => {
  if (!c.proof) return { ...c, ok: false, ms: 0 };
  const t0 = Date.now();
  const run = spawnSync('sh', ['-c', c.proof], { cwd: root, stdio: 'ignore', timeout: 10 * 60_000 });
  return { ...c, ok: run.status === 0, ms: Date.now() - t0 };
});
for (const r of rows)
  console.log(`${r.ok ? '✓' : '✗'} ${r.id}  ${(r.ms / 1000).toFixed(1).padStart(5)} s  ${r.text.slice(0, 90)}`);
const failed = rows.filter((r) => !r.ok);
console.log(
  failed.length
    ? `\n${failed.length} critère(s) pas tenus : ${failed.map((r) => r.id).join(', ')}.`
    : `\nLes ${rows.length} critères tiennent.`,
);
process.exit(failed.length ? 1 : 0);
