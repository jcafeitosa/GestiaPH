import { createHash } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Verifies the pinned runtime closure, then extracts it into node_modules.
// Usage: bun closure-install.ts <closure-directory>
// Every package is verified before any is extracted.

interface ClosurePackage {
  name: string;
  version: string;
  file: string;
  sha256: string;
  sha512Hex: string;
  integrity: string;
  origin: string;
}

const closureDirectory = process.argv[2];
if (!closureDirectory) throw new Error("usage: bun closure-install.ts <closure-directory>");

const lock = JSON.parse(readFileSync("closure.lock.json", "utf8")) as { schema: number; packages: ClosurePackage[] };
if (lock.schema !== 1) throw new Error(`closure.lock.json: unsupported schema ${lock.schema}`);

const bunLockLines = readFileSync("bun.lock", "utf8").split("\n");

function bunLockEntry(name: string, version: string): string {
  const prefix = `"${name}": ["${name}@${version}",`;
  const matches = bunLockLines.filter((line) => line.trimStart().startsWith(prefix));
  if (matches.length !== 1) throw new Error(`${name}@${version}: expected one bun.lock entry, found ${matches.length}`);
  return matches[0];
}

for (const pkg of lock.packages) {
  const bytes = readFileSync(join(closureDirectory, pkg.file));
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const sha512 = createHash("sha512").update(bytes);
  const sha512Hex = sha512.digest("hex");
  const integrity = `sha512-${createHash("sha512").update(bytes).digest("base64")}`;
  if (sha256 !== pkg.sha256) throw new Error(`${pkg.file}: sha256 mismatch`);
  if (sha512Hex !== pkg.sha512Hex || integrity !== pkg.integrity) throw new Error(`${pkg.file}: sha512 mismatch`);
  if (!bunLockEntry(pkg.name, pkg.version).includes(`"${pkg.integrity}"`)) {
    throw new Error(`${pkg.name}@${pkg.version}: bun.lock integrity differs from closure.lock.json`);
  }
}

for (const pkg of lock.packages) {
  const destination = join("node_modules", pkg.name);
  mkdirSync(destination, { recursive: true });
  const extracted = Bun.spawnSync(
    ["tar", "-xzf", join(closureDirectory, pkg.file), "-C", destination, "--strip-components=1"],
    { stdout: "inherit", stderr: "inherit" },
  );
  if (extracted.exitCode !== 0) throw new Error(`${pkg.file}: tar exited ${extracted.exitCode}`);
  console.log(`closure ${pkg.name}@${pkg.version} ok`);
}
