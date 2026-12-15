#!/usr/bin/env bun
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { graphifyOut, root } from "./graphify-env.mjs";

// Doctor/index already print the actionable message; propagate their exit
// code instead of dumping a bun stack trace on a fresh clone.
for (const script of ["graphify-doctor.mjs", "graphify-index.mjs", "graphify-astro-check.mjs"]) {
  try {
    execFileSync(process.execPath, [join(root, "scripts", script)], { stdio: "inherit" });
  } catch (err) {
    process.exit(typeof err.status === "number" ? err.status : 1);
  }
}

const graphPath = join(graphifyOut, "graph.json");
if (!existsSync(graphPath)) {
  console.error(`graphify check: missing ${graphPath}`);
  process.exit(1);
}

const data = JSON.parse(readFileSync(graphPath, "utf8"));
const nodes = Array.isArray(data.nodes) ? data.nodes.length : 0;
const links = Array.isArray(data.links)
  ? data.links.length
  : Array.isArray(data.edges)
    ? data.edges.length
    : 0;

if (nodes === 0) {
  console.error("graphify check: graph.json has zero nodes");
  process.exit(1);
}

console.log(`graphify check: ok (${nodes} nodes, ${links} edges)`);