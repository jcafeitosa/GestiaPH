// Docs hygiene gate: broken relative links, orphan docs, duplicate module IDs in the catalog.
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { join, dirname, normalize } from "node:path";

const walk = (d) =>
  readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith(".md") ? [p] : [];
  });
const files = [...walk("docs"), "AGENTS.md", "README.md", "CONTRIBUTING.md"];
const linked = new Set();
const broken = [];
for (const f of files) {
  const t = readFileSync(f, "utf8").replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
  for (const m of t.matchAll(/\]\(([^)\s]+)\)/g)) {
    const u = m[1].split("#")[0];
    if (!u || /^\w+:/.test(u)) continue;
    const p = normalize(join(dirname(f), u));
    existsSync(p) ? linked.add(p) : broken.push(`${f} -> ${u}`);
  }
}
const orphans = files.filter((f) => f.startsWith("docs/") && !f.startsWith("docs/templates/") && !linked.has(normalize(f)));
const cat = readFileSync("docs/programa/catalogo-modulos.md", "utf8");
const ids = [...cat.matchAll(/^\| \*\*(M\d+)\*\* \|/gm)].map((m) => m[1]);
const dups = ids.filter((id, i) => ids.indexOf(id) !== i);
// Warning only (existing debt): `path/file.ext:LINE` references that point past the end of a file or to a missing file.
// Code moves faster than specs; this surfaces evidence links that went stale. Strict mode: DOCS_CHECK_STRICT_REFS=1.
const lineCache = new Map();
const lineCount = (p) => {
  if (!lineCache.has(p)) lineCache.set(p, existsSync(p) && statSync(p).isFile() ? readFileSync(p, "utf8").split("\n").length : null);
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
const errs = [...broken.map((b) => `broken link: ${b}`), ...orphans.map((o) => `orphan: ${o}`), ...dups.map((d) => `duplicate catalog row: ${d}`),
  ...(process.env.DOCS_CHECK_STRICT_REFS ? staleRefs.map((r) => `stale ref: ${r}`) : [])];
errs.forEach((e) => console.error(e));
console.log(`docs:check ${errs.length ? "FAIL" : "ok"} (${files.length} files, ${ids.length} modules)`);
process.exit(errs.length ? 1 : 0);
