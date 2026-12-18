// M3 POST /v1/porteria/visits: role gates, walk-in identity (RN-1) and the pre-authorization gate. The 201 walk-in path
// is in visitor-walkin.test.ts; the persisted pre-authorization is in visits-db.test.ts.
import { beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import {
  DEV_COPROPERTY_A,
  DEV_USER_ALPHA,
  DEV_USER_DELTA,
  DEV_USER_ZETA,
  DEV_USER_THETA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";

beforeEach(() => {
  resetDevTenantStore();
});

const app = createApp();

function post(user: string, body: unknown): Request {
  return new Request("http://localhost/v1/porteria/visits", {
    method: "POST",
    headers: {
      "x-coproperty-id": DEV_COPROPERTY_A,
      "x-dev-user-id": user,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

describe("walk-in role gate: portería and admin only", () => {
  test("residente gets 403 forbidden_role", async () => {
    const res = await app.handle(post(DEV_USER_ZETA, { visitor_name: "Ana", document_number: "1020" }));
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
  });
  test("staff (vigilancia) gets 403 forbidden_role (Q-11: no entry registration)", async () => {
    const res = await app.handle(post(DEV_USER_THETA, { visitor_name: "Ana", document_number: "1020" }));
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
  });
});

describe("RN-1: walk-in identity answers 400 before any write", () => {
  // RF-149 (#421): in synthetic intake (this suite's environment) the document is optional, so a
  // missing document no longer answers document_required here; the persisted no-document walk-in is
  // proven in compliance/retention-gate-db.test.ts. RN-1 still requires it on the real-intake path
  // (visitor-policy.test.ts) and a malformed sent document still answers 400 below.
  test("missing name answers name_required even without a document", async () => {
    const res = await app.handle(post(DEV_USER_DELTA, { document_number: "1020" }));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: "name_required" });
    const noNameNoDoc = await app.handle(post(DEV_USER_DELTA, {}));
    expect(noNameNoDoc.status).toBe(400);
    expect(await noNameNoDoc.json()).toMatchObject({ error: "name_required" });
  });
});

describe("kind and pre-authorization", () => {
  test("an unknown kind is rejected", async () => {
    const res = await app.handle(post(DEV_USER_DELTA, { kind: "vip", visitor_name: "Ana", document_number: "1" }));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: "invalid_kind" });
  });
  test("a resident pre-authorization is refused and the answer says why (no unit link yet)", async () => {
    const res = await app.handle(post(DEV_USER_ZETA, { kind: "pre_registered" }));
    expect(res.status).toBe(403);
    const body = (await res.json()) as { error: string; message: string };
    expect(body.error).toBe("pre_authorization_forbidden");
    expect(body.message).toContain("vinculado");
  });
  test("staff cannot pre-authorize", async () => {
    const res = await app.handle(post(DEV_USER_THETA, { kind: "pre_registered" }));
    expect(res.status).toBe(403);
  });
  test("admin and portería pass the gate; a pre-authorization without a unit is refused before any write", async () => {
    for (const user of [DEV_USER_ALPHA, DEV_USER_DELTA]) {
      const res = await app.handle(post(user, { kind: "pre_registered", visitor_name: "Ana" }));
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({ error: "unit_required" });
    }
  });
  test("a pre-authorization cannot carry a document number (no document before the gate)", async () => {
    const res = await app.handle(post(DEV_USER_DELTA, { kind: "pre_registered", visitor_name: "Ana", document_number: "1020" }));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: "invalid_field" });
  });
  test("a body that is not JSON answers invalid_json", async () => {
    const res = await app.handle(
      new Request("http://localhost/v1/porteria/visits", {
        method: "POST",
        headers: { "x-coproperty-id": DEV_COPROPERTY_A, "x-dev-user-id": DEV_USER_DELTA, "content-type": "application/json" },
        body: "{nope",
      }),
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: "invalid_json" });
  });
});

describe("offline idempotency: client_event_id is validated before any write", () => {
  test("a malformed client_event_id answers 400 invalid_client_event_id", async () => {
    const res = await app.handle(
      post(DEV_USER_DELTA, { visitor_name: "Ana", document_number: "1020", client_event_id: "no-es-uuid" }),
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: "invalid_client_event_id" });
  });
});

describe("manual document number: format only, never echoed", () => {
  test("a document number with letters answers 400 invalid_document_number without echoing it", async () => {
    const res = await app.handle(post(DEV_USER_DELTA, { visitor_name: "Ana", document_number: "CC-12A4" }));
    expect(res.status).toBe(400);
    const text = await res.text();
    expect(JSON.parse(text)).toMatchObject({ error: "invalid_document_number" });
    expect(text).not.toContain("CC-12A4");
  });
});
