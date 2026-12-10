// POST /v1/access/doors/:id/unlock through the app (M12 PR 1). Needs TEST_DATABASE_URL (dev auth + Postgres).
// The event store is append-only: this suite never deletes a coproperty or an event. Every run uses fresh
// Idempotency-Key values, so reruns do not collide.
import { describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { createApp } from "../app.ts";
import { db } from "../db/client.ts";
import { coproperties, managementCompanies } from "../db/schema.ts";
import { enterOwnerTenantScope } from "../tenant/rls.ts";
import {
  DEV_COPROPERTY_A,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_DELTA,
  DEV_USER_KAPPA,
} from "../tenant/dev-store.ts";
import { doorCommandStreamId } from "./door-unlock-rules.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const DOOR = "7d2f6b1e-8a3c-4e5f-9a0b-1c2d3e4f5a6b";
const OTHER_DOOR = "8e3f7c2d-9b4d-4f6a-8b1c-2d3e4f5a6b7c";

function unlock(opts: {
  userId?: string | null;
  door?: string;
  key?: string | null;
  body?: unknown;
  rawBody?: string;
  coproperty?: string;
}): Request {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (opts.userId !== null) headers["x-dev-user-id"] = opts.userId ?? DEV_USER_KAPPA;
  headers["x-coproperty-id"] = opts.coproperty ?? DEV_COPROPERTY_A;
  if (opts.key !== null) headers["idempotency-key"] = opts.key ?? randomUUID();
  const body = opts.rawBody ?? JSON.stringify(opts.body ?? { reason: "Visitante autorizado por portería" });
  return new Request(`http://localhost/v1/access/doors/${opts.door ?? DOOR}/unlock`, {
    method: "POST",
    headers,
    body,
  });
}

/** Stored event rows of one stream, read as the owner inside the tenant scope (RLS applies to owner too). */
async function streamRows(streamId: string): Promise<Array<{ type: string; payload: unknown }>> {
  return db.transaction(async (tx) => {
    await enterOwnerTenantScope(tx, DEV_COPROPERTY_A);
    const rows = await tx.execute(
      sql`select type, payload from event_store where coproperty_id = ${DEV_COPROPERTY_A}::uuid and stream_id = ${streamId} order by stream_version`,
    );
    return rows as unknown as Array<{ type: string; payload: unknown }>;
  });
}

describe.skipIf(!DB_TESTS)("POST /v1/access/doors/:id/unlock", () => {
  test("seed tenant rows used by the event store (insert-only, never deleted)", async () => {
    await db.insert(managementCompanies).values({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "access test" }).onConflictDoNothing();
    await db
      .insert(coproperties)
      .values({ id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "A", countryCode: "CO" })
      .onConflictDoNothing();
  });

  test("a supervisor gets 201 with command_id and status queued, and one event is recorded", async () => {
    const app = createApp();
    const key = randomUUID();
    const res = await app.handle(unlock({ key }));
    expect(res.status).toBe(201);
    const body = (await res.json()) as { command_id: string; status: string };
    expect(body.status).toBe("queued");
    expect(body.command_id).toMatch(/^[0-9a-f-]{36}$/);

    const rows = await streamRows(doorCommandStreamId(key));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.type).toBe("access.door_command.requested.v1");
    expect(rows[0]?.payload).toMatchObject({ command_id: body.command_id, door_id: DOOR, action: "unlock" });
  });

  test("a repeated Idempotency-Key replays with 200 and the same body, without a second event", async () => {
    const app = createApp();
    const key = randomUUID();
    const first = await app.handle(unlock({ key }));
    const firstBody = await first.json();
    const second = await app.handle(unlock({ key }));
    expect(second.status).toBe(200);
    expect(await second.json()).toEqual(firstBody);
    expect(await streamRows(doorCommandStreamId(key))).toHaveLength(1);
  });

  test("two concurrent requests with one key record one command", async () => {
    const app = createApp();
    const key = randomUUID();
    const [a, b] = await Promise.all([app.handle(unlock({ key })), app.handle(unlock({ key }))]);
    expect([a.status, b.status].sort()).toEqual([200, 201]);
    const bodyA = await a.json();
    const bodyB = await b.json();
    expect(bodyA).toEqual(bodyB);
    expect(await streamRows(doorCommandStreamId(key))).toHaveLength(1);
  });

  test("the same key for another door is 409, not a silent replay", async () => {
    const app = createApp();
    const key = randomUUID();
    expect((await app.handle(unlock({ key }))).status).toBe(201);
    const res = await app.handle(unlock({ key, door: OTHER_DOOR }));
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "idempotencyKeyReused" });
  });

  test("a missing Idempotency-Key is 400 and records nothing", async () => {
    const app = createApp();
    const res = await app.handle(unlock({ key: null }));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "idempotencyKeyRequired" });
  });

  test("a missing reason is 400 and records nothing (RN-3)", async () => {
    const app = createApp();
    const key = randomUUID();
    const res = await app.handle(unlock({ key, body: {} }));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "reasonRequired" });
    expect(await streamRows(doorCommandStreamId(key))).toHaveLength(0);
  });

  test("a body that is not JSON is 400", async () => {
    const app = createApp();
    const res = await app.handle(unlock({ rawBody: "{not json" }));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "invalidBody" });
  });

  test("an invalid door id is 404", async () => {
    const app = createApp();
    const res = await app.handle(unlock({ door: "not-a-uuid" }));
    expect(res.status).toBe(404);
  });

  test("other roles get 403, even with a valid key", async () => {
    const app = createApp();
    const res = await app.handle(unlock({ userId: DEV_USER_DELTA }));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "forbiddenRole" });
    const admin = await app.handle(unlock({ userId: DEV_USER_ALPHA }));
    expect(admin.status).toBe(403);
  });

  test("no session is 401", async () => {
    const app = createApp();
    const res = await app.handle(unlock({ userId: null }));
    expect(res.status).toBe(401);
  });
});
