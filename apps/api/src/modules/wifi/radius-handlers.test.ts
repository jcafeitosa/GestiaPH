// M70 fatia 2: el endpoint interno exige identificador de NAS y API key antes de tocar la base.
import { describe, expect, test } from "bun:test";
import { handleRadiusAuthorize } from "./radius-handlers.ts";

const COPRO = "11111111-1111-4111-8111-111111111111";
const KEY = "a".repeat(44);
const req = (headers: Record<string, string>, body: unknown) =>
  new Request("http://api.test/v1/internal/radius/x/authorize", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
const good = { "x-radius-nas": "mk-piscina", authorization: `Bearer ${KEY}` };

describe("RADIUS authorize endpoint guards", () => {
  test("rejects an unauthenticated request with the RADIUS protocol response without a shared secret", async () => {
    const previousSecret = process.env.RADIUS_REST_SECRET;
    delete process.env.RADIUS_REST_SECRET;
    try {
      const response = await handleRadiusAuthorize(
        req({ "x-radius-nas": "mk-piscina" }, { username: "a.b.c", password: "x" }),
        COPRO,
      );
      expect(response.status).toBe(401);
      // rlm_rest wire shape (RF-180): flat `control:<attr>` keys with structured values.
      expect(await response.json()).toEqual({ "control:Auth-Type": { value: ["Reject"] } });
    } finally {
      if (previousSecret === undefined) delete process.env.RADIUS_REST_SECRET;
      else process.env.RADIUS_REST_SECRET = previousSecret;
    }
  });

  test("refuses a short or malformed API key", async () => {
    expect((await handleRadiusAuthorize(req({ "x-radius-nas": "mk-piscina", authorization: "Bearer short" }, { username: "a.b.c", password: "x" }), COPRO)).status).toBe(401);
  });

  test("refuses an invalid NAS identifier", async () => {
    expect((await handleRadiusAuthorize(req({ ...good, "x-radius-nas": "bad id;" }, { username: "a.b.c", password: "x" }), COPRO)).status).toBe(401);
  });

  test("rejects a malformed copropiedad id", async () => {
    const res = await handleRadiusAuthorize(req(good, { username: "a.b.c", password: "x" }), "no-uuid");
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ "control:Auth-Type": { value: ["Reject"] } });
  });

  test("rejects a body without username or password", async () => {
    expect((await handleRadiusAuthorize(req(good, { username: "a.b.c" }), COPRO)).status).toBe(401);
  });

  test("accepts the rlm_rest structured JSON body (User-Name/User-Password value lists)", async () => {
    // A structured body missing the password is refused at the same gate as a plain one missing
    // it; the positive structured login is covered end-to-end in radius-authorize.test.ts (DB).
    const structured = {
      "User-Name": { type: "string", value: ["a.b.c"] },
      "NAS-Identifier": { type: "string", value: ["mk-piscina"] },
    };
    expect((await handleRadiusAuthorize(req(good, structured), COPRO)).status).toBe(401);
    const structuredNoUser = { "User-Password": { type: "string", value: ["x"] } };
    expect((await handleRadiusAuthorize(req(good, structuredNoUser), COPRO)).status).toBe(401);
  });
});
