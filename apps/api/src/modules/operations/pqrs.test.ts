// M5 PQRS end to end over HTTP against Postgres: radicar, list, read one case, change status, per-coproperty
// radicado number and tenant isolation. Spec: docs/specs/modulos/M5-pqrs.md section 10 (T-1, T-2, T-4, T-6, T-10).
// No response deadline is computed or asserted: the PQRS matrix is draft_pending_counsel (D-5).
import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import { Role } from "../../auth/roles.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_BETA,
  DEV_USER_DELTA,
  DEV_USER_GAMMA,
  DEV_USER_ZETA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { listPqrs } from "./store.ts";
import { fixturePqrsRadicadoBase, resetOperationsFixtures } from "./fixture-store.ts";

// Queries Postgres: runs only when TEST_DATABASE_URL is set (the tenant-rls CI job sets it).
const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

const app = createApp();

const ctxA: TenantContext = {
  userId: DEV_USER_ALPHA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId: DEV_COPROPERTY_A,
  roles: [Role.ADMIN_PH],
};

function call(
  method: string,
  path: string,
  user: string,
  body?: unknown,
  coproperty: string = DEV_COPROPERTY_A,
): Promise<Response> {
  const headers: Record<string, string> = {
    "x-coproperty-id": coproperty,
    "x-dev-user-id": user,
  };
  if (body !== undefined) headers["content-type"] = "application/json";
  return Promise.resolve(
    app.handle(
      new Request(`http://localhost${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    ),
  );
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
  typeCode?: string,
  user: string = DEV_USER_ZETA,
  coproperty: string = DEV_COPROPERTY_A,
): Promise<PqrsBody> {
  const res = await call("POST", "/v1/pqrs", user, { subject, type_code: typeCode }, coproperty);
  expect(res.status).toBe(201);
  return ((await res.json()) as { pqrs: PqrsBody }).pqrs;
}

beforeEach(async () => {
  resetDevTenantStore();
  if (DB_TESTS) await resetOperationsFixtures();
});

afterAll(async () => {
  if (DB_TESTS) await resetOperationsFixtures();
});

describe.skipIf(!DB_TESTS)("M5 radicar: subject and type_code", () => {
  test("T-1: a 2-character subject answers 400 invalid_subject and inserts no row", async () => {
    const before = (await listPqrs(ctxA)).length;
    const res = await call("POST", "/v1/pqrs", DEV_USER_ZETA, { subject: " ab ", type_code: "PQRS-PET" });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: "invalid_subject" });
    expect((await listPqrs(ctxA)).length).toBe(before);
  });

  test("T-2: PQRS-DEN keeps its radicado in M5 (D-1), PQRS-PET stays in M5, and the stored type is upper-cased", async () => {
    const den = await radicar("Ruido constante del vecino", "pqrs-den");
    expect(den).toMatchObject({ type_code: "PQRS-DEN", routed_to: "M5", status: "open" });
    const pet = await radicar("Solicitud de paz y salvo", "PQRS-PET");
    expect(pet).toMatchObject({ type_code: "PQRS-PET", routed_to: "M5", status: "open" });
  });

  test("T-2: an unknown type_code answers 422 unknown_type_code and inserts no row (D-10)", async () => {
    const before = (await listPqrs(ctxA)).length;
    const res = await call("POST", "/v1/pqrs", DEV_USER_ZETA, { subject: "Caso sin tipo válido", type_code: "PQRS-XYZ" });
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ error: "unknown_type_code" });
    expect((await listPqrs(ctxA)).length).toBe(before);
  });
});

describe.skipIf(!DB_TESTS)("M5 list: GET /v1/pqrs", () => {
  test("lists the fixture case and a newly created case of the active coproperty", async () => {
    const created = await radicar("Basura en el shut del piso 4", "PQRS-QUE");
    const res = await call("GET", "/v1/pqrs", DEV_USER_GAMMA);
    expect(res.status).toBe(200);
    const items = ((await res.json()) as { items: PqrsBody[] }).items;
    expect(items.map((p) => p.id)).toEqual(expect.arrayContaining(["pqrs-001", created.id]));
    expect(items.every((p) => p.copropertyId === DEV_COPROPERTY_A)).toBe(true);
  });
});

describe.skipIf(!DB_TESTS)("M5 radicado number: sequential per coproperty (RN-10, T-10)", () => {
  test("the fixture cases are #1..#N and each new case of the coproperty takes the next number", async () => {
    const fixtures = fixturePqrsRadicadoBase();
    const first = await radicar("Primera solicitud de prueba", "PQRS-PET");
    const second = await radicar("Segunda solicitud de prueba", "PQRS-SUG");
    expect(first.radicado_number).toBe(fixtures + 1);
    expect(second.radicado_number).toBe(fixtures + 2);
  });

  test("another coproperty keeps its own sequence, independent of coproperty A", async () => {
    // Fixture resets touch coproperty A only, so B's numbering starts from whatever B already holds.
    const listB = await call("GET", "/v1/pqrs", DEV_USER_BETA, undefined, DEV_COPROPERTY_B);
    const itemsB = ((await listB.json()) as { items: PqrsBody[] }).items;
    const maxB = Math.max(0, ...itemsB.map((p) => p.radicado_number));

    for (let i = 0; i < 3; i++) await radicar(`Caso ${i} en la copropiedad A`, "PQRS-PET");
    const inB = await radicar("Caso en la copropiedad B", "PQRS-PET", DEV_USER_BETA, DEV_COPROPERTY_B);
    expect(inB.copropertyId).toBe(DEV_COPROPERTY_B);
    expect(inB.radicado_number).toBe(maxB + 1);
  });

  test("concurrent creates in one coproperty get distinct, gap-free radicado numbers", async () => {
    const created = await Promise.all(
      Array.from({ length: 8 }, (_, i) => radicar(`Solicitud concurrente ${i}`, "PQRS-PET")),
    );
    const numbers = created.map((p) => p.radicado_number).sort((a, b) => a - b);
    const first = fixturePqrsRadicadoBase() + 1;
    expect(numbers).toEqual(Array.from({ length: 8 }, (_, i) => first + i));
  });
});

describe.skipIf(!DB_TESTS)("M5 read one case: GET /v1/pqrs/:id", () => {
  test("returns the case with its radicado number", async () => {
    const created = await radicar("Consulta de estado de cuenta", "PQRS-PAG");
    const res = await call("GET", `/v1/pqrs/${created.id}`, DEV_USER_ALPHA);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      pqrs: { id: created.id, radicado_number: created.radicado_number, subject: "Consulta de estado de cuenta" },
    });
  });

  test("an unknown id answers 404 pqrs_not_found", async () => {
    const res = await call("GET", "/v1/pqrs/pqrs-999", DEV_USER_ALPHA);
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: "pqrs_not_found" });
  });

  test("T-4: a case of coproperty A answers 404 when read from coproperty B", async () => {
    const created = await radicar("Caso privado de la copropiedad A", "PQRS-PET");
    const res = await call("GET", `/v1/pqrs/${created.id}`, DEV_USER_BETA, undefined, DEV_COPROPERTY_B);
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: "pqrs_not_found" });
  });

  test("T-4: the list of coproperty B does not include a case of coproperty A", async () => {
    const created = await radicar("Otro caso privado de A", "PQRS-PET");
    const res = await call("GET", "/v1/pqrs", DEV_USER_BETA, undefined, DEV_COPROPERTY_B);
    expect(res.status).toBe(200);
    const items = ((await res.json()) as { items: PqrsBody[] }).items;
    expect(items.map((p) => p.id)).not.toContain(created.id);
    expect(items.every((p) => p.copropertyId === DEV_COPROPERTY_B)).toBe(true);
  });
});

// C-1 (spec section 11, D-4 decided 2026-12-10): pqrs.requester_user_id (0119) makes ownership known, so
// residents and copropietarios get a scoped list (200, only their own radicados) and 403 on read-one of
// another resident's case; roles outside every read scope (e.g. porteria) still get 403 on the list.
// admin_ph, staff and the council keep full access.
describe.skipIf(!DB_TESTS)("M5 C-1: a resident does not read cases of other residents (D-4 scoped list)", () => {
  test("residente gets 403 forbidden_role on GET /v1/pqrs/:id of another resident's case", async () => {
    // Radicado by admin_ph on behalf of another unit: not the resident's case.
    const other = await radicar("Mi vecino del 302 me debe dinero", "PQRS-QUE", DEV_USER_ALPHA);
    const res = await call("GET", `/v1/pqrs/${other.id}`, DEV_USER_ZETA);
    expect(res.status).toBe(403);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body).toMatchObject({ error: "forbidden_role" });
    expect(JSON.stringify(body)).not.toContain("302");
  });

  test("residente listing GET /v1/pqrs returns 200 with only their own cases, never another resident's", async () => {
    const other = await radicar("Datos personales de otro residente", "PQRS-PET", DEV_USER_ALPHA);
    const own = await radicar("Caso propio del residente consultante", "PQRS-PET", DEV_USER_ZETA);
    const res = await call("GET", "/v1/pqrs", DEV_USER_ZETA);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { items?: PqrsBody[] };
    const ids = (body.items ?? []).map((p) => p.id);
    expect(ids).toContain(own.id);
    expect(ids).not.toContain(other.id);
    expect(ids).not.toContain("pqrs-001");
  });

  test("a role outside every PQRS read scope (porteria) gets 403 forbidden_role on GET /v1/pqrs", async () => {
    const res = await call("GET", "/v1/pqrs", DEV_USER_DELTA);
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
  });

  test("admin_ph and the council keep reading the list and one case", async () => {
    const created = await radicar("Caso visible para la administración", "PQRS-PET");
    for (const user of [DEV_USER_ALPHA, DEV_USER_GAMMA]) {
      const one = await call("GET", `/v1/pqrs/${created.id}`, user);
      expect(one.status).toBe(200);
      const list = await call("GET", "/v1/pqrs", user);
      expect(list.status).toBe(200);
      const items = ((await list.json()) as { items: PqrsBody[] }).items;
      expect(items.map((p) => p.id)).toContain(created.id);
    }
  });
});

describe.skipIf(!DB_TESTS)("M5 status change: PATCH /v1/pqrs/:id/status (T-6)", () => {
  const patch = (id: string, toStatus: unknown, user: string = DEV_USER_ALPHA, coproperty = DEV_COPROPERTY_A) =>
    call("PATCH", `/v1/pqrs/${id}/status`, user, { to_status: toStatus }, coproperty);

  test("admin moves a case open -> in_progress -> closed", async () => {
    const created = await radicar("Puerta del parqueadero dañada", "PQRS-REC");
    const toProgress = await patch(created.id, "in_progress");
    expect(toProgress.status).toBe(200);
    expect(await toProgress.json()).toMatchObject({ pqrs: { id: created.id, status: "in_progress" } });

    const toClosed = await patch(created.id, "closed");
    expect(toClosed.status).toBe(200);
    expect(await toClosed.json()).toMatchObject({ pqrs: { id: created.id, status: "closed" } });

    const read = await call("GET", `/v1/pqrs/${created.id}`, DEV_USER_ALPHA);
    expect(await read.json()).toMatchObject({ pqrs: { status: "closed", radicado_number: created.radicado_number } });
  });

  test("open -> closed is allowed directly", async () => {
    const created = await radicar("Sugerencia sobre horarios", "PQRS-SUG");
    const res = await patch(created.id, "closed");
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ pqrs: { status: "closed" } });
  });

  test("closed -> open answers 409 invalid_transition and keeps the case closed", async () => {
    const created = await radicar("Caso que se reabre", "PQRS-PET");
    expect((await patch(created.id, "closed")).status).toBe(200);
    const res = await patch(created.id, "open");
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: "invalid_transition" });
    const read = await call("GET", `/v1/pqrs/${created.id}`, DEV_USER_ALPHA);
    expect(await read.json()).toMatchObject({ pqrs: { status: "closed" } });
  });

  test("in_progress -> open and a same-status change answer 409 invalid_transition", async () => {
    const created = await radicar("Caso en trámite", "PQRS-PET");
    expect((await patch(created.id, "in_progress")).status).toBe(200);
    const back = await patch(created.id, "open");
    expect(back.status).toBe(409);
    expect(await back.json()).toMatchObject({ error: "invalid_transition" });
    const same = await patch(created.id, "in_progress");
    expect(same.status).toBe(409);
    expect(await same.json()).toMatchObject({ error: "invalid_transition" });
  });

  test("an unknown to_status answers 400 invalid_status", async () => {
    const created = await radicar("Caso con estado inválido", "PQRS-PET");
    const res = await patch(created.id, "archived");
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: "invalid_status" });
  });

  test("an unknown id answers 404 pqrs_not_found", async () => {
    const res = await patch("pqrs-999", "closed");
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: "pqrs_not_found" });
  });

  test("T-4: admin of coproperty B cannot change a case of coproperty A (404, status unchanged)", async () => {
    const created = await radicar("Caso que B no debe tocar", "PQRS-PET");
    const res = await patch(created.id, "closed", DEV_USER_BETA, DEV_COPROPERTY_B);
    expect(res.status).toBe(404);
    const read = await call("GET", `/v1/pqrs/${created.id}`, DEV_USER_ALPHA);
    expect(await read.json()).toMatchObject({ pqrs: { status: "open" } });
  });
});
