#!/usr/bin/env bun
// Fails when a Dockerfile pins an apk package to an exact revision (`pkg=1.2.3-r4`).
// Alpine replaces revisions and drops the old ones from its index, so an exact pin breaks
// `apk add` for every build (GES-121: busybox 1.37.0-r32 -> r34). Use a quoted floor
// instead (`'pkg>=1.2.3-r4'`): the security minimum stays and `--upgrade` takes the newest.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.argv[2] ?? process.cwd();
const skip = new Set(["node_modules", ".git", "upstream", ".graphify", "dist", "brain"]);

function dockerfiles(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (skip.has(name)) continue;
    const path = join(dir, name);
    const st = statSync(path);
    if (st.isDirectory()) out.push(...dockerfiles(path));
    else if (name === "Dockerfile" || name.endsWith(".Dockerfile")) out.push(path);
  }
  return out;
}

// Joins `\` continuations so a multi-line RUN is read as one instruction.
function instructions(text) {
  const lines = text.split("\n");
  const result = [];
  let current = "";
  let start = 0;
  lines.forEach((line, i) => {
    if (current === "") start = i + 1;
    const trimmed = line.replace(/\s+$/, "");
    if (trimmed.endsWith("\\")) {
      current += trimmed.slice(0, -1) + " ";
    } else {
      current += trimmed;
      result.push({ line: start, text: current });
      current = "";
    }
  });
  return result;
}

const exactPin = /(?:^|\s)'?([a-z0-9][a-z0-9._+-]*)=([0-9][^\s'"]*)'?/gi;
const findings = [];
for (const file of dockerfiles(root)) {
  for (const { line, text } of instructions(readFileSync(file, "utf8"))) {
    if (!/\bapk\s+add\b/.test(text)) continue;
    const segment = text.slice(text.search(/\bapk\s+add\b/));
    for (const match of segment.matchAll(exactPin)) {
      findings.push(`${relative(root, file)}:${line}: ${match[1]}=${match[2]} (use '${match[1]}>=${match[2]}')`);
    }
  }
}

if (findings.length > 0) {
  console.error(`apk exact revision pins found (${findings.length}):`);
  for (const f of findings) console.error(`  ${f}`);
  process.exit(1);
}
console.log("apk pins: ok (no exact revision pins)");
