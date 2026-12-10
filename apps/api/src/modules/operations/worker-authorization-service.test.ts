// M72 service over the in-memory port: request, approval, revocation, check, entry/exit/exception, auto exit,
// idempotency, append-only log, cross-coproperty isolation. The clock is an explicit mutable value (no real time).
import { describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { Role } from "../../auth/roles.ts";
import type { NewEvent } from "../../events/event-store.ts";
import { documentLookupKey, weekdayMask } from "./worker-authorization-policy.ts";
import { createInMemoryWorkerAuthorizationRepository, type WorkerSettings } from "./worker-authorization-repository.ts";
import {
  createWorkerAuthorizationService,
  type Actor,
  type AuthorizationInput,
  type ServiceDeps,
} from "./worker-authorization-service.ts";

const CO_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const CO_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const UNIT_A1 = "unit-a1";
const UNIT_A2 = "unit-a2";
const DOC = "1020304050";
const PEPPER = "p".repeat(40);

/** Bogota local wall clock (UTC-5) as an instant. 2030-06-03 is a Monday, 06-08 a Saturday. */
const bogota = (date: string, hhmm: string) => new Date(Date.parse(`${date}T${hhmm}:00Z`) + 5 * 3600 * 1000);

const ADMIN_A: Actor = { userId: "u-admin-a", roles: [Role.ADMIN_PH], unitLinks: [] };
const RESIDENT_A1: Actor = { userId: "u-res-a1", roles: [Role.RESIDENTE], unitLinks: [UNIT_A1] };
const RESIDENT_A2: Actor = { userId: "u-res-a2", roles: [Role.COPROPIETARIO], unitLinks: [UNIT_A2] };
const PORTERIA_A: Actor = { userId: "u-port-a", roles: [Role.PORTERIA], unitLinks: [] };
const ADMIN_B: Actor = { userId: "u-admin-b", roles: [Role.ADMIN_PH], unitLinks: [] };
const PORTERIA_B: Actor = { userId: "u-port-b", roles: [Role.PORTERIA], unitLinks: [] };

function setup(options: { approvalMode?: WorkerSettings["approvalMode"] } = {}) {
  const repo = createInMemoryWorkerAuthorizationRepository();
  const events: { coId: string; event: NewEvent }[] = [];
  const activeSuppliers = new Set<string>();
  let now = bogota("2030-06-03", "10:00"); // Monday 10:00 local
  let counter = 0;
  const deps: ServiceDeps = {
    repo,
    clock: () => now,
    newId: () => `id-${++counter}`,
    pepperFor: async (coId) => `${PEPPER}${coId}`,
    sealDocument: async (_coId, _rowId, _column, plain) => ({
      ciphertext: `v1:sealed:${plain.split("").reverse().join("")}`,
      keyId: "v1",
    }),
    supplierLinkActive: async (_coId, supplierId) => activeSuppliers.has(supplierId),
    emit: async (coId, event) => {
      events.push({ coId, event });
    },
    offsetMinutes: -300,
  };
  if (options.approvalMode) {
    void repo.setSettings(CO_A, {
      approvalMode: options.approvalMode,
      maxValidityDays: 90,
      exitGraceMinutes: 60,
      timezone: "America/Bogota",
    });
  }
  return {
    service: createWorkerAuthorizationService(deps),
    repo,
    events,
    activeSuppliers,
    setNow: (instant: Date) => {
      now = instant;
    },
  };
}

const MON_FRI_DAY = weekdayMask([1, 2, 3, 4, 5]);
function input(overrides: Partial<AuthorizationInput> = {}): AuthorizationInput {
  return {
    unitId: UNIT_A1,
    documentType: "CC",
    documentNumber: DOC,
    firstName: "Ana",
    secondName: null,
    firstSurname: "Prueba",
    secondSurname: null,
    serviceType: "domestica",
    validFrom: "2030-06-01",
    validTo: "2030-06-30",
    weekdays: MON_FRI_DAY,
    window: { startMinute: 8 * 60, endMinute: 18 * 60 },
    notes: null,
    supplierId: null,
    ...overrides,
  };
}

function expectOk<T>(r: { ok: boolean } & object): T {
  if (!("value" in r) || !r.ok) throw new Error(`expected ok, got ${JSON.stringify(r)}`);
  return (r as unknown as { value: T }).value;
}

describe("request and approval (RN-1, RN-2, D-1)", () => {
  test("auto mode: a resident request for her unit is approved at once and emits requested + approved", async () => {
    const { service, events } = setup();
    const view = expectOk<{ status: string; id: string }>(await service.requestAuthorization(CO_A, RESIDENT_A1, input()));
    expect(view.status).toBe("approved");
    expect(events.map((e) => e.event.type)).toEqual([
      "access.worker_authorization.requested.v1",
      "access.worker_authorization.approved.v1",
    ]);
  });

  test("the request needs a link to the unit: a body unit_id the caller does not own is forbidden", async () => {
    const { service } = setup();
    expect(await service.requestAuthorization(CO_A, RESIDENT_A2, input({ unitId: UNIT_A1 }))).toEqual({
      ok: false,
      code: "forbidden",
    });
    expect(await service.requestAuthorization(CO_A, ADMIN_A, input({ unitId: UNIT_A1 }))).toEqual({
      ok: false,
      code: "forbidden",
    });
  });

  test("admin mode: the request waits; only the administration approves; entry is refused until then", async () => {
    const { service, setNow } = setup({ approvalMode: "admin" });
    const view = expectOk<{ id: string; status: string }>(await service.requestAuthorization(CO_A, RESIDENT_A1, input()));
    expect(view.status).toBe("requested");
    expect(await service.approve(CO_A, RESIDENT_A1, view.id)).toEqual({ ok: false, code: "forbidden" });
    setNow(bogota("2030-06-03", "10:00"));
    expect(await service.check(CO_A, PORTERIA_A, { documentType: "CC", documentNumber: DOC })).toEqual({
      ok: false,
      code: "denied",
      reason: "not_authorized",
    });
    expectOk(await service.approve(CO_A, ADMIN_A, view.id));
    expect(await service.approve(CO_A, ADMIN_A, view.id)).toEqual({ ok: false, code: "invalid_transition" });
  });

  test("admin rejection is terminal", async () => {
    const { service } = setup({ approvalMode: "admin" });
    const view = expectOk<{ id: string }>(await service.requestAuthorization(CO_A, RESIDENT_A1, input()));
    expectOk(await service.reject(CO_A, ADMIN_A, view.id));
    expect(await service.approve(CO_A, ADMIN_A, view.id)).toEqual({ ok: false, code: "invalid_transition" });
  });

  test("D-3: one active authorization per worker and unit; a second unit is allowed", async () => {
    const { service } = setup();
    expectOk(await service.requestAuthorization(CO_A, RESIDENT_A1, input()));
    expect(await service.requestAuthorization(CO_A, RESIDENT_A1, input())).toEqual({ ok: false, code: "duplicate_authorization" });
    expectOk(await service.requestAuthorization(CO_A, RESIDENT_A2, input({ unitId: UNIT_A2 })));
  });

  test("D-2: a period longer than 90 days is refused; the default cap applies", async () => {
    const { service } = setup();
    expect(await service.requestAuthorization(CO_A, RESIDENT_A1, input({ validTo: "2030-12-31" }))).toEqual({
      ok: false,
      code: "too_long",
    });
  });

  test("RN-8: a supplier-bound authorization needs an active supplier link", async () => {
    const { service, activeSuppliers } = setup();
    expect(await service.requestAuthorization(CO_A, RESIDENT_A1, input({ supplierId: "sup-1" }))).toEqual({
      ok: false,
      code: "supplier_link_required",
    });
    activeSuppliers.add("sup-1");
    expectOk(await service.requestAuthorization(CO_A, RESIDENT_A1, input({ supplierId: "sup-1" })));
  });
});

describe("check and entry (RN-4, RN-5, RN-6)", () => {
  test("check lists the allowed units; a worker with two units gets two candidates and one worker row", async () => {
    const { service, repo } = setup();
    expectOk(await service.requestAuthorization(CO_A, RESIDENT_A1, input()));
    expectOk(await service.requestAuthorization(CO_A, RESIDENT_A2, input({ unitId: UNIT_A2 })));
    const found = expectOk<{ workerId: string; candidates: { unitId: string }[] }>(
      await service.check(CO_A, PORTERIA_A, { documentType: "CC", documentNumber: "01020304050" }),
    );
    expect(found.candidates.map((c) => c.unitId).sort()).toEqual([UNIT_A1, UNIT_A2]);
    expect((await repo.listAuthorizations(CO_A, { workerId: found.workerId })).length).toBe(2);
  });

  test("check on a Saturday denies with outside_window; the portería cannot check as staff", async () => {
    const { service, setNow } = setup();
    expectOk(await service.requestAuthorization(CO_A, RESIDENT_A1, input()));
    setNow(bogota("2030-06-08", "10:00"));
    expect(await service.check(CO_A, PORTERIA_A, { documentType: "CC", documentNumber: DOC })).toEqual({
      ok: false,
      code: "denied",
      reason: "outside_window",
    });
    expect(await service.check(CO_A, { userId: "u-staff", roles: [Role.STAFF], unitLinks: [] }, { documentType: "CC", documentNumber: DOC })).toEqual({
      ok: false,
      code: "forbidden",
    });
  });

  test("entry, second entry refused, exit, exit refused; the access log is append-only and ordered", async () => {
    const { service, repo } = setup();
    const { id: authId } = expectOk<{ id: string }>(await service.requestAuthorization(CO_A, RESIDENT_A1, input()));
    const entry = await service.recordEntry(CO_A, PORTERIA_A, { clientEventId: randomUUID(), authorizationId: authId, reader: "pdf417_cedula" });
    expect(expectOk<{ kind: string }>(entry).kind).toBe("entry");
    expect(await service.recordEntry(CO_A, PORTERIA_A, { clientEventId: randomUUID(), authorizationId: authId, reader: "manual" })).toEqual({
      ok: false,
      code: "already_inside",
    });
    expectOk(await service.recordExit(CO_A, PORTERIA_A, { clientEventId: randomUUID(), authorizationId: authId, reader: "manual" }));
    expect(await service.recordExit(CO_A, PORTERIA_A, { clientEventId: randomUUID(), authorizationId: authId, reader: "manual" })).toEqual({
      ok: false,
      code: "not_inside",
    });
    const log = await repo.listAccessEvents(CO_A, authId);
    expect(log.map((e) => e.kind)).toEqual(["entry", "exit"]);
    expect(log.map((e) => e.seq)).toEqual([1, 2]);
  });

  test("idempotent by client_event_id: a replay returns the first outcome and writes nothing new", async () => {
    const { service, repo } = setup();
    const { id: authId } = expectOk<{ id: string }>(await service.requestAuthorization(CO_A, RESIDENT_A1, input()));
    const clientEventId = randomUUID();
    const first = await service.recordEntry(CO_A, PORTERIA_A, { clientEventId, authorizationId: authId, reader: "mrz_td1" });
    const replay = await service.recordEntry(CO_A, PORTERIA_A, { clientEventId, authorizationId: authId, reader: "mrz_td1" });
    expect(expectOk<{ replayed: boolean }>(first).replayed).toBe(false);
    expect(expectOk<{ replayed: boolean }>(replay).replayed).toBe(true);
    expect((await repo.listAccessEvents(CO_A)).length).toBe(1);
  });

  test("the same client_event_id on another authorization is a conflict, not a second entry", async () => {
    const { service } = setup();
    const a1 = expectOk<{ id: string }>(await service.requestAuthorization(CO_A, RESIDENT_A1, input()));
    const a2 = expectOk<{ id: string }>(await service.requestAuthorization(CO_A, RESIDENT_A2, input({ unitId: UNIT_A2 })));
    const clientEventId = randomUUID();
    expectOk(await service.recordEntry(CO_A, PORTERIA_A, { clientEventId, authorizationId: a1.id, reader: "manual" }));
    expect(await service.recordEntry(CO_A, PORTERIA_A, { clientEventId, authorizationId: a2.id, reader: "manual" })).toEqual({
      ok: false,
      code: "client_event_conflict",
    });
  });

  test("a denied entry is logged (append-only) and a replay returns the same denial", async () => {
    const { service, repo, setNow } = setup();
    const { id: authId } = expectOk<{ id: string }>(await service.requestAuthorization(CO_A, RESIDENT_A1, input()));
    setNow(bogota("2030-06-08", "10:00"));
    const clientEventId = randomUUID();
    const denied = { ok: false, code: "denied", reason: "outside_window" } as const;
    expect(await service.recordEntry(CO_A, PORTERIA_A, { clientEventId, authorizationId: authId, reader: "pdf417_cedula" })).toEqual(denied);
    expect(await service.recordEntry(CO_A, PORTERIA_A, { clientEventId, authorizationId: authId, reader: "pdf417_cedula" })).toEqual(denied);
    expect((await repo.listAccessEvents(CO_A)).map((e) => e.kind)).toEqual(["denied"]);
  });

  test("RN-3: revocation is immediate; the resident may revoke, another resident may not", async () => {
    const { service } = setup();
    const { id: authId } = expectOk<{ id: string }>(await service.requestAuthorization(CO_A, RESIDENT_A1, input()));
    expect(await service.revoke(CO_A, RESIDENT_A2, authId)).toEqual({ ok: false, code: "forbidden" });
    expectOk(await service.revoke(CO_A, RESIDENT_A1, authId));
    expect(await service.check(CO_A, PORTERIA_A, { documentType: "CC", documentNumber: DOC })).toEqual({
      ok: false,
      code: "denied",
      reason: "revoked",
    });
    expect(await service.revoke(CO_A, RESIDENT_A1, authId)).toEqual({ ok: false, code: "invalid_transition" });
  });

  test("the administration revokes only with a reason", async () => {
    const { service } = setup();
    const { id: authId } = expectOk<{ id: string }>(await service.requestAuthorization(CO_A, RESIDENT_A1, input()));
    expect(await service.revoke(CO_A, ADMIN_A, authId)).toEqual({ ok: false, code: "reason_required" });
    expectOk(await service.revoke(CO_A, ADMIN_A, authId, "Incumplimiento del reglamento"));
  });

  test("RN-8: deactivating the supplier revokes its workers' entry at once", async () => {
    const { service, activeSuppliers, setNow } = setup();
    activeSuppliers.add("sup-1");
    const { id: authId } = expectOk<{ id: string }>(await service.requestAuthorization(CO_A, RESIDENT_A1, input({ supplierId: "sup-1" })));
    activeSuppliers.delete("sup-1");
    setNow(bogota("2030-06-03", "10:00"));
    expect(await service.recordEntry(CO_A, PORTERIA_A, { clientEventId: randomUUID(), authorizationId: authId, reader: "manual" })).toEqual({
      ok: false,
      code: "denied",
      reason: "revoked",
    });
  });
});

describe("exception by the portería (D-4) and automatic exit (D-5)", () => {
  test("an exception outside the window is an override with a reason; the event flags it", async () => {
    const { service, repo, events, setNow } = setup();
    const { id: authId } = expectOk<{ id: string }>(await service.requestAuthorization(CO_A, RESIDENT_A1, input()));
    setNow(bogota("2030-06-03", "20:00"));
    expect(await service.recordOverride(CO_A, PORTERIA_A, { clientEventId: randomUUID(), authorizationId: authId, reader: "manual", reason: "" })).toEqual({
      ok: false,
      code: "reason_required",
    });
    const out = await service.recordOverride(CO_A, PORTERIA_A, {
      clientEventId: randomUUID(),
      authorizationId: authId,
      reader: "manual",
      reason: "Fuga de agua en el apartamento",
    });
    expect(expectOk<{ kind: string }>(out).kind).toBe("override");
    expect((await repo.listAccessEvents(CO_A)).map((e) => e.kind)).toEqual(["override"]);
    const entered = events.find((e) => e.event.type === "access.worker_visit.entered.v1");
    expect(entered?.event.payload).toMatchObject({ exception: true, denialReason: "outside_window" });
  });

  test("an exception is refused for a revoked authorization", async () => {
    const { service } = setup();
    const { id: authId } = expectOk<{ id: string }>(await service.requestAuthorization(CO_A, RESIDENT_A1, input()));
    expectOk(await service.revoke(CO_A, RESIDENT_A1, authId));
    expect(await service.recordOverride(CO_A, PORTERIA_A, { clientEventId: randomUUID(), authorizationId: authId, reader: "manual", reason: "x" })).toEqual({
      ok: false,
      code: "override_not_allowed",
    });
  });

  test("the sweep exits an open visit only after the window end plus grace (60 minutes)", async () => {
    const { service, repo, setNow } = setup();
    const { id: authId } = expectOk<{ id: string }>(await service.requestAuthorization(CO_A, RESIDENT_A1, input()));
    expectOk(await service.recordEntry(CO_A, PORTERIA_A, { clientEventId: randomUUID(), authorizationId: authId, reader: "manual" }));
    setNow(bogota("2030-06-03", "18:59"));
    expect(await service.closeOverdueVisits(CO_A)).toBe(0);
    setNow(bogota("2030-06-03", "19:00"));
    expect(await service.closeOverdueVisits(CO_A)).toBe(1);
    const last = (await repo.listAccessEvents(CO_A)).at(-1);
    expect(last).toMatchObject({ kind: "exit", reason: "auto_exit", recordedBy: null });
    expect(await service.closeOverdueVisits(CO_A)).toBe(0);
  });
});

describe("cross-coproperty isolation (G-TENANT)", () => {
  test("coproperty B cannot read, approve, revoke or enter with coproperty A's authorization", async () => {
    const { service, repo } = setup();
    const { id: authId } = expectOk<{ id: string }>(await service.requestAuthorization(CO_A, RESIDENT_A1, input()));
    expect(await service.approve(CO_B, ADMIN_B, authId)).toEqual({ ok: false, code: "not_found" });
    expect(await service.revoke(CO_B, ADMIN_B, authId, "motivo")).toEqual({ ok: false, code: "not_found" });
    expect(
      await service.recordEntry(CO_B, PORTERIA_B, { clientEventId: randomUUID(), authorizationId: authId, reader: "manual" }),
    ).toEqual({ ok: false, code: "not_found" });
    expect(await repo.getAuthorization(CO_B, authId)).toBeNull();
    expect(await repo.listAuthorizations(CO_B)).toEqual([]);
    expect(await repo.listAccessEvents(CO_B)).toEqual([]);
  });

  test("coproperty B does not find A's worker by the same document; B gets its own worker", async () => {
    const { service, repo } = setup();
    expectOk(await service.requestAuthorization(CO_A, RESIDENT_A1, input()));
    expect(await service.check(CO_B, PORTERIA_B, { documentType: "CC", documentNumber: DOC })).toEqual({
      ok: false,
      code: "denied",
      reason: "not_authorized",
    });
    const keyA = documentLookupKey({ copropertyId: CO_A, documentType: "CC", documentNumber: DOC }, `${PEPPER}${CO_A}`);
    const keyB = documentLookupKey({ copropertyId: CO_B, documentType: "CC", documentNumber: DOC }, `${PEPPER}${CO_B}`);
    expect(keyA).not.toBe(keyB);
    expect(await repo.findWorkerByLookupKey(CO_B, keyA)).toBeNull();
    expect(await repo.findWorkerByLookupKey(CO_A, keyA)).not.toBeNull();
  });
});

describe("privacy: nothing returned, logged or emitted carries the document or RH or biometric data", () => {
  test("a full flow leaks neither the clear number, nor the lookup key, nor sensitive keys", async () => {
    const { service, events, repo, setNow } = setup();
    const results: unknown[] = [];
    const req = await service.requestAuthorization(CO_A, RESIDENT_A1, input({ notes: "Trae el carné" }));
    results.push(req);
    const authId = expectOk<{ id: string }>(req).id;
    results.push(await service.check(CO_A, PORTERIA_A, { documentType: "CC", documentNumber: DOC }));
    results.push(await service.recordEntry(CO_A, PORTERIA_A, { clientEventId: randomUUID(), authorizationId: authId, reader: "pdf417_cedula" }));
    results.push(await service.recordExit(CO_A, PORTERIA_A, { clientEventId: randomUUID(), authorizationId: authId, reader: "manual" }));
    setNow(bogota("2030-06-08", "10:00"));
    results.push(await service.recordEntry(CO_A, PORTERIA_A, { clientEventId: randomUUID(), authorizationId: authId, reader: "manual" }));
    results.push(await service.recordOverride(CO_A, PORTERIA_A, { clientEventId: randomUUID(), authorizationId: authId, reader: "manual", reason: "Visita de obra" }));
    results.push(await service.check(CO_A, PORTERIA_A, { documentType: "CC", documentNumber: "9999" }));

    const key = documentLookupKey({ copropertyId: CO_A, documentType: "CC", documentNumber: DOC }, `${PEPPER}${CO_A}`);
    const dump = JSON.stringify({ results, events, log: await repo.listAccessEvents(CO_A) });
    expect(dump).not.toContain(DOC);
    expect(dump).not.toContain(key);
    expect(dump).not.toContain("sealed:");
    expect(dump).not.toMatch(/"(blood|bloodType|rh|rhFactor|fingerprint|biometric|minutiae|document|documentNumber|documentEnc|documentLookupKey|firstName|firstSurname)"/i);
    // The exception reason is free text: it belongs in the access log, never in an event.
    expect(JSON.stringify(events)).not.toContain("Visita de obra");
  });

  test("every event payload has only allow-listed keys", async () => {
    const { service, events, setNow } = setup();
    const { id: authId } = expectOk<{ id: string }>(await service.requestAuthorization(CO_A, RESIDENT_A1, input()));
    expectOk(await service.recordEntry(CO_A, PORTERIA_A, { clientEventId: randomUUID(), authorizationId: authId, reader: "manual" }));
    setNow(bogota("2030-06-08", "10:00"));
    await service.recordEntry(CO_A, PORTERIA_A, { clientEventId: randomUUID(), authorizationId: authId, reader: "manual" });
    const allowed = new Set(["authorizationId", "workerId", "unitId", "occurredAt", "serviceType", "validFrom", "validTo", "approvalMode", "status", "revokedBy", "reader", "exception", "denialReason", "trigger", "reason"]);
    for (const { event } of events) {
      for (const key of Object.keys(event.payload as object)) expect(allowed.has(key)).toBe(true);
    }
  });
});
