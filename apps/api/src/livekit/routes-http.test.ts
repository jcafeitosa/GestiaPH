// HTTP-level tests for the call routes: POST /v1/calls/token, GET /v1/calls/walkie/channels,
// POST /v1/calls/recording/consent and POST /v1/calls/recording/start. Gated on TEST_DATABASE_URL.
// No real LiveKit: the server URL points at a local fake Twirp server (Bun.serve on 127.0.0.1) that answers the
// two RPCs the handlers use. Join tokens are signed locally with a test secret.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { TokenVerifier } from "livekit-server-sdk";
import { eq, and } from "drizzle-orm";
import { createApp } from "../app.ts";
import { db } from "../db/client.ts";
import { user } from "../db/auth-schema.ts";
import { eventStore, recordingConsents, units, walkieChannels } from "../db/schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_BETA,
  DEV_USER_DELTA,
  DEV_USER_EPSILON,
  DEV_USER_GAMMA,
  DEV_USER_ETA,
  DEV_USER_ZETA,
  findMembership,
} from "../tenant/dev-store.ts";
import { ensureDevMemberships, ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../tenant/owner-write.ts";
import { buildRoomName } from "./rooms.ts";

type CleanupReporter = (error: unknown) => void;

async function withCleanup<T>(
  run: () => Promise<T>,
  cleanup: () => Promise<void>,
  reportCleanupError: CleanupReporter = (error) => {
    console.error("LiveKit walkie cleanup failed:", error);
  },
): Promise<T> {
  let outcome: { ok: true; value: T } | { ok: false; error: unknown };
  try {
    outcome = { ok: true, value: await run() };
  } catch (error) {
    outcome = { ok: false, error };
  }

  let cleanupFailed = false;
  let cleanupError: unknown;
  try {
    await cleanup();
  } catch (error) {
    cleanupFailed = true;
    cleanupError = error;
    try {
      reportCleanupError(error);
    } catch {
      // A reporting error must not hide the test error or cleanup error.
    }
  }

  if (!outcome.ok) throw outcome.error;
  if (cleanupFailed) throw cleanupError;
  return outcome.value;
}

test("cleanup errors are reported without replacing the original test error", async () => {
  const originalError = new Error("test assertion failed");
  const cleanupError = new Error("cleanup failed");
  let reportedError: unknown;

  await expect(
    withCleanup(
      async () => {
        throw originalError;
      },
      async () => {
        throw cleanupError;
      },
      (error) => {
        reportedError = error;
      },
    ),
  ).rejects.toBe(originalError);
  expect(reportedError).toBe(cleanupError);
});

test("cleanup failures are reported and rejected after a successful test body", async () => {
  const cleanupError = new Error("cleanup failed");
  let runCompleted = false;
  let reportedError: unknown;

  await expect(
    withCleanup(
      async () => {
        runCompleted = true;
        return "test succeeded";
      },
      async () => {
        throw cleanupError;
      },
      (error) => {
        reportedError = error;
      },
    ),
  ).rejects.toBe(cleanupError);
  expect(runCompleted).toBe(true);
  expect(reportedError).toBe(cleanupError);
});

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const RUN = crypto.randomUUID().slice(0, 8);
const LK_KEY = "APIlkroutes";
const LK_SECRET = "lk-routes-test-secret-0123456789abcdef";
// Recording storage is required by the start route (503 without it). The fake server never receives an S3 request.
const ENV_KEYS = [
  "LIVEKIT_URL",
  "LIVEKIT_API_KEY",
  "LIVEKIT_API_SECRET",
  "RECORDING_S3_ENDPOINT",
  "RECORDING_S3_BUCKET",
  "RECORDING_S3_ACCESS_KEY",
  "RECORDING_S3_SECRET_KEY",
] as const;

const S3_KEYS = ["RECORDING_S3_ENDPOINT", "RECORDING_S3_BUCKET", "RECORDING_S3_ACCESS_KEY", "RECORDING_S3_SECRET_KEY"] as const;

type FakeMode = "ok" | "roomNotFound" | "egressRejected";

describe.skipIf(!enabled)("call routes (HTTP, Postgres)", () => {
  const app = createApp();
  const A = DEV_COPROPERTY_A;
  const B = DEV_COPROPERTY_B;
  const asDelta = { user: DEV_USER_DELTA, copro: A };
  const asZeta = { user: DEV_USER_ZETA, copro: A };
  const asGamma = { user: DEV_USER_GAMMA, copro: A };

  // Fake LiveKit: answers ListParticipants and StartRoomCompositeEgress, nothing else.
  let fakeMode: FakeMode = "ok";
  let fakeParticipants: string[] = [];
  const egressRequests: Array<{ roomName?: string; fileOutputs?: Array<{ filepath?: string }> }> = [];
  let fake: ReturnType<typeof Bun.serve>;
  const prevEnv: Record<string, string | undefined> = {};

  let unitA = "";
  let unitB = "";
  let channelB = "";
  let channelA = "";

  type Opts = { user?: string; copro?: string; method?: string; body?: unknown; raw?: string };
  function call(path: string, opts: Opts = {}): Promise<Response> {
    const headers = new Headers();
    if (opts.user) headers.set("x-dev-user-id", opts.user);
    if (opts.copro) headers.set("x-coproperty-id", opts.copro);
    let body: string | undefined;
    if (opts.raw !== undefined) body = opts.raw;
    else if (opts.body !== undefined) body = JSON.stringify(opts.body);
    if (body !== undefined) headers.set("content-type", "application/json");
    const method = opts.method ?? (body !== undefined ? "POST" : "GET");
    return Promise.resolve(app.handle(new Request(`http://localhost${path}`, { method, headers, body })));
  }
  const post = (path: string, opts: Opts) => call(path, { ...opts, method: "POST" });

  beforeAll(async () => {
    // This suite inserts recording_consent rows, which reference memberships by FK (0144): seed the bonds it needs.
    await ensureDevMemberships();
    for (const k of ENV_KEYS) prevEnv[k] = process.env[k];
    fake = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      async fetch(req) {
        const { pathname } = new URL(req.url);
        if (pathname === "/twirp/livekit.RoomService/ListParticipants") {
          if (fakeMode === "roomNotFound") {
            return Response.json({ code: "not_found", msg: "requested room does not exist" }, { status: 404 });
          }
          return Response.json({ participants: fakeParticipants.map((identity) => ({ identity })) });
        }
        if (pathname === "/twirp/livekit.Egress/StartRoomCompositeEgress") {
          egressRequests.push((await req.json()) as (typeof egressRequests)[number]);
          if (fakeMode === "egressRejected") {
            return Response.json({ code: "invalid_argument", msg: "rejected by fake" }, { status: 400 });
          }
          return Response.json({ egressId: `EG_${RUN}`, status: "EGRESS_STARTING" });
        }
        return new Response("not found", { status: 404 });
      },
    });
    process.env.LIVEKIT_URL = `ws://127.0.0.1:${fake.port}`;
    process.env.LIVEKIT_API_KEY = LK_KEY;
    process.env.LIVEKIT_API_SECRET = LK_SECRET;
    process.env.RECORDING_S3_ENDPOINT = "http://127.0.0.1:9";
    process.env.RECORDING_S3_BUCKET = "gestiaph-recordings-test";
    process.env.RECORDING_S3_ACCESS_KEY = "test-access";
    process.env.RECORDING_S3_SECRET_KEY = "test-secret";

    // Fixtures: the dev users and coproperties must exist for the foreign keys. Inserts only, nothing is deleted.
    const now = new Date();
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." });
    await ownerInsertCoproperties([
        { id: A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
        { id: B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
      ]);
    for (const id of [DEV_USER_ALPHA, DEV_USER_BETA, DEV_USER_DELTA, DEV_USER_EPSILON, DEV_USER_GAMMA, DEV_USER_ETA, DEV_USER_ZETA]) {
      await db
        .insert(user)
        .values({ id, name: "calls-http", email: `${id}@test.local`, emailVerified: false, createdAt: now, updatedAt: now })
        .onConflictDoNothing();
    }

    unitA = crypto.randomUUID();
    unitB = crypto.randomUUID();
    await ownerTx(A, (tx) =>
      tx.insert(units).values({ id: unitA, copropertyId: A, countryCode: "CO", unitCode: `CA-${RUN}`, unitType: "apartamento", kindCode: "apartamento" }),
    );
    await ownerTx(B, (tx) =>
      tx.insert(units).values({ id: unitB, copropertyId: B, countryCode: "CO", unitCode: `CB-${RUN}`, unitType: "apartamento", kindCode: "apartamento" }),
    );
    const [ch] = await ownerTx(B, (tx) =>
      tx.insert(walkieChannels).values({ copropertyId: B, slug: `b-${RUN}`, displayName: `Canal B ${RUN}` }).returning({ id: walkieChannels.id }),
    );
    channelB = ch?.id ?? "";
  });

  afterAll(() => {
    fake?.stop(true);
    for (const k of ENV_KEYS) {
      const prev = prevEnv[k];
      if (prev === undefined) delete process.env[k];
      else process.env[k] = prev;
    }
  });

  // ---- POST /v1/calls/token ----

  test("token: a porteria user gets a signed join token for its own unit (200)", async () => {
    const res = await post("/v1/calls/token", { ...asDelta, body: { kind: "intercom", resourceId: unitA } });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { url: string; room: string; token: string; expiresInSeconds: number };
    expect(body.url).toBe(`ws://127.0.0.1:${fake.port}`);
    expect(body.expiresInSeconds).toBe(600);
    expect(body.room).toBe(buildRoomName({ copropertyId: A, kind: "intercom", resourceId: unitA }));
    const claims = await new TokenVerifier(LK_KEY, LK_SECRET).verify(body.token);
    expect(claims.sub).toBe(DEV_USER_DELTA);
    expect(claims.video?.room).toBe(body.room);
    expect(claims.video?.roomRecord).toBeFalsy();
  });

  test("walkie: the channel is seeded; a staff user without membership gets 403 until an admin adds them", async () => {
    const list = await call("/v1/calls/walkie/channels", asDelta);
    const channels = ((await list.json()) as { channels: Array<{ id: string; slug: string }> }).channels;
    channelA = channels.find((c) => c.slug === "general")?.id ?? "";
    expect(channelA).not.toBe("");

    // Reset delta to a known membership state and guarantee removal if a later assertion fails.
    await withCleanup(
      async () => {
        const prepared = await call(`/v1/calls/walkie/channels/${channelA}/members/${DEV_USER_DELTA}`, {
          user: DEV_USER_ALPHA,
          copro: A,
          method: "DELETE",
        });
        expect(prepared.status).toBe(204);

        const denied = await post("/v1/calls/token", { ...asDelta, body: { kind: "walkie", resourceId: channelA } });
        expect(denied.status).toBe(403);
        expect(((await denied.json()) as { error: string }).error).toBe("not_channel_member");

        const added = await post(`/v1/calls/walkie/channels/${channelA}/members`, { user: DEV_USER_ALPHA, copro: A, body: { userId: DEV_USER_DELTA } });
        expect(added.status).toBe(201);
        const again = await post(`/v1/calls/walkie/channels/${channelA}/members`, { user: DEV_USER_ALPHA, copro: A, body: { userId: DEV_USER_DELTA } });
        expect(again.status).toBe(200);

        const res = await post("/v1/calls/token", { ...asDelta, body: { kind: "walkie", resourceId: channelA } });
        expect(res.status).toBe(200);
        expect(((await res.json()) as { room: string }).room).toBe(buildRoomName({ copropertyId: A, kind: "walkie", resourceId: channelA }));

        const removed = await call(`/v1/calls/walkie/channels/${channelA}/members/${DEV_USER_DELTA}`, { user: DEV_USER_ALPHA, copro: A, method: "DELETE" });
        expect(removed.status).toBe(204);
        const afterRemove = await post("/v1/calls/token", { ...asDelta, body: { kind: "walkie", resourceId: channelA } });
        expect(afterRemove.status).toBe(403);
      },
      async () => {
        const cleanup = await call(`/v1/calls/walkie/channels/${channelA}/members/${DEV_USER_DELTA}`, {
          user: DEV_USER_ALPHA,
          copro: A,
          method: "DELETE",
        });
        expect(cleanup.status).toBe(204);
      },
    );
  });

  test("walkie members: only admin_ph manages members; a foreign or unknown channel is 404; a bad userId is 422", async () => {
    const notAdmin = await post(`/v1/calls/walkie/channels/${channelA}/members`, { user: DEV_USER_DELTA, copro: A, body: { userId: DEV_USER_ZETA } });
    expect(notAdmin.status).toBe(403);
    const unknown = await post(`/v1/calls/walkie/channels/00000000-0000-4000-8000-0000000000ff/members`, { user: DEV_USER_ALPHA, copro: A, body: { userId: DEV_USER_ZETA } });
    expect(unknown.status).toBe(404);
    expect(channelB).not.toBe("");
    const foreign = await post(`/v1/calls/walkie/channels/${channelB}/members`, { user: DEV_USER_ALPHA, copro: A, body: { userId: DEV_USER_ZETA } });
    expect(foreign.status).toBe(404);
    const bad = await post(`/v1/calls/walkie/channels/${channelA}/members`, { user: DEV_USER_ALPHA, copro: A, body: { userId: "" } });
    expect(bad.status).toBe(422);
  });

  test("walkie: an admin of coproperty B cannot join, add to or remove from A's channel (404)", async () => {
    const token = await post("/v1/calls/token", { user: DEV_USER_BETA, copro: B, body: { kind: "walkie", resourceId: channelA } });
    expect(token.status).toBe(404);
    const add = await post(`/v1/calls/walkie/channels/${channelA}/members`, { user: DEV_USER_BETA, copro: B, body: { userId: DEV_USER_ZETA } });
    expect(add.status).toBe(404);
    const remove = await call(`/v1/calls/walkie/channels/${channelA}/members/${DEV_USER_DELTA}`, { user: DEV_USER_BETA, copro: B, method: "DELETE" });
    expect(remove.status).toBe(404);
  });

  test("walkie members: a non-admin cannot remove a member (403)", async () => {
    const res = await call(`/v1/calls/walkie/channels/${channelA}/members/${DEV_USER_DELTA}`, { user: DEV_USER_DELTA, copro: A, method: "DELETE" });
    expect(res.status).toBe(403);
  });

  test("walkie: an admin joins any channel without a membership row", async () => {
    const res = await post("/v1/calls/token", { user: DEV_USER_ALPHA, copro: A, body: { kind: "walkie", resourceId: channelA } });
    expect(res.status).toBe(200);
  });

  test("token: body validation: an unsupported kind is 422, a malformed resourceId is 422, invalid JSON is 400", async () => {
    expect((await post("/v1/calls/token", { ...asDelta, body: { kind: "support", resourceId: unitA } })).status).toBe(422);
    expect((await post("/v1/calls/token", { ...asDelta, body: { kind: "bogus", resourceId: unitA } })).status).toBe(422);
    expect((await post("/v1/calls/token", { ...asDelta, body: { kind: "intercom", resourceId: "no-uuid" } })).status).toBe(422);
    const badJson = await post("/v1/calls/token", { ...asDelta, raw: "{not json" });
    expect(badJson.status).toBe(400);
  });

  test("token: no dev identity header is 401", async () => {
    const res = await post("/v1/calls/token", { copro: A, body: { kind: "intercom", resourceId: unitA } });
    expect(res.status).toBe(401);
  });

  test("token: wrong role is 403 (a resident may not open a walkie channel, the presidente may not call a unit)", async () => {
    const walkie = await post("/v1/calls/token", { ...asZeta, body: { kind: "walkie", resourceId: channelA } });
    expect(walkie.status).toBe(403);
    expect(((await walkie.json()) as { error: string }).error).toBe("forbidden_role");
    const intercom = await post("/v1/calls/token", { ...asGamma, body: { kind: "intercom", resourceId: unitA } });
    expect(intercom.status).toBe(403);
  });

  test("token: a resident without an active membership of the unit gets 404, the same as an unknown unit", async () => {
    const res = await post("/v1/calls/token", { ...asZeta, body: { kind: "intercom", resourceId: unitA } });
    expect(res.status).toBe(404);
    expect(((await res.json()) as { error: string }).error).toBe("unit_not_found");
  });

  test("token: a user of coproperty B cannot mint a token for a unit of A (404) or for A's channel (404)", async () => {
    const unit = await post("/v1/calls/token", { user: DEV_USER_BETA, copro: B, body: { kind: "intercom", resourceId: unitA } });
    expect(unit.status).toBe(404);
    const channel = await post("/v1/calls/token", { user: DEV_USER_BETA, copro: B, body: { kind: "walkie", resourceId: channelA } });
    expect(channel.status).toBe(404);
    expect(((await channel.json()) as { error: string }).error).toBe("channel_not_found");
  });

  test("token: a porteria user of A cannot mint a token for a unit or a channel of B (404, RLS hides them)", async () => {
    const unit = await post("/v1/calls/token", { ...asDelta, body: { kind: "intercom", resourceId: unitB } });
    expect(unit.status).toBe(404);
    const channel = await post("/v1/calls/token", { ...asDelta, body: { kind: "walkie", resourceId: channelB } });
    expect(channel.status).toBe(404);
  });

  test("token: a user of B with the header of A is refused at the membership check (403)", async () => {
    const res = await post("/v1/calls/token", { user: DEV_USER_BETA, copro: A, body: { kind: "intercom", resourceId: unitA } });
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: string }).error).toBe("forbidden_coproperty");
  });

  test("token: without LiveKit configuration the endpoint answers 503 (never a token)", async () => {
    const saved = ENV_KEYS.map((k) => [k, process.env[k]] as const);
    for (const k of ENV_KEYS) delete process.env[k];
    try {
      const res = await post("/v1/calls/token", { ...asDelta, body: { kind: "intercom", resourceId: unitA } });
      expect(res.status).toBe(503);
      expect(((await res.json()) as { error: string }).error).toBe("livekit_not_configured");
    } finally {
      for (const [k, v] of saved) if (v !== undefined) process.env[k] = v;
    }
  });

  // ---- GET /v1/calls/walkie/channels ----

  test("walkie channels: staff of A lists its channels (200); the five defaults are present", async () => {
    const res = await call("/v1/calls/walkie/channels", asDelta);
    expect(res.status).toBe(200);
    const slugs = ((await res.json()) as { channels: Array<{ slug: string }> }).channels.map((c) => c.slug);
    expect(slugs).toEqual(expect.arrayContaining(["cleaning", "general", "maintenance", "porteria", "security"]));
  });

  test("walkie channels: a resident gets 403; no identity gets 401", async () => {
    expect((await call("/v1/calls/walkie/channels", asZeta)).status).toBe(403);
    expect((await call("/v1/calls/walkie/channels", { copro: A })).status).toBe(401);
  });

  test("walkie channels: a user of B sees only B's channels, and the header of A is refused (403)", async () => {
    const own = await call("/v1/calls/walkie/channels", { user: DEV_USER_BETA, copro: B });
    expect(own.status).toBe(200);
    const ids = ((await own.json()) as { channels: Array<{ id: string }> }).channels.map((c) => c.id);
    expect(ids).toContain(channelB);
    expect(ids).not.toContain(channelA);
    const cross = await call("/v1/calls/walkie/channels", { user: DEV_USER_BETA, copro: A });
    expect(cross.status).toBe(403);
  });

  // ---- POST /v1/calls/recording/consent ----
  const roomA = buildRoomName({ copropertyId: A, kind: "assembly", resourceId: crypto.randomUUID() });
  const roomB = buildRoomName({ copropertyId: B, kind: "assembly", resourceId: crypto.randomUUID() });

  test("consent: a resident of A records the consent for an assembly room of A (201)", async () => {
    const res = await post("/v1/calls/recording/consent", { ...asZeta, body: { room: roomA } });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ room: roomA, consented: true });
    const rows = await ownerTx(A, (tx) =>
      tx.select({ userId: recordingConsents.userId }).from(recordingConsents).where(eq(recordingConsents.room, roomA)),
    );
    expect(rows.map((r) => r.userId)).toEqual([DEV_USER_ZETA]);
  });

  test("consent: body validation: a missing room is 422 invalid_room, a walkie room is 422 kind_not_recordable, a bad JSON is 400", async () => {
    const missing = await post("/v1/calls/recording/consent", { ...asZeta, body: {} });
    expect(missing.status).toBe(422);
    expect(((await missing.json()) as { error: string }).error).toBe("invalid_room");
    const walkie = await post("/v1/calls/recording/consent", {
      ...asZeta,
      body: { room: buildRoomName({ copropertyId: A, kind: "walkie", resourceId: crypto.randomUUID() }) },
    });
    expect(walkie.status).toBe(422);
    expect(((await walkie.json()) as { error: string }).error).toBe("kind_not_recordable");
    expect((await post("/v1/calls/recording/consent", { ...asZeta, raw: "{" })).status).toBe(400);
  });

  test("consent: no identity is 401; a porteria user is 403 (not an assembly consent role)", async () => {
    expect((await post("/v1/calls/recording/consent", { copro: A, body: { room: roomA } })).status).toBe(401);
    const res = await post("/v1/calls/recording/consent", { ...asDelta, body: { room: roomA } });
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: string }).error).toBe("forbidden_role");
  });

  test("consent: a room of B sent under A is 422 room_other_coproperty; a user of B with A's header is 403", async () => {
    const other = await post("/v1/calls/recording/consent", { ...asZeta, body: { room: roomB } });
    expect(other.status).toBe(422);
    expect(((await other.json()) as { error: string }).error).toBe("room_other_coproperty");
    const cross = await post("/v1/calls/recording/consent", { user: DEV_USER_BETA, copro: A, body: { room: roomA } });
    expect(cross.status).toBe(403);
  });

  test("consent: a user of B cannot write a consent for A's room, and the row stays invisible from B", async () => {
    const cross = await post("/v1/calls/recording/consent", { user: DEV_USER_BETA, copro: B, body: { room: roomA } });
    expect(cross.status).toBe(422);
    const rowsB = await ownerTx(B, (tx) =>
      tx.select({ id: recordingConsents.id }).from(recordingConsents).where(eq(recordingConsents.room, roomA)),
    );
    expect(rowsB).toEqual([]);
  });

  // ---- POST /v1/calls/recording/start ----
  // Dev fixtures have no secretario_consejo member. The success path temporarily grants that role to the consejo
  // president (Gamma) on the shared in-memory membership and restores the original roles in afterAll-style finally.

  test("start: no identity is 401; a malformed room is 422; a room of B is 422; a walkie room is 422", async () => {
    const gamma = findMembership(DEV_USER_GAMMA, A);
    if (!gamma) throw new Error("dev fixture missing: Gamma in A");
    const savedRoles = gamma.roles;
    gamma.roles = [...savedRoles, "secretario_consejo"];
    try {
      expect((await post("/v1/calls/recording/start", { copro: A, body: { room: roomA } })).status).toBe(401);
      expect((await post("/v1/calls/recording/start", { ...asGamma, body: {} })).status).toBe(422);
      const other = await post("/v1/calls/recording/start", { ...asGamma, body: { room: roomB } });
      expect(other.status).toBe(422);
      expect(((await other.json()) as { error: string }).error).toBe("room_other_coproperty");
      const walkie = await post("/v1/calls/recording/start", {
        ...asGamma,
        body: { room: buildRoomName({ copropertyId: A, kind: "walkie", resourceId: crypto.randomUUID() }) },
      });
      expect(walkie.status).toBe(422);
    } finally {
      gamma.roles = savedRoles;
    }
  });

  test("start: without LiveKit configuration the endpoint answers 503", async () => {
    const gamma = findMembership(DEV_USER_GAMMA, A);
    if (!gamma) throw new Error("dev fixture missing: Gamma in A");
    const savedRoles = gamma.roles;
    gamma.roles = [...savedRoles, "secretario_consejo"];
    try {
      const saved = ENV_KEYS.map((k) => [k, process.env[k]] as const);
      for (const k of ENV_KEYS) delete process.env[k];
      try {
        expect((await post("/v1/calls/recording/start", { ...asGamma, body: { room: roomA } })).status).toBe(503);
      } finally {
        for (const [k, v] of saved) if (v !== undefined) process.env[k] = v;
      }
    } finally {
      gamma.roles = savedRoles;
    }
  });

  // Runs fn with the RECORDING_S3_* variables replaced by `values` (undefined deletes the key), then restores them.
  async function withRecordingS3Env(values: Partial<Record<(typeof S3_KEYS)[number], string | undefined>>, fn: () => Promise<void>) {
    const saved = S3_KEYS.map((k) => [k, process.env[k]] as const);
    for (const k of S3_KEYS) {
      const v = values[k];
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    try {
      await fn();
    } finally {
      for (const [k, v] of saved) if (v !== undefined) process.env[k] = v;
      else delete process.env[k];
    }
  }

  test("start: LiveKit configured and recording storage empty or absent answers 503 recording_storage_not_configured, never an egress", async () => {
    const gamma = findMembership(DEV_USER_GAMMA, A);
    if (!gamma) throw new Error("dev fixture missing: Gamma in A");
    const savedRoles = gamma.roles;
    gamma.roles = [...savedRoles, "secretario_consejo"];
    try {
      const room = buildRoomName({ copropertyId: A, kind: "assembly", resourceId: crypto.randomUUID() });
      const egressBefore = egressRequests.length;
      fakeMode = "ok";
      fakeParticipants = [DEV_USER_ZETA];
      // The LiveKit variables stay set, so the 503 comes from the storage gate, not from livekit_not_configured.
      const emptyValues = { RECORDING_S3_ENDPOINT: "", RECORDING_S3_BUCKET: "", RECORDING_S3_ACCESS_KEY: "", RECORDING_S3_SECRET_KEY: "" };
      await withRecordingS3Env(emptyValues, async () => {
        const res = await post("/v1/calls/recording/start", { ...asGamma, body: { room } });
        expect(res.status).toBe(503);
        expect(((await res.json()) as { error: string }).error).toBe("recording_storage_not_configured");
      });
      // Absent: an empty object deletes all four keys.
      await withRecordingS3Env({}, async () => {
        const res = await post("/v1/calls/recording/start", { ...asGamma, body: { room } });
        expect(res.status).toBe(503);
        expect(((await res.json()) as { error: string }).error).toBe("recording_storage_not_configured");
      });
      expect(egressRequests.length).toBe(egressBefore);
    } finally {
      gamma.roles = savedRoles;
    }
  });

  test("start: a partial recording storage config (endpoint and bucket, no secret) throws, answers 500, and never falls back to local disk", async () => {
    const gamma = findMembership(DEV_USER_GAMMA, A);
    if (!gamma) throw new Error("dev fixture missing: Gamma in A");
    const savedRoles = gamma.roles;
    gamma.roles = [...savedRoles, "secretario_consejo"];
    try {
      const room = buildRoomName({ copropertyId: A, kind: "assembly", resourceId: crypto.randomUUID() });
      const egressBefore = egressRequests.length;
      fakeMode = "ok";
      fakeParticipants = [DEV_USER_ZETA];
      await withRecordingS3Env(
        { RECORDING_S3_ENDPOINT: "http://127.0.0.1:9", RECORDING_S3_BUCKET: "gestiaph-recordings-test", RECORDING_S3_ACCESS_KEY: "test-access", RECORDING_S3_SECRET_KEY: undefined },
        async () => {
          const res = await post("/v1/calls/recording/start", { ...asGamma, body: { room } });
          expect(res.status).toBe(500);
          expect(((await res.json()) as { error: string }).error).toBe("internal");
        },
      );
      expect(egressRequests.length).toBe(egressBefore);
    } finally {
      gamma.roles = savedRoles;
    }
  });

  test("start: a complete recording storage config with test values does not answer 503 (the room is not active, so 409)", async () => {
    const gamma = findMembership(DEV_USER_GAMMA, A);
    if (!gamma) throw new Error("dev fixture missing: Gamma in A");
    const savedRoles = gamma.roles;
    gamma.roles = [...savedRoles, "secretario_consejo"];
    try {
      const room = buildRoomName({ copropertyId: A, kind: "assembly", resourceId: crypto.randomUUID() });
      fakeMode = "roomNotFound";
      fakeParticipants = [];
      await withRecordingS3Env(
        { RECORDING_S3_ENDPOINT: "http://127.0.0.1:9", RECORDING_S3_BUCKET: "gestiaph-recordings-test", RECORDING_S3_ACCESS_KEY: "test-access", RECORDING_S3_SECRET_KEY: "test-secret" },
        async () => {
          const res = await post("/v1/calls/recording/start", { ...asGamma, body: { room } });
          expect(res.status).not.toBe(503);
          expect(res.status).toBe(409);
          expect(((await res.json()) as { error: string }).error).toBe("room_not_active");
        },
      );
      fakeMode = "ok";
    } finally {
      gamma.roles = savedRoles;
    }
  });

  test("start: a resident is refused with 403 forbidden_role (the fake room is live)", async () => {
    fakeMode = "ok";
    fakeParticipants = [DEV_USER_ZETA];
    const res = await post("/v1/calls/recording/start", { ...asZeta, body: { room: roomA } });
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: string }).error).toBe("forbidden_role");
  });

  test("start: a room that is not active is 409 room_not_active for the secretary", async () => {
    const gamma = findMembership(DEV_USER_GAMMA, A);
    if (!gamma) throw new Error("dev fixture missing: Gamma in A");
    const savedRoles = gamma.roles;
    gamma.roles = [...savedRoles, "secretario_consejo"];
    try {
      fakeMode = "roomNotFound";
      const res = await post("/v1/calls/recording/start", { ...asGamma, body: { room: roomA } });
      expect(res.status).toBe(409);
      expect(((await res.json()) as { error: string }).error).toBe("room_not_active");
    } finally {
      gamma.roles = savedRoles;
    }
  });

  test("start: the secretary starts only when every participant consented, then 202 with the egress id", async () => {
    const gamma = findMembership(DEV_USER_GAMMA, A);
    if (!gamma) throw new Error("dev fixture missing: Gamma in A");
    const savedRoles = gamma.roles;
    gamma.roles = [...savedRoles, "secretario_consejo"];
    const room = buildRoomName({ copropertyId: A, kind: "assembly", resourceId: crypto.randomUUID() });
    try {
      fakeMode = "ok";
      // Delta (porteria) is in the room but has not consented: refused before any egress starts.
      fakeParticipants = [DEV_USER_ZETA, DEV_USER_DELTA];
      expect((await post("/v1/calls/recording/consent", { ...asZeta, body: { room } })).status).toBe(201);
      const missing = await post("/v1/calls/recording/start", { ...asGamma, body: { room } });
      expect(missing.status).toBe(403);
      expect(((await missing.json()) as { error: string }).error).toBe("consent_missing");
      expect(egressRequests.some((r) => r.roomName === room)).toBe(false);

      fakeParticipants = [DEV_USER_ZETA];
      const started = await post("/v1/calls/recording/start", { ...asGamma, body: { room } });
      expect(started.status).toBe(202);
      expect(await started.json()).toEqual({ room, egressId: `EG_${RUN}` });
      const egress = egressRequests.find((r) => r.roomName === room);
      expect(egress?.fileOutputs?.[0]?.filepath?.startsWith(`${A}/`)).toBe(true);

      const events = await ownerTx(A, (tx) =>
        tx
          .select({ type: eventStore.type })
          .from(eventStore)
          .where(and(eq(eventStore.streamId, `call_recording:${room}`))),
      );
      expect(events.map((e) => e.type).sort()).toEqual(["call.recording.consented.v1", "call.recording.started.v1"]);
    } finally {
      gamma.roles = savedRoles;
    }
  });

  test("start: an egress the server rejects is 502 egress_failed", async () => {
    const gamma = findMembership(DEV_USER_GAMMA, A);
    if (!gamma) throw new Error("dev fixture missing: Gamma in A");
    const savedRoles = gamma.roles;
    gamma.roles = [...savedRoles, "secretario_consejo"];
    const room = buildRoomName({ copropertyId: A, kind: "assembly", resourceId: crypto.randomUUID() });
    try {
      fakeMode = "egressRejected";
      fakeParticipants = [];
      const res = await post("/v1/calls/recording/start", { ...asGamma, body: { room } });
      expect(res.status).toBe(502);
      expect(((await res.json()) as { error: string }).error).toBe("egress_failed");
    } finally {
      gamma.roles = savedRoles;
      fakeMode = "ok";
    }
  });

  test("start: a resident on a room that is not active gets 403 forbidden_role, not 409", async () => {
    fakeMode = "roomNotFound";
    fakeParticipants = [];
    try {
      const res = await post("/v1/calls/recording/start", { ...asZeta, body: { room: roomA } });
      expect(res.status).toBe(403);
      expect(((await res.json()) as { error: string }).error).toBe("forbidden_role");
    } finally {
      fakeMode = "ok";
    }
  });

  test("role gate first: a director gets 403 on consent, start and token even with an invalid body", async () => {
    const asEta = { user: DEV_USER_ETA, copro: A };
    const consent = await post("/v1/calls/recording/consent", { ...asEta, body: {} });
    expect(consent.status).toBe(403);
    expect(((await consent.json()) as { error: string }).error).toBe("forbidden_role");
    const start = await post("/v1/calls/recording/start", { ...asEta, body: {} });
    expect(start.status).toBe(403);
    expect(((await start.json()) as { error: string }).error).toBe("forbidden_role");
    const token = await post("/v1/calls/token", { ...asEta, body: { kind: "bogus" } });
    expect(token.status).toBe(403);
    expect(((await token.json()) as { error: string }).error).toBe("forbidden_role");
  });
});
