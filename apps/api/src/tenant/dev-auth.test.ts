// T-5: the dev header must not authenticate unless GESTIAPH_E0_DEV_AUTH=1.
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../app.ts";
import { DEV_COPROPERTY_A, DEV_USER_ALPHA, resetDevTenantStore } from "./dev-store.ts";

const prevDevAuth = process.env.GESTIAPH_E0_DEV_AUTH;

beforeEach(() => {
  resetDevTenantStore();
});

afterEach(() => {
  if (prevDevAuth === undefined) delete process.env.GESTIAPH_E0_DEV_AUTH;
  else process.env.GESTIAPH_E0_DEV_AUTH = prevDevAuth;
});

const pingRequest = () =>
  new Request("http://localhost/v1/tenant/ping", {
    headers: {
      "x-dev-user-id": DEV_USER_ALPHA,
      "x-coproperty-id": DEV_COPROPERTY_A,
    },
  });

describe("T-5 dev auth header", () => {
  test.each([undefined, "0", "true"])(
    "GESTIAPH_E0_DEV_AUTH=%p does not authenticate x-dev-user-id",
    async (value) => {
      if (value === undefined) delete process.env.GESTIAPH_E0_DEV_AUTH;
      else process.env.GESTIAPH_E0_DEV_AUTH = value;
      const res = await createApp().handle(pingRequest());
      expect(res.status).toBe(401);
    },
  );

  test("GESTIAPH_E0_DEV_AUTH=1 authenticates the same request", async () => {
    process.env.GESTIAPH_E0_DEV_AUTH = "1";
    const res = await createApp().handle(pingRequest());
    expect(res.status).toBe(200);
  });
});
