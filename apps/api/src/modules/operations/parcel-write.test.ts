// M4 parcel registration against Postgres. Needs INSERT on `parcel` for gestiaph_app, which migration 0013 does not grant.
// Skipped unless TEST_DATABASE_URL is set AND the grant exists. To run locally, on your own database only:
//   GRANT INSERT ON "parcel" TO "gestiaph_app";
import { beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import { Role } from "../../auth/roles.ts";
import { db } from "../../db/client.ts";
import { eq, sql } from "drizzle-orm";
import { parcel } from "../../db/schema.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_DELTA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { insertParcel, listParcelsForUnit, resetOperationsFixtures } from "./store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const hasInsertGrant = DB_TESTS
  ? Boolean(
      ((await db.execute(sql`select has_table_privilege('gestiaph_app', 'parcel', 'INSERT') as ok`))[0] as { ok: boolean })
        .ok,
    )
  : false;

const ctxFor = (copropertyId: string): TenantContext => ({
  userId: DEV_USER_ALPHA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId,
  roles: [Role.PORTERIA],
});
const ctxA = ctxFor(DEV_COPROPERTY_A);
const ctxB = ctxFor(DEV_COPROPERTY_B);

describe.skipIf(!hasInsertGrant)("M4 parcel registration (Postgres, needs INSERT grant)", () => {
  beforeEach(async () => {
    resetDevTenantStore();
    await resetOperationsFixtures();
    // resetOperationsFixtures clears coproperty A only; rows registered under B by earlier runs would break the exact-list asserts.
    await ownerTx(DEV_COPROPERTY_B, (tx) => tx.delete(parcel).where(eq(parcel.copropertyId, DEV_COPROPERTY_B)));
  });

  test("a registered parcel is stored under the caller's coproperty and listed for that unit", async () => {
    const row = await insertParcel(ctxA, "5601");
    expect(row.id.startsWith("pkg-")).toBe(true);
    expect(row.copropertyId).toBe(DEV_COPROPERTY_A);
    expect(row.recipient_unit).toBe("5601");
    const listed = await listParcelsForUnit(ctxA, "5601");
    expect(listed.map((r) => r.id)).toEqual([row.id]);
  });

  test("cross-tenant write: a parcel registered under B is invisible to A, and A's is invisible to B", async () => {
    const inB = await insertParcel(ctxB, "5602");
    const inA = await insertParcel(ctxA, "5602");
    expect((await listParcelsForUnit(ctxA, "5602")).map((r) => r.id)).toEqual([inA.id]);
    expect((await listParcelsForUnit(ctxB, "5602")).map((r) => r.id)).toEqual([inB.id]);
  });

  test("POST /v1/parcels by portería answers 201 with status received", async () => {
    const app = createApp();
    const res = await app.handle(
      new Request("http://localhost/v1/parcels", {
        method: "POST",
        headers: {
          "x-coproperty-id": DEV_COPROPERTY_A,
          "x-dev-user-id": DEV_USER_DELTA,
          "content-type": "application/json",
        },
        body: JSON.stringify({ recipient_unit: "5603" }),
      }),
    );
    expect(res.status).toBe(201);
    const body = (await res.json()) as { id: string; status: string; recipient_unit: string };
    expect(body).toMatchObject({ status: "received", recipient_unit: "5603" });
    expect((await listParcelsForUnit(ctxA, "5603")).map((r) => r.id)).toEqual([body.id]);
  });
});
