import { describe, expect, test } from "bun:test";
import {
  assertUniqueImportBatch,
  ConciliacionRuleError,
  evaluateMonthClose,
  type LedgerEntry,
  type MatchLayer,
  reconcile,
  type StatementLine,
  statementLineDedupeKey,
} from "./reconcile.ts";

const EXACT: MatchLayer = {
  name: "reference_amount",
  matchReference: true,
  amountTolerance: 0n,
  dateToleranceDays: null,
};

const NEAR: MatchLayer = {
  name: "amount_date",
  matchReference: false,
  amountTolerance: 0n,
  dateToleranceDays: 2,
};

function line(
  id: string,
  date: string,
  amount: bigint,
  reference = "",
  direction: "credit" | "debit" = "credit",
): StatementLine {
  return { id, date, amount, reference, direction, currency: "COP" };
}

function entry(id: string, date: string, amount: bigint, reference = "", direction?: "credit" | "debit"): LedgerEntry {
  const base: LedgerEntry = { id, date, amount, reference, currency: "COP" };
  return direction === undefined ? base : { ...base, direction };
}

describe("reconcile: layer 1 exact reference + amount", () => {
  test("matches on reference and amount, ignoring the date", () => {
    const result = reconcile({
      statementLines: [line("s1", "2026-11-03", 100_000n, "REF-1")],
      ledgerEntries: [entry("l1", "2026-11-20", 100_000n, "REF-1")],
      layers: [EXACT],
    });
    expect(result.matches).toEqual([{ statementLineId: "s1", ledgerEntryId: "l1", layer: "reference_amount" }]);
    expect(result.unmatchedLines).toEqual([]);
    expect(result.unmatchedLedgerEntryIds).toEqual([]);
  });

  test("compares references ignoring case and extra whitespace", () => {
    const result = reconcile({
      statementLines: [line("s1", "2026-11-03", 5_000n, "  pago  apto 101 ")],
      ledgerEntries: [entry("l1", "2026-11-03", 5_000n, "PAGO APTO 101")],
      layers: [EXACT],
    });
    expect(result.matches).toHaveLength(1);
  });

  test("same reference but different amount does not match", () => {
    const result = reconcile({
      statementLines: [line("s1", "2026-11-03", 5_000n, "REF")],
      ledgerEntries: [entry("l1", "2026-11-03", 5_001n, "REF")],
      layers: [EXACT],
    });
    expect(result.matches).toEqual([]);
    expect(result.unmatchedLines).toEqual([{ statementLineId: "s1", reason: "no_candidate" }]);
    expect(result.unmatchedLedgerEntryIds).toEqual(["l1"]);
  });

  test("an empty reference never matches by reference", () => {
    const result = reconcile({
      statementLines: [line("s1", "2026-11-03", 5_000n, "   ")],
      ledgerEntries: [entry("l1", "2026-11-03", 5_000n, "")],
      layers: [EXACT],
    });
    expect(result.matches).toEqual([]);
  });
});

describe("reconcile: layer 2 amount + date tolerance", () => {
  test("date tolerance is inclusive at the boundary", () => {
    const ok = reconcile({
      statementLines: [line("s1", "2026-11-03", 7_000n)],
      ledgerEntries: [entry("l1", "2026-11-05", 7_000n)],
      layers: [NEAR],
    });
    expect(ok.matches).toHaveLength(1);

    const outside = reconcile({
      statementLines: [line("s1", "2026-11-03", 7_000n)],
      ledgerEntries: [entry("l1", "2026-11-06", 7_000n)],
      layers: [NEAR],
    });
    expect(outside.matches).toEqual([]);
    expect(outside.unmatchedLines).toEqual([{ statementLineId: "s1", reason: "no_candidate" }]);
  });

  test("amount tolerance is injected, not hard-coded", () => {
    const tolerant: MatchLayer = { ...NEAR, amountTolerance: 50n };
    const within = reconcile({
      statementLines: [line("s1", "2026-11-03", 1_000n)],
      ledgerEntries: [entry("l1", "2026-11-03", 1_040n)],
      layers: [tolerant],
    });
    expect(within.matches).toHaveLength(1);

    const beyond = reconcile({
      statementLines: [line("s1", "2026-11-03", 1_000n)],
      ledgerEntries: [entry("l1", "2026-11-03", 1_051n)],
      layers: [tolerant],
    });
    expect(beyond.matches).toEqual([]);
  });

  test("layers run in order: a reference match wins before the amount layer", () => {
    const result = reconcile({
      statementLines: [line("s1", "2026-11-03", 9_000n, "REF-A")],
      ledgerEntries: [entry("near", "2026-11-03", 9_000n), entry("ref", "2026-11-10", 9_000n, "REF-A")],
      layers: [EXACT, NEAR],
    });
    expect(result.matches).toEqual([{ statementLineId: "s1", ledgerEntryId: "ref", layer: "reference_amount" }]);
    expect(result.unmatchedLedgerEntryIds).toEqual(["near"]);
  });
});

describe("reconcile: invariants, ties and edge cases", () => {
  test("same amount twice is resolved by date proximity, each entry used once", () => {
    const result = reconcile({
      statementLines: [line("s1", "2026-11-01", 100n), line("s2", "2026-11-10", 100n)],
      ledgerEntries: [entry("l1", "2026-11-01", 100n), entry("l2", "2026-11-10", 100n)],
      layers: [NEAR],
    });
    expect(result.matches).toEqual([
      { statementLineId: "s1", ledgerEntryId: "l1", layer: "amount_date" },
      { statementLineId: "s2", ledgerEntryId: "l2", layer: "amount_date" },
    ]);
    expect(result.unmatchedLines).toEqual([]);
  });

  test("a tie for the best candidate is not auto-matched", () => {
    const result = reconcile({
      statementLines: [line("s1", "2026-11-02", 100n)],
      ledgerEntries: [entry("l1", "2026-11-01", 100n), entry("l2", "2026-11-03", 100n)],
      layers: [NEAR],
    });
    expect(result.matches).toEqual([]);
    expect(result.unmatchedLines).toEqual([{ statementLineId: "s1", reason: "ambiguous" }]);
    expect(result.unmatchedLedgerEntryIds).toEqual(["l1", "l2"]);
  });

  test("two lines that both pick the same entry in one layer are both left ambiguous", () => {
    const result = reconcile({
      statementLines: [line("s1", "2026-11-01", 100n), line("s2", "2026-11-03", 100n)],
      ledgerEntries: [entry("l1", "2026-11-02", 100n)],
      layers: [NEAR],
    });
    expect(result.matches).toEqual([]);
    expect(result.unmatchedLines).toEqual([
      { statementLineId: "s1", reason: "ambiguous" },
      { statementLineId: "s2", reason: "ambiguous" },
    ]);
  });

  test("identical statement lines cannot both claim one ledger entry", () => {
    const result = reconcile({
      statementLines: [line("s1", "2026-11-03", 100n, "R"), line("s2", "2026-11-03", 100n, "R")],
      ledgerEntries: [entry("l1", "2026-11-03", 100n, "R")],
      layers: [EXACT],
    });
    expect(result.matches).toEqual([]);
    expect(result.unmatchedLines.map((u) => u.reason)).toEqual(["ambiguous", "ambiguous"]);
  });

  test("an ambiguous line can still match in a later layer", () => {
    const result = reconcile({
      statementLines: [line("s1", "2026-11-02", 100n, "X")],
      ledgerEntries: [
        entry("l1", "2026-11-01", 100n),
        entry("l2", "2026-11-03", 100n),
        entry("l3", "2026-11-01", 100n, "X"),
      ],
      layers: [NEAR, EXACT],
    });
    expect(result.matches).toEqual([{ statementLineId: "s1", ledgerEntryId: "l3", layer: "reference_amount" }]);
    expect(result.unmatchedLedgerEntryIds).toEqual(["l1", "l2"]);
  });

  test("no candidates at all: reported as no_candidate with leftovers on both sides", () => {
    const result = reconcile({
      statementLines: [line("s1", "2026-11-02", 100n)],
      ledgerEntries: [],
      layers: [NEAR],
    });
    expect(result).toEqual({
      matches: [],
      unmatchedLines: [{ statementLineId: "s1", reason: "no_candidate" }],
      unmatchedLedgerEntryIds: [],
    });
  });

  test("output does not depend on input order", () => {
    const lines = [line("s1", "2026-11-01", 100n), line("s2", "2026-11-10", 100n), line("s3", "2026-12-01", 5n)];
    const ledger = [entry("l1", "2026-11-01", 100n), entry("l2", "2026-11-10", 100n)];
    const forward = reconcile({ statementLines: lines, ledgerEntries: ledger, layers: [NEAR] });
    const reversed = reconcile({
      statementLines: [...lines].reverse(),
      ledgerEntries: [...ledger].reverse(),
      layers: [NEAR],
    });
    expect(reversed).toEqual(forward);
  });

  test("a ledger entry with a direction only matches a line with the same direction", () => {
    const debitEntry = entry("l1", "2026-11-03", 100n, "R", "debit");
    const creditLine = reconcile({
      statementLines: [line("s1", "2026-11-03", 100n, "R", "credit")],
      ledgerEntries: [debitEntry],
      layers: [EXACT],
    });
    expect(creditLine.matches).toEqual([]);

    const debitLine = reconcile({
      statementLines: [line("s1", "2026-11-03", 100n, "R", "debit")],
      ledgerEntries: [debitEntry],
      layers: [EXACT],
    });
    expect(debitLine.matches).toHaveLength(1);
  });

  test("a ledger entry without direction is a credit: a debit line does not match it", () => {
    const undirected = entry("l1", "2026-11-03", 100n, "R");

    const debitLine = reconcile({
      statementLines: [line("s1", "2026-11-03", 100n, "R", "debit")],
      ledgerEntries: [undirected],
      layers: [EXACT],
    });
    expect(debitLine.matches).toEqual([]);
    expect(debitLine.unmatchedLines).toEqual([{ statementLineId: "s1", reason: "no_candidate" }]);

    const creditLine = reconcile({
      statementLines: [line("s1", "2026-11-03", 100n, "R", "credit")],
      ledgerEntries: [undirected],
      layers: [EXACT],
    });
    expect(creditLine.matches).toHaveLength(1);
  });

  test("an entry consumed in layer 1 is never offered again in layer 2", () => {
    const result = reconcile({
      statementLines: [line("s1", "2026-11-03", 100n, "R"), line("s2", "2026-11-03", 100n)],
      ledgerEntries: [entry("l1", "2026-11-03", 100n, "R")],
      layers: [EXACT, NEAR],
    });
    expect(result.matches).toEqual([{ statementLineId: "s1", ledgerEntryId: "l1", layer: "reference_amount" }]);
    expect(result.unmatchedLines).toEqual([{ statementLineId: "s2", reason: "no_candidate" }]);
    expect(result.unmatchedLedgerEntryIds).toEqual([]);
  });

  test("a unique best entry that is tied for another line is not auto-matched", () => {
    // Line a (2026-11-04) sees only l1 at distance 1. Line b (2026-11-06) ties l1 and
    // l2 at distance 1, so l1 is contested: neither line may take it in this layer.
    const result = reconcile({
      statementLines: [line("a", "2026-11-04", 100n), line("b", "2026-11-06", 100n)],
      ledgerEntries: [entry("l1", "2026-11-05", 100n), entry("l2", "2026-11-07", 100n)],
      layers: [NEAR],
    });
    expect(result.matches).toEqual([]);
    expect(result.unmatchedLines).toEqual([
      { statementLineId: "a", reason: "ambiguous" },
      { statementLineId: "b", reason: "ambiguous" },
    ]);
    expect(result.unmatchedLedgerEntryIds).toEqual(["l1", "l2"]);
  });

  test("a line tied in an earlier layer with no candidate in the last one reports no_candidate", () => {
    const result = reconcile({
      statementLines: [line("s1", "2026-11-02", 100n, "X")],
      ledgerEntries: [entry("l1", "2026-11-01", 100n), entry("l2", "2026-11-03", 100n)],
      layers: [NEAR, EXACT],
    });
    expect(result.matches).toEqual([]);
    expect(result.unmatchedLines).toEqual([{ statementLineId: "s1", reason: "no_candidate" }]);
  });

  test("a line still tied in the last layer where it was evaluated stays ambiguous", () => {
    const result = reconcile({
      statementLines: [line("s1", "2026-11-02", 100n)],
      ledgerEntries: [entry("l1", "2026-11-01", 100n), entry("l2", "2026-11-03", 100n)],
      layers: [NEAR, { ...NEAR, name: "amount_date_again" }],
    });
    expect(result.unmatchedLines).toEqual([{ statementLineId: "s1", reason: "ambiguous" }]);
  });
});

describe("reconcile: reference and flag validation", () => {
  const valid = {
    statementLines: [line("s1", "2026-11-03", 100n)],
    ledgerEntries: [entry("l1", "2026-11-03", 100n)],
    layers: [NEAR],
  };

  test("rejects a non-string reference on a statement line, even when no layer uses it", () => {
    expect(() =>
      reconcile({
        ...valid,
        statementLines: [{ ...line("s1", "2026-11-03", 100n), reference: 42 as unknown as string }],
      }),
    ).toThrow(ConciliacionRuleError);
  });

  test("rejects a missing reference on a ledger entry", () => {
    expect(() =>
      reconcile({
        ...valid,
        ledgerEntries: [{ ...entry("l1", "2026-11-03", 100n), reference: undefined as unknown as string }],
      }),
    ).toThrow(ConciliacionRuleError);
  });

  test("rejects a non-boolean matchReference instead of treating it as truthy", () => {
    expect(() =>
      reconcile({ ...valid, layers: [{ ...NEAR, matchReference: "yes" as unknown as boolean }] }),
    ).toThrow(ConciliacionRuleError);
  });

  test("dedupe key rejects a non-string reference with the module error", () => {
    expect(() =>
      statementLineDedupeKey({
        bankConnectionId: "conn-1",
        fitid: null,
        date: "2026-11-03",
        amount: 100n,
        direction: "credit",
        reference: undefined as unknown as string,
      }),
    ).toThrow(ConciliacionRuleError);
  });
});

describe("reconcile: input validation", () => {
  const valid = {
    statementLines: [line("s1", "2026-11-03", 100n)],
    ledgerEntries: [entry("l1", "2026-11-03", 100n)],
    layers: [NEAR],
  };

  test("rejects JS numbers where minor-unit bigint is required", () => {
    expect(() =>
      reconcile({ ...valid, statementLines: [{ ...line("s1", "2026-11-03", 1n), amount: 100 as unknown as bigint }] }),
    ).toThrow(ConciliacionRuleError);
    expect(() =>
      reconcile({ ...valid, ledgerEntries: [{ ...entry("l1", "2026-11-03", 1n), amount: 100 as unknown as bigint }] }),
    ).toThrow(ConciliacionRuleError);
    expect(() =>
      reconcile({ ...valid, layers: [{ ...NEAR, amountTolerance: 5 as unknown as bigint }] }),
    ).toThrow(ConciliacionRuleError);
  });

  test("rejects zero and negative amounts", () => {
    expect(() => reconcile({ ...valid, statementLines: [line("s1", "2026-11-03", 0n)] })).toThrow(ConciliacionRuleError);
    expect(() => reconcile({ ...valid, ledgerEntries: [entry("l1", "2026-11-03", -1n)] })).toThrow(
      ConciliacionRuleError,
    );
  });

  test("rejects calendar-invalid and malformed dates instead of rolling them over", () => {
    expect(() => reconcile({ ...valid, statementLines: [line("s1", "2026-02-31", 100n)] })).toThrow(
      ConciliacionRuleError,
    );
    expect(() => reconcile({ ...valid, ledgerEntries: [entry("l1", "2025-02-29", 100n)] })).toThrow(
      ConciliacionRuleError,
    );
    expect(() => reconcile({ ...valid, statementLines: [line("s1", "2026-1-5", 100n)] })).toThrow(
      ConciliacionRuleError,
    );
    expect(() => reconcile({ ...valid, statementLines: [line("s1", "2028-02-29", 100n)] })).not.toThrow();
  });

  test("rejects duplicate ids on either side", () => {
    expect(() =>
      reconcile({ ...valid, statementLines: [line("s1", "2026-11-03", 1n), line("s1", "2026-11-04", 1n)] }),
    ).toThrow(ConciliacionRuleError);
    expect(() =>
      reconcile({ ...valid, ledgerEntries: [entry("l1", "2026-11-03", 1n), entry("l1", "2026-11-04", 1n)] }),
    ).toThrow(ConciliacionRuleError);
  });

  test("rejects mixed currencies in one run", () => {
    expect(() =>
      reconcile({
        ...valid,
        ledgerEntries: [{ ...entry("l1", "2026-11-03", 100n), currency: "USD" }],
      }),
    ).toThrow(ConciliacionRuleError);
  });

  test("rejects an invalid direction", () => {
    expect(() =>
      reconcile({
        ...valid,
        statementLines: [{ ...line("s1", "2026-11-03", 100n), direction: "in" as unknown as "credit" }],
      }),
    ).toThrow(ConciliacionRuleError);
  });

  test("rejects invalid layers", () => {
    expect(() => reconcile({ ...valid, layers: [] })).toThrow(ConciliacionRuleError);
    expect(() => reconcile({ ...valid, layers: [{ ...NEAR, amountTolerance: -1n }] })).toThrow(ConciliacionRuleError);
    expect(() => reconcile({ ...valid, layers: [{ ...NEAR, dateToleranceDays: 1.5 }] })).toThrow(ConciliacionRuleError);
    expect(() => reconcile({ ...valid, layers: [{ ...NEAR, dateToleranceDays: -1 }] })).toThrow(ConciliacionRuleError);
    expect(() => reconcile({ ...valid, layers: [{ ...NEAR, dateToleranceDays: null }] })).toThrow(
      ConciliacionRuleError,
    );
  });
});

describe("statementLineDedupeKey and assertUniqueImportBatch", () => {
  const base = {
    bankConnectionId: "conn-1",
    fitid: "FIT-00042",
    date: "2026-11-03",
    amount: 100_000n,
    direction: "credit" as const,
    reference: "PAGO",
  };

  test("FITID key is per connection and ignores surrounding spaces", () => {
    expect(statementLineDedupeKey({ ...base, fitid: " FIT-00042 " })).toBe(statementLineDedupeKey(base));
    expect(statementLineDedupeKey({ ...base, bankConnectionId: "conn-2" })).not.toBe(statementLineDedupeKey(base));
  });

  test("FITID key ignores date and amount changes made by the bank", () => {
    expect(statementLineDedupeKey({ ...base, amount: 1n, date: "2026-01-01" })).toBe(statementLineDedupeKey(base));
  });

  test("composite key without FITID normalizes the reference", () => {
    const csv = { ...base, fitid: null };
    expect(statementLineDedupeKey({ ...csv, reference: "  pago " })).toBe(
      statementLineDedupeKey({ ...csv, reference: "PAGO" }),
    );
    expect(statementLineDedupeKey({ ...csv, amount: 100_001n })).not.toBe(statementLineDedupeKey(csv));
    expect(statementLineDedupeKey({ ...csv, direction: "debit" })).not.toBe(statementLineDedupeKey(csv));
  });

  test("key validation rejects numbers and bad dates", () => {
    expect(() => statementLineDedupeKey({ ...base, amount: 1 as unknown as bigint })).toThrow(ConciliacionRuleError);
    expect(() => statementLineDedupeKey({ ...base, date: "2026-02-31" })).toThrow(ConciliacionRuleError);
  });

  test("a batch with a repeated key is refused as a whole", () => {
    const k1 = statementLineDedupeKey(base);
    const k2 = statementLineDedupeKey({ ...base, fitid: "FIT-2" });
    expect(() => assertUniqueImportBatch([k1, k2])).not.toThrow();
    expect(() => assertUniqueImportBatch([k1, k2, k1])).toThrow(ConciliacionRuleError);
  });
});

describe("evaluateMonthClose (RN-5)", () => {
  test("closed only when every line and entry is matched and the totals are equal", () => {
    const result = evaluateMonthClose({
      statementLines: [line("s1", "2026-11-03", 100n, "A"), line("s2", "2026-11-05", 50n, "B")],
      ledgerEntries: [entry("l1", "2026-11-03", 100n, "A"), entry("l2", "2026-11-05", 50n, "B")],
      layers: [EXACT],
    });
    expect(result).toEqual({ status: "closed", blockers: [] });
  });

  test("debits count negative on both sides and still close when they agree", () => {
    const result = evaluateMonthClose({
      statementLines: [line("s1", "2026-11-03", 500n, "A", "debit"), line("s2", "2026-11-04", 200n, "B")],
      ledgerEntries: [entry("l1", "2026-11-03", 500n, "A", "debit"), entry("l2", "2026-11-04", 200n, "B")],
      layers: [EXACT],
    });
    expect(result.status).toBe("closed");
  });

  test("no statement lines is open: there is no bank evidence", () => {
    const result = evaluateMonthClose({ statementLines: [], ledgerEntries: [], layers: [EXACT] });
    expect(result).toEqual({ status: "open", blockers: [{ code: "no_statement_lines" }] });
  });

  test("an unmatched statement line blocks the close with its reason", () => {
    const result = evaluateMonthClose({
      statementLines: [line("s1", "2026-11-03", 100n, "A")],
      ledgerEntries: [entry("l1", "2026-11-03", 100n, "Z")],
      layers: [EXACT],
    });
    expect(result.status).toBe("open");
    expect(result.blockers).toEqual([
      { code: "unmatched_statement_line", statementLineId: "s1", reason: "no_candidate" },
      { code: "unmatched_ledger_entry", ledgerEntryId: "l1" },
    ]);
  });

  test("a difference inside the injected tolerance still blocks the close", () => {
    const result = evaluateMonthClose({
      statementLines: [line("s1", "2026-11-03", 1_000n)],
      ledgerEntries: [entry("l1", "2026-11-03", 990n)],
      layers: [{ ...NEAR, amountTolerance: 50n }],
    });
    expect(result).toEqual({ status: "open", blockers: [{ code: "total_difference", difference: 10n }] });
  });
});
