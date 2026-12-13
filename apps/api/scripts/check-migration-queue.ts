// Migration queue guard (CI job `migration-queue`).
// Compares the PR's drizzle journal with the base branch's journal and fails when a new entry does not take the
// next slot of the serial queue (docs/engineering/banco-de-dados/fila-migrations.md), or when an entry already
// in base changed. Also: historical orphan .sql files, live-queue doc vs journal, and rule C (no new TO public).
// Usage: bun run --cwd apps/api db:check-queue [base-ref]   (base-ref defaults to origin/main)
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

export type JournalEntry = {
  idx: number;
  when: number;
  tag: string;
  version?: string;
  breakpoints?: boolean;
};
export type Journal = { entries: JournalEntry[] };

export const QUEUE_HINT = "renumber at your queue turn, see docs/engineering/banco-de-dados/fila-migrations.md";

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

// Historical orphan: a .sql file at or below the journal head that is not in the journal
// (e.g. the old 0002_tenant_rls_empty_guc.sql, identical to 0016). A file with a future
// prefix is a migration waiting for its queue turn and stays out of the journal by design.
export function checkOrphanSql(head: Journal, sqlFiles: ReadonlySet<string>): string[] {
  const tags = new Set(head.entries.map((e) => `${e.tag}.sql`));
  const headMaxIdx = Math.max(-1, ...head.entries.map((e) => e.idx));
  const problems: string[] = [];
  for (const file of [...sqlFiles].sort()) {
    if (tags.has(file)) continue;
    const prefix = /^(\d{4})_/.exec(file)?.[1];
    if (prefix === undefined || Number(prefix) <= headMaxIdx) {
      problems.push(
        `${file}: .sql file is not in the journal and its prefix is not a future queue slot (head ${pad4(headMaxIdx)}); ` +
          `remove it or journal it at its turn`,
      );
    }
  }
  return problems;
}

// Live queue doc (fila-migrations.md frontmatter) must agree with a journal it can see:
// the base head (branch cut before the last merge) or the head journal (turn PR updating
// the queue in the same PR). proximo_slot is always journal_head + 1.
export function checkQueueDoc(base: Journal, head: Journal, queueDoc: string | null): string[] {
  if (queueDoc === null) {
    return ["docs/engineering/banco-de-dados/fila-migrations.md: live queue doc not found"];
  }
  const field = (name: string) => {
    const m = new RegExp(`^${name}:\\s*(\\d+)`, "m").exec(queueDoc);
    return m ? Number(m[1]) : null;
  };
  const journalHead = field("journal_head");
  const proximoSlot = field("proximo_slot");
  if (journalHead === null || proximoSlot === null) {
    return ["fila-migrations.md: frontmatter must declare journal_head and proximo_slot"];
  }
  const problems: string[] = [];
  if (proximoSlot !== journalHead + 1) {
    problems.push(`fila-migrations.md: proximo_slot ${proximoSlot} must be journal_head + 1 (${journalHead + 1})`);
  }
  const baseMaxIdx = Math.max(-1, ...base.entries.map((e) => e.idx));
  const headMaxIdx = Math.max(-1, ...head.entries.map((e) => e.idx));
  if (journalHead !== baseMaxIdx && journalHead !== headMaxIdx) {
    problems.push(
      `fila-migrations.md: journal_head ${journalHead} matches neither base journal head ${baseMaxIdx} nor head journal head ${headMaxIdx}; update the live queue`,
    );
  }
  return problems;
}

// Rule C (decision #634, B0.3 gate): a policy in a NEW migration is born TO
// gestiaph_app (or TO gestiaph_owner with justification in the PR), never TO
// public and never without a TO clause (which defaults to public). ALTER POLICY
// ... TO public is the same violation by another verb. Global-catalog
// exception: a line `-- allow-public-policy: <justification>` in the same
// file, justification required.
export function checkPublicPolicies(newFiles: ReadonlyMap<string, string>): string[] {
  const problems: string[] = [];
  for (const [file, content] of [...newFiles.entries()].sort()) {
    const allow = /--\s*allow-public-policy:\s*(\S.*)$/m.exec(content);
    if (allow) continue;
    for (const stmt of content.split(";")) {
      const create = /create\s+policy\s+(?:"([^"]+)"|(\S+))/i.exec(stmt);
      const alter = /alter\s+policy\s+(?:"([^"]+)"|(\S+))/i.exec(stmt);
      if (!create && !alter) continue;
      const verb = create ? "CREATE" : "ALTER";
      const label = create?.[1] ?? create?.[2] ?? alter?.[1] ?? alter?.[2] ?? "(unnamed)";
      if (/\bto\s+"?public"?\b/i.test(stmt)) {
        problems.push(
          `${file}: ${verb} POLICY ${label} TO public violates rule C; use TO gestiaph_app (or add "-- allow-public-policy: <justification>" for a global catalog)`,
        );
      } else if (create && !/\bto\s+"?[a-z_]/i.test(stmt)) {
        problems.push(
          `${file}: CREATE POLICY ${label} has no TO clause (defaults to public) and violates rule C; use TO gestiaph_app`,
        );
      }
    }
  }
  return problems;
}

// Rule C in the Drizzle schema source: every pgPolicy(...) must declare
// to: "gestiaph_app" (or "gestiaph_owner" for owner/definer policies, or
// "gestiaph_platform" for the NOLOGIN platform-operator role of M42 global
// kill switch/audit, justification in the PR).
// Omitting `to` makes Drizzle emit TO public, so a missing or public `to`
// fails here before a migration is ever generated from the schema.
export function checkSchemaPolicies(schemaSource: string): string[] {
  const problems: string[] = [];
  for (const match of schemaSource.matchAll(/pgPolicy\(\s*(?:"([^"]+)"|([A-Za-z_$][\w$]*))\s*,/g)) {
    const label = match[1] ?? match[2] ?? "(unnamed)";
    const window = schemaSource.slice(match.index, match.index + 400);
    const to = /\bto:\s*"([^"]+)"/.exec(window);
    if (!to) {
      problems.push(
        `schema.ts: pgPolicy ${label} has no to: (Drizzle defaults to public) and violates rule C; use to: "gestiaph_app"`,
      );
    } else if (to[1] !== "gestiaph_app" && to[1] !== "gestiaph_owner" && to[1] !== "gestiaph_platform") {
      problems.push(
        `schema.ts: pgPolicy ${label} to: "${to[1]}" violates rule C; use to: "gestiaph_app" (or "gestiaph_owner"/"gestiaph_platform" with justification in the PR)`,
      );
    }
  }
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

  const queueDocPath = fileURLToPath(
    new URL("../../../docs/engineering/banco-de-dados/fila-migrations.md", import.meta.url),
  );
  const queueDoc = existsSync(queueDocPath) ? readFileSync(queueDocPath, "utf8") : null;
  const baseTags = new Set(baseJournal.entries.map((e) => e.tag));
  // Rule C covers every .sql not in the base journal: new journal entries AND
  // future-slot files still waiting for their queue turn (outside the journal
  // by design) — a TO public policy must fail when written, not at its turn.
  const newFiles = new Map<string, string>();
  for (const file of sqlFiles) {
    if (baseTags.has(file.replace(/\.sql$/, ""))) continue;
    newFiles.set(file, readFileSync(new URL(`../db/migrations/${file}`, import.meta.url), "utf8"));
  }
  const schemaPath = fileURLToPath(new URL("../src/db/schema.ts", import.meta.url));
  const schemaSource = existsSync(schemaPath) ? readFileSync(schemaPath, "utf8") : "";
  const problems = [
    ...checkMigrationQueue(baseJournal, headJournal, sqlFiles),
    ...checkOrphanSql(headJournal, sqlFiles),
    ...checkQueueDoc(baseJournal, headJournal, queueDoc),
    ...checkPublicPolicies(newFiles),
    ...checkSchemaPolicies(schemaSource),
  ];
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
