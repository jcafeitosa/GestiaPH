#!/usr/bin/env bun
import { execSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import {
  graphifyBin,
  graphifyEnv,
  graphifyIgnore,
  graphifyOut,
  readPinnedCommit,
  root,
  vendorDir,
  versionFile,
  venvDir,
} from "./graphify-env.mjs";

const errors = [];

if (!existsSync(versionFile)) errors.push(`missing ${versionFile}`);
if (!existsSync(graphifyIgnore)) errors.push(`missing ${graphifyIgnore}`);
if (!existsSync(vendorDir)) errors.push(`missing ${vendorDir} — run bun install`);
if (!existsSync(venvDir)) errors.push(`missing ${venvDir} — run bun install`);
if (!existsSync(graphifyBin)) errors.push(`missing CLI ${graphifyBin} — run bun install`);

if (existsSync(versionFile) && existsSync(`${vendorDir}/.git`)) {
  const pinned = readPinnedCommit();
  const head = execSync("git rev-parse HEAD", { cwd: vendorDir, encoding: "utf8" }).trim();
  if (head !== pinned) {
    errors.push(`vendor/graphify @ ${head.slice(0, 7)} ≠ pinned ${pinned.slice(0, 7)}`);
  }
}

// Only probe the CLI when the venv binary exists; on a fresh clone the
// actionable error is "run bun install", not a spawn failure on PATH.
if (existsSync(graphifyBin)) {
  const version = spawnSync(graphifyBin, ["--version"], { cwd: root, encoding: "utf8", env: graphifyEnv() });
  if (version.error || version.status !== 0) {
    const detail = (version.stderr || version.stdout || version.error?.message || "unknown error").trim();
    errors.push(`graphify --version failed: ${detail}`);
  } else {
    console.log(version.stdout.trim());
  }
}

if (errors.length) {
  for (const e of errors) console.error(`graphify doctor: ${e}`);
  console.error(
    "graphify doctor: Graphify is not installed in this clone. Run `bun install` first " +
      "(postinstall clones vendor/graphify and creates .graphify/.venv), then re-run `bun run graphify:doctor`.",
  );
  process.exit(1);
}

console.log(`graphify doctor: ok (out=${graphifyOut})`);