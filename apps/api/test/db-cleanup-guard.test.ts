// RF-100 (#372): DB-gated suites that insert rows with fixed literal ids must clean up after
// themselves or be rerun-safe, otherwise a second run against a persistent test database collides
// (unique violation) or the rows leak into later suites sharing the dev coproperties. A suite counts
// as safe when the file has an afterAll, calls a reset-fixtures helper, or upserts
// (onConflictDoNothing/DoUpdate). Suites inserting only generated/random ids are rerun-safe by
// construction and are not flagged.
//
// Limits (documented, sections of the DB suites themselves remain the proof): values passed through
// a variable (`values(rows)`) or ids that are fixed expressions (`DEV_USER_ALPHA`) are not literals
// and are not seen; raw SQL inserts are not scanned. The guard's detection is unit-tested below on
// synthetic sources.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { SyntaxKind } from "typescript/unstable/ast";
import { tokenizeSource, type ScanToken } from "./source-scan.ts";
import { describe, expect, test } from "bun:test";

const SRC = resolve(import.meta.dir, "../src");

export interface CleanupAnalysis {
  dbGated: boolean;
  fixedIdInserts: { id: string; line: number }[];
  safe: boolean;
}

function lineIndex(source: string): (pos: number) => number {
  const starts = [0];
  for (let i = 0; i < source.length; i++) if (source.charCodeAt(i) === 10) starts.push(i + 1);
  return (pos) => {
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid]! <= pos) lo = mid; else hi = mid - 1;
    }
    return lo + 1;
  };
}

/** Index of the `(` for a callee name at `nameIdx`, skipping an optional `<...>` type list. */
function callParenAfter(tokens: ScanToken[], nameIdx: number): number {
  let j = nameIdx + 1;
  if (tokens[j]?.kind === SyntaxKind.LessThanToken) {
    let depth = 0;
    while (j < tokens.length) {
      const tk = tokens[j]!.kind;
      if (tk === SyntaxKind.LessThanToken) depth++;
      else if (tk === SyntaxKind.GreaterThanToken) depth--;
      else if (tk === SyntaxKind.GreaterThanGreaterThanToken) depth -= 2;
      else if (tk === SyntaxKind.GreaterThanGreaterThanGreaterThanToken) depth -= 3;
      j++;
      if (depth <= 0) break;
    }
  }
  return tokens[j]?.kind === SyntaxKind.OpenParenToken ? j : -1;
}

/** Index one past the `)` matching the `(` at `openIdx`, or tokens.length when unbalanced. */
function matchingClose(tokens: ScanToken[], openIdx: number): number {
  let depth = 0;
  for (let i = openIdx; i < tokens.length; i++) {
    if (tokens[i]?.kind === SyntaxKind.OpenParenToken) depth++;
    else if (tokens[i]?.kind === SyntaxKind.CloseParenToken) {
      depth--;
      if (depth === 0) return i + 1;
    }
  }
  return tokens.length;
}

export function analyzeCleanup(source: string): CleanupAnalysis {
  const tokens = tokenizeSource(source);
  const lineAt = lineIndex(source);
  const isIdent = (tok: ScanToken | undefined, text?: string): tok is ScanToken =>
    tok !== undefined && tok.kind === SyntaxKind.Identifier && (text === undefined || tok.text === text);

  const dbGated = tokens.some((t) => t.text === "TEST_DATABASE_URL" || t.value === "TEST_DATABASE_URL");

  const fixedIdInserts: { id: string; line: number }[] = [];
  for (let i = 0; i + 2 < tokens.length; i++) {
    if (tokens[i]?.kind !== SyntaxKind.DotToken || !isIdent(tokens[i + 1], "insert")) continue;
    const insertParen = callParenAfter(tokens, i + 1);
    if (insertParen < 0) continue;
    const afterInsert = matchingClose(tokens, insertParen);
    // `.insert(t).values(...)` — the values call must chain directly off the insert call.
    if (tokens[afterInsert]?.kind !== SyntaxKind.DotToken || !isIdent(tokens[afterInsert + 1], "values")) continue;
    const valuesParen = callParenAfter(tokens, afterInsert + 1);
    if (valuesParen < 0) continue;
    const end = matchingClose(tokens, valuesParen);
    for (let k = valuesParen; k + 2 < end; k++) {
      const key = tokens[k]!;
      const isIdKey = isIdent(key, "id") ||
        (key.kind === SyntaxKind.StringLiteral && key.value === "id");
      if (!isIdKey || tokens[k + 1]?.kind !== SyntaxKind.ColonToken) continue;
      const val = tokens[k + 2]!;
      if (val.kind === SyntaxKind.StringLiteral) fixedIdInserts.push({ id: val.value, line: lineAt(val.pos) });
    }
  }

  const called = new Set<string>();
  for (let i = 0; i + 1 < tokens.length; i++) {
    if (isIdent(tokens[i]) && tokens[i + 1]?.kind === SyntaxKind.OpenParenToken) called.add(tokens[i]!.text);
  }
  const safe =
    called.has("afterAll") ||
    called.has("onConflictDoNothing") ||
    called.has("onConflictDoUpdate") ||
    [...called].some((name) => /^reset[A-Za-z]*Fixtures?$/.test(name));

  return { dbGated, fixedIdInserts, safe };
}

// Documented exceptions. A file listed here must still be rerun-safe by construction (generated ids
// or rolled-back transactions); the reason says why no literal-id cleanup applies.
const CLEANUP_EXCEPTIONS: Record<string, string> = {};

function listTestFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listTestFiles(full));
    else if (entry.name.endsWith(".test.ts")) out.push(full);
  }
  return out;
}

describe("RF-100 cleanup guard: fixed-id inserts in DB suites need afterAll, a reset, or an upsert", () => {
  test("every DB-gated suite inserting fixed literal ids is cleanup-safe or excepted", () => {
    const files = listTestFiles(SRC);
    expect(files.length).toBeGreaterThan(100); // canary: an empty scan must not pass vacuously
    const offenders: string[] = [];
    for (const full of files) {
      const file = relative(SRC, full).split(sep).join("/");
      const analysis = analyzeCleanup(readFileSync(full, "utf8"));
      if (!analysis.dbGated || analysis.fixedIdInserts.length === 0 || analysis.safe) continue;
      if (file in CLEANUP_EXCEPTIONS) continue;
      const ids = analysis.fixedIdInserts.map((f) => `${f.id}@${f.line}`).join(", ");
      offenders.push(`${file} (${ids})`);
    }
    expect(offenders).toEqual([]);
  });

  test("no exception entry is stale (the file has no unguarded fixed-id inserts left)", () => {
    for (const file of Object.keys(CLEANUP_EXCEPTIONS)) {
      const analysis = analyzeCleanup(readFileSync(join(SRC, file), "utf8"));
      const unguarded = analysis.fixedIdInserts.length > 0 && !analysis.safe;
      expect(unguarded, `${file}: exception no longer needed`).toBe(true);
    }
  });

  // Detection proof on synthetic sources: the guard must see the shapes it claims to police.
  test("detects a plain fixed-id insert, and the three safe shapes", () => {
    const gated = `const DB = Boolean(process.env.TEST_DATABASE_URL);\n`;
    const plain = gated + `await tx.insert(task).values({ id: "t-1", title: "x" });`;
    expect(analyzeCleanup(plain)).toMatchObject({
      dbGated: true,
      safe: false,
      fixedIdInserts: [{ id: "t-1", line: 2 }],
    });
    const withAfterAll = plain + `\nafterAll(async () => {});`;
    expect(analyzeCleanup(withAfterAll).safe).toBe(true);
    const withUpsert = gated + `await tx.insert(task).values([{ id: "t-1" }]).onConflictDoNothing();`;
    expect(analyzeCleanup(withUpsert).safe).toBe(true);
    const withReset = gated + `await resetFixtures();\nawait tx.insert(task).values({ id: "t-1" });`;
    expect(analyzeCleanup(withReset).safe).toBe(true);
  });

  test("generated ids and variable values are not fixed-id inserts (documented limits)", () => {
    const gated = `const DB = Boolean(process.env.TEST_DATABASE_URL);\n`;
    const generated = gated + `await tx.insert(task).values({ id: crypto.randomUUID(), title: "x" });`;
    expect(analyzeCleanup(generated).fixedIdInserts).toEqual([]);
    const viaVariable = gated + `await tx.insert(task).values(rows);`;
    expect(analyzeCleanup(viaVariable).fixedIdInserts).toEqual([]);
    const notGated = `await tx.insert(task).values({ id: "t-1" });`;
    expect(analyzeCleanup(notGated).dbGated).toBe(false);
  });
});
