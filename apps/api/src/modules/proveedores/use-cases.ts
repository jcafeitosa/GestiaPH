// M24 use cases (slice 1: vendors and contracts). Roles per docs/specs/modulos/M24-proveedores.md §3; rules from domain/.
// Each use case returns a Result with a stable snake_case code; the HTTP layer maps code to status (handlers.ts).
import { createHash } from "node:crypto";
import { countryPackFor } from "./domain/country-pack.ts";
import { planContract, type ContractInput } from "./domain/contracts.ts";
import { planVendorCreate, planVendorPatch, type VendorCreateInput, type VendorPatchInput } from "./domain/vendor-input.ts";
import { ProveedoresRuleError } from "./domain/vendors.ts";
import {
  type ContractRecord,
  type ProveedoresRepository,
  type TenantScope,
  type VendorFilter,
  type VendorRecord,
} from "./repository.ts";

/** Roles that read vendors and contracts (spec §3 matrix, V cells). */
export const READ_ROLES: readonly string[] = [
  "admin_ph",
  "director",
  "accountant",
  "presidente_consejo",
  "consejero",
  "tesorero_consejo",
  "secretario_consejo",
  "revisor_fiscal",
];
/** Create and edit vendors, suspend or block them (spec §3: admin_ph C, E, V, S). */
export const VENDOR_WRITE_ROLES: readonly string[] = ["admin_ph"];
/** Create contracts (spec §3: admin_ph and director C). */
export const CONTRACT_WRITE_ROLES: readonly string[] = ["admin_ph", "director"];

export type ProveedoresCode =
  | "coproperty_not_found"
  | "country_pack_not_found"
  | "vendor_not_found"
  | "invalid_input"
  | "tax_id_type_not_allowed"
  | "tax_identity_taken"
  | "status_reason_required"
  | "invalid_status_transition"
  | "idempotency_key_reused"
  | "tax_id_immutable";

export type Result<T> = { ok: true; value: T } | { ok: false; code: ProveedoresCode };

const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = (code: ProveedoresCode): { ok: false; code: ProveedoresCode } => ({ ok: false, code });

/** Maps a domain rule error to the stable code. Unknown codes fall back to invalid_input. */
export function codeOfRuleError(error: unknown): ProveedoresCode {
  if (!(error instanceof ProveedoresRuleError)) throw error;
  switch (error.code) {
    case "TAX_ID_TYPE_NOT_ALLOWED":
      return "tax_id_type_not_allowed";
    case "REASON_REQUIRED":
      return "status_reason_required";
    case "INVALID_TRANSITION":
      return "invalid_status_transition";
    default:
      return "invalid_input";
  }
}

/** Runs a planner and converts a ProveedoresRuleError to a Result. Any other error is a bug and is rethrown. */
function attempt<T>(plan: () => T): Result<T> {
  try {
    return ok(plan());
  } catch (error) {
    if (error instanceof ProveedoresRuleError) return fail(codeOfRuleError(error));
    throw error;
  }
}

/** Stable JSON fingerprint of a planned input. Bigints are written as decimal strings. */
export function fingerprintOf(value: unknown): string {
  const canonical = JSON.stringify(value, (_key, v) => (typeof v === "bigint" ? `${v.toString()}n` : v), 0);
  const sorted = JSON.stringify(sortKeys(JSON.parse(canonical)));
  return createHash("sha256").update(sorted).digest("hex");
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value as Record<string, unknown>)
        .sort()
        .map((k) => [k, sortKeys((value as Record<string, unknown>)[k])]),
    );
  }
  return value;
}

export interface CreateVendorCommand extends VendorCreateInput {
  idempotencyKey: string;
}

export interface CreateVendorOutcome {
  vendor: VendorRecord;
  /** false when the Idempotency-Key replayed an earlier identical request. */
  created: boolean;
}

export async function createVendor(
  repo: ProveedoresRepository,
  scope: TenantScope,
  command: CreateVendorCommand,
): Promise<Result<CreateVendorOutcome>> {
  const country = await repo.countryCodeOf(scope);
  if (country === null) return fail("coproperty_not_found");
  const pack = countryPackFor(country);
  if (!pack) return fail("country_pack_not_found");

  const planned = attempt(() => planVendorCreate(command, pack.taxIdTypes));
  if (!planned.ok) return planned;
  const plan = planned.value;
  const fingerprint = fingerprintOf({ kind: "vendor", ...plan });

  const replay = await repo.findVendorByIdempotencyKey(scope, command.idempotencyKey);
  if (replay) {
    if (replay.fingerprint !== fingerprint) return fail("idempotency_key_reused");
    return ok({ vendor: replay.value, created: false });
  }

  const inserted = await repo.insertVendor(scope, {
    countryCode: country,
    taxIdType: plan.taxIdType,
    taxId: plan.taxId,
    name: plan.name,
    category: plan.category,
    contactName: plan.contactName,
    contactEmail: plan.contactEmail,
    contactPhone: plan.contactPhone,
    idempotencyKey: command.idempotencyKey,
    idempotencyFingerprint: fingerprint,
    createdBy: scope.userId,
  });
  if (!inserted.ok) {
    // A concurrent request with the same key won the race: answer as a replay only when it is identical.
    if (inserted.reason === "idempotency_key_taken") return fail("idempotency_key_reused");
    if (inserted.reason === "tax_identity_taken") return fail("tax_identity_taken");
    return fail("vendor_not_found");
  }
  return ok({ vendor: inserted.value, created: true });
}

export async function listVendors(
  repo: ProveedoresRepository,
  scope: TenantScope,
  filter: VendorFilter,
): Promise<VendorRecord[]> {
  return repo.listVendors(scope, filter);
}

export async function getVendor(
  repo: ProveedoresRepository,
  scope: TenantScope,
  vendorId: string,
): Promise<Result<VendorRecord>> {
  const vendor = await repo.getVendor(scope, vendorId);
  return vendor ? ok(vendor) : fail("vendor_not_found");
}

export async function patchVendor(
  repo: ProveedoresRepository,
  scope: TenantScope,
  vendorId: string,
  patch: VendorPatchInput,
): Promise<Result<VendorRecord>> {
  const current = await repo.getVendor(scope, vendorId);
  if (!current) return fail("vendor_not_found");
  const planned = attempt(() => planVendorPatch(current, patch));
  if (!planned.ok) return planned;
  const plan = planned.value;
  const updated = await repo.updateVendor(
    scope,
    vendorId,
    plan.fields,
    plan.statusChange
      ? {
          from: plan.previousStatus,
          to: plan.statusChange.status,
          reason: plan.statusChange.reason,
          actorUserId: scope.userId,
        }
      : null,
  );
  return updated ? ok(updated) : fail("vendor_not_found");
}

export interface CreateContractCommand extends ContractInput {
  idempotencyKey: string;
}

export async function createContract(
  repo: ProveedoresRepository,
  scope: TenantScope,
  vendorId: string,
  command: CreateContractCommand,
): Promise<Result<{ contract: ContractRecord; created: boolean }>> {
  const country = await repo.countryCodeOf(scope);
  if (country === null) return fail("coproperty_not_found");
  const pack = countryPackFor(country);
  if (!pack) return fail("country_pack_not_found");

  const planned = attempt(() => planContract(command, pack.currency));
  if (!planned.ok) return planned;
  const plan = planned.value;
  const fingerprint = fingerprintOf({ kind: "contract", vendorId, ...plan });

  const replay = await repo.findContractByIdempotencyKey(scope, command.idempotencyKey);
  if (replay) {
    if (replay.fingerprint !== fingerprint) return fail("idempotency_key_reused");
    return ok({ contract: replay.value, created: false });
  }

  const vendor = await repo.getVendor(scope, vendorId);
  if (!vendor) return fail("vendor_not_found");

  const inserted = await repo.insertContract(scope, {
    countryCode: country,
    vendorId,
    startsOn: plan.startsOn,
    endsOn: plan.endsOn,
    slaText: plan.slaText,
    amountMinor: plan.amountMinor,
    currency: plan.currency,
    documentRef: plan.documentRef,
    status: plan.status,
    idempotencyKey: command.idempotencyKey,
    idempotencyFingerprint: fingerprint,
    createdBy: scope.userId,
  });
  if (!inserted.ok) {
    if (inserted.reason === "idempotency_key_taken") return fail("idempotency_key_reused");
    return fail("vendor_not_found");
  }
  return ok({ contract: inserted.value, created: true });
}

export async function listContracts(
  repo: ProveedoresRepository,
  scope: TenantScope,
  vendorId: string,
): Promise<Result<ContractRecord[]>> {
  const vendor = await repo.getVendor(scope, vendorId);
  if (!vendor) return fail("vendor_not_found");
  return ok(await repo.listContracts(scope, vendorId));
}
