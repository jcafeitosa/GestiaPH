// M19 decision support (mode decision_support) against a real Postgres: the gate and the registry run without a
// database; budget, ledger, timeout and tenant cases need TEST_DATABASE_URL. The fake provider is injected through the
// registry with the AI_DECISION_SUPPORT_ENABLED flag on, and both are reset after each test.
import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { Role } from "../../auth/roles.ts";
import { env } from "../../env.ts";
import { aiBudget, aiRun } from "../../db/schema.ts";
import { FakeLlmProvider, type FakeReply } from "../../integrations/ai/fake-provider.ts";
import type { LlmProvider, LlmRequest } from "../../integrations/ai/provider.ts";
import { configureLlmProvider } from "../../integrations/ai/registry.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { FRAUD_RISK_PURPOSE } from "./ai-rules.ts";
import { DECISION_TIMEOUT_MAX_MS, DECISION_SYSTEM_PROMPT } from "./decision-support.ts";
import { aiUsage, runAi, runDecisionSupport } from "./service.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies } from "../../tenant/owner-write.ts";

const enabledDb = Boolean(process.env.TEST_DATABASE_URL);
const SUBJECT = "6f1c2a4e-3b5d-4c7e-9a8b-1d2e3f4a5b6c";
const FEATURES = { attempts_24h: 3, channel: "web" };
const VALID_REPLY = JSON.stringify({
  score: 0.7,
  severity: "high",
  reasons: [{ code: "device_change", summary: "Cambio de dispositivo reciente." }],
});
const payloadOf = (features: Record<string, number | string> = FEATURES) => JSON.stringify({ subjectId: SUBJECT, features });

function gateOn(): void {
  process.env.AI_DECISION_SUPPORT_ENABLED = "1";
}
function gateOff(): void {
  delete process.env.AI_DECISION_SUPPORT_ENABLED;
}
function inject(script: FakeReply[]): FakeLlmProvider {
  const fake = new FakeLlmProvider(script);
  configureLlmProvider(fake);
  return fake;
}

// Gate and registry: no database involved.
describe("decision support: gate and registry (no database)", () => {
  afterEach(() => {
    gateOff();
    configureLlmProvider(null);
  });

  test("gate closed (default): gate_closed, the provider is never called", async () => {
    gateOff();
    const fake = inject([{ text: VALID_REPLY }]);
    const ctx: TenantContext = { userId: "u", managementCompanyId: crypto.randomUUID(), copropertyId: crypto.randomUUID(), roles: [Role.ADMIN_PH] };
    expect(await runDecisionSupport(ctx, { subjectId: SUBJECT, features: FEATURES })).toEqual({
      status: "ai_unavailable",
      reason: "gate_closed",
    });
    expect(fake.requests).toHaveLength(0);
  });

  test("gate open but no provider configured: no_provider, nothing is called", async () => {
    gateOn();
    configureLlmProvider(null);
    const ctx: TenantContext = { userId: "u", managementCompanyId: crypto.randomUUID(), copropertyId: crypto.randomUUID(), roles: [Role.ADMIN_PH] };
    expect(await runDecisionSupport(ctx, { subjectId: SUBJECT, features: FEATURES })).toEqual({
      status: "ai_unavailable",
      reason: "no_provider",
    });
  });

  test("the flag is parsed like the other flags: only the value 1 opens the gate", () => {
    process.env.AI_DECISION_SUPPORT_ENABLED = "1";
    expect(env.AI_DECISION_SUPPORT_ENABLED).toBe(true);
    for (const value of ["true", "yes", "0", ""]) {
      process.env.AI_DECISION_SUPPORT_ENABLED = value;
      expect(env.AI_DECISION_SUPPORT_ENABLED).toBe(false);
    }
    gateOff();
    expect(env.AI_DECISION_SUPPORT_ENABLED).toBe(false);
  });

  test("invalid requests are refused before any database work: featuresNotMinimized, timeout and subject", async () => {
    gateOn();
    const fake = inject([{ text: VALID_REPLY }]);
    const ctx: TenantContext = { userId: "u", managementCompanyId: crypto.randomUUID(), copropertyId: crypto.randomUUID(), roles: [Role.ADMIN_PH] };
    expect(await runDecisionSupport(ctx, { subjectId: SUBJECT, features: { mail: "ana@correo.co" } })).toEqual({
      status: "ai_unavailable",
      reason: "features_not_minimized",
    });
    expect(await runDecisionSupport(ctx, { subjectId: SUBJECT, features: FEATURES, timeoutMs: DECISION_TIMEOUT_MAX_MS + 1 })).toEqual({
      status: "ai_unavailable",
      reason: "invalid_timeout",
    });
    expect(await runDecisionSupport(ctx, { subjectId: "12345678", features: FEATURES })).toEqual({
      status: "ai_unavailable",
      reason: "invalid_subject_id",
    });
    expect(fake.requests).toHaveLength(0);
  });
});

describe.skipIf(!enabledDb)("decision support (Postgres): budget, ledger, timeout, tenant", () => {
  const mc = crypto.randomUUID();
  const tag = crypto.randomUUID().slice(0, 8);
  const now = new Date();

  beforeAll(async () => {
    await ownerInsertManagementCompanies({ id: mc, legalName: "M19 decision test" });
  });
  afterAll(() => {
    gateOff();
    configureLlmProvider(null);
  });
  afterEach(() => {
    gateOff();
    configureLlmProvider(null);
  });

  /**
   * Fresh coproperty per test. `general` sets daily_token_limit, `fraud` sets fraud_risk_daily_token_limit; "missing"
   * means no ai_budget row at all.
   */
  async function tenant(general: number | null | "missing", fraud: number | null | "missing"): Promise<TenantContext> {
    const coId = crypto.randomUUID();
    await ownerInsertCoproperties({ id: coId, managementCompanyId: mc, displayName: `dec-${tag}`, countryCode: "CO" });
    if (general !== "missing" || fraud !== "missing") {
      await ownerTx(coId, (tx) =>
        tx.insert(aiBudget).values({
          copropertyId: coId,
          dailyTokenLimit: general === "missing" ? null : general,
          fraudRiskDailyTokenLimit: fraud === "missing" ? null : fraud,
        }),
      );
    }
    return { userId: `dec-admin-${crypto.randomUUID()}`, managementCompanyId: mc, copropertyId: coId, roles: [Role.ADMIN_PH] };
  }

  const rowsOf = (ctx: TenantContext) =>
    withTenantContext(ctx, (tx) => tx.select().from(aiRun).where(eq(aiRun.copropertyId, ctx.copropertyId)));

  test("no fraud budget row at all: aiDisabled, the provider is never called, no ledger row", async () => {
    const ctx = await tenant("missing", "missing");
    gateOn();
    const fake = inject([{ text: VALID_REPLY }]);
    expect(await runDecisionSupport(ctx, { subjectId: SUBJECT, features: FEATURES })).toEqual({ status: "ai_unavailable", reason: "ai_disabled" });
    expect(fake.requests).toHaveLength(0);
    expect(await rowsOf(ctx)).toHaveLength(0);
  });

  test("NULL fraud limit fails closed even when the general limit is set: the general column is never used", async () => {
    const ctx = await tenant(1_000_000, null);
    gateOn();
    const fake = inject([{ text: VALID_REPLY }]);
    expect(await runDecisionSupport(ctx, { subjectId: SUBJECT, features: FEATURES })).toEqual({ status: "ai_unavailable", reason: "ai_disabled" });
    expect(fake.requests).toHaveLength(0);
  });

  test("a fraud limit of 0 is refused with budgetExhausted and the provider is not called", async () => {
    const ctx = await tenant(1_000_000, 0);
    gateOn();
    const fake = inject([{ text: VALID_REPLY }]);
    expect(await runDecisionSupport(ctx, { subjectId: SUBJECT, features: FEATURES })).toEqual({
      status: "ai_unavailable",
      reason: "budget_exhausted",
    });
    expect(fake.requests).toHaveLength(0);
  });

  test("success: structured output returned, one completed ai_run with purpose, model, token counts and input hash", async () => {
    const ctx = await tenant(0, 1_000_000);
    gateOn();
    const fake = inject([{ text: VALID_REPLY, promptTokens: 90, completionTokens: 25 }]);
    const result = await runDecisionSupport(ctx, { subjectId: SUBJECT, features: FEATURES });
    expect(result).toEqual({
      status: "ok",
      output: {
        score: 0.7,
        severity: "high",
        reasons: [{ code: "device_change", summary: "Cambio de dispositivo reciente." }],
      },
    });
    // The result carries no free text outside the schema.
    expect(Object.keys(result)).toEqual(["status", "output"]);

    expect(fake.requests).toHaveLength(1);
    const request = fake.requests[0] as LlmRequest;
    expect(Object.keys(request).sort()).toEqual(["maxOutputTokens", "messages", "modelId"]);
    expect(request.messages[0]).toEqual({ role: "system", content: DECISION_SYSTEM_PROMPT });
    expect(request.messages[1]?.content).toBe(payloadOf());

    const rows = await rowsOf(ctx);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      purpose: FRAUD_RISK_PURPOSE,
      status: "completed",
      modelId: "claude-haiku-5-5",
      promptTokens: 90,
      completionTokens: 25,
      actorUserId: ctx.userId,
    });
    expect(rows[0]?.inputHash).toBe(createHash("sha256").update(payloadOf()).digest("hex"));
    expect(JSON.stringify(rows[0])).not.toContain("device_change");
  });

  test("invalid output is refused as invalidOutput and recorded as a failed run that keeps its token count", async () => {
    const ctx = await tenant(0, 1_000_000);
    gateOn();
    inject([{ text: '{"score": 0.9, "severity": "high", "reasons": [], "extra": true}', promptTokens: 30, completionTokens: 10 }]);
    expect(await runDecisionSupport(ctx, { subjectId: SUBJECT, features: FEATURES })).toEqual({
      status: "ai_unavailable",
      reason: "invalid_output",
    });
    const rows = await rowsOf(ctx);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ purpose: FRAUD_RISK_PURPOSE, status: "failed", promptTokens: 30, completionTokens: 10 });
  });

  test("an output with PII in a summary is invalidOutput and recorded as failed", async () => {
    const ctx = await tenant(0, 1_000_000);
    gateOn();
    inject([
      {
        text: JSON.stringify({ score: 0.2, severity: "low", reasons: [{ code: "contact", summary: "Correo ana@correo.co" }] }),
        promptTokens: 5,
        completionTokens: 5,
      },
    ]);
    expect(await runDecisionSupport(ctx, { subjectId: SUBJECT, features: FEATURES })).toEqual({
      status: "ai_unavailable",
      reason: "invalid_output",
    });
    expect(await rowsOf(ctx)).toEqual([expect.objectContaining({ purpose: FRAUD_RISK_PURPOSE, status: "failed" })]);
  });

  test("a provider error is provider_unavailable and recorded as a failed run with zero tokens", async () => {
    const ctx = await tenant(0, 1_000_000);
    gateOn();
    inject([{ error: "upstream 500" }]);
    expect(await runDecisionSupport(ctx, { subjectId: SUBJECT, features: FEATURES })).toEqual({
      status: "ai_unavailable",
      reason: "provider_unavailable",
    });
    expect(await rowsOf(ctx)).toEqual([expect.objectContaining({ purpose: FRAUD_RISK_PURPOSE, status: "failed", promptTokens: 0, completionTokens: 0 })]);
  });

  test("a provider that throws synchronously is also contained as provider_unavailable", async () => {
    const ctx = await tenant(0, 1_000_000);
    gateOn();
    const throwing: LlmProvider = {
      key: "throwing",
      complete: () => {
        throw new Error("boom");
      },
    };
    configureLlmProvider(throwing);
    expect(await runDecisionSupport(ctx, { subjectId: SUBJECT, features: FEATURES })).toEqual({
      status: "ai_unavailable",
      reason: "provider_unavailable",
    });
    expect(await rowsOf(ctx)).toEqual([expect.objectContaining({ status: "failed" })]);
  });

  test("timeout: a provider that never answers is cut at timeoutMs, recorded as failed, and returns timeout", async () => {
    const ctx = await tenant(0, 1_000_000);
    gateOn();
    const hanging: LlmProvider = { key: "hanging", complete: () => new Promise<never>(() => {}) };
    configureLlmProvider(hanging);
    const started = Date.now();
    expect(await runDecisionSupport(ctx, { subjectId: SUBJECT, features: FEATURES, timeoutMs: 50 })).toEqual({
      status: "ai_unavailable",
      reason: "timeout",
    });
    expect(Date.now() - started).toBeLessThan(5000);
    expect(await rowsOf(ctx)).toEqual([
      expect.objectContaining({ purpose: FRAUD_RISK_PURPOSE, status: "failed", promptTokens: 0, completionTokens: 0 }),
    ]);
  });

  test("the fraud budget counts only fraud rows: tokens spent here exhaust it, and the general budget is untouched", async () => {
    const ctx = await tenant(100, 120);
    gateOn();
    inject([
      { text: VALID_REPLY, promptTokens: 80, completionTokens: 40 },
      { text: VALID_REPLY, promptTokens: 1, completionTokens: 1 },
    ]);
    expect((await runDecisionSupport(ctx, { subjectId: SUBJECT, features: FEATURES })).status).toBe("ok");
    expect(await runDecisionSupport(ctx, { subjectId: SUBJECT, features: FEATURES })).toEqual({
      status: "ai_unavailable",
      reason: "budget_exhausted",
    });
    // The general ask budget (limit 100) does not see the 120 fraud tokens: the ask endpoint still runs.
    expect(await aiUsage(ctx, now)).toMatchObject({ tokens_used_today: 0, runs_today: 0, daily_token_limit: 100 });
    const reply = inject([{ text: "Sí", promptTokens: 5, completionTokens: 5 }]);
    expect((await runAi(ctx, { purpose: "reply", question: "¿Hay asamblea?" }, reply, now)).ok).toBe(true);
  });

  test("the general budget does not count fraud rows either: a general limit of 0 leaves the fraud budget usable", async () => {
    const ctx = await tenant(0, 1_000_000);
    gateOn();
    inject([{ text: VALID_REPLY, promptTokens: 50, completionTokens: 50 }]);
    expect((await runDecisionSupport(ctx, { subjectId: SUBJECT, features: FEATURES })).status).toBe("ok");
    expect(await aiUsage(ctx, now)).toMatchObject({ tokens_used_today: 0 });
  });

  test("validation refusals create no ledger row and no provider call", async () => {
    const ctx = await tenant(0, 1_000_000);
    gateOn();
    const fake = inject([{ text: VALID_REPLY }]);
    expect(await runDecisionSupport(ctx, { subjectId: SUBJECT, features: { note: "x".repeat(41) } })).toEqual({
      status: "ai_unavailable",
      reason: "features_not_minimized",
    });
    expect(fake.requests).toHaveLength(0);
    expect(await rowsOf(ctx)).toHaveLength(0);
  });

  test("the ledger accepts the fraud purpose and still rejects an unknown purpose (database check)", async () => {
    const ctx = await tenant(0, 1_000_000);
    await expect(
      ownerTx(ctx.copropertyId, (tx) =>
        tx.insert(aiRun).values({
          copropertyId: ctx.copropertyId,
          actorUserId: ctx.userId,
          purpose: "sell",
          modelId: "claude-haiku-5-5",
          status: "completed",
          promptTokens: 1,
          completionTokens: 1,
          inputHash: "0".repeat(64),
        }),
      ),
    ).rejects.toThrow();
  });

  test("tenant isolation: tenant B's fraud budget and ledger are its own", async () => {
    const a = await tenant(0, 1_000_000);
    const b = await tenant(0, "missing");
    gateOn();
    inject([{ text: VALID_REPLY, promptTokens: 10, completionTokens: 10 }]);
    expect((await runDecisionSupport(a, { subjectId: SUBJECT, features: FEATURES })).status).toBe("ok");
    expect(await rowsOf(b)).toEqual([]);
    const fakeB = inject([{ text: VALID_REPLY }]);
    expect(await runDecisionSupport(b, { subjectId: SUBJECT, features: FEATURES })).toEqual({ status: "ai_unavailable", reason: "ai_disabled" });
    expect(fakeB.requests).toHaveLength(0);
  });
});
