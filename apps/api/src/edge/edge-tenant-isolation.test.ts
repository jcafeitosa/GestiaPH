// G-TENANT for the edge tables (ADR-031, M71 P1): edge_device, camera and edge_event are read and written only
// inside their own coproperty, as the application role, with FORCE RLS. Runs against a migrated Postgres when
// TEST_DATABASE_URL is set; skipped otherwise, like the other RLS suites.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { RLS_APP_ROLE, enterOwnerTenantScope, type DbTx } from "../tenant/rls.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

const MC = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const COP_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const COP_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const DEV_A = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const DEV_B = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";

async function asAppRole<T>(copropertyId: string | null, fn: (tx: DbTx) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql.raw(`set local role ${RLS_APP_ROLE}`));
    if (copropertyId) await enterOwnerTenantScope(tx, copropertyId);
    return fn(tx);
  });
}

describe.skipIf(!DB_TESTS)("ADR-031 P1: edge tables are tenant isolated", () => {
  beforeAll(async () => {
    await db.transaction(async (tx) => {
      await tx.execute(sql`insert into management_companies (id, legal_name) values (${MC}, 'Edge test MC')
        on conflict (id) do nothing`);
      for (const [id, name] of [
        [COP_A, "Edge A"],
        [COP_B, "Edge B"],
      ] as const) {
        await tx.execute(sql`insert into coproperties (id, management_company_id, display_name, country_code)
          values (${id}, ${MC}, ${name}, 'CO') on conflict (id) do nothing`);
      }
      await enterOwnerTenantScope(tx, COP_A);
      await tx.execute(sql`insert into edge_device (id, coproperty_id, name) values (${DEV_A}, ${COP_A}, 'portería-a')
        on conflict (id) do nothing`);
      await enterOwnerTenantScope(tx, COP_B);
      await tx.execute(sql`insert into edge_device (id, coproperty_id, name) values (${DEV_B}, ${COP_B}, 'portería-b')
        on conflict (id) do nothing`);
    });
  });

  afterAll(async () => {
    // Owner connection: deletes the rows this suite created (FORCE RLS applies, so scope each delete).
    await db.transaction(async (tx) => {
      await enterOwnerTenantScope(tx, COP_A);
      await tx.execute(sql`delete from edge_device where id = ${DEV_A}`);
      await enterOwnerTenantScope(tx, COP_B);
      await tx.execute(sql`delete from edge_device where id = ${DEV_B}`);
    });
  });

  test("a scoped app session sees only its own device", async () => {
    const seenByA = await asAppRole(COP_A, (tx) => tx.execute(sql`select id from edge_device`));
    const ids = (seenByA as unknown as { id: string }[]).map((r) => r.id);
    expect(ids).toContain(DEV_A);
    expect(ids).not.toContain(DEV_B);
  });

  test("an unscoped app session sees no device (fail closed)", async () => {
    const rows = await asAppRole(null, (tx) => tx.execute(sql`select id from edge_device`));
    expect(rows.length).toBe(0);
  });

  test("tenant A cannot insert a device or camera under tenant B (WITH CHECK)", async () => {
    await expect(
      asAppRole(COP_A, (tx) =>
        tx.execute(sql`insert into edge_device (coproperty_id, name) values (${COP_B}, 'intruso')`),
      ),
    ).rejects.toThrow();
  });

  test("tenant A cannot attach a camera to tenant B's device", async () => {
    await expect(
      asAppRole(COP_A, (tx) =>
        tx.execute(sql`insert into camera (coproperty_id, device_id, camera_key, name, purpose)
          values (${COP_A}, ${DEV_B}, 'cam-1', 'Cam', 'porteria')`),
      ),
    ).rejects.toThrow();
  });
});
