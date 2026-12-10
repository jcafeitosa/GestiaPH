/**
 * Cartera (M8) domain core: pure functions, no I/O, no provider vocabulary.
 *
 * Money is integer minor units (COP cents) as bigint. Never float (M8 RN-9).
 * Aging bands and allocation order are inputs, not constants of country
 * (M8 "Jurisdição"). The defaults are the CEO decision
 * [DECIDIDO-CEO 2026-12-10, revogável] for D-1 and D-2 while the asesor and the
 * contador are pending. Provider mapping (Wompi) lives in ../adapters.
 */

export type Cents = bigint;

export const CARTERA_STATUS = {
  AL_DIA: "al_dia",
  MORA_1_30: "mora_1_30",
  MORA_31_60: "mora_31_60",
  MORA_61_90: "mora_61_90",
  ACUERDO: "acuerdo",
  PREJURIDICO: "prejuridico",
  JUDICIAL: "judicial",
  SIN_REGLA_APROBADA: "sin_regla_aprobada",
} as const;
export type CarteraStatus = (typeof CARTERA_STATUS)[keyof typeof CARTERA_STATUS];

/** Statuses derived from days past due. Acuerdo, prejurídico and judicial are set by policy, not by days. */
export type AgingBandStatus = "mora_1_30" | "mora_31_60" | "mora_61_90";

export interface AgingBand {
  status: AgingBandStatus;
  /** Inclusive lower bound, in days past due. */
  minDays: number;
  /** Inclusive upper bound, in days past due. */
  maxDays: number;
}

/** D-2 default: bands as in the residente dashboard (1–30, 31–60, 61–90). */
export const DEFAULT_AGING_BANDS: readonly AgingBand[] = [
  { status: "mora_1_30", minDays: 1, maxDays: 30 },
  { status: "mora_31_60", minDays: 31, maxDays: 60 },
  { status: "mora_61_90", minDays: 61, maxDays: 90 },
];

export interface OpenCharge {
  id: string;
  /** Due date as YYYY-MM-DD in the copropiedad's calendar (America/Bogota for CO). */
  dueDate: string;
  kind: "ordinaria" | "extraordinaria";
  /** Still owed, > 0. */
  outstanding: Cents;
}

export interface ChargeAllocation {
  chargeId: string;
  amount: Cents;
}

export interface AllocationResult {
  allocations: ChargeAllocation[];
  /** Part of the payment that no open charge absorbed (credit to the unit). */
  unapplied: Cents;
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
 * assigned without an approved rule (M8 C-2).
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

/**
 * Allocation order (D-1 default, [DECIDIDO-CEO 2026-12-10, revogável]):
 * oldest due date first (antigüedad). On the same due date, ordinaria goes
 * before extraordinaria, then charge id for determinism.
 */
function compareCharges(a: OpenCharge, b: OpenCharge): number {
  const byDue = parseIsoDate(a.dueDate) - parseIsoDate(b.dueDate);
  if (byDue !== 0) return byDue;
  if (a.kind !== b.kind) return a.kind === "ordinaria" ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * Applies one approved payment to open charges. Pure: the caller persists
 * the allocations as LedgerAllocation rows in the same transaction.
 */
export function allocatePayment(
  amount: Cents,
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
    parseIsoDate(charge.dueDate);
  }

  const ordered = [...charges].sort(compareCharges);
  let remaining = amount;
  const allocations: ChargeAllocation[] = [];
  for (const charge of ordered) {
    if (remaining === 0n) break;
    let take = charge.outstanding;
    if (remaining < take) take = remaining;
    allocations.push({ chargeId: charge.id, amount: take });
    remaining -= take;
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
  originalAmount: Cents;
  /** Sum of reversals already recorded against this application. */
  alreadyReversed: Cents;
  /** Amount requested now, > 0. */
  requested: Cents;
  reason: string;
  actorUserId: string;
}

/**
 * RN-3 and the reversal model: a reversal needs a reason and an actor, and it
 * can never exceed what is still reversible. Returns the normalized reason.
 */
export function planReversal(input: ReversalInput): { reason: string; amount: Cents } {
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
