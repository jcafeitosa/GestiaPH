/**
 * Contract rules for M24 (spec §5 contracts, RN-6). Pure: no I/O, no provider vocabulary.
 *
 * Amounts are integer bigint minor units with a currency code (RN-6). Dates are calendar dates (YYYY-MM-DD).
 * The contract range is inclusive of the start day: ends_on must not be before starts_on (a 422 invalid_input,
 * not "not after"), so a same-day contract is valid (CEO 2026-12-11, revogável; migration 0100, contracts_dates_check).
 */
import { ProveedoresRuleError, parseIsoDate } from "./vendors.ts";

export const CONTRACT_STATUS = {
  VIGENTE: "vigente",
  VENCIDO: "vencido",
  TERMINADO: "terminado",
} as const;
export type ContractStatus = (typeof CONTRACT_STATUS)[keyof typeof CONTRACT_STATUS];

const CURRENCY_CODE = /^[A-Z]{3}$/;
const MAX_SLA_LENGTH = 2000;
const MAX_DOCUMENT_REF_LENGTH = 200;

export interface ContractInput {
  startsOn: string;
  endsOn: string;
  amountMinor: bigint;
  /** Omitted: the country pack's default currency is used. */
  currency?: string | null;
  slaText?: string | null;
  /** Reference to the document in the M16 repository (D-13: a reference, not a foreign key). */
  documentRef?: string | null;
}

export interface ContractPlan {
  startsOn: string;
  endsOn: string;
  amountMinor: bigint;
  currency: string;
  slaText: string | null;
  documentRef: string | null;
  /** A new contract always starts as `vigente`. */
  status: typeof CONTRACT_STATUS.VIGENTE;
}

function trimmedOrNull(value: string | null | undefined, max: number, label: string): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") throw new ProveedoresRuleError("INVALID_INPUT", `${label} must be a string`);
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.length > max) throw new ProveedoresRuleError("INVALID_INPUT", `${label} is longer than ${max} characters`);
  return trimmed;
}

/** Amount rule (RN-6): an integer bigint, zero or more, in minor units. Floats and numeric strings are refused. */
export function assertContractAmount(value: unknown): asserts value is bigint {
  if (typeof value !== "bigint") {
    throw new ProveedoresRuleError("INVALID_INPUT", "amount_minor must be an integer");
  }
  if (value < 0n) {
    throw new ProveedoresRuleError("INVALID_INPUT", "amount_minor must be >= 0");
  }
}

/**
 * Validates a contract before it is stored. `defaultCurrency` comes from the country pack (CO: COP).
 * Throws ProveedoresRuleError with INVALID_INPUT (mapped to 422 invalid_input) for shape problems, for ends_on
 * before starts_on, and for a currency other than the country pack's (contract money is in the pack currency only).
 */
export function planContract(input: ContractInput, defaultCurrency: string): ContractPlan {
  const startMs = parseIsoDate(input.startsOn);
  const endMs = parseIsoDate(input.endsOn);
  if (endMs < startMs) {
    throw new ProveedoresRuleError("INVALID_INPUT", "ends_on must not be before starts_on");
  }
  assertContractAmount(input.amountMinor);
  const currency = input.currency ?? defaultCurrency;
  if (typeof currency !== "string" || !CURRENCY_CODE.test(currency)) {
    throw new ProveedoresRuleError("INVALID_INPUT", "currency must be an ISO 4217 style code");
  }
  if (currency !== defaultCurrency) {
    throw new ProveedoresRuleError("INVALID_INPUT", "currency must be the country pack currency");
  }
  return {
    startsOn: input.startsOn,
    endsOn: input.endsOn,
    amountMinor: input.amountMinor,
    currency,
    slaText: trimmedOrNull(input.slaText, MAX_SLA_LENGTH, "sla_text"),
    documentRef: trimmedOrNull(input.documentRef, MAX_DOCUMENT_REF_LENGTH, "document_ref"),
    status: CONTRACT_STATUS.VIGENTE,
  };
}
