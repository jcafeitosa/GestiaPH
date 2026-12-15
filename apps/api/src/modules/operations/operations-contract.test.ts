// Contract conformance for the tenant operations and LiveKit/security routes in the OpenAPI catalog: each success path
// is parsed with the route's response schema, and each write route has one invalid-body case answering 4xx.
// Needs TEST_DATABASE_URL. The LiveKit RoomService and Egress calls go to a local fake Twirp server.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { user } from "../../db/auth-schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_DELTA,
  DEV_USER_GAMMA,
  DEV_USER_ZETA,
  findMembership,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";
import { buildRoomName } from "../../livekit/rooms.ts";
import { resetApprovalFixtures } from "../governance/fixture-store.ts";
import { resetOperationsFixtures, SEED_UNITS } from "./fixture-store.ts";
import { pqrsCreateBodySchema, pqrsDetailSchema, pqrsStatusBodySchema, sacTicketsListSchema, visitorsListSchema, parcelsPendingListSchema } from "@gestiaph/contracts/operations";
import {
  reservationBlackoutCreateBodySchema,
  reservationBlackoutCreateResponseSchema,
  reservationBlackoutRemoveResponseSchema,
  reservationBlackoutsListSchema,
  reservationCreateBodySchema,
  reservationCreateResponseSchema,
} from "@gestiaph/contracts/reservations";
import { workTaskPatchBodySchema, workTaskResponseSchema } from "@gestiaph/contracts/workforce";
import {
  securityAlertBodySchema,
  securityAlertCreatedSchema,
  securityIncidentCreateBodySchema,
  securityIncidentCreateResponseSchema,
} from "@gestiaph/contracts/security";
import { approvalVoteResponseSchema } from "@gestiaph/contracts/governance";
import { monthCloseSchema } from "@gestiaph/contracts/finance";
import {
  callTokenBodySchema,
  callTokenSchema,
  recordingConsentSchema,
  recordingRoomBodySchema,
  recordingStartSchema,
  walkieChannelsSchema,
} from "@gestiaph/contracts/calls";
import { ownerInsertCoproperties, ownerInsertManagementCompanies } from "../../tenant/owner-write.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const RUN = crypto.randomUUID().slice(0, 8);
const A = DEV_COPROPERTY_A;
const LK_KEY = "APIlkcontract";
const LK_SECRET = "lk-contract-test-secret-0123456789abcdef";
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

describe.skipIf(!enabled)("operations, calls and security routes: response and body contracts", () => {
  const app = createApp();
  const asAdmin = { user: DEV_USER_ALPHA, copro: A };
  const asDelta = { user: DEV_USER_DELTA, copro: A };
  const asGamma = { user: DEV_USER_GAMMA, copro: A };
  const asZeta = { user: DEV_USER_ZETA, copro: A };

  type Opts = { user?: string; copro?: string; body?: unknown; raw?: string };
  function call(method: string, path: string, opts: Opts = {}): Promise<Response> {
    const headers = new Headers();
    if (opts.user) headers.set("x-dev-user-id", opts.user);
    if (opts.copro) headers.set("x-coproperty-id", opts.copro);
    let body: string | undefined;
    if (opts.raw !== undefined) body = opts.raw;
    else if (opts.body !== undefined) body = JSON.stringify(opts.body);
    if (body !== undefined) headers.set("content-type", "application/json");
    return Promise.resolve(app.handle(new Request(`http://localhost${path}`, { method, headers, body })));
  }

  // Fake LiveKit: answers ListParticipants and StartRoomCompositeEgress, nothing else.
  let fakeParticipants: string[] = [];
  let fake: ReturnType<typeof Bun.serve>;
  const prevEnv: Record<string, string | undefined> = {};
  let channelId = "";
  let room = "";

  beforeAll(async () => {
    for (const k of ENV_KEYS) prevEnv[k] = process.env[k];
    fake = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      async fetch(req) {
        const { pathname } = new URL(req.url);
        if (pathname === "/twirp/livekit.RoomService/ListParticipants") {
          return Response.json({ participants: fakeParticipants.map((identity) => ({ identity })) });
        }
        if (pathname === "/twirp/livekit.Egress/StartRoomCompositeEgress") {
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

    const now = new Date();
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." });
    await ownerInsertCoproperties({ id: A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" });
    for (const id of [DEV_USER_ALPHA, DEV_USER_DELTA, DEV_USER_GAMMA, DEV_USER_ZETA]) {
      await db
        .insert(user)
        .values({ id, name: "ops-contract", email: `${id}@test.local`, emailVerified: false, createdAt: now, updatedAt: now })
        .onConflictDoNothing();
    }
    resetDevTenantStore();
    await resetOperationsFixtures();
    await resetApprovalFixtures();
  });

  afterAll(() => {
    fake?.stop(true);
    for (const k of ENV_KEYS) {
      const prev = prevEnv[k];
      if (prev === undefined) delete process.env[k];
      else process.env[k] = prev;
    }
  });

  test("POST /v1/pqrs: a created case matches the body and the response contract (201); an empty subject is 400", async () => {
    const body = { subject: `Ruido nocturno ${RUN}`, type_code: "PQRS-QUE" };
    expect(pqrsCreateBodySchema.parse(body)).toBeDefined();
    const res = await call("POST", "/v1/pqrs", { ...asAdmin, body });
    expect(res.status).toBe(201);
    const created = pqrsDetailSchema.parse(await res.json());
    expect(created.pqrs.status).toBe("open");
    const bad = await call("POST", "/v1/pqrs", { ...asAdmin, body: { subject: "ab" } });
    expect(bad.status).toBe(400);
  });

  test("GET /v1/pqrs/:id and PATCH /v1/pqrs/:id/status: read and transition match the contract; a bad status is 400", async () => {
    const created = pqrsDetailSchema.parse(
      await (await call("POST", "/v1/pqrs", { ...asAdmin, body: { subject: `Consulta ${RUN}` } })).json(),
    );
    const id = created.pqrs.id;
    const read = await call("GET", `/v1/pqrs/${id}`, asAdmin);
    expect(read.status).toBe(200);
    expect(pqrsDetailSchema.parse(await read.json()).pqrs.id).toBe(id);

    const body = { to_status: "in_progress" } as const;
    expect(pqrsStatusBodySchema.parse(body)).toBeDefined();
    const moved = await call("PATCH", `/v1/pqrs/${id}/status`, { ...asAdmin, body });
    expect(moved.status).toBe(200);
    expect(pqrsDetailSchema.parse(await moved.json()).pqrs.status).toBe("in_progress");

    const bad = await call("PATCH", `/v1/pqrs/${id}/status`, { ...asAdmin, body: { to_status: "archived" } });
    expect(bad.status).toBe(400);
  });

  test("GET /v1/sac/tickets, /v1/porteria/visitors and /v1/parcels/pending match their list contracts", async () => {
    const sac = await call("GET", "/v1/sac/tickets", asAdmin);
    expect(sac.status).toBe(200);
    expect(sacTicketsListSchema.parse(await sac.json()).items.length).toBeGreaterThan(0);

    const visitors = await call("GET", "/v1/porteria/visitors", asAdmin);
    expect(visitors.status).toBe(200);
    expect(visitorsListSchema.parse(await visitors.json()).items.length).toBeGreaterThan(0);

    const parcels = await call("GET", "/v1/parcels/pending", asAdmin);
    expect(parcels.status).toBe(200);
    expect(parcelsPendingListSchema.parse(await parcels.json()).items.length).toBeGreaterThan(0);
  });

  test("POST /v1/reservations: a booking matches the contract (201); guest_count 0 is 400", async () => {
    // Relative to load time, inside the RN-9 window (24 h to 90 days ahead), on a seeded unit.
    const start = new Date(Date.now() + 10 * 86_400_000);
    start.setUTCHours(10, 0, 0, 0);
    const body = {
      area_id: "area-bbq",
      unit_id: SEED_UNITS["2001"],
      starts_at: start.toISOString(),
      ends_at: new Date(start.getTime() + 2 * 3_600_000).toISOString(),
      guest_count: 2,
      // Admin ALPHA holds no unit, so this is an on-behalf booking and RN-6 requires the motivo.
      motivo: "Reserva de prueba del contrato",
    };
    expect(reservationCreateBodySchema.parse(body)).toBeDefined();
    const res = await call("POST", "/v1/reservations", { ...asAdmin, body });
    expect(res.status).toBe(201);
    expect(reservationCreateResponseSchema.parse(await res.json()).reservation.status).toBe("confirmed");
    const bad = await call("POST", "/v1/reservations", { ...asAdmin, body: { ...body, guest_count: 0 } });
    expect(bad.status).toBe(400);
  });

  test("POST/GET/DELETE /v1/common-areas/:id/blackouts match their contracts; an overlap is 409", async () => {
    const start = new Date(Date.now() + 30 * 86_400_000);
    start.setUTCHours(9, 0, 0, 0);
    const body = {
      starts_at: start.toISOString(),
      ends_at: new Date(start.getTime() + 2 * 3_600_000).toISOString(),
      reason: "Mantenimiento de contrato",
    };
    expect(reservationBlackoutCreateBodySchema.parse(body)).toBeDefined();

    const created = await call("POST", "/v1/common-areas/area-bbq/blackouts", { ...asAdmin, body });
    expect(created.status).toBe(201);
    const blackout = reservationBlackoutCreateResponseSchema.parse(await created.json()).blackout;

    const listed = await call("GET", "/v1/common-areas/area-bbq/blackouts", asAdmin);
    expect(listed.status).toBe(200);
    expect(reservationBlackoutsListSchema.parse(await listed.json()).items.map((b) => b.id)).toContain(blackout.id);

    const overlap = await call("POST", "/v1/common-areas/area-bbq/blackouts", {
      ...asAdmin,
      body: {
        ...body,
        starts_at: new Date(start.getTime() + 3_600_000).toISOString(),
        ends_at: new Date(start.getTime() + 3 * 3_600_000).toISOString(),
      },
    });
    expect(overlap.status).toBe(409);

    const removed = await call("DELETE", `/v1/common-areas/area-bbq/blackouts/${blackout.id}`, asAdmin);
    expect(removed.status).toBe(200);
    expect(reservationBlackoutRemoveResponseSchema.parse(await removed.json()).removed).toBe(true);
  });

  test("PATCH /v1/workforce/tasks/:id: an update matches the contract (200); an unknown status is 400", async () => {
    // task-002 is seeded as todo; todo -> done is not a legal transition (RN-3), so the 200 path moves it to in_progress.
    const body = { status: "in_progress" } as const;
    expect(workTaskPatchBodySchema.parse(body)).toBeDefined();
    const res = await call("PATCH", "/v1/workforce/tasks/task-002", { ...asAdmin, body });
    expect(res.status).toBe(200);
    expect(workTaskResponseSchema.parse(await res.json()).task.status).toBe("in_progress");
    const bad = await call("PATCH", "/v1/workforce/tasks/task-002", { ...asAdmin, body: { status: "archived" } });
    expect(bad.status).toBe(400);
  });

  test("POST /v1/security/incidents: a report matches the contract (201); a summary under 5 characters is 400", async () => {
    const body = { kind: "novedad", severity: "low", summary: `Ronda sin novedades ${RUN}` };
    expect(securityIncidentCreateBodySchema.parse(body)).toBeDefined();
    const res = await call("POST", "/v1/security/incidents", { ...asAdmin, body });
    expect(res.status).toBe(201);
    expect(securityIncidentCreateResponseSchema.parse(await res.json()).incident.status).toBe("radicado");
    const bad = await call("POST", "/v1/security/incidents", { ...asAdmin, body: { ...body, summary: "abc" } });
    expect(bad.status).toBe(400);
  });

  test("POST /v1/security/alerts: a broadcast matches the contract (201); a broadcast without a message is 422", async () => {
    const body = { kind: "emergency_broadcast", message: `Corte de agua ${RUN}`, location: "Torre 2" };
    expect(securityAlertBodySchema.parse(body)).toBeDefined();
    const res = await call("POST", "/v1/security/alerts", { ...asAdmin, body });
    expect(res.status).toBe(201);
    expect(securityAlertCreatedSchema.parse(await res.json()).kind).toBe("emergency_broadcast");
    const bad = await call("POST", "/v1/security/alerts", { ...asAdmin, body: { kind: "emergency_broadcast" } });
    expect(bad.status).toBe(422);
  });

  test("POST /v1/governance/approvals/:id/vote: the council vote matches the contract (200); a non-council voter is 403", async () => {
    const res = await call("POST", "/v1/governance/approvals/appr-002/vote", asGamma);
    expect(res.status).toBe(200);
    expect(approvalVoteResponseSchema.parse(await res.json()).approval.id).toBe("appr-002");
    // The route takes no body, so its invalid case is a caller without a voting role.
    const denied = await call("POST", "/v1/governance/approvals/appr-002/vote", asAdmin);
    expect(denied.status).toBe(403);
  });

  test("GET /v1/finance/month-close: the real checklist matches the contract (200, #402)", async () => {
    const res = await call("GET", "/v1/finance/month-close?period=2026-11", asAdmin);
    expect(res.status).toBe(200);
    const body = monthCloseSchema.parse(await res.json());
    expect(body.period).toBe("2026-11");
    expect(body.bank_reconciled).toBe(false);
    expect(body.ledger_closed).toBe(false);
  });

  test("GET /v1/calls/walkie/channels: the default channels match the contract (200)", async () => {
    const res = await call("GET", "/v1/calls/walkie/channels", asDelta);
    expect(res.status).toBe(200);
    const { channels } = walkieChannelsSchema.parse(await res.json());
    channelId = channels.find((c) => c.slug === "general")?.id ?? "";
    expect(channelId).not.toBe("");
  });

  test("POST /v1/calls/token: a walkie token matches the contract (200); an unknown kind is 422", async () => {
    const body = { kind: "walkie", resourceId: channelId };
    expect(callTokenBodySchema.parse(body)).toBeDefined();
    // Walkie tokens need a membership row for staff (slice 10): the admin adds Delta to the channel first.
    const member = await call("POST", `/v1/calls/walkie/channels/${channelId}/members`, { ...asAdmin, body: { userId: DEV_USER_DELTA } });
    expect([200, 201]).toContain(member.status);
    const res = await call("POST", "/v1/calls/token", { ...asDelta, body });
    expect(res.status).toBe(200);
    const token = callTokenSchema.parse(await res.json());
    expect(token.expiresInSeconds).toBe(600);
    const bad = await call("POST", "/v1/calls/token", { ...asDelta, body: { kind: "bogus", resourceId: channelId } });
    expect(bad.status).toBe(422);
  });

  test("POST /v1/calls/recording/consent: a resident's consent matches the contract (201); a non-assembly room is 422", async () => {
    room = buildRoomName({ copropertyId: A, kind: "assembly", resourceId: crypto.randomUUID() });
    expect(recordingRoomBodySchema.parse({ room })).toBeDefined();
    const res = await call("POST", "/v1/calls/recording/consent", { ...asZeta, body: { room } });
    expect(res.status).toBe(201);
    expect(recordingConsentSchema.parse(await res.json())).toEqual({ room, consented: true });
    const bad = await call("POST", "/v1/calls/recording/consent", {
      ...asZeta,
      body: { room: buildRoomName({ copropertyId: A, kind: "walkie", resourceId: crypto.randomUUID() }) },
    });
    expect(bad.status).toBe(422);
  });

  test("POST /v1/calls/recording/start: the secretary's start matches the contract (202); a missing room is 422", async () => {
    // Dev fixtures have no secretario_consejo member: grant it to Gamma for this test only, then restore.
    const gamma = findMembership(DEV_USER_GAMMA, A);
    if (!gamma) throw new Error("dev fixture missing: Gamma in A");
    const savedRoles = gamma.roles;
    gamma.roles = [...savedRoles, "secretario_consejo"];
    try {
      fakeParticipants = [DEV_USER_ZETA];
      const body = { room };
      const res = await call("POST", "/v1/calls/recording/start", { ...asGamma, body });
      expect(res.status).toBe(202);
      expect(recordingStartSchema.parse(await res.json()).egressId).toBe(`EG_${RUN}`);
      const bad = await call("POST", "/v1/calls/recording/start", { ...asGamma, body: {} });
      expect(bad.status).toBe(422);
    } finally {
      gamma.roles = savedRoles;
    }
  });
});
