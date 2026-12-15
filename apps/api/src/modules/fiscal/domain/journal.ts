/**
 * Fiscal/accounting (M13) domain core: double-entry journal rules.
 * Pure functions, no I/O, no provider vocabulary.
 *
 * Money is integer minor units as bigint. Never float (M13 RN-1).
 * Account codes, currency, fund kinds, tax rates and commission values are
 * INPUTS: this module never hard-codes a chart of accounts, a tax rate, a
 * commission or a country (M13 RN-8, RN-16, C-1). Persistence, idempotency
 * keys and RLS live outside this file.
 */

export type Minor = bigint;

export const JOURNAL_STATE = {
  DRAFT: "draft",
  POSTED: "posted",
  VOIDED: "voided",
} as const;
export type JournalState = (typeof JOURNAL_STATE)[keyof typeof JOURNAL_STATE];

export const PERIOD_STATUS = {
  OPEN: "open",
  CLOSED: "closed",
} as const;
export type PeriodStatus = (typeof PERIOD_STATUS)[keyof typeof PERIOD_STATUS];

export interface JournalLine {
  /** Account code from the injected chart of accounts. Trimmed, non-empty. */
  accountCode: string;
  /** Debit side, >= 0. A line carries an amount on exactly one side. */
  debit: Minor;
  /** Credit side, >= 0. */
  credit: Minor;
  /** Traceability only (e.g. charge id). Not used for balancing. */
  reference?: string;
  /**
   * Fund the line belongs to (e.g. ordinario, reserva). Keeps funds separate
   * in the ledger. Trimmed, non-empty when present. Not used for balancing.
   */
  fundKind?: string;
}

export interface JournalEntryDraft {
  /** ISO 4217 style code (three uppercase letters). Supplied by configuration. */
  currency: string;
  /** Calendar date YYYY-MM-DD in the copropiedad's calendar. */
  entryDate: string;
  lines: readonly JournalLine[];
}

export interface ValidatedJournalEntry {
  currency: string;
  entryDate: string;
  /** YYYY-MM, derived from entryDate. */
  period: string;
  /** Normalized copy: account codes trimmed. */
  lines: JournalLine[];
  /** Sum of debits, which equals the sum of credits. */
  totalMinor: Minor;
}

export interface ChargeAllocationInput {
  chargeId: string;
  amount: Minor;
}

export interface ApprovedPaymentInput {
  /** Reference of the approved payment, used as traceability on the cash line. */
  paymentRef: string;
  /** Must be true: only approved payments produce journal entries. */
  approved: boolean;
  currency: string;
  /** Calendar date YYYY-MM-DD of the receipt. Competence is independent (RN-9). */
  entryDate: string;
  /**
   * Gross money received, > 0. The merchant of record is the copropiedad
   * (its NIT). [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]: decided by
   * the CFO; the gateway commission is an expense of the copropiedad, and the
   * receivable is credited for this gross amount.
   */
  amount: Minor;
  /**
   * Gateway commission, >= 0 and <= amount. Booked as an expense on its own
   * line. When 0n no commission line is emitted.
   * [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]: the value is injected
   * from the gateway settlement; this module never computes a rate.
   */
  commission: Minor;
  /** Output of the cartera allocation, one entry per charge. */
  allocations: readonly ChargeAllocationInput[];
  /** Part of amount that no charge absorbed, >= 0. */
  unapplied: Minor;
  /** Fund kind, non-empty. Placed on every line so funds stay separate. */
  fundKind: string;
  /** Injected bank account code (debit, for the net amount). */
  cashAccountCode: string;
  /** Injected commission expense account code (debit). Required when commission > 0. */
  commissionExpenseAccountCode?: string;
  /** Injected receivable account code (credit, for the gross amount). */
  receivableAccountCode: string;
  /**
   * Injected account for the unapplied credit (credit). Required only when
   * unapplied > 0. [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]: the
   * overpayment treatment is an accounting choice that the asesor and the
   * contador must confirm; this module only keeps the credit balanced.
   */
  unappliedAccountCode?: string;
}

/** Input for the monthly fee accrual (causación de la cuota), independent of collection. */
export interface FeeAccrualInput {
  /** Fee amount, > 0. */
  amount: Minor;
  /** Fund kind, non-empty. Placed on every line. */
  fundKind: string;
  /** ISO 4217 style code. Supplied by configuration. */
  currency: string;
  /** Injected receivable account code (debit). */
  receivableAccount: string;
  /** Injected income account code (credit). */
  incomeAccount: string;
  /** Calendar date YYYY-MM-DD of the accrual. */
  date: string;
}

/** A journal entry as persisted, with its lifecycle state (spec T-1). */
export interface JournalEntryRecord {
  state: JournalState;
  entry: JournalEntryDraft;
}

export interface PostedEntryForReversal {
  id: string;
  state: JournalState;
  currency: string;
  /** Calendar date YYYY-MM-DD of the original entry. A reversal cannot precede it. */
  entryDate: string;
  /** Period the original entry belongs to. Kept for the audit trail. */
  period: string;
  lines: readonly JournalLine[];
  /** True when a reversal already exists for this entry. */
  alreadyReversed: boolean;
}

export interface ReversalRequest {
  original: PostedEntryForReversal;
  /** Calendar date YYYY-MM-DD of the reversal. It determines the target period. */
  reversalDate: string;
  /** Status of the period that the reversal date falls into (from accounting_period). */
  reversalPeriodStatus: PeriodStatus;
  reason: string;
  actorUserId: string;
}

export interface ReversalPlan {
  reversalOfId: string;
  reason: string;
  actorUserId: string;
  entry: ValidatedJournalEntry;
}

/** Fee kind (cuota de administración). Never eligible for an electronic invoice. */
export const FEE_KIND = "fee";

export type InvoiceRefusalReason = "empty_kind" | "fee_not_invoiceable" | "kind_not_taxable";

/** Typed result of the invoice eligibility guard. */
export type InvoiceEligibility =
  | { eligible: true }
  | { eligible: false; reason: InvoiceRefusalReason };

/**
 * Injected withholding rule (retención). A rule without a sourceRef is
 * refused: every withholding must trace back to its legal or configured source.
 */
export interface WithholdingRule {
  /** Legal or configuration source that justifies the rule. Non-empty. */
  sourceRef: string;
  /** Rate in basis points (1 bp = 0.01%), 0..10000, injected by configuration. */
  rateBps: Minor;
}

export class JournalRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "JournalRuleError";
  }
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const CURRENCY = /^[A-Z]{3}$/;
const BASIS_POINTS_DENOMINATOR = 10_000n;

/** Parses YYYY-MM-DD and rejects calendar-invalid dates such as 2026-02-31. */
function parseIsoDate(value: string): void {
  const match = ISO_DATE.exec(value);
  if (!match) throw new JournalRuleError(`invalid date: ${value}`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    throw new JournalRuleError(`invalid date: ${value}`);
  }
}

function assertMinor(value: unknown, label: string): asserts value is Minor {
  if (typeof value !== "bigint") {
    throw new JournalRuleError(`${label} must be a bigint of minor units`);
  }
  if (value < 0n) throw new JournalRuleError(`${label} must not be negative`);
}

function assertNonEmpty(value: string, label: string): string {
  if (typeof value !== "string") throw new JournalRuleError(`${label} is required`);
  const trimmed = value.trim();
  if (trimmed.length === 0) throw new JournalRuleError(`${label} is required`);
  return trimmed;
}

function assertCurrency(value: string): void {
  if (!CURRENCY.test(value)) {
    throw new JournalRuleError(`invalid currency code: ${value}`);
  }
}

/** Derives the accounting period (YYYY-MM) from a validated calendar date. */
export function periodOf(entryDate: string): string {
  parseIsoDate(entryDate);
  return entryDate.slice(0, 7);
}

/**
 * RN-1: at least two lines, no negative amounts, exactly one side per line,
 * non-empty account codes, and sum(debits) === sum(credits) as bigint.
 */
export function validateJournalEntry(draft: JournalEntryDraft): ValidatedJournalEntry {
  assertCurrency(draft.currency);
  parseIsoDate(draft.entryDate);

  if (draft.lines.length < 2) {
    throw new JournalRuleError("a journal entry needs at least two lines");
  }

  let totalDebit = 0n;
  let totalCredit = 0n;
  const lines: JournalLine[] = [];

  draft.lines.forEach((line, index) => {
    const accountCode = assertNonEmpty(line.accountCode, `account code of line ${index + 1}`);
    assertMinor(line.debit, `debit of line ${index + 1}`);
    assertMinor(line.credit, `credit of line ${index + 1}`);

    const hasDebit = line.debit > 0n;
    const hasCredit = line.credit > 0n;
    if (hasDebit && hasCredit) {
      throw new JournalRuleError(`line ${index + 1} cannot carry both debit and credit`);
    }
    if (!hasDebit && !hasCredit) {
      throw new JournalRuleError(`line ${index + 1} must carry an amount on one side`);
    }

    totalDebit += line.debit;
    totalCredit += line.credit;

    const normalized: JournalLine = { accountCode, debit: line.debit, credit: line.credit };
    if (line.reference !== undefined) normalized.reference = line.reference;
    if (line.fundKind !== undefined) {
      normalized.fundKind = assertNonEmpty(line.fundKind, `fund kind of line ${index + 1}`);
    }
    lines.push(normalized);
  });

  if (totalDebit !== totalCredit) {
    throw new JournalRuleError(
      `unbalanced entry: debits ${totalDebit.toString()} differ from credits ${totalCredit.toString()}`,
    );
  }

  return {
    currency: draft.currency,
    entryDate: draft.entryDate,
    period: periodOf(draft.entryDate),
    lines,
    totalMinor: totalDebit,
  };
}

/**
 * M13 period-close guard (RN-2). Only an open period accepts postings.
 * Any status other than "open" is refused, so an unknown value is never
 * treated as postable.
 */
export function assertPeriodOpen(period: string, status: PeriodStatus): void {
  if (status === PERIOD_STATUS.OPEN) return;
  if (status === PERIOD_STATUS.CLOSED) {
    throw new JournalRuleError(`period ${period} is closed; post the correction in an open period`);
  }
  throw new JournalRuleError(`unknown status for period ${period}`);
}

/** Validates the entry and checks that its period is open before posting. */
export function postJournalEntry(
  draft: JournalEntryDraft,
  periodStatus: PeriodStatus,
): ValidatedJournalEntry {
  const entry = validateJournalEntry(draft);
  assertPeriodOpen(entry.period, periodStatus);
  return entry;
}

/**
 * Spec T-1: the only lifecycle transition in this module is draft -> posted.
 * A posted entry can never go back to draft; any other pair is refused.
 */
export function assertJournalTransition(from: JournalState, to: JournalState): void {
  if (from === JOURNAL_STATE.DRAFT && to === JOURNAL_STATE.POSTED) return;
  throw new JournalRuleError(`illegal journal state transition: ${from} -> ${to}`);
}

/**
 * Posts a draft entry (T-1). The record must be a draft, the entry must be
 * balanced, and its period must be open. Returns the record in state posted.
 */
export function postDraftEntry(
  record: JournalEntryRecord,
  periodStatus: PeriodStatus,
): { state: typeof JOURNAL_STATE.POSTED; entry: ValidatedJournalEntry } {
  assertJournalTransition(record.state, JOURNAL_STATE.POSTED);
  const entry = postJournalEntry(record.entry, periodStatus);
  return { state: JOURNAL_STATE.POSTED, entry };
}

/**
 * US-3: closing an open period. Closing twice is refused.
 * [DECIDIDO-CEO 2026-12-10, revogável] A period cannot be closed while any
 * draft entry in it is still pending.
 */
export function closePeriod(current: PeriodStatus, pendingDraftCount: number): PeriodStatus {
  assertPeriodOpen("current", current);
  if (!Number.isSafeInteger(pendingDraftCount) || pendingDraftCount < 0) {
    throw new JournalRuleError("pendingDraftCount must be a non-negative integer");
  }
  if (pendingDraftCount > 0) {
    throw new JournalRuleError(
      `period cannot be closed while ${pendingDraftCount} draft entries are pending`,
    );
  }
  return PERIOD_STATUS.CLOSED;
}

/**
 * Builds the balanced draft for an approved payment applied to charges.
 * [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]: the merchant of record is
 * the copropiedad (CFO decision). The entry is:
 *   debit bank for the NET amount (gross minus commission),
 *   debit commission expense for the commission (omitted when 0n),
 *   credit receivable per allocation (gross amount in total),
 *   credit the injected unapplied account for any overpayment.
 * When the commission equals the gross amount the net is 0n and no bank line
 * is emitted, since a line carries an amount on one side only.
 * Every line carries the fundKind. Account codes are injected; nothing is hard-coded.
 */
export function buildApprovedPaymentEntry(input: ApprovedPaymentInput): JournalEntryDraft {
  if (input.approved !== true) {
    throw new JournalRuleError("only an approved payment can produce a journal entry");
  }
  const paymentRef = assertNonEmpty(input.paymentRef, "payment reference");
  const fundKind = assertNonEmpty(input.fundKind, "fund kind");
  const cashAccountCode = assertNonEmpty(input.cashAccountCode, "cash account code");
  const receivableAccountCode = assertNonEmpty(
    input.receivableAccountCode,
    "receivable account code",
  );
  if (cashAccountCode === receivableAccountCode) {
    throw new JournalRuleError("cash and receivable must be different accounts");
  }

  assertMinor(input.amount, "payment amount");
  assertMinor(input.unapplied, "unapplied amount");
  assertMinor(input.commission, "commission");
  if (input.amount <= 0n) throw new JournalRuleError("payment amount must be > 0");
  if (input.commission > input.amount) {
    throw new JournalRuleError("commission must not exceed the payment amount");
  }

  const commissionAccountCode =
    input.commission > 0n
      ? assertNonEmpty(input.commissionExpenseAccountCode ?? "", "commission expense account code")
      : undefined;
  if (
    commissionAccountCode !== undefined &&
    (commissionAccountCode === cashAccountCode || commissionAccountCode === receivableAccountCode)
  ) {
    throw new JournalRuleError("commission expense must be a different account from bank and receivable");
  }

  const seen = new Set<string>();
  let allocated = 0n;
  for (const allocation of input.allocations) {
    const chargeId = assertNonEmpty(allocation.chargeId, "charge id");
    if (seen.has(chargeId)) throw new JournalRuleError(`duplicate charge id ${chargeId}`);
    seen.add(chargeId);
    assertMinor(allocation.amount, `allocation of ${chargeId}`);
    if (allocation.amount <= 0n) {
      throw new JournalRuleError(`allocation of ${chargeId} must be > 0`);
    }
    allocated += allocation.amount;
  }

  if (allocated + input.unapplied !== input.amount) {
    throw new JournalRuleError("allocations plus unapplied must equal the payment amount");
  }

  const netMinor = input.amount - input.commission;
  const lines: JournalLine[] = [];
  if (netMinor > 0n) {
    lines.push({
      accountCode: cashAccountCode,
      debit: netMinor,
      credit: 0n,
      reference: paymentRef,
      fundKind,
    });
  }
  if (commissionAccountCode !== undefined) {
    lines.push({
      accountCode: commissionAccountCode,
      debit: input.commission,
      credit: 0n,
      reference: paymentRef,
      fundKind,
    });
  }
  for (const allocation of input.allocations) {
    lines.push({
      accountCode: receivableAccountCode,
      debit: 0n,
      credit: allocation.amount,
      reference: allocation.chargeId,
      fundKind,
    });
  }
  if (input.unapplied > 0n) {
    const unappliedAccountCode = assertNonEmpty(
      input.unappliedAccountCode ?? "",
      "unapplied credit account code",
    );
    lines.push({
      accountCode: unappliedAccountCode,
      debit: 0n,
      credit: input.unapplied,
      reference: paymentRef,
      fundKind,
    });
  }

  const draft: JournalEntryDraft = {
    currency: input.currency,
    entryDate: input.entryDate,
    lines,
  };
  // Self-check: the builder must never emit an unbalanced or invalid entry.
  validateJournalEntry(draft);
  return draft;
}

/**
 * Causación de la cuota (monthly fee accrual): debit receivable, credit income.
 * It is independent of collection (RN-9) and is produced earlier than any payment.
 * [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]: the DIAN treats the cuota
 * as a contribution not subject to VAT (Oficio 901578/2020, text not verified).
 * The accrual therefore carries no tax line; the tax treatment must be confirmed
 * by the asesor before any change here.
 */
export function buildFeeAccrual(input: FeeAccrualInput): JournalEntryDraft {
  const fundKind = assertNonEmpty(input.fundKind, "fund kind");
  const receivableAccount = assertNonEmpty(input.receivableAccount, "receivable account code");
  const incomeAccount = assertNonEmpty(input.incomeAccount, "income account code");
  if (receivableAccount === incomeAccount) {
    throw new JournalRuleError("receivable and income must be different accounts");
  }
  assertMinor(input.amount, "fee amount");
  if (input.amount <= 0n) throw new JournalRuleError("fee amount must be > 0");

  const draft: JournalEntryDraft = {
    currency: input.currency,
    entryDate: input.date,
    lines: [
      { accountCode: receivableAccount, debit: input.amount, credit: 0n, fundKind },
      { accountCode: incomeAccount, debit: 0n, credit: input.amount, fundKind },
    ],
  };
  validateJournalEntry(draft);
  return draft;
}

/**
 * Electronic invoice (FE) guard. The fee kind (cuota de administración) is never
 * invoiceable, even when it appears in the allow-list. Other kinds are eligible
 * only when they are listed in the injected taxable allow-list.
 * [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]: the allow-list is configuration
 * that the asesor must confirm; this module does not decide which income is taxable.
 * DIAN transport is out of scope.
 */
export function checkInvoiceEligibility(
  kind: string,
  taxableKinds: readonly string[],
): InvoiceEligibility {
  if (typeof kind !== "string" || kind.trim().length === 0) {
    return { eligible: false, reason: "empty_kind" };
  }
  const normalized = kind.trim();
  if (normalized.toLowerCase() === FEE_KIND) {
    return { eligible: false, reason: "fee_not_invoiceable" };
  }
  const listed = taxableKinds.some((taxable) => typeof taxable === "string" && taxable.trim() === normalized);
  if (!listed) return { eligible: false, reason: "kind_not_taxable" };
  return { eligible: true };
}

/**
 * Applies an injected withholding rule (retención) to a base. The result is
 * rounded down to the minor unit (bigint division truncates toward zero, and the
 * base is non-negative). A rule without a non-empty sourceRef is refused.
 * [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]: no rate is hard-coded here;
 * the rate and its legal source come from the injected rule.
 */
export function applyWithholding(base: Minor, rule: WithholdingRule): Minor {
  if (typeof rule !== "object" || rule === null) {
    throw new JournalRuleError("withholding rule is required");
  }
  if (typeof rule.sourceRef !== "string" || rule.sourceRef.trim().length === 0) {
    throw new JournalRuleError("withholding rule requires a sourceRef");
  }
  assertMinor(base, "withholding base");
  if (typeof rule.rateBps !== "bigint" || rule.rateBps < 0n || rule.rateBps > BASIS_POINTS_DENOMINATOR) {
    throw new JournalRuleError("withholding rate must be a bigint in basis points, 0..10000");
  }
  return (base * rule.rateBps) / BASIS_POINTS_DENOMINATOR;
}

/**
 * Reversal (RN-2, US-2): mirrors a posted entry with swapped sides. The
 * original entry is never edited or deleted. The reversal is posted in the
 * period of reversalDate, which must be open, and carries a mandatory reason
 * and actor.
 */
export function buildReversal(request: ReversalRequest): ReversalPlan {
  const { original } = request;
  const reversalOfId = assertNonEmpty(original.id, "original entry id");
  if (original.state !== JOURNAL_STATE.POSTED) {
    throw new JournalRuleError("only a posted entry can be reversed");
  }
  if (original.alreadyReversed) {
    throw new JournalRuleError("entry has already been reversed");
  }

  const reason = assertNonEmpty(request.reason, "reversal reason");
  const actorUserId = assertNonEmpty(request.actorUserId, "reversal actor");

  const reversalPeriod = periodOf(request.reversalDate);
  // [DECIDIDO-CEO 2026-12-10, revogável] A reversal may be dated on or after
  // the original entry date, never before it. Both dates are validated
  // YYYY-MM-DD strings, so lexicographic comparison is chronological.
  periodOf(original.entryDate);
  if (request.reversalDate < original.entryDate) {
    throw new JournalRuleError(
      `reversal date ${request.reversalDate} is before the original entry date ${original.entryDate}`,
    );
  }
  assertPeriodOpen(reversalPeriod, request.reversalPeriodStatus);

  // Spread keeps reference and fundKind on the mirrored lines.
  const swapped: JournalLine[] = original.lines.map((line) => ({
    ...line,
    debit: line.credit,
    credit: line.debit,
  }));

  const entry = validateJournalEntry({
    currency: original.currency,
    entryDate: request.reversalDate,
    lines: swapped,
  });

  return { reversalOfId, reason, actorUserId, entry };
}
