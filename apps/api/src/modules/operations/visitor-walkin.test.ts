// Walk-in entry on visitor_log (M3, RN-1). The write needs INSERT on visitor_log for gestiaph_app, which migration 0013
// does NOT grant. This file runs only when TEST_DATABASE_URL is set AND the grant is present, so the default suite
// skips it. To run it on a local database, apply by hand (psql, owner connection):
//   GRANT INSERT ON "visitor_log" TO "gestiaph_app";
// The grant itself belongs to a migration the CTO allocates; this file must not add it.
import { beforeEach, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { Role } from "../../auth/roles.ts";
import { visitorLog } from "../../db/schema.ts";
import { db } from "../../db/client.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_DELTA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { listVisitors, registerWalkInVisitor, resetOperationsFixtures } from "./store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

// Probe at load time: the INSERT grant decides whether these tests run (a clear condition, not a silent pass).
const insertGranted = DB_TESTS
  ? (
      await db.execute<{ ok: boolean }>(
        sql`select has_table_privilege('gestiaph_app', 'visitor_log', 'INSERT') as ok`,
      )
    )[0]?.ok === true
  : false;

const ctxFor = (copropertyId: string): TenantContext => ({
  userId: DEV_USER_DELTA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId,
  roles: [Role.PORTERIA],
});
const ctxA = ctxFor(DEV_COPROPERTY_A);
const ctxB = ctxFor(DEV_COPROPERTY_B);

describe.skipIf(!insertGranted)("walk-in entry on visitor_log (needs INSERT grant)", () => {
  beforeEach(async () => {
    resetDevTenantStore();
    await resetOperationsFixtures();
  });

  test("a walk-in is stored with a trimmed name and an entry instant", async () => {
    const now = new Date();
    const row = await registerWalkInVisitor(ctxA, "  Ana Pérez  ", now);
    expect(row.id).toMatch(/^vis-/);
    expect(row.visitor_name).toBe("Ana Pérez");
    expect(new Date(row.checked_in_at).getTime()).toBe(now.getTime());
    expect((await listVisitors(ctxA)).map((v) => v.id)).toContain(row.id);
  });

  test("coproperty B does not list or read a walk-in registered under A", async () => {
    const row = await registerWalkInVisitor(ctxA, "Luis Gómez");
    expect((await listVisitors(ctxB)).map((v) => v.id)).not.toContain(row.id);
    const raw = await withTenantContext(ctxB, (tx) => tx.execute(sql`select id from visitor_log where id = ${row.id}`));
    expect(raw).toHaveLength(0);
  });

  test("coproperty B cannot insert a visitor row carrying A's coproperty_id (RLS WITH CHECK)", async () => {
    const err = await withTenantContext(ctxB, (tx) =>
      tx.insert(visitorLog).values({
        id: "vis-cross",
        copropertyId: DEV_COPROPERTY_A,
        visitorName: "Intruso",
        checkedInAt: new Date(),
      }),
    ).then(
      () => null,
      (e: unknown) => e,
    );
    expect(err).not.toBeNull();
    expect(`${String(err)} ${String((err as Error).cause ?? "")}`).toMatch(/row-level security|permission denied/i);
    const rows = await db.execute(sql`select id from visitor_log where id = 'vis-cross'`);
    expect(rows).toHaveLength(0);
  });

  test("POST /v1/porteria/visits registers a walk-in and answers 201 without echoing the document", async () => {
    const app = createApp();
    const res = await app.handle(
      new Request("http://localhost/v1/porteria/visits", {
        method: "POST",
        headers: {
          "x-coproperty-id": DEV_COPROPERTY_A,
          "x-dev-user-id": DEV_USER_DELTA,
          "content-type": "application/json",
        },
        body: JSON.stringify({ visitor_name: "Ana", document_number: "1020304050" }),
      }),
    );
    expect(res.status).toBe(201);
    const body = (await res.json()) as { visit: Record<string, unknown> };
    expect(body.visit).toMatchObject({ kind: "walk_in", status: "checked_in", visitor_name: "Ana" });
    expect(JSON.stringify(body)).not.toContain("1020304050");
  });
});

describe.skipIf(!DB_TESTS || insertGranted)("walk-in grant status", () => {
  test("INSERT on visitor_log is not granted yet (migration pending); walk-in tests are skipped", () => {
    expect(insertGranted).toBe(false);
  });
});
