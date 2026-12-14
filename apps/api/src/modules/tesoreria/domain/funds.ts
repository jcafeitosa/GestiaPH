import { FUND_KIND, FUND_KINDS, type FundKind } from "@gestiaph/contracts/funds";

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
 * Scope (M45 section 1): imprevistos, extraordinario and inversion funds. The
 * operating fund is M8's and reserve funds stay out until D-1/D-R5, so M45
 * accepts only its own kinds even though the shared vocabulary is wider.
 */

export type MinorUnits = bigint;

export { FUND_KIND, type FundKind };

/**
 * Kinds M45 owns: imprevistos, extraordinario and inversion (FINV, D24). The
 * operating fund belongs to M8 and reserve funds are out (D-1, D-R5).
 */
export const M45_FUND_KINDS: readonly FundKind[] = [
  FUND_KIND.CONTINGENCY,
  FUND_KIND.EXTRAORDINARY,
  FUND_KIND.INVESTMENT,
];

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
  | "reconciliation_mismatch"
  | "threshold_required"
  | "reserve_below_minimum"
  | "fund_kind_not_allowed"
  | "approval_record_not_found"
  | "approval_record_not_approved"
  | "approval_record_subject_mismatch";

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
   * record id. Injected, no default: the reglamento or the assembly sets it
   * per tenant. Omitting it throws FundsRuleError("threshold_required").
   * [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]
   */
  spendingApprovalThreshold: MinorUnits;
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
  openingBalance: MinorUnits;
}

export interface FundMovement {
  id: string;
  coPropertyId: string;
  fundId: string;
  kind: MovementKind;
  /** Signed minor units: inflows positive, outflows negative. Set once at posting (RN-2). */
  amount: MinorUnits;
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
  opening: MinorUnits;
  /** Sum of positive movements in the month, >= 0. */
  inflows: MinorUnits;
  /** Sum of negative movements in the month, <= 0 (signed). */
  outflows: MinorUnits;
  /** opening + inflows + outflows. */
  closing: MinorUnits;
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
  if (!(M45_FUND_KINDS as string[]).includes(fund.kind)) {
    throw new FundsRuleError("invalid_input", `unknown fund kind: ${String(fund.kind)}`);
  }
  if (!CURRENCY_CODE.test(fund.currency)) {
    throw new FundsRuleError("invalid_input", "currency must be an ISO 4217 code (3 uppercase letters)");
  }
  assertNonNegative(fund.openingBalance, "openingBalance");
}

/**
 * Checks one persisted movement. When the movement reverses another one and
 * that original is available, the reversal must carry the opposite sign and
 * the same absolute amount.
 */
function assertMovementShape(movement: FundMovement, original?: FundMovement): void {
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
      if (original !== undefined && movement.amount !== -original.amount) {
        throw new FundsRuleError(
          "invalid_input",
          "reversal must have the opposite sign and the same absolute amount as the original",
        );
      }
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
export function computeFundBalance(fund: Fund, movements: readonly FundMovement[]): MinorUnits {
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
    const original =
      movement.reversesId === null
        ? undefined
        : movements.find((candidate) => candidate.id === movement.reversesId);
    assertMovementShape(movement, original);
    balance += movement.amount;
  }
  if (balance < 0n) {
    throw new FundsRuleError("ledger_inconsistent", "fund balance cannot be negative");
  }
  return balance;
}

/**
 * The spending threshold has no global default: each tenant gets it from its
 * reglamento or assembly. A missing value is a rule error, never a TypeError.
 * [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]
 */
function assertThresholdProvided(value: unknown): asserts value is MinorUnits {
  if (value === undefined || value === null) {
    throw new FundsRuleError(
      "threshold_required",
      "spendingApprovalThreshold is required: the reglamento or the assembly sets it per tenant",
    );
  }
  assertNonNegative(value, "spendingApprovalThreshold");
}

/** True when an outflow of this amount needs an approval record id (spending rule). */
export function requiresApprovalRecord(amount: MinorUnits, threshold: MinorUnits): boolean {
  assertPositive(amount, "amount");
  assertThresholdProvided(threshold);
  return amount > threshold;
}

/** Spending rule: above the council threshold, an approval record id is mandatory. */
export function assertSpendingApproval(input: {
  amount: MinorUnits;
  threshold: MinorUnits;
  approvalRecordId: string | null;
}): void {
  if (!requiresApprovalRecord(input.amount, input.threshold)) return;
  requireText(input.approvalRecordId, "approval_record_required", "approval record id above threshold");
}

/**
 * Verified approval record for the spending rule (M45 RN-9 / issue: the id must exist in this
 * coproperty, be approved, and match the act's subject). The caller (service/handler layer) reads the
 * approval row and passes it here; this domain stays pure — no DB access.
 */
export type VerifiedApprovalRecord = {
  id: string;
  status: string;
  subjectType: string | null;
  subjectId: string | null;
};

/**
 * Checks a verified approval record against an outflow above the threshold. Throws
 * approval_record_not_found / approval_record_not_approved / approval_record_subject_mismatch.
 */
export function assertVerifiedSpendingApproval(input: {
  amount: MinorUnits;
  threshold: MinorUnits;
  approvalRecordId: string | null;
  /** The approval row looked up by the caller in the same coproperty, or null. */
  verifiedRecord: VerifiedApprovalRecord | null;
  /** Subject of the act this outflow pays (subjectType/subjectId), to match the approval. */
  subjectType: string;
  subjectId: string;
}): void {
  if (!requiresApprovalRecord(input.amount, input.threshold)) return;
  const id = requireText(input.approvalRecordId, "approval_record_required", "approval record id above threshold");
  if (input.verifiedRecord === null || input.verifiedRecord.id !== id) {
    throw new FundsRuleError("approval_record_not_found", "approval record not found in this coproperty");
  }
  if (input.verifiedRecord.status !== "approved") {
    throw new FundsRuleError("approval_record_not_approved", "approval record is not approved");
  }
  if (
    input.verifiedRecord.subjectType !== input.subjectType ||
    input.verifiedRecord.subjectId !== input.subjectId
  ) {
    throw new FundsRuleError(
      "approval_record_subject_mismatch",
      "approval record does not match this act",
    );
  }
}

function assertOpen(fund: Fund): void {
  if (fund.status !== FUND_STATUS.ABIERTO) {
    throw new FundsRuleError("fund_closed", `fund ${fund.id} is closed`);
  }
}

/**
 * An expense may only be charged to a fund whose kind is in the allow-list
 * for that expense type. Example: an extraordinary-works expense cannot be
 * paid from the contingency fund unless the allow-list says so.
 * [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]
 */
export function assertFundAllowedForExpense(
  fundKind: FundKind,
  allowedKinds: readonly FundKind[],
): void {
  const known = FUND_KINDS as readonly string[];
  if (!known.includes(fundKind)) {
    throw new FundsRuleError("invalid_input", `unknown fund kind: ${String(fundKind)}`);
  }
  if (!Array.isArray(allowedKinds)) {
    throw new FundsRuleError("invalid_input", "allowedFundKinds must be a list of fund kinds");
  }
  for (const kind of allowedKinds) {
    if (!known.includes(kind)) {
      throw new FundsRuleError("invalid_input", `unknown fund kind in allow-list: ${String(kind)}`);
    }
  }
  if (!allowedKinds.includes(fundKind)) {
    throw new FundsRuleError(
      "fund_kind_not_allowed",
      `expense cannot be paid from a ${fundKind} fund`,
    );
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

function assertCanDebit(balance: MinorUnits, amount: MinorUnits): void {
  if (balance < amount) {
    throw new FundsRuleError("insufficient_balance", "amount exceeds the fund balance");
  }
}

/** Id used for the candidate movement in the timeline walk. Never persisted. */
const CANDIDATE_ID = "(candidate)";

/**
 * Walks the fund timeline in date order (then id, as a stable tiebreaker) with
 * the candidate movement included, and throws if the running balance is ever
 * negative. A backdated movement can overdraw an earlier date even when the
 * final balance is fine, so checking only the total is not enough.
 */
function assertTimelineNeverNegative(
  fund: Fund,
  movements: readonly FundMovement[],
  candidate: Pick<MovementDraft, "postedOn" | "amount">,
): void {
  const entries = movements
    .filter((movement) => movement.fundId === fund.id)
    .map((movement) => ({ id: movement.id, postedOn: movement.postedOn, amount: movement.amount }));
  entries.push({ id: CANDIDATE_ID, postedOn: candidate.postedOn, amount: candidate.amount });
  entries.sort((a, b) => {
    if (a.postedOn !== b.postedOn) return a.postedOn < b.postedOn ? -1 : 1;
    if (a.id === b.id) return 0;
    return a.id < b.id ? -1 : 1;
  });
  let balance = fund.openingBalance;
  for (const entry of entries) {
    balance += entry.amount;
    if (balance < 0n) {
      throw new FundsRuleError(
        "insufficient_balance",
        `fund balance would be negative on ${entry.postedOn}`,
      );
    }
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
  amount: MinorUnits;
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
  amount: MinorUnits;
  /** Approval record id. Mandatory above the council threshold. */
  approvalRecordId: string | null;
  /** Two distinct approving roles (RN-5). */
  approverRoles: readonly string[];
  registeredByRole: string;
  postedOn: string;
  policy: FundsPolicy;
  /**
   * Fund kinds allowed to pay this expense type. Injected per expense type,
   * no default. The fund's kind must be in the list.
   * [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]
   */
  allowedFundKinds: readonly FundKind[];
  /**
   * The approval row resolved by the caller in the same coproperty. Mandatory above the council
   * threshold (#544): the spending rule verifies existence, approved status and subject match
   * (M45 RN-9), and omitting it above the threshold throws approval_record_not_found. The single-use
   * consumption (consumeApproval) still belongs to the service transaction, not here.
   */
  verifiedApprovalRecord?: VerifiedApprovalRecord | null;
  /** Subject of the act this outflow pays, to match the approval (used with verifiedApprovalRecord). */
  subjectType?: string;
  subjectId?: string;
}

/** Withdrawal from a fund: dual approval, no overdraft, threshold rule (RN-5). */
export function planOutflow(input: OutflowInput): MovementDraft {
  const balance = computeFundBalance(input.fund, input.movements);
  assertOpen(input.fund);
  assertFundAllowedForExpense(input.fund.kind, input.allowedFundKinds);
  assertPositive(input.amount, "amount");
  requireText(input.registeredByRole, "invalid_input", "registeredByRole");
  assertCalendarDate(input.postedOn, "postedOn");
  assertDualApproval(input.approverRoles, [input.registeredByRole], input.policy);
  assertSpendingApproval({
    amount: input.amount,
    threshold: input.policy.spendingApprovalThreshold,
    approvalRecordId: input.approvalRecordId,
  });
  // #544 (M45 RN-9): above the threshold a free-text id is never enough. The caller must resolve the
  // approval row in this coproperty and pass it as verifiedApprovalRecord; omitting it above the
  // threshold refuses the outflow as approval_record_not_found. Below the threshold no record is due.
  if (input.verifiedApprovalRecord !== undefined || requiresApprovalRecord(input.amount, input.policy.spendingApprovalThreshold)) {
    assertVerifiedSpendingApproval({
      amount: input.amount,
      threshold: input.policy.spendingApprovalThreshold,
      approvalRecordId: input.approvalRecordId,
      verifiedRecord: input.verifiedApprovalRecord ?? null,
      subjectType: input.subjectType ?? "",
      subjectId: input.subjectId ?? "",
    });
  }
  assertCanDebit(balance, input.amount);
  assertTimelineNeverNegative(input.fund, input.movements, {
    postedOn: input.postedOn,
    amount: -input.amount,
  });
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
  assertTimelineNeverNegative(input.fund, input.movements, {
    postedOn: input.postedOn,
    amount: reversalAmount,
  });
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
  amount: MinorUnits;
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
  // Same backdating rule as planOutflow: the source must stay non-negative on every date.
  assertTimelineNeverNegative(input.sourceFund, input.movements, {
    postedOn: input.postedOn,
    amount: -input.amount,
  });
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

/**
 * Verifies that two persisted ledger movements form a balanced transfer: same
 * transfer id, equal absolute amount, opposite signs, each leg on its own fund,
 * two different funds, the same currency and the same tenant. Throws on any
 * mismatch; returns nothing when the pair is valid.
 */
export function assertBalancedTransfer(
  source: FundMovement,
  destination: FundMovement,
  sourceFund: Fund,
  destinationFund: Fund,
): void {
  if (sourceFund.id === destinationFund.id) {
    throw new FundsRuleError("same_fund", "transfer legs must sit on different funds");
  }
  if (
    sourceFund.coPropertyId !== destinationFund.coPropertyId ||
    source.coPropertyId !== sourceFund.coPropertyId ||
    destination.coPropertyId !== destinationFund.coPropertyId
  ) {
    throw new FundsRuleError("tenant_mismatch", "transfer legs must belong to one coproperty");
  }
  if (sourceFund.currency !== destinationFund.currency) {
    throw new FundsRuleError("currency_mismatch", "transfer legs must share one currency");
  }
  if (source.fundId !== sourceFund.id || destination.fundId !== destinationFund.id) {
    throw new FundsRuleError("ledger_inconsistent", "each transfer leg must sit on its own fund");
  }
  if (source.transferId === null || source.transferId !== destination.transferId) {
    throw new FundsRuleError("ledger_inconsistent", "transfer legs must share one transferId");
  }
  if (source.amount >= 0n || destination.amount <= 0n) {
    throw new FundsRuleError("ledger_inconsistent", "transfer legs must be a debit and a credit");
  }
  if (source.amount + destination.amount !== 0n) {
    throw new FundsRuleError("ledger_inconsistent", "transfer legs must have the same absolute amount");
  }
}

export interface ReservePolicyInput {
  /** Annual common-expense budget in minor units. Must be > 0. */
  annualBudget: MinorUnits;
  /** Contingency reserve budget in minor units. Must be >= 0. */
  reserveBudget: MinorUnits;
  /** Minimum share of the annual budget in basis points. Defaults to 100n (1%). */
  minBps?: MinorUnits;
}

const DEFAULT_RESERVE_MIN_BPS: MinorUnits = 100n;
const BASIS_POINTS_DENOMINATOR: MinorUnits = 10_000n;

/**
 * Ley 675 de 2001 art. 35 asks the contingency fund to hold at least 1% of the
 * annual common-expense budget. [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]
 * The article text has not been read yet; 1% is the provisional reading and
 * minBps is injectable so the figure can change without code changes.
 *
 * The required minimum is rounded up to the next minor unit. A reserve above
 * the minimum is accepted (the policy is editable upward). Returns the required
 * minimum in minor units.
 */
export function validateReservePolicy(input: ReservePolicyInput): MinorUnits {
  assertPositive(input.annualBudget, "annualBudget");
  assertNonNegative(input.reserveBudget, "reserveBudget");
  const minBps = input.minBps ?? DEFAULT_RESERVE_MIN_BPS;
  assertNonNegative(minBps, "minBps");
  if (minBps > BASIS_POINTS_DENOMINATOR) {
    throw new FundsRuleError("invalid_input", "minBps must be <= 10000");
  }
  const required =
    (input.annualBudget * minBps + BASIS_POINTS_DENOMINATOR - 1n) / BASIS_POINTS_DENOMINATOR;
  if (input.reserveBudget < required) {
    throw new FundsRuleError(
      "reserve_below_minimum",
      `contingency reserve ${input.reserveBudget} is below the minimum ${required}`,
    );
  }
  return required;
}

export interface ReconcileInput {
  /** The fund the reconciliation is run for. The movement must belong to it. */
  fund: Fund;
  /** The tenant the reconciliation is run for. The movement and fund must belong to it. */
  coPropertyId: string;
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
  assertFundShape(input.fund);
  const coPropertyId = requireText(input.coPropertyId, "invalid_input", "coPropertyId");
  if (input.fund.coPropertyId !== coPropertyId || input.movement.coPropertyId !== coPropertyId) {
    throw new FundsRuleError(
      "tenant_mismatch",
      `movement ${input.movement.id} is outside coproperty ${coPropertyId}`,
    );
  }
  if (input.movement.fundId !== input.fund.id) {
    throw new FundsRuleError(
      "invalid_input",
      `movement ${input.movement.id} does not belong to fund ${input.fund.id}`,
    );
  }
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
 * Monthly summary of one fund. The opening is the balance before the first day
 * of the month, derived from the movements dated before it. Unless the caller
 * passes a stored opening (for example the persisted previous closing), it is
 * derived. The summary is valid only if opening + the month's movements equals
 * the balance computed from all movements up to month end. Otherwise it throws.
 */
export function summarizeFundMonth(
  fund: Fund,
  movements: readonly FundMovement[],
  month: string,
  storedOpening?: MinorUnits,
): MonthlyTreasurySummary {
  const { start, end } = monthBounds(month);
  computeFundBalance(fund, movements);
  if (storedOpening !== undefined) assertNonNegative(storedOpening, "storedOpening");
  const ownMovements = movements.filter((movement) => movement.fundId === fund.id);
  const beforeStart = ownMovements.filter((movement) => movement.postedOn < start);
  const inMonth = ownMovements.filter(
    (movement) => movement.postedOn >= start && movement.postedOn <= end,
  );
  const throughEnd = ownMovements.filter((movement) => movement.postedOn <= end);

  const opening = storedOpening ?? computeFundBalance(fund, beforeStart);
  let inflows = 0n;
  let outflows = 0n;
  for (const movement of inMonth) {
    if (movement.amount > 0n) inflows += movement.amount;
    else outflows += movement.amount;
  }
  const expected = opening + inflows + outflows;
  const closing = computeFundBalance(fund, throughEnd);
  if (closing !== expected) {
    throw new FundsRuleError("reconciliation_mismatch", `summary for ${month} does not reconcile`);
  }
  return {
    fundId: fund.id,
    month,
    opening,
    inflows,
    outflows,
    closing,
    movementCount: inMonth.length,
  };
}
