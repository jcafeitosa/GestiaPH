// Fails when the drizzle migration journal is not strictly increasing in `when` along `idx`.
// drizzle's migrator applies only migrations whose `when` is greater than the last applied one, so an
// out-of-order entry is skipped silently on any database that already ran a later migration.
// Also fails when a .sql file has no journal entry (orphan, e.g. the old 0002_tenant_rls_empty_guc.sql,
// removed by #704) or an entry has no file, and when a snapshot prevId points at a snapshot that does
// not exist (the broken 0047 chain, RF-165). SQL-only migrations have no snapshot by design, so only
// the snapshots that exist are chain-checked.
import { readdirSync, readFileSync } from "node:fs";

const journalPath = new URL("../apps/api/db/migrations/meta/_journal.json", import.meta.url);
const migrationsDir = new URL("../apps/api/db/migrations/", import.meta.url);
const metaDir = new URL("../apps/api/db/migrations/meta/", import.meta.url);
const journal = JSON.parse(readFileSync(journalPath, "utf8"));

const problems = [];
const byIdx = [...journal.entries].sort((a, b) => a.idx - b.idx);
const seen = new Set();
let latest = null;
for (const entry of byIdx) {
  if (seen.has(entry.idx)) problems.push(`${entry.tag}: duplicate idx ${entry.idx}`);
  seen.add(entry.idx);
  // drizzle compares against the newest `when` already applied, so check against the running maximum.
  if (latest !== null && entry.when <= latest.when) {
    problems.push(
      `${entry.tag}: when ${entry.when} is not greater than ${latest.tag} (${latest.when}); drizzle would skip it`,
    );
  }
  if (latest === null || entry.when > latest.when) latest = entry;
}

// Every .sql file needs a journal entry and every entry needs its .sql file. A file outside the journal
// is never applied by the migrator, so it can only mislead a reader into believing it ran.
const sqlFiles = new Set(readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")));
const tags = new Set(journal.entries.map((e) => `${e.tag}.sql`));
for (const file of [...sqlFiles].sort()) {
  if (!tags.has(file)) problems.push(`${file}: .sql file has no entry in _journal.json (orphan migration)`);
}
for (const entry of journal.entries) {
  if (!sqlFiles.has(`${entry.tag}.sql`)) problems.push(`${entry.tag}: journal entry without ${entry.tag}.sql`);
}

// Snapshot chain: prevId is the previous snapshot's id, or the zero UUID for the root snapshot (0000).
const snapshotFiles = readdirSync(metaDir).filter((f) => f.endsWith("_snapshot.json")).sort();
const snapshotIds = new Set();
for (const file of snapshotFiles) {
  const snapshot = JSON.parse(readFileSync(new URL(file, metaDir), "utf8"));
  snapshotIds.add(snapshot.id);
}
for (const file of snapshotFiles) {
  const snapshot = JSON.parse(readFileSync(new URL(file, metaDir), "utf8"));
  if (snapshot.prevId === "00000000-0000-0000-0000-000000000000") continue;
  if (!snapshotIds.has(snapshot.prevId)) {
    problems.push(`${file}: prevId ${snapshot.prevId} does not match any existing snapshot`);
  }
}

if (problems.length > 0) {
  console.error("Migration journal is not monotonic:");
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}
console.log(
  `Migration journal OK: ${journal.entries.length} entries, when strictly increasing, ${sqlFiles.size} sql files matched, ${snapshotFiles.length} snapshots chained.`,
);
