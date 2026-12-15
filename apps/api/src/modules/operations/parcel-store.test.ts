// M4 parcel lookup against Postgres, with grants that exist today (SELECT on parcel for gestiaph_app).
// Rows are seeded through the owner connection, as the tenant-isolation tests do. Runs only when TEST_DATABASE_URL is set.
import { beforeEach, describe, expect, test } from "bun:test";
import { Role } from "../../auth/roles.ts";
import { parcel } from "../../db/schema.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID, DEV_USER_ALPHA } from "../../tenant/dev-store.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { listParcelsForUnit } from "./store.ts";
import { resetOperationsFixtures } from "./fixture-store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

const ctxFor = (copropertyId: string): TenantContext => ({
  userId: DEV_USER_ALPHA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId,
  roles: [Role.PORTERIA],
});
const ctxA = ctxFor(DEV_COPROPERTY_A);
const ctxB = ctxFor(DEV_COPROPERTY_B);

// Units 5501 and 5502 are not in the dev fixture (pkg-001 is unit 1204), so each assertion sees only the rows of this file.
async function seedParcel(copropertyId: string, id: string, unit: string): Promise<void> {
  await ownerTx(copropertyId, (tx) =>
    tx.insert(parcel).values({ id, copropertyId, recipientUnit: unit, receivedAt: new Date("2026-12-09T08:00:00.000Z") }),
  );
}

describe.skipIf(!DB_TESTS)("M4 parcel lookup by unit (Postgres)", () => {
  beforeEach(async () => {
    await resetOperationsFixtures();
    await seedParcel(DEV_COPROPERTY_A, "m4-a-1", "5501");
    await seedParcel(DEV_COPROPERTY_A, "m4-a-2", "5502");
  });

  test("lookup returns only the requested unit's parcels", async () => {
    const rows = await listParcelsForUnit(ctxA, "5501");
    expect(rows.map((r) => r.id)).toEqual(["m4-a-1"]);
  });

  test("the coproperty's own fixture parcel is visible to its own lookup (the query is not vacuous)", async () => {
    const rows = await listParcelsForUnit(ctxA, "1204");
    expect(rows.map((r) => r.id)).toEqual(["pkg-001"]);
  });

  test("cross-tenant: coproperty B cannot see A's parcel for the same unit", async () => {
    expect(await listParcelsForUnit(ctxB, "5501")).toEqual([]);
    expect(await listParcelsForUnit(ctxB, "1204")).toEqual([]);
  });
});
