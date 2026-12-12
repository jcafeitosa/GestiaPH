// Fails when the drizzle migration journal is not strictly increasing in `when` along `idx`.
// drizzle's migrator applies only migrations whose `when` is greater than the last applied one, so an
// out-of-order entry is skipped silently on any database that already ran a later migration.
import { readFileSync } from "node:fs";

const journalPath = new URL("../apps/api/db/migrations/meta/_journal.json", import.meta.url);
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

if (problems.length > 0) {
  console.error("Migration journal is not monotonic:");
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}
console.log(`Migration journal OK: ${journal.entries.length} entries, when strictly increasing.`);
