// M25 convivencia HTTP routes: role gates, tenant scope on the wire, and the pure actor-role mapping. Needs TEST_DATABASE_URL.
import { describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_USER_ALPHA, DEV_USER_BETA, DEV_USER_GAMMA, DEV_USER_ZETA } from "../../tenant/dev-store.ts";
import { createUnit, pgService, tenantCtx, WED_CONTACT_INSTANT, ensureTenants } from "./convivencia-fixtures.ts";
import {
  ROLE_MIEMBRO_COMITE_CONVIVENCIA,
  ROLE_PRESIDENTE_COMITE_CONVIVENCIA,
  staffActorRole,
} from "./convivencia-handlers.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const app = createApp();

const call = (method: string, path: string, user: string, coproperty: string, body?: unknown) =>
  app.handle(
    new Request(`http://localhost${path}`, {
      method,
      headers: {
        "x-coproperty-id": coproperty,
        "x-dev-user-id": user,
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );

const openBody = (unitId: string) => ({
  affected_unit_id: unitId,
  origin: "manual",
  type_code: "RUIDO",
  descargos_business_days: 5,
  appeal_business_days: 10,
});

describe("M25 convivencia: actor role mapping (pure)", () => {
  test("admin, committee and council roles map to their domain actors", () => {
    expect(staffActorRole(["admin_ph"], "admin")).toBe("admin_ph");
    expect(staffActorRole(["presidente_consejo"], "consejo")).toBe("consejo");
    expect(staffActorRole(["consejero"], "consejo")).toBe("consejo");
    expect(staffActorRole([ROLE_PRESIDENTE_COMITE_CONVIVENCIA], "comite")).toBe("comite_presidente");
    expect(staffActorRole([ROLE_MIEMBRO_COMITE_CONVIVENCIA], "comite")).toBe("comite_miembro");
  });

  test("a resident, porteria or staff role gets no office", () => {
    expect(staffActorRole(["residente"], "admin")).toBeNull();
    expect(staffActorRole(["residente"], "consejo")).toBeNull();
    expect(staffActorRole(["porteria"], "comite")).toBeNull();
    expect(staffActorRole(["staff"], "admin")).toBeNull();
    expect(staffActorRole(["admin_ph"], "comite")).toBeNull();
  });
});

describe.skipIf(!DB_TESTS)("M25 convivencia: routes on Postgres", () => {
  test("a resident cannot open a case (403)", async () => {
    await ensureTenants();
    const unit = await createUnit(DEV_COPROPERTY_A);
    const res = await call("POST", "/v1/convivencia/cases", DEV_USER_ZETA, DEV_COPROPERTY_A, openBody(unit));
    expect(res.status).toBe(403);
  });

  test("the admin opens a case (201) and reads it back; a resident cannot read it (403)", async () => {
    await ensureTenants();
    const unit = await createUnit(DEV_COPROPERTY_A);
    const created = await call("POST", "/v1/convivencia/cases", DEV_USER_ALPHA, DEV_COPROPERTY_A, openBody(unit));
    expect(created.status).toBe(201);
    const id = ((await created.json()) as { case: { id: string } }).case.id;

    const admin = await call("GET", `/v1/convivencia/cases/${id}`, DEV_USER_ALPHA, DEV_COPROPERTY_A);
    expect(admin.status).toBe(200);
    expect(((await admin.json()) as { case: { status: string } }).case.status).toBe("reported");

    const council = await call("GET", `/v1/convivencia/cases/${id}`, DEV_USER_GAMMA, DEV_COPROPERTY_A);
    expect(council.status).toBe(200);

    const resident = await call("GET", `/v1/convivencia/cases/${id}`, DEV_USER_ZETA, DEV_COPROPERTY_A);
    expect(resident.status).toBe(403);
  });

  test("another coproperty's admin gets 404 for A's case, never the case", async () => {
    await ensureTenants();
    const unit = await createUnit(DEV_COPROPERTY_A);
    const created = await call("POST", "/v1/convivencia/cases", DEV_USER_ALPHA, DEV_COPROPERTY_A, openBody(unit));
    const id = ((await created.json()) as { case: { id: string } }).case.id;

    const fromB = await call("GET", `/v1/convivencia/cases/${id}`, DEV_USER_BETA, DEV_COPROPERTY_B);
    expect(fromB.status).toBe(404);
    const eventsFromB = await call("GET", `/v1/convivencia/cases/${id}/events`, DEV_USER_BETA, DEV_COPROPERTY_B);
    expect(eventsFromB.status).toBe(404);
  });

  test("an admin without a membership in B is refused by the tenant guard", async () => {
    const res = await call("GET", "/v1/convivencia/cases/00000000-0000-4000-8000-0000000000aa", DEV_USER_ALPHA, DEV_COPROPERTY_B);
    expect(res.status).toBe(403);
  });

  test("the council cannot notify (403); the admin cannot record a committee act (403)", async () => {
    await ensureTenants();
    const unit = await createUnit(DEV_COPROPERTY_A);
    const created = await call("POST", "/v1/convivencia/cases", DEV_USER_ALPHA, DEV_COPROPERTY_A, openBody(unit));
    const id = ((await created.json()) as { case: { id: string } }).case.id;

    const notify = await call("POST", `/v1/convivencia/cases/${id}/notify`, DEV_USER_GAMMA, DEV_COPROPERTY_A, {
      recipient_unit_id: unit,
      facts: "x",
      norm: "y",
      delivered_at: WED_CONTACT_INSTANT.toISOString(),
    });
    expect(notify.status).toBe(403);

    const committee = await call("POST", `/v1/convivencia/cases/${id}/committee`, DEV_USER_ALPHA, DEV_COPROPERTY_A, {
      act_id: "ACTA-1",
      recommendation: "amonestacion",
    });
    expect(committee.status).toBe(403);
  });

  test("a decision on a case that is not yet in committee review is a 409, not a sanction", async () => {
    await ensureTenants();
    const unit = await createUnit(DEV_COPROPERTY_A);
    const created = await call("POST", "/v1/convivencia/cases", DEV_USER_ALPHA, DEV_COPROPERTY_A, openBody(unit));
    const id = ((await created.json()) as { case: { id: string } }).case.id;
    const res = await call("POST", `/v1/convivencia/cases/${id}/decision`, DEV_USER_GAMMA, DEV_COPROPERTY_A, {
      kind: "amonestacion",
      motivation: "Llamado.",
      notice_delivered_at: WED_CONTACT_INSTANT.toISOString(),
    });
    expect(res.status).toBe(409);
    expect(((await res.json()) as { error: string }).error).toBe("invalid_transition");
  });

  test("malformed ids and bodies are refused before any database work", async () => {
    const notUuid = await call("GET", "/v1/convivencia/cases/not-a-uuid", DEV_USER_ALPHA, DEV_COPROPERTY_A);
    expect(notUuid.status).toBe(404);
    const badBody = await app.handle(
      new Request("http://localhost/v1/convivencia/cases", {
        method: "POST",
        headers: { "x-coproperty-id": DEV_COPROPERTY_A, "x-dev-user-id": DEV_USER_ALPHA, "content-type": "application/json" },
        body: "{not json",
      }),
    );
    expect(badBody.status).toBe(400);
  });

  test("a resident with no unit link gets 403 on the descargos route", async () => {
    await ensureTenants();
    const unit = await createUnit(DEV_COPROPERTY_A);
    const created = await call("POST", "/v1/convivencia/cases", DEV_USER_ALPHA, DEV_COPROPERTY_A, openBody(unit));
    const id = ((await created.json()) as { case: { id: string } }).case.id;
    const res = await call("POST", `/v1/convivencia/cases/${id}/descargos`, DEV_USER_ZETA, DEV_COPROPERTY_A, {
      text: "Mi descargo.",
    });
    expect(res.status).toBe(403);
  });

  test("the fine proposal is available to the admin and refuses a case without a sanction (409 or 422)", async () => {
    await ensureTenants();
    const unit = await createUnit(DEV_COPROPERTY_A);
    const svc = pgService(tenantCtx(DEV_USER_ALPHA, DEV_COPROPERTY_A, ["admin_ph"]), { clock: () => WED_CONTACT_INSTANT });
    const opened = await svc.openCase(DEV_COPROPERTY_A, { role: "admin_ph" }, {
      affectedUnitId: unit,
      origin: "manual",
      typeCode: "RUIDO",
      terms: { descargosBusinessDays: 5, appealBusinessDays: 10 },
    });
    if (!opened.ok) throw new Error("fixture open failed");
    const res = await call("GET", `/v1/convivencia/cases/${opened.value.id}/fine-proposal`, DEV_USER_ALPHA, DEV_COPROPERTY_A);
    expect(res.status).toBe(422);
    expect(((await res.json()) as { error: string }).error).toBe("not_closed_sanctioned");
  });
});
