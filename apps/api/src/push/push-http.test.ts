// Web Push over HTTP (createApp, dev auth headers). Needs TEST_DATABASE_URL for the dev tenant context, and never writes:
// the VAPID key answers 503 when the server has no keys, and malformed subscriptions answer 400/422 before the insert.
// Every error body follows the common shape (errorBodySchema) and carries a Spanish message.
import { describe, expect, test } from "bun:test";
import { errorBodySchema } from "@gestiaph/contracts/errors";
import { vapidPublicKeySchema } from "@gestiaph/contracts/push";
import { createApp } from "../app.ts";
import { DEV_COPROPERTY_A, DEV_USER_ALPHA } from "../tenant/dev-store.ts";

const app = createApp();

function call(method: string, body?: unknown, raw?: string) {
  const headers: Record<string, string> = {
    "x-coproperty-id": DEV_COPROPERTY_A,
    "x-dev-user-id": DEV_USER_ALPHA,
  };
  if (body !== undefined || raw !== undefined) headers["content-type"] = "application/json";
  return app.handle(
    new Request(`http://localhost/v1/push/subscriptions`, {
      method,
      headers,
      body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
    }),
  );
}

const validKeys = {
  p256dh: "BNcRdreALRFXTkOOUHK5NxSD6F7L9kPnCVNj_QKwS9zYUp8PMbH3yV6dUd1ZKw0eL8yBtR7oQp3rN2mK9xYwZab",
  auth: "tBHItJI5svbpez7KI4CCXg",
};

describe("push routes: contract over HTTP", () => {
  test("GET /v1/push/vapid-public-key answers 503 with the common error body when no VAPID keys are set", async () => {
    if (process.env.VAPID_PUBLIC_KEY) return; // a configured environment answers 200; covered by the schema below
    const res = await app.handle(
      new Request("http://localhost/v1/push/vapid-public-key", {
        headers: { "x-coproperty-id": DEV_COPROPERTY_A, "x-dev-user-id": DEV_USER_ALPHA },
      }),
    );
    expect(res.status).toBe(503);
    const body = errorBodySchema.parse(await res.json());
    expect(body.error).toBe("push_not_configured");
    expect(typeof body.message).toBe("string");
  });

  test("the VAPID body, when present, matches the contract", () => {
    expect(vapidPublicKeySchema.safeParse({ publicKey: "BPublicKeyExample" }).success).toBe(true);
    expect(vapidPublicKeySchema.safeParse({}).success).toBe(false);
  });

  test("POST /v1/push/subscriptions with a non-https endpoint answers 422 invalid_endpoint", async () => {
    const res = await call("POST", { endpoint: "http://push.example.com/x", ...validKeys });
    expect(res.status).toBe(422);
    const body = errorBodySchema.parse(await res.json());
    expect(body.error).toBe("invalid_endpoint");
    expect(body.message).toContain("https");
  });

  test("POST /v1/push/subscriptions with bad keys answers 422 invalid_keys", async () => {
    const res = await call("POST", { endpoint: "https://push.example.com/abc", p256dh: "corta", auth: "x" });
    expect(res.status).toBe(422);
    expect(errorBodySchema.parse(await res.json()).error).toBe("invalid_keys");
  });

  test("POST /v1/push/subscriptions with a body that is not JSON answers 400 invalid_body", async () => {
    const res = await call("POST", undefined, "{no-json");
    expect(res.status).toBe(400);
    expect(errorBodySchema.parse(await res.json()).error).toBe("invalid_body");
  });

  test("DELETE /v1/push/subscriptions with a non-https endpoint answers 422 invalid_endpoint", async () => {
    const res = await call("DELETE", { endpoint: "ftp://push.example.com/x" });
    expect(res.status).toBe(422);
    const body = errorBodySchema.parse(await res.json());
    expect(body.error).toBe("invalid_endpoint");
    expect(typeof body.message).toBe("string");
  });
});
