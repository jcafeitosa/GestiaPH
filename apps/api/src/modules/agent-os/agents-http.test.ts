// Agents directory (GET /v1/gaos/agents and /v1/agents) over HTTP on real Postgres, gated on
// TEST_DATABASE_URL like http.test.ts. Covers: success list/detail from mandates, newest-mandate-per-agent,
// cross-tenant 404 (RLS hides the other tenant's agent), 401 without session, 403 without organization or
// role, and an empty list for a tenant with no mandates (service level, deterministic).
import { beforeAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { createApp } from "../../app.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_USER_ALPHA, DEV_USER_BETA, DEV_USER_ZETA } from "../../tenant/dev-store.ts";
import { agentHeaders, ensureTenantRows, humanHeaders, seedMandate, tenantCtx } from "./test-fixtures.ts";
import { listMandates } from "./service.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const app = createApp();

type Res = { status: number; body: Record<string, any> };

async function call(method: string, path: string, headers: Record<string, string>): Promise<Res> {
  const res = await app.handle(new Request(`http://localhost${path}`, { method, headers }));
  const json = (await res.json().catch(() => ({}))) as Record<string, any>;
  return { status: res.status, body: json };
}

const adminA = humanHeaders(DEV_USER_ALPHA, DEV_COPROPERTY_A);
const adminB = humanHeaders(DEV_USER_BETA, DEV_COPROPERTY_B);
const residenteA = humanHeaders(DEV_USER_ZETA, DEV_COPROPERTY_A);

describe.skipIf(!DB_TESTS)("agents directory (mandates projection, HTTP, Postgres)", () => {
  beforeAll(async () => {
    await ensureTenantRows();
  });

  test("list returns the seeded mandated agent without tenant-internal fields (success)", async () => {
    const mandate = await seedMandate(DEV_COPROPERTY_A);
    const res = await call("GET", "/v1/gaos/agents", adminA);
    expect(res.status).toBe(200);
    const agents = res.body.agents as Record<string, any>[];
    const found = agents.find((a) => a.agent_id === mandate.agentId);
    expect(found).toBeDefined();
    expect(found).toMatchObject({
      agent_id: mandate.agentId,
      status: "active",
      modules: mandate.modules,
      tools: mandate.tools,
    });
    expect(typeof found!.created_at).toBe("string");
    expect(found).not.toHaveProperty("approved_text_ref");
    expect(found).not.toHaveProperty("value_limit_minor");
    expect(found).not.toHaveProperty("coproperty_id");
  });

  test("GET /v1/agents alias returns the same list shape", async () => {
    const res = await call("GET", "/v1/agents", adminA);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.agents)).toBe(true);
    expect(res.body).not.toHaveProperty("mockWarning");
  });

  test("detail returns one agent; a malformed id answers 404 agent_not_found", async () => {
    const mandate = await seedMandate(DEV_COPROPERTY_A);
    const ok = await call("GET", `/v1/gaos/agents/${mandate.agentId}`, adminA);
    expect(ok.status).toBe(200);
    expect(ok.body.agent).toMatchObject({ agent_id: mandate.agentId, status: "active" });

    const bad = await call("GET", "/v1/gaos/agents/not-a-uuid", adminA);
    expect(bad.status).toBe(404);
    expect(bad.body.error).toBe("agent_not_found");
  });

  test("every agent of the tenant is listed (no silent truncation): >200 mandated agents all appear", async () => {
    const n = 210;
    for (let i = 0; i < n; i++) await seedMandate(DEV_COPROPERTY_A);
    const res = await call("GET", "/v1/gaos/agents", adminA);
    expect(res.status).toBe(200);
    expect(res.body.agents.length).toBeGreaterThanOrEqual(n);
    const ids = res.body.agents.map((a: Record<string, any>) => a.agent_id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("newest mandate per agent wins: a re-created active mandate replaces the suspended one", async () => {
    const agentId = randomUUID();
    await seedMandate(DEV_COPROPERTY_A, agentId, { status: "suspended" });
    const active = await seedMandate(DEV_COPROPERTY_A, agentId);
    const res = await call("GET", `/v1/gaos/agents/${agentId}`, adminA);
    expect(res.status).toBe(200);
    expect(res.body.agent.status).toBe("active");
    expect(res.body.agent.created_at).toBeDefined();
    expect(active.agentId).toBe(agentId);
  });

  test("another tenant cannot read the agent: detail 404 and list without the agent (RLS)", async () => {
    const mandate = await seedMandate(DEV_COPROPERTY_A);
    const detail = await call("GET", `/v1/gaos/agents/${mandate.agentId}`, adminB);
    expect(detail.status).toBe(404);
    expect(detail.body.error).toBe("agent_not_found");

    const list = await call("GET", "/v1/gaos/agents", adminB);
    expect(list.status).toBe(200);
    const ids = (list.body.agents as Record<string, any>[]).map((a) => a.agent_id);
    expect(ids).not.toContain(mandate.agentId);
  });

  test("without a session the directory answers 401 unauthenticated", async () => {
    const res = await call("GET", "/v1/gaos/agents", {});
    expect(res.status).toBe(401);
    expect(res.body.error).toBe("unauthenticated");
  });

  test("without organization (another coproperty header) the directory answers 403 forbidden_coproperty", async () => {
    const res = await call("GET", "/v1/gaos/agents", humanHeaders(DEV_USER_ALPHA, DEV_COPROPERTY_B));
    expect(res.status).toBe(403);
    expect(res.body.error).toBe("forbidden_coproperty");
  });

  test("a role outside the supervisors (residente) answers 403 forbidden_role", async () => {
    const res = await call("GET", "/v1/gaos/agents", residenteA);
    expect(res.status).toBe(403);
    expect(res.body.error).toBe("forbidden_role");
  });

  test("an agent token on the human directory is refused with 403 human_only_action", async () => {
    const mandate = await seedMandate(DEV_COPROPERTY_A);
    const res = await call("GET", "/v1/gaos/agents", agentHeaders(mandate));
    expect(res.status).toBe(403);
    expect(res.body.error).toBe("human_only_action");
  });

  test("a tenant with no mandates gets an empty list (service level, deterministic)", async () => {
    const entries = await listMandates(tenantCtx(randomUUID()));
    expect(entries).toEqual([]);
  });

  test("returns every agent with a mandate, not capped at 200 (DISTINCT ON)", async () => {
    const expected: string[] = [];
    for (let i = 0; i < 221; i += 1) {
      const mandate = await seedMandate(DEV_COPROPERTY_A);
      expected.push(mandate.agentId);
    }
    const res = await call("GET", "/v1/gaos/agents", adminA);
    expect(res.status).toBe(200);
    const ids = (res.body.agents as Record<string, any>[]).map((a) => a.agent_id);
    for (const agentId of expected) expect(ids).toContain(agentId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("DISTINCT ON keeps the newest mandate per agent even beyond 200", async () => {
    const agentId = randomUUID();
    await seedMandate(DEV_COPROPERTY_A, agentId, { status: "suspended" });
    for (let i = 0; i < 210; i += 1) await seedMandate(DEV_COPROPERTY_A);
    await seedMandate(DEV_COPROPERTY_A, agentId);
    const res = await call("GET", "/v1/gaos/agents", adminA);
    expect(res.status).toBe(200);
    const found = (res.body.agents as Record<string, any>[]).find((a) => a.agent_id === agentId);
    expect(found).toBeDefined();
    expect(found!.status).toBe("active");
    expect(typeof found!.created_at).toBe("string");
  });
});
