// Privacy canary on the database (CISO review, P1 and item 4). Synthetic data only: the canary tokens stand for RH,
// minutiae and a raw scan. After a walk-in and a pre-authorization, no canary and no clear document number may appear
// in any column of the rows, in the response, or on the console. Needs TEST_DATABASE_URL.
import { beforeEach, describe, expect, spyOn, test } from "bun:test";
import { sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { Role } from "../../auth/roles.ts";
import { db } from "../../db/client.ts";
import {
  DEV_COPROPERTY_A,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_DELTA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { resetOperationsFixtures, SEED_UNITS } from "./fixture-store.ts";
import { openWalkInDocumentNumber, registerWalkIn } from "./porteria-store.ts";

const CANARY_TOKENS = ["ZZ+CANARY", "CANARY-MINUTIAE-7F3A-9C1E", "CANARY-BIRTH", "CANARY-PHOTO"];
const DOC = "1020304050";
const app = createApp();
const ctx: TenantContext = {
  userId: DEV_USER_DELTA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId: DEV_COPROPERTY_A,
  roles: [Role.PORTERIA],
};

function expectNoCanary(text: string): void {
  for (const token of CANARY_TOKENS) expect(text).not.toContain(token);
  expect(text).not.toContain(DOC);
}

beforeEach(async () => {
  resetDevTenantStore();
  await resetOperationsFixtures();
});

describe("canary: nothing personal beyond the agreed fields reaches the database", () => {
  test("a walk-in row holds no clear document number and no canary in any column", async () => {
    const { row } = await registerWalkIn(ctx, { visitorName: "Ana Canario", documentType: "CC", documentNumber: DOC, clientEventId: null });
    const [dump] = await withTenantContext(ctx, (tx) =>
      tx.execute<{ dump: string }>(sql`select to_jsonb(v)::text as dump from visitor_log v where v.id = ${row.id}`),
    );
    const text = dump?.dump ?? "";
    expect(text.length).toBeGreaterThan(0);
    expectNoCanary(text);
  });

  test("a pre-authorization row and its event hold no document column at all", async () => {
    const unitId = SEED_UNITS["1204"];
    const res = await app.handle(
      new Request("http://localhost/v1/porteria/visits", {
        method: "POST",
        headers: { "x-coproperty-id": DEV_COPROPERTY_A, "x-dev-user-id": DEV_USER_ALPHA, "content-type": "application/json" },
        body: JSON.stringify({
          kind: "pre_registered",
          unit_id: unitId,
          visitor_name: "Ana Canario",
          valid_from: new Date(Date.now() + 86_400_000).toISOString(),
          valid_to: new Date(Date.now() + 2 * 86_400_000).toISOString(),
        }),
      }),
    );
    expect(res.status).toBe(201);
    const [dump] = await db.execute<{ dump: string }>(
      sql`select (select to_jsonb(v)::text from visits v where v.coproperty_id = ${DEV_COPROPERTY_A} order by v.created_at desc limit 1) as dump`,
    );
    expect(JSON.stringify(dump)).not.toMatch(/document/i);
    expectNoCanary(String(dump?.dump ?? ""));
  });

  test("the response and the console of a walk-in carry no clear document number", async () => {
    const methods = ["log", "info", "warn", "error", "debug"] as const;
    const captured: unknown[] = [];
    const spies = methods.map((m) => spyOn(console, m).mockImplementation((...args: unknown[]) => void captured.push(args)));
    let text = "";
    try {
      const res = await app.handle(
        new Request("http://localhost/v1/porteria/visits", {
          method: "POST",
          headers: { "x-coproperty-id": DEV_COPROPERTY_A, "x-dev-user-id": DEV_USER_DELTA, "content-type": "application/json" },
          body: JSON.stringify({ visitor_name: "Ana Canario", document_number: DOC }),
        }),
      );
      text = await res.text();
    } finally {
      for (const s of spies) s.mockRestore();
    }
    expect(text).not.toContain(DOC);
    expect(JSON.stringify(captured)).not.toContain(DOC);
  });

  test("a sealed value copied into another row does not open (AAD binds the row id)", async () => {
    const { row } = await registerWalkIn(ctx, { visitorName: "Copia", documentType: "CC", documentNumber: DOC, clientEventId: null });
    expect(await openWalkInDocumentNumber(ctx, row.id)).toBe(DOC);
    const other = await registerWalkIn(ctx, { visitorName: "Otra", documentType: "CC", documentNumber: "1234567", clientEventId: null });
    // Owner-level copy. The append-only guard is bypassed only for this test, inside its own transaction.
    await ownerTx(DEV_COPROPERTY_A, async (tx) => {
      // The owner cannot set session_replication_role (CI runs the owner as a non-superuser), so the guard is disabled
      // for this transaction only; DDL is transactional, and it is enabled again before the commit.
      await tx.execute(sql`alter table visitor_log disable trigger visitor_log_guard`);
      await tx.execute(sql`
        update visitor_log set document_number_enc = (select document_number_enc from visitor_log where id = ${row.id})
        where id = ${other.row.id}
      `);
      await tx.execute(sql`alter table visitor_log enable trigger visitor_log_guard`);
    });
    await expect(openWalkInDocumentNumber(ctx, other.row.id)).rejects.toThrow(/authentication failed/);
  });
});
