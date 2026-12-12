// M69 agenda routes: auth, role and input validation. No database: each assertion is decided before the first query.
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
const someId = "11111111-1111-4111-8111-111111111111";
const event = { title: "Asamblea", starts_at: "2099-01-10T15:00:00Z", ends_at: "2099-01-10T16:00:00Z" };

describe("M69 agenda: auth and role", () => {
  test("agenda needs a session, and revisor fiscal is outside the reader set", async () => {
    expect((await app.handle(req("GET", "/v1/intranet/events", null))).status).toBe(401);
    expect((await app.handle(req("GET", "/v1/intranet/events", DEV_USER_EPSILON))).status).toBe(403);
  });
  test("create and edit are admin_ph only", async () => {
    for (const user of [DEV_USER_ZETA, DEV_USER_GAMMA, DEV_USER_DELTA]) {
      expect((await app.handle(req("POST", "/v1/intranet/events", user, event))).status).toBe(403);
      expect((await app.handle(req("PATCH", `/v1/intranet/events/${someId}`, user, { status: "cancelled" }))).status).toBe(403);
    }
  });
  test("ICS download needs a session", async () => {
    expect((await app.handle(req("GET", `/v1/intranet/events/${someId}/ics`, null))).status).toBe(401);
  });
});

describe("M69 agenda: input validation", () => {
  test("create rejects a past start, reversed times and a blank title", async () => {
    expect((await app.handle(req("POST", "/v1/intranet/events", DEV_USER_ALPHA, { ...event, starts_at: "2020-01-01T10:00:00Z", ends_at: "2020-01-01T11:00:00Z" }))).status).toBe(400);
    expect((await app.handle(req("POST", "/v1/intranet/events", DEV_USER_ALPHA, { ...event, ends_at: "2099-01-10T14:00:00Z" }))).status).toBe(400);
    expect((await app.handle(req("POST", "/v1/intranet/events", DEV_USER_ALPHA, { ...event, title: " " }))).status).toBe(400);
  });
  test("edit with an empty body or a non-cancel status is rejected; a malformed id is not found", async () => {
    expect((await app.handle(req("PATCH", `/v1/intranet/events/${someId}`, DEV_USER_ALPHA, {}))).status).toBe(400);
    expect((await app.handle(req("PATCH", `/v1/intranet/events/${someId}`, DEV_USER_ALPHA, { status: "scheduled" }))).status).toBe(400);
    expect((await app.handle(req("PATCH", "/v1/intranet/events/not-a-uuid", DEV_USER_ALPHA, { title: "x" }))).status).toBe(404);
  });
  test("RSVP accepts going or not_going only, and porteria cannot RSVP", async () => {
    expect((await app.handle(req("PUT", `/v1/intranet/events/${someId}/rsvp`, DEV_USER_ALPHA, { response: "maybe" }))).status).toBe(400);
    expect((await app.handle(req("PUT", `/v1/intranet/events/${someId}/rsvp`, DEV_USER_DELTA, { response: "going" }))).status).toBe(403);
  });
  test("ICS with a malformed id is not found", async () => {
    expect((await app.handle(req("GET", "/v1/intranet/events/not-a-uuid/ics", DEV_USER_ALPHA))).status).toBe(404);
  });
});
