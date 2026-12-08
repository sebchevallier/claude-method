// The changes' specs (`docs/changes/<AAAA-MM-JJ>-<sujet>/spec.md`, format in docs/changes/README.md), read as
// data: their header, their acceptance criteria and each one's proof. Used by `npm run changes:check` (a step
// of `npm run check`) and by `npm run prove`.

// `prototype`: the screens are being shown, coded on simulated business; no criteria yet.
export const STATUSES = ['prototype', 'draft', 'validated', 'delivered'];

/** A spec's header (`status:`, `issue:`, `merge:`) and its criteria, each with its proof (null when it has none). */
export function readSpec(text) {
  const head = /^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? '';
  const field = (name) => new RegExp(`^${name}:\\s*(.*)$`, 'm').exec(head)?.[1]?.trim() ?? '';
  const lines = text.split('\n');
  const criteria = [];
  lines.forEach((line, i) => {
    const m = /^- \*\*(AC-\d+)\*\*\s*[—-]\s*(.*)$/.exec(line);
    if (!m) return;
    const proof = /^ {2}Preuve : `(.+)`\s*$/.exec(lines[i + 1] ?? '')?.[1] ?? null;
    criteria.push({ id: m[1], text: m[2], proof, line: i + 1 });
  });
  return { status: field('status'), issue: field('issue'), merge: field('merge'), criteria };
}

/** What is wrong with a spec, one sentence each (empty when it is well formed). */
export function specFindings(spec) {
  const out = [];
  if (!STATUSES.includes(spec.status)) out.push(`statut « ${spec.status || 'absent'} » : ${STATUSES.join(', ')}`);
  if (!/^\d+$/.test(spec.issue))
    out.push('pas de numéro d’issue (« issue: 123 ») : une spec sans issue n’est pas validée');
  if (spec.merge && spec.merge !== 'auto') out.push(`merge « ${spec.merge} » : seule la valeur « auto » existe (la fusion donnée avec le oui)`);
  if (!spec.criteria.length && spec.status !== 'prototype') out.push('aucun critère d’acceptation (« - **AC-1** — … »)');
  const seen = new Set();
  for (const c of spec.criteria) {
    if (seen.has(c.id)) out.push(`${c.id} en double (ligne ${c.line})`);
    seen.add(c.id);
    if (!c.proof) out.push(`${c.id} sans preuve (ligne ${c.line + 1} : « Preuve : \`commande\` »)`);
  }
  return out;
}
