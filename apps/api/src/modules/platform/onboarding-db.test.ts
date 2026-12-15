// M62 onboarding against Postgres: start, idempotent retry, checklist gate, ready, isolation, failure keeps provisioning.
// Gated on TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { platformRoleGrants, user } from "../../db/schema.ts";
import { loadWompiConfigFromEnv } from "../../wompi/config.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("M62 onboarding (Postgres)", () => {
  const operatorId = crypto.randomUUID();
  const supportId = crypto.randomUUID();
  const clientId = crypto.randomUUID();
  const accountId = crypto.randomUUID();
  const otherAccountId = crypto.randomUUID();
  const app = createApp();
  const RUN = crypto.randomUUID().slice(0, 8);

  function call(path: string, userId?: string, init: { method?: string; body?: string; key?: string } = {}): Promise<Response> {
    const headers = new Headers();
    if (userId) headers.set("x-dev-user-id", userId);
    if (init.body !== undefined) headers.set("content-type", "application/json");
    if (init.key) headers.set("idempotency-key", init.key);
    return Promise.resolve(app.handle(new Request(`http://localhost${path}`, { method: init.method, body: init.body, headers })));
  }
  const post = (path: string, userId: string, body: unknown, key?: string) =>
    call(path, userId, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body), key });

  beforeAll(async () => {
    const now = new Date();
    const mk = (id: string) => ({ id, name: "Prueba L0", email: `${id}@test.local`, emailVerified: true, twoFactorEnabled: true, createdAt: now, updatedAt: now });
    await db.insert(user).values([mk(operatorId), mk(supportId), mk(clientId)]);
    await db.insert(platformRoleGrants).values([
      { userId: operatorId, role: "platform_operator" },
      { userId: supportId, role: "platform_support" },
    ]);
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      await tx.execute(sql`
        insert into platform_client_account (id, kind, status, plan_code, country_code)
        values (${accountId}, 'coproperty', 'provisioning', 'basic', 'CO'),
               (${otherAccountId}, 'coproperty', 'provisioning', 'basic', 'CO')
      `);
    });
  });

  /** Reads one account status as the operator (the table is RLS-scoped; an unscoped read sees no row under the owner role). */
  async function accountStatus(id: string): Promise<string | undefined> {
    return db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      const rows = await tx.execute(sql`select status from platform_client_account where id = ${id}`);
      return (rows as unknown as { status: string }[])[0]?.status;
    });
  }

  let runId = "";
  const key = `onb-${RUN}-start`;

  test("starting a run needs an Idempotency-Key and a provisioning account", async () => {
    expect((await post("/v1/platform/onboarding/runs", operatorId, { account_id: accountId })).status).toBe(400);
    expect((await post("/v1/platform/onboarding/runs", operatorId, { account_id: "no-es-uuid" }, key)).status).toBe(422);
    const res = await post("/v1/platform/onboarding/runs", operatorId, { account_id: accountId }, key);
    expect(res.status).toBe(201);
    runId = ((await res.json()) as { run: { id: string } }).run.id;
  });

  test("a repeated key replays the same run; a second run for the account is 409", async () => {
    const replay = await post("/v1/platform/onboarding/runs", operatorId, { account_id: accountId }, key);
    expect(replay.status).toBe(200);
    expect(((await replay.json()) as { replayed: boolean }).replayed).toBe(true);
    expect((await post("/v1/platform/onboarding/runs", operatorId, { account_id: accountId }, `onb-${RUN}-other`)).status).toBe(409);
  });

  test("T-1: repeating a done step replays and does not add work", async () => {
    const k = `onb-${RUN}-link`;
    const first = await post(`/v1/platform/onboarding/runs/${runId}/steps/account_linked/retry`, operatorId, undefined, k);
    expect(first.status).toBe(200);
    const again = await post(`/v1/platform/onboarding/runs/${runId}/steps/account_linked/retry`, operatorId, undefined, k);
    expect(((await again.json()) as { replayed: boolean }).replayed).toBe(true);
    const other = await post(`/v1/platform/onboarding/runs/${runId}/steps/account_linked/retry`, operatorId, undefined, `onb-${RUN}-x2`);
    expect(other.status).toBe(409);
  });

  test("T-4 / RN-4: a step whose prerequisite is missing fails and the account stays in provisioning", async () => {
    const res = await post(`/v1/platform/onboarding/runs/${runId}/steps/admin_invited/retry`, operatorId, undefined, `onb-${RUN}-admin`);
    const body = (await res.json()) as { step: { status: string; last_error_code: string } };
    expect(body.step.status).toBe("failed");
    // tenant_created has not linked a shell to this account yet: the invitation needs it (ADR-050).
    expect(body.step.last_error_code).toBe("tenant_not_created");
    expect(await accountStatus(accountId)).toBe("provisioning");
  });

  test("T-3 / RN-3: ready with an incomplete run answers 422 and lists what is missing", async () => {
    const res = await post(`/v1/platform/onboarding/runs/${runId}/ready`, operatorId, undefined);
    expect(res.status).toBe(422);
    const body = (await res.json()) as { missing: { steps: string[]; checklist: string[] } };
    expect(body.missing.steps).toContain("tenant_created");
    expect(body.missing.checklist).toContain("admin_accepted");
  });

  test("the checklist can be completed except admin_accepted, which needs the real acceptance", async () => {
    const refused = await post(`/v1/platform/onboarding/runs/${runId}/checklist/admin_accepted`, operatorId, undefined);
    expect(refused.status).toBe(409);
    expect(((await refused.json()) as { error: string }).error).toBe("admin_acceptance_required");
    for (const item of ["units_checked", "sedes_checked", "go_live_reviewed"]) {
      expect((await post(`/v1/platform/onboarding/runs/${runId}/checklist/${item}`, operatorId, undefined)).status).toBe(200);
    }
    expect((await post(`/v1/platform/onboarding/runs/${runId}/ready`, operatorId, undefined)).status).toBe(422);
  });

  test("T-5: support reads the run; a client user cannot (403)", async () => {
    const read = await call(`/v1/platform/onboarding/runs/${runId}`, supportId);
    expect(read.status).toBe(200);
    const body = (await read.json()) as { steps: unknown[]; checklist: unknown[] };
    expect(body.steps.length).toBe(9);
    expect((await call(`/v1/platform/onboarding/runs/${runId}`, clientId)).status).toBe(403);
  });

  test("ready succeeds once every step is done: account becomes active and the event is written", async () => {
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      await tx.execute(sql`
        update platform_onboarding_step set status = 'done'
        where run_id = ${runId} and step_code <> 'account_linked'
      `);
      // #301: admin_accepted needs a stored acceptance; the owner seeds one for this ready-path test.
      await tx.execute(sql`
        insert into platform_admin_invitation (account_id, email, token_hash, created_by, expires_at)
        values (${accountId}, 'admin@test.local', repeat('a', 64), ${operatorId}, now() + interval '1 day')
      `);
      await tx.execute(sql`
        insert into platform_admin_acceptance
          (account_id, invitation_id, accepted_by_user_id, accepted_by_email, terms_version, dpa_version, ip_address, user_agent, payload_hash)
        select account_id, id, ${operatorId}, email, '2026-12-14', '2026-12-14', '127.0.0.1', 'test', repeat('b', 64)
        from platform_admin_invitation where account_id = ${accountId} limit 1
      `);
    });
    expect((await post(`/v1/platform/onboarding/runs/${runId}/checklist/admin_accepted`, operatorId, undefined)).status).toBe(200);
    const res = await post(`/v1/platform/onboarding/runs/${runId}/ready`, operatorId, undefined);
    expect(res.status).toBe(200);
    expect(await accountStatus(accountId)).toBe("active");
    const n = await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      const rows = await tx.execute(sql`
        select count(*)::int as n from platform_outbox_event
        where topic = 'platform.onboarding.ready' and payload->>'run_id' = ${runId}
      `);
      return (rows as unknown as { n: number }[])[0]?.n;
    });
    expect(n).toBe(1);
  });

  test("a run that is ready cannot be changed again (409)", async () => {
    expect((await post(`/v1/platform/onboarding/runs/${runId}/ready`, operatorId, undefined)).status).toBe(409);
    expect((await post(`/v1/platform/onboarding/runs/${runId}/checklist/admin_accepted`, operatorId, undefined)).status).toBe(409);
    // #408 (review): cancelling a ready run is refused, either outcome.
    expect((await post(`/v1/platform/onboarding/runs/${runId}/cancel`, operatorId, { outcome: "cancelled" })).status).toBe(409);
    expect((await post(`/v1/platform/onboarding/runs/${runId}/cancel`, operatorId, { outcome: "failed" })).status).toBe(409);
  });

  test("#409: Wompi/DIAN/users/M31 steps are honest - pending_configuration, never fake done", async () => {
    const started = await post("/v1/platform/onboarding/runs", operatorId, { account_id: otherAccountId }, `onb-${RUN}-s2`);
    expect(started.status).toBe(201);
    const run2 = ((await started.json()) as { run: { id: string } }).run.id;
    const read = await call(`/v1/platform/onboarding/runs/${run2}`, operatorId);
    const codes = (((await read.json()) as { steps: { step_code: string }[] }).steps ?? []).map((s) => s.step_code);
    for (const code of ["payments_configured", "fiscal_configured", "users_invited", "migration_completed"]) {
      expect(codes).toContain(code);
    }
    const fiscal = await post(`/v1/platform/onboarding/runs/${run2}/steps/fiscal_configured/retry`, operatorId, undefined, `onb-${RUN}-fiscal`);
    expect(((await fiscal.json()) as { step: { status: string; last_error_code: string } }).step).toMatchObject({
      status: "failed",
      last_error_code: "pending_configuration",
    });
    const users = await post(`/v1/platform/onboarding/runs/${run2}/steps/users_invited/retry`, operatorId, undefined, `onb-${RUN}-users`);
    expect(((await users.json()) as { step: { status: string; last_error_code: string } }).step).toMatchObject({
      status: "failed",
      last_error_code: "users_not_invited",
    });
    const migration = await post(`/v1/platform/onboarding/runs/${run2}/steps/migration_completed/retry`, operatorId, undefined, `onb-${RUN}-mig`);
    expect(((await migration.json()) as { step: { status: string; last_error_code: string } }).step).toMatchObject({
      status: "failed",
      last_error_code: "pending_configuration",
    });
    const payments = await post(`/v1/platform/onboarding/runs/${run2}/steps/payments_configured/retry`, operatorId, undefined, `onb-${RUN}-pay`);
    const pay = ((await payments.json()) as { step: { status: string; last_error_code: string | null } }).step;
    // Env-driven: configured Wompi means done; unset keys must stay pending_configuration (never fake success).
    if (loadWompiConfigFromEnv()) expect(pay.status).toBe("done");
    else expect(pay).toMatchObject({ status: "failed", last_error_code: "pending_configuration" });

    // #408 (review): a done step survives the cancel - no destructive rollback of completed work (D-9).
    const linked = await post(`/v1/platform/onboarding/runs/${run2}/steps/account_linked/retry`, operatorId, undefined, `onb-${RUN}-link2`);
    expect(((await linked.json()) as { step: { status: string } }).step.status).toBe("done");

    // #408: cancel as failed frees the account (still provisioning) and cancels unfinished steps.
    const closed = await post(`/v1/platform/onboarding/runs/${run2}/cancel`, operatorId, { outcome: "failed" });
    expect(closed.status).toBe(200);
    expect(await closed.json()).toMatchObject({ run: { status: "failed" }, replayed: false });
    expect(await accountStatus(otherAccountId)).toBe("provisioning");
    const after = (((await (await call(`/v1/platform/onboarding/runs/${run2}`, operatorId)).json()) as {
      run: { status: string };
      steps: { step_code: string; status: string }[];
    }));
    expect(after.run.status).toBe("failed");
    expect(after.steps.find((s) => s.step_code === "fiscal_configured")?.status).toBe("cancelled");
    expect(after.steps.find((s) => s.step_code === "account_linked")?.status).toBe("done");
    const replay = await post(`/v1/platform/onboarding/runs/${run2}/cancel`, operatorId, { outcome: "failed" });
    expect(await replay.json()).toMatchObject({ run: { status: "failed" }, replayed: true });
    expect((await post(`/v1/platform/onboarding/runs/${run2}/cancel`, operatorId, { outcome: "cancelled" })).status).toBe(409);
    expect((await post(`/v1/platform/onboarding/runs/${run2}/steps/fiscal_configured/retry`, operatorId, undefined, `onb-${RUN}-late`)).status).toBe(409);

    // The freed slot accepts a fresh run; cancelling with no body defaults to cancelled.
    const fresh = await post("/v1/platform/onboarding/runs", operatorId, { account_id: otherAccountId }, `onb-${RUN}-s3`);
    expect(fresh.status).toBe(201);
    const run3 = ((await fresh.json()) as { run: { id: string } }).run.id;
    expect((await post(`/v1/platform/onboarding/runs/${run3}/cancel`, operatorId, { outcome: "bogus" })).status).toBe(400);
    const defaulted = await post(`/v1/platform/onboarding/runs/${run3}/cancel`, operatorId, undefined);
    expect(await defaulted.json()).toMatchObject({ run: { status: "cancelled" }, replayed: false });
  });

  test("an account not in provisioning cannot start a run", async () => {
    const res = await post("/v1/platform/onboarding/runs", operatorId, { account_id: crypto.randomUUID() }, `onb-${RUN}-none`);
    expect(res.status).toBe(404);
    expect((await post("/v1/platform/onboarding/runs", supportId, { account_id: otherAccountId }, `onb-${RUN}-sup`)).status).toBe(403);
  });
});
