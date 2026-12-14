/**
 * Cartera (M8) domain core: pure functions, no I/O, no provider vocabulary.
 *
 * Money is integer minor units (COP cents) as bigint. Never float (M8 RN-9).
 * Aging bands and allocation order are inputs, not constants of country
 * (M8 "Jurisdição"). The defaults are the CEO decision
 * [DECIDIDO-CEO 2026-12-10, revogável] for D-1 and D-2 while the asesor and the
 * contador are pending. Provider mapping (Wompi) lives in ../adapters.
 */

export type MinorUnits = bigint;

export const CARTERA_STATUS = {
  AL_DIA: "al_dia",
  MORA_1_30: "mora_1_30",
  MORA_31_60: "mora_31_60",
  MORA_61_90: "mora_61_90",
  MORA_MAS_90: "mora_mas_90",
  ACUERDO: "acuerdo",
  PREJURIDICO: "prejuridico",
  JUDICIAL: "judicial",
  SIN_REGLA_APROBADA: "sin_regla_aprobada",
} as const;
export type CarteraStatus = (typeof CARTERA_STATUS)[keyof typeof CARTERA_STATUS];

/** Statuses derived from days past due. Acuerdo, prejurídico and judicial are set by policy, not by days. */
export type AgingBandStatus = "mora_1_30" | "mora_31_60" | "mora_61_90" | "mora_mas_90";

export interface AgingBand {
  status: AgingBandStatus;
  /** Inclusive lower bound, in days past due. */
  minDays: number;
  /** Inclusive upper bound, in days past due. */
  maxDays: number;
}

/**
 * Open band beyond 90 days, used only by the aging report.
 * [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] The 90-day split is the
 * residente dashboard convention; it is not a legal threshold. Reporting only.
 */
export const MORA_MAS_90_REPORT_BAND: AgingBand = {
  status: "mora_mas_90",
  minDays: 91,
  maxDays: Number.MAX_SAFE_INTEGER,
};

/**
 * D-2 default aging bands for the aging REPORT: 1–30, 31–60, 61–90 and an
 * open band above 90.
 *
 * These bands are for reporting only. They never gate interest accrual,
 * payment allocation or any money movement: late interest keeps accruing
 * beyond 90 days (see lateInterest). Callers that need a different split
 * inject their own list into agingStatus.
 */
export const DEFAULT_AGING_BANDS: readonly AgingBand[] = [
  { status: "mora_1_30", minDays: 1, maxDays: 30 },
  { status: "mora_31_60", minDays: 31, maxDays: 60 },
  { status: "mora_61_90", minDays: 61, maxDays: 90 },
  MORA_MAS_90_REPORT_BAND,
];

export interface OpenCharge {
  id: string;
  /** Due date as YYYY-MM-DD in the copropiedad's calendar (America/Bogota for CO). */
  dueDate: string;
  kind: "ordinaria" | "extraordinaria";
  /** Capital still owed, > 0. */
  outstanding: MinorUnits;
  /** Late interest accrued and unpaid, >= 0 (0n is valid). Paid before capital. */
  accruedInterest: MinorUnits;
  /**
   * Fund that receives the money: operating, reserve or extraordinary. Non-empty.
   * [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] CFO decision: funds stay
   * separated. The core carries the key and does not define fund names.
   */
  fundKind: string;
}

export interface ChargeAllocation {
  chargeId: string;
  /** Fund of the charge that received the money. */
  fundKind: string;
  /** Part of the allocation that paid accrued late interest. */
  interestAmount: MinorUnits;
  /** Part of the allocation that paid capital. */
  capitalAmount: MinorUnits;
  /** interestAmount + capitalAmount. */
  amount: MinorUnits;
}

export interface AllocationResult {
  allocations: ChargeAllocation[];
  /** Part of the payment that no open charge absorbed (credit to the unit). */
  unapplied: MinorUnits;
}

export class CarteraRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CarteraRuleError";
  }
}

const DAY_MS = 86_400_000;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Parses YYYY-MM-DD and rejects calendar-invalid dates such as 2026-02-31. */
function parseIsoDate(value: string): number {
  const match = ISO_DATE.exec(value);
  if (!match) throw new CarteraRuleError(`invalid date: ${value}`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    throw new CarteraRuleError(`invalid date: ${value}`);
  }
  return ms;
}

function assertBigint(value: unknown, label: string): asserts value is bigint {
  if (typeof value !== "bigint") {
    throw new CarteraRuleError(`${label} must be a bigint of minor units`);
  }
}

/** Whole days from dueDate to asOf (positive = past due). Both are calendar dates. */
export function daysPastDue(dueDate: string, asOf: string): number {
  return Math.round((parseIsoDate(asOf) - parseIsoDate(dueDate)) / DAY_MS);
}

/**
 * Derives the status from days past due (M8 "status derivado, não armazenado").
 * Days beyond the configured bands return SIN_REGLA_APROBADA: no mora is
 * assigned without an approved rule (M8 C-2). The default bands include the
 * open mora_mas_90 band for reporting; this status does not stop interest.
 */
export function agingStatus(
  daysLate: number,
  bands: readonly AgingBand[] = DEFAULT_AGING_BANDS,
): CarteraStatus {
  if (daysLate <= 0) return CARTERA_STATUS.AL_DIA;
  for (const band of bands) {
    if (daysLate >= band.minDays && daysLate <= band.maxDays) return band.status;
  }
  return CARTERA_STATUS.SIN_REGLA_APROBADA;
}

const BASIS_POINTS_DENOMINATOR = 10_000n;
const DAY_COUNT_BASIS = 365n;

export interface LateInterestInput {
  /** Capital still owed, minor units, >= 0. */
  capitalOutstanding: MinorUnits;
  /** Whole days past due, integer >= 0. */
  daysLate: number;
  /**
   * Annual rate in basis points (10000 = 100%), >= 0. REQUIRED, no default.
   * [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] The legal maximum is the
   * usury cap certified by Superfinanciera (Ley 675 art. 30, text not read).
   * It must come from a versioned jurisdiction rule. No rate is defined here.
   */
  annualRateBps: bigint;
}

/**
 * Simple late interest, rounded down to minor units, bigint arithmetic only:
 * capital * rateBps * days / (10000 * 365).
 * [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] Simple interest and the
 * 365-day count are a provisional convention, not verified against the law.
 * The function applies no cap and no 90-day stop: interest keeps accruing.
 */
export function lateInterest(input: LateInterestInput): MinorUnits {
  const { capitalOutstanding, daysLate, annualRateBps } = input;
  assertBigint(capitalOutstanding, "capitalOutstanding");
  assertBigint(annualRateBps, "annualRateBps");
  if (capitalOutstanding < 0n) throw new CarteraRuleError("capitalOutstanding must be >= 0");
  if (annualRateBps < 0n) throw new CarteraRuleError("annualRateBps must be >= 0");
  if (!Number.isSafeInteger(daysLate) || daysLate < 0) {
    throw new CarteraRuleError("daysLate must be a non-negative integer");
  }
  return (
    (capitalOutstanding * annualRateBps * BigInt(daysLate)) /
    (BASIS_POINTS_DENOMINATOR * DAY_COUNT_BASIS)
  );
}

/**
 * Statement/aging order: oldest due date first, then ordinaria before
 * extraordinaria, then charge id for determinism. Display only.
 *
 * It is NOT the payment allocation order. M8 D-1 (#402) is decided
 * provisionally [DECIDIDO-CEO 2026-12-11, revogável]: the payment goes only to
 * the charge explicitly indicated by charge_id, with no automatic antiquity
 * or priority imputation. The legal/accounting order between charges is still
 * pending with the contador (PA-102).
 */
export function compareChargesByDueDate(a: OpenCharge, b: OpenCharge): number {
  const byDue = parseIsoDate(a.dueDate) - parseIsoDate(b.dueDate);
  if (byDue !== 0) return byDue;
  if (a.kind !== b.kind) return a.kind === "ordinaria" ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function minBigint(a: MinorUnits, b: MinorUnits): MinorUnits {
  return a < b ? a : b;
}

/**
 * Applies one approved payment to open charges. Pure: the caller persists
 * the allocations as LedgerAllocation rows in the same transaction.
 *
 * The charges are paid in the order the caller passed them: that order is the
 * explicit selection of the actor (M8 D-1, [DECIDIDO-CEO 2026-12-11,
 * revogável]), never an automatic antiquity or priority order. A caller that
 * wants the oldest first sorts with compareChargesByDueDate and records that
 * choice. The legal/accounting order between charges remains pending with the
 * contador (PA-102).
 *
 * [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] Within each charge,
 * accrued late interest is paid before capital. Source note: Código Civil
 * art. 1653 (text not verified). Each allocation carries the fundKind of its
 * charge so funds stay separated.
 */
export function allocatePayment(
  amount: MinorUnits,
  charges: readonly OpenCharge[],
): AllocationResult {
  assertBigint(amount, "payment amount");
  if (amount <= 0n) throw new CarteraRuleError("payment amount must be > 0");

  const seen = new Set<string>();
  for (const charge of charges) {
    if (seen.has(charge.id)) {
      throw new CarteraRuleError(`duplicate charge id ${charge.id}`);
    }
    seen.add(charge.id);
    assertBigint(charge.outstanding, `outstanding of ${charge.id}`);
    if (charge.outstanding <= 0n) {
      throw new CarteraRuleError(`charge ${charge.id} has no outstanding balance`);
    }
    assertBigint(charge.accruedInterest, `accruedInterest of ${charge.id}`);
    if (charge.accruedInterest < 0n) {
      throw new CarteraRuleError(`accruedInterest of ${charge.id} must be >= 0`);
    }
    if (typeof charge.fundKind !== "string" || charge.fundKind.trim().length === 0) {
      throw new CarteraRuleError(`charge ${charge.id} requires a fundKind`);
    }
    parseIsoDate(charge.dueDate);
  }

  let remaining = amount;
  const allocations: ChargeAllocation[] = [];
  for (const charge of charges) {
    if (remaining === 0n) break;
    const interestAmount = minBigint(remaining, charge.accruedInterest);
    remaining -= interestAmount;
    const capitalAmount = minBigint(remaining, charge.outstanding);
    remaining -= capitalAmount;
    allocations.push({
      chargeId: charge.id,
      fundKind: charge.fundKind,
      interestAmount,
      capitalAmount,
      amount: interestAmount + capitalAmount,
    });
  }
  return { allocations, unapplied: remaining };
}

/**
 * RN-1 and RN-2 in provider-neutral form. `settled` is true only when the
 * provider confirmed the money moved (M9 maps its own status to this flag).
 * `alreadyApplied` comes from the persisted ledger (unique key on the external
 * transaction id), never from memory.
 */
export function canApplySettledPayment(input: {
  settled: boolean;
  alreadyApplied: boolean;
}): boolean {
  return input.settled && !input.alreadyApplied;
}

export interface ReversalInput {
  /** Amount originally applied to the charge, > 0. */
  originalAmount: MinorUnits;
  /** Sum of reversals already recorded against this application. */
  alreadyReversed: MinorUnits;
  /** Amount requested now, > 0. */
  requested: MinorUnits;
  reason: string;
  actorUserId: string;
}

/**
 * RN-3 and the reversal model: a reversal needs a reason and an actor, and it
 * can never exceed what is still reversible. Returns the normalized reason.
 */
export function planReversal(input: ReversalInput): { reason: string; amount: MinorUnits } {
  assertBigint(input.originalAmount, "originalAmount");
  assertBigint(input.alreadyReversed, "alreadyReversed");
  assertBigint(input.requested, "requested");
  const reason = input.reason.trim();
  if (reason.length === 0) throw new CarteraRuleError("reversal reason is required");
  if (input.actorUserId.trim().length === 0) {
    throw new CarteraRuleError("reversal actor is required");
  }
  if (input.requested <= 0n) throw new CarteraRuleError("reversal amount must be > 0");
  const reversible = input.originalAmount - input.alreadyReversed;
  if (input.requested > reversible) {
    throw new CarteraRuleError("reversal exceeds the reversible amount");
  }
  return { reason, amount: input.requested };
}
