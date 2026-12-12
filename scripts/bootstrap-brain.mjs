#!/usr/bin/env bun
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const template = join(root, "docs", "templates", "brain");
const target = join(root, "brain");

if (existsSync(target)) {
  console.log("brain:bootstrap: brain/ already exists — no changes");
  process.exit(0);
}

if (!existsSync(template)) {
  console.error("brain:bootstrap: missing docs/templates/brain");
  process.exit(1);
}

mkdirSync(target, { recursive: true });
cpSync(template, target, { recursive: true });

// Template links are relative to docs/templates/brain/ (../../ = docs/), so
// docs:check validates them in place. In brain/ the same targets live under
// ../docs/ — rewrite on copy so the generated brain never starts broken.
const walk = (d) =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    const p = join(d, e.name);
    return e.isDirectory() ? walk(p) : e.name.endsWith(".md") ? [p] : [];
  });

const broken = [];
for (const file of walk(target)) {
  const before = readFileSync(file, "utf8");
  const after = before.replace(/\]\(\.\.\/\.\.\//g, "](../docs/");
  if (after !== before) writeFileSync(file, after);
  for (const m of after.matchAll(/\]\(([^)\s]+)\)/g)) {
    const url = m[1].split("#")[0];
    if (!url || /^\w+:/.test(url)) continue;
    if (!existsSync(normalize(join(dirname(file), url)))) broken.push(`${file} -> ${url}`);
  }
}

if (broken.length) {
  for (const b of broken) console.error(`brain:bootstrap: broken link in generated brain: ${b}`);
  process.exit(1);
}

// Suggested structure from brain/index.md, created empty (gitignored anyway).
for (const dir of ["project-docs/specs", "project-docs/decisions", "notes", "research"]) {
  mkdirSync(join(target, dir), { recursive: true });
}

console.log("brain:bootstrap: created brain/ from docs/templates/brain (links rewritten to ../docs/, all resolve)");
console.log("Open Knowledge: open this repo in OK Desktop or run the open-knowledge MCP (.mcp.json)");
