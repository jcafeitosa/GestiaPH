// Client mirror of the M26 rules in apps/api/src/modules/insurance/rules.ts (spec §3 role matrix, RN-4 and RN-9 display,
// claim state table). The API stays the authority: these helpers only decide what the UI shows. Keep them in sync.
import type { Role } from "../types.ts";

export const POLICY_STATES = ["vigente", "por_vencer", "vencida", "renovada", "cancelada"] as const;
export type PolicyState = (typeof POLICY_STATES)[number];

export const CLAIM_STATUSES = ["reported", "under_review", "approved", "partially_paid", "paid", "rejected", "closed"] as const;
export type ClaimStatus = (typeof CLAIM_STATUSES)[number];

/**
 * Policy kinds of the CO country pack (jurisdiction_rule `insurance.package`, migration 0076). No endpoint serves the pack yet,
 * so the form mirrors it here; the API refuses any kind outside the pack. Spec gap: expose the pack to the client.
 */
export const POLICY_KINDS_CO = ["todo_riesgo", "responsabilidad_civil", "ascensor", "directores_administradores", "otros"] as const;

export const PAYEE_KINDS = ["copropiedad", "proveedor", "tercero"] as const;
export type PayeeKind = (typeof PAYEE_KINDS)[number];

export const CLAIM_DOCUMENT_KINDS = ["reclamacion", "peritaje", "pago"] as const;
export type ClaimDocumentKind = (typeof CLAIM_DOCUMENT_KINDS)[number];

/** Spec §3, cell by cell. Mirrors the API role sets. */
const POLICY_READ: readonly Role[] = ["admin_ph", "director", "accountant", "revisor_fiscal", "presidente_consejo", "consejero", "tesorero_consejo", "secretario_consejo"];
const POLICY_WRITE: readonly Role[] = ["admin_ph", "director"];
const CLAIM_READ: readonly Role[] = ["admin_ph", "director", "presidente_consejo", "consejero", "tesorero_consejo", "secretario_consejo"];
const RISK_READ: readonly Role[] = ["admin_ph", "director", "revisor_fiscal", "presidente_consejo", "consejero", "tesorero_consejo", "secretario_consejo"];

const hasAny = (roles: readonly Role[], allowed: readonly Role[]) => roles.some((r) => allowed.includes(r));

export const canReadPolicies = (roles: readonly Role[]) => hasAny(roles, POLICY_READ);
export const canWriteInsurance = (roles: readonly Role[]) => hasAny(roles, POLICY_WRITE);
export const canReadClaims = (roles: readonly Role[]) => hasAny(roles, CLAIM_READ);
export const canReadRiskMatrix = (roles: readonly Role[]) => hasAny(roles, RISK_READ);

/** D-2 (commission regime) is open: no role sees commissions. The UI shows the block, never a form. */
export const COMMISSIONS_BLOCKED = true as const;

/** Claim transitions (RN-5). `partially_paid` and `paid` only follow a payment: the service refuses them by hand. */
const CLAIM_TRANSITIONS: Record<ClaimStatus, readonly ClaimStatus[]> = {
  reported: ["under_review", "rejected"],
  under_review: ["approved", "rejected"],
  approved: ["partially_paid", "paid"],
  partially_paid: ["partially_paid", "paid"],
  paid: ["closed"],
  rejected: ["closed"],
  closed: [],
};

export function manualClaimTargets(status: ClaimStatus): ClaimStatus[] {
  return CLAIM_TRANSITIONS[status].filter((target) => target !== "partially_paid" && target !== "paid");
}

export function canRecordPayment(status: ClaimStatus): boolean {
  return status === "approved" || status === "partially_paid";
}

export function canChangePayee(paidMinor: number | null): boolean {
  return paidMinor === null || paidMinor === 0;
}

/**
 * COP minor unit is the centavo (jurisdiction_rule `insurance.package`, minorUnitExponent 2): every *_minor amount the API
 * stores is COP x 100. The form takes whole pesos; the API never receives pesos.
 */
export const COP_MINOR_UNITS_PER_PESO = 100;

/** Largest peso amount whose centavo value still fits the API's safe-integer bound. */
const MAX_PESOS = Math.floor(Number.MAX_SAFE_INTEGER / COP_MINOR_UNITS_PER_PESO);

/** Whole pesos typed in the form (es-CO thousands dots and spaces allowed), converted to centavos for the API. */
export function parsePesosToMinor(raw: string, { allowZero = false }: { allowZero?: boolean } = {}): number | null {
  const cleaned = raw.trim().replace(/[.\s]/g, "");
  if (!/^\d{1,15}$/.test(cleaned)) return null;
  const pesos = Number(cleaned);
  if (pesos > MAX_PESOS) return null;
  if (pesos === 0 && !allowZero) return null;
  return pesos * COP_MINOR_UNITS_PER_PESO;
}

/** Form text for a stored amount. Empty when the amount has centavos, so the user retypes it rather than losing them. */
export function minorToPesosInput(minor: number): string {
  return minor % COP_MINOR_UNITS_PER_PESO === 0 ? String(minor / COP_MINOR_UNITS_PER_PESO) : "";
}

export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** Today in the coproperty time zone (America/Bogota, RN-9). Pass `now` in tests. */
export function todayBogota(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Client-side order check; the API repeats it (RN-1). */
export function periodProblem(startDate: string, endDate: string): "invalid_date" | "end_before_start" | null {
  if (!isCalendarDate(startDate) || !isCalendarDate(endDate)) return "invalid_date";
  return endDate < startDate ? "end_before_start" : null;
}

export function policyStateTone(state: PolicyState): "success" | "warning" | "danger" | "neutral" | "info" {
  switch (state) {
    case "vigente":
      return "success";
    case "por_vencer":
      return "warning";
    case "vencida":
      return "danger";
    case "renovada":
      return "info";
    case "cancelada":
      return "neutral";
  }
}

export function claimStatusTone(status: ClaimStatus): "success" | "warning" | "danger" | "neutral" | "info" {
  switch (status) {
    case "reported":
    case "under_review":
      return "info";
    case "approved":
    case "partially_paid":
      return "warning";
    case "paid":
    case "closed":
      return "success";
    case "rejected":
      return "danger";
  }
}

