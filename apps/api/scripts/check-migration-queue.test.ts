import { describe, expect, test } from "bun:test";
import { type Journal, type JournalEntry, checkMigrationQueue } from "./check-migration-queue.ts";

const entry = (idx: number, when: number, tag: string): JournalEntry => ({
  idx,
  version: "7",
  when,
  tag,
  breakpoints: true,
});

const base: Journal = {
  entries: [
    entry(0, 1796764711543, "0000_init"),
    entry(1, 1798001000000, "0001_wifi_credential"),
    entry(2, 1798001100000, "0002_push_subscription"),
  ],
};

const sql = new Set(["0000_init.sql", "0001_wifi_credential.sql", "0002_push_subscription.sql", "0003_m17_polls.sql"]);

const withAdded = (...added: JournalEntry[]): Journal => ({ entries: [...base.entries, ...added] });

describe("checkMigrationQueue", () => {
  test("passes when the journal is identical to base", () => {
    expect(checkMigrationQueue(base, base, sql)).toEqual([]);
  });

  test("passes for one new entry in the next consecutive slot", () => {
    const head = withAdded(entry(3, 1798001200000, "0003_m17_polls"));
    expect(checkMigrationQueue(base, head, sql)).toEqual([]);
  });

  test("passes for several new entries in consecutive slots with increasing when", () => {
    const head = withAdded(
      entry(3, 1798001200000, "0003_m17_polls"),
      entry(4, 1798001300000, "0004_m43_fornecedores"),
    );
    const sqlWithFour = new Set([...sql, "0004_m43_fornecedores.sql"]);
    expect(checkMigrationQueue(base, head, sqlWithFour)).toEqual([]);
  });

  test("fails when a new entry skips an index (gap)", () => {
    const head = withAdded(entry(4, 1798001200000, "0004_m17_polls"));
    const problems = checkMigrationQueue(base, head, new Set([...sql, "0004_m17_polls.sql"]));
    expect(problems.join("\n")).toContain("0004_m17_polls: expected idx 3 (base max 2 + 1), found idx 4");
  });

  test("fails when a new entry collides with an existing index", () => {
    const head = withAdded(entry(1, 1798001200000, "0001_collision"));
    const problems = checkMigrationQueue(base, head, new Set([...sql, "0001_collision.sql"]));
    expect(problems.join("\n")).toContain("0001_collision: expected idx 3");
  });

  test("fails when the new entry's when is not greater than the base maximum", () => {
    const head = withAdded(entry(3, 1798001100000, "0003_m17_polls"));
    const problems = checkMigrationQueue(base, head, sql);
    expect(problems.join("\n")).toContain("0003_m17_polls: when 1798001100000 must be strictly greater than base max when");
  });

  test("fails when when does not strictly increase across new entries", () => {
    const head = withAdded(
      entry(3, 1798001200000, "0003_m17_polls"),
      entry(4, 1798001200000, "0004_m43_fornecedores"),
    );
    const problems = checkMigrationQueue(base, head, new Set([...sql, "0004_m43_fornecedores.sql"]));
    expect(problems.join("\n")).toContain(
      "0004_m43_fornecedores: when 1798001200000 must be strictly greater than 0003_m17_polls (1798001200000)",
    );
  });

  test("fails when the tag prefix does not match the zero-padded idx", () => {
    const head = withAdded(entry(3, 1798001200000, "0007_m17_polls"));
    const problems = checkMigrationQueue(base, head, new Set([...sql, "0007_m17_polls.sql"]));
    expect(problems.join("\n")).toContain("0007_m17_polls: expected tag prefix 0003_ to match idx 3, found 0007_");
  });

  test("fails when the matching .sql file does not exist", () => {
    const head = withAdded(entry(3, 1798001200000, "0003_m99_missing"));
    const problems = checkMigrationQueue(base, head, sql);
    expect(problems.join("\n")).toContain("0003_m99_missing: migration file 0003_m99_missing.sql not found");
  });

  test("fails when an entry that exists in base was removed", () => {
    const head: Journal = { entries: [base.entries[0]!, base.entries[2]!] };
    const problems = checkMigrationQueue(base, head, sql);
    expect(problems.join("\n")).toContain("0001_wifi_credential: entry exists in base (idx 1) but was removed");
  });

  test("fails when an entry that exists in base was changed", () => {
    const head: Journal = {
      entries: [base.entries[0]!, { ...base.entries[1]!, when: 1798009999999 }, base.entries[2]!],
    };
    const problems = checkMigrationQueue(base, head, sql);
    expect(problems.join("\n")).toContain("0001_wifi_credential: entry exists in base and was changed");
  });

  test("reports every problem instead of stopping at the first", () => {
    const head = withAdded(entry(5, 1798001200000, "0005_a"), entry(6, 1798001000000, "0006_b"));
    const problems = checkMigrationQueue(base, head, new Set(sql));
    expect(problems.length).toBeGreaterThanOrEqual(4);
  });
});

import { checkOrphanSql, checkPublicPolicies, checkQueueDoc, checkSchemaPolicies } from "./check-migration-queue.ts";

describe("checkOrphanSql", () => {
  test("fails for a historical orphan at or below the journal head", () => {
    const problems = checkOrphanSql(base, new Set([...sql, "0002_tenant_rls_empty_guc.sql"]));
    expect(problems.join("\n")).toContain("0002_tenant_rls_empty_guc.sql: .sql file is not in the journal");
  });
  test("allows a future-prefix file waiting for its queue turn", () => {
    expect(checkOrphanSql(base, sql)).toEqual([]);
  });
});

describe("checkQueueDoc", () => {
  const doc = (head: number, next: number) => `---\njournal_head: ${head}\nproximo_slot: ${next}\n---\n`;
  test("passes when the queue matches the base head", () => {
    expect(checkQueueDoc(base, base, doc(2, 3))).toEqual([]);
  });
  test("passes when a turn PR updates the queue to its own head", () => {
    const head = withAdded(entry(3, 1798001200000, "0003_m17_polls"));
    expect(checkQueueDoc(base, head, doc(3, 4))).toEqual([]);
  });
  test("fails on stale queue and on proximo_slot != journal_head + 1", () => {
    expect(checkQueueDoc(base, base, doc(1, 2)).join("\n")).toContain("matches neither");
    expect(checkQueueDoc(base, base, doc(2, 9)).join("\n")).toContain("must be journal_head + 1");
    expect(checkQueueDoc(base, base, null).join("\n")).toContain("not found");
  });
});

describe("checkPublicPolicies (rule C)", () => {
  test("fails for TO public and for a missing TO clause in a new migration", () => {
    const problems = checkPublicPolicies(
      new Map([
        ["0106_x.sql", "CREATE POLICY p1 ON t TO public USING (true); CREATE POLICY p2 ON t USING (true);"],
      ]),
    );
    expect(problems.length).toBe(2);
    expect(problems.join("\n")).toContain("violates rule C");
  });
  test("passes for TO gestiaph_app / gestiaph_owner and for a justified allowlist", () => {
    expect(
      checkPublicPolicies(
        new Map([
          ["0106_x.sql", "CREATE POLICY p1 ON t TO gestiaph_app USING (true);"],
          ["0107_y.sql", "-- allow-public-policy: global catalog, no tenant column\nCREATE POLICY p2 ON c TO public USING (true);"],
        ]),
      ),
    ).toEqual([]);
  });
});

describe("checkPublicPolicies ALTER + checkSchemaPolicies (B0.3 gate)", () => {
  test("fails for ALTER POLICY ... TO public, passes for ALTER to gestiaph_app", () => {
    expect(
      checkPublicPolicies(new Map([["0109_x.sql", "ALTER POLICY p1 ON t TO public;"]])).length,
    ).toBe(1);
    expect(
      checkPublicPolicies(new Map([["0109_x.sql", "ALTER POLICY p1 ON t TO gestiaph_app;"]])),
    ).toEqual([]);
  });
  test("fails for pgPolicy without to: or with to public, passes app/owner", () => {
    const bad = 'pgPolicy("a", { as: "permissive", for: "all", using: sql`true` });\npgPolicy("b", { to: "public" });';
    expect(checkSchemaPolicies(bad).length).toBe(2);
    const ok = 'pgPolicy(name, { to: "gestiaph_app" });\npgPolicy("c", { to: "gestiaph_owner" });\npgPolicy("d", { to: "gestiaph_platform" });';
    expect(checkSchemaPolicies(ok)).toEqual([]);
  });
});
