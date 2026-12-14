// M4 parcel persistence against Postgres: append-only history, least-privilege grants, the status guard, custody moves,
// cross-tenant isolation and the resident scope (unitsOfUser). Runs only when TEST_DATABASE_URL is set. No manual grants.
import { beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { and, eq, sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { Role, type RoleId } from "../../auth/roles.ts";
import { db } from "../../db/client.ts";
import { user } from "../../db/auth-schema.ts";
import { parcel, persons, unitMemberships, units } from "../../db/schema.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_DELTA,
  DEV_USER_ZETA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { unitsOfUser } from "../directorio/service.ts";
import { insertParcel, listParcelsForUnit, transitionParcel, type ParcelPending } from "./store.ts";
import { resetOperationsFixtures } from "./fixture-store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

/** Tests register parcels that must succeed; narrows the union outcome (the failure kinds carry no parcel). */
type Created = { kind: "created" | "replayed" | "conflict"; parcel: ParcelPending };
const register = (...args: Parameters<typeof insertParcel>) => insertParcel(...args) as Promise<Created>;

const ctxFor = (userId: string, copropertyId: string, roles: RoleId[] = [Role.PORTERIA]): TenantContext => ({
  userId,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId,
  roles,
});
const portA = ctxFor(DEV_USER_ALPHA, DEV_COPROPERTY_A);
const portB = ctxFor(DEV_USER_ALPHA, DEV_COPROPERTY_B);
const residentA = ctxFor(DEV_USER_ZETA, DEV_COPROPERTY_A, [Role.RESIDENTE]);

const rand = () => Math.random().toString(36).slice(2, 10);

/** Drizzle wraps driver errors; the Postgres message (constraint or trigger text) is on the cause. */
async function dbError(run: Promise<unknown>): Promise<string> {
  try {
    await run;
  } catch (e) {
    const err = e as { message?: string; cause?: { message?: string } };
    return `${err.message ?? ""} ${err.cause?.message ?? ""}`;
  }
  throw new Error("expected a database error, got success");
}

/** A unit of `copropertyId` with a fresh code, created through the owner connection (fixtures). */
async function makeUnit(copropertyId: string): Promise<{ id: string; code: string }> {
  const code = `T${rand()}`;
  const [row] = await ownerTx(copropertyId, (tx) =>
    tx
      .insert(units)
      .values({ copropertyId, countryCode: "CO", unitCode: code, unitType: "apartamento", kindCode: "apartamento" })
      .returning({ id: units.id }),
  );
  return { id: row!.id, code };
}

/** Links the resident user to a unit as copropietario/residente, with an optional end date. */
async function linkResident(copropertyId: string, unitId: string, opts: { validTo?: string } = {}): Promise<void> {
  await ownerTx(copropertyId, async (tx) => {
    // One person per (coproperty, user): reuse the resident's person when a previous link in this test created it.
    const [existing] = await tx
      .select({ id: persons.id })
      .from(persons)
      .where(and(eq(persons.copropertyId, copropertyId), eq(persons.userId, DEV_USER_ZETA)))
      .limit(1);
    const personId =
      existing?.id ??
      (
        await tx
          .insert(persons)
          .values({
            copropertyId,
            countryCode: "CO",
            documentType: "CC",
            documentNumber: `D${rand()}`,
            userId: DEV_USER_ZETA,
            fullName: "Residente de prueba",
          })
          .returning({ id: persons.id })
      )[0]!.id;
    await tx.insert(unitMemberships).values({
      unitId,
      personId,
      copropertyId,
      role: "residente",
      validFrom: "2020-01-01",
      validTo: opts.validTo,
    });
  });
}

beforeAll(async () => {
  if (!DB_TESTS) return;
  const now = new Date();
  await db
    .insert(user)
    .values({ id: DEV_USER_ZETA, name: "Residente prueba", email: "zeta-m4@test.local", emailVerified: true, createdAt: now, updatedAt: now })
    .onConflictDoNothing();
});

beforeEach(async () => {
  if (!DB_TESTS) return;
  resetDevTenantStore();
  await resetOperationsFixtures();
  // Resident links are created per test; remove any left by earlier runs in coproperty A.
  await ownerTx(DEV_COPROPERTY_A, (tx) => tx.delete(persons).where(and(eq(persons.copropertyId, DEV_COPROPERTY_A), eq(persons.userId, DEV_USER_ZETA))));
});

describe.skipIf(!DB_TESTS)("parcel_event is append-only (ledger)", () => {
  test("the app role cannot UPDATE or DELETE a history row, and the trigger refuses it even for the owner", async () => {
    const { parcel: row } = await register(portA, { recipientUnit: "7101", unitId: null, carrier: null, tracking: null, clientEventId: null });

    // The app role has no UPDATE on parcel_event (permission denied), and the owner hits the trigger.
    expect(await dbError(
      withTenantContext(portA, (tx) => tx.execute(sql`update parcel_event set to_status = 'returned' where parcel_id = ${row.id}`)),
    )).toMatch(/permission denied/);
    expect(await dbError(
      withTenantContext(portA, (tx) => tx.execute(sql`delete from parcel_event where parcel_id = ${row.id}`)),
    )).toMatch(/permission denied|append-only/);
    expect(await dbError(
      ownerTx(DEV_COPROPERTY_A, (tx) => tx.execute(sql`update parcel_event set to_status = 'returned' where parcel_id = ${row.id}`)),
    )).toMatch(/append-only/);
    expect(await dbError(
      ownerTx(DEV_COPROPERTY_A, (tx) => tx.execute(sql`delete from parcel_event where parcel_id = ${row.id}`)),
    )).toMatch(/append-only/);

    const kept = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.execute(sql`select count(*)::int as n from parcel_event where parcel_id = ${row.id}`),
    );
    expect((kept[0] as { n: number }).n).toBe(1);
  });
});

describe.skipIf(!DB_TESTS)("least-privilege grants for gestiaph_app", () => {
  test("parcel: INSERT and status-column UPDATE only; no DELETE, no identity-column UPDATE", async () => {
    const privs = await db.execute(sql`
      select
        has_table_privilege('gestiaph_app', 'parcel', 'INSERT') as ins,
        has_table_privilege('gestiaph_app', 'parcel', 'DELETE') as del,
        has_table_privilege('gestiaph_app', 'parcel', 'TRUNCATE') as trunc,
        has_column_privilege('gestiaph_app', 'parcel', 'status', 'UPDATE') as upd_status,
        has_column_privilege('gestiaph_app', 'parcel', 'delivered_at', 'UPDATE') as upd_delivered,
        has_column_privilege('gestiaph_app', 'parcel', 'recipient_unit', 'UPDATE') as upd_unit,
        has_column_privilege('gestiaph_app', 'parcel', 'coproperty_id', 'UPDATE') as upd_tenant
    `);
    expect(privs[0]).toEqual({
      ins: true,
      del: false,
      trunc: false,
      upd_status: true,
      upd_delivered: true,
      upd_unit: false,
      upd_tenant: false,
    });
  });

  test("parcel_event: SELECT and INSERT only", async () => {
    const privs = await db.execute(sql`
      select
        has_table_privilege('gestiaph_app', 'parcel_event', 'SELECT') as sel,
        has_table_privilege('gestiaph_app', 'parcel_event', 'INSERT') as ins,
        has_table_privilege('gestiaph_app', 'parcel_event', 'UPDATE') as upd,
        has_table_privilege('gestiaph_app', 'parcel_event', 'DELETE') as del
    `);
    expect(privs[0]).toEqual({ sel: true, ins: true, upd: false, del: false });
  });

  test("a status UPDATE that touches a non-status column is refused for the app role", async () => {
    const { parcel: row } = await register(portA, { recipientUnit: "7102", unitId: null, carrier: null, tracking: null, clientEventId: null });
    expect(await dbError(
      withTenantContext(portA, (tx) => tx.execute(sql`update parcel set recipient_unit = '9999' where id = ${row.id}`)),
    )).toMatch(/permission denied/);
  });
});

/** A notified parcel always carries an OTP hash and expiry (migration 0123, parcel_otp_required_check). */
const notifyPatch = () => ({
  notifiedAt: new Date(),
  otpHash: "ab".repeat(32),
  otpExpiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
});

describe.skipIf(!DB_TESTS)("custody moves (compare-and-set) and the status guard", () => {
  const proof = { deliveredAt: new Date("2026-12-10T15:00:00.000Z"), deliveredToPerson: "Ana Pérez", deliveryProofMethod: "otp" as const };

  test("received -> notified -> delivered writes one event per move, in order", async () => {
    const { parcel: row } = await register(portA, { recipientUnit: "7110", unitId: null, carrier: null, tracking: null, clientEventId: null });
    expect(await transitionParcel(portA, row.id, "received", "notified", notifyPatch())).toBe("ok");
    expect(await transitionParcel(portA, row.id, "notified", "delivered", proof)).toBe("ok");

    const events = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.execute(sql`select from_status, to_status from parcel_event where parcel_id = ${row.id} order by seq`),
    );
    expect(events.map((e) => [(e as { from_status: string | null }).from_status, (e as { to_status: string }).to_status])).toEqual([
      [null, "received"],
      ["received", "notified"],
      ["notified", "delivered"],
    ]);
    const [stored] = await listParcelsForUnit(portA, "7110");
    expect(stored).toMatchObject({ status: "delivered", delivered_at: "2026-12-10T15:00:00.000Z" });
  });

  test("a second move from the same state is a conflict and writes no event (CAS)", async () => {
    const { parcel: row } = await register(portA, { recipientUnit: "7111", unitId: null, carrier: null, tracking: null, clientEventId: null });
    expect(await transitionParcel(portA, row.id, "received", "notified", notifyPatch())).toBe("ok");
    expect(await transitionParcel(portA, row.id, "received", "notified", notifyPatch())).toBe("conflict");
    const n = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.execute(sql`select count(*)::int as n from parcel_event where parcel_id = ${row.id}`),
    );
    expect((n[0] as { n: number }).n).toBe(2);
  });

  test("received -> delivered directly is refused by the trigger (RN-2)", async () => {
    const { parcel: row } = await register(portA, { recipientUnit: "7112", unitId: null, carrier: null, tracking: null, clientEventId: null });
    expect(await dbError(transitionParcel(portA, row.id, "received", "delivered", proof))).toMatch(/invalid status transition/);
    expect((await listParcelsForUnit(portA, "7112"))[0]?.status).toBe("received");
  });

  test("delivered without the recipient, time and proof is refused by the check (RN-3)", async () => {
    const { parcel: row } = await register(portA, { recipientUnit: "7113", unitId: null, carrier: null, tracking: null, clientEventId: null });
    await transitionParcel(portA, row.id, "received", "notified", notifyPatch());
    expect(await dbError(transitionParcel(portA, row.id, "notified", "delivered"))).toMatch(/parcel_delivered_proof_check/);
    expect((await listParcelsForUnit(portA, "7113"))[0]?.status).toBe("notified");
  });

  test("cross-tenant: coproperty B cannot move A's parcel", async () => {
    const { parcel: row } = await register(portA, { recipientUnit: "7114", unitId: null, carrier: null, tracking: null, clientEventId: null });
    expect(await transitionParcel(portB, row.id, "received", "notified", notifyPatch())).toBe("not_found");
    expect((await listParcelsForUnit(portA, "7114"))[0]?.status).toBe("received");
  });
});

describe.skipIf(!DB_TESTS)("resident scope through unitsOfUser (M1 user-to-unit link)", () => {
  test("unitsOfUser returns only the active unit links of this coproperty", async () => {
    const mine = await makeUnit(DEV_COPROPERTY_A);
    const ended = await makeUnit(DEV_COPROPERTY_A);
    await linkResident(DEV_COPROPERTY_A, mine.id);
    await linkResident(DEV_COPROPERTY_A, ended.id, { validTo: "2020-06-30" });

    expect(await unitsOfUser(DEV_USER_ZETA, DEV_COPROPERTY_A)).toEqual([mine.id]);
  });

  test("cross-tenant: the same user has no units in coproperty B", async () => {
    const mine = await makeUnit(DEV_COPROPERTY_A);
    await linkResident(DEV_COPROPERTY_A, mine.id);
    expect(await unitsOfUser(DEV_USER_ZETA, DEV_COPROPERTY_B)).toEqual([]);
  });

  test("a resident sees parcels of own units only; a unit that is not theirs returns nothing", async () => {
    const mine = await makeUnit(DEV_COPROPERTY_A);
    const other = await makeUnit(DEV_COPROPERTY_A);
    await linkResident(DEV_COPROPERTY_A, mine.id);
    await register(portA, { recipientUnit: mine.code, unitId: mine.id, carrier: null, tracking: null, clientEventId: null });
    await register(portA, { recipientUnit: other.code, unitId: other.id, carrier: null, tracking: null, clientEventId: null });

    const scope = await unitsOfUser(DEV_USER_ZETA, DEV_COPROPERTY_A);
    expect((await listParcelsForUnit(residentA, mine.code, scope)).length).toBe(1);
    expect(await listParcelsForUnit(residentA, other.code, scope)).toEqual([]);
  });

  test("GET /v1/parcels/by-unit: a resident gets own unit's parcels (200) and another unit's answer is empty (200)", async () => {
    const mine = await makeUnit(DEV_COPROPERTY_A);
    const other = await makeUnit(DEV_COPROPERTY_A);
    await linkResident(DEV_COPROPERTY_A, mine.id);
    await register(portA, { recipientUnit: mine.code, unitId: mine.id, carrier: null, tracking: null, clientEventId: null });
    await register(portA, { recipientUnit: other.code, unitId: other.id, carrier: null, tracking: null, clientEventId: null });

    const app = createApp();
    const headers = { "x-coproperty-id": DEV_COPROPERTY_A, "x-dev-user-id": DEV_USER_ZETA };
    const own = await app.handle(new Request(`http://localhost/v1/parcels/by-unit?unit=${mine.code}`, { headers }));
    expect(own.status).toBe(200);
    expect(((await own.json()) as { items: unknown[] }).items).toHaveLength(1);
    const foreign = await app.handle(new Request(`http://localhost/v1/parcels/by-unit?unit=${other.code}`, { headers }));
    expect(foreign.status).toBe(200);
    expect(((await foreign.json()) as { items: unknown[] }).items).toEqual([]);
  });

  test("staff (portería) still see any unit of the coproperty", async () => {
    const mine = await makeUnit(DEV_COPROPERTY_A);
    await register(portA, { recipientUnit: mine.code, unitId: mine.id, carrier: null, tracking: null, clientEventId: null });
    const app = createApp();
    const res = await app.handle(
      new Request(`http://localhost/v1/parcels/by-unit?unit=${mine.code}`, {
        headers: { "x-coproperty-id": DEV_COPROPERTY_A, "x-dev-user-id": DEV_USER_DELTA },
      }),
    );
    expect(res.status).toBe(200);
    expect(((await res.json()) as { items: unknown[] }).items).toHaveLength(1);
  });
});

describe.skipIf(!DB_TESTS)("unit reference is tenant-scoped in the database", () => {
  test("the composite FK refuses a parcel whose unit belongs to another coproperty (owner write, bypassing the store check)", async () => {
    const unitA = await makeUnit(DEV_COPROPERTY_A);
    expect(await dbError(
      ownerTx(DEV_COPROPERTY_B, (tx) =>
        tx.insert(parcel).values({
          id: `pkg-${rand()}`,
          copropertyId: DEV_COPROPERTY_B,
          recipientUnit: unitA.code,
          receivedAt: new Date(),
          unitId: unitA.id,
        }),
      ),
    )).toMatch(/parcel_unit_fk/);
  });
});
