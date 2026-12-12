// M19 AI PR 1 against a real Postgres: golden tests with the fake provider. Covers exhausted and missing budgets,
// tokens recorded, PII kept out of the provider payload, tenant isolation (FORCE RLS), append-only ledger (spec T-13),
// and the budget race under the FOR UPDATE lock. Runs only with TEST_DATABASE_URL and migration 0071 applied.
import { beforeAll, describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { Role } from "../../auth/roles.ts";
import { aiBudget, aiRun, aiToolCall } from "../../db/schema.ts";
import { FakeLlmProvider } from "../../integrations/ai/fake-provider.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { MAX_OUTPUT_TOKENS } from "./ai-rules.ts";
import { aiUsage, runAi } from "./service.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies } from "../../tenant/owner-write.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("M19 AI PR 1 (Postgres)", () => {
  const mc = crypto.randomUUID();
  const tag = crypto.randomUUID().slice(0, 8);
  const now = new Date();

  beforeAll(async () => {
    await ownerInsertManagementCompanies({ id: mc, legalName: "M19 test" });
  });

  /** Fresh coproperty per test (no event_store rows, nothing deleted). limit "missing" means no ai_budget row. */
  async function tenant(limit: number | null | "missing"): Promise<TenantContext> {
    const coId = crypto.randomUUID();
    await ownerInsertCoproperties({ id: coId, managementCompanyId: mc, displayName: `ai-${tag}`, countryCode: "CO" });
    if (limit !== "missing") {
      await ownerTx(coId, (tx) => tx.insert(aiBudget).values({ copropertyId: coId, dailyTokenLimit: limit }));
    }
    return { userId: `ai-admin-${crypto.randomUUID()}`, managementCompanyId: mc, copropertyId: coId, roles: [Role.ADMIN_PH] };
  }

  const rowsOf = (ctx: TenantContext) =>
    withTenantContext(ctx, (tx) => tx.select().from(aiRun).where(eq(aiRun.copropertyId, ctx.copropertyId)));

  test("missing budget row refuses with aiDisabled and the provider is never called", async () => {
    const ctx = await tenant("missing");
    const fake = new FakeLlmProvider([{ text: "no debería verse" }]);
    expect(await runAi(ctx, { purpose: "reply", question: "¿Hay piscina?" }, fake, now)).toEqual({ ok: false, error: "ai_disabled" });
    expect(fake.requests).toHaveLength(0);
    expect(await rowsOf(ctx)).toHaveLength(0);
  });

  test("NULL limit refuses with aiDisabled", async () => {
    const ctx = await tenant(null);
    const fake = new FakeLlmProvider([{ text: "no" }]);
    expect(await runAi(ctx, { purpose: "reply", question: "hola" }, fake, now)).toEqual({ ok: false, error: "ai_disabled" });
    expect(fake.requests).toHaveLength(0);
  });

  test("a run records token counts, actor, model and a hash of the minimized input, and no text", async () => {
    const ctx = await tenant(1000);
    const question = "¿Cuál es el horario de la piscina?";
    const fake = new FakeLlmProvider([{ text: "De 8 a 18 h.", promptTokens: 120, completionTokens: 30 }]);
    const outcome = await runAi(ctx, { purpose: "reply", question }, fake, now);
    expect(outcome).toMatchObject({
      ok: true,
      value: { status: "draft_pending_approval", text: "De 8 a 18 h.", promptTokens: 120, completionTokens: 30 },
    });
    const rows = await rowsOf(ctx);
    expect(rows).toHaveLength(1);
    const row = rows[0];
    expect(row).toMatchObject({
      status: "completed",
      purpose: "reply",
      actorUserId: ctx.userId,
      modelId: "claude-sonnet-5-5",
      promptTokens: 120,
      completionTokens: 30,
    });
    expect(row?.inputHash).toBe(createHash("sha256").update(question).digest("hex"));
    expect(JSON.stringify(row)).not.toContain("piscina");
    expect(fake.requests[0]?.maxOutputTokens).toBe(MAX_OUTPUT_TOKENS);
  });

  test("used tokens at the limit refuse the next run with budgetExhausted; the refused run leaves no ledger row", async () => {
    const ctx = await tenant(30);
    const fake = new FakeLlmProvider([{ text: "primera", promptTokens: 20, completionTokens: 10 }]);
    expect((await runAi(ctx, { purpose: "summarize", question: "resume el acta" }, fake, now)).ok).toBe(true);
    expect(await runAi(ctx, { purpose: "summarize", question: "otra vez" }, fake, now)).toEqual({
      ok: false,
      error: "budget_exhausted",
    });
    expect(fake.requests).toHaveLength(1);
    expect(await rowsOf(ctx)).toHaveLength(1);
  });

  test("a provider failure is recorded as a failed run with zero tokens and returns aiProviderUnavailable", async () => {
    const ctx = await tenant(1000);
    const fake = new FakeLlmProvider([{ error: "upstream 500" }]);
    expect(await runAi(ctx, { purpose: "classify", question: "clasifica esto" }, fake, now)).toEqual({
      ok: false,
      error: "ai_provider_unavailable",
    });
    const rows = await rowsOf(ctx);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ status: "failed", promptTokens: 0, completionTokens: 0 });
  });

  test("PII never reaches the provider payload: e-mail, cédula, NIT and celular are minimized before the call", async () => {
    const ctx = await tenant(1000);
    const fake = new FakeLlmProvider([{ text: "Respuesta" }]);
    const question = "Soy ana.lopez@correo.co, CC 1.020.304.050, celular 300 123 4567. NIT 900.123.456-7. ¿Cuándo pagan?";
    const outcome = await runAi(ctx, { purpose: "reply", question }, fake, now);
    expect(outcome).toMatchObject({ ok: true, value: { redactions: { email: 1, phone: 1, document: 2 } } });

    const payload = JSON.stringify(fake.requests);
    expect(payload).not.toContain("ana.lopez");
    expect(payload).not.toContain("1.020.304.050");
    expect(payload).not.toContain("300 123 4567");
    expect(payload).not.toContain("900.123.456");
    expect(payload).toContain("[REDACTED:email]");
    expect(payload).toContain("¿Cuándo pagan?");
  });

  test("tenant B cannot read A's runs or budget, cannot insert into A, and is refused by its own missing budget", async () => {
    const a = await tenant(1000);
    const b = await tenant("missing");
    const fakeA = new FakeLlmProvider([{ text: "a", promptTokens: 5, completionTokens: 5 }]);
    expect((await runAi(a, { purpose: "reply", question: "hola" }, fakeA, now)).ok).toBe(true);

    expect(await rowsOf(b)).toEqual([]);
    expect(await withTenantContext(b, (tx) => tx.select().from(aiBudget))).toEqual([]);
    expect(await aiUsage(b, now)).toMatchObject({ budget_configured: false, tokens_used_today: 0, runs_today: 0 });
    expect(await aiUsage(a, now)).toMatchObject({ budget_configured: true, daily_token_limit: 1000, tokens_used_today: 10, runs_today: 1 });

    const fakeB = new FakeLlmProvider([{ text: "b" }]);
    expect(await runAi(b, { purpose: "reply", question: "hola" }, fakeB, now)).toEqual({ ok: false, error: "ai_disabled" });
    expect(fakeB.requests).toHaveLength(0);

    await expect(
      withTenantContext(b, (tx) =>
        tx.insert(aiRun).values({
          copropertyId: a.copropertyId,
          actorUserId: b.userId,
          purpose: "reply",
          modelId: "claude-haiku-5-5",
          status: "completed",
          promptTokens: 1,
          completionTokens: 1,
          inputHash: "0".repeat(64),
        }),
      ),
    ).rejects.toThrow();
  });

  test("the ledger is append-only: UPDATE and DELETE fail for the owner (trigger) and for the app role (no grant)", async () => {
    const ctx = await tenant(1000);
    const fake = new FakeLlmProvider([{ text: "x", promptTokens: 1, completionTokens: 1 }]);
    await runAi(ctx, { purpose: "reply", question: "hola" }, fake, now);
    const [row] = await rowsOf(ctx);
    if (!row) throw new Error("run missing");

    await expect(
      ownerTx(ctx.copropertyId, (tx) => tx.update(aiRun).set({ status: "failed" }).where(eq(aiRun.id, row.id))),
    ).rejects.toThrow();
    await expect(ownerTx(ctx.copropertyId, (tx) => tx.delete(aiRun).where(eq(aiRun.id, row.id)))).rejects.toThrow();
    await expect(
      withTenantContext(ctx, (tx) => tx.update(aiRun).set({ status: "failed" }).where(eq(aiRun.id, row.id))),
    ).rejects.toThrow();
    await expect(withTenantContext(ctx, (tx) => tx.delete(aiRun).where(eq(aiRun.id, row.id)))).rejects.toThrow();

    const [call] = await ownerTx(ctx.copropertyId, (tx) =>
      tx
        .insert(aiToolCall)
        .values({ copropertyId: ctx.copropertyId, aiRunId: row.id, toolName: "gestiaph_list_pqrs_open", status: "denied", argumentHash: "1".repeat(64) })
        .returning({ id: aiToolCall.id }),
    );
    if (!call) throw new Error("tool call missing");
    await expect(
      ownerTx(ctx.copropertyId, (tx) => tx.update(aiToolCall).set({ status: "ok" }).where(eq(aiToolCall.id, call.id))),
    ).rejects.toThrow();
    await expect(ownerTx(ctx.copropertyId, (tx) => tx.delete(aiToolCall).where(eq(aiToolCall.id, call.id)))).rejects.toThrow();
  });

  test("two concurrent runs cannot both pass a budget with room for one: the FOR UPDATE lock serializes them", async () => {
    // Each call uses 20 tokens and the limit is 15: the second run must see the first one's tokens and be refused.
    const ctx = await tenant(15);
    const fake = new FakeLlmProvider([
      { text: "uno", promptTokens: 10, completionTokens: 10 },
      { text: "dos", promptTokens: 10, completionTokens: 10 },
    ]);
    const outcomes = await Promise.all([
      runAi(ctx, { purpose: "summarize", question: "resumen uno" }, fake, now),
      runAi(ctx, { purpose: "summarize", question: "resumen dos" }, fake, now),
    ]);
    expect(outcomes.filter((o) => o.ok)).toHaveLength(1);
    expect(outcomes.filter((o) => !o.ok)).toEqual([{ ok: false, error: "budget_exhausted" }]);
    expect(fake.requests).toHaveLength(1);
    expect(await rowsOf(ctx)).toHaveLength(1);
  });
});
