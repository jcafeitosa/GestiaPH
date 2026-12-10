// M70 fatia 2: el endpoint interno de rlm_rest exige el secreto compartido antes de tocar nada.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { handleRadiusAuthorize } from "./radius-handlers.ts";

const SECRET = "radius-shared-secret-0000000000000000";
const COPRO = "11111111-1111-4111-8111-111111111111";
const prev = process.env.RADIUS_REST_SECRET;

beforeAll(() => {
  process.env.RADIUS_REST_SECRET = SECRET;
});
afterAll(() => {
  if (prev === undefined) delete process.env.RADIUS_REST_SECRET;
  else process.env.RADIUS_REST_SECRET = prev;
});

const req = (headers: Record<string, string>, body: unknown) =>
  new Request("http://api.test/v1/internal/radius/x/authorize", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });

describe("RADIUS authorize endpoint guards", () => {
  test("refuses without the shared secret", async () => {
    const res = await handleRadiusAuthorize(req({}, { username: "a.b.c", password: "x" }), COPRO);
    expect(res.status).toBe(401);
  });

  test("refuses a wrong shared secret", async () => {
    const res = await handleRadiusAuthorize(req({ "x-radius-shared-secret": "nope" }, { username: "a.b.c", password: "x" }), COPRO);
    expect(res.status).toBe(401);
  });

  test("rejects a malformed copropiedad id even with the right secret", async () => {
    const res = await handleRadiusAuthorize(req({ "x-radius-shared-secret": SECRET }, { username: "a.b.c", password: "x" }), "no-uuid");
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ control: { "Auth-Type": "Reject" } });
  });

  test("rejects a body without username or password", async () => {
    const res = await handleRadiusAuthorize(req({ "x-radius-shared-secret": SECRET }, { username: "a.b.c" }), COPRO);
    expect(res.status).toBe(401);
  });
});
