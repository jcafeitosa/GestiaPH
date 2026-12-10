// G-TENANT criterion 2: one transaction per tenant request. Tenant calls made inside runInRequestTx join its transaction
// through savepoints, so a request commits or rolls back as a whole, and a caught error inside it leaves the request
// usable. Needs TEST_DATABASE_URL (same as the other RLS suites).
import { beforeAll, describe, expect, test } from "bun:test";
import { inArray } from "drizzle-orm";
import { db } from "../db/client.ts";
import { coproperties, managementCompanies } from "../db/schema.ts";
import { accessAuditLog } from "../db/schema.ts";
import { DEV_COPROPERTY_A, DEV_MANAGEMENT_COMPANY_ID, DEV_USER_ALPHA } from "./dev-store.ts";
import { runInRequestTx, withTenantContext } from "./rls.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const scope = {
  userId: DEV_USER_ALPHA,
  copropertyId: DEV_COPROPERTY_A,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
};
// access_audit_log is append-only, so rows written here stay in the test database.
const created: string[] = [];

function auditRow(action: string) {
  return {
    userId: DEV_USER_ALPHA,
    copropertyId: DEV_COPROPERTY_A,
    action,
    countryCode: "CO",
  };
}

async function insertAudit(action: string): Promise<string> {
  const [row] = await withTenantContext(scope, (tx) =>
    tx.insert(accessAuditLog).values(auditRow(action)).returning({ id: accessAuditLog.id }),
  );
  if (!row) throw new Error("insert returned no row");
  created.push(row.id);
  return row.id;
}

async function visibleIds(ids: string[]): Promise<string[]> {
  const rows = await withTenantContext(scope, (tx) =>
    tx.select({ id: accessAuditLog.id }).from(accessAuditLog).where(inArray(accessAuditLog.id, ids)),
  );
  return rows.map((r) => r.id);
}

describe.skipIf(!DB_TESTS)("G-TENANT 2: one transaction per tenant request", () => {
  // access_audit_log references coproperties: make the dev coproperty exist regardless of the suite order.
  beforeAll(async () => {
    await db
      .insert(managementCompanies)
      .values({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." })
      .onConflictDoNothing();
    await db
      .insert(coproperties)
      .values({ id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" })
      .onConflictDoNothing();
  });

  test("writes made by several tenant calls in one request commit together", async () => {
    const ids = await runInRequestTx(async () => [
      await insertAudit("coproperty.switch"),
      await insertAudit("invitation.create"),
    ]);
    expect((await visibleIds(ids)).sort()).toEqual([...ids].sort());
  });

  test("an error that escapes the request rolls back every write of the request", async () => {
    let first = "";
    await expect(
      runInRequestTx(async () => {
        first = await insertAudit("coproperty.switch");
        throw new Error("request failed after the first write");
      }),
    ).rejects.toThrow("request failed after the first write");
    expect(await visibleIds([first])).toEqual([]);
  });

  test("a constraint error caught inside the request does not abort the rest of it", async () => {
    const survivor = await runInRequestTx(async () => {
      let rejected = false;
      try {
        // action violates the CHECK constraint on access_audit_log
        await withTenantContext(scope, (tx) =>
          tx.insert(accessAuditLog).values(auditRow("not.an.action")),
        );
      } catch {
        rejected = true;
      }
      expect(rejected).toBe(true);
      return insertAudit("coproperty.switch");
    });
    expect(await visibleIds([survivor])).toEqual([survivor]);
  });
});
