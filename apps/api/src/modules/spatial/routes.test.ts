// M67 / ADR-030 S3: HTTP gates of the space_node routes. Role checks run before any query, so the refusals
// and validation cases need no database.
import { beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import {
  DEV_COPROPERTY_A,
  DEV_USER_ALPHA,
  DEV_USER_ETA,
  DEV_USER_THETA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";

beforeEach(() => {
  resetDevTenantStore();
});

const app = createApp();

function req(method: string, path: string, user: string, body?: unknown): Request {
  const headers: Record<string, string> = {
    "x-coproperty-id": DEV_COPROPERTY_A,
    "x-dev-user-id": user,
  };
  if (body !== undefined) headers["content-type"] = "application/json";
  return new Request(`http://localhost${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe("space_node routes: gates that need no database", () => {
  test("staff cannot read the tree", async () => {
    const res = await app.handle(req("GET", "/v1/space-nodes", DEV_USER_THETA));
    expect(res.status).toBe(403);
  });

  test("staff cannot read the configuration validation", async () => {
    const res = await app.handle(req("GET", "/v1/space-nodes/validation", DEV_USER_THETA));
    expect(res.status).toBe(403);
  });

  test("director cannot create a node (admin_ph only)", async () => {
    const res = await app.handle(
      req("POST", "/v1/space-nodes", DEV_USER_ETA, { kind: "torre", code: "T1", name: "Torre 1" }),
    );
    expect(res.status).toBe(403);
  });

  test("director cannot apply a template (admin_ph only)", async () => {
    const res = await app.handle(req("POST", "/v1/space-nodes/template", DEV_USER_ETA, { typology: "T1" }));
    expect(res.status).toBe(403);
  });

  test("admin_ph gets 400 for an unknown node kind", async () => {
    const res = await app.handle(
      req("POST", "/v1/space-nodes", DEV_USER_ALPHA, { kind: "castillo", code: "C1", name: "Castillo" }),
    );
    expect(res.status).toBe(400);
  });

  test("admin_ph gets 400 for a template with floors out of range", async () => {
    const res = await app.handle(
      req("POST", "/v1/space-nodes/template", DEV_USER_ALPHA, { typology: "T1", floors: 99 }),
    );
    expect(res.status).toBe(400);
  });
});
