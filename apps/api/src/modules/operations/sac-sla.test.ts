// M33 SLA against Postgres (migration 0121): the COO matrix defaults, deadlines at open, the priority route (deadlines
// recomputed from the opening instant), the escalation route (id and history kept, RN-4; category rules RN-3, RN-5) and
// tenant isolation of the SLA policy and the category catalogue (RN-1, RN-6, D-9). Fixture tickets are opened with a
// fixed Monday 10:00 COT so the business-time arithmetic is exact.
import { beforeEach, describe, expect, test } from "bun:test";
import { isNull } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { sacCategory, sacSlaPolicy } from "../../db/schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_USER_ALPHA,
  DEV_USER_BETA,
  DEV_USER_ETA,
  DEV_USER_ZETA,
} from "../../tenant/dev-store.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { Role } from "../../auth/roles.ts";
import { createSacTicket, getSacTicket, listSacTicketEvents } from "./store.ts";
import { resetOperationsFixtures } from "./fixture-store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
if (!DB_TESTS && (process.env.CI !== undefined || process.env.REQUIRE_DB !== undefined)) {
  throw new Error("sac-sla.test: TEST_DATABASE_URL is required in CI (CI or REQUIRE_DB is set)");
}

const ctxFor = (copropertyId: string, userId = DEV_USER_ALPHA): TenantContext => ({
  userId,
  managementCompanyId: "00000000-0000-4000-8000-0000000000aa",
  copropertyId,
  roles: [Role.ADMIN_PH],
});
const ctxA = ctxFor(DEV_COPROPERTY_A);
const ctxB = ctxFor(DEV_COPROPERTY_B, DEV_USER_BETA);

// Colombia is UTC-5 with no DST. 2026-12-14 is a Monday; 2026-12-08 and 2026-12-25 are holidays (none in the window).
const local = (isoDateTime: string) => new Date(`${isoDateTime}-05:00`);
const MONDAY_10 = local("2026-12-14T10:00:00");

function errorText(e: unknown): string {
  const parts: string[] = [];
  let cur: unknown = e;
  for (let depth = 0; cur && depth < 5; depth++) {
    if (cur instanceof Error) parts.push(cur.message);
    cur = (cur as { cause?: unknown }).cause;
  }
  return parts.join(" | ");
}

async function expectRejection(promise: Promise<unknown>, pattern: RegExp): Promise<void> {
  let caught: unknown = null;
  try {
    await promise;
  } catch (e) {
    caught = e;
  }
  expect(caught).not.toBeNull();
  expect(errorText(caught)).toMatch(pattern);
}

/** A tenant category or policy row, written with the owner connection (the app role has no write grant). */
async function seedCategory(copropertyId: string, row: typeof sacCategory.$inferInsert): Promise<void> {
  await ownerTx(copropertyId, (tx) => tx.insert(sacCategory).values(row));
}

describe.skipIf(!DB_TESTS)("SLA matrix defaults (migration 0121, docs/ops/matriz-sla-canonica.md)", () => {
  test("every tier and priority has a platform default row for CO, readable by a tenant", async () => {
    const rows = await withTenantContext(ctxA, (tx) => tx.select().from(sacSlaPolicy).where(isNull(sacSlaPolicy.copropertyId)));
    expect(rows.length).toBe(12);
    const pairs = new Set(rows.map((r) => `${r.tier}-${r.priority}`));
    for (const tier of ["L0", "L1", "L2"]) for (const priority of ["P0", "P1", "P2", "P3"]) expect(pairs.has(`${tier}-${priority}`)).toBe(true);
  });

  test("the matrix values: L0 P1 1 h / 8 h, L1 P1 2 h / 24 h, L2 P1 4 h / 48 h, L0 P0 15 min with no numeric resolution", async () => {
    const rows = await withTenantContext(ctxA, (tx) => tx.select().from(sacSlaPolicy).where(isNull(sacSlaPolicy.copropertyId)));
    const pick = (tier: string, priority: string) => rows.find((r) => r.tier === tier && r.priority === priority);
    expect([pick("L0", "P1")?.firstResponseMinutes, pick("L0", "P1")?.resolutionMinutes]).toEqual([60, 480]);
    expect([pick("L1", "P1")?.firstResponseMinutes, pick("L1", "P1")?.resolutionMinutes]).toEqual([120, 1440]);
    expect([pick("L2", "P1")?.firstResponseMinutes, pick("L2", "P1")?.resolutionMinutes]).toEqual([240, 2880]);
    expect([pick("L0", "P0")?.firstResponseMinutes, pick("L0", "P0")?.resolutionMinutes, pick("L0", "P0")?.calendar]).toEqual([15, null, null]);
    expect([pick("L0", "P2")?.firstResponseMinutes, pick("L0", "P2")?.resolutionMinutes]).toEqual([240, 1200]);
    expect([pick("L0", "P3")?.firstResponseMinutes, pick("L0", "P3")?.resolutionMinutes]).toEqual([600, 3000]);
  });

  test("the escalable L1 categories of the spec allowlist are platform defaults", async () => {
    const rows = await withTenantContext(ctxA, (tx) => tx.select().from(sacCategory).where(isNull(sacCategory.copropertyId)));
    const escalable = rows.filter((r) => r.escalableToL0).map((r) => r.key).sort();
    expect(escalable).toEqual(["error_plataforma", "integracion_dian", "wompi_webhook"]);
  });
});

describe.skipIf(!DB_TESTS)("deadlines at open (RN-6, RN-7)", () => {
  beforeEach(resetOperationsFixtures);

  test("a ticket opened Monday 10:00 takes the L2 P3 default: 600 business minutes then 3000", async () => {
    const ticket = await createSacTicket(ctxA, "Ruido en el parqueadero", MONDAY_10);
    expect(ticket.priority).toBe("P3");
    // 600 business minutes: Monday 10:00 to 18:00 is 480, then Tuesday 08:00 to 10:00.
    expect(ticket.first_response_due_at).toBe(local("2026-12-15T10:00:00").toISOString());
    // 3000 business minutes: 480 on Monday, 600 on each of Tuesday to Friday, then 120 on Monday 21 at 10:00.
    expect(ticket.resolution_due_at).toBe(local("2026-12-21T10:00:00").toISOString());
    const stored = await getSacTicket(ctxA, ticket.id);
    expect(stored?.first_response_due_at).toBe(ticket.first_response_due_at);
    expect(stored?.resolution_due_at).toBe(ticket.resolution_due_at);
  });

  test("a coproperty override replaces the platform default for that coproperty only (D-9)", async () => {
    await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.insert(sacSlaPolicy).values({
        id: "sla-A-L2-P3-override",
        copropertyId: DEV_COPROPERTY_A,
        tier: "L2",
        priority: "P3",
        countryCode: "CO",
        firstResponseMinutes: 1,
        resolutionMinutes: 2,
        calendar: null,
      }),
    );
    const overridden = await createSacTicket(ctxA, "Override de A", MONDAY_10);
    expect(overridden.first_response_due_at).toBe(new Date(MONDAY_10.getTime() + 60_000).toISOString());
    expect(overridden.resolution_due_at).toBe(new Date(MONDAY_10.getTime() + 120_000).toISOString());

    const other = await createSacTicket(ctxB, "Sin override en B", MONDAY_10);
    expect(other.first_response_due_at).toBe(local("2026-12-15T10:00:00").toISOString());
  });

  test("tenant B cannot read A's override, and cannot write a policy under A or a platform default", async () => {
    await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.insert(sacSlaPolicy).values({
        id: "sla-A-cross-read",
        copropertyId: DEV_COPROPERTY_A,
        tier: "L2",
        priority: "P2",
        countryCode: "CO",
        firstResponseMinutes: 5,
        resolutionMinutes: 10,
        calendar: null,
      }),
    );
    const seenByB = await withTenantContext(ctxB, (tx) => tx.select().from(sacSlaPolicy));
    expect(seenByB.some((r) => r.id === "sla-A-cross-read")).toBe(false);
    expect(seenByB.every((r) => r.copropertyId === null || r.copropertyId === DEV_COPROPERTY_B)).toBe(true);

    // The app role has no INSERT grant on sac_sla_policy, so Postgres refuses first; WITH CHECK is the second line.
    await expectRejection(
      withTenantContext(ctxB, (tx) =>
        tx.insert(sacSlaPolicy).values({
          id: "sla-cross-write",
          copropertyId: DEV_COPROPERTY_A,
          tier: "L2",
          priority: "P0",
          countryCode: "CO",
          firstResponseMinutes: 1,
        }),
      ),
      /permission denied|row-level security/,
    );
    await expectRejection(
      withTenantContext(ctxB, (tx) =>
        tx.insert(sacSlaPolicy).values({
          id: "sla-platform-write",
          copropertyId: null,
          tier: "L2",
          priority: "P0",
          countryCode: "CO",
          firstResponseMinutes: 1,
        }),
      ),
      /permission denied|row-level security/,
    );
  });
});

describe.skipIf(!DB_TESTS)("priority route: deadlines follow the priority (RN-6)", () => {
  const app = createApp();
  const call = (method: string, path: string, headers: Record<string, string>, body?: unknown) =>
    app.handle(
      new Request(`http://localhost${path}`, {
        method,
        headers: body === undefined ? headers : { "content-type": "application/json", ...headers },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    );
  const asAdminA = { "x-coproperty-id": DEV_COPROPERTY_A, "x-dev-user-id": DEV_USER_ALPHA };
  const asAdminB = { "x-coproperty-id": DEV_COPROPERTY_B, "x-dev-user-id": DEV_USER_BETA };
  const asResidente = { "x-coproperty-id": DEV_COPROPERTY_A, "x-dev-user-id": DEV_USER_ZETA };

  let ticketId = "";
  beforeEach(async () => {
    await resetOperationsFixtures();
    ticketId = (await createSacTicket(ctxA, "Ascensor detenido", MONDAY_10)).id;
  });

  test("P1 gives the L2 P1 targets from the opening instant: 240 then 2880 business minutes", async () => {
    const res = await call("PATCH", `/v1/sac/tickets/${ticketId}/priority`, asAdminA, { priority: "P1" });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ticket: { priority: string; first_response_due_at: string; resolution_due_at: string } };
    expect(body.ticket.priority).toBe("P1");
    // 240 business minutes: Monday 10:00 to 14:00. 2880: Monday's 480 then 600 on each of Tuesday to Friday, ending Friday 18:00.
    expect(body.ticket.first_response_due_at).toBe(local("2026-12-14T14:00:00").toISOString());
    expect(body.ticket.resolution_due_at).toBe(local("2026-12-18T18:00:00").toISOString());
    const events = await listSacTicketEvents(ctxA, ticketId);
    expect(events.map((e) => [e.action, e.payload])).toEqual([
      ["open", {}],
      ["priority", { from: "P3", to: "P1" }],
    ]);
  });

  test("a requester gets 403, a bad value 400, a closed ticket 409, and B gets 404 with nothing written", async () => {
    expect((await call("PATCH", `/v1/sac/tickets/${ticketId}/priority`, asResidente, { priority: "P1" })).status).toBe(403);
    const bad = await call("PATCH", `/v1/sac/tickets/${ticketId}/priority`, asAdminA, { priority: "P4" });
    expect(bad.status).toBe(400);
    expect(((await bad.json()) as { error: string }).error).toBe("invalid_priority");

    expect((await call("PATCH", `/v1/sac/tickets/${ticketId}/priority`, asAdminB, { priority: "P0" })).status).toBe(404);
    expect((await getSacTicket(ctxA, ticketId))?.priority).toBe("P3");

    await call("PATCH", `/v1/sac/tickets/${ticketId}/status`, asAdminA, { status: "en_proceso" });
    await call("PATCH", `/v1/sac/tickets/${ticketId}/status`, asAdminA, { status: "resuelto" });
    await call("PATCH", `/v1/sac/tickets/${ticketId}/status`, asAdminA, { status: "cerrado" });
    const closed = await call("PATCH", `/v1/sac/tickets/${ticketId}/priority`, asAdminA, { priority: "P0" });
    expect(closed.status).toBe(409);
    expect(((await closed.json()) as { error: string }).error).toBe("ticket_closed");
  });
});

describe.skipIf(!DB_TESTS)("escalation route: tier widens, the ticket and its history stay (RN-3, RN-4, RN-5)", () => {
  const app = createApp();
  const call = (method: string, path: string, headers: Record<string, string>, body?: unknown) =>
    app.handle(
      new Request(`http://localhost${path}`, {
        method,
        headers: body === undefined ? headers : { "content-type": "application/json", ...headers },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    );
  const asAdminA = { "x-coproperty-id": DEV_COPROPERTY_A, "x-dev-user-id": DEV_USER_ALPHA };
  const asAdminB = { "x-coproperty-id": DEV_COPROPERTY_B, "x-dev-user-id": DEV_USER_BETA };
  const asDirectorA = { "x-coproperty-id": DEV_COPROPERTY_A, "x-dev-user-id": DEV_USER_ETA };
  const asResidente = { "x-coproperty-id": DEV_COPROPERTY_A, "x-dev-user-id": DEV_USER_ZETA };
  const L2_CATEGORY = "sacc-A-L2-ruido";
  const L1_NOT_ESCALABLE = "sacc-A-L1-ruido";
  const L1_ESCALABLE = "sacc-L1-error-plataforma";

  let ticketId = "";
  beforeEach(async () => {
    await resetOperationsFixtures();
    await seedCategory(DEV_COPROPERTY_A, { id: L2_CATEGORY, copropertyId: DEV_COPROPERTY_A, tier: "L2", key: "ruido", labelKey: "sac.category.ruido", countryCode: "CO", escalableToL0: false });
    await seedCategory(DEV_COPROPERTY_A, { id: L1_NOT_ESCALABLE, copropertyId: DEV_COPROPERTY_A, tier: "L1", key: "ruido_l1", labelKey: "sac.category.ruido_l1", countryCode: "CO", escalableToL0: false });
    ticketId = (await createSacTicket(ctxA, "Ruido en la torre B", MONDAY_10)).id;
    await call("PATCH", `/v1/sac/tickets/${ticketId}/priority`, asAdminA, { priority: "P1" });
  });

  test("admin escalates L2 to L1 with an L2 category: same id, tier L1, status escalado, L1 targets, history kept", async () => {
    const res = await call("POST", `/v1/sac/tickets/${ticketId}/escalate`, asAdminA, { category_id: L2_CATEGORY });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ticket: { id: string; tier: string; status: string; first_response_due_at: string; resolution_due_at: string } };
    expect(body.ticket.id).toBe(ticketId);
    expect(body.ticket.tier).toBe("L1");
    expect(body.ticket.status).toBe("escalado");
    // L1 P1 targets from the opening instant: 120 business minutes (Monday 12:00), 1440 (Wednesday 14:00).
    expect(body.ticket.first_response_due_at).toBe(local("2026-12-14T12:00:00").toISOString());
    expect(body.ticket.resolution_due_at).toBe(local("2026-12-16T14:00:00").toISOString());

    const events = await listSacTicketEvents(ctxA, ticketId);
    expect(events.map((e) => e.action)).toEqual(["open", "priority", "escalate"]);
    const escalation = events[2];
    expect([escalation?.tier_from, escalation?.tier_to, escalation?.from_status, escalation?.to_status]).toEqual(["L2", "L1", "nuevo", "escalado"]);
    expect(escalation?.payload).toEqual({ category_id: L2_CATEGORY });
  });

  test("missing, unknown, wrong-tier and non-escalable categories are refused and nothing changes", async () => {
    const missing = await call("POST", `/v1/sac/tickets/${ticketId}/escalate`, asAdminA, {});
    expect(missing.status).toBe(400);
    expect(((await missing.json()) as { error: string }).error).toBe("category_required");

    const unknown = await call("POST", `/v1/sac/tickets/${ticketId}/escalate`, asAdminA, { category_id: "sacc-does-not-exist" });
    expect(unknown.status).toBe(400);
    expect(((await unknown.json()) as { error: string }).error).toBe("category_not_found");

    const wrongTier = await call("POST", `/v1/sac/tickets/${ticketId}/escalate`, asAdminA, { category_id: L1_ESCALABLE });
    expect(wrongTier.status).toBe(422);
    expect(((await wrongTier.json()) as { error: string }).error).toBe("category_wrong_tier");

    expect((await getSacTicket(ctxA, ticketId))?.tier).toBe("L2");
    expect((await listSacTicketEvents(ctxA, ticketId)).map((e) => e.action)).toEqual(["open", "priority"]);
  });

  test("a requester gets 403, and tenant B gets 404 on A's ticket and cannot use A's category", async () => {
    expect((await call("POST", `/v1/sac/tickets/${ticketId}/escalate`, asResidente, { category_id: L2_CATEGORY })).status).toBe(403);
    expect((await call("POST", `/v1/sac/tickets/${ticketId}/escalate`, asAdminB, { category_id: L2_CATEGORY })).status).toBe(404);
    expect((await getSacTicket(ctxA, ticketId))?.tier).toBe("L2");

    const bTicket = (await createSacTicket(ctxB, "Ticket de B", MONDAY_10)).id;
    const useA = await call("POST", `/v1/sac/tickets/${bTicket}/escalate`, asAdminB, { category_id: L2_CATEGORY });
    expect(useA.status).toBe(400);
    expect(((await useA.json()) as { error: string }).error).toBe("category_not_found");
  });

  test("L1 to L0: the director may escalate with an allowlisted category, admin_ph may not, a non-escalable one is refused", async () => {
    await call("POST", `/v1/sac/tickets/${ticketId}/escalate`, asAdminA, { category_id: L2_CATEGORY });

    expect((await call("POST", `/v1/sac/tickets/${ticketId}/escalate`, asAdminA, { category_id: L1_ESCALABLE })).status).toBe(403);
    const refused = await call("POST", `/v1/sac/tickets/${ticketId}/escalate`, asDirectorA, { category_id: L1_NOT_ESCALABLE });
    expect(refused.status).toBe(422);
    expect(((await refused.json()) as { error: string }).error).toBe("category_not_escalable");

    const up = await call("POST", `/v1/sac/tickets/${ticketId}/escalate`, asDirectorA, { category_id: L1_ESCALABLE });
    expect(up.status).toBe(200);
    expect(((await up.json()) as { ticket: { tier: string } }).ticket.tier).toBe("L0");
    expect((await listSacTicketEvents(ctxA, ticketId)).map((e) => [e.tier_from, e.tier_to])).toEqual([
      [null, null],
      [null, null],
      ["L2", "L1"],
      ["L1", "L0"],
    ]);
  });

  test("a closed ticket cannot be escalated", async () => {
    await call("PATCH", `/v1/sac/tickets/${ticketId}/status`, asAdminA, { status: "en_proceso" });
    await call("PATCH", `/v1/sac/tickets/${ticketId}/status`, asAdminA, { status: "resuelto" });
    await call("PATCH", `/v1/sac/tickets/${ticketId}/status`, asAdminA, { status: "cerrado" });
    const res = await call("POST", `/v1/sac/tickets/${ticketId}/escalate`, asAdminA, { category_id: L2_CATEGORY });
    expect(res.status).toBe(409);
    expect(((await res.json()) as { error: string }).error).toBe("ticket_closed");
  });
});
