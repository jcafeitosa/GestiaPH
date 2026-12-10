/**
 * Tesoreria del consejo (M45) domain core: pure functions, no I/O, no provider vocabulary.
 *
 * Money is integer minor units (cents) as bigint. Never float (M45 RN-2).
 * A fund balance is never stored: it is the opening balance plus the signed sum
 * of its movements (M45 RN-2, US-5). Corrections are reversals, never edits (RN-3).
 *
 * Currency, approver roles, reconciler roles and the spending threshold are
 * injected. Nothing here is a country constant (M45 "Jurisdição").
 *
 * Scope (M45 section 1): only imprevistos and extraordinario funds. Reserve
 * funds and investment income are out of scope (D-1, D-R5), so no kind exists
 * for them here. Ley 675 reserve percentages are not defined in this module.
 */

export type Cents = bigint;

export const FUND_KIND = {
  IMPREVISTOS: "imprevistos",
  EXTRAORDINARIO: "extraordinario",
} as const;
export type FundKind = (typeof FUND_KIND)[keyof typeof FUND_KIND];

export const FUND_STATUS = {
  ABIERTO: "abierto",
  CERRADO: "cerrado",
} as const;
export type FundStatus = (typeof FUND_STATUS)[keyof typeof FUND_STATUS];

export const MOVEMENT_KIND = {
  INFLOW: "inflow",
  OUTFLOW: "outflow",
  TRANSFER_OUT: "transfer_out",
  TRANSFER_IN: "transfer_in",
  REVERSAL: "reversal",
} as const;
export type MovementKind = (typeof MOVEMENT_KIND)[keyof typeof MOVEMENT_KIND];

export type FundsRuleCode =
  | "invalid_input"
  | "invalid_date"
  | "invalid_month"
  | "fund_closed"
  | "currency_mismatch"
  | "tenant_mismatch"
  | "same_fund"
  | "source_required"
  | "source_already_used"
  | "approval_record_required"
  | "insufficient_balance"
  | "dual_approval_required"
  | "reason_required"
  | "forbidden_role"
  | "same_role_as_registrant"
  | "already_reversed"
  | "not_reversible"
  | "already_reconciled"
  | "ledger_inconsistent"
  | "reconciliation_mismatch";

export class FundsRuleError extends Error {
  readonly code: FundsRuleCode;

  constructor(code: FundsRuleCode, message: string) {
    super(message);
    this.name = "FundsRuleError";
    this.code = code;
  }
}

export interface FundsPolicy {
  /**
   * Council threshold in minor units. An outflow above it needs an approval
   * record id. Injected, no default: the council sets the value.
   */
  spendingApprovalThreshold: Cents;
  /**
   * Roles that may approve outflows and reversals, in pairs. Spec D-3 is open
   * (which consejo roles), so the caller supplies the list.
   */
  allowedApproverRoles: readonly string[];
  /** Roles that may reconcile a movement (C-8, D-5). A reconciler is never the registrant. */
  allowedReconcilerRoles: readonly string[];
}

export interface Fund {
  id: string;
  coPropertyId: string;
  kind: FundKind;
  /** ISO 4217 code injected by the caller. COP in Colombia, never hard-coded here. */
  currency: string;
  status: FundStatus;
  /** Opening balance in minor units, never negative. */
  openingBalance: Cents;
}

export interface FundMovement {
  id: string;
  coPropertyId: string;
  fundId: string;
  kind: MovementKind;
  /** Signed minor units: inflows positive, outflows negative. Set once at posting (RN-2). */
  amount: Cents;
  /** Authorizing record: acta M10 or ApprovalRecord id (RN-1). Null on reversals and on the credit leg of a transfer. */
  sourceRef: string | null;
  transferId: string | null;
  reversesId: string | null;
  reason: string | null;
  registeredByRole: string;
  reconciledByRole: string | null;
  /** Calendar date YYYY-MM-DD in the copropiedad calendar (America/Bogota for CO). */
  postedOn: string;
}

/** A movement before persistence. The caller assigns the id. */
export type MovementDraft = Omit<FundMovement, "id" | "reconciledByRole">;

export interface MonthlyTreasurySummary {
  fundId: string;
  /** YYYY-MM */
  month: string;
  opening: Cents;
  /** Sum of positive movements in the month, >= 0. */
  inflows: Cents;
  /** Sum of negative movements in the month, <= 0 (signed). */
  outflows: Cents;
  /** opening + inflows + outflows. */
  closing: Cents;
  movementCount: number;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_MONTH = /^(\d{4})-(\d{2})$/;
const CURRENCY_CODE = /^[A-Z]{3}$/;

/** Parses YYYY-MM-DD and rejects calendar-invalid dates such as 2026-02-31. */
function assertCalendarDate(value: string, label: string): void {
  const match = ISO_DATE.exec(value);
  if (!match) throw new FundsRuleError("invalid_date", `${label} must be YYYY-MM-DD`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(0);
  check.setUTCFullYear(year, month - 1, day);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    throw new FundsRuleError("invalid_date", `${label} is not a calendar date: ${value}`);
  }
}

/** Returns the first and last calendar day of a YYYY-MM month. */
function monthBounds(month: string): { start: string; end: string } {
  const match = ISO_MONTH.exec(month);
  if (!match) throw new FundsRuleError("invalid_month", `month must be YYYY-MM: ${month}`);
  const year = Number(match[1]);
  const monthNumber = Number(match[2]);
  if (monthNumber < 1 || monthNumber > 12) {
    throw new FundsRuleError("invalid_month", `month out of range: ${month}`);
  }
  // Day 0 of the next month index is the last day of this month.
  const last = new Date(0);
  last.setUTCFullYear(year, monthNumber, 0);
  const lastDay = String(last.getUTCDate()).padStart(2, "0");
  return { start: `${match[1]}-${match[2]}-01`, end: `${match[1]}-${match[2]}-${lastDay}` };
}

function assertBigint(value: unknown, label: string): asserts value is bigint {
  if (typeof value !== "bigint") {
    throw new FundsRuleError("invalid_input", `${label} must be a bigint of minor units`);
  }
}

function assertPositive(value: unknown, label: string): asserts value is bigint {
  assertBigint(value, label);
  if (value <= 0n) throw new FundsRuleError("invalid_input", `${label} must be > 0`);
}

function assertNonNegative(value: unknown, label: string): asserts value is bigint {
  assertBigint(value, label);
  if (value < 0n) throw new FundsRuleError("invalid_input", `${label} must be >= 0`);
}

/** Returns the trimmed text, or throws the given code when it is empty. */
function requireText(value: string | null | undefined, code: FundsRuleCode, label: string): string {
  const trimmed = value?.trim() ?? "";
  if (trimmed.length === 0) throw new FundsRuleError(code, `${label} is required`);
  return trimmed;
}

function assertFundShape(fund: Fund): void {
  requireText(fund.id, "invalid_input", "fund id");
  requireText(fund.coPropertyId, "invalid_input", "coPropertyId");
  if (!(Object.values(FUND_KIND) as string[]).includes(fund.kind)) {
    throw new FundsRuleError("invalid_input", `unknown fund kind: ${String(fund.kind)}`);
  }
  if (!CURRENCY_CODE.test(fund.currency)) {
    throw new FundsRuleError("invalid_input", "currency must be an ISO 4217 code (3 uppercase letters)");
  }
  assertNonNegative(fund.openingBalance, "openingBalance");
}

function assertMovementShape(movement: FundMovement): void {
  assertBigint(movement.amount, "movement amount");
  if (movement.amount === 0n) {
    throw new FundsRuleError("invalid_input", "movement amount must not be zero");
  }
  assertCalendarDate(movement.postedOn, "postedOn");
  switch (movement.kind) {
    case MOVEMENT_KIND.INFLOW:
      if (movement.amount < 0n) throw new FundsRuleError("invalid_input", "inflow must be positive");
      break;
    case MOVEMENT_KIND.TRANSFER_IN:
      if (movement.amount < 0n) throw new FundsRuleError("invalid_input", "transfer_in must be positive");
      if (movement.transferId === null) throw new FundsRuleError("invalid_input", "transfer leg needs transferId");
      break;
    case MOVEMENT_KIND.OUTFLOW:
      if (movement.amount > 0n) throw new FundsRuleError("invalid_input", "outflow must be negative");
      break;
    case MOVEMENT_KIND.TRANSFER_OUT:
      if (movement.amount > 0n) throw new FundsRuleError("invalid_input", "transfer_out must be negative");
      if (movement.transferId === null) throw new FundsRuleError("invalid_input", "transfer leg needs transferId");
      break;
    case MOVEMENT_KIND.REVERSAL:
      if (movement.reversesId === null) {
        throw new FundsRuleError("invalid_input", "reversal must reference the original movement");
      }
      requireText(movement.reason, "reason_required", "reversal reason");
      break;
    default:
      throw new FundsRuleError("invalid_input", "unknown movement kind");
  }
}

/**
 * Balance of one fund: opening balance plus the signed sum of its movements.
 * Throws if the persisted ledger is inconsistent (tenant mix-up, duplicate id,
 * invalid movement, or a negative result).
 */
export function computeFundBalance(fund: Fund, movements: readonly FundMovement[]): Cents {
  assertFundShape(fund);
  const seen = new Set<string>();
  let balance = fund.openingBalance;
  for (const movement of movements) {
    if (movement.fundId !== fund.id) continue;
    if (seen.has(movement.id)) {
      throw new FundsRuleError("ledger_inconsistent", `duplicate movement id ${movement.id}`);
    }
    seen.add(movement.id);
    if (movement.coPropertyId !== fund.coPropertyId) {
      throw new FundsRuleError("tenant_mismatch", `movement ${movement.id} belongs to another coproperty`);
    }
    assertMovementShape(movement);
    balance += movement.amount;
  }
  if (balance < 0n) {
    throw new FundsRuleError("ledger_inconsistent", "fund balance cannot be negative");
  }
  return balance;
}

/** True when an outflow of this amount needs an approval record id (spending rule). */
export function requiresApprovalRecord(amount: Cents, threshold: Cents): boolean {
  assertPositive(amount, "amount");
  assertNonNegative(threshold, "spendingApprovalThreshold");
  return amount > threshold;
}

/** Spending rule: above the council threshold, an approval record id is mandatory. */
export function assertSpendingApproval(input: {
  amount: Cents;
  threshold: Cents;
  approvalRecordId: string | null;
}): void {
  if (!requiresApprovalRecord(input.amount, input.threshold)) return;
  requireText(input.approvalRecordId, "approval_record_required", "approval record id above threshold");
}

function assertOpen(fund: Fund): void {
  if (fund.status !== FUND_STATUS.ABIERTO) {
    throw new FundsRuleError("fund_closed", `fund ${fund.id} is closed`);
  }
}

/** Each authorizing record generates at most one movement per coproperty (M45 uniqueness). */
function assertSourceUnused(
  movements: readonly FundMovement[],
  coPropertyId: string,
  sourceRef: string | null,
): void {
  if (sourceRef === null) return;
  const used = movements.some((m) => m.coPropertyId === coPropertyId && m.sourceRef === sourceRef);
  if (used) throw new FundsRuleError("source_already_used", `source ${sourceRef} already posted`);
}

/**
 * Two distinct approver roles, both allowed by policy, neither excluded.
 * Excluded roles are the ones that cannot approve their own movement.
 */
function assertDualApproval(
  approverRoles: readonly string[],
  excludedRoles: readonly string[],
  policy: FundsPolicy,
): void {
  const distinct = new Set(
    approverRoles.map((role) => role.trim()).filter((role) => role.length > 0),
  );
  if (distinct.size < 2) {
    throw new FundsRuleError("dual_approval_required", "two distinct approver roles are required");
  }
  for (const role of distinct) {
    if (!policy.allowedApproverRoles.includes(role)) {
      throw new FundsRuleError("forbidden_role", `role ${role} cannot approve fund movements`);
    }
    if (excludedRoles.includes(role)) {
      throw new FundsRuleError("dual_approval_required", `role ${role} cannot approve this movement`);
    }
  }
}

function assertCanDebit(balance: Cents, amount: Cents): void {
  if (balance < amount) {
    throw new FundsRuleError("insufficient_balance", "amount exceeds the fund balance");
  }
}

function buildDraft(
  fund: Fund,
  fields: Pick<
    MovementDraft,
    "kind" | "amount" | "sourceRef" | "transferId" | "reversesId" | "reason" | "registeredByRole" | "postedOn"
  >,
): MovementDraft {
  return { coPropertyId: fund.coPropertyId, fundId: fund.id, ...fields };
}

export interface InflowInput {
  fund: Fund;
  movements: readonly FundMovement[];
  amount: Cents;
  /** Acta M10 or ApprovalRecord id. Mandatory (RN-1). */
  sourceRef: string | null;
  registeredByRole: string;
  postedOn: string;
}

/** Entry into a fund. Requires an authorizing record (RN-1). */
export function planInflow(input: InflowInput): MovementDraft {
  computeFundBalance(input.fund, input.movements);
  assertOpen(input.fund);
  assertPositive(input.amount, "amount");
  const sourceRef = requireText(input.sourceRef, "source_required", "authorizing record (acta M10 or ApprovalRecord)");
  requireText(input.registeredByRole, "invalid_input", "registeredByRole");
  assertCalendarDate(input.postedOn, "postedOn");
  assertSourceUnused(input.movements, input.fund.coPropertyId, sourceRef);
  return buildDraft(input.fund, {
    kind: MOVEMENT_KIND.INFLOW,
    amount: input.amount,
    sourceRef,
    transferId: null,
    reversesId: null,
    reason: null,
    registeredByRole: input.registeredByRole,
    postedOn: input.postedOn,
  });
}

export interface OutflowInput {
  fund: Fund;
  movements: readonly FundMovement[];
  /** Positive amount to withdraw. The draft stores it as negative. */
  amount: Cents;
  /** Approval record id. Mandatory above the council threshold. */
  approvalRecordId: string | null;
  /** Two distinct approving roles (RN-5). */
  approverRoles: readonly string[];
  registeredByRole: string;
  postedOn: string;
  policy: FundsPolicy;
}

/** Withdrawal from a fund: dual approval, no overdraft, threshold rule (RN-5). */
export function planOutflow(input: OutflowInput): MovementDraft {
  const balance = computeFundBalance(input.fund, input.movements);
  assertOpen(input.fund);
  assertPositive(input.amount, "amount");
  requireText(input.registeredByRole, "invalid_input", "registeredByRole");
  assertCalendarDate(input.postedOn, "postedOn");
  assertDualApproval(input.approverRoles, [input.registeredByRole], input.policy);
  assertSpendingApproval({
    amount: input.amount,
    threshold: input.policy.spendingApprovalThreshold,
    approvalRecordId: input.approvalRecordId,
  });
  assertCanDebit(balance, input.amount);
  const sourceRef = input.approvalRecordId?.trim() || null;
  assertSourceUnused(input.movements, input.fund.coPropertyId, sourceRef);
  return buildDraft(input.fund, {
    kind: MOVEMENT_KIND.OUTFLOW,
    amount: -input.amount,
    sourceRef,
    transferId: null,
    reversesId: null,
    reason: null,
    registeredByRole: input.registeredByRole,
    postedOn: input.postedOn,
  });
}

export interface ReversalInput {
  fund: Fund;
  movements: readonly FundMovement[];
  /** The movement to undo. Must be in the ledger. */
  original: FundMovement;
  reason: string;
  /** Two distinct approving roles. The emitter must be one of them (RN-3). */
  approverRoles: readonly string[];
  /** Role of whoever requests the reversal. */
  registeredByRole: string;
  postedOn: string;
  policy: FundsPolicy;
}

/**
 * Corrects a movement by a full opposite movement (RN-3). Needs a reason,
 * a role different from the original registrant, and dual approval. It must
 * not overdraw the fund. Only plain inflows and outflows can be reversed:
 * transfer legs and reversals are not.
 */
export function planReversal(input: ReversalInput): MovementDraft {
  const balance = computeFundBalance(input.fund, input.movements);
  assertOpen(input.fund);
  const stored = input.movements.find((m) => m.id === input.original.id);
  if (stored === undefined) {
    throw new FundsRuleError("invalid_input", "original movement is not in the ledger");
  }
  if (stored.fundId !== input.fund.id) {
    throw new FundsRuleError("invalid_input", "original movement belongs to another fund");
  }
  if (stored.kind !== MOVEMENT_KIND.INFLOW && stored.kind !== MOVEMENT_KIND.OUTFLOW) {
    throw new FundsRuleError("not_reversible", `movement kind ${stored.kind} cannot be reversed`);
  }
  if (input.movements.some((m) => m.reversesId === stored.id)) {
    throw new FundsRuleError("already_reversed", `movement ${stored.id} is already reversed`);
  }
  const reason = requireText(input.reason, "reason_required", "reversal reason");
  requireText(input.registeredByRole, "invalid_input", "registeredByRole");
  assertCalendarDate(input.postedOn, "postedOn");
  if (!input.approverRoles.map((role) => role.trim()).includes(input.registeredByRole.trim())) {
    throw new FundsRuleError("dual_approval_required", "the requesting role must be one of the approving roles");
  }
  assertDualApproval(input.approverRoles, [stored.registeredByRole], input.policy);
  const reversalAmount = -stored.amount;
  if (balance + reversalAmount < 0n) {
    throw new FundsRuleError("insufficient_balance", "reversal would overdraw the fund");
  }
  return buildDraft(input.fund, {
    kind: MOVEMENT_KIND.REVERSAL,
    amount: reversalAmount,
    sourceRef: null,
    transferId: null,
    reversesId: stored.id,
    reason,
    registeredByRole: input.registeredByRole,
    postedOn: input.postedOn,
  });
}

export interface TransferInput {
  sourceFund: Fund;
  destinationFund: Fund;
  movements: readonly FundMovement[];
  amount: Cents;
  reason: string;
  /** Acta or ApprovalRecord that authorizes the transfer. Mandatory. */
  authorizingRecordId: string;
  /** Caller-generated id that links the two legs. */
  transferId: string;
  approverRoles: readonly string[];
  registeredByRole: string;
  postedOn: string;
  policy: FundsPolicy;
}

export interface TransferPlan {
  transferId: string;
  /** Negative leg on the source fund. Carries the authorizing record. */
  debit: MovementDraft;
  /** Positive leg on the destination fund. Same amount, no sourceRef (uniqueness per record). */
  credit: MovementDraft;
}

/**
 * Balanced transfer between two funds of the same coproperty and currency.
 * It is one debit and one credit of the same amount. It needs a reason and an
 * authorizing record, dual approval (treated as an outflow from the source,
 * RN-5), and the source must not be overdrawn.
 */
export function planTransfer(input: TransferInput): TransferPlan {
  assertCalendarDate(input.postedOn, "postedOn");
  computeFundBalance(input.sourceFund, input.movements);
  computeFundBalance(input.destinationFund, input.movements);
  if (input.sourceFund.id === input.destinationFund.id) {
    throw new FundsRuleError("same_fund", "source and destination must be different funds");
  }
  if (input.sourceFund.coPropertyId !== input.destinationFund.coPropertyId) {
    throw new FundsRuleError("tenant_mismatch", "transfers stay inside one coproperty");
  }
  if (input.sourceFund.currency !== input.destinationFund.currency) {
    throw new FundsRuleError("currency_mismatch", "transfers need the same currency on both funds");
  }
  assertOpen(input.sourceFund);
  assertOpen(input.destinationFund);
  assertPositive(input.amount, "amount");
  const reason = requireText(input.reason, "reason_required", "transfer reason");
  const authorizingRecordId = requireText(
    input.authorizingRecordId,
    "approval_record_required",
    "authorizing record",
  );
  const transferId = requireText(input.transferId, "invalid_input", "transferId");
  requireText(input.registeredByRole, "invalid_input", "registeredByRole");
  assertDualApproval(input.approverRoles, [input.registeredByRole], input.policy);
  const sourceBalance = computeFundBalance(input.sourceFund, input.movements);
  assertCanDebit(sourceBalance, input.amount);
  assertSourceUnused(input.movements, input.sourceFund.coPropertyId, authorizingRecordId);

  const debit = buildDraft(input.sourceFund, {
    kind: MOVEMENT_KIND.TRANSFER_OUT,
    amount: -input.amount,
    sourceRef: authorizingRecordId,
    transferId,
    reversesId: null,
    reason,
    registeredByRole: input.registeredByRole,
    postedOn: input.postedOn,
  });
  const credit = buildDraft(input.destinationFund, {
    kind: MOVEMENT_KIND.TRANSFER_IN,
    amount: input.amount,
    sourceRef: null,
    transferId,
    reversesId: null,
    reason,
    registeredByRole: input.registeredByRole,
    postedOn: input.postedOn,
  });
  return { transferId, debit, credit };
}

export interface ReconcileInput {
  movement: FundMovement;
  reconcilerRole: string;
  policy: FundsPolicy;
}

/**
 * Marks a movement as reconciled with the bank statement (RN-4, C-8). The
 * reconciler must be an allowed role and must not be the registrant.
 * Returns a new object; the input is not mutated.
 */
export function reconcileMovement(input: ReconcileInput): FundMovement {
  assertMovementShape(input.movement);
  const reconcilerRole = requireText(input.reconcilerRole, "invalid_input", "reconcilerRole");
  if (!input.policy.allowedReconcilerRoles.includes(reconcilerRole)) {
    throw new FundsRuleError("forbidden_role", `role ${reconcilerRole} cannot reconcile fund movements`);
  }
  if (reconcilerRole === input.movement.registeredByRole) {
    throw new FundsRuleError("same_role_as_registrant", "the registrant cannot reconcile its own movement");
  }
  if (input.movement.reconciledByRole !== null) {
    throw new FundsRuleError("already_reconciled", `movement ${input.movement.id} is already reconciled`);
  }
  return { ...input.movement, reconciledByRole: reconcilerRole };
}

/**
 * Monthly summary of one fund. Opening is the balance before the first day of
 * the month. Closing is opening + inflows + outflows. It is cross-checked
 * against the balance computed from all movements up to month end, so a
 * summary that does not reconcile throws instead of reporting.
 */
export function summarizeFundMonth(
  fund: Fund,
  movements: readonly FundMovement[],
  month: string,
): MonthlyTreasurySummary {
  const { start, end } = monthBounds(month);
  computeFundBalance(fund, movements);
  let opening = fund.openingBalance;
  let inflows = 0n;
  let outflows = 0n;
  let movementCount = 0;
  const throughEnd: FundMovement[] = [];
  for (const movement of movements) {
    if (movement.fundId !== fund.id) continue;
    if (movement.postedOn <= end) throughEnd.push(movement);
    if (movement.postedOn < start) {
      opening += movement.amount;
    } else if (movement.postedOn <= end) {
      movementCount += 1;
      if (movement.amount > 0n) inflows += movement.amount;
      else outflows += movement.amount;
    }
  }
  const closing = opening + inflows + outflows;
  const expected = computeFundBalance(fund, throughEnd);
  if (closing !== expected) {
    throw new FundsRuleError("reconciliation_mismatch", `summary for ${month} does not reconcile`);
  }
  return { fundId: fund.id, month, opening, inflows, outflows, closing, movementCount };
}
