#!/usr/bin/env bun
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { graphifyBin, graphifyEnv, root } from "./graphify-env.mjs";

if (!existsSync(graphifyBin)) {
  console.error(
    `graphify index: missing CLI ${graphifyBin} — Graphify is not installed in this clone. ` +
      "Run `bun install` first (postinstall clones vendor/graphify and creates .graphify/.venv), " +
      "then re-run `bun run graphify:index`.",
  );
  process.exit(1);
}

const args = ["update", ".", "--no-cluster"];
console.log(`graphify: ${args.join(" ")} (AST-only, no API key)`);

const result = spawnSync(graphifyBin, args, {
  cwd: root,
  stdio: "inherit",
  env: graphifyEnv(),
});

if (result.error) {
  console.error(`graphify index: failed to run ${graphifyBin}: ${result.error.message}`);
  process.exit(1);
}
if (result.status !== 0) {
  console.error(`graphify index: graphify exited with status ${result.status}`);
  process.exit(result.status ?? 1);
}
