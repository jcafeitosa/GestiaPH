// RF-027 (#314) + RF-149 (#421) on Postgres (migration 0152), no mocks: real tables, real RLS.
// Proves the fail-closed defaults end to end — flag off blocks the visitor and staff POSTs, the
// default retention policy (no period) purges nothing, and a complete enabled policy anonymises
// access-log rows in place (never deletes) with one `purge.executed` audit record. Synthetic
// intake stays allowed with minimisation: visitor document and staff document are optional.
import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, test } from "bun:test";
import { eq, sql } from "drizzle-orm";
import { createApp } from "../app.ts";
import { Role } from "../auth/roles.ts";
import { db } from "../db/client.ts";
import { coproperties } from "../db/schema.ts";
import { resetOperationsFixtures } from "../modules/operations/fixture-store.ts";
import {
  DEV_COPROPERTY_A,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_DELTA,
  resetDevTenantStore,
} from "../tenant/dev-store.ts";
import { ownerInsertCopropertiesLinked, ownerTx } from "../tenant/owner-write.ts";
import { withTenantContext } from "../tenant/rls.ts";
import type { TenantContext } from "../tenant/types.ts";
import { resolvePersonalDataIntakeMode } from "./personal-data-gate.ts";
import { executeRetentionPurge } from "./retention-store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const app = createApp();

const ctxFor = (copropertyId: string): TenantContext => ({
  userId: DEV_USER_ALPHA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId,
  roles: [Role.ADMIN_PH],
});

function post(path: string, user: string, body: unknown): Request {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: {
      "x-coproperty-id": DEV_COPROPERTY_A,
      "x-dev-user-id": user,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

async function withIntakeFlag(value: string | undefined, fn: () => Promise<void>): Promise<void> {
  const saved = process.env.REAL_PERSONAL_DATA_ENABLED;
  if (value === undefined) delete process.env.REAL_PERSONAL_DATA_ENABLED;
  else process.env.REAL_PERSONAL_DATA_ENABLED = value;
  try {
    await fn();
  } finally {
    if (saved === undefined) delete process.env.REAL_PERSONAL_DATA_ENABLED;
    else process.env.REAL_PERSONAL_DATA_ENABLED = saved;
  }
}

beforeEach(async () => {
  resetDevTenantStore();
  await resetOperationsFixtures();
});

describe.skipIf(!DB_TESTS)("personal-data intake gate (#421, Postgres)", () => {
  test("flag off: visitor POST and staff POST answer 503 and write nothing", async () => {
    const run = randomUUID().slice(0, 8);
    const visitorName = `Ana Gate ${run}`;
    const staffName = `Luis Gate ${run}`;
    await withIntakeFlag("0", async () => {
      const visitor = await app.handle(
        post("/v1/porteria/visits", DEV_USER_DELTA, { visitor_name: visitorName, document_number: "1020304050" }),
      );
      expect(visitor.status).toBe(503);
      expect(await visitor.json()).toMatchObject({ error: "personal_data_intake_disabled" });

      const staff = await app.handle(
        post("/v1/workforce/staff", DEV_USER_ALPHA, { countryCode: "CO", fullName: staffName }),
      );
      expect(staff.status).toBe(503);
      expect(await staff.json()).toMatchObject({ error: "personal_data_intake_disabled" });
    });

    const ctx = ctxFor(DEV_COPROPERTY_A);
    const visitors = await withTenantContext(ctx, (tx) =>
      tx.execute<{ n: number }>(sql`select count(*)::int as n from visitor_log where visitor_name = ${visitorName}`),
    );
    expect(visitors[0]?.n).toBe(0);
    const staff = await withTenantContext(ctx, (tx) =>
      tx.execute<{ n: number }>(sql`select count(*)::int as n from staff_members where full_name = ${staffName}`),
    );
    expect(staff[0]?.n).toBe(0);
  });

  test("synthetic intake: a visitor without a document registers minimised; staff without a document registers", async () => {
    await withIntakeFlag(undefined, async () => {
      const visitor = await app.handle(post("/v1/porteria/visits", DEV_USER_DELTA, { visitor_name: "Ana Sintetica" }));
      expect(visitor.status).toBe(201);
      const created = (await visitor.json()) as { visit: { id: string } };

      const ctx = ctxFor(DEV_COPROPERTY_A);
      const [stored] = await withTenantContext(ctx, (tx) =>
        tx.execute<{ doc_type: string | null; enc: Buffer | null; blind: Buffer | null }>(
          sql`select document_type as doc_type, document_number_enc as enc, document_blind_index as blind
                from visitor_log where id = ${created.visit.id}`,
        ),
      );
      expect(stored).toMatchObject({ doc_type: null, enc: null, blind: null });

      const staff = await app.handle(
        post("/v1/workforce/staff", DEV_USER_ALPHA, { countryCode: "CO", fullName: "Luis Sintetico" }),
      );
      expect(staff.status).toBe(201);
    });
  });

  test("production mode reads the real per-tenant switch from coproperties (default off)", async () => {
    const ctx = ctxFor(DEV_COPROPERTY_A);
    const prod = { nodeEnv: "production", rawFlag: "1" };
    try {
      expect(await resolvePersonalDataIntakeMode(ctx, prod)).toBe("blocked");
      await ownerTx(DEV_COPROPERTY_A, (tx) =>
        tx.update(coproperties).set({ realPersonalDataEnabled: true }).where(eq(coproperties.id, DEV_COPROPERTY_A)),
      );
      expect(await resolvePersonalDataIntakeMode(ctx, prod)).toBe("real");
    } finally {
      await ownerTx(DEV_COPROPERTY_A, (tx) =>
        tx.update(coproperties).set({ realPersonalDataEnabled: false }).where(eq(coproperties.id, DEV_COPROPERTY_A)),
      );
    }
  });
});

describe.skipIf(!DB_TESTS)("retention purge executor (#314, Postgres)", () => {
  // A dedicated coproperty keeps its audit chain out of the shared fixtures.
  const COP = randomUUID();
  const ctx = ctxFor(COP);
  const oldOccurrence = new Date(Date.now() - 200 * 24 * 3600 * 1000);

  async function insertAccessRow(): Promise<string> {
    const id = randomUUID();
    await withTenantContext(ctx, (tx) =>
      tx.execute(sql`
        insert into access_audit_log (id, user_id, coproperty_id, action, country_code, ip_address, details, occurred_at)
        values (${id}::uuid, '11111111-1111-4111-8111-111111111111', ${COP}::uuid, 'coproperty.switch', 'CO',
                '190.84.12.201', jsonb_build_object('note', 'personal'), ${oldOccurrence.toISOString()}::timestamptz)`),
    );
    return id;
  }

  async function setPolicy(category: string, set: string): Promise<void> {
    await db.execute(sql`update retention_policy set ${sql.raw(set)} where country_code = 'CO' and category = ${category}`);
  }

  async function storedRow(id: string) {
    const [row] = await withTenantContext(ctx, (tx) =>
      tx.execute<{ user_id: string; ip: string | null; details: unknown; purged_at: Date | null }>(
        sql`select user_id, ip_address as ip, details, purged_at from access_audit_log where id = ${id}`,
      ),
    );
    return row;
  }

  beforeEach(async () => {
    resetDevTenantStore();
    await ownerInsertCopropertiesLinked([
      { id: COP, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Retencion Gate COP", countryCode: "CO" },
    ]);
  });

  test("default policy (no period): nothing is purged, the row is intact", async () => {
    const id = await insertAccessRow();
    const result = await executeRetentionPurge(ctx, "access_auth_log");
    expect(result).toMatchObject({ executed: false, reason: "no_period", anonymized: 0 });
    expect(await storedRow(id)).toMatchObject({ user_id: "11111111-1111-4111-8111-111111111111", ip: "190.84.12.201" });
  });

  test("eligible policy: rows are anonymised in place (never deleted) with one purge.executed audit record", async () => {
    const id = await insertAccessRow();
    try {
      await setPolicy(
        "access_auth_log",
        "period_months = 1, purge_enabled = true, legal_basis_ref = 'test-opinion-ref', action = 'anonymize', legal_hold = false",
      );
      const result = await executeRetentionPurge(ctx, "access_auth_log");
      // At least this test's row (the default-policy test above left its own old row in this tenant).
      expect(result.executed).toBe(true);
      expect(result.reason).toBe("eligible");
      expect(result.anonymized).toBeGreaterThanOrEqual(1);
      if (result.executed) {
        expect(result.event?.type).toBe("purge.executed");
        expect(result.event?.count).toBe(result.anonymized);
      }

      const stored = await storedRow(id);
      expect(stored?.user_id).toBe("purged");
      expect(stored?.ip).toBeNull();
      expect(stored?.details).toBeNull();
      expect(stored?.purged_at).not.toBeNull();

      const audit = await withTenantContext(ctx, (tx) =>
        tx.execute<{ action: string; entity_ref: string }>(
          sql`select action, entity_ref from audit_log where coproperty_id = ${COP} and action = 'purge.executed'`,
        ),
      );
      expect(audit).toHaveLength(1);
      expect(audit[0]).toMatchObject({ entity_ref: "retention:access_auth_log" });

      // A second pass finds nothing left to anonymise and appends no second event.
      const again = await executeRetentionPurge(ctx, "access_auth_log");
      expect(again).toMatchObject({ executed: true, anonymized: 0 });
    } finally {
      await setPolicy(
        "access_auth_log",
        "period_months = null, purge_enabled = false, legal_basis_ref = null, legal_hold = false",
      );
    }
  });

  test("missing policy row and unexecutable category refuse closed", async () => {
    try {
      await db.execute(sql`delete from retention_policy where country_code = 'CO' and category = 'staff_member'`);
      expect(await executeRetentionPurge(ctx, "staff_member")).toMatchObject({
        executed: false,
        reason: "no_policy",
      });

      await setPolicy(
        "security_audit",
        "period_months = 1, purge_enabled = true, legal_basis_ref = 'test-opinion-ref', action = 'anonymize', legal_hold = false",
      );
      expect(await executeRetentionPurge(ctx, "security_audit")).toMatchObject({
        executed: false,
        reason: "no_executor",
      });
    } finally {
      await db.execute(sql`
        insert into retention_policy (country_code, category, trigger_kind, action)
        values ('CO','staff_member','manual_review','crypto_shred')
        on conflict (country_code, category) do update
          set period_months = null, legal_basis_ref = null, purge_enabled = false, legal_hold = false,
              trigger_kind = excluded.trigger_kind, action = excluded.action`);
      await setPolicy(
        "security_audit",
        "period_months = null, purge_enabled = false, legal_basis_ref = null, action = 'none', legal_hold = false",
      );
    }
  });
});
