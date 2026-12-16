// RF-077 (#359): reservation and work task bodies are checked at the HTTP edge. A value of the wrong type,
// a value above its limit or an assignee that is not a member id is answered 400 before any database access,
// so these tests need no TEST_DATABASE_URL.
import { describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import { DEV_COPROPERTY_A, DEV_USER_ALPHA, resetDevTenantStore } from "../../tenant/dev-store.ts";
import { handleCreateWorkTaskFromPqrs } from "./handlers.ts";

const app = createApp();
const AREA_ID = "a0000000-0000-4000-8000-000000000001";
const UNIT_ID = "b0000000-0000-4000-8000-000000000001";
const TASK_ID = "c0000000-0000-4000-8000-000000000001";

function headers(): Record<string, string> {
  return {
    "content-type": "application/json",
    "x-coproperty-id": DEV_COPROPERTY_A,
    "x-dev-user-id": DEV_USER_ALPHA,
  };
}

function postReservation(overrides: Record<string, unknown>): Request {
  const start = new Date(Date.now() + 10 * 24 * 3600_000);
  const end = new Date(start.getTime() + 2 * 3600_000);
  return new Request("http://localhost/v1/reservations", {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      area_id: AREA_ID,
      unit_id: UNIT_ID,
      starts_at: start.toISOString(),
      ends_at: end.toISOString(),
      guest_count: 2,
      motivo: "Reserva creada por la administración",
      ...overrides,
    }),
  });
}

function patchTask(body: Record<string, unknown>): Request {
  return new Request(`http://localhost/v1/workforce/tasks/${TASK_ID}`, {
    method: "PATCH",
    headers: headers(),
    body: JSON.stringify({ status: "in_progress", ...body }),
  });
}

async function expectRejected(res: Response, status: number, error: string): Promise<void> {
  expect(res.status).toBe(status);
  expect(await res.json()).toMatchObject({ error });
}

describe("RF-077: reservation body types and limits", () => {
  test("area_id that is not a string answers 400 invalid_payload", async () => {
    resetDevTenantStore();
    await expectRejected(await app.handle(postReservation({ area_id: 42 })), 400, "invalid_payload");
  });

  test("unit_id given as an array answers 400 invalid_payload (String([uuid]) matches the UUID regex)", async () => {
    resetDevTenantStore();
    await expectRejected(await app.handle(postReservation({ unit_id: [UNIT_ID] })), 400, "invalid_payload");
  });

  test("starts_at that is a number, not an ISO datetime string, answers 400 invalid_payload", async () => {
    resetDevTenantStore();
    await expectRejected(await app.handle(postReservation({ starts_at: 1234 })), 400, "invalid_payload");
  });

  test("guest_count above the ceiling answers 400 invalid_payload", async () => {
    resetDevTenantStore();
    await expectRejected(await app.handle(postReservation({ guest_count: 501 })), 400, "invalid_payload");
  });

  test("guest_count as a string answers 400 invalid_payload", async () => {
    resetDevTenantStore();
    await expectRejected(await app.handle(postReservation({ guest_count: "2" })), 400, "invalid_payload");
  });

  test("a start beyond the 90-day window answers 400 too_far before any database access", async () => {
    resetDevTenantStore();
    const start = new Date(Date.now() + 200 * 24 * 3600_000);
    const end = new Date(start.getTime() + 3600_000);
    await expectRejected(
      await app.handle(postReservation({ starts_at: start.toISOString(), ends_at: end.toISOString() })),
      400,
      "too_far",
    );
  });
});

describe("RF-077: work task body types and limits", () => {
  test("assignee_user_id that is an empty string answers 400 invalid_assignee", async () => {
    resetDevTenantStore();
    await expectRejected(await app.handle(patchTask({ assignee_user_id: "" })), 400, "invalid_assignee");
  });

  test("assignee_user_id that is not a member id answers 400 invalid_assignee", async () => {
    resetDevTenantStore();
    await expectRejected(
      await app.handle(patchTask({ assignee_user_id: "usuario-no-uuid" })),
      400,
      "invalid_assignee",
    );
  });

  test("an unparseable window date answers 400 invalid_window", async () => {
    resetDevTenantStore();
    await expectRejected(
      await app.handle(patchTask({ area_id: AREA_ID, starts_at: "no-es-fecha", ends_at: "2026-12-20T10:00:00Z" })),
      400,
      "invalid_window",
    );
  });

  test("an area_id above the length ceiling answers 400 invalid_window", async () => {
    resetDevTenantStore();
    const longArea = "x".repeat(101);
    await expectRejected(
      await app.handle(
        patchTask({ area_id: longArea, starts_at: "2026-12-20T10:00:00Z", ends_at: "2026-12-20T12:00:00Z" }),
      ),
      400,
      "invalid_window",
    );
  });

  test("creating a task from a PQRS with an unparseable window answers 400 invalid_window", async () => {
    resetDevTenantStore();
    const req = new Request("http://localhost/v1/pqrs/pqrs-001/work-task", {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ priority: "routine", area_id: AREA_ID, starts_at: "ayer", ends_at: "hoy" }),
    });
    await expectRejected(await handleCreateWorkTaskFromPqrs(req, "pqrs-001"), 400, "invalid_window");
  });
});
