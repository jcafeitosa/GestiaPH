#!/usr/bin/env bun
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  graphifyBin,
  readPinnedCommit,
  root,
  vendorDir,
  venvDir,
} from "./graphify-env.mjs";

function run(file, args, cwd = root) {
  execFileSync(file, args, { cwd, stdio: "inherit" });
}

function currentHead() {
  if (!existsSync(join(vendorDir, ".git"))) return null;
  return execFileSync("git", ["rev-parse", "HEAD"], { cwd: vendorDir, encoding: "utf8" }).trim();
}

function resolvePython() {
  const candidates = [
    process.env.GRAPHIFY_PYTHON,
    "/opt/homebrew/bin/python3.12",
    "/usr/local/bin/python3.12",
    "python3.12",
    "python3",
    "python",
  ].filter(Boolean);
  for (const bin of candidates) {
    const r = spawnSync(bin, ["--version"], { encoding: "utf8" });
    if (r.status === 0) return bin;
  }
  throw new Error("graphify: Python 3.10+ required (install python@3.12 or set GRAPHIFY_PYTHON)");
}

function pythonMinor(python) {
  const r = spawnSync(
    python,
    ["-c", "import sys; print(f\"{sys.version_info[0]}.{sys.version_info[1]}\")"],
    { encoding: "utf8" },
  );
  if (r.status !== 0) throw new Error("graphify: could not detect Python version");
  const [major, minor] = r.stdout.trim().split(".").map(Number);
  if (major < 3 || (major === 3 && minor < 10)) {
    throw new Error(`graphify: Python 3.10+ required (found ${r.stdout.trim()})`);
  }
}

function readPinnedPypiVersion() {
  const raw = readFileSync(join(root, ".graphify", "VERSION"), "utf8");
  const line = raw
    .split("\n")
    .map((l) => l.trim())
    .find((l) => /^pypi=/.test(l));
  if (!line) throw new Error("No pypi= version in .graphify/VERSION");
  return line.split("=", 2)[1];
}

function assertSafePinned(value) {
  if (!/^[0-9a-f]{40}$/i.test(value)) {
    throw new Error("graphify: pinned commit must be a 40-char hex SHA");
  }
  return value;
}

function assertSafePypiVersion(value) {
  if (!/^[A-Za-z0-9][A-Za-z0-9._+-]*$/.test(value)) {
    throw new Error(`graphify: invalid PyPI version: ${value}`);
  }
  return value;
}

const pinned = assertSafePinned(readPinnedCommit());
const head = currentHead();

if (head === pinned) {
  console.log(`graphify: vendor/graphify @ ${pinned.slice(0, 7)} (ok)`);
} else if (head) {
  console.log(`graphify: updating vendor/graphify ${head.slice(0, 7)} → ${pinned.slice(0, 7)}`);
  run("git", ["fetch", "--depth", "1", "origin", pinned], vendorDir);
  run("git", ["checkout", "--detach", pinned], vendorDir);
} else {
  console.log(`graphify: cloning vendor/graphify @ ${pinned.slice(0, 7)}`);
  run("mkdir", ["-p", "vendor"]);
  run("git", ["clone", "--depth", "1", "https://github.com/Graphify-Labs/graphify.git", "vendor/graphify"]);
  run("git", ["fetch", "--depth", "1", "origin", pinned], vendorDir);
  run("git", ["checkout", "--detach", pinned], vendorDir);
}

const pypiVersion = assertSafePypiVersion(readPinnedPypiVersion());
const python = resolvePython();
pythonMinor(python);

if (!existsSync(join(venvDir, "pyvenv.cfg"))) {
  console.log("graphify: creating .graphify/.venv");
  run(python, ["-m", "venv", ".graphify/.venv"]);
}

const pip = join(venvDir, process.platform === "win32" ? "Scripts" : "bin", "pip");
run(pip, ["install", "-q", "--upgrade", "pip"]);
console.log(`graphify: installing graphifyy==${pypiVersion} from PyPI`);
run(pip, ["install", "-q", `graphifyy==${pypiVersion}`]);

if (!existsSync(graphifyBin)) {
  throw new Error(`graphify: CLI not found at ${graphifyBin} after install`);
}

const version = execFileSync(graphifyBin, ["--version"], { encoding: "utf8" }).trim();
console.log(`graphify: ${version} ready (${graphifyBin})`);