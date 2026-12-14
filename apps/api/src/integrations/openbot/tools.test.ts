import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import { Role } from "../../auth/roles.ts";
import { env } from "../../env.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_BETA,
  DEV_USER_ZETA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { resetOperationsFixtures } from "../../modules/operations/fixture-store.ts";
import { listPqrs } from "../../modules/operations/store.ts";
import { invokeOpenBotTool } from "./tools.ts";

const ctx: TenantContext = {
  userId: "00000000-0000-0000-0000-000000000001",
  managementCompanyId: "00000000-0000-0000-0000-000000000002",
  copropertyId: "00000000-0000-0000-0000-000000000003",
  roles: [],
};

describe("gestiaph_open_portal_pin", () => {
  test("rejects a path-traversal module with invalid_module", async () => {
    const res = await invokeOpenBotTool(
      "gestiaph_open_portal_pin",
      { module: "../../etc/passwd" },
      ctx,
    );
    expect(res).toEqual({
      ok: false,
      error: "invalid_module",
      message: "Módulo del portal inválido.",
    });
  });

  test("maps pqrs to the admin route that hosts the PQRS section", async () => {
    const res = await invokeOpenBotTool("gestiaph_open_portal_pin", { module: "pqrs" }, ctx);
    expect(res).toEqual({
      ok: true,
      data: { url: `${env.PUBLIC_APP_URL}/admin`, module: "pqrs" },
    });
  });

  test("maps settings to the account security route", async () => {
    const res = await invokeOpenBotTool("gestiaph_open_portal_pin", { module: "settings" }, ctx);
    expect(res).toEqual({
      ok: true,
      data: { url: `${env.PUBLIC_APP_URL}/cuenta/seguridad`, module: "settings" },
    });
  });

  test("defaults a missing module to the dashboard home route", async () => {
    const res = await invokeOpenBotTool("gestiaph_open_portal_pin", {}, ctx);
    expect(res).toEqual({
      ok: true,
      data: { url: `${env.PUBLIC_APP_URL}/`, module: "dashboard" },
    });
  });

  test("returns a typed not_implemented error for cartera, which has no route yet", async () => {
    const res = await invokeOpenBotTool("gestiaph_open_portal_pin", { module: "cartera" }, ctx);
    expect(res).toEqual({
      ok: false,
      error: "not_implemented",
      message: "Cartera aún no está disponible en GestiaPH.",
    });
  });
});

// The PQRS tools below query Postgres: they run only when TEST_DATABASE_URL is set
// (scripts/test-db.sh sets it), following the pattern of modules/operations/pqrs.test.ts.
const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

const ctxA: TenantContext = {
  userId: DEV_USER_ALPHA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId: DEV_COPROPERTY_A,
  roles: [Role.ADMIN_PH],
};

const ctxB: TenantContext = {
  userId: DEV_USER_BETA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId: DEV_COPROPERTY_B,
  roles: [Role.ADMIN_PH],
};

const ctxResidentA: TenantContext = {
  userId: DEV_USER_ZETA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId: DEV_COPROPERTY_A,
  roles: [Role.RESIDENTE],
};

type App = ReturnType<typeof createApp>;
let app: App | undefined;
function getApp(): App {
  app ??= createApp();
  return app;
}

type PqrsBody = {
  id: string;
  copropertyId: string;
  radicado_number: number;
  subject: string;
  type_code: string;
  routed_to: string;
  status: string;
};

async function radicar(
  subject: string,
  typeCode = "PQRS-PET",
  user: string = DEV_USER_ZETA,
  coproperty: string = DEV_COPROPERTY_A,
): Promise<PqrsBody> {
  const res = await getApp().handle(
    new Request("http://localhost/v1/pqrs", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-coproperty-id": coproperty,
        "x-dev-user-id": user,
      },
      body: JSON.stringify({ subject, type_code: typeCode }),
    }),
  );
  expect(res.status).toBe(201);
  return ((await res.json()) as { pqrs: PqrsBody }).pqrs;
}

function callToolHttp(
  toolId: string,
  user: string,
  coproperty: string,
  body: unknown,
): Promise<Response> {
  return Promise.resolve(
    getApp().handle(
      new Request(`http://localhost/v1/agents/tool/${toolId}`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-coproperty-id": coproperty,
          "x-dev-user-id": user,
        },
        body: JSON.stringify(body),
      }),
    ),
  );
}

function unwrapData(res: Awaited<ReturnType<typeof invokeOpenBotTool>>): Record<string, unknown> {
  if (!res.ok) throw new Error(`expected ok result, got ${res.error}: ${res.message}`);
  return res.data as Record<string, unknown>;
}

type ListedPqrs = {
  id: string;
  radicado_number: string;
  type_code: string;
  status: string;
  created_at: string;
};

describe.skipIf(!DB_TESTS)("OpenBot PQRS tools (DB)", () => {
  beforeEach(async () => {
    resetDevTenantStore();
    if (DB_TESTS) await resetOperationsFixtures();
  });

  afterAll(async () => {
    if (DB_TESTS) await resetOperationsFixtures();
  });

  test("positive draft: valid radicado and intent returns the es-CO template without sending or changing the row", async () => {
    const created = await radicar("Consulta de prueba sobre el ascensor", "PQRS-PET");
    const beforeRows = await listPqrs(ctxA);
    const beforeRow = beforeRows.find((r) => r.id === created.id);
    expect(beforeRow).toBeDefined();

    const res = await invokeOpenBotTool(
      "gestiaph_draft_pqrs_reply",
      { pqrs_id: String(created.radicado_number), intent: "acknowledge" },
      ctxA,
    );
    const data = unwrapData(res);
    expect(data["requires_human_confirmation"]).toBe(true);
    expect(data["sent"]).toBe(false);
    expect(data["intent"]).toBe("acknowledge");
    expect(String(data["radicado"])).toBe(String(created.radicado_number));
    expect(data["status"]).toBe(created.status);
    const template = String(data["intent_template"]);
    expect(template).toContain(String(created.radicado_number));
    expect(template).toContain("recibido");
    // The draft never echoes free-form case data back to the agent.
    expect(JSON.stringify(data)).not.toContain(created.subject);

    const afterRows = await listPqrs(ctxA);
    expect(afterRows).toEqual(beforeRows);
    expect(afterRows.find((r) => r.id === created.id)).toEqual(beforeRow);
  });

  test("draft by id: every closed intent yields its fixed template", async () => {
    const created = await radicar("Solicitud de paz y salvo vigente", "PQRS-PET");
    const expected: Record<string, string> = {
      acknowledge: "recibido",
      request_info: "información complementaria",
      in_progress: "en progreso",
      resolved: "resuelto",
    };
    for (const [intent, fragment] of Object.entries(expected)) {
      const data = unwrapData(
        await invokeOpenBotTool(
          "gestiaph_draft_pqrs_reply",
          { pqrs_id: created.id, intent },
          ctxA,
        ),
      );
      expect(data["sent"]).toBe(false);
      expect(data["requires_human_confirmation"]).toBe(true);
      expect(data["intent"]).toBe(intent);
      expect(String(data["intent_template"])).toContain(fragment);
      expect(JSON.stringify(data)).not.toContain(created.subject);
    }
  });

  test("list: projection exposes only id, string radicado_number, type_code, status and created_at", async () => {
    const created = await radicar("Basura en el shut del piso cuatro", "PQRS-QUE");
    const data = unwrapData(
      await invokeOpenBotTool("gestiaph_list_pqrs_open", { limit: 50 }, ctxA),
    );
    const items = data["items"] as ListedPqrs[];
    expect(items.length).toBeGreaterThan(0);
    expect(items.map((i) => i.id)).toContain(created.id);
    for (const item of items) {
      expect(Object.keys(item).sort()).toEqual([
        "created_at",
        "id",
        "radicado_number",
        "status",
        "type_code",
      ]);
      expect(typeof item.radicado_number).toBe("string");
      expect(["open", "in_progress"]).toContain(item.status);
    }
    expect(JSON.stringify(items)).not.toContain(created.subject);
  });

  test("cross-tenant isolation: A lists seeded open cases, B lists none, and the sets are disjoint", async () => {
    const createdA = await radicar("Caso abierto de la copropiedad A", "PQRS-PET");
    const itemsA = (
      unwrapData(await invokeOpenBotTool("gestiaph_list_pqrs_open", { limit: 50 }, ctxA))["items"] as ListedPqrs[]
    );
    const itemsB = (
      unwrapData(await invokeOpenBotTool("gestiaph_list_pqrs_open", { limit: 50 }, ctxB))["items"] as ListedPqrs[]
    );
    expect(itemsA.length).toBeGreaterThan(0);
    expect(itemsA.map((i) => i.id)).toContain(createdA.id);
    expect(itemsB).toEqual([]);
    const idsA = new Set(itemsA.map((i) => i.id));
    expect(itemsB.some((i) => idsA.has(i.id))).toBe(false);
  });

  test("a real other-org radicado under org-A context answers 404 not_found, identical to a missing radicado", async () => {
    await radicar("Caso ancla de la copropiedad A", "PQRS-PET");
    const radicadosA = new Set((await listPqrs(ctxA)).map((r) => String(r.radicado_number)));
    // Create B cases until one radicado exists only in B (radicado sequences are per coproperty).
    let otherOrg: PqrsBody | undefined;
    for (let i = 0; i < 30 && !otherOrg; i++) {
      const candidate = await radicar(
        `Caso de la copropiedad B número ${i}`,
        "PQRS-PET",
        DEV_USER_BETA,
        DEV_COPROPERTY_B,
      );
      if (!radicadosA.has(String(candidate.radicado_number))) otherOrg = candidate;
    }
    expect(otherOrg).toBeDefined();
    if (!otherOrg) throw new Error("could not create a B-only radicado");
    const radicadosB = new Set((await listPqrs(ctxB)).map((r) => String(r.radicado_number)));
    expect(radicadosB.has(String(otherOrg.radicado_number))).toBe(true);

    const crossOrg = await invokeOpenBotTool(
      "gestiaph_draft_pqrs_reply",
      { pqrs_id: String(otherOrg.radicado_number), intent: "acknowledge" },
      ctxA,
    );
    expect(crossOrg.ok).toBe(false);
    if (!crossOrg.ok) {
      expect(crossOrg.error).toBe("not_found");
      expect(crossOrg.message).not.toContain(otherOrg.subject);
    }

    const crossOrgById = await invokeOpenBotTool(
      "gestiaph_draft_pqrs_reply",
      { pqrs_id: otherOrg.id, intent: "acknowledge" },
      ctxA,
    );
    expect(crossOrgById).toEqual(expect.objectContaining({ ok: false, error: "not_found" }));

    const missing = await invokeOpenBotTool(
      "gestiaph_draft_pqrs_reply",
      { pqrs_id: "999999999", intent: "acknowledge" },
      ctxA,
    );
    expect(missing).toEqual(expect.objectContaining({ ok: false, error: "not_found" }));

    const httpRes = await callToolHttp("gestiaph_draft_pqrs_reply", DEV_USER_ALPHA, DEV_COPROPERTY_A, {
      pqrs_id: String(otherOrg.radicado_number),
      intent: "acknowledge",
    });
    expect(httpRes.status).toBe(404);
    expect(await httpRes.json()).toMatchObject({ error: "not_found" });
  });

  test("resident role answers forbidden_role on both list and draft, over HTTP 403", async () => {
    await radicar("Consulta de prueba sobre el ascensor", "PQRS-PET");
    const listed = await invokeOpenBotTool("gestiaph_list_pqrs_open", {}, ctxResidentA);
    expect(listed).toEqual(expect.objectContaining({ ok: false, error: "forbidden_role" }));
    const drafted = await invokeOpenBotTool(
      "gestiaph_draft_pqrs_reply",
      { pqrs_id: "1", intent: "acknowledge" },
      ctxResidentA,
    );
    expect(drafted).toEqual(expect.objectContaining({ ok: false, error: "forbidden_role" }));

    const listHttp = await callToolHttp("gestiaph_list_pqrs_open", DEV_USER_ZETA, DEV_COPROPERTY_A, {});
    expect(listHttp.status).toBe(403);
    expect(await listHttp.json()).toMatchObject({ error: "forbidden_role" });
    const draftHttp = await callToolHttp("gestiaph_draft_pqrs_reply", DEV_USER_ZETA, DEV_COPROPERTY_A, {
      pqrs_id: "1",
      intent: "acknowledge",
    });
    expect(draftHttp.status).toBe(403);
    expect(await draftHttp.json()).toMatchObject({ error: "forbidden_role" });
  });

  test("validation runs before the role gate: invalid input from a resident answers invalid_input, not forbidden_role", async () => {
    const listed = await invokeOpenBotTool("gestiaph_list_pqrs_open", { limit: 0 }, ctxResidentA);
    expect(listed).toEqual(expect.objectContaining({ ok: false, error: "invalid_input" }));
    const drafted = await invokeOpenBotTool(
      "gestiaph_draft_pqrs_reply",
      { pqrs_id: "1", intent: "fuera_del_enum" },
      ctxResidentA,
    );
    expect(drafted).toEqual(expect.objectContaining({ ok: false, error: "invalid_input" }));
  });

  test("limit 0 answers invalid_input, over HTTP 422", async () => {
    const res = await invokeOpenBotTool("gestiaph_list_pqrs_open", { limit: 0 }, ctxA);
    expect(res).toEqual(expect.objectContaining({ ok: false, error: "invalid_input" }));
    const httpRes = await callToolHttp("gestiaph_list_pqrs_open", DEV_USER_ALPHA, DEV_COPROPERTY_A, {
      limit: 0,
    });
    expect(httpRes.status).toBe(422);
    expect(await httpRes.json()).toMatchObject({ error: "invalid_input" });
  });

  test("limit 51 answers invalid_input", async () => {
    const res = await invokeOpenBotTool("gestiaph_list_pqrs_open", { limit: 51 }, ctxA);
    expect(res).toEqual(expect.objectContaining({ ok: false, error: "invalid_input" }));
  });

  test("a non-integer limit answers invalid_input", async () => {
    for (const limit of [1.5, "20", null]) {
      const res = await invokeOpenBotTool("gestiaph_list_pqrs_open", { limit }, ctxA);
      expect(res).toEqual(expect.objectContaining({ ok: false, error: "invalid_input" }));
    }
  });

  test("an intent outside the closed enum answers invalid_input, over HTTP 422", async () => {
    const res = await invokeOpenBotTool(
      "gestiaph_draft_pqrs_reply",
      { pqrs_id: "1", intent: "enviar_respuesta_libre" },
      ctxA,
    );
    expect(res).toEqual(expect.objectContaining({ ok: false, error: "invalid_input" }));
    const httpRes = await callToolHttp("gestiaph_draft_pqrs_reply", DEV_USER_ALPHA, DEV_COPROPERTY_A, {
      pqrs_id: "1",
      intent: "enviar_respuesta_libre",
    });
    expect(httpRes.status).toBe(422);
    expect(await httpRes.json()).toMatchObject({ error: "invalid_input" });
  });

  test("portfolio summary answers 501 not_implemented over HTTP", async () => {
    const res = await invokeOpenBotTool("gestiaph_portfolio_summary", {}, ctxA);
    expect(res).toEqual(expect.objectContaining({ ok: false, error: "not_implemented" }));
    const httpRes = await callToolHttp(
      "gestiaph_portfolio_summary",
      DEV_USER_ALPHA,
      DEV_COPROPERTY_A,
      {},
    );
    expect(httpRes.status).toBe(501);
    expect(await httpRes.json()).toMatchObject({ error: "not_implemented" });
  });

  test("GET /v1/agents without a session answers 401", async () => {
    const res = await getApp().handle(new Request("http://localhost/v1/agents"));
    expect(res.status).toBe(401);
  });

  test("GET /v1/agents with a valid tenant answers 200 with the real agents list", async () => {
    const res = await getApp().handle(
      new Request("http://localhost/v1/agents", {
        headers: {
          "x-coproperty-id": DEV_COPROPERTY_A,
          "x-dev-user-id": DEV_USER_ALPHA,
        },
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(Array.isArray(body["agents"])).toBe(true);
    expect(body).not.toHaveProperty("mockWarning");
  });
});
