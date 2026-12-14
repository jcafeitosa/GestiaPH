// M4 parcel registration against Postgres: real INSERT on parcel and parcel_event (migration 0123), no manual grants.
// Runs only when TEST_DATABASE_URL is set.
import { beforeEach, describe, expect, test } from "bun:test";
import { eq, sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { Role } from "../../auth/roles.ts";
import { parcel, units } from "../../db/schema.ts";
import { ownerInsertCoproperties, ownerTx } from "../../tenant/owner-write.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_DELTA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { insertParcel, listParcelsForUnit, type ParcelPending } from "./store.ts";
import { resetOperationsFixtures } from "./fixture-store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

/** Tests register parcels that must succeed; narrows the union outcome (the failure kinds carry no parcel). */
type Created = { kind: "created" | "replayed" | "conflict"; parcel: ParcelPending };
const register = (...args: Parameters<typeof insertParcel>) => insertParcel(...args) as Promise<Created>;

const ctxFor = (copropertyId: string): TenantContext => ({
  userId: DEV_USER_ALPHA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId,
  roles: [Role.PORTERIA],
});
const ctxA = ctxFor(DEV_COPROPERTY_A);
const ctxB = ctxFor(DEV_COPROPERTY_B);

// Unit codes are unique per coproperty and rows persist between runs, so the fixture codes carry a per-run suffix.
const runCode = (base: string) => `${base}-${Date.now().toString(36)}`;

const plain = (unit: string) => ({
  recipientUnit: unit,
  unitId: null,
  carrier: null,
  tracking: null,
  clientEventId: null,
});

function post(body: unknown, clientCoproperty = DEV_COPROPERTY_A): Request {
  return new Request("http://localhost/v1/parcels", {
    method: "POST",
    headers: {
      "x-coproperty-id": clientCoproperty,
      "x-dev-user-id": DEV_USER_DELTA,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

describe.skipIf(!DB_TESTS)("M4 parcel registration (Postgres)", () => {
  beforeEach(async () => {
    resetDevTenantStore();
    await resetOperationsFixtures();
    // resetOperationsFixtures seeds only coproperty A; appendParcelDomainEvents needs B's row (other suites seed it locally).
    await ownerInsertCoproperties({
      id: DEV_COPROPERTY_B,
      managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
      displayName: "Conjunto de desarrollo B",
      countryCode: "CO",
    });
    // resetOperationsFixtures clears coproperty A only; rows registered under B by earlier runs would break the exact-list asserts.
    await ownerTx(DEV_COPROPERTY_B, (tx) => tx.delete(parcel).where(eq(parcel.copropertyId, DEV_COPROPERTY_B)));
  });

  test("a registered parcel is stored under the caller's coproperty with status received and listed for that unit", async () => {
    const { kind, parcel: row } = await register(ctxA, plain("5601"));
    expect(kind).toBe("created");
    expect(row.id.startsWith("pkg-")).toBe(true);
    expect(row.copropertyId).toBe(DEV_COPROPERTY_A);
    expect(row).toMatchObject({ recipient_unit: "5601", status: "received", notified_at: null, delivered_at: null });
    expect((await listParcelsForUnit(ctxA, "5601")).map((r) => r.id)).toEqual([row.id]);
  });

  test("registration writes the first parcel_event row in the same transaction", async () => {
    const { parcel: row } = await register(ctxA, plain("5604"));
    const events = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.execute(sql`select from_status, to_status, actor_user_id from parcel_event where parcel_id = ${row.id}`),
    );
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ from_status: null, to_status: "received", actor_user_id: DEV_USER_ALPHA });
  });

  test("cross-tenant write: a parcel registered under B is invisible to A, and A's is invisible to B", async () => {
    const inB = await register(ctxB, plain("5602"));
    const inA = await register(ctxA, plain("5602"));
    expect((await listParcelsForUnit(ctxA, "5602")).map((r) => r.id)).toEqual([inA.parcel.id]);
    expect((await listParcelsForUnit(ctxB, "5602")).map((r) => r.id)).toEqual([inB.parcel.id]);
  });

  test("cross-tenant unit reference: B cannot register a parcel against a unit of A", async () => {
    const code = runCode("5610");
    const [unitA] = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.insert(units).values({ copropertyId: DEV_COPROPERTY_A, countryCode: "CO", unitCode: code, unitType: "apartamento", kindCode: "apartamento" }).returning({ id: units.id }),
    );
    const res = await insertParcel(ctxB, { ...plain(code), unitId: unitA!.id });
    expect(res.kind).toBe("unit_not_found");
  });

  test("unit label must match the unit's code", async () => {
    const code = runCode("5611");
    const [unit] = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.insert(units).values({ copropertyId: DEV_COPROPERTY_A, countryCode: "CO", unitCode: code, unitType: "apartamento", kindCode: "apartamento" }).returning({ id: units.id }),
    );
    expect((await insertParcel(ctxA, { ...plain(`${code}-x`), unitId: unit!.id })).kind).toBe("unit_label_mismatch");
    expect((await register(ctxA, { ...plain(code), unitId: unit!.id })).kind).toBe("created");
  });

  test("POST /v1/parcels by portería answers 201 with status received and the carrier and tracking stored", async () => {
    const app = createApp();
    const res = await app.handle(post({ recipient_unit: "5603", carrier: " Servientrega ", tracking: "SRV-1" }));
    expect(res.status).toBe(201);
    const body = (await res.json()) as { id: string; status: string; recipient_unit: string; carrier: string; tracking: string };
    expect(body).toMatchObject({ status: "received", recipient_unit: "5603", carrier: "Servientrega", tracking: "SRV-1" });
    expect((await listParcelsForUnit(ctxA, "5603")).map((r) => r.id)).toEqual([body.id]);
  });
});

describe.skipIf(!DB_TESTS)("M4 parcel registration is idempotent on client_event_id (OPS-1)", () => {
  const clientEventId = "7d1f6c2e-4a5b-4c8d-9e0f-123456789abc";

  beforeEach(async () => {
    resetDevTenantStore();
    await resetOperationsFixtures();
    await ownerTx(DEV_COPROPERTY_B, (tx) => tx.delete(parcel).where(eq(parcel.copropertyId, DEV_COPROPERTY_B)));
  });

  test("a replay with the same content returns the stored parcel and writes no second row or event", async () => {
    const first = await register(ctxA, { ...plain("5620"), clientEventId });
    const second = await register(ctxA, { ...plain("5620"), clientEventId });
    expect(first.kind).toBe("created");
    expect(second.kind).toBe("replayed");
    expect(second.parcel.id).toBe(first.parcel.id);
    expect(await listParcelsForUnit(ctxA, "5620")).toHaveLength(1);
  });

  test("a replay with different content is a conflict and changes nothing", async () => {
    const first = await register(ctxA, { ...plain("5621"), clientEventId });
    const other = await register(ctxA, { ...plain("5622"), clientEventId });
    expect(other.kind).toBe("conflict");
    expect(other.parcel.id).toBe(first.parcel.id);
    expect(await listParcelsForUnit(ctxA, "5622")).toEqual([]);
  });

  test("the same client_event_id in another coproperty is a different registration", async () => {
    const inA = await register(ctxA, { ...plain("5623"), clientEventId });
    const inB = await register(ctxB, { ...plain("5623"), clientEventId });
    expect(inA.kind).toBe("created");
    expect(inB.kind).toBe("created");
    expect(inB.parcel.id).not.toBe(inA.parcel.id);
  });

  test("POST twice with the same client_event_id answers 201 then 200 with the same id", async () => {
    const app = createApp();
    const body = { recipient_unit: "5624", client_event_id: clientEventId };
    const first = await app.handle(post(body));
    const second = await app.handle(post(body));
    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(((await second.json()) as { id: string }).id).toBe(((await first.json()) as { id: string }).id);
  });

  test("POST with the same client_event_id and different content answers 409 idempotency_key_conflict", async () => {
    const app = createApp();
    await app.handle(post({ recipient_unit: "5625", client_event_id: clientEventId }));
    const res = await app.handle(post({ recipient_unit: "5626", client_event_id: clientEventId }));
    expect(res.status).toBe(409);
    expect(((await res.json()) as { error: string }).error).toBe("idempotency_key_conflict");
  });
});
