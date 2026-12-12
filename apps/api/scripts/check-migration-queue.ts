// Migration queue guard (CI job `migration-queue`).
// Compares the PR's drizzle journal with the base branch's journal and fails when a new entry does not take the
// next slot of the serial queue (docs/programa/migracoes-alocacao.md), or when an entry already in base changed.
// Usage: bun run --cwd apps/api db:check-queue [base-ref]   (base-ref defaults to origin/main)
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

export type JournalEntry = {
  idx: number;
  when: number;
  tag: string;
  version?: string;
  breakpoints?: boolean;
};
export type Journal = { entries: JournalEntry[] };

export const QUEUE_HINT = "renumber at your queue turn, see docs/programa/migracoes-alocacao.md";

const pad4 = (n: number) => String(n).padStart(4, "0");

// Pure comparison: `sqlFiles` is the set of file names present in apps/api/db/migrations.
export function checkMigrationQueue(base: Journal, head: Journal, sqlFiles: ReadonlySet<string>): string[] {
  const problems: string[] = [];
  const baseByTag = new Map(base.entries.map((e) => [e.tag, e]));
  const headByTag = new Map(head.entries.map((e) => [e.tag, e]));

  // Entries that exist in base must be unchanged and must not be removed.
  for (const old of base.entries) {
    const now = headByTag.get(old.tag);
    if (!now) {
      problems.push(`${old.tag}: entry exists in base (idx ${old.idx}) but was removed from the journal`);
      continue;
    }
    const oldShape = JSON.stringify([old.idx, old.when, old.version, old.breakpoints]);
    const nowShape = JSON.stringify([now.idx, now.when, now.version, now.breakpoints]);
    if (oldShape !== nowShape) {
      problems.push(
        `${old.tag}: entry exists in base and was changed (base idx ${old.idx} when ${old.when}, found idx ${now.idx} when ${now.when})`,
      );
    }
  }

  // New entries take the next consecutive slots after the base maximum.
  const baseMaxIdx = Math.max(-1, ...base.entries.map((e) => e.idx));
  const baseMaxWhen = Math.max(0, ...base.entries.map((e) => e.when));
  const added = head.entries.filter((e) => !baseByTag.has(e.tag)).sort((a, b) => a.idx - b.idx);

  let prevWhen = baseMaxWhen;
  let prevLabel = `base max when`;
  added.forEach((e, i) => {
    const expectedIdx = baseMaxIdx + 1 + i;
    if (e.idx !== expectedIdx) {
      problems.push(
        `${e.tag}: expected idx ${expectedIdx} (base max ${baseMaxIdx} + ${i + 1}), found idx ${e.idx}`,
      );
    }

    const prefix = /^(\d{4})_/.exec(e.tag)?.[1];
    if (prefix !== pad4(e.idx)) {
      problems.push(
        `${e.tag}: expected tag prefix ${pad4(e.idx)}_ to match idx ${e.idx}, found ${prefix ? `${prefix}_` : "no NNNN_ prefix"}`,
      );
    }

    if (e.when <= prevWhen) {
      problems.push(
        `${e.tag}: when ${e.when} must be strictly greater than ${prevLabel} (${prevWhen})`,
      );
    }
    prevWhen = Math.max(prevWhen, e.when);
    prevLabel = e.tag;

    if (!sqlFiles.has(`${e.tag}.sql`)) {
      problems.push(`${e.tag}: migration file ${e.tag}.sql not found in apps/api/db/migrations`);
    }
  });

  return problems;
}

const REPO_ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const JOURNAL_REL = "apps/api/db/migrations/meta/_journal.json";
const journalPath = fileURLToPath(new URL("../db/migrations/meta/_journal.json", import.meta.url));
const migrationsDir = fileURLToPath(new URL("../db/migrations/", import.meta.url));

function main(argv: string[]): number {
  const base = argv[0] ?? "origin/main";

  const show = spawnSync("git", ["show", `${base}:${JOURNAL_REL}`], { cwd: REPO_ROOT, encoding: "utf8" });
  if (show.status !== 0) {
    console.error(`Cannot read ${JOURNAL_REL} at base ref "${base}": ${show.stderr.trim()}`);
    return 2;
  }

  const baseJournal = JSON.parse(show.stdout) as Journal;
  const headJournal = JSON.parse(readFileSync(journalPath, "utf8")) as Journal;
  const sqlFiles = new Set(readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")));

  const problems = checkMigrationQueue(baseJournal, headJournal, sqlFiles);
  if (problems.length > 0) {
    console.error(`Migration queue check failed against ${base} (${problems.length} problem(s)):`);
    for (const problem of problems) console.error(`  - ${problem}`);
    console.error(`\n${QUEUE_HINT}`);
    return 1;
  }

  const added = headJournal.entries.filter((e) => !baseJournal.entries.some((b) => b.tag === e.tag));
  console.log(
    added.length === 0
      ? `Migration queue OK: no new journal entries against ${base}.`
      : `Migration queue OK: ${added.length} new entr${added.length === 1 ? "y" : "ies"} against ${base} ` +
          `(${added.map((e) => e.tag).join(", ")}).`,
  );
  return 0;
}

if (import.meta.main) {
  process.exit(main(process.argv.slice(2)));
}
