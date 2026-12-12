// M69 posts routes: auth, role and input validation. No database: each assertion is decided before the first query.
import { beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import {
  DEV_COPROPERTY_A,
  DEV_USER_ALPHA,
  DEV_USER_DELTA,
  DEV_USER_EPSILON,
  DEV_USER_GAMMA,
  DEV_USER_ZETA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";

beforeEach(() => {
  resetDevTenantStore();
});
const app = createApp();

function req(method: string, path: string, user: string | null, body?: unknown): Request {
  const headers: Record<string, string> = { "x-coproperty-id": DEV_COPROPERTY_A };
  if (user) headers["x-dev-user-id"] = user;
  if (body !== undefined) headers["content-type"] = "application/json";
  return new Request(`http://localhost${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
const post = { kind: "news", title: "Corte de agua", body: "Mañana de 8:00 a 12:00." };
const someId = "11111111-1111-4111-8111-111111111111";

describe("M69 posts: auth and role", () => {
  test("feed needs a session", async () => {
    expect((await app.handle(req("GET", "/v1/intranet/posts", null))).status).toBe(401);
  });
  test("feed is refused for roles outside the reader set (revisor fiscal)", async () => {
    expect((await app.handle(req("GET", "/v1/intranet/posts", DEV_USER_EPSILON))).status).toBe(403);
  });
  test("manage list, create and update are admin_ph only", async () => {
    for (const user of [DEV_USER_ZETA, DEV_USER_GAMMA, DEV_USER_DELTA]) {
      expect((await app.handle(req("GET", "/v1/intranet/posts/manage", user))).status).toBe(403);
      expect((await app.handle(req("POST", "/v1/intranet/posts", user, post))).status).toBe(403);
      expect((await app.handle(req("PATCH", `/v1/intranet/posts/${someId}`, user, { pinned: true }))).status).toBe(403);
    }
  });
});

describe("M69 posts: input validation (admin_ph)", () => {
  test("create rejects an unknown kind and an empty body", async () => {
    expect((await app.handle(req("POST", "/v1/intranet/posts", DEV_USER_ALPHA, { ...post, kind: "ad" }))).status).toBe(400);
    expect((await app.handle(req("POST", "/v1/intranet/posts", DEV_USER_ALPHA, { ...post, body: " " }))).status).toBe(400);
  });
  test("create rejects publishing with an expiry in the past", async () => {
    const res = await app.handle(
      req("POST", "/v1/intranet/posts", DEV_USER_ALPHA, { ...post, publish: true, expiresAt: "2020-01-01T00:00:00Z" }),
    );
    expect(res.status).toBe(400);
  });
  test("update with an empty body is rejected and a malformed id is not found", async () => {
    expect((await app.handle(req("PATCH", `/v1/intranet/posts/${someId}`, DEV_USER_ALPHA, {}))).status).toBe(400);
    expect((await app.handle(req("PATCH", "/v1/intranet/posts/not-a-uuid", DEV_USER_ALPHA, { pinned: true }))).status).toBe(404);
  });
  test("list rejects a bad kind, limit or cursor before querying", async () => {
    for (const q of ["kind=ad", "limit=0", "limit=51", "status=gone"]) {
      expect((await app.handle(req("GET", `/v1/intranet/posts/manage?${q}`, DEV_USER_ALPHA))).status).toBe(400);
    }
  });
});
