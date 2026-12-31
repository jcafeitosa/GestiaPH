// Docs hygiene gate: broken relative links, orphan docs, duplicate module IDs in the catalog,
// the module index and the spec files in docs/specs/modulos/.
import { readdirSync, readFileSync, openSync, closeSync } from "node:fs";
import { join, dirname, normalize } from "node:path";

const walk = (d) =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    const p = join(d, e.name);
    return e.isDirectory() ? walk(p) : e.name.endsWith(".md") ? [p] : [];
  });
// Existence probe without a check-then-use window (CodeQL js/file-system-race):
// open the path and let ENOENT decide, instead of checking before a read.
const exists = (p) => {
  try { closeSync(openSync(p, "r")); return true; } catch { return false; }
};
const files = [...walk("docs"), "AGENTS.md", "README.md", "CONTRIBUTING.md"];
const linked = new Set();
const broken = [];
for (const f of files) {
  const t = readFileSync(f, "utf8").replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
  for (const m of t.matchAll(/\]\(([^)\s]+)\)/g)) {
    const u = m[1].split("#")[0];
    if (!u || /^\w+:/.test(u)) continue;
    const p = normalize(join(dirname(f), u));
    exists(p) ? linked.add(p) : broken.push(`${f} -> ${u}`);
  }
}
const orphans = files.filter((f) => f.startsWith("docs/") && !f.startsWith("docs/templates/") && !linked.has(normalize(f)));
const cat = readFileSync("docs/archive/2026-12/programa/catalogo-modulos.md", "utf8");
const ids = [...cat.matchAll(/^\| \*\*(M\d+)\*\* \|/gm)].map((m) => m[1]);
const dups = ids.filter((id, i) => ids.indexOf(id) !== i);
// Warning only (existing debt): `path/file.ext:LINE` references that point past the end of a file or to a missing file.
// Code moves faster than specs; this surfaces evidence links that went stale. Strict mode: DOCS_CHECK_STRICT_REFS=1.
const lineCache = new Map();
const lineCount = (p) => {
  if (!lineCache.has(p)) {
    try { lineCache.set(p, readFileSync(p, "utf8").split("\n").length); }
    catch { lineCache.set(p, null); }
  }
  return lineCache.get(p);
};
const staleRefs = [];
for (const f of files) {
  if (!f.startsWith("docs/specs/")) continue;
  const t = readFileSync(f, "utf8");
  for (const m of t.matchAll(/`((?:apps|packages|scripts)\/[\w./-]+\.(?:ts|tsx|sql|mjs)):(\d+)(?:-(\d+))?`/g)) {
    const n = lineCount(m[1]);
    const hi = Number(m[3] ?? m[2]);
    if (n === null) staleRefs.push(`${f}: ${m[1]} no longer exists`);
    else if (hi > n) staleRefs.push(`${f}: ${m[1]}:${hi} is past the end (${n} lines)`);
  }
}
if (staleRefs.length) {
  console.warn(`docs:check warning: ${staleRefs.length} stale code reference(s) in docs/specs`);
  staleRefs.slice(0, 15).forEach((r) => console.warn("  " + r));
}

// Module index x spec frontmatter (auditoria 2026-12): every row of
// docs/modulos/README.md must declare a spec link or "sem spec", M41 must be
// absent, ids unique M1-M75, and linked spec frontmatter must match the row.
const idx = readFileSync("docs/modulos/README.md", "utf8");
const rows = [...idx.matchAll(/^\| (M\d+) \| ([^|]+) \| (\w+) \| (\d+) \| (P\d) \| (\w+) \| ([^|]+) \|$/gm)]
  .map((m) => ({ id: m[1], estado: m[3], completude: m[4], prioridade: m[5], dono: m[6], spec: m[7].trim() }));
const idxErrs = [];
if (rows.some((r) => r.id === "M41")) idxErrs.push("module index: M41 must not exist (lacuna deliberada)");
const seen = new Set();
for (const r of rows) {
  if (seen.has(r.id)) idxErrs.push(`module index: duplicate row ${r.id}`);
  seen.add(r.id);
  const link = r.spec.match(/\]\(([^)]+)\)/);
  if (!link) {
    if (!/sem spec/.test(r.spec)) idxErrs.push(`module index: ${r.id} has neither spec link nor "sem spec"`);
    continue;
  }
  const specPath = normalize(join("docs/modulos", link[1].split("#")[0]));
  let specText;
  try { specText = readFileSync(specPath, "utf8"); }
  catch { idxErrs.push(`module index: ${r.id} spec missing: ${specPath}`); continue; }
  const fm = specText.match(/^---\n([\s\S]*?)\n---/);
  if (!fm) { idxErrs.push(`spec frontmatter missing: ${specPath} (${r.id})`); continue; }
  const get = (k) => (fm[1].match(new RegExp(`^${k}: (.+)$`, "m")) || [])[1]?.trim();
  for (const [k, v] of [["modulo", r.id], ["estado", r.estado], ["completude", r.completude], ["dono", r.dono], ["prioridade", r.prioridade]])
    if (get(k) !== v) idxErrs.push(`spec frontmatter mismatch: ${specPath} ${k}=${get(k)} != index ${v} (${r.id})`);
}
for (let n = 1; n <= 75; n++)
  if (n !== 41 && !seen.has(`M${n}`)) idxErrs.push(`module index: missing row M${n}`);
const nextFree = Math.max(...rows.map((r) => Number(r.id.slice(1)))) + 1;

// Spec files x module id (DEC-2026-12-16-m52-duplicado): one spec file per
// module id in docs/specs/modulos/. The id is the frontmatter `modulo:`, else
// the filename prefix `M<n>-`. Annexes (`M<n>-anexo-*.md`) belong to M<n> and
// do not claim the id. The filename prefix must match the frontmatter.
const specDir = "docs/specs/modulos";
const specIds = new Map();
for (const name of readdirSync(specDir).filter((n) => /^M\d+-.*\.md$/.test(n)).sort()) {
  const prefix = name.match(/^(M\d+)-/)[1];
  if (/^M\d+-anexo-/.test(name)) continue;
  const fm = readFileSync(join(specDir, name), "utf8").match(/^---\n([\s\S]*?)\n---/);
  const modulo = fm && (fm[1].match(/^modulo: (M\d+)\s*$/m) || [])[1];
  if (modulo && modulo !== prefix) idxErrs.push(`spec filename/frontmatter mismatch: ${specDir}/${name} modulo=${modulo}`);
  const id = modulo ?? prefix;
  specIds.set(id, [...(specIds.get(id) ?? []), name]);
}
for (const [id, names] of specIds)
  if (names.length > 1) idxErrs.push(`duplicate spec module id: ${id} (${names.join(", ")})`);

const errs = [...idxErrs, ...broken.map((b) => `broken link: ${b}`), ...orphans.map((o) => `orphan: ${o}`), ...dups.map((d) => `duplicate catalog row: ${d}`),
  ...(process.env.DOCS_CHECK_STRICT_REFS ? staleRefs.map((r) => `stale ref: ${r}`) : [])];
errs.forEach((e) => console.error(e));
console.log(`docs:check ${errs.length ? "FAIL" : "ok"} (${files.length} files, ${ids.length} catalog modules, ${rows.length} index rows, next free M${nextFree})`);
process.exit(errs.length ? 1 : 0);
