import { describe, expect, test } from "bun:test";
import {
  assertBalancedTransfer,
  assertFundAllowedForExpense,
  computeFundBalance,
  type Fund,
  type FundKind,
  FundsRuleError,
  type FundsPolicy,
  type FundsRuleCode,
  type FundMovement,
  planInflow,
  planOutflow,
  planReversal,
  planTransfer,
  reconcileMovement,
  requiresApprovalRecord,
  assertSpendingApproval,
  assertVerifiedSpendingApproval,
  summarizeFundMonth,
  validateReservePolicy,
} from "./funds.ts";

const ALL_FUND_KINDS: readonly FundKind[] = ["imprevistos", "extraordinario"];

const POLICY: FundsPolicy = {
  spendingApprovalThreshold: 1_000_000n,
  allowedApproverRoles: ["presidente", "secretario", "consejero"],
  allowedReconcilerRoles: ["revisor_fiscal", "accountant"],
};

const CURRENCY = "COP";

function makeFund(overrides: Partial<Fund> = {}): Fund {
  return {
    id: "f-imp",
    coPropertyId: "cp-a",
    kind: "imprevistos",
    currency: CURRENCY,
    status: "abierto",
    openingBalance: 0n,
    ...overrides,
  };
}

/** Turns a draft into a persisted movement with a fixed id. */
function persist(
  draft: Omit<FundMovement, "id" | "reconciledByRole">,
  id: string,
): FundMovement {
  return { ...draft, id, reconciledByRole: null };
}

function expectRuleError(fn: () => unknown, code: FundsRuleCode): void {
  let caught: unknown = null;
  try {
    fn();
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(FundsRuleError);
  if (caught instanceof FundsRuleError) expect(caught.code).toBe(code);
}

/** One inflow of 500_000 posted on 2026-10-05 by the tesorero, backed by acta A-1. */
function inflowMovement(id = "m-in-1", amount = 500_000n): FundMovement {
  return {
    id,
    coPropertyId: "cp-a",
    fundId: "f-imp",
    kind: "inflow",
    amount,
    sourceRef: `acta-${id}`,
    transferId: null,
    reversesId: null,
    reason: null,
    registeredByRole: "tesorero_consejo",
    reconciledByRole: null,
    postedOn: "2026-10-05",
  };
}

describe("computeFundBalance", () => {
  test("is opening balance plus the signed sum of movements", () => {
    const fund = makeFund({ openingBalance: 100_000n });
    const movements: FundMovement[] = [
      inflowMovement("m1", 500_000n),
      { ...inflowMovement("m2"), id: "m2", kind: "outflow", amount: -200_000n, sourceRef: "ap-2" },
    ];
    expect(computeFundBalance(fund, movements)).toBe(400_000n);
  });

  test("ignores movements of other funds", () => {
    const fund = makeFund();
    const other = { ...inflowMovement("m-other"), fundId: "f-extra" };
    expect(computeFundBalance(fund, [inflowMovement(), other])).toBe(500_000n);
  });

  test("an empty ledger returns the opening balance", () => {
    expect(computeFundBalance(makeFund({ openingBalance: 7n }), [])).toBe(7n);
  });

  test("rejects a movement that belongs to another coproperty (tenant isolation)", () => {
    const leaked = { ...inflowMovement(), coPropertyId: "cp-b" };
    expectRuleError(() => computeFundBalance(makeFund(), [leaked]), "tenant_mismatch");
  });

  test("rejects a persisted ledger whose balance would be negative", () => {
    const outflow = { ...inflowMovement("m-out"), kind: "outflow" as const, amount: -1n };
    expectRuleError(() => computeFundBalance(makeFund(), [outflow]), "ledger_inconsistent");
  });

  test("rejects duplicate movement ids", () => {
    const movements = [inflowMovement("dup"), inflowMovement("dup")];
    expectRuleError(() => computeFundBalance(makeFund(), movements), "ledger_inconsistent");
  });

  test("rejects zero amounts and sign that contradicts the kind", () => {
    expectRuleError(
      () => computeFundBalance(makeFund(), [inflowMovement("z", 0n)]),
      "invalid_input",
    );
    const wrongSign = { ...inflowMovement("w"), amount: -5n };
    expectRuleError(() => computeFundBalance(makeFund(), [wrongSign]), "invalid_input");
  });

  test("rejects a movement with a calendar-invalid date", () => {
    const bad = { ...inflowMovement("d"), postedOn: "2026-02-31" };
    expectRuleError(() => computeFundBalance(makeFund(), [bad]), "invalid_date");
  });

  test("rejects a non-bigint amount (no float money)", () => {
    const floaty = { ...inflowMovement("f"), amount: 5.5 as unknown as bigint };
    expectRuleError(() => computeFundBalance(makeFund(), [floaty]), "invalid_input");
  });

  test("rejects a currency that is not a 3-letter uppercase ISO code", () => {
    for (const currency of ["cop", "COPX", "", "C0P"]) {
      expectRuleError(() => computeFundBalance(makeFund({ currency }), []), "invalid_input");
    }
  });

  test("accepts the currency injected by the caller, not only COP", () => {
    expect(computeFundBalance(makeFund({ currency: "USD", openingBalance: 3n }), [])).toBe(3n);
  });

  test("rejects a negative opening balance and an unknown fund kind", () => {
    expectRuleError(() => computeFundBalance(makeFund({ openingBalance: -1n }), []), "invalid_input");
    expectRuleError(
      () => computeFundBalance(makeFund({ kind: "reserva" as unknown as Fund["kind"] }), []),
      "invalid_input",
    );
  });

  test("accepts inversion (FINV, D24) and rejects the operating fund, which is M8's", () => {
    expect(computeFundBalance(makeFund({ kind: "inversion", openingBalance: 2n }), [])).toBe(2n);
    expectRuleError(
      () => computeFundBalance(makeFund({ kind: "operativo" as unknown as Fund["kind"] }), []),
      "invalid_input",
    );
  });
});

describe("reversal movements against their original", () => {
  const original = inflowMovement("m-orig", 500_000n);

  function reversalOf(amount: bigint): FundMovement {
    return {
      ...inflowMovement("m-rev"),
      kind: "reversal",
      amount,
      sourceRef: null,
      reversesId: "m-orig",
      reason: "cotización duplicada",
      registeredByRole: "presidente",
      postedOn: "2026-10-20",
    };
  }

  test("a reversal with the same sign as its original is rejected", () => {
    expectRuleError(
      () => computeFundBalance(makeFund(), [original, reversalOf(500_000n)]),
      "invalid_input",
    );
  });

  test("a reversal with a different absolute amount is rejected", () => {
    expectRuleError(
      () => computeFundBalance(makeFund(), [original, reversalOf(-400_000n)]),
      "invalid_input",
    );
  });

  test("a zero-amount reversal is rejected", () => {
    expectRuleError(() => computeFundBalance(makeFund(), [original, reversalOf(0n)]), "invalid_input");
  });

  test("a reversal with the opposite sign and the same amount nets the balance to zero", () => {
    expect(computeFundBalance(makeFund(), [original, reversalOf(-500_000n)])).toBe(0n);
  });
});

describe("calendar dates (YYYY-MM-DD only)", () => {
  test("rejects 2026-02-31, 2025-02-29, month 13 and malformed input", () => {
    const withDate = (postedOn: string) => ({ ...inflowMovement("x"), postedOn });
    for (const postedOn of ["2026-02-31", "2025-02-29", "2026-13-01", "2026-1-1", "26-10-05"]) {
      expectRuleError(() => computeFundBalance(makeFund(), [withDate(postedOn)]), "invalid_date");
    }
  });

  test("accepts 2028-02-29 (leap day)", () => {
    const leap = { ...inflowMovement("leap"), postedOn: "2028-02-29" };
    expect(computeFundBalance(makeFund(), [leap])).toBe(500_000n);
  });
});

describe("planInflow (RN-1: authorizing record mandatory)", () => {
  test("creates a positive inflow tied to the acta", () => {
    const draft = planInflow({
      fund: makeFund(),
      movements: [],
      amount: 300_000n,
      sourceRef: "acta-M10-2026-07",
      registeredByRole: "tesorero_consejo",
      postedOn: "2026-10-05",
    });
    expect(draft.kind).toBe("inflow");
    expect(draft.amount).toBe(300_000n);
    expect(draft.sourceRef).toBe("acta-M10-2026-07");
    expect(draft.coPropertyId).toBe("cp-a");
    expect(draft.fundId).toBe("f-imp");
  });

  test("rejects a missing, null or blank source (409 source_required)", () => {
    for (const sourceRef of [null, "", "   "]) {
      expectRuleError(
        () =>
          planInflow({
            fund: makeFund(),
            movements: [],
            amount: 1n,
            sourceRef,
            registeredByRole: "tesorero_consejo",
            postedOn: "2026-10-05",
          }),
        "source_required",
      );
    }
  });

  test("rejects a source already used in the same coproperty, allows it in another", () => {
    const movements = [inflowMovement("m-1")];
    const input = {
      fund: makeFund(),
      movements,
      amount: 1n,
      sourceRef: "acta-m-1",
      registeredByRole: "tesorero_consejo",
      postedOn: "2026-10-05",
    };
    expectRuleError(() => planInflow(input), "source_already_used");
    // Uniqueness is per coproperty: the other coproperty has its own ledger.
    expect(() =>
      planInflow({ ...input, fund: makeFund({ coPropertyId: "cp-b" }), movements: [] }),
    ).not.toThrow();
  });

  test("rejects zero and negative amounts", () => {
    for (const amount of [0n, -10n]) {
      expectRuleError(
        () =>
          planInflow({
            fund: makeFund(),
            movements: [],
            amount,
            sourceRef: "acta-z",
            registeredByRole: "tesorero_consejo",
            postedOn: "2026-10-05",
          }),
        "invalid_input",
      );
    }
  });

  test("rejects a closed fund", () => {
    expectRuleError(
      () =>
        planInflow({
          fund: makeFund({ status: "cerrado" }),
          movements: [],
          amount: 1n,
          sourceRef: "acta-c",
          registeredByRole: "tesorero_consejo",
          postedOn: "2026-10-05",
        }),
      "fund_closed",
    );
  });
});

describe("planOutflow (RN-5: no overdraft, dual approval, spending threshold)", () => {
  const fund = makeFund();
  const movements = [inflowMovement("m-1", 500_000n)];

  function outflowInput(overrides: Partial<Parameters<typeof planOutflow>[0]> = {}) {
    return {
      fund,
      movements,
      amount: 200_000n,
      approvalRecordId: null,
      approverRoles: ["presidente", "consejero"],
      registeredByRole: "tesorero_consejo",
      postedOn: "2026-11-01",
      policy: POLICY,
      allowedFundKinds: ALL_FUND_KINDS,
      ...overrides,
    };
  }

  test("creates a negative outflow when dual approval is present", () => {
    const draft = planOutflow(outflowInput());
    expect(draft.kind).toBe("outflow");
    expect(draft.amount).toBe(-200_000n);
  });

  test("allows withdrawing exactly the balance and rejects one unit more", () => {
    expect(planOutflow(outflowInput({ amount: 500_000n })).amount).toBe(-500_000n);
    expectRuleError(
      () => planOutflow(outflowInput({ amount: 500_001n })),
      "insufficient_balance",
    );
  });

  test("needs two distinct approving roles", () => {
    expectRuleError(
      () => planOutflow(outflowInput({ approverRoles: ["presidente"] })),
      "dual_approval_required",
    );
    expectRuleError(
      () => planOutflow(outflowInput({ approverRoles: ["presidente", " presidente "] })),
      "dual_approval_required",
    );
  });

  test("rejects a role that is not allowed to approve", () => {
    expectRuleError(
      () => planOutflow(outflowInput({ approverRoles: ["presidente", "tesorero_consejo"] })),
      "forbidden_role",
    );
  });

  test("the registrant cannot approve its own outflow", () => {
    const policy: FundsPolicy = {
      ...POLICY,
      allowedApproverRoles: [...POLICY.allowedApproverRoles, "tesorero_consejo"],
    };
    expectRuleError(
      () =>
        planOutflow(
          outflowInput({ approverRoles: ["presidente", "tesorero_consejo"], policy }),
        ),
      "dual_approval_required",
    );
  });

  test("above the council threshold an approval record id is mandatory", () => {
    const big = { ...movements[0], amount: 2_000_000n } as FundMovement;
    const bigMovements = [big];
    expectRuleError(
      () => planOutflow(outflowInput({ movements: bigMovements, amount: 1_000_001n })),
      "approval_record_required",
    );
    // #544: a free-text id alone no longer authorizes the outflow; the resolved approval row is due.
    expectRuleError(
      () =>
        planOutflow(
          outflowInput({
            movements: bigMovements,
            amount: 1_000_001n,
            approvalRecordId: "approval-42",
          }),
        ),
      "approval_record_not_found",
    );
    const draft = planOutflow(
      outflowInput({
        movements: bigMovements,
        amount: 1_000_001n,
        approvalRecordId: "approval-42",
        verifiedApprovalRecord: { id: "approval-42", status: "approved", subjectType: "payment_intent", subjectId: "pay-42" },
        subjectType: "payment_intent",
        subjectId: "pay-42",
      }),
    );
    expect(draft.sourceRef).toBe("approval-42");
  });

  test("at exactly the threshold no approval record id is needed", () => {
    const draft = planOutflow(
      outflowInput({ movements: [{ ...movements[0], amount: 2_000_000n } as FundMovement], amount: 1_000_000n }),
    );
    expect(draft.amount).toBe(-1_000_000n);
  });

  test("a backdated outflow that overdraws an earlier date is rejected even if the final balance is fine", () => {
    // Inflow of 500_000 on 2026-10-05. An outflow of 200_000 dated 2026-10-01
    // leaves -200_000 on that day, although the final balance is 300_000.
    expectRuleError(
      () => planOutflow(outflowInput({ amount: 200_000n, postedOn: "2026-10-01" })),
      "insufficient_balance",
    );
  });

  test("a backdated outflow is accepted when every date in the timeline stays non-negative", () => {
    // Opening 300_000: 300_000 - 200_000 = 100_000 on 2026-10-01, then +500_000 on 10-05.
    const draft = planOutflow(
      outflowInput({ fund: makeFund({ openingBalance: 300_000n }), amount: 200_000n, postedOn: "2026-10-01" }),
    );
    expect(draft.amount).toBe(-200_000n);
    expect(draft.postedOn).toBe("2026-10-01");
  });

  test("the same approval record cannot authorize two outflows", () => {
    const first = persist({ ...planOutflow(outflowInput({ approvalRecordId: "approval-9", amount: 1n })), postedOn: "2026-11-01" }, "m-out-1");
    expectRuleError(
      () =>
        planOutflow(
          outflowInput({ approvalRecordId: "approval-9", movements: [...movements, first] }),
        ),
      "source_already_used",
    );
  });

  test("rejects a closed fund", () => {
    expectRuleError(
      () => planOutflow(outflowInput({ fund: makeFund({ status: "cerrado" }) })),
      "fund_closed",
    );
  });

  test("an outflow from a fund kind outside the allow-list is rejected", () => {
    // Contingency fund, but the expense type only allows the extraordinario fund.
    expectRuleError(
      () => planOutflow(outflowInput({ allowedFundKinds: ["extraordinario"] })),
      "fund_kind_not_allowed",
    );
  });

  test("an outflow from an allowed fund kind is accepted", () => {
    expect(planOutflow(outflowInput({ allowedFundKinds: ["imprevistos"] })).amount).toBe(-200_000n);
  });

  test("omitting the allow-list throws the module error, not a TypeError", () => {
    expectRuleError(
      () =>
        planOutflow(
          outflowInput({ allowedFundKinds: undefined as unknown as readonly FundKind[] }),
        ),
      "invalid_input",
    );
  });
});

describe("assertFundAllowedForExpense (fund kind allow-list per expense type)", () => {
  test("accepts a fund kind that is in the allow-list", () => {
    expect(() => assertFundAllowedForExpense("extraordinario", ["extraordinario"])).not.toThrow();
  });

  test("an extraordinary-works expense cannot be paid from the contingency fund unless allowed", () => {
    expectRuleError(
      () => assertFundAllowedForExpense("imprevistos", ["extraordinario"]),
      "fund_kind_not_allowed",
    );
    expect(() =>
      assertFundAllowedForExpense("imprevistos", ["extraordinario", "imprevistos"]),
    ).not.toThrow();
  });

  test("an empty allow-list rejects every fund kind", () => {
    expectRuleError(() => assertFundAllowedForExpense("imprevistos", []), "fund_kind_not_allowed");
    expectRuleError(() => assertFundAllowedForExpense("extraordinario", []), "fund_kind_not_allowed");
  });

  test("unknown kinds in the fund or in the allow-list are invalid input", () => {
    expectRuleError(
      () => assertFundAllowedForExpense("reserva" as unknown as FundKind, ALL_FUND_KINDS),
      "invalid_input",
    );
    expectRuleError(
      () => assertFundAllowedForExpense("imprevistos", ["reserva" as unknown as FundKind]),
      "invalid_input",
    );
  });

  test("a missing allow-list is invalid input, not a TypeError", () => {
    expectRuleError(
      () => assertFundAllowedForExpense("imprevistos", undefined as unknown as readonly FundKind[]),
      "invalid_input",
    );
  });
});

describe("validateReservePolicy (Ley 675 art. 35, 1% minimum, provisional)", () => {
  test("exactly 1% of the annual budget is accepted", () => {
    expect(
      validateReservePolicy({ annualBudget: 1_000_000n, reserveBudget: 10_000n }),
    ).toBe(10_000n);
  });

  test("one minor unit below 1% is rejected", () => {
    expectRuleError(
      () => validateReservePolicy({ annualBudget: 1_000_000n, reserveBudget: 9_999n }),
      "reserve_below_minimum",
    );
  });

  test("the required minimum is rounded up to the next minor unit", () => {
    // 1% of 1_000_001 is 10_001.01, so 10_001 is the minimum.
    expectRuleError(
      () => validateReservePolicy({ annualBudget: 1_000_001n, reserveBudget: 10_000n }),
      "reserve_below_minimum",
    );
    expect(
      validateReservePolicy({ annualBudget: 1_000_001n, reserveBudget: 10_001n }),
    ).toBe(10_001n);
  });

  test("a reserve above the minimum is accepted (editable upward)", () => {
    expect(
      validateReservePolicy({ annualBudget: 1_000_000n, reserveBudget: 25_000n }),
    ).toBe(10_000n);
  });

  test("zero annual budget is invalid input; zero reserve is below the minimum", () => {
    expectRuleError(
      () => validateReservePolicy({ annualBudget: 0n, reserveBudget: 0n }),
      "invalid_input",
    );
    expectRuleError(
      () => validateReservePolicy({ annualBudget: 1_000_000n, reserveBudget: 0n }),
      "reserve_below_minimum",
    );
  });

  test("a negative reserve is invalid input", () => {
    expectRuleError(
      () => validateReservePolicy({ annualBudget: 1_000_000n, reserveBudget: -1n }),
      "invalid_input",
    );
  });

  test("non-bigint budgets are invalid input (no float money)", () => {
    expectRuleError(
      () =>
        validateReservePolicy({
          annualBudget: 1_000_000 as unknown as bigint,
          reserveBudget: 10_000n,
        }),
      "invalid_input",
    );
    expectRuleError(
      () =>
        validateReservePolicy({
          annualBudget: 1_000_000n,
          reserveBudget: "10000" as unknown as bigint,
        }),
      "invalid_input",
    );
  });

  test("an injected minBps replaces the 100 bps default", () => {
    // 5% of 1_000_000 is 50_000.
    expect(
      validateReservePolicy({ annualBudget: 1_000_000n, reserveBudget: 50_000n, minBps: 500n }),
    ).toBe(50_000n);
    expectRuleError(
      () =>
        validateReservePolicy({ annualBudget: 1_000_000n, reserveBudget: 49_999n, minBps: 500n }),
      "reserve_below_minimum",
    );
  });

  test("minBps above 100% is invalid input", () => {
    expectRuleError(
      () =>
        validateReservePolicy({ annualBudget: 1_000_000n, reserveBudget: 0n, minBps: 10_001n }),
      "invalid_input",
    );
  });
});

describe("spending approval threshold", () => {
  test("requiresApprovalRecord is strictly above the threshold", () => {
    expect(requiresApprovalRecord(100n, 100n)).toBe(false);
    expect(requiresApprovalRecord(101n, 100n)).toBe(true);
  });

  test("rejects a negative threshold and a non-positive amount", () => {
    expectRuleError(() => requiresApprovalRecord(1n, -1n), "invalid_input");
    expectRuleError(() => requiresApprovalRecord(0n, 1n), "invalid_input");
  });

  test("omitting the threshold throws the module error, not a TypeError", () => {
    const missing = undefined as unknown as bigint;
    expectRuleError(() => requiresApprovalRecord(5n, missing), "threshold_required");
    expectRuleError(
      () => assertSpendingApproval({ amount: 5n, threshold: missing, approvalRecordId: "a-1" }),
      "threshold_required",
    );
    const policyWithoutThreshold = {
      ...POLICY,
      spendingApprovalThreshold: undefined,
    } as unknown as FundsPolicy;
    expectRuleError(
      () =>
        planOutflow({
          fund: makeFund(),
          movements: [inflowMovement("m-1", 500_000n)],
          amount: 200_000n,
          approvalRecordId: null,
          approverRoles: ["presidente", "consejero"],
          registeredByRole: "tesorero_consejo",
          postedOn: "2026-11-01",
          policy: policyWithoutThreshold,
          allowedFundKinds: ALL_FUND_KINDS,
        }),
      "threshold_required",
    );
  });

  test("assertSpendingApproval accepts a non-blank record id above threshold", () => {
    expect(() =>
      assertSpendingApproval({ amount: 5n, threshold: 1n, approvalRecordId: "a-1" }),
    ).not.toThrow();
    expectRuleError(
      () => assertSpendingApproval({ amount: 5n, threshold: 1n, approvalRecordId: " " }),
      "approval_record_required",
    );
  });

  test("verified approval above threshold must exist, be approved and match the subject", () => {
    const base = { amount: 5n, threshold: 1n, approvalRecordId: "a-1", subjectType: "payment_intent", subjectId: "pay-1" };
    // not found (null or different id)
    expectRuleError(() => assertVerifiedSpendingApproval({ ...base, verifiedRecord: null }), "approval_record_not_found");
    expectRuleError(
      () => assertVerifiedSpendingApproval({ ...base, verifiedRecord: { id: "other", status: "approved", subjectType: "payment_intent", subjectId: "pay-1" } }),
      "approval_record_not_found",
    );
    // not approved
    expectRuleError(
      () => assertVerifiedSpendingApproval({ ...base, verifiedRecord: { id: "a-1", status: "pending", subjectType: "payment_intent", subjectId: "pay-1" } }),
      "approval_record_not_approved",
    );
    // subject mismatch
    expectRuleError(
      () => assertVerifiedSpendingApproval({ ...base, verifiedRecord: { id: "a-1", status: "approved", subjectType: "payment_intent", subjectId: "pay-2" } }),
      "approval_record_subject_mismatch",
    );
    // happy path
    expect(() =>
      assertVerifiedSpendingApproval({ ...base, verifiedRecord: { id: "a-1", status: "approved", subjectType: "payment_intent", subjectId: "pay-1" } }),
    ).not.toThrow();
    // below threshold: no approval needed even without a record
    expect(() => assertVerifiedSpendingApproval({ amount: 1n, threshold: 1n, approvalRecordId: null, verifiedRecord: null, subjectType: "", subjectId: "" })).not.toThrow();
  });

  test("planOutflow enforces the verified approval when the caller resolved the row", () => {
    const fund = makeFund();
    // Above POLICY's 1_000_000n threshold (the pre-existing fixture used 200_000n and never fired
    // the verified check; fixed to the stated intent when #544 made the record mandatory).
    const movements = [inflowMovement("m-1", 2_000_000n)];
    const verified = { id: "ap-1", status: "approved", subjectType: "payment_intent", subjectId: "pay-9" };
    // subject mismatch above threshold -> refused
    expectRuleError(
      () =>
        planOutflow({
          fund,
          movements,
          amount: 1_200_000n,
          approvalRecordId: "ap-1",
          approverRoles: ["presidente", "consejero"],
          registeredByRole: "tesorero_consejo",
          postedOn: "2026-11-01",
          policy: POLICY,
          allowedFundKinds: ALL_FUND_KINDS,
          verifiedApprovalRecord: verified,
          subjectType: "payment_intent",
          subjectId: "pay-OTHER",
        }),
      "approval_record_subject_mismatch",
    );
    // matching subject -> accepted
    expect(() =>
      planOutflow({
        fund,
        movements,
        amount: 1_200_000n,
        approvalRecordId: "ap-1",
        approverRoles: ["presidente", "consejero"],
        registeredByRole: "tesorero_consejo",
        postedOn: "2026-11-01",
        policy: POLICY,
        allowedFundKinds: ALL_FUND_KINDS,
        verifiedApprovalRecord: verified,
        subjectType: "payment_intent",
        subjectId: "pay-9",
      }),
    ).not.toThrow();
  });
});

describe("planReversal (RN-3: reason, distinct role, dual approval, no overdraft)", () => {
  const fund = makeFund();
  const original = inflowMovement("m-orig", 500_000n);

  function reversalInput(overrides: Partial<Parameters<typeof planReversal>[0]> = {}) {
    return {
      fund,
      movements: [original],
      original,
      reason: "  cotización duplicada  ",
      approverRoles: ["presidente", "secretario"],
      registeredByRole: "presidente",
      postedOn: "2026-10-20",
      policy: POLICY,
      ...overrides,
    };
  }

  test("reverses by an opposite movement that references the original", () => {
    const draft = planReversal(reversalInput());
    expect(draft.kind).toBe("reversal");
    expect(draft.amount).toBe(-500_000n);
    expect(draft.reversesId).toBe("m-orig");
    expect(draft.reason).toBe("cotización duplicada");
  });

  test("requires a non-blank reason", () => {
    expectRuleError(() => planReversal(reversalInput({ reason: "   " })), "reason_required");
  });

  test("the requesting role must be one of the approving roles", () => {
    expectRuleError(
      () => planReversal(reversalInput({ approverRoles: ["presidente", "secretario"], registeredByRole: "consejero" })),
      "dual_approval_required",
    );
  });

  test("the original registrant's role cannot approve the reversal (409 dual_approval_required)", () => {
    const policy: FundsPolicy = {
      ...POLICY,
      allowedApproverRoles: [...POLICY.allowedApproverRoles, "tesorero_consejo"],
    };
    expectRuleError(
      () =>
        planReversal(
          reversalInput({
            approverRoles: ["tesorero_consejo", "presidente"],
            registeredByRole: "tesorero_consejo",
            policy,
          }),
        ),
      "dual_approval_required",
    );
  });

  test("a movement can be reversed only once", () => {
    const reversal = persist(planReversal(reversalInput()), "m-rev");
    expectRuleError(
      () => planReversal(reversalInput({ movements: [original, reversal] })),
      "already_reversed",
    );
  });

  test("reversals and transfer legs cannot be reversed", () => {
    const reversal = persist(planReversal(reversalInput()), "m-rev");
    expectRuleError(
      () =>
        planReversal(
          reversalInput({ original: reversal, movements: [original, reversal] }),
        ),
      "not_reversible",
    );
    const leg = { ...original, id: "m-leg", kind: "transfer_in" as const, transferId: "t-1", sourceRef: null };
    expectRuleError(
      () => planReversal(reversalInput({ original: leg, movements: [leg] })),
      "not_reversible",
    );
  });

  test("an original that is not in the ledger is rejected", () => {
    expectRuleError(
      () => planReversal(reversalInput({ movements: [] })),
      "invalid_input",
    );
  });

  test("a backdated reversal that overdraws an earlier date is rejected even if the final balance is fine", () => {
    // Opening 200_000 and inflow 500_000 on 2026-10-05. Reversing that inflow
    // dated 2026-10-01 leaves -300_000 on that day; the final balance is 200_000.
    expectRuleError(
      () =>
        planReversal(
          reversalInput({ fund: makeFund({ openingBalance: 200_000n }), postedOn: "2026-10-01" }),
        ),
      "insufficient_balance",
    );
  });

  test("a backdated reversal is accepted when every date in the timeline stays non-negative", () => {
    const draft = planReversal(
      reversalInput({ fund: makeFund({ openingBalance: 200_000n }), postedOn: "2026-10-06" }),
    );
    expect(draft.amount).toBe(-500_000n);
  });

  test("a reversal that would overdraw the fund is rejected", () => {
    const spent = persist(
      {
        coPropertyId: "cp-a",
        fundId: "f-imp",
        kind: "outflow",
        amount: -400_000n,
        sourceRef: "approval-spend",
        transferId: null,
        reversesId: null,
        reason: null,
        registeredByRole: "tesorero_consejo",
        postedOn: "2026-10-10",
      },
      "m-spent",
    );
    expectRuleError(
      () => planReversal(reversalInput({ movements: [original, spent] })),
      "insufficient_balance",
    );
  });
});

describe("planTransfer (balanced, reason, authorizing record, no overdraft)", () => {
  const source = makeFund({ id: "f-imp", kind: "imprevistos" });
  const destination = makeFund({ id: "f-ext", kind: "extraordinario" });
  const seed = inflowMovement("m-seed", 900_000n);

  function transferInput(overrides: Partial<Parameters<typeof planTransfer>[0]> = {}) {
    return {
      sourceFund: source,
      destinationFund: destination,
      movements: [seed],
      amount: 250_000n,
      reason: "cubrir cotización extraordinaria",
      authorizingRecordId: "acta-M10-T-1",
      transferId: "tr-1",
      approverRoles: ["presidente", "consejero"],
      registeredByRole: "tesorero_consejo",
      postedOn: "2026-11-02",
      policy: POLICY,
      ...overrides,
    };
  }

  test("produces one debit and one credit of the same amount, linked by transferId", () => {
    const plan = planTransfer(transferInput());
    expect(plan.debit.amount + plan.credit.amount).toBe(0n);
    expect(plan.debit.amount).toBe(-250_000n);
    expect(plan.credit.amount).toBe(250_000n);
    expect(plan.debit.fundId).toBe("f-imp");
    expect(plan.credit.fundId).toBe("f-ext");
    expect(plan.debit.transferId).toBe("tr-1");
    expect(plan.credit.transferId).toBe("tr-1");
    expect(plan.debit.kind).toBe("transfer_out");
    expect(plan.credit.kind).toBe("transfer_in");
  });

  test("the authorizing record sits on the debit only, so it is not used twice", () => {
    const plan = planTransfer(transferInput());
    expect(plan.debit.sourceRef).toBe("acta-M10-T-1");
    expect(plan.credit.sourceRef).toBeNull();
  });

  test("rejects a transfer to the same fund", () => {
    expectRuleError(() => planTransfer(transferInput({ destinationFund: source })), "same_fund");
  });

  test("rejects funds from different coproperties", () => {
    expectRuleError(
      () => planTransfer(transferInput({ destinationFund: makeFund({ id: "f-ext", coPropertyId: "cp-b", kind: "extraordinario" }) })),
      "tenant_mismatch",
    );
  });

  test("rejects funds in different currencies", () => {
    expectRuleError(
      () => planTransfer(transferInput({ destinationFund: makeFund({ id: "f-ext", currency: "USD", kind: "extraordinario" }) })),
      "currency_mismatch",
    );
  });

  test("requires a reason and an authorizing record", () => {
    expectRuleError(() => planTransfer(transferInput({ reason: " " })), "reason_required");
    expectRuleError(
      () => planTransfer(transferInput({ authorizingRecordId: "" })),
      "approval_record_required",
    );
  });

  test("requires dual approval", () => {
    expectRuleError(
      () => planTransfer(transferInput({ approverRoles: ["presidente"] })),
      "dual_approval_required",
    );
  });

  test("cannot overdraw the source fund", () => {
    expectRuleError(
      () => planTransfer(transferInput({ amount: 900_001n })),
      "insufficient_balance",
    );
  });

  test("rejects a closed source or destination fund", () => {
    expectRuleError(
      () => planTransfer(transferInput({ destinationFund: makeFund({ id: "f-ext", kind: "extraordinario", status: "cerrado" }) })),
      "fund_closed",
    );
    expectRuleError(
      () => planTransfer(transferInput({ sourceFund: makeFund({ status: "cerrado" }) })),
      "fund_closed",
    );
  });

  test("rejects zero amounts and blank transfer ids", () => {
    expectRuleError(() => planTransfer(transferInput({ amount: 0n })), "invalid_input");
    expectRuleError(() => planTransfer(transferInput({ transferId: " " })), "invalid_input");
  });

  test("a backdated transfer that overdraws the source on an earlier date is rejected", () => {
    // Seed inflow of 900_000 on 2026-10-05. A 250_000 transfer dated 2026-10-01
    // leaves -250_000 on that day, although the final source balance is 650_000.
    expectRuleError(
      () => planTransfer(transferInput({ postedOn: "2026-10-01" })),
      "insufficient_balance",
    );
  });

  test("a backdated transfer is accepted when the source stays non-negative on every date", () => {
    // Opening 300_000: 300_000 - 200_000 = 100_000 on 2026-10-01, then +900_000 on 10-05.
    const plan = planTransfer(
      transferInput({
        sourceFund: makeFund({ id: "f-imp", openingBalance: 300_000n }),
        amount: 200_000n,
        postedOn: "2026-10-01",
      }),
    );
    expect(plan.debit.amount).toBe(-200_000n);
    expect(plan.debit.postedOn).toBe("2026-10-01");
    expect(plan.credit.postedOn).toBe("2026-10-01");
  });
});

describe("assertBalancedTransfer (a transfer is two legs that must balance)", () => {
  const source = makeFund({ id: "f-imp", kind: "imprevistos" });
  const destination = makeFund({ id: "f-ext", kind: "extraordinario" });
  const plan = planTransfer({
    sourceFund: source,
    destinationFund: destination,
    movements: [inflowMovement("m-seed", 900_000n)],
    amount: 250_000n,
    reason: "cubrir cotización extraordinaria",
    authorizingRecordId: "acta-M10-T-2",
    transferId: "tr-2",
    approverRoles: ["presidente", "consejero"],
    registeredByRole: "tesorero_consejo",
    postedOn: "2026-11-02",
    policy: POLICY,
  });
  const debit = persist(plan.debit, "t-out");
  const credit = persist(plan.credit, "t-in");

  test("accepts the two legs that planTransfer produces", () => {
    expect(() => assertBalancedTransfer(debit, credit, source, destination)).not.toThrow();
  });

  test("rejects a credit leg whose amount was changed", () => {
    const mutated = { ...credit, amount: 250_001n };
    expectRuleError(
      () => assertBalancedTransfer(debit, mutated, source, destination),
      "ledger_inconsistent",
    );
  });

  test("rejects a credit leg with the same sign as the debit", () => {
    const mutated = { ...credit, amount: -250_000n };
    expectRuleError(
      () => assertBalancedTransfer(debit, mutated, source, destination),
      "ledger_inconsistent",
    );
  });

  test("rejects legs with different transfer ids", () => {
    const mutated = { ...credit, transferId: "tr-other" };
    expectRuleError(
      () => assertBalancedTransfer(debit, mutated, source, destination),
      "ledger_inconsistent",
    );
  });

  test("rejects a leg that sits on the wrong fund", () => {
    const mutated = { ...credit, fundId: source.id };
    expectRuleError(
      () => assertBalancedTransfer(debit, mutated, source, destination),
      "ledger_inconsistent",
    );
  });

  test("rejects the same fund on both sides", () => {
    expectRuleError(() => assertBalancedTransfer(debit, credit, source, source), "same_fund");
  });

  test("rejects legs from different coproperties", () => {
    const mutated = { ...credit, coPropertyId: "cp-b" };
    expectRuleError(
      () => assertBalancedTransfer(debit, mutated, source, destination),
      "tenant_mismatch",
    );
  });

  test("rejects funds in different currencies", () => {
    const usd = makeFund({ id: "f-ext", kind: "extraordinario", currency: "USD" });
    expectRuleError(
      () => assertBalancedTransfer(debit, credit, source, usd),
      "currency_mismatch",
    );
  });
});

describe("reconcileMovement (RN-4: distinct role from the registrant)", () => {
  const fund = makeFund();
  const movement = persist(
    {
      coPropertyId: "cp-a",
      fundId: "f-imp",
      kind: "inflow",
      amount: 10n,
      sourceRef: "acta-r",
      transferId: null,
      reversesId: null,
      reason: null,
      registeredByRole: "tesorero_consejo",
      postedOn: "2026-10-05",
    },
    "m-rec",
  );

  test("an allowed reconciler sets reconciledByRole and returns a new object", () => {
    const reconciled = reconcileMovement({
      fund,
      coPropertyId: "cp-a",
      movement,
      reconcilerRole: "revisor_fiscal",
      policy: POLICY,
    });
    expect(reconciled.reconciledByRole).toBe("revisor_fiscal");
    expect(movement.reconciledByRole).toBeNull();
  });

  test("the registrant cannot reconcile its own movement (409 same_role_as_registrant)", () => {
    const policy: FundsPolicy = {
      ...POLICY,
      allowedReconcilerRoles: [...POLICY.allowedReconcilerRoles, "tesorero_consejo"],
    };
    expectRuleError(
      () =>
        reconcileMovement({
          fund,
          coPropertyId: "cp-a",
          movement,
          reconcilerRole: "tesorero_consejo",
          policy,
        }),
      "same_role_as_registrant",
    );
  });

  test("a role outside the reconciler list is forbidden", () => {
    expectRuleError(
      () =>
        reconcileMovement({
          fund,
          coPropertyId: "cp-a",
          movement,
          reconcilerRole: "presidente",
          policy: POLICY,
        }),
      "forbidden_role",
    );
  });

  test("a movement is reconciled only once", () => {
    const done = { ...movement, reconciledByRole: "accountant" };
    expectRuleError(
      () =>
        reconcileMovement({
          fund,
          coPropertyId: "cp-a",
          movement: done,
          reconcilerRole: "revisor_fiscal",
          policy: POLICY,
        }),
      "already_reconciled",
    );
  });

  test("the movement must belong to the given fund", () => {
    const otherFund = makeFund({ id: "f-other" });
    expectRuleError(
      () =>
        reconcileMovement({
          fund: otherFund,
          coPropertyId: "cp-a",
          movement,
          reconcilerRole: "revisor_fiscal",
          policy: POLICY,
        }),
      "invalid_input",
    );
  });

  test("the movement and the fund must belong to the given tenant", () => {
    expectRuleError(
      () =>
        reconcileMovement({
          fund,
          coPropertyId: "cp-b",
          movement,
          reconcilerRole: "revisor_fiscal",
          policy: POLICY,
        }),
      "tenant_mismatch",
    );
    const foreign = { ...movement, coPropertyId: "cp-b" };
    expectRuleError(
      () =>
        reconcileMovement({
          fund,
          coPropertyId: "cp-a",
          movement: foreign,
          reconcilerRole: "revisor_fiscal",
          policy: POLICY,
        }),
      "tenant_mismatch",
    );
  });
});

describe("summarizeFundMonth (must reconcile with movements)", () => {
  const fund = makeFund({ openingBalance: 100_000n });
  const movements: FundMovement[] = [
    persist({ ...inflowMovement("x", 300_000n), postedOn: "2026-11-30" }, "m-nov-30"),
    persist({ ...inflowMovement("x", 500_000n), postedOn: "2026-12-01" }, "m-dec-01"),
    persist(
      {
        ...inflowMovement("x"),
        kind: "outflow",
        amount: -150_000n,
        sourceRef: "approval-dec",
        postedOn: "2026-12-15",
      },
      "m-dec-15",
    ),
    persist({ ...inflowMovement("x", 80_000n), postedOn: "2026-12-31" }, "m-dec-31"),
    persist({ ...inflowMovement("x", 999n), postedOn: "2027-01-01" }, "m-jan-01"),
  ];

  test("opening, inflows, outflows and closing reconcile", () => {
    const summary = summarizeFundMonth(fund, movements, "2026-12");
    expect(summary.opening).toBe(400_000n);
    expect(summary.inflows).toBe(580_000n);
    expect(summary.outflows).toBe(-150_000n);
    expect(summary.closing).toBe(830_000n);
    expect(summary.movementCount).toBe(3);
  });

  test("closing equals the balance computed from all movements through month end", () => {
    const summary = summarizeFundMonth(fund, movements, "2026-12");
    expect(summary.closing).toBe(
      computeFundBalance(fund, movements.filter((m) => m.postedOn <= "2026-12-31")),
    );
  });

  test("month boundaries: first day included, last day included, next month excluded", () => {
    expect(summarizeFundMonth(fund, movements, "2026-11").closing).toBe(400_000n);
    expect(summarizeFundMonth(fund, movements, "2026-11").movementCount).toBe(1);
  });

  test("a month with no movements keeps opening equal to closing", () => {
    const summary = summarizeFundMonth(fund, movements, "2026-09");
    expect(summary.opening).toBe(100_000n);
    expect(summary.closing).toBe(100_000n);
    expect(summary.movementCount).toBe(0);
  });

  test("February of a leap year ends on the 29th", () => {
    const leap = [persist({ ...inflowMovement("x", 5n), postedOn: "2028-02-29" }, "m-leap")];
    const summary = summarizeFundMonth(makeFund(), leap, "2028-02");
    expect(summary.inflows).toBe(5n);
    expect(summarizeFundMonth(makeFund(), leap, "2028-03").opening).toBe(5n);
  });

  test("a stored opening that disagrees with the ledger breaks the reconciliation", () => {
    // The ledger opening for 2026-12 is 400_000.
    expectRuleError(
      () => summarizeFundMonth(fund, movements, "2026-12", 300_000n),
      "reconciliation_mismatch",
    );
    // An opening that already includes the 2026-12-31 movement (80_000) is inconsistent too.
    expectRuleError(
      () => summarizeFundMonth(fund, movements, "2026-12", 480_000n),
      "reconciliation_mismatch",
    );
  });

  test("a stored opening that matches the ledger reconciles", () => {
    expect(summarizeFundMonth(fund, movements, "2026-12", 400_000n).closing).toBe(830_000n);
  });

  test("a negative stored opening is rejected", () => {
    expectRuleError(
      () => summarizeFundMonth(fund, movements, "2026-12", -1n),
      "invalid_input",
    );
  });

  test("rejects malformed or out-of-range months", () => {
    for (const month of ["2026-13", "2026-00", "2026-1", "2026-12-01", "abril"]) {
      expectRuleError(() => summarizeFundMonth(fund, movements, month), "invalid_month");
    }
  });

  test("an inconsistent ledger throws instead of summarizing", () => {
    const broken = [persist({ ...inflowMovement("x", 1n), coPropertyId: "cp-b" }, "m-bad")];
    expectRuleError(() => summarizeFundMonth(fund, broken, "2026-12"), "tenant_mismatch");
  });
});
