// Pure rules of M26 seguros y riesgos (docs/specs/modulos/M26-seguros.md §3, §4, §6). No I/O: the same functions run in
// handlers, the service, the daily job and the tests. Country data (policy kinds, time zone, currency) is passed in from the
// `insurance.package` jurisdiction rule; nothing here names a country.
import { COUNCIL_SHELL_ROLES, Role } from "../../auth/roles.ts";
import {
  INSURANCE_ALERT_THRESHOLDS,
  INSURANCE_CLAIM_DOCUMENT_KINDS,
  INSURANCE_CLAIM_STATUSES,
  INSURANCE_PAYEE_KINDS,
  type InsuranceClaimStatus,
  type InsurancePolicyStatus,
} from "../../db/schema.ts";

export { INSURANCE_ALERT_THRESHOLDS, INSURANCE_CLAIM_DOCUMENT_KINDS, INSURANCE_CLAIM_STATUSES, INSURANCE_PAYEE_KINDS };
export type { InsuranceClaimStatus, InsurancePolicyStatus };

/** RN-2 / RN-9: the window in which a policy is `por_vencer`. Same value as the largest alert threshold. */
export const RENEWAL_WINDOW_DAYS = 90;

/** RN-8: amounts are integers of minor units that fit a JavaScript safe integer (the column is bigint). */
export const MAX_MINOR_UNITS = Number.MAX_SAFE_INTEGER;

/** Largest exponent a country pack may declare (ISO 4217 currencies use 0 to 3 decimal places). */
export const MAX_MINOR_UNIT_EXPONENT = 4;

/**
 * The pack's `minorUnitExponent` (jurisdiction_rule `insurance.package`): decimal places of the currency. COP is 2, so
 * one peso is 100 minor units (centavos) and every *_minor column stores COP x 100. Anything else is not a usable pack.
 */
export function parseMinorUnitExponent(raw: unknown): number | null {
  if (typeof raw !== "number" || !Number.isInteger(raw)) return null;
  if (raw < 0 || raw > MAX_MINOR_UNIT_EXPONENT) return null;
  return raw;
}

/** Scale of the risk matrix: [DECIDIDO-CEO 2026-12-10, revogável] (spec §5 gives no source). */
export const RISK_SCALE_MIN = 1;
export const RISK_SCALE_MAX = 5;

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

// ---- role matrix (§3) ---------------------------------------------------------------------------------------------------------

/** Spec §3: policies and expiry dates are visible to admin, director, accountant, the council and the fiscal reviewer. */
const POLICY_READ_ROLES: readonly string[] = [
  Role.ADMIN_PH,
  Role.DIRECTOR,
  Role.ACCOUNTANT,
  Role.REVISOR_FISCAL,
  ...COUNCIL_SHELL_ROLES,
];
/** Spec §3: create and edit policies, open claims, edit the risk matrix. Residents and the council never write here. */
const WRITE_ROLES: readonly string[] = [Role.ADMIN_PH, Role.DIRECTOR];
/** Spec §3 `siniestros`: admin, director and the council. The accountant and the fiscal reviewer do not read claims. */
const CLAIM_READ_ROLES: readonly string[] = [Role.ADMIN_PH, Role.DIRECTOR, ...COUNCIL_SHELL_ROLES];
/** Spec §3 `matriz de riesgos: ver`: admin, director, council and fiscal reviewer (D-7: residents excluded). */
const RISK_READ_ROLES: readonly string[] = [Role.ADMIN_PH, Role.DIRECTOR, Role.REVISOR_FISCAL, ...COUNCIL_SHELL_ROLES];

export function canReadPolicies(roles: readonly string[]): boolean {
  return roles.some((r) => POLICY_READ_ROLES.includes(r));
}

export function canWriteInsurance(roles: readonly string[]): boolean {
  return roles.some((r) => WRITE_ROLES.includes(r));
}

export function canReadClaims(roles: readonly string[]): boolean {
  return roles.some((r) => CLAIM_READ_ROLES.includes(r));
}

export function canReadRiskMatrix(roles: readonly string[]): boolean {
  return roles.some((r) => RISK_READ_ROLES.includes(r));
}

/**
 * Commission visibility (RN-7, spec §3): blocked until D-2. Always false, so no route returns commission data and the
 * commission route answers 409 commission_blocked. Opening D-2 means changing this function and nothing else.
 */
export function canSeeCommissions(_roles: readonly string[]): boolean {
  return false;
}

/** True when the roles hold no insurance capability at all (residents, porteria, staff). The route still decides per cell. */
export function hasNoInsuranceAccess(roles: readonly string[]): boolean {
  return !canReadPolicies(roles) && !canReadClaims(roles) && !canReadRiskMatrix(roles);
}

// ---- dates and expiry (RN-2, RN-9) ---------------------------------------------------------------------------------------------

/** A real calendar date in YYYY-MM-DD form (2026-02-30 is rejected). */
export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_DATE_RE.test(value)) return false;
  const [y = 0, m = 0, d = 0] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** The calendar date of `instant` in `timeZone` (from the country pack). Calendar dates, not instants, drive every alert. */
export function localDate(instant: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(instant);
  const pick = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${pick("year")}-${pick("month")}-${pick("day")}`;
}

/** Whole days from `from` to `to` (both YYYY-MM-DD). Negative when `to` is earlier. Exact: no time of day involved. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

export type PolicyStateInput = { status: InsurancePolicyStatus; endDate: string };

/**
 * RN-9 state as read by the API. The stored status holds only what a person or a renewal decided (vigente, renovada,
 * cancelada); the time-dependent states are computed from end_date and the local date, so they never go stale between job runs.
 */
export function policyState(policy: PolicyStateInput, today: string): "vigente" | "por_vencer" | "vencida" | "renovada" | "cancelada" {
  if (policy.status === "cancelada") return "cancelada";
  if (policy.status === "renovada") return "renovada";
  const left = daysBetween(today, policy.endDate);
  if (left < 0) return "vencida";
  if (left <= RENEWAL_WINDOW_DAYS) return "por_vencer";
  return "vigente";
}

/**
 * RN-2: the threshold whose alert is due today. Alerts fire on the exact day end_date - 90, - 60, - 30. A policy registered
 * inside a window (or a job that missed a day) gets the smallest threshold still ahead, once; larger thresholds it has
 * passed are not emitted afterwards. Null outside the window and after end_date.
 */
export function dueAlertThreshold(daysLeft: number): (typeof INSURANCE_ALERT_THRESHOLDS)[number] | null {
  if (daysLeft < 0) return null;
  for (const threshold of [...INSURANCE_ALERT_THRESHOLDS].sort((a, b) => a - b)) {
    if (daysLeft <= threshold) return threshold;
  }
  return null;
}

/** Coverage test for RN-4: the policy covers the date when it is in force and not cancelled before it. Not a coverage opinion. */
export function policyCoversDate(
  policy: { startDate: string; endDate: string; cancelledOn: string | null },
  occurredOn: string,
): boolean {
  if (occurredOn < policy.startDate || occurredOn > policy.endDate) return false;
  if (policy.cancelledOn !== null && occurredOn >= policy.cancelledOn) return false;
  return true;
}

// ---- claim state machine ----------------------------------------------------------------------------------------------------------

/** Insurer-reported claim states. Transitions are [DECIDIDO-CEO 2026-12-10, revogável]: the spec proposes the field but no states. */
const CLAIM_TRANSITIONS: Record<InsuranceClaimStatus, readonly InsuranceClaimStatus[]> = {
  reported: ["under_review", "rejected"],
  under_review: ["approved", "rejected"],
  approved: ["partially_paid", "paid"],
  partially_paid: ["partially_paid", "paid"],
  paid: ["closed"],
  rejected: ["closed"],
  closed: [],
};

/** True when a claim may move from `from` to `to` by a status change. Money moves only through the payment ledger. */
export function canMoveClaim(from: InsuranceClaimStatus, to: InsuranceClaimStatus): boolean {
  return CLAIM_TRANSITIONS[from].includes(to);
}

/** `partially_paid` and the payment-driven `paid` come from the payment ledger only (POST .../payments). */
export function isManualClaimTarget(to: InsuranceClaimStatus): boolean {
  return to !== "partially_paid";
}

/** Status after a payment: `approved` or `partially_paid` only; `paid` exactly when the cumulative amount equals the claim. */
export function statusAfterPayment(
  current: InsuranceClaimStatus,
  amountClaimed: number,
  cumulativePaid: number,
): InsuranceClaimStatus | null {
  if (current !== "approved" && current !== "partially_paid") return null;
  if (cumulativePaid <= 0 || cumulativePaid > amountClaimed) return null;
  return cumulativePaid === amountClaimed ? "paid" : "partially_paid";
}

// ---- input validation (RN-1, RN-8) ----------------------------------------------------------------------------------------------------

export type InputIssue = { field: string; reason: string };
type Parsed<T> = { ok: true; value: T } | { ok: false; issue: InputIssue };

const fail = (field: string, reason: string): { ok: false; issue: InputIssue } => ({ ok: false, issue: { field, reason } });

function text(body: Record<string, unknown>, field: string, min: number, max: number, optional = false): Parsed<string | null> {
  const raw = body[field];
  if (raw === undefined || raw === null) return optional ? { ok: true, value: null } : fail(field, "required");
  if (typeof raw !== "string") return fail(field, "must_be_string");
  const value = raw.trim();
  if (value.length === 0) return optional ? { ok: true, value: null } : fail(field, "required");
  if (value.length < min || value.length > max) return fail(field, "length");
  return { ok: true, value };
}

function minorUnits(body: Record<string, unknown>, field: string, allowZero: boolean): Parsed<number> {
  const raw = body[field];
  if (raw === undefined || raw === null) return fail(field, "required");
  if (typeof raw !== "number" || !Number.isSafeInteger(raw)) return fail(field, "must_be_integer");
  if (raw < (allowZero ? 0 : 1) || raw > MAX_MINOR_UNITS) return fail(field, "out_of_range");
  return { ok: true, value: raw };
}

function date(body: Record<string, unknown>, field: string): Parsed<string> {
  const raw = body[field];
  if (raw === undefined || raw === null) return fail(field, "required");
  if (!isCalendarDate(raw)) return fail(field, "invalid_date");
  return { ok: true, value: raw };
}

function oneOf<T extends string>(value: unknown, field: string, allowed: readonly T[], optional = false): Parsed<T | null> {
  if (value === undefined || value === null) return optional ? { ok: true, value: null } : fail(field, "required");
  if (typeof value !== "string" || !(allowed as readonly string[]).includes(value)) return fail(field, "not_allowed");
  return { ok: true, value: value as T };
}

function uuid(body: Record<string, unknown>, field: string, optional = false): Parsed<string | null> {
  const raw = body[field];
  if (raw === undefined || raw === null) return optional ? { ok: true, value: null } : fail(field, "required");
  if (typeof raw !== "string" || !UUID_RE.test(raw)) return fail(field, "must_be_uuid");
  return { ok: true, value: raw.toLowerCase() };
}

export type PolicyInput = {
  insurerName: string;
  policyNumber: string;
  policyKind: string;
  coverageSummary: string | null;
  startDate: string;
  endDate: string;
  premiumMinor: number;
  deductibleMinor: number;
};

/**
 * RN-1: every required field, `end_date >= start_date`, non-negative integer amounts. The kind must be on the pack list
 * (`allowedKinds`), which the caller reads from the country package. Coverage summary is stored as the administration wrote it;
 * it is not interpreted (RN-6, D-8).
 */
export function parsePolicyInput(body: Record<string, unknown>, allowedKinds: readonly string[]): Parsed<PolicyInput> {
  const insurer = text(body, "insurer_name", 1, 200);
  if (!insurer.ok) return insurer;
  const number = text(body, "policy_number", 1, 60);
  if (!number.ok) return number;
  const kind = oneOf(body.policy_kind, "policy_kind", allowedKinds);
  if (!kind.ok) return kind;
  const summary = text(body, "coverage_summary", 1, 1000, true);
  if (!summary.ok) return summary;
  const start = date(body, "start_date");
  if (!start.ok) return start;
  const end = date(body, "end_date");
  if (!end.ok) return end;
  if (end.value < start.value) return fail("end_date", "end_before_start");
  const premium = minorUnits(body, "premium_minor", true);
  if (!premium.ok) return premium;
  const deductible = minorUnits(body, "deductible_minor", true);
  if (!deductible.ok) return deductible;
  return {
    ok: true,
    value: {
      insurerName: insurer.value!,
      policyNumber: number.value!,
      policyKind: kind.value!,
      coverageSummary: summary.value,
      startDate: start.value,
      endDate: end.value,
      premiumMinor: premium.value,
      deductibleMinor: deductible.value,
    },
  };
}

/** Renewal: the same policy fields, the new end must be after the previous one, and the council approval (D-3) is required. */
export function parseRenewalInput(
  body: Record<string, unknown>,
  allowedKinds: readonly string[],
  previousEndDate: string,
): Parsed<PolicyInput & { councilApprovalId: string }> {
  const policy = parsePolicyInput(body, allowedKinds);
  if (!policy.ok) return policy;
  if (policy.value.endDate <= previousEndDate) return fail("end_date", "not_after_previous");
  const approval = text(body, "council_approval_id", 1, 64);
  if (!approval.ok) return approval;
  return { ok: true, value: { ...policy.value, councilApprovalId: approval.value! } };
}

export function parseCancelInput(body: Record<string, unknown>): Parsed<{ councilApprovalId: string }> {
  const approval = text(body, "council_approval_id", 1, 64);
  if (!approval.ok) return approval;
  return { ok: true, value: { councilApprovalId: approval.value! } };
}

export type ClaimInput = {
  policyId: string;
  incidentId: string | null;
  assetId: string | null;
  insurerClaimNumber: string | null;
  occurredOn: string;
  description: string;
  amountClaimedMinor: number;
};

/** RN-4 needs only the shape here; the coverage check against the policy happens in the service. `occurred_on` cannot be after `today`. */
export function parseClaimInput(body: Record<string, unknown>, today: string): Parsed<ClaimInput> {
  const policy = uuid(body, "policy_id");
  if (!policy.ok) return policy;
  const incident = text(body, "incident_id", 1, 40, true);
  if (!incident.ok) return incident;
  const asset = uuid(body, "asset_id", true);
  if (!asset.ok) return asset;
  const number = text(body, "insurer_claim_number", 1, 60, true);
  if (!number.ok) return number;
  const occurred = date(body, "occurred_on");
  if (!occurred.ok) return occurred;
  if (occurred.value > today) return fail("occurred_on", "future_date");
  const description = text(body, "description", 1, 2000);
  if (!description.ok) return description;
  const amount = minorUnits(body, "amount_claimed_minor", false);
  if (!amount.ok) return amount;
  return {
    ok: true,
    value: {
      policyId: policy.value!,
      incidentId: incident.value,
      assetId: asset.value,
      insurerClaimNumber: number.value,
      occurredOn: occurred.value,
      description: description.value!,
      amountClaimedMinor: amount.value,
    },
  };
}

export function parseClaimStatusInput(body: Record<string, unknown>): Parsed<{ insurerStatus: InsuranceClaimStatus; insurerClaimNumber: string | null | undefined }> {
  const status = oneOf(body.insurer_status, "insurer_status", INSURANCE_CLAIM_STATUSES);
  if (!status.ok) return status;
  const number = body.insurer_claim_number === undefined ? undefined : text(body, "insurer_claim_number", 1, 60, true);
  if (number && !number.ok) return number;
  return { ok: true, value: { insurerStatus: status.value!, insurerClaimNumber: number ? number.value : undefined } };
}

export function parsePaymentInput(body: Record<string, unknown>): Parsed<{ amountMinor: number }> {
  const amount = minorUnits(body, "amount_minor", false);
  if (!amount.ok) return amount;
  return { ok: true, value: { amountMinor: amount.value } };
}

export function parsePayeeInput(body: Record<string, unknown>): Parsed<{ payeeKind: string; payeeRef: string | null }> {
  const kind = oneOf(body.payee_kind, "payee_kind", INSURANCE_PAYEE_KINDS);
  if (!kind.ok) return kind;
  const ref = text(body, "payee_ref", 1, 64, true);
  if (!ref.ok) return ref;
  return { ok: true, value: { payeeKind: kind.value!, payeeRef: ref.value } };
}

export function parseClaimDocumentInput(body: Record<string, unknown>): Parsed<{ documentAssetId: string; kind: string }> {
  const doc = uuid(body, "document_asset_id");
  if (!doc.ok) return doc;
  const kind = oneOf(body.kind, "kind", INSURANCE_CLAIM_DOCUMENT_KINDS);
  if (!kind.ok) return kind;
  return { ok: true, value: { documentAssetId: doc.value!, kind: kind.value! } };
}

export function parseAssetLinkInput(body: Record<string, unknown>): Parsed<{ assetId: string }> {
  const asset = uuid(body, "asset_id");
  if (!asset.ok) return asset;
  return { ok: true, value: { assetId: asset.value! } };
}

export type RiskInput = {
  area: string;
  riskDescription: string;
  probability: number;
  impact: number;
  mitigationPlan: string;
  reviewDueOn: string;
  ownerUserId: string;
};

export function parseRiskInput(body: Record<string, unknown>): Parsed<RiskInput & { score: number }> {
  const area = text(body, "area", 1, 60);
  if (!area.ok) return area;
  const description = text(body, "risk_description", 1, 500);
  if (!description.ok) return description;
  const probability = scale(body, "probability");
  if (!probability.ok) return probability;
  const impact = scale(body, "impact");
  if (!impact.ok) return impact;
  const mitigation = text(body, "mitigation_plan", 1, 1000);
  if (!mitigation.ok) return mitigation;
  const review = date(body, "review_due_on");
  if (!review.ok) return review;
  const owner = text(body, "owner_user_id", 1, 64);
  if (!owner.ok) return owner;
  return {
    ok: true,
    value: {
      area: area.value!,
      riskDescription: description.value!,
      probability: probability.value,
      impact: impact.value,
      score: riskScore(probability.value, impact.value),
      mitigationPlan: mitigation.value!,
      reviewDueOn: review.value,
      ownerUserId: owner.value!,
    },
  };
}

function scale(body: Record<string, unknown>, field: string): Parsed<number> {
  const raw = body[field];
  if (typeof raw !== "number" || !Number.isInteger(raw)) return fail(field, "must_be_integer");
  if (raw < RISK_SCALE_MIN || raw > RISK_SCALE_MAX) return fail(field, "out_of_scale");
  return { ok: true, value: raw };
}

/** Probability x impact, stored at write time (spec §6: no score computed on read). */
export function riskScore(probability: number, impact: number): number {
  return probability * impact;
}

// ---- cursor paging (spec §6, performance) ------------------------------------------------------------------------------------------

/** Opaque cursor over a two-column key. The key parts are validated on decode, so a forged cursor answers 400, not a SQL error. */
export function encodeCursor(parts: readonly string[]): string {
  return Buffer.from(parts.join("|"), "utf8").toString("base64url");
}

export function isUuidText(value: string): boolean {
  return UUID_RE.test(value);
}

/** Decodes a cursor whose parts each pass their predicate (a real calendar date, a uuid). Null when anything is off. */
export function decodeCursor(raw: string, shape: readonly ((value: string) => boolean)[]): string[] | null {
  if (raw.length === 0 || raw.length > 300) return null;
  const parts = Buffer.from(raw, "base64url").toString("utf8").split("|");
  if (parts.length !== shape.length) return null;
  return parts.every((p, i) => shape[i]!(p)) ? parts : null;
}

/** Cursor key of a policy, claim or risk item list: (date, id). */
export const CURSOR_DATE_ID = [isCalendarDate, isUuidText] as const;

/** Request fingerprint input: the JSON body with keys sorted, so the same content hashes the same whatever the key order. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${canonicalJson((value as Record<string, unknown>)[k])}`);
    return `{${entries.join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

/** Maps an input issue to the 400 validation_failed body (field and reason only, never the value). */
export function issueField(issue: InputIssue): { field: string; reason: string } {
  return { field: issue.field, reason: issue.reason };
}
