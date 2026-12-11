// M24 Drizzle adapter over migration 0101_m24_vendors_contracts.sql. Every method runs under withTenantContext (role
// gestiaph_app, app.user_id, app.coproperty_id), so FORCE RLS applies to each statement (G-TENANT).
//
// Constraint names are mapped, never message text. A unique or foreign-key failure is raised by PostgreSQL inside the
// transaction of withTenantContext; the error escapes that transaction (which rolls back), so the catch here runs
// outside it and the surrounding request transaction stays usable.
import { and, asc, eq, sql } from "drizzle-orm";
import { isForeignKeyViolation, isUniqueViolation, violatedConstraint } from "../../db/pg-errors.ts";
import { contracts, coproperties, eventStore, vendors } from "../../db/schema.ts";
import { appendEvents, currentStreamVersion } from "../../events/event-store.ts";
import { withTenantContext, type DbTx } from "../../tenant/rls.ts";
import type { ContractStatus } from "./domain/contracts.ts";
import type { VendorStatus } from "./domain/vendors.ts";
import {
  VENDOR_STATUS_CHANGED_EVENT,
  VENDOR_STATUS_UNBLOCKED_EVENT,
  vendorStreamId,
  type ContractRecord,
  type InsertOutcome,
  type NewContractRow,
  type NewVendorRow,
  type ProveedoresRepository,
  type StoredByKey,
  type TenantScope,
  type VendorFieldsPatch,
  type VendorFilter,
  type VendorRecord,
  type VendorStatusUpdate,
  type VendorUpdateOutcome,
} from "./repository.ts";

export const CONSTRAINT = {
  vendorTaxIdentityUnique: "vendors_tax_identity_unique",
  vendorIdempotencyUnique: "vendors_idempotency_unique",
  contractIdempotencyUnique: "contracts_idempotency_unique",
  contractVendorSameCoproperty: "contracts_vendor_same_coproperty_fk",
} as const;

type VendorRow = typeof vendors.$inferSelect;
type ContractRow = typeof contracts.$inferSelect;

function scopeOf(scope: TenantScope) {
  return { userId: scope.userId, copropertyId: scope.copropertyId, managementCompanyId: scope.managementCompanyId };
}

function vendorOf(row: VendorRow): VendorRecord {
  return {
    id: row.id,
    copropertyId: row.copropertyId,
    countryCode: row.countryCode,
    taxIdType: row.taxIdType,
    taxId: row.taxId,
    name: row.name,
    category: row.category,
    contactName: row.contactName,
    contactEmail: row.contactEmail,
    contactPhone: row.contactPhone,
    status: row.status as VendorStatus,
    statusReason: row.statusReason,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function contractOf(row: ContractRow): ContractRecord {
  return {
    id: row.id,
    copropertyId: row.copropertyId,
    countryCode: row.countryCode,
    vendorId: row.vendorId,
    startsOn: row.startsOn,
    endsOn: row.endsOn,
    slaText: row.slaText,
    amountMinor: BigInt(row.amountMinor),
    currency: row.currency,
    documentRef: row.documentRef,
    status: row.status as ContractStatus,
    createdAt: row.createdAt.toISOString(),
  };
}

/** Writes the audit event of a status change in the same transaction as the update (RN-9). */
async function appendStatusEvent(
  tx: DbTx,
  copropertyId: string,
  countryCode: string,
  vendorId: string,
  change: VendorStatusUpdate,
): Promise<void> {
  const streamId = vendorStreamId(vendorId);
  await appendEvents(tx, {
    copropertyId,
    countryCode,
    streamId,
    expectedVersion: await currentStreamVersion(tx, copropertyId, streamId),
    events: [
      {
        type: change.eventType ?? VENDOR_STATUS_CHANGED_EVENT,
        payload: {
          vendor_id: vendorId,
          from: change.from,
          to: change.to,
          reason: change.reason,
          ...(change.idempotencyKey !== undefined ? { idempotency_key: change.idempotencyKey } : {}),
        },
        actorUserId: change.actorUserId,
      },
    ],
  });
}

export class DrizzleProveedoresRepository implements ProveedoresRepository {
  async countryCodeOf(scope: TenantScope): Promise<string | null> {
    return withTenantContext(scopeOf(scope), async (tx) => {
      const rows = await tx
        .select({ countryCode: coproperties.countryCode })
        .from(coproperties)
        .where(eq(coproperties.id, scope.copropertyId))
        .limit(1);
      return rows[0]?.countryCode ?? null;
    });
  }

  async findVendorByIdempotencyKey(scope: TenantScope, key: string): Promise<StoredByKey<VendorRecord> | null> {
    return withTenantContext(scopeOf(scope), async (tx) => {
      const rows = await tx
        .select()
        .from(vendors)
        .where(and(eq(vendors.copropertyId, scope.copropertyId), eq(vendors.idempotencyKey, key)))
        .limit(1);
      const row = rows[0];
      return row ? { value: vendorOf(row), fingerprint: row.idempotencyFingerprint } : null;
    });
  }

  async insertVendor(scope: TenantScope, row: NewVendorRow): Promise<InsertOutcome<VendorRecord>> {
    try {
      const inserted = await withTenantContext(scopeOf(scope), async (tx) => {
        const rows = await tx
          .insert(vendors)
          .values({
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
            idempotencyKey: row.idempotencyKey,
            idempotencyFingerprint: row.idempotencyFingerprint,
            createdBy: row.createdBy,
          })
          .returning();
        if (!rows[0]) throw new Error("insert into vendors returned no row");
        return rows[0];
      });
      return { ok: true, value: vendorOf(inserted) };
    } catch (error) {
      if (isUniqueViolation(error)) {
        const name = violatedConstraint(error);
        if (name === CONSTRAINT.vendorIdempotencyUnique) return { ok: false, reason: "idempotency_key_taken" };
        if (name === CONSTRAINT.vendorTaxIdentityUnique) return { ok: false, reason: "tax_identity_taken" };
      }
      throw error;
    }
  }

  async listVendors(scope: TenantScope, filter: VendorFilter): Promise<VendorRecord[]> {
    return withTenantContext(scopeOf(scope), async (tx) => {
      const conditions = [eq(vendors.copropertyId, scope.copropertyId)];
      if (filter.status) conditions.push(eq(vendors.status, filter.status));
      if (filter.category) conditions.push(eq(vendors.category, filter.category));
      const rows = await tx
        .select()
        .from(vendors)
        .where(and(...conditions))
        .orderBy(asc(vendors.createdAt), asc(vendors.id))
        .limit(filter.limit);
      return rows.map(vendorOf);
    });
  }

  async getVendor(scope: TenantScope, vendorId: string): Promise<VendorRecord | null> {
    return withTenantContext(scopeOf(scope), async (tx) => {
      const rows = await tx
        .select()
        .from(vendors)
        .where(and(eq(vendors.id, vendorId), eq(vendors.copropertyId, scope.copropertyId)))
        .limit(1);
      return rows[0] ? vendorOf(rows[0]) : null;
    });
  }

  async updateVendor(
    scope: TenantScope,
    vendorId: string,
    fields: VendorFieldsPatch,
    status: VendorStatusUpdate | null,
  ): Promise<VendorUpdateOutcome> {
    return withTenantContext(scopeOf(scope), async (tx) => {
      const set: Record<string, unknown> = { updatedAt: sql`now()` };
      if (fields.name !== undefined) set.name = fields.name;
      if (fields.category !== undefined) set.category = fields.category;
      if (fields.contactName !== undefined) set.contactName = fields.contactName;
      if (fields.contactEmail !== undefined) set.contactEmail = fields.contactEmail;
      if (fields.contactPhone !== undefined) set.contactPhone = fields.contactPhone;
      if (status) {
        set.status = status.to;
        set.statusReason = status.to === "active" ? null : status.reason;
      }
      // A status change is a compare-and-set on the status it was planned from: under READ COMMITTED a concurrent
      // writer that already moved the row makes this UPDATE match nothing, so no event is written for it.
      const conditions = [eq(vendors.id, vendorId), eq(vendors.copropertyId, scope.copropertyId)];
      if (status) conditions.push(eq(vendors.status, status.from));
      const rows = await tx.update(vendors).set(set).where(and(...conditions)).returning();
      const row = rows[0];
      if (!row) {
        // Nothing written. The use case re-reads to tell a missing vendor (404) from a stale status (409).
        return { ok: false, reason: status ? "stale_status" : "not_found" };
      }
      if (status) await appendStatusEvent(tx, scope.copropertyId, row.countryCode, vendorId, status);
      return { ok: true, value: vendorOf(row) };
    });
  }

  async findUnblockByIdempotencyKey(
    scope: TenantScope,
    vendorId: string,
    key: string,
  ): Promise<{ reason: string } | null> {
    return withTenantContext(scopeOf(scope), async (tx) => {
      const rows = await tx
        .select({ payload: eventStore.payload })
        .from(eventStore)
        .where(
          and(
            eq(eventStore.copropertyId, scope.copropertyId),
            eq(eventStore.streamId, vendorStreamId(vendorId)),
            eq(eventStore.type, VENDOR_STATUS_UNBLOCKED_EVENT),
            sql`${eventStore.payload}->>'idempotency_key' = ${key}`,
          ),
        )
        .limit(1);
      const payload = rows[0]?.payload as { reason?: unknown } | undefined;
      return typeof payload?.reason === "string" ? { reason: payload.reason } : null;
    });
  }

  async findContractByIdempotencyKey(scope: TenantScope, key: string): Promise<StoredByKey<ContractRecord> | null> {
    return withTenantContext(scopeOf(scope), async (tx) => {
      const rows = await tx
        .select()
        .from(contracts)
        .where(and(eq(contracts.copropertyId, scope.copropertyId), eq(contracts.idempotencyKey, key)))
        .limit(1);
      const row = rows[0];
      return row ? { value: contractOf(row), fingerprint: row.idempotencyFingerprint } : null;
    });
  }

  async insertContract(scope: TenantScope, row: NewContractRow): Promise<InsertOutcome<ContractRecord>> {
    try {
      const inserted = await withTenantContext(scopeOf(scope), async (tx) => {
        const rows = await tx
          .insert(contracts)
          .values({
            copropertyId: scope.copropertyId,
            countryCode: row.countryCode,
            vendorId: row.vendorId,
            startsOn: row.startsOn,
            endsOn: row.endsOn,
            slaText: row.slaText,
            amountMinor: Number(row.amountMinor),
            currency: row.currency,
            documentRef: row.documentRef,
            status: row.status,
            idempotencyKey: row.idempotencyKey,
            idempotencyFingerprint: row.idempotencyFingerprint,
            createdBy: row.createdBy,
          })
          .returning();
        if (!rows[0]) throw new Error("insert into contracts returned no row");
        return rows[0];
      });
      return { ok: true, value: contractOf(inserted) };
    } catch (error) {
      if (isUniqueViolation(error) && violatedConstraint(error) === CONSTRAINT.contractIdempotencyUnique) {
        return { ok: false, reason: "idempotency_key_taken" };
      }
      if (isForeignKeyViolation(error) && violatedConstraint(error) === CONSTRAINT.contractVendorSameCoproperty) {
        return { ok: false, reason: "vendor_not_found" };
      }
      throw error;
    }
  }

  async listContracts(scope: TenantScope, vendorId: string): Promise<ContractRecord[]> {
    return withTenantContext(scopeOf(scope), async (tx) => {
      const rows = await tx
        .select()
        .from(contracts)
        .where(and(eq(contracts.vendorId, vendorId), eq(contracts.copropertyId, scope.copropertyId)))
        .orderBy(asc(contracts.startsOn), asc(contracts.id));
      return rows.map(contractOf);
    });
  }
}
