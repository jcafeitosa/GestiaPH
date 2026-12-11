// M24 repository port. Two adapters: DrizzleProveedoresRepository (Postgres, FORCE RLS, migration 0099) and
// MemoryProveedoresRepository (test double with the same rules). Use cases depend only on this file.
//
// Every method is scoped to one coproperty: the adapter runs it under the tenant context of `scope`, so a row of
// another coproperty is not visible and cannot be written (G-TENANT). Money is bigint minor units (RN-6).
import type { VendorStatus } from "./domain/vendors.ts";
import type { ContractStatus } from "./domain/contracts.ts";

export interface TenantScope {
  userId: string;
  copropertyId: string;
  managementCompanyId: string;
}

export interface VendorRecord {
  id: string;
  copropertyId: string;
  countryCode: string;
  taxIdType: string;
  taxId: string;
  name: string;
  category: string;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  status: VendorStatus;
  statusReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ContractRecord {
  id: string;
  copropertyId: string;
  countryCode: string;
  vendorId: string;
  startsOn: string;
  endsOn: string;
  slaText: string | null;
  amountMinor: bigint;
  currency: string;
  documentRef: string | null;
  status: ContractStatus;
  createdAt: string;
}

export interface NewVendorRow {
  countryCode: string;
  taxIdType: string;
  taxId: string;
  name: string;
  category: string;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  idempotencyKey: string;
  idempotencyFingerprint: string;
  createdBy: string;
}

export interface NewContractRow {
  countryCode: string;
  vendorId: string;
  startsOn: string;
  endsOn: string;
  slaText: string | null;
  amountMinor: bigint;
  currency: string;
  documentRef: string | null;
  status: ContractStatus;
  idempotencyKey: string;
  idempotencyFingerprint: string;
  createdBy: string;
}

/** Columns a PATCH may write. Tax identity and idempotency columns are never in this set. */
export interface VendorFieldsPatch {
  name?: string;
  category?: string;
  contactName?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
}

export interface VendorStatusUpdate {
  from: VendorStatus;
  to: VendorStatus;
  reason: string | null;
  actorUserId: string;
  /** Event written with the change. Defaults to vendor.status.changed.v1; an unblock writes vendor.status.unblocked.v1. */
  eventType?: VendorStatusEventType;
  /** Set on an unblock: stored in the event payload so a replay with the same key can be recognised. */
  idempotencyKey?: string;
}

export interface VendorFilter {
  status?: VendorStatus;
  category?: string;
  limit: number;
}

export type InsertFailure = "tax_identity_taken" | "idempotency_key_taken" | "vendor_not_found";

export type InsertOutcome<T> = { ok: true; value: T } | { ok: false; reason: InsertFailure };

export type VendorUpdateOutcome =
  | { ok: true; value: VendorRecord }
  | { ok: false; reason: "not_found" | "stale_status" };

export interface StoredByKey<T> {
  value: T;
  fingerprint: string;
}

export interface ProveedoresRepository {
  /** Country of the coproperty (coproperties.country_code), or null when the coproperty is not visible to the scope. */
  countryCodeOf(scope: TenantScope): Promise<string | null>;
  findVendorByIdempotencyKey(scope: TenantScope, key: string): Promise<StoredByKey<VendorRecord> | null>;
  insertVendor(scope: TenantScope, row: NewVendorRow): Promise<InsertOutcome<VendorRecord>>;
  listVendors(scope: TenantScope, filter: VendorFilter): Promise<VendorRecord[]>;
  getVendor(scope: TenantScope, vendorId: string): Promise<VendorRecord | null>;
  /**
   * Updates the vendor. A status update is conditional: it writes only while the stored status still equals
   * `status.from` (WHERE status = from), and writes the audit event in the same transaction. Returns:
   * - `ok` with the updated row;
   * - `not_found` when the vendor is not visible to the scope (nothing written);
   * - `stale_status` when the stored status is no longer `status.from` (a concurrent change won; nothing written).
   */
  updateVendor(
    scope: TenantScope,
    vendorId: string,
    fields: VendorFieldsPatch,
    status: VendorStatusUpdate | null,
  ): Promise<VendorUpdateOutcome>;
  /**
   * The unblock already applied with this Idempotency-Key on this vendor (its vendor.status.unblocked.v1 event), with
   * the reason it was written with, or null. Used to answer a replay without a second transition.
   */
  findUnblockByIdempotencyKey(
    scope: TenantScope,
    vendorId: string,
    key: string,
  ): Promise<{ reason: string } | null>;
  findContractByIdempotencyKey(scope: TenantScope, key: string): Promise<StoredByKey<ContractRecord> | null>;
  insertContract(scope: TenantScope, row: NewContractRow): Promise<InsertOutcome<ContractRecord>>;
  listContracts(scope: TenantScope, vendorId: string): Promise<ContractRecord[]>;
}

/** Event type written on every status change (RN-9). Stream: `vendor:<vendor id>`. */
export const VENDOR_STATUS_CHANGED_EVENT = "vendor.status.changed.v1";
/** blocked -> active through the unblock route (CEO 2026-12-11). Same stream and path as the status change. */
export const VENDOR_STATUS_UNBLOCKED_EVENT = "vendor.status.unblocked.v1";
export type VendorStatusEventType = typeof VENDOR_STATUS_CHANGED_EVENT | typeof VENDOR_STATUS_UNBLOCKED_EVENT;

export function vendorStreamId(vendorId: string): string {
  return `vendor:${vendorId}`;
}
