// M7 RN-3 / T-3 / T-13: a reservation must end after it starts, compared as instants (not as text), so
// timestamps with different UTC offsets are ordered correctly. Rejected before any database access.
import { describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import { DEV_COPROPERTY_A, DEV_USER_ZETA, resetDevTenantStore } from "../../tenant/dev-store.ts";

const app = createApp();

function post(body: Record<string, unknown>): Request {
  return new Request("http://localhost/v1/reservations", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-coproperty-id": DEV_COPROPERTY_A,
      "x-dev-user-id": DEV_USER_ZETA,
    },
    body: JSON.stringify({
      area_id: "a0000000-0000-4000-8000-000000000001",
      unit_id: "b0000000-0000-4000-8000-000000000001",
      guest_count: 2,
      ...body,
    }),
  });
}

describe("reservations: range is checked as instants", () => {
  test("end before start answers 400 invalid_range", async () => {
    resetDevTenantStore();
    const res = await app.handle(post({ starts_at: "2026-12-20T12:00:00Z", ends_at: "2026-12-20T10:00:00Z" }));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: "invalid_range" });
  });

  test("end equal to start answers 400 invalid_range", async () => {
    resetDevTenantStore();
    const res = await app.handle(post({ starts_at: "2026-12-20T10:00:00Z", ends_at: "2026-12-20T10:00:00Z" }));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: "invalid_range" });
  });

  test("different offsets are compared as instants: 14:00Z ends before 10:00-05:00 (= 15:00Z) starts", async () => {
    // Textually "2026-12-20T14:00:00Z" sorts after "2026-12-20T10:00:00-05:00", but 14:00Z is before 15:00Z.
    resetDevTenantStore();
    const res = await app.handle(post({ starts_at: "2026-12-20T10:00:00-05:00", ends_at: "2026-12-20T14:00:00Z" }));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: "invalid_range" });
  });
});
