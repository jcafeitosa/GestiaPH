// J1 offline idempotency at the gate (RF-022): the stable client event id may arrive as the
// Idempotency-Key header instead of the body field, and checkout/notify accept and validate the
// header. Replays answer the original record (200) and write nothing new. Needs TEST_DATABASE_URL.
import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import { DEV_COPROPERTY_A, DEV_USER_DELTA, resetDevTenantStore } from "../../tenant/dev-store.ts";
import { resetOperationsFixtures } from "./fixture-store.ts";

const app = createApp();
const DOC = "1020304050";

function req(method: string, path: string, body?: unknown, extraHeaders: Record<string, string> = {}): Request {
  return new Request("http://localhost" + path, {
    method,
    headers: {
      "x-coproperty-id": DEV_COPROPERTY_A,
      "x-dev-user-id": DEV_USER_DELTA,
      "content-type": "application/json",
      ...extraHeaders,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

beforeEach(async () => {
  resetDevTenantStore();
  await resetOperationsFixtures();
});

describe("J1: Idempotency-Key header on porteria entry handlers", () => {
  test("walk-in with the key only in the header registers once; the replay answers 200 with the same visit", async () => {
    const key = randomUUID();
    const headers = { "idempotency-key": key };
    const body = { visitor_name: "Ana", document_number: DOC };
    const first = await app.handle(req("POST", "/v1/porteria/visits", body, headers));
    const second = await app.handle(req("POST", "/v1/porteria/visits", body, headers));
    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    const firstVisit = ((await first.json()) as { visit: { id: string } }).visit;
    const secondVisit = ((await second.json()) as { visit: { id: string } }).visit;
    expect(secondVisit.id).toBe(firstVisit.id);
  });

  test("a malformed Idempotency-Key header answers 400 invalid_client_event_id and writes nothing", async () => {
    const bad = await app.handle(
      req("POST", "/v1/porteria/visits", { visitor_name: "Ana", document_number: DOC }, { "idempotency-key": "no-es-uuid" }),
    );
    expect(bad.status).toBe(400);
    expect(await bad.json()).toMatchObject({ error: "invalid_client_event_id" });
  });

  test("check-out with an Idempotency-Key is replayable: same instant twice, malformed key refused", async () => {
    const created = await app.handle(
      req("POST", "/v1/porteria/visits", { visitor_name: "Ana", document_number: DOC, client_event_id: randomUUID() }),
    );
    expect(created.status).toBe(201);
    const visit = ((await created.json()) as { visit: { id: string } }).visit;

    const badKey = await app.handle(
      req("POST", "/v1/porteria/visits/" + visit.id + "/check-out", undefined, { "idempotency-key": "no-es-uuid" }),
    );
    expect(badKey.status).toBe(400);
    expect(await badKey.json()).toMatchObject({ error: "invalid_client_event_id" });

    const headers = { "idempotency-key": randomUUID() };
    const first = await app.handle(req("POST", "/v1/porteria/visits/" + visit.id + "/check-out", undefined, headers));
    const second = await app.handle(req("POST", "/v1/porteria/visits/" + visit.id + "/check-out", undefined, headers));
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    const firstBody = (await first.json()) as { visit: { checked_out_at: string } };
    const secondBody = (await second.json()) as { visit: { checked_out_at: string } };
    expect(secondBody.visit.checked_out_at).toBe(firstBody.visit.checked_out_at);
  });

  test("parcel registration with the key only in the header registers once; the replay answers 200 with the same id", async () => {
    const headers = { "idempotency-key": randomUUID() };
    const body = { recipient_unit: "5631" };
    const first = await app.handle(req("POST", "/v1/parcels", body, headers));
    const second = await app.handle(req("POST", "/v1/parcels", body, headers));
    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    const firstBody = (await first.json()) as { id: string };
    const secondBody = (await second.json()) as { id: string };
    expect(secondBody.id).toBe(firstBody.id);
  });

  test("notify with a malformed Idempotency-Key is refused; with a valid key it answers 200 and replays 200", async () => {
    const created = await app.handle(req("POST", "/v1/parcels", { recipient_unit: "5632" }));
    expect(created.status).toBe(201);
    const parcel = (await created.json()) as { id: string };

    const badKey = await app.handle(
      req("POST", "/v1/parcels/" + parcel.id + "/notify", undefined, { "idempotency-key": "no-es-uuid" }),
    );
    expect(badKey.status).toBe(400);
    expect(await badKey.json()).toMatchObject({ error: "validation_error" });

    const headers = { "idempotency-key": randomUUID() };
    const first = await app.handle(req("POST", "/v1/parcels/" + parcel.id + "/notify", undefined, headers));
    const second = await app.handle(req("POST", "/v1/parcels/" + parcel.id + "/notify", undefined, headers));
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
  });
});
