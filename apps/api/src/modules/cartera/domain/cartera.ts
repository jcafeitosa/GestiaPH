/**
 * Cartera (M8) domain core: pure functions, no I/O.
 *
 * Money is integer minor units (COP cents) as bigint. Never float (M8 RN-9).
 * Aging bands and allocation order come from jurisdiction rules, not constants
 * of country (M8 "Jurisdição"). The defaults below are the CEO decision
 * [DECIDIDO-CEO 2026-12-10, revogável] for D-1 and D-2 while the asesor and the
 * contador are pending; they are passed in, so a rule change does not touch code.
 */

export type Cents = bigint;

export const CARTERA_STATUS = {
  AL_DIA: "al_dia",
  MORA_1_30: "mora_1_30",
  MORA_31_60: "mora_31_60",
  MORA_61_90: "mora_61_90",
  SIN_REGLA_APROBADA: "sin_regla_aprobada",
} as const;
export type CarteraStatus = (typeof CARTERA_STATUS)[keyof typeof CARTERA_STATUS];

export interface AgingBand {
  status: Exclude<CarteraStatus, "al_dia" | "sin_regla_aprobada">;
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

function parseIsoDate(value: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new CarteraRuleError(`invalid date: ${value}`);
  }
  const ms = Date.parse(`${value}T00:00:00Z`);
  if (Number.isNaN(ms)) throw new CarteraRuleError(`invalid date: ${value}`);
  return ms;
}

/** Whole days from dueDate to asOf (positive = past due). Both are calendar dates. */
export function daysPastDue(dueDate: string, asOf: string): number {
  return Math.round((parseIsoDate(asOf) - parseIsoDate(dueDate)) / DAY_MS);
}

/**
 * Derives the status from days past due (M8 "status derivado, não armazenado").
 * Days beyond the configured bands return SIN_REGLA_APROBADA: no mora is
 * assigned without an approved rule (M8 C-2). Prejurídico and judicial are not
 * derived here; they need an approved policy (RN-6, G-LEGAL-COBRANZA).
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
 * oldest due date first (antigüedad), then charge id for determinism.
 * Extraordinarias go after ordinarias with the same due date.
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
  if (amount <= 0n) throw new CarteraRuleError("payment amount must be > 0");
  for (const charge of charges) {
    if (charge.outstanding <= 0n) {
      throw new CarteraRuleError(`charge ${charge.id} has no outstanding balance`);
    }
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

export type WompiStatus = "APPROVED" | "DECLINED" | "VOIDED" | "ERROR" | "PENDING";

export type WompiEffect = "apply" | "record_only" | "wait";

/**
 * RN-2: only APPROVED reduces the balance. DECLINED, VOIDED and ERROR update the
 * PaymentIntent without moving money. PENDING waits.
 */
export function wompiEffect(status: WompiStatus): WompiEffect {
  switch (status) {
    case "APPROVED":
      return "apply";
    case "DECLINED":
    case "VOIDED":
    case "ERROR":
      return "record_only";
    case "PENDING":
      return "wait";
    default:
      throw new CarteraRuleError(`unknown Wompi status: ${String(status)}`);
  }
}

/**
 * RN-1: a Wompi transaction id is applied at most once. `alreadyApplied` comes
 * from the persisted ledger (unique key on transaction id), not from memory.
 */
export function canApplyWompiTransaction(
  status: WompiStatus,
  alreadyApplied: boolean,
): boolean {
  return wompiEffect(status) === "apply" && !alreadyApplied;
}

/** RN-3: every reversal needs a non-empty reason. */
export function assertReversalReason(reason: string): string {
  const trimmed = reason.trim();
  if (trimmed.length === 0) {
    throw new CarteraRuleError("reversal reason is required");
  }
  return trimmed;
}
