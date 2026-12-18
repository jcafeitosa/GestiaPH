// Contract conformance for platform sales (M61) and onboarding (M62): each route's success path is parsed by its
// response schema, request fixtures are parsed by their body or query schema, and each write route has one
// invalid-input case answering 4xx. Gated on TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { platformRoleGrants, user } from "../../db/schema.ts";
import {
  onboardingChecklistItemSchema,
  onboardingRunDetailSchema,
  onboardingRunReadySchema,
  onboardingRunStartBodySchema,
  onboardingRunStartedSchema,
  onboardingStepRetriedSchema,
  salesContactRevealBodySchema,
  salesContactRevealSchema,
  salesLeadCreateBodySchema,
  salesLeadCreatedSchema,
  salesLeadStageBodySchema,
  salesLeadStageChangedSchema,
  salesLeadWinBodySchema,
  salesLeadWonSchema,
  salesPipelineQuerySchema,
  salesPipelineSchema,
  salesProposalCreateBodySchema,
  salesProposalCreatedSchema,
  salesProposalListSchema,
  salesProposalStatusBodySchema,
  salesProposalStatusChangedSchema,
} from "@gestiaph/contracts/platform-sales";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const RUN = crypto.randomUUID().slice(0, 8);

describe.skipIf(!enabled)("platform sales and onboarding contracts (Postgres)", () => {
  const salesId = crypto.randomUUID();
  const operatorId = crypto.randomUUID();
  const supportId = crypto.randomUUID();
  const app = createApp();

  function call(path: string, userId: string, init: { method?: string; body?: unknown; key?: string } = {}): Promise<Response> {
    const headers = new Headers({ "x-dev-user-id": userId });
    if (init.body !== undefined) headers.set("content-type", "application/json");
    if (init.key) headers.set("idempotency-key", init.key);
    return Promise.resolve(
      app.handle(
        new Request(`http://localhost${path}`, {
          method: init.method ?? "GET",
          body: init.body === undefined ? undefined : JSON.stringify(init.body),
          headers,
        }),
      ),
    );
  }
  const post = (path: string, userId: string, body?: unknown, key?: string) =>
    call(path, userId, { method: "POST", body, key });
  const patch = (path: string, userId: string, body: unknown) => call(path, userId, { method: "PATCH", body });

  /** Ids shared across the flow: lead -> proposal -> won account -> onboarding run. */
  let leadId = "";
  let proposalId = "";
  let accountId = "";
  let runId = "";

  beforeAll(async () => {
    const now = new Date();
    const mk = (id: string) => ({ id, name: "Prueba L0", email: `${id}@test.local`, emailVerified: true, twoFactorEnabled: true, createdAt: now, updatedAt: now });
    await db.insert(user).values([mk(salesId), mk(operatorId), mk(supportId)]);
    await db.insert(platformRoleGrants).values([
      { userId: salesId, role: "platform_sales" },
      { userId: operatorId, role: "platform_operator" },
      { userId: supportId, role: "platform_support" },
    ]);
  });

  test("POST /v1/platform/sales/leads: request fixture matches the body schema; 201 matches the response", async () => {
    const body = salesLeadCreateBodySchema.parse({
      company_name: `Administración Contrato ${RUN}`,
      contact_name: "Marta Díaz",
      contact_email: `Marta.${RUN}@Prueba.test`,
      source: "event",
    });
    const res = await post("/v1/platform/sales/leads", salesId, body);
    expect(res.status).toBe(201);
    const parsed = salesLeadCreatedSchema.parse(await res.json());
    leadId = parsed.lead.id;
  });

  test("POST /v1/platform/sales/leads: a lead without a company is a 4xx", async () => {
    const res = await post("/v1/platform/sales/leads", salesId, {
      company_name: "",
      contact_name: "Marta Díaz",
      contact_email: `x.${RUN}@prueba.test`,
      source: "event",
    });
    expect(res.status).toBe(422);
  });

  test("PATCH /v1/platform/sales/leads/:id/stage: new -> qualified parses; a bogus stage is a 4xx", async () => {
    const ok = await patch(`/v1/platform/sales/leads/${leadId}/stage`, salesId, salesLeadStageBodySchema.parse({ stage: "qualified" }));
    expect(ok.status).toBe(200);
    salesLeadStageChangedSchema.parse(await ok.json());
    expect((await patch(`/v1/platform/sales/leads/${leadId}/stage`, salesId, { stage: "archived" })).status).toBe(422);
  });

  test("GET /v1/platform/sales/pipeline: query fixture matches; response parses, with masked contacts", async () => {
    const query = salesPipelineQuerySchema.parse({ stage: "qualified" });
    const res = await call(`/v1/platform/sales/pipeline?stage=${query.stage}`, operatorId);
    expect(res.status).toBe(200);
    const parsed = salesPipelineSchema.parse(await res.json());
    expect(parsed.leads.length).toBeGreaterThan(0);
    expect(JSON.stringify(parsed)).not.toContain(`marta.${RUN}@prueba.test`);
  });

  test("POST /v1/platform/sales/leads/:id/proposals: fixture parses; 201 matches; an unknown plan is a 4xx", async () => {
    const body = salesProposalCreateBodySchema.parse({ plan_code: "pro", amount_minor: 150_000_000 });
    const res = await post(`/v1/platform/sales/leads/${leadId}/proposals`, salesId, body);
    expect(res.status).toBe(201);
    const parsed = salesProposalCreatedSchema.parse(await res.json());
    proposalId = parsed.proposal.id;
    expect((await post(`/v1/platform/sales/leads/${leadId}/proposals`, salesId, { plan_code: "enterprise" })).status).toBe(422);
  });

  test("GET /v1/platform/sales/leads/:id/proposals: the list parses", async () => {
    const res = await call(`/v1/platform/sales/leads/${leadId}/proposals`, operatorId);
    expect(res.status).toBe(200);
    expect(salesProposalListSchema.parse(await res.json()).proposals.length).toBeGreaterThan(0);
  });

  test("PATCH /v1/platform/sales/proposals/:id/status: draft -> sent parses; a bogus status is a 4xx", async () => {
    const body = salesProposalStatusBodySchema.parse({ status: "sent" });
    const res = await patch(`/v1/platform/sales/proposals/${proposalId}/status`, salesId, body);
    expect(res.status).toBe(200);
    salesProposalStatusChangedSchema.parse(await res.json());
    expect((await patch(`/v1/platform/sales/proposals/${proposalId}/status`, salesId, { status: "signed" })).status).toBe(422);
  });

  test("POST /v1/platform/sales/leads/:id/contact-reveal: fixture parses; the full contact is revealed; a short reason is a 4xx", async () => {
    const body = salesContactRevealBodySchema.parse({ reason: "Llamada de seguimiento a la administración" });
    const res = await post(`/v1/platform/sales/leads/${leadId}/contact-reveal`, salesId, body);
    expect(res.status).toBe(200);
    const parsed = salesContactRevealSchema.parse(await res.json());
    expect(parsed.lead.contact_email).toBe(`marta.${RUN}@prueba.test`);
    expect((await post(`/v1/platform/sales/leads/${leadId}/contact-reveal`, salesId, { reason: "corto" })).status).toBe(422);
  });

  test("POST /v1/platform/sales/leads/:id/won: the lead must be in proposal; the response parses with a provisioning account", async () => {
    expect((await patch(`/v1/platform/sales/leads/${leadId}/stage`, salesId, { stage: "proposal" })).status).toBe(200);
    const body = salesLeadWinBodySchema.parse({ plan_code: "basic" });
    const res = await post(`/v1/platform/sales/leads/${leadId}/won`, salesId, body);
    expect(res.status).toBe(201);
    const parsed = salesLeadWonSchema.parse(await res.json());
    accountId = parsed.account.id;
    expect((await post(`/v1/platform/sales/leads/${leadId}/won`, salesId, { plan_code: "gold" })).status).toBe(422);
  });

  test("POST /v1/platform/onboarding/runs: fixture parses; 201 on start, 200 with replayed true on the same key", async () => {
    const key = `onb-${RUN}-start`;
    const body = onboardingRunStartBodySchema.parse({ account_id: accountId });
    const created = await post("/v1/platform/onboarding/runs", operatorId, body, key);
    expect(created.status).toBe(201);
    const started = onboardingRunStartedSchema.parse(await created.json());
    expect(started.replayed).toBe(false);
    runId = started.run.id;

    const replay = await post("/v1/platform/onboarding/runs", operatorId, body, key);
    expect(replay.status).toBe(200);
    expect(onboardingRunStartedSchema.parse(await replay.json()).replayed).toBe(true);

    expect((await post("/v1/platform/onboarding/runs", operatorId, { account_id: "no-es-uuid" }, `onb-${RUN}-bad`)).status).toBe(422);
  });

  test("GET /v1/platform/onboarding/runs/:id: the run detail parses; support may read it", async () => {
    const res = await call(`/v1/platform/onboarding/runs/${runId}`, supportId);
    expect(res.status).toBe(200);
    const parsed = onboardingRunDetailSchema.parse(await res.json());
    // STEP_CODES (onboarding.ts:29) has nine steps. migration_completed is listed and never done.
    expect(parsed.steps).toHaveLength(9);
  });

  test("POST /v1/platform/onboarding/runs/:id/ready: incomplete steps and checklist are a 422", async () => {
    const res = await post(`/v1/platform/onboarding/runs/${runId}/ready`, operatorId);
    expect(res.status).toBe(422);
  });

  test("POST /v1/platform/onboarding/runs/:id/steps/:code/retry: a wired step parses as done; a missing key is a 4xx", async () => {
    const res = await post(`/v1/platform/onboarding/runs/${runId}/steps/account_linked/retry`, operatorId, undefined, `step-${RUN}-1`);
    expect(res.status).toBe(200);
    const parsed = onboardingStepRetriedSchema.parse(await res.json());
    expect(parsed.step.status).toBe("done");
    expect((await post(`/v1/platform/onboarding/runs/${runId}/steps/account_linked/retry`, operatorId)).status).toBe(400);
  });

  test("POST /v1/platform/onboarding/runs/:id/checklist/:item: each item parses; admin_accepted needs the acceptance", async () => {
    const refused = await post(`/v1/platform/onboarding/runs/${runId}/checklist/admin_accepted`, operatorId);
    expect(refused.status).toBe(409);
    for (const item of ["units_checked", "sedes_checked", "go_live_reviewed"]) {
      const res = await post(`/v1/platform/onboarding/runs/${runId}/checklist/${item}`, operatorId);
      expect(res.status).toBe(200);
      onboardingChecklistItemSchema.parse(await res.json());
    }
    expect((await post(`/v1/platform/onboarding/runs/${runId}/checklist/bogus`, operatorId)).status).toBe(404);
  });

  test("POST /v1/platform/onboarding/runs/:id/ready: once every step and item is complete, the run parses as ready", async () => {
    // The other steps are completed directly under the operator's RLS scope, with a seeded acceptance (#301).
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      await tx.execute(sql`
        update platform_onboarding_step set status = 'done'
        where run_id = ${runId} and step_code <> 'account_linked'
      `);
      await tx.execute(sql`
        insert into platform_admin_invitation (account_id, email, token_hash, created_by, expires_at)
        values (${accountId}, 'admin@test.local', repeat('c', 64), ${operatorId}, now() + interval '1 day')
      `);
      await tx.execute(sql`
        insert into platform_admin_acceptance
          (account_id, invitation_id, accepted_by_user_id, accepted_by_email, terms_version, dpa_version, ip_address, user_agent, payload_hash)
        select account_id, id, ${operatorId}, email, '2026-12-14', '2026-12-14', '127.0.0.1', 'test', repeat('d', 64)
        from platform_admin_invitation where account_id = ${accountId} and status = 'pending' limit 1
      `);
    });
    expect((await post(`/v1/platform/onboarding/runs/${runId}/checklist/admin_accepted`, operatorId)).status).toBe(200);
    const res = await post(`/v1/platform/onboarding/runs/${runId}/ready`, operatorId);
    expect(res.status).toBe(200);
    expect(onboardingRunReadySchema.parse(await res.json()).run.status).toBe("ready");
  });
});
