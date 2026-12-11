// M24 repository port. Two adapters: DrizzleProveedoresRepository (Postgres, FORCE RLS, migration 0097) and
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
}

export interface VendorFilter {
  status?: VendorStatus;
  category?: string;
  limit: number;
}

export type InsertFailure = "tax_identity_taken" | "idempotency_key_taken" | "vendor_not_found";

export type InsertOutcome<T> = { ok: true; value: T } | { ok: false; reason: InsertFailure };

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
  /** Returns the updated row, or null when the vendor is not visible. A status update also writes the audit event. */
  updateVendor(
    scope: TenantScope,
    vendorId: string,
    fields: VendorFieldsPatch,
    status: VendorStatusUpdate | null,
  ): Promise<VendorRecord | null>;
  findContractByIdempotencyKey(scope: TenantScope, key: string): Promise<StoredByKey<ContractRecord> | null>;
  insertContract(scope: TenantScope, row: NewContractRow): Promise<InsertOutcome<ContractRecord>>;
  listContracts(scope: TenantScope, vendorId: string): Promise<ContractRecord[]>;
}

/** Event type written on every status change (RN-9). Stream: `vendor:<vendor id>`. */
export const VENDOR_STATUS_CHANGED_EVENT = "vendor.status.changed.v1";

export function vendorStreamId(vendorId: string): string {
  return `vendor:${vendorId}`;
}
