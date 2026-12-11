// M19 AI over HTTP (createApp, dev auth headers), same pattern as polls-http.test.ts.
// Role gates run before any query, so the 403 and 503 matrix needs no database. Budget, ledger and PII cases need
// TEST_DATABASE_URL. The fake provider is injected through the registry and reset after the file.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { aiBudget, aiRun } from "../../db/schema.ts";
import { FakeLlmProvider, type FakeReply } from "../../integrations/ai/fake-provider.ts";
import { configureLlmProvider } from "../../integrations/ai/registry.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import {
  DEV_COPROPERTY_A,
  DEV_USER_ALPHA,
  DEV_USER_DELTA,
  DEV_USER_EPSILON,
  DEV_USER_ETA,
  DEV_USER_GAMMA,
  DEV_USER_IOTA,
  DEV_USER_THETA,
  DEV_USER_ZETA,
} from "../../tenant/dev-store.ts";

const app = createApp();
const enabled = Boolean(process.env.TEST_DATABASE_URL);

function call(method: string, path: string, userId: string, body?: unknown, copropertyId = DEV_COPROPERTY_A) {
  const headers: Record<string, string> = { "x-coproperty-id": copropertyId, "x-dev-user-id": userId };
  if (body !== undefined) headers["content-type"] = "application/json";
  return app.handle(
    new Request(`http://localhost${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

const ask = (userId: string, question = "¿Cuándo abre la piscina?", purpose?: string) =>
  call("POST", "/v1/ai/ask", userId, purpose === undefined ? { question } : { question, purpose });

describe("M19 HTTP: role gates run before any query (no database)", () => {
  const askForbidden: Array<[string, string]> = [
    ["porteria", DEV_USER_DELTA],
    ["revisor_fiscal", DEV_USER_EPSILON],
    ["director", DEV_USER_ETA],
    ["staff", DEV_USER_THETA],
    ["accountant", DEV_USER_IOTA],
    ["residente", DEV_USER_ZETA],
  ];
  for (const [role, uid] of askForbidden) {
    test(`${role} gets 403 forbidden_role on POST /v1/ai/ask`, async () => {
      const res = await ask(uid);
      expect(res.status).toBe(403);
      expect(await res.json()).toMatchObject({ error: "forbidden_role" });
    });
  }

  const usageForbidden: Array<[string, string]> = [
    ["presidente_consejo", DEV_USER_GAMMA],
    ["director", DEV_USER_ETA],
    ["porteria", DEV_USER_DELTA],
    ["residente", DEV_USER_ZETA],
  ];
  for (const [role, uid] of usageForbidden) {
    test(`${role} gets 403 forbidden_role on GET /v1/ai/usage`, async () => {
      const res = await call("GET", "/v1/ai/usage", uid);
      expect(res.status).toBe(403);
      expect(await res.json()).toMatchObject({ error: "forbidden_role" });
    });
  }

  test("invalid body and invalid purpose are 400 before the provider is consulted", async () => {
    configureLlmProvider(null);
    const badJson = await call("POST", "/v1/ai/ask", DEV_USER_ALPHA, "{not json");
    expect(badJson.status).toBe(400);
    expect(await badJson.json()).toMatchObject({ error: "invalid_body" });
    const badPurpose = await ask(DEV_USER_ALPHA, "hola", "sell");
    expect(badPurpose.status).toBe(400);
    expect(await badPurpose.json()).toMatchObject({ error: "invalid_purpose" });
    const empty = await ask(DEV_USER_ALPHA, "   ");
    expect(await empty.json()).toMatchObject({ error: "invalid_question" });
  });

  test("production with no configured provider answers 503 aiNotConfigured", async () => {
    configureLlmProvider(null);
    const res = await ask(DEV_USER_ALPHA);
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ error: "ai_not_configured" });
  });
});

describe.skipIf(!enabled)("M19 HTTP with the fake provider (Postgres)", () => {
  const setBudget = (limit: number | null | "missing") =>
    ownerTx(DEV_COPROPERTY_A, async (tx) => {
      await tx.delete(aiBudget).where(eq(aiBudget.copropertyId, DEV_COPROPERTY_A));
      if (limit !== "missing") await tx.insert(aiBudget).values({ copropertyId: DEV_COPROPERTY_A, dailyTokenLimit: limit });
    });
  const inject = (script: FakeReply[]) => {
    const fake = new FakeLlmProvider(script);
    configureLlmProvider(fake);
    return fake;
  };

  beforeAll(async () => {
    await setBudget(1_000_000);
  });
  afterAll(async () => {
    configureLlmProvider(null);
    await setBudget(null);
  });

  test("admin gets 201 with a draft pending approval, usage counts and the es-CO disclaimer", async () => {
    await setBudget(1_000_000);
    const fake = inject([{ text: "A las 8 a.m.", promptTokens: 50, completionTokens: 12 }]);
    const res = await ask(DEV_USER_ALPHA, "¿Cuándo abre la piscina?");
    expect(res.status).toBe(201);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body).toMatchObject({
      status: "draft_pending_approval",
      text: "A las 8 a.m.",
      model_id: "claude-sonnet-5-5",
      usage: { prompt_tokens: 50, completion_tokens: 12 },
    });
    expect(String(body.disclaimer)).toMatch(/Un administrador debe revisarlo/);
    expect(fake.requests).toHaveLength(1);
    // Owner connection, scoped: FORCE RLS applies to the owner too, so an unscoped read would see nothing.
    const rows = await ownerTx(DEV_COPROPERTY_A, (tx) => tx.select().from(aiRun).where(eq(aiRun.id, String(body.run_id))));
    expect(rows[0]).toMatchObject({ copropertyId: DEV_COPROPERTY_A, status: "completed", promptTokens: 50, completionTokens: 12 });
  });

  test("presidente_consejo may ask too", async () => {
    await setBudget(1_000_000);
    inject([{ text: "Sí" }]);
    expect((await ask(DEV_USER_GAMMA, "¿Hay asamblea en enero?", "classify")).status).toBe(201);
  });

  test("PII in the question never reaches the provider payload, and the response reports counts only", async () => {
    await setBudget(1_000_000);
    const fake = inject([{ text: "Respuesta" }]);
    const res = await ask(DEV_USER_ALPHA, "Mi correo es maria@correo.co, CC 80.123.456 y celular 3101234567");
    expect(res.status).toBe(201);
    const body = (await res.json()) as { redactions: Record<string, number> };
    expect(body.redactions).toEqual({ email: 1, phone: 1, document: 1 });
    const payload = JSON.stringify(fake.requests);
    expect(payload).not.toContain("maria@correo.co");
    expect(payload).not.toContain("80.123.456");
    expect(payload).not.toContain("3101234567");
  });

  test("exhausted budget answers 429 budgetExhausted and the provider is not called", async () => {
    await setBudget(0);
    const fake = inject([{ text: "no" }]);
    const res = await ask(DEV_USER_ALPHA);
    expect(res.status).toBe(429);
    expect(await res.json()).toMatchObject({ error: "budget_exhausted" });
    expect(fake.requests).toHaveLength(0);
  });

  test("missing budget answers 403 aiDisabled and the provider is not called", async () => {
    await setBudget("missing");
    const fake = inject([{ text: "no" }]);
    const res = await ask(DEV_USER_ALPHA);
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "ai_disabled" });
    expect(fake.requests).toHaveLength(0);
  });

  test("a provider failure answers 503 aiProviderUnavailable", async () => {
    await setBudget(1_000_000);
    inject([{ error: "upstream down" }]);
    const res = await ask(DEV_USER_ALPHA);
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ error: "ai_provider_unavailable" });
  });

  test("admin reads usage metadata for the own coproperty; tenant B's admin sees its own empty budget", async () => {
    await setBudget(1_000_000);
    const res = await call("GET", "/v1/ai/usage", DEV_USER_ALPHA);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { usage: Record<string, unknown> };
    expect(body.usage).toMatchObject({ budget_configured: true, daily_token_limit: 1_000_000 });
    expect(typeof body.usage.tokens_used_today).toBe("number");
    expect(JSON.stringify(body)).not.toContain("maria@correo.co");

    // DEV_USER_BETA is admin of coproperty B. B has no ai_budget row, so its usage reports no budget.
    const other = await call("GET", "/v1/ai/usage", "00000000-0000-4000-8000-000000000002", undefined, "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
    expect(other.status).toBe(200);
    expect(await other.json()).toMatchObject({ usage: { budget_configured: false, daily_token_limit: null, runs_today: 0 } });
  });
});
