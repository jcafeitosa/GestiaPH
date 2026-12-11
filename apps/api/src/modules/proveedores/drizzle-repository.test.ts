// M24 Drizzle adapter against Postgres (migration 0097). Needs TEST_DATABASE_URL; skipped without it.
// Covers the adapter's uniqueness and idempotency mapping, the status audit event (RN-9), the database CHECKs behind
// the domain rules, and the grants that keep the runtime role off tax identity and off DELETE.
import { beforeAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { contracts, eventStore, user, vendors } from "../../db/schema.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../../tenant/owner-write.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import { DrizzleProveedoresRepository } from "./drizzle-repository.ts";
import type { NewVendorRow, TenantScope } from "./repository.ts";
import { VENDOR_STATUS_CHANGED_EVENT, vendorStreamId } from "./repository.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

/** Drizzle wraps driver errors: the constraint name and SQLSTATE text sit on the cause. */
async function expectDbError(promise: Promise<unknown>, pattern: RegExp): Promise<void> {
  try {
    await promise;
  } catch (error) {
    const text = `${(error as Error).message} ${String((error as { cause?: unknown }).cause ?? "")}`;
    if (pattern.test(text)) return;
    throw new Error(`expected a database error matching ${pattern}, got: ${text.slice(0, 300)}`);
  }
  throw new Error(`expected a database error matching ${pattern}, but the statement succeeded`);
}

describe.skipIf(!enabled)("M24 slice 1: Drizzle adapter (Postgres)", () => {
  const mc = randomUUID();
  const coA = randomUUID();
  const coB = randomUUID();
  const userA = `m24-repo-${randomUUID()}`;
  const repo = new DrizzleProveedoresRepository();
  const scopeA: TenantScope = { userId: userA, copropertyId: coA, managementCompanyId: mc };
  const scopeB: TenantScope = { userId: userA, copropertyId: coB, managementCompanyId: mc };

  const row = (over: Partial<NewVendorRow> = {}): NewVendorRow => {
    const tag = randomUUID().slice(0, 8);
    return {
      countryCode: "CO",
      taxIdType: "NIT",
      taxId: `900-${tag}`,
      name: "Aseo Total SAS",
      category: "aseo",
      contactName: null,
      contactEmail: null,
      contactPhone: null,
      idempotencyKey: `repo-${tag}-key`,
      idempotencyFingerprint: `fp-${tag}`,
      createdBy: userA,
      ...over,
    };
  };

  beforeAll(async () => {
    await ownerInsertManagementCompanies({ id: mc, legalName: "M24 repo test" });
    await ownerInsertCoproperties([
      { id: coA, managementCompanyId: mc, displayName: "A", countryCode: "CO" },
      { id: coB, managementCompanyId: mc, displayName: "B", countryCode: "CO" },
    ]);
    await db
      .insert(user)
      .values({ id: userA, name: "m24", email: `${userA}@test.local`, emailVerified: false, createdAt: new Date(), updatedAt: new Date() })
      .onConflictDoNothing();
  });

  test("countryCodeOf reads the coproperty's own country and nothing of another tenant", async () => {
    expect(await repo.countryCodeOf(scopeA)).toBe("CO");
    expect(await repo.countryCodeOf({ ...scopeA, copropertyId: randomUUID() })).toBeNull();
  });

  test("insert and read back: the row carries status active, timestamps, and nulls for absent contacts", async () => {
    const r = row();
    const inserted = await repo.insertVendor(scopeA, r);
    expect(inserted.ok).toBe(true);
    if (!inserted.ok) return;
    expect(inserted.value.status).toBe("active");
    expect(inserted.value.statusReason).toBeNull();
    expect(inserted.value.contactEmail).toBeNull();
    const back = await repo.getVendor(scopeA, inserted.value.id);
    expect(back?.taxId).toBe(r.taxId);
  });

  test("the same tax id in the same coproperty maps to tax_identity_taken; in another coproperty it is allowed", async () => {
    const r = row();
    expect((await repo.insertVendor(scopeA, r)).ok).toBe(true);
    expect(await repo.insertVendor(scopeA, { ...r, idempotencyKey: `${r.idempotencyKey}-2` })).toEqual({
      ok: false,
      reason: "tax_identity_taken",
    });
    expect((await repo.insertVendor(scopeB, r)).ok).toBe(true);
  });

  test("the same idempotency key in one coproperty maps to idempotency_key_taken, and the stored fingerprint is returned", async () => {
    const r = row();
    expect((await repo.insertVendor(scopeA, r)).ok).toBe(true);
    expect(await repo.insertVendor(scopeA, { ...r, taxId: `${r.taxId}-x` })).toEqual({
      ok: false,
      reason: "idempotency_key_taken",
    });
    const stored = await repo.findVendorByIdempotencyKey(scopeA, r.idempotencyKey);
    expect(stored?.fingerprint).toBe(r.idempotencyFingerprint);
    expect(await repo.findVendorByIdempotencyKey(scopeB, r.idempotencyKey)).toBeNull();
  });

  test("suspending writes the status and one vendor.status.changed.v1 event in the vendor's stream", async () => {
    const created = await repo.insertVendor(scopeA, row());
    if (!created.ok) throw new Error("fixture");
    const id = created.value.id;
    const updated = await repo.updateVendor(scopeA, id, {}, {
      from: "active",
      to: "suspended",
      reason: "póliza vencida",
      actorUserId: userA,
    });
    expect(updated?.status).toBe("suspended");
    expect(updated?.statusReason).toBe("póliza vencida");
    const events = await ownerTx(coA, (tx) =>
      tx
        .select()
        .from(eventStore)
        .where(and(eq(eventStore.streamId, vendorStreamId(id)), eq(eventStore.type, VENDOR_STATUS_CHANGED_EVENT))),
    );
    expect(events).toHaveLength(1);
  });

  test("a reactivation clears status_reason in the same statement", async () => {
    const created = await repo.insertVendor(scopeA, row());
    if (!created.ok) throw new Error("fixture");
    const id = created.value.id;
    await repo.updateVendor(scopeA, id, {}, { from: "active", to: "suspended", reason: "x", actorUserId: userA });
    const back = await repo.updateVendor(scopeA, id, {}, { from: "suspended", to: "active", reason: null, actorUserId: userA });
    expect(back?.status).toBe("active");
    expect(back?.statusReason).toBeNull();
  });

  test("a contract whose vendor is in another coproperty is refused by the composite FK (vendor_not_found)", async () => {
    const vendor = await repo.insertVendor(scopeB, row());
    if (!vendor.ok) throw new Error("fixture");
    const outcome = await repo.insertContract(scopeA, {
      countryCode: "CO",
      vendorId: vendor.value.id,
      startsOn: "2026-01-01",
      endsOn: "2026-12-31",
      slaText: null,
      amountMinor: 1n,
      currency: "COP",
      documentRef: null,
      status: "vigente",
      idempotencyKey: `c-${randomUUID()}`,
      idempotencyFingerprint: "fp",
      createdBy: userA,
    });
    expect(outcome).toEqual({ ok: false, reason: "vendor_not_found" });
  });

  test("a contract keeps amount_minor as an exact integer and lists back for its vendor", async () => {
    const vendor = await repo.insertVendor(scopeA, row());
    if (!vendor.ok) throw new Error("fixture");
    const amount = 987_654_321_000n;
    const inserted = await repo.insertContract(scopeA, {
      countryCode: "CO",
      vendorId: vendor.value.id,
      startsOn: "2026-01-01",
      endsOn: "2026-12-31",
      slaText: "24 h",
      amountMinor: amount,
      currency: "COP",
      documentRef: "M16-doc-1",
      status: "vigente",
      idempotencyKey: `c-${randomUUID()}`,
      idempotencyFingerprint: "fp",
      createdBy: userA,
    });
    expect(inserted.ok).toBe(true);
    const listed = await repo.listContracts(scopeA, vendor.value.id);
    expect(listed).toHaveLength(1);
    expect(listed[0]?.amountMinor).toBe(amount);
    expect(listed[0]?.startsOn).toBe("2026-01-01");
  });

  test("database CHECKs back the domain rules: dates, negative amount, bad status, suspension without reason", async () => {
    const vendor = await repo.insertVendor(scopeA, row());
    if (!vendor.ok) throw new Error("fixture");
    const base = {
      copropertyId: coA,
      countryCode: "CO",
      vendorId: vendor.value.id,
      startsOn: "2026-01-01",
      endsOn: "2026-12-31",
      amountMinor: 1,
      currency: "COP",
      status: "vigente",
      idempotencyKey: `k-${randomUUID()}`,
      idempotencyFingerprint: "fp",
      createdBy: userA,
    };
    await expectDbError(ownerTx(coA, (tx) => tx.insert(contracts).values({ ...base, endsOn: "2026-01-01" })), /contracts_dates_check/);
    await expectDbError(ownerTx(coA, (tx) => tx.insert(contracts).values({ ...base, amountMinor: -1 })), /contracts_amount_check/);
    await expectDbError(
      ownerTx(coA, (tx) => tx.insert(vendors).values({
        copropertyId: coA,
        countryCode: "CO",
        taxIdType: "NIT",
        taxId: `db-${randomUUID()}`,
        name: "x",
        category: "x",
        status: "draft",
        idempotencyKey: `k-${randomUUID()}`,
        idempotencyFingerprint: "fp",
        createdBy: userA,
      })),
      /vendors_status_check/,
    );
    await expectDbError(
      ownerTx(coA, (tx) => tx.insert(vendors).values({
        copropertyId: coA,
        countryCode: "CO",
        taxIdType: "NIT",
        taxId: `db-${randomUUID()}`,
        name: "x",
        category: "x",
        status: "suspended",
        idempotencyKey: `k-${randomUUID()}`,
        idempotencyFingerprint: "fp",
        createdBy: userA,
      })),
      /vendors_status_reason_check/,
    );
  });

  test("gestiaph_app cannot change tax identity, cannot delete, and cannot update contracts (column and table grants)", async () => {
    const vendor = await repo.insertVendor(scopeA, row());
    if (!vendor.ok) throw new Error("fixture");
    const id = vendor.value.id;
    await expectDbError(
      withTenantContext(scopeA, (tx) => tx.execute(sql`update vendors set tax_id = 'other' where id = ${id}`)),
      /permission denied/,
    );
    await expectDbError(withTenantContext(scopeA, (tx) => tx.execute(sql`delete from vendors where id = ${id}`)), /permission denied/);
    await expectDbError(
      withTenantContext(scopeA, (tx) => tx.execute(sql`update contracts set sla_text = 'x'`)),
      /permission denied/,
    );
  });
});
