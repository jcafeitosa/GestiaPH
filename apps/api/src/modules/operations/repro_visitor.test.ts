import { describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import { DEV_USER_DELTA, DEV_COPROPERTY_A, resetDevTenantStore } from "../../tenant/dev-store.ts";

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

test("repro: walk-in then checkout", async () => {
  const res = await app.handle(
    post(DEV_USER_DELTA, {
      visitor_name: "Repro",
      document_type: "CC",
      document_number: "1020304050",
      destination: "X",
    }),
  );
  const body = (await res.json()) as { visit: { id: string; checked_in_at: string } };
  console.log("REPRO create status:", res.status);
  console.log("REPRO visit:", JSON.stringify(body.visit));

  const co = await app.handle(
    new Request(`http://localhost/v1/porteria/visits/${body.visit.id}/check-out`, {
      method: "POST",
      headers: {
        "x-coproperty-id": DEV_COPROPERTY_A,
        "x-dev-user-id": DEV_USER_DELTA,
      },
    }),
  );
  console.log("REPRO checkout status:", co.status);
  console.log("REPRO checkout body:", await co.text());
});
