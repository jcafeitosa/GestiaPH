// M62 onboarding steps #300 and the administrator acceptance #301 against Postgres: the invitation is created by
// the admin_invited step, the invited administrator accepts terms + DPA, and only then admin_accepted is markable.
// units_imported and sedes_configured observe the tenant counts through the definer function (ADR-050).
// Gated on TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { readFile } from "node:fs/promises";
import { sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { platformRoleGrants, user } from "../../db/schema.ts";
import { env } from "../../env.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies } from "../../tenant/owner-write.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("M62 onboarding steps + admin acceptance (Postgres)", () => {
  const operatorId = crypto.randomUUID();
  const adminId = crypto.randomUUID();
  const otherId = crypto.randomUUID();
  const accountId = crypto.randomUUID();
  const mcId = crypto.randomUUID();
  const coId = crypto.randomUUID();
  const RUN = crypto.randomUUID().slice(0, 8);
  const ADMIN_EMAIL = `admin-${RUN}@acme.test`;
  const app = createApp();

  function call(path: string, userId?: string, init: { method?: string; body?: string; key?: string } = {}): Promise<Response> {
    const headers = new Headers();
    if (userId) headers.set("x-dev-user-id", userId);
    if (init.body !== undefined) headers.set("content-type", "application/json");
    if (init.key) headers.set("idempotency-key", init.key);
    return Promise.resolve(app.handle(new Request(`http://localhost${path}`, { method: init.method, body: init.body, headers })));
  }
  const post = (path: string, userId: string, body?: unknown, key?: string) =>
    call(path, userId, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body), key });

  /** The raw invitation token only exists in the sent e-mail; the test reads the local outbox like the invitee would. */
  async function invitationTokenFor(email: string): Promise<string> {
    const lines = (await readFile(env.EMAIL_OUTBOX_FILE, "utf8")).split("\n").filter(Boolean);
    for (const line of lines.reverse()) {
      const message = JSON.parse(line) as { to?: string; invitationUrl?: string };
      if (message.to !== email || !message.invitationUrl) continue;
      const token = new URL(message.invitationUrl).searchParams.get("token");
      if (token) return token;
    }
    throw new Error(`no invitation e-mail for ${email}`);
  }

  let runId = "";

  beforeAll(async () => {
    const now = new Date();
    const mk = (id: string, email: string) => ({ id, name: "Prueba M62", email, emailVerified: true, twoFactorEnabled: true, createdAt: now, updatedAt: now });
    await db.insert(user).values([mk(operatorId, `${operatorId}@test.local`), mk(adminId, ADMIN_EMAIL), mk(otherId, `other-${RUN}@test.local`)]);
    await db.insert(platformRoleGrants).values([{ userId: operatorId, role: "platform_operator" }]);
    await ownerInsertManagementCompanies({ id: mcId, legalName: "Acme Administraciones" });
    await ownerInsertCoproperties([{ id: coId, managementCompanyId: mcId, displayName: "Conjunto Acme", countryCode: "CO" }]);
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      const lead = await tx.execute(sql`
        insert into platform_lead (company_name, contact_name, contact_email, source, stage, owner_id, country_code)
        values ('Acme Administraciones', 'Admin Acme', ${ADMIN_EMAIL}, 'referral', 'won', ${operatorId}, 'CO')
        returning id
      `);
      const leadId = (lead as unknown as { id: string }[])[0]?.id;
      await tx.execute(sql`
        insert into platform_client_account (id, kind, ref_id, status, plan_code, country_code, won_lead_id)
        values (${accountId}, 'management_company', ${mcId}, 'provisioning', 'basic', 'CO', ${leadId})
      `);
    });
    const started = await post("/v1/platform/onboarding/runs", operatorId, { account_id: accountId }, `onb-${RUN}-start`);
    expect(started.status).toBe(201);
    runId = ((await started.json()) as { run: { id: string } }).run.id;
  });

  test("tenant_created and admin_invited are wired: the invitation is created for the won lead's contact", async () => {
    const linked = await post(`/v1/platform/onboarding/runs/${runId}/steps/account_linked/retry`, operatorId, undefined, `onb-${RUN}-link`);
    expect(((await linked.json()) as { step: { status: string } }).step.status).toBe("done");
    const tenant = await post(`/v1/platform/onboarding/runs/${runId}/steps/tenant_created/retry`, operatorId, undefined, `onb-${RUN}-tenant`);
    expect(((await tenant.json()) as { step: { status: string } }).step.status).toBe("done");

    const invited = await post(`/v1/platform/onboarding/runs/${runId}/steps/admin_invited/retry`, operatorId, undefined, `onb-${RUN}-invite`);
    expect(((await invited.json()) as { step: { status: string } }).step.status).toBe("done");

    const rows = await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      return tx.execute(sql`select email, status from platform_admin_invitation where account_id = ${accountId}`);
    });
    expect((rows as unknown as { email: string; status: string }[])[0]).toMatchObject({ email: ADMIN_EMAIL, status: "pending" });
  });

  test("admin_accepted is refused until the invited administrator accepts terms and DPA", async () => {
    const refused = await post(`/v1/platform/onboarding/runs/${runId}/checklist/admin_accepted`, operatorId);
    expect(refused.status).toBe(409);
    expect(((await refused.json()) as { error: string }).error).toBe("admin_acceptance_required");

    const token = await invitationTokenFor(ADMIN_EMAIL);
    // A wrong identity gets the same answer as an unknown token.
    const wrong = await post("/v1/onboarding/admin-invitation/accept", otherId, { token, terms_version: "2026-12-14", dpa_version: "2026-12-14" });
    expect(wrong.status).toBe(404);
    // An old version is refused, not silently accepted.
    const oldVersion = await post("/v1/onboarding/admin-invitation/accept", adminId, { token, terms_version: "2025-01-01", dpa_version: "2026-12-14" });
    expect(oldVersion.status).toBe(400);

    const accepted = await post("/v1/onboarding/admin-invitation/accept", adminId, { token, terms_version: "2026-12-14", dpa_version: "2026-12-14" });
    expect(accepted.status).toBe(201);
    const body = (await accepted.json()) as { accepted: boolean; account_id: string };
    expect(body).toMatchObject({ accepted: true, account_id: accountId });
    // The invitation is consumed: a second accept is not found.
    expect((await post("/v1/onboarding/admin-invitation/accept", adminId, { token, terms_version: "2026-12-14", dpa_version: "2026-12-14" })).status).toBe(404);

    const rows = await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      return tx.execute(sql`
        select terms_version, dpa_version, ip_address, payload_hash, accepted_by_user_id
        from platform_admin_acceptance where account_id = ${accountId}
      `);
    });
    const [acceptance] = rows as unknown as Record<string, string>[];
    expect(acceptance).toMatchObject({ terms_version: "2026-12-14", dpa_version: "2026-12-14", accepted_by_user_id: adminId });
    expect(acceptance?.payload_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(acceptance?.ip_address).toBeTruthy();

    expect((await post(`/v1/platform/onboarding/runs/${runId}/checklist/admin_accepted`, operatorId)).status).toBe(200);
  });

  test("units_imported and sedes_configured observe the tenant counts (ADR-050)", async () => {
    const before = await post(`/v1/platform/onboarding/runs/${runId}/steps/units_imported/retry`, operatorId, undefined, `onb-${RUN}-units-1`);
    expect(((await before.json()) as { step: { status: string; last_error_code: string } }).step).toMatchObject({ status: "failed", last_error_code: "units_not_imported" });

    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.coproperty_id', ${coId}, true)`);
      await tx.execute(sql`
        insert into unit (coproperty_id, country_code, unit_code, unit_type, kind_code)
        values (${coId}, 'CO', ${`101-${RUN}`}, 'apartamento', 'apartamento')
      `);
    });
    const after = await post(`/v1/platform/onboarding/runs/${runId}/steps/units_imported/retry`, operatorId, undefined, `onb-${RUN}-units-2`);
    expect(((await after.json()) as { step: { status: string } }).step.status).toBe("done");

    const sedes = await post(`/v1/platform/onboarding/runs/${runId}/steps/sedes_configured/retry`, operatorId, undefined, `onb-${RUN}-sedes`);
    expect(((await sedes.json()) as { step: { status: string } }).step.status).toBe("done");
  });

  test("ready passes once every step and checklist item is complete", async () => {
    // payments_configured, fiscal_configured and users_invited depend on configuration this environment does not have
    // (WOMPI, the FE issuer, invitations). They are marked done directly, as sales-onboarding-contract.test.ts does for
    // the steps it needs. The gate is missingForReady (onboarding.ts), which only checks these steps and the checklist.
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      await tx.execute(sql`
        update platform_onboarding_step set status = 'done'
        where run_id = ${runId} and step_code in ('payments_configured', 'fiscal_configured', 'users_invited')
      `);
    });
    for (const item of ["units_checked", "sedes_checked", "go_live_reviewed"]) {
      expect((await post(`/v1/platform/onboarding/runs/${runId}/checklist/${item}`, operatorId)).status).toBe(200);
    }
    expect((await post(`/v1/platform/onboarding/runs/${runId}/ready`, operatorId)).status).toBe(200);
  });
});
