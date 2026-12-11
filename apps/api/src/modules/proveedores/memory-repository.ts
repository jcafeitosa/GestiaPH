// In-memory ProveedoresRepository for use-case and handler tests. It enforces the same rules as migration 0099:
// tax identity unique per coproperty, idempotency key unique per coproperty, a contract's vendor in the same
// coproperty, and tenant isolation (a scope sees only its own coproperty). It holds no event store.
import { randomUUID } from "node:crypto";
import type { VendorStatus } from "./domain/vendors.ts";
import type {
  ContractRecord,
  InsertOutcome,
  NewContractRow,
  NewVendorRow,
  ProveedoresRepository,
  StoredByKey,
  TenantScope,
  VendorFieldsPatch,
  VendorFilter,
  VendorRecord,
  VendorStatusUpdate,
  VendorUpdateOutcome,
} from "./repository.ts";

interface Stored<T> {
  value: T;
  idempotencyKey: string;
  fingerprint: string;
}

export class MemoryProveedoresRepository implements ProveedoresRepository {
  private readonly vendors: Stored<VendorRecord>[] = [];
  private readonly contracts: Stored<ContractRecord>[] = [];
  /** Coproperty id to country code. Set with `addCoproperty` before use. */
  private readonly coproperties = new Map<string, string>();
  readonly statusEvents: Array<{
    vendorId: string;
    from: VendorStatus;
    to: VendorStatus;
    reason: string | null;
    actorUserId: string;
    eventType: string;
    idempotencyKey: string | null;
  }> = [];
  private clock = 0;

  addCoproperty(copropertyId: string, countryCode: string): void {
    this.coproperties.set(copropertyId, countryCode);
  }

  private now(): string {
    this.clock += 1;
    return new Date(Date.UTC(2026, 11, 11, 12, 0, this.clock)).toISOString();
  }

  async countryCodeOf(scope: TenantScope): Promise<string | null> {
    return this.coproperties.get(scope.copropertyId) ?? null;
  }

  async findVendorByIdempotencyKey(scope: TenantScope, key: string): Promise<StoredByKey<VendorRecord> | null> {
    const hit = this.vendors.find((s) => s.value.copropertyId === scope.copropertyId && s.idempotencyKey === key);
    return hit ? { value: { ...hit.value }, fingerprint: hit.fingerprint } : null;
  }

  async insertVendor(scope: TenantScope, row: NewVendorRow): Promise<InsertOutcome<VendorRecord>> {
    const sameScope = this.vendors.filter((s) => s.value.copropertyId === scope.copropertyId);
    if (sameScope.some((s) => s.idempotencyKey === row.idempotencyKey)) {
      return { ok: false, reason: "idempotency_key_taken" };
    }
    if (sameScope.some((s) => s.value.taxIdType === row.taxIdType && s.value.taxId === row.taxId)) {
      return { ok: false, reason: "tax_identity_taken" };
    }
    const stamp = this.now();
    const value: VendorRecord = {
      id: randomUUID(),
      copropertyId: scope.copropertyId,
      countryCode: row.countryCode,
      taxIdType: row.taxIdType,
      taxId: row.taxId,
      name: row.name,
      category: row.category,
      contactName: row.contactName,
      contactEmail: row.contactEmail,
      contactPhone: row.contactPhone,
      status: "active",
      statusReason: null,
      createdAt: stamp,
      updatedAt: stamp,
    };
    this.vendors.push({ value, idempotencyKey: row.idempotencyKey, fingerprint: row.idempotencyFingerprint });
    return { ok: true, value: { ...value } };
  }

  async listVendors(scope: TenantScope, filter: VendorFilter): Promise<VendorRecord[]> {
    return this.vendors
      .map((s) => s.value)
      .filter((v) => v.copropertyId === scope.copropertyId)
      .filter((v) => (filter.status ? v.status === filter.status : true))
      .filter((v) => (filter.category ? v.category === filter.category : true))
      .slice(0, filter.limit)
      .map((v) => ({ ...v }));
  }

  async getVendor(scope: TenantScope, vendorId: string): Promise<VendorRecord | null> {
    const hit = this.vendors.find((s) => s.value.id === vendorId && s.value.copropertyId === scope.copropertyId);
    return hit ? { ...hit.value } : null;
  }

  async updateVendor(
    scope: TenantScope,
    vendorId: string,
    fields: VendorFieldsPatch,
    status: VendorStatusUpdate | null,
  ): Promise<VendorUpdateOutcome> {
    const hit = this.vendors.find((s) => s.value.id === vendorId && s.value.copropertyId === scope.copropertyId);
    if (!hit) return { ok: false, reason: "not_found" };
    // Same compare-and-set as the Postgres adapter: the planned `from` must still be the stored status.
    if (status && hit.value.status !== status.from) return { ok: false, reason: "stale_status" };
    const v = hit.value;
    if (fields.name !== undefined) v.name = fields.name;
    if (fields.category !== undefined) v.category = fields.category;
    if (fields.contactName !== undefined) v.contactName = fields.contactName;
    if (fields.contactEmail !== undefined) v.contactEmail = fields.contactEmail;
    if (fields.contactPhone !== undefined) v.contactPhone = fields.contactPhone;
    if (status) {
      v.status = status.to;
      v.statusReason = status.to === "active" ? null : status.reason;
      this.statusEvents.push({
        vendorId,
        from: status.from,
        to: status.to,
        reason: status.reason,
        actorUserId: status.actorUserId,
        eventType: status.eventType ?? "vendor.status.changed.v1",
        idempotencyKey: status.idempotencyKey ?? null,
      });
    }
    v.updatedAt = this.now();
    return { ok: true, value: { ...v } };
  }

  async findUnblockByIdempotencyKey(
    scope: TenantScope,
    vendorId: string,
    key: string,
  ): Promise<{ reason: string } | null> {
    const hit = this.statusEvents.find(
      (e) =>
        e.vendorId === vendorId &&
        e.eventType === "vendor.status.unblocked.v1" &&
        e.idempotencyKey === key &&
        this.vendors.some((s) => s.value.id === vendorId && s.value.copropertyId === scope.copropertyId),
    );
    return hit && hit.reason !== null ? { reason: hit.reason } : null;
  }

  async findContractByIdempotencyKey(scope: TenantScope, key: string): Promise<StoredByKey<ContractRecord> | null> {
    const hit = this.contracts.find((s) => s.value.copropertyId === scope.copropertyId && s.idempotencyKey === key);
    return hit ? { value: { ...hit.value }, fingerprint: hit.fingerprint } : null;
  }

  async insertContract(scope: TenantScope, row: NewContractRow): Promise<InsertOutcome<ContractRecord>> {
    const vendorVisible = this.vendors.some(
      (s) => s.value.id === row.vendorId && s.value.copropertyId === scope.copropertyId,
    );
    if (!vendorVisible) return { ok: false, reason: "vendor_not_found" };
    const sameScope = this.contracts.filter((s) => s.value.copropertyId === scope.copropertyId);
    if (sameScope.some((s) => s.idempotencyKey === row.idempotencyKey)) {
      return { ok: false, reason: "idempotency_key_taken" };
    }
    const value: ContractRecord = {
      id: randomUUID(),
      copropertyId: scope.copropertyId,
      countryCode: row.countryCode,
      vendorId: row.vendorId,
      startsOn: row.startsOn,
      endsOn: row.endsOn,
      slaText: row.slaText,
      amountMinor: row.amountMinor,
      currency: row.currency,
      documentRef: row.documentRef,
      status: row.status,
      createdAt: this.now(),
    };
    this.contracts.push({ value, idempotencyKey: row.idempotencyKey, fingerprint: row.idempotencyFingerprint });
    return { ok: true, value: { ...value } };
  }

  async listContracts(scope: TenantScope, vendorId: string): Promise<ContractRecord[]> {
    return this.contracts
      .map((s) => s.value)
      .filter((c) => c.copropertyId === scope.copropertyId && c.vendorId === vendorId)
      .map((c) => ({ ...c }));
  }
}
