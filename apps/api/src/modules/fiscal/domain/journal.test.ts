import { describe, expect, test } from "bun:test";
import {
  assertJournalTransition,
  assertPeriodOpen,
  buildApprovedPaymentEntry,
  buildReversal,
  closePeriod,
  JOURNAL_STATE,
  JournalRuleError,
  type JournalEntryDraft,
  type JournalEntryRecord,
  type JournalLine,
  type PostedEntryForReversal,
  periodOf,
  postDraftEntry,
  postJournalEntry,
  validateJournalEntry,
} from "./journal.ts";

const CASH = "1105";
const RECEIVABLE = "1305";
const UNAPPLIED = "2805";

const balanced: JournalEntryDraft = {
  currency: "COP",
  entryDate: "2026-12-10",
  lines: [
    { accountCode: CASH, debit: 500_000n, credit: 0n },
    { accountCode: RECEIVABLE, debit: 0n, credit: 500_000n },
  ],
};

describe("validateJournalEntry (RN-1)", () => {
  test("accepts a balanced entry and derives the period", () => {
    const entry = validateJournalEntry(balanced);
    expect(entry.period).toBe("2026-12");
    expect(entry.totalMinor).toBe(500_000n);
    expect(entry.lines).toHaveLength(2);
  });

  test("accepts several debit and credit lines that balance", () => {
    const entry = validateJournalEntry({
      ...balanced,
      lines: [
        { accountCode: CASH, debit: 300_000n, credit: 0n },
        { accountCode: CASH, debit: 200_000n, credit: 0n },
        { accountCode: RECEIVABLE, debit: 0n, credit: 500_000n },
      ],
    });
    expect(entry.totalMinor).toBe(500_000n);
  });

  test("rejects an unbalanced entry", () => {
    const draft: JournalEntryDraft = {
      ...balanced,
      lines: [
        { accountCode: CASH, debit: 500_000n, credit: 0n },
        { accountCode: RECEIVABLE, debit: 0n, credit: 499_999n },
      ],
    };
    expect(() => validateJournalEntry(draft)).toThrow(JournalRuleError);
  });

  test("detects a one-cent imbalance on large amounts without float error", () => {
    const big = 9_007_199_254_740_993n; // above Number.MAX_SAFE_INTEGER
    const draft: JournalEntryDraft = {
      ...balanced,
      lines: [
        { accountCode: CASH, debit: big, credit: 0n },
        { accountCode: RECEIVABLE, debit: 0n, credit: big - 1n },
      ],
    };
    expect(() => validateJournalEntry(draft)).toThrow(JournalRuleError);
    const ok: JournalEntryDraft = {
      ...balanced,
      lines: [
        { accountCode: CASH, debit: big, credit: 0n },
        { accountCode: RECEIVABLE, debit: 0n, credit: big },
      ],
    };
    expect(validateJournalEntry(ok).totalMinor).toBe(big);
  });

  test("requires at least two lines", () => {
    expect(() =>
      validateJournalEntry({ ...balanced, lines: [{ accountCode: CASH, debit: 1n, credit: 0n }] }),
    ).toThrow(JournalRuleError);
    expect(() => validateJournalEntry({ ...balanced, lines: [] })).toThrow(JournalRuleError);
  });

  test("rejects negative amounts", () => {
    const draft: JournalEntryDraft = {
      ...balanced,
      lines: [
        { accountCode: CASH, debit: -10n, credit: 0n },
        { accountCode: RECEIVABLE, debit: 0n, credit: -10n },
      ],
    };
    expect(() => validateJournalEntry(draft)).toThrow(JournalRuleError);
  });

  test("rejects a line with amounts on both sides", () => {
    const draft: JournalEntryDraft = {
      ...balanced,
      lines: [
        { accountCode: CASH, debit: 10n, credit: 10n },
        { accountCode: RECEIVABLE, debit: 0n, credit: 0n },
      ],
    };
    expect(() => validateJournalEntry(draft)).toThrow(/both debit and credit/);
  });

  test("rejects a line with no amount on either side", () => {
    const draft: JournalEntryDraft = {
      ...balanced,
      lines: [
        { accountCode: CASH, debit: 0n, credit: 0n },
        { accountCode: RECEIVABLE, debit: 0n, credit: 0n },
      ],
    };
    expect(() => validateJournalEntry(draft)).toThrow(/one side/);
  });

  test("rejects empty or blank account codes and trims valid ones", () => {
    expect(() =>
      validateJournalEntry({
        ...balanced,
        lines: [
          { accountCode: "  ", debit: 1n, credit: 0n },
          { accountCode: RECEIVABLE, debit: 0n, credit: 1n },
        ],
      }),
    ).toThrow(JournalRuleError);
    const entry = validateJournalEntry({
      ...balanced,
      lines: [
        { accountCode: ` ${CASH} `, debit: 1n, credit: 0n },
        { accountCode: RECEIVABLE, debit: 0n, credit: 1n },
      ],
    });
    expect(entry.lines[0]?.accountCode).toBe(CASH);
  });

  test("keeps the traceability reference without using it for balancing", () => {
    const lines: JournalLine[] = [
      { accountCode: CASH, debit: 5n, credit: 0n, reference: "pay-1" },
      { accountCode: RECEIVABLE, debit: 0n, credit: 5n },
    ];
    const entry = validateJournalEntry({ ...balanced, lines });
    expect(entry.lines[0]?.reference).toBe("pay-1");
    expect(entry.lines[1]?.reference).toBeUndefined();
  });

  test("rejects a JS number where a bigint minor-unit amount is required", () => {
    const draft = {
      ...balanced,
      lines: [
        { accountCode: CASH, debit: 500_000, credit: 0n },
        { accountCode: RECEIVABLE, debit: 0n, credit: 500_000n },
      ],
    } as unknown as JournalEntryDraft;
    expect(() => validateJournalEntry(draft)).toThrow(/bigint/);
  });

  test("rejects calendar-invalid and malformed dates", () => {
    expect(() => validateJournalEntry({ ...balanced, entryDate: "2026-02-31" })).toThrow(
      JournalRuleError,
    );
    expect(() => validateJournalEntry({ ...balanced, entryDate: "2025-02-29" })).toThrow(
      JournalRuleError,
    );
    expect(() => validateJournalEntry({ ...balanced, entryDate: "2026-1-5" })).toThrow(
      JournalRuleError,
    );
    expect(validateJournalEntry({ ...balanced, entryDate: "2028-02-29" }).period).toBe("2028-02");
  });

  test("rejects an invalid currency code", () => {
    expect(() => validateJournalEntry({ ...balanced, currency: "cop" })).toThrow(JournalRuleError);
    expect(() => validateJournalEntry({ ...balanced, currency: "" })).toThrow(JournalRuleError);
  });
});

describe("periodOf", () => {
  test("returns YYYY-MM for a valid date and rejects invalid ones", () => {
    expect(periodOf("2026-01-31")).toBe("2026-01");
    expect(() => periodOf("2026-04-31")).toThrow(JournalRuleError);
  });
});

describe("period-close guard (RN-2)", () => {
  test("an open period accepts postings", () => {
    expect(() => assertPeriodOpen("2026-12", "open")).not.toThrow();
    expect(postJournalEntry(balanced, "open").period).toBe("2026-12");
  });

  test("a closed period rejects new postings", () => {
    expect(() => assertPeriodOpen("2026-11", "closed")).toThrow(/closed/);
    expect(() => postJournalEntry(balanced, "closed")).toThrow(JournalRuleError);
  });

  test("an unknown status is never treated as postable", () => {
    expect(() => assertPeriodOpen("2026-12", "pending" as unknown as "open")).toThrow(
      JournalRuleError,
    );
  });

  test("closing an open period works once; closing a closed period is refused", () => {
    expect(closePeriod("open", 0)).toBe("closed");
    expect(() => closePeriod("closed", 0)).toThrow(JournalRuleError);
  });

  test("refuses to close a period while draft entries are pending", () => {
    expect(() => closePeriod("open", 1)).toThrow(/1 draft entries are pending/);
    expect(() => closePeriod("open", 3)).toThrow(JournalRuleError);
  });

  test("pendingDraftCount must be a non-negative integer", () => {
    expect(() => closePeriod("open", -1)).toThrow(/non-negative integer/);
    expect(() => closePeriod("open", 1.5)).toThrow(/non-negative integer/);
    expect(() => closePeriod("open", Number.NaN)).toThrow(/non-negative integer/);
  });

  test("a posted entry cannot go back to draft (T-1)", () => {
    expect(() => assertJournalTransition(JOURNAL_STATE.POSTED, JOURNAL_STATE.DRAFT)).toThrow(
      /illegal journal state transition/,
    );
    expect(() => assertJournalTransition(JOURNAL_STATE.VOIDED, JOURNAL_STATE.DRAFT)).toThrow(
      JournalRuleError,
    );
    expect(() => assertJournalTransition(JOURNAL_STATE.DRAFT, JOURNAL_STATE.POSTED)).not.toThrow();
  });

  test("postDraftEntry posts a balanced draft in an open period", () => {
    const record: JournalEntryRecord = { state: JOURNAL_STATE.DRAFT, entry: balanced };
    const posted = postDraftEntry(record, "open");
    expect(posted.state).toBe(JOURNAL_STATE.POSTED);
    expect(posted.entry.period).toBe("2026-12");
  });

  test("postDraftEntry refuses a posted record, an unbalanced draft or a closed period", () => {
    const posted: JournalEntryRecord = { state: JOURNAL_STATE.POSTED, entry: balanced };
    expect(() => postDraftEntry(posted, "open")).toThrow(/illegal journal state transition/);

    const unbalanced: JournalEntryRecord = {
      state: JOURNAL_STATE.DRAFT,
      entry: {
        ...balanced,
        lines: [
          { accountCode: CASH, debit: 1n, credit: 0n },
          { accountCode: RECEIVABLE, debit: 0n, credit: 2n },
        ],
      },
    };
    expect(() => postDraftEntry(unbalanced, "open")).toThrow(/unbalanced/);

    const draft: JournalEntryRecord = { state: JOURNAL_STATE.DRAFT, entry: balanced };
    expect(() => postDraftEntry(draft, "closed")).toThrow(/closed/);
  });

  test("an unbalanced entry is refused even in an open period", () => {
    const draft: JournalEntryDraft = {
      ...balanced,
      lines: [
        { accountCode: CASH, debit: 1n, credit: 0n },
        { accountCode: RECEIVABLE, debit: 0n, credit: 2n },
      ],
    };
    expect(() => postJournalEntry(draft, "open")).toThrow(/unbalanced/);
  });
});

describe("buildApprovedPaymentEntry (cash in, receivable out)", () => {
  const base = {
    paymentRef: "pay-100",
    approved: true,
    currency: "COP",
    entryDate: "2026-12-10",
    amount: 700_000n,
    allocations: [
      { chargeId: "c-oct", amount: 300_000n },
      { chargeId: "c-nov", amount: 300_000n },
      { chargeId: "c-dec", amount: 100_000n },
    ],
    unapplied: 0n,
    cashAccountCode: CASH,
    receivableAccountCode: RECEIVABLE,
  };

  test("debits cash for the total and credits receivable per charge", () => {
    const draft = buildApprovedPaymentEntry(base);
    expect(draft.lines[0]).toEqual({
      accountCode: CASH,
      debit: 700_000n,
      credit: 0n,
      reference: "pay-100",
    });
    expect(draft.lines.slice(1).map((l) => [l.accountCode, l.credit, l.reference])).toEqual([
      [RECEIVABLE, 300_000n, "c-oct"],
      [RECEIVABLE, 300_000n, "c-nov"],
      [RECEIVABLE, 100_000n, "c-dec"],
    ]);
    expect(validateJournalEntry(draft).totalMinor).toBe(700_000n);
  });

  test("an overpayment credits the injected unapplied account and stays balanced", () => {
    const draft = buildApprovedPaymentEntry({
      ...base,
      amount: 900_000n,
      unapplied: 200_000n,
      unappliedAccountCode: UNAPPLIED,
    });
    const last = draft.lines[draft.lines.length - 1];
    expect(last).toEqual({
      accountCode: UNAPPLIED,
      debit: 0n,
      credit: 200_000n,
      reference: "pay-100",
    });
    expect(() => validateJournalEntry(draft)).not.toThrow();
  });

  test("an overpayment without an unapplied account is refused", () => {
    expect(() => buildApprovedPaymentEntry({ ...base, amount: 800_000n, unapplied: 100_000n })).toThrow(
      /unapplied credit account/,
    );
    expect(() =>
      buildApprovedPaymentEntry({
        ...base,
        amount: 800_000n,
        unapplied: 100_000n,
        unappliedAccountCode: "  ",
      }),
    ).toThrow(JournalRuleError);
  });

  test("a payment with no charges goes entirely to the unapplied account", () => {
    const draft = buildApprovedPaymentEntry({
      ...base,
      amount: 50_000n,
      allocations: [],
      unapplied: 50_000n,
      unappliedAccountCode: UNAPPLIED,
    });
    expect(draft.lines).toHaveLength(2);
    expect(() => validateJournalEntry(draft)).not.toThrow();
  });

  test("refuses a payment that is not approved", () => {
    expect(() => buildApprovedPaymentEntry({ ...base, approved: false })).toThrow(
      /approved payment/,
    );
  });

  test("refuses allocations that do not add up to the amount", () => {
    expect(() => buildApprovedPaymentEntry({ ...base, amount: 700_001n })).toThrow(
      /must equal the payment amount/,
    );
  });

  test("refuses zero or negative amounts and zero allocations", () => {
    expect(() => buildApprovedPaymentEntry({ ...base, amount: 0n, allocations: [] })).toThrow(
      /> 0/,
    );
    expect(() => buildApprovedPaymentEntry({ ...base, amount: -1n })).toThrow(JournalRuleError);
    expect(() =>
      buildApprovedPaymentEntry({
        ...base,
        allocations: [...base.allocations, { chargeId: "c-zero", amount: 0n }],
      }),
    ).toThrow(/must be > 0/);
  });

  test("refuses duplicate charge ids", () => {
    expect(() =>
      buildApprovedPaymentEntry({
        ...base,
        allocations: [
          { chargeId: "c-x", amount: 350_000n },
          { chargeId: "c-x", amount: 350_000n },
        ],
      }),
    ).toThrow(/duplicate charge id/);
  });

  test("refuses a JS number where bigint is required", () => {
    expect(() =>
      buildApprovedPaymentEntry({ ...base, amount: 700_000 as unknown as bigint }),
    ).toThrow(/bigint/);
  });

  test("refuses the same cash and receivable account", () => {
    expect(() =>
      buildApprovedPaymentEntry({ ...base, receivableAccountCode: CASH }),
    ).toThrow(/different accounts/);
  });

  test("refuses empty injected account codes and an empty payment reference", () => {
    expect(() => buildApprovedPaymentEntry({ ...base, cashAccountCode: "" })).toThrow(
      JournalRuleError,
    );
    expect(() => buildApprovedPaymentEntry({ ...base, receivableAccountCode: " " })).toThrow(
      JournalRuleError,
    );
    expect(() => buildApprovedPaymentEntry({ ...base, paymentRef: "" })).toThrow(JournalRuleError);
  });

  test("the receipt date is taken as given; the entry period follows it", () => {
    const draft = buildApprovedPaymentEntry({ ...base, entryDate: "2027-01-02" });
    expect(validateJournalEntry(draft).period).toBe("2027-01");
  });

  test("refuses an invalid receipt date", () => {
    expect(() => buildApprovedPaymentEntry({ ...base, entryDate: "2026-02-31" })).toThrow(
      JournalRuleError,
    );
  });
});

describe("buildReversal (mirror with swapped sides, mandatory reason)", () => {
  const original: PostedEntryForReversal = {
    id: "je-1",
    state: JOURNAL_STATE.POSTED,
    currency: "COP",
    entryDate: "2026-11-20",
    period: "2026-11",
    lines: [
      { accountCode: CASH, debit: 400_000n, credit: 0n, reference: "pay-9" },
      { accountCode: RECEIVABLE, debit: 0n, credit: 400_000n, reference: "c-nov" },
    ],
    alreadyReversed: false,
  };

  const request = {
    original,
    reversalDate: "2026-12-10",
    reversalPeriodStatus: "open" as const,
    reason: "  pago duplicado  ",
    actorUserId: "user-1",
  };

  test("swaps debit and credit on every line, keeping accounts and references", () => {
    const plan = buildReversal(request);
    expect(plan.reversalOfId).toBe("je-1");
    expect(plan.reason).toBe("pago duplicado");
    expect(plan.actorUserId).toBe("user-1");
    expect(plan.entry.period).toBe("2026-12");
    expect(plan.entry.lines).toEqual([
      { accountCode: CASH, debit: 0n, credit: 400_000n, reference: "pay-9" },
      { accountCode: RECEIVABLE, debit: 400_000n, credit: 0n, reference: "c-nov" },
    ]);
  });

  test("the original lines are not mutated", () => {
    buildReversal(request);
    expect(original.lines[0]).toEqual({
      accountCode: CASH,
      debit: 400_000n,
      credit: 0n,
      reference: "pay-9",
    });
  });

  test("requires a non-empty reason and actor", () => {
    expect(() => buildReversal({ ...request, reason: "   " })).toThrow(/reversal reason/);
    expect(() => buildReversal({ ...request, actorUserId: "" })).toThrow(/reversal actor/);
  });

  test("only a posted entry can be reversed", () => {
    expect(() =>
      buildReversal({ ...request, original: { ...original, state: JOURNAL_STATE.DRAFT } }),
    ).toThrow(/only a posted entry/);
    expect(() =>
      buildReversal({ ...request, original: { ...original, state: JOURNAL_STATE.VOIDED } }),
    ).toThrow(/only a posted entry/);
  });

  test("an entry cannot be reversed twice", () => {
    expect(() =>
      buildReversal({ ...request, original: { ...original, alreadyReversed: true } }),
    ).toThrow(/already been reversed/);
  });

  test("swaps sides on lines without a reference, keeping every amount", () => {
    const plain: PostedEntryForReversal = {
      ...original,
      lines: [
        { accountCode: CASH, debit: 250_000n, credit: 0n },
        { accountCode: RECEIVABLE, debit: 0n, credit: 150_000n },
        { accountCode: UNAPPLIED, debit: 0n, credit: 100_000n },
      ],
    };
    const plan = buildReversal({ ...request, original: plain });
    expect(plan.entry.lines).toHaveLength(plain.lines.length);
    plain.lines.forEach((line, index) => {
      const reversed = plan.entry.lines[index];
      expect(reversed?.accountCode).toBe(line.accountCode);
      expect(reversed?.debit).toBe(line.credit);
      expect(reversed?.credit).toBe(line.debit);
      expect(reversed?.reference).toBeUndefined();
    });
  });

  test("a reversal dated before the original entry date is refused", () => {
    expect(() => buildReversal({ ...request, reversalDate: "2026-11-19" })).toThrow(
      /before the original entry date/,
    );
  });

  test("a reversal on the same day as the original entry is allowed", () => {
    const plan = buildReversal({ ...request, reversalDate: "2026-11-20" });
    expect(plan.entry.entryDate).toBe("2026-11-20");
  });

  test("the reversal goes to an open period only", () => {
    expect(() => buildReversal({ ...request, reversalPeriodStatus: "closed" })).toThrow(
      /closed/,
    );
  });

  test("the reversal date must be a calendar-valid date", () => {
    expect(() => buildReversal({ ...request, reversalDate: "2026-02-31" })).toThrow(
      JournalRuleError,
    );
  });

  test("a reversal of an original in a closed period is allowed when the reversal period is open", () => {
    const plan = buildReversal({ ...request, original: { ...original, period: "2026-11" } });
    expect(plan.entry.period).toBe("2026-12");
  });

  test("the reversal nets to zero when its lines are combined with the original", () => {
    const plan = buildReversal(request);
    const net = new Map<string, bigint>();
    for (const line of [...original.lines, ...plan.entry.lines]) {
      net.set(line.accountCode, (net.get(line.accountCode) ?? 0n) + line.debit - line.credit);
    }
    for (const value of net.values()) expect(value).toBe(0n);
  });
});
