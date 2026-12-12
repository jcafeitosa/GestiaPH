// Content-drift guard for drizzle migrations. `drizzle-kit check` validates the snapshot chain but not its
// content, so a snapshot that lags behind schema.ts goes unnoticed. `drizzle-kit generate` on a clean tree
// must produce nothing: if it writes or rewrites any migration, snapshot or journal file, the committed
// files do not describe schema.ts. Generation writes into the working tree, so the directory is restored
// to its previous contents before the script exits, whatever the result.
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const apiDir = join(root, "apps/api");
const migrationsDir = join(apiDir, "db/migrations");

function readTree(dir) {
  const files = new Map();
  const walk = (d) => {
    // Dirent types come from the directory listing, so there is no stat-then-read window.
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, entry.name);
      if (entry.isDirectory()) {
        walk(p);
        continue;
      }
      // Read without a separate isFile() check, so there is no check-then-use window on the path.
      try {
        files.set(p, readFileSync(p, "utf8"));
      } catch (err) {
        if (err.code !== "EISDIR") throw err;
      }
    }
  };
  walk(dir);
  return files;
}

function restoreTree(dir, snapshot) {
  for (const p of readTree(dir).keys()) if (!snapshot.has(p)) rmSync(p);
  for (const [p, content] of snapshot) writeFileSync(p, content);
}

const before = readTree(migrationsDir);
const run = spawnSync("bunx", ["drizzle-kit", "generate", "--name", "drift_check"], {
  cwd: apiDir,
  env: { ...process.env, MIGRATE_DATABASE_URL: "postgres://check:check@localhost:5432/check" },
  encoding: "utf8",
});
const after = readTree(migrationsDir);
const drifted = [];
for (const p of new Set([...before.keys(), ...after.keys()])) {
  if (before.get(p) !== after.get(p)) drifted.push(relative(root, p));
}
restoreTree(migrationsDir, before);

// drizzle-kit can crash inside an interactive prompt (for example a policy rename) and still exit 0 when stdin is
// closed. A crash is a failed check, not a clean tree, so the output is scanned for an error as well as the status.
const output = `${run.stdout ?? ""}\n${run.stderr ?? ""}`;
if (run.status !== 0 || /(^|\n)\s*\w*Error[:\s]|\n\s+at .+\(.+:\d+:\d+\)/.test(output)) {
  console.error(output);
  console.error("drizzle-kit generate failed or crashed");
  process.exit(1);
}
if (drifted.length > 0) {
  console.error("Migration drift: drizzle-kit generate would change the migrations directory:");
  for (const p of drifted) console.error(`  ${p}`);
  console.error("Regenerate the latest snapshot from schema.ts, or add the missing migration in the same PR.");
  process.exit(1);
}
console.log("Migration drift check OK: schema.ts matches the latest snapshot.");
