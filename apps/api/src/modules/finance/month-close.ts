// M8/M9 month-close read model (issue #402): pure checklist, no I/O.
//
// The old route answered 501 because bank reconciliation, Wompi matching and the ledger close were not
// persisted. This slice computes what the data can actually prove today and never fabricates a check:
// - wompi_matched: every payment intent of the period reached a final status (no pending left).
// - bank_reconciled: no bank statement source is persisted yet, so it is false, never guessed true.
// - ledger_closed: no M8 ledger is persisted yet, so it is false, never guessed true.
// closable is true only when the three are true. GA guard (#402): a check without a data source stays false.

export const MONTH_CLOSE_PERIOD = /^\d{4}-(0[1-9]|1[0-2])$/;

export const PAYMENT_STATUSES = ["pending", "approved", "declined", "voided", "error"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export type MonthClosePayment = { status: string; amountInCents: bigint };

export type MonthClosePaymentsSummary = {
  total: number;
  pending: number;
  approved: number;
  declined: number;
  voided: number;
  error: number;
  approved_cents: number;
  pending_cents: number;
};

export type MonthClose = {
  period: string;
  coproperty_id: string;
  bank_reconciled: boolean;
  wompi_matched: boolean;
  ledger_closed: boolean;
  closable: boolean;
  payments: MonthClosePaymentsSummary;
};

export class MonthCloseRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MonthCloseRuleError";
  }
}

/**
 * Start (inclusive) and end (exclusive) of the period in America/Bogota.
 * Colombia is UTC-5 all year (no DST), so the offset is written literally; the dates are instants, not local strings.
 */
export function periodBounds(period: string): { start: Date; end: Date } {
  if (!MONTH_CLOSE_PERIOD.test(period)) throw new MonthCloseRuleError(`invalid period: ${period}`);
  const [year = 0, month = 1] = period.split("-").map(Number);
  const next = month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, "0")}`;
  return {
    start: new Date(`${period}-01T00:00:00.000-05:00`),
    end: new Date(`${next}-01T00:00:00.000-05:00`),
  };
}

function toSafeNumber(value: bigint): number {
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) throw new MonthCloseRuleError("payment total exceeds the safe integer range");
  return Number(value);
}

export function buildMonthClose(input: {
  period: string;
  copropertyId: string;
  payments: readonly MonthClosePayment[];
  /** True only when a persisted bank reconciliation covers the period. */
  bankReconciled: boolean;
  /** True only when the persisted ledger is closed for the period. */
  ledgerClosed: boolean;
}): MonthClose {
  if (!MONTH_CLOSE_PERIOD.test(input.period)) throw new MonthCloseRuleError(`invalid period: ${input.period}`);
  const counts: Record<PaymentStatus, number> = { pending: 0, approved: 0, declined: 0, voided: 0, error: 0 };
  const cents: Record<PaymentStatus, bigint> = { pending: 0n, approved: 0n, declined: 0n, voided: 0n, error: 0n };
  for (const payment of input.payments) {
    if (!(PAYMENT_STATUSES as readonly string[]).includes(payment.status)) {
      throw new MonthCloseRuleError(`unknown payment status: ${payment.status}`);
    }
    if (typeof payment.amountInCents !== "bigint" || payment.amountInCents <= 0n) {
      throw new MonthCloseRuleError("payment amount must be a positive bigint of minor units");
    }
    const status = payment.status as PaymentStatus;
    counts[status] += 1;
    cents[status] += payment.amountInCents;
  }
  // No pending payment means Wompi delivered a final status for every intent of the period.
  const wompiMatched = counts.pending === 0;
  return {
    period: input.period,
    coproperty_id: input.copropertyId,
    bank_reconciled: input.bankReconciled,
    wompi_matched: wompiMatched,
    ledger_closed: input.ledgerClosed,
    closable: input.bankReconciled && wompiMatched && input.ledgerClosed,
    payments: {
      total: input.payments.length,
      ...counts,
      approved_cents: toSafeNumber(cents.approved),
      pending_cents: toSafeNumber(cents.pending),
    },
  };
}
