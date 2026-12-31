// Module IDs repeated across docs/specs/modulos frontmatter (GES-226).
// DUP_DEBT records the collisions that already exist: id -> number of spec files.
// Renumbering or merging them is a CPO/Arquiteto decision; this list only stops new collisions.
// When a collision is resolved, lower or remove its entry (the check fails while it is stale).
export const DUP_DEBT = {
  M1: 2, M3: 2, M4: 2, M5: 3, M6: 3, M7: 3, M8: 2, M13: 2,
  M21: 2, M38: 2, M59: 2, M63: 2, M65: 2, M72: 2,
};

// `modulo:` from the frontmatter block at the top of a spec. Reads only the first lines, so it also
// works when the closing `---` is missing (some specs, e.g. M2, lack it; that is a separate defect).
export function readSpecModulo(text) {
  const lines = text.split("\n").map((l) => l.replace(/\r$/, ""));
  if (lines[0] !== "---") return null;
  for (const line of lines.slice(1, 40)) {
    if (line === "---") break;
    const m = line.match(/^modulo: (\S+)$/);
    if (m) return m[1];
  }
  return null;
}

export function specIdErrors(entries, debt = DUP_DEBT) {
  const byId = new Map();
  for (const { file, modulo } of entries) byId.set(modulo, [...(byId.get(modulo) ?? []), file]);
  const errs = [];
  for (const [id, files] of byId) {
    const allowed = debt[id] ?? 1;
    if (files.length > allowed) errs.push(`spec id duplicate: ${id} in ${files.join(", ")} (allowed ${allowed})`);
  }
  for (const [id, allowed] of Object.entries(debt)) {
    const now = byId.get(id)?.length ?? 0;
    if (now < allowed) errs.push(`spec id debt ${id}=${allowed} is stale (now ${now}): lower or remove it in scripts/docs-spec-ids.mjs`);
  }
  return errs;
}
