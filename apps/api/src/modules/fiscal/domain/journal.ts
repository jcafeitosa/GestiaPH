/**
 * Fiscal/accounting (M13) domain core: double-entry journal rules.
 * Pure functions, no I/O, no provider vocabulary.
 *
 * Money is integer minor units as bigint. Never float (M13 RN-1).
 * Account codes, currency and period status are INPUTS: this module never
 * hard-codes a chart of accounts, a tax rate or a country (M13 RN-8, RN-16,
 * C-1). Persistence, idempotency keys and RLS live outside this file.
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
  /** Total money received, > 0. */
  amount: Minor;
  /** Output of the cartera allocation, one entry per charge. */
  allocations: readonly ChargeAllocationInput[];
  /** Part of amount that no charge absorbed, >= 0. */
  unapplied: Minor;
  /** Injected cash or bank account code (debit). */
  cashAccountCode: string;
  /** Injected receivable account code (credit). */
  receivableAccountCode: string;
  /**
   * Injected account for the unapplied credit (credit). Required only when
   * unapplied > 0. [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]: the
   * overpayment treatment is an accounting choice that the asesor and the
   * contador must confirm; this module only keeps the credit balanced.
   */
  unappliedAccountCode?: string;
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

export class JournalRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "JournalRuleError";
  }
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const CURRENCY = /^[A-Z]{3}$/;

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
    lines.push(
      line.reference === undefined
        ? { accountCode, debit: line.debit, credit: line.credit }
        : { accountCode, debit: line.debit, credit: line.credit, reference: line.reference },
    );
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
 * Builds the balanced draft for an approved payment applied to charges:
 * debit cash/bank for the amount received, credit receivable per allocation,
 * and credit the injected unapplied account for any overpayment.
 * Account codes are injected; nothing is hard-coded.
 */
export function buildApprovedPaymentEntry(input: ApprovedPaymentInput): JournalEntryDraft {
  if (input.approved !== true) {
    throw new JournalRuleError("only an approved payment can produce a journal entry");
  }
  const paymentRef = assertNonEmpty(input.paymentRef, "payment reference");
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
  if (input.amount <= 0n) throw new JournalRuleError("payment amount must be > 0");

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

  const lines: JournalLine[] = [
    { accountCode: cashAccountCode, debit: input.amount, credit: 0n, reference: paymentRef },
  ];
  for (const allocation of input.allocations) {
    lines.push({
      accountCode: receivableAccountCode,
      debit: 0n,
      credit: allocation.amount,
      reference: allocation.chargeId,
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

  const swapped: JournalLine[] = original.lines.map((line) =>
    line.reference === undefined
      ? { accountCode: line.accountCode, debit: line.credit, credit: line.debit }
      : {
          accountCode: line.accountCode,
          debit: line.credit,
          credit: line.debit,
          reference: line.reference,
        },
  );

  const entry = validateJournalEntry({
    currency: original.currency,
    entryDate: request.reversalDate,
    lines: swapped,
  });

  return { reversalOfId, reason, actorUserId, entry };
}
