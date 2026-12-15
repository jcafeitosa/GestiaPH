// M33 SAC persistence (migration 0121) against Postgres: grants for gestiaph_app, the append-only ticket history,
// cross-tenant reads and writes (RN-1), status transitions, assignment, comments and the role checks on the routes.
// Writes run through the app role (withTenantContext); seeding and the append-only proof for the owner use ownerTx.
import { beforeEach, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { sacTicket, sacTicketEvent } from "../../db/schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_USER_ALPHA,
  DEV_USER_BETA,
  DEV_USER_DELTA,
  DEV_USER_ETA,
  DEV_USER_ZETA,
} from "../../tenant/dev-store.ts";
import { RLS_APP_ROLE, withTenantContext } from "../../tenant/rls.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { Role } from "../../auth/roles.ts";
import {
  addSacTicketComment,
  assignSacTicket,
  changeSacTicketStatus,
  createSacTicket,
  getSacTicket,
  listSacTicketEvents,
} from "./store.ts";
import { ensureAssigneeMembersOfA, resetOperationsFixtures } from "./fixture-store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
if (!DB_TESTS && (process.env.CI !== undefined || process.env.REQUIRE_DB !== undefined)) {
  throw new Error("sac-persistence.test: TEST_DATABASE_URL is required in CI (CI or REQUIRE_DB is set)");
}

const ctxFor = (copropertyId: string, userId = DEV_USER_ALPHA): TenantContext => ({
  userId,
  managementCompanyId: "00000000-0000-4000-8000-0000000000aa",
  copropertyId,
  roles: [Role.ADMIN_PH],
});
const ctxA = ctxFor(DEV_COPROPERTY_A);
const ctxB = ctxFor(DEV_COPROPERTY_B, DEV_USER_BETA);

/** Message of an error and of its causes: drizzle wraps the driver error, and the reason sits in the cause. */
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

/** One boolean from a has_table_privilege / has_column_privilege probe. */
async function privilegeProbe(probe: string): Promise<boolean> {
  const rows = (await db.execute(sql.raw(probe))) as unknown as Array<{ ok: boolean }>;
  return rows[0]?.ok === true;
}

describe.skipIf(!DB_TESTS)("M33 SAC persistence: grants on gestiaph_app", () => {
  test("sac_ticket: SELECT and INSERT, column UPDATE only on the route fields (status, assignee, tier, priority, deadlines, timestamps), no DELETE", async () => {
    const role = RLS_APP_ROLE;
    expect(await privilegeProbe(`select has_table_privilege('${role}', 'sac_ticket', 'SELECT') as ok`)).toBe(true);
    expect(await privilegeProbe(`select has_table_privilege('${role}', 'sac_ticket', 'INSERT') as ok`)).toBe(true);
    expect(await privilegeProbe(`select has_table_privilege('${role}', 'sac_ticket', 'DELETE') as ok`)).toBe(false);
    expect(await privilegeProbe(`select has_column_privilege('${role}', 'sac_ticket', 'status', 'UPDATE') as ok`)).toBe(true);
    expect(await privilegeProbe(`select has_column_privilege('${role}', 'sac_ticket', 'assignee_user_id', 'UPDATE') as ok`)).toBe(true);
    expect(await privilegeProbe(`select has_column_privilege('${role}', 'sac_ticket', 'subject', 'UPDATE') as ok`)).toBe(false);
    expect(await privilegeProbe(`select has_column_privilege('${role}', 'sac_ticket', 'tier', 'UPDATE') as ok`)).toBe(true);
    expect(await privilegeProbe(`select has_column_privilege('${role}', 'sac_ticket', 'priority', 'UPDATE') as ok`)).toBe(true);
    expect(await privilegeProbe(`select has_column_privilege('${role}', 'sac_ticket', 'resolution_due_at', 'UPDATE') as ok`)).toBe(true);
    expect(await privilegeProbe(`select has_column_privilege('${role}', 'sac_ticket', 'opened_at', 'UPDATE') as ok`)).toBe(false);
    expect(await privilegeProbe(`select has_column_privilege('${role}', 'sac_ticket', 'requester_user_id', 'UPDATE') as ok`)).toBe(false);
  });

  test("sac_sla_policy and sac_category: SELECT only for gestiaph_app", async () => {
    const role = RLS_APP_ROLE;
    for (const table of ["sac_sla_policy", "sac_category"]) {
      expect(await privilegeProbe(`select has_table_privilege('${role}', '${table}', 'SELECT') as ok`)).toBe(true);
      expect(await privilegeProbe(`select has_table_privilege('${role}', '${table}', 'INSERT') as ok`)).toBe(false);
      expect(await privilegeProbe(`select has_table_privilege('${role}', '${table}', 'UPDATE') as ok`)).toBe(false);
      expect(await privilegeProbe(`select has_table_privilege('${role}', '${table}', 'DELETE') as ok`)).toBe(false);
    }
  });

  test("sac_ticket_event: SELECT and INSERT only for gestiaph_app", async () => {
    const role = RLS_APP_ROLE;
    expect(await privilegeProbe(`select has_table_privilege('${role}', 'sac_ticket_event', 'SELECT') as ok`)).toBe(true);
    expect(await privilegeProbe(`select has_table_privilege('${role}', 'sac_ticket_event', 'INSERT') as ok`)).toBe(true);
    expect(await privilegeProbe(`select has_table_privilege('${role}', 'sac_ticket_event', 'UPDATE') as ok`)).toBe(false);
    expect(await privilegeProbe(`select has_table_privilege('${role}', 'sac_ticket_event', 'DELETE') as ok`)).toBe(false);
  });
});

describe.skipIf(!DB_TESTS)("M33 SAC history is append-only", () => {
  beforeEach(resetOperationsFixtures);

  test("the app role cannot UPDATE or DELETE a ticket event (no grant)", async () => {
    const ticket = await createSacTicket(ctxA, "Ruido en el parqueadero");
    await expectRejection(
      withTenantContext(ctxA, (tx) => tx.execute(sql`update sac_ticket_event set payload = '{}'::jsonb`)),
      /permission denied/,
    );
    await expectRejection(
      withTenantContext(ctxA, (tx) => tx.execute(sql`delete from sac_ticket_event`)),
      /permission denied/,
    );
    expect((await listSacTicketEvents(ctxA, ticket.id)).length).toBe(1);
  });

  test("the owner is blocked too: the trigger raises on UPDATE and DELETE", async () => {
    const ticket = await createSacTicket(ctxA, "Fuga en el bloque B");
    await expectRejection(
      ownerTx(DEV_COPROPERTY_A, (tx) => tx.execute(sql`update sac_ticket_event set payload = '{}'::jsonb`)),
      /append-only/,
    );
    await expectRejection(
      ownerTx(DEV_COPROPERTY_A, (tx) => tx.execute(sql`delete from sac_ticket_event`)),
      /append-only/,
    );
    expect((await listSacTicketEvents(ctxA, ticket.id)).map((e) => e.action)).toEqual(["open"]);
  });
});

describe.skipIf(!DB_TESTS)("M33 SAC cross-tenant writes are refused (RN-1, WITH CHECK)", () => {
  beforeEach(resetOperationsFixtures);

  test("coproperty B cannot insert a ticket under coproperty A", async () => {
    await expectRejection(
      withTenantContext(ctxB, (tx) =>
        tx.insert(sacTicket).values({
          id: "sac-cross-insert",
          copropertyId: DEV_COPROPERTY_A,
          tier: "L2",
          subject: "Intento cruzado",
          status: "nuevo",
        }),
      ),
      /row-level security/,
    );
  });

  test("coproperty B cannot insert a history event under coproperty A", async () => {
    const ticket = await createSacTicket(ctxA, "Ticket de A");
    await expectRejection(
      withTenantContext(ctxB, (tx) =>
        tx.insert(sacTicketEvent).values({
          copropertyId: DEV_COPROPERTY_A,
          ticketId: ticket.id,
          action: "comment",
          actorUserId: DEV_USER_BETA,
          payload: { body: "intruso" },
        }),
      ),
      /row-level security/,
    );
    expect((await listSacTicketEvents(ctxA, ticket.id)).map((e) => e.action)).toEqual(["open"]);
  });

  test("coproperty B cannot change, assign or comment on a ticket of A: not_found, nothing written", async () => {
    const ticket = await createSacTicket(ctxA, "Demora en el ascensor");

    expect(await changeSacTicketStatus(ctxB, ticket.id, "en_proceso")).toEqual({ ok: false, code: "not_found" });
    expect(await assignSacTicket(ctxB, ticket.id, DEV_USER_BETA)).toEqual({ ok: false, code: "not_found" });
    expect(await addSacTicketComment(ctxB, ticket.id, "intruso")).toEqual({ ok: false, code: "not_found" });

    const after = await getSacTicket(ctxA, ticket.id);
    expect(after?.status).toBe("nuevo");
    expect(after?.assignee_user_id).toBeNull();
    expect((await listSacTicketEvents(ctxA, ticket.id)).map((e) => e.action)).toEqual(["open"]);
  });

  test("coproperty B reads no history of a ticket of A", async () => {
    const ticket = await createSacTicket(ctxA, "Visitante sin registro");
    expect(await listSacTicketEvents(ctxB, ticket.id)).toEqual([]);
  });
});

describe.skipIf(!DB_TESTS)("M33 SAC transitions, assignment, comments and history", () => {
  beforeEach(async () => {
    await resetOperationsFixtures();
    // RF-166: assignment validates membership; seed the director assignee's row (see fixture-store).
    await ensureAssigneeMembersOfA();
  });

  test("open writes the first history row with the requester", async () => {
    const ticket = await createSacTicket(ctxA, "  Ascensor  ");
    expect(ticket.subject).toBe("Ascensor");
    expect(ticket.status).toBe("nuevo");
    expect(ticket.requester_user_id).toBe(DEV_USER_ALPHA);
    const events = await listSacTicketEvents(ctxA, ticket.id);
    expect(events.map((e) => [e.action, e.to_status, e.actor_user_id])).toEqual([["open", "nuevo", DEV_USER_ALPHA]]);
  });

  test("a valid edge moves the status, records the first response and writes a status row", async () => {
    const ticket = await createSacTicket(ctxA, "Filtración de agua");
    const result = await changeSacTicketStatus(ctxA, ticket.id, "en_proceso");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.ticket.status).toBe("en_proceso");
    expect(result.ticket.first_responded_at).not.toBeNull();
    const events = await listSacTicketEvents(ctxA, ticket.id);
    expect(events.map((e) => [e.action, e.from_status, e.to_status])).toEqual([
      ["open", null, "nuevo"],
      ["status", "nuevo", "en_proceso"],
    ]);
  });

  test("an edge outside the sac-policy table answers invalid_transition and writes nothing", async () => {
    const ticket = await createSacTicket(ctxA, "Salto de estado");
    expect(await changeSacTicketStatus(ctxA, ticket.id, "cerrado")).toEqual({
      ok: false,
      code: "invalid_transition",
      from: "nuevo",
    });
    expect((await getSacTicket(ctxA, ticket.id))?.status).toBe("nuevo");
    expect((await listSacTicketEvents(ctxA, ticket.id)).length).toBe(1);
  });

  test("resolving and closing stamp resolved_at and closed_at", async () => {
    const ticket = await createSacTicket(ctxA, "Reparación de puerta");
    await changeSacTicketStatus(ctxA, ticket.id, "en_proceso");
    const resolved = await changeSacTicketStatus(ctxA, ticket.id, "resuelto");
    expect(resolved.ok && resolved.ticket.resolved_at).toBeTruthy();
    const closed = await changeSacTicketStatus(ctxA, ticket.id, "cerrado");
    expect(closed.ok && closed.ticket.closed_at).toBeTruthy();
  });

  test("assignment sets the assignee and writes an assign row", async () => {
    const ticket = await createSacTicket(ctxA, "Ruido nocturno");
    const result = await assignSacTicket(ctxA, ticket.id, DEV_USER_ETA);
    expect(result.ok && result.ticket.assignee_user_id).toBe(DEV_USER_ETA);
    const last = (await listSacTicketEvents(ctxA, ticket.id)).at(-1);
    expect(last?.action).toBe("assign");
    expect(last?.payload).toEqual({ assignee_user_id: DEV_USER_ETA });
  });

  test("assignment to a non-member answers invalid_assignee and writes no assign event (RF-166)", async () => {
    const ticket = await createSacTicket(ctxA, "Asignación inválida");
    // DEV_USER_BETA is a member of coproperty B only, never of A.
    const result = await assignSacTicket(ctxA, ticket.id, DEV_USER_BETA);
    expect(result).toEqual({ ok: false, code: "invalid_assignee" });
    const events = await listSacTicketEvents(ctxA, ticket.id);
    expect(events.some((e) => e.action === "assign")).toBe(false);
    const stored = await getSacTicket(ctxA, ticket.id);
    expect(stored?.assignee_user_id).toBeNull();
  });

  test("a comment is stored with its body and the first one sets first_responded_at", async () => {
    const ticket = await createSacTicket(ctxA, "Cobro duplicado");
    const first = await addSacTicketComment(ctxA, ticket.id, "Estamos revisando el cobro.");
    expect(first.ok).toBe(true);
    const stamp = (await getSacTicket(ctxA, ticket.id))?.first_responded_at;
    expect(stamp).toBeTruthy();
    await addSacTicketComment(ctxA, ticket.id, "Segundo comentario.");
    expect((await getSacTicket(ctxA, ticket.id))?.first_responded_at).toBe(stamp ?? null);
    const comments = (await listSacTicketEvents(ctxA, ticket.id)).filter((e) => e.action === "comment");
    expect(comments.map((e) => e.payload.body)).toEqual(["Estamos revisando el cobro.", "Segundo comentario."]);
  });

  test("history keeps the order of the actions", async () => {
    const ticket = await createSacTicket(ctxA, "Orden de eventos");
    await assignSacTicket(ctxA, ticket.id, DEV_USER_ETA);
    await changeSacTicketStatus(ctxA, ticket.id, "en_proceso");
    await addSacTicketComment(ctxA, ticket.id, "En curso");
    const actions = (await listSacTicketEvents(ctxA, ticket.id)).map((e) => e.action);
    expect(actions).toEqual(["open", "assign", "status", "comment"]);
  });

  test("a closed ticket takes no assignment and no comment", async () => {
    const ticket = await createSacTicket(ctxA, "Ticket ya cerrado");
    await changeSacTicketStatus(ctxA, ticket.id, "en_proceso");
    await changeSacTicketStatus(ctxA, ticket.id, "resuelto");
    await changeSacTicketStatus(ctxA, ticket.id, "cerrado");
    expect(await assignSacTicket(ctxA, ticket.id, DEV_USER_ETA)).toEqual({ ok: false, code: "ticket_closed" });
    expect(await addSacTicketComment(ctxA, ticket.id, "Tarde")).toEqual({ ok: false, code: "ticket_closed" });
  });
});

describe.skipIf(!DB_TESTS)("M33 SAC routes: role checks, validation and tenant scope", () => {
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
  const asDirector = { "x-coproperty-id": DEV_COPROPERTY_A, "x-dev-user-id": DEV_USER_ETA };
  const asPorteria = { "x-coproperty-id": DEV_COPROPERTY_A, "x-dev-user-id": DEV_USER_DELTA };

  let ticketId = "";
  beforeEach(async () => {
    await resetOperationsFixtures();
    await ensureAssigneeMembersOfA();
    ticketId = (await createSacTicket(ctxA, "Ruido en la torre B")).id;
  });

  test("admin_ph changes the status and gets the ticket back", async () => {
    const res = await call("PATCH", `/v1/sac/tickets/${ticketId}/status`, asAdminA, { status: "en_proceso" });
    expect(res.status).toBe(200);
    expect(((await res.json()) as { ticket: { status: string } }).ticket.status).toBe("en_proceso");
  });

  test("an unknown status answers 400 invalid_status", async () => {
    const res = await call("PATCH", `/v1/sac/tickets/${ticketId}/status`, asAdminA, { status: "open" });
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toBe("invalid_status");
  });

  test("a forbidden edge answers 409 invalid_transition and leaves the ticket as it was", async () => {
    const res = await call("PATCH", `/v1/sac/tickets/${ticketId}/status`, asAdminA, { status: "cerrado" });
    expect(res.status).toBe(409);
    expect(((await res.json()) as { error: string }).error).toBe("invalid_transition");
    expect((await getSacTicket(ctxA, ticketId))?.status).toBe("nuevo");
  });

  test("assigning a non-member answers 400 invalid_assignee and writes nothing (RF-166)", async () => {
    const res = await call("POST", `/v1/sac/tickets/${ticketId}/assign`, asAdminA, { assignee_user_id: DEV_USER_BETA });
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toBe("invalid_assignee");
    expect((await getSacTicket(ctxA, ticketId))?.assignee_user_id).toBeNull();
  });

  test("admin_ph assigns and comments; the detail read returns the history", async () => {
    expect((await call("POST", `/v1/sac/tickets/${ticketId}/assign`, asAdminA, { assignee_user_id: DEV_USER_ETA })).status).toBe(200);
    const comment = await call("POST", `/v1/sac/tickets/${ticketId}/comments`, asAdminA, { body: "  Revisamos con el consejo.  " });
    expect(comment.status).toBe(201);
    const detail = (await (await call("GET", `/v1/sac/tickets/${ticketId}`, asAdminA)).json()) as {
      ticket: { assignee_user_id: string };
      events: Array<{ action: string; payload: Record<string, unknown> }>;
    };
    expect(detail.ticket.assignee_user_id).toBe(DEV_USER_ETA);
    expect(detail.events.map((e) => e.action)).toEqual(["open", "assign", "comment"]);
    expect(detail.events[2]?.payload).toEqual({ body: "Revisamos con el consejo." });
  });

  test("a director reads the queue but gets 403 on status, assign and comment", async () => {
    expect((await call("GET", `/v1/sac/tickets/${ticketId}`, asDirector)).status).toBe(200);
    expect((await call("PATCH", `/v1/sac/tickets/${ticketId}/status`, asDirector, { status: "en_proceso" })).status).toBe(403);
    expect((await call("POST", `/v1/sac/tickets/${ticketId}/assign`, asDirector, { assignee_user_id: DEV_USER_ETA })).status).toBe(403);
    expect((await call("POST", `/v1/sac/tickets/${ticketId}/comments`, asDirector, { body: "No" })).status).toBe(403);
    expect((await getSacTicket(ctxA, ticketId))?.status).toBe("nuevo");
  });

  test("a residente and porteria get 403 on the agent actions", async () => {
    for (const headers of [asResidente, asPorteria]) {
      expect((await call("PATCH", `/v1/sac/tickets/${ticketId}/status`, headers, { status: "en_proceso" })).status).toBe(403);
      expect((await call("POST", `/v1/sac/tickets/${ticketId}/comments`, headers, { body: "No" })).status).toBe(403);
    }
  });

  test("cross-tenant: an admin of B gets 404 on every action for A's ticket and writes nothing", async () => {
    expect((await call("PATCH", `/v1/sac/tickets/${ticketId}/status`, asAdminB, { status: "en_proceso" })).status).toBe(404);
    expect((await call("POST", `/v1/sac/tickets/${ticketId}/assign`, asAdminB, { assignee_user_id: DEV_USER_BETA })).status).toBe(404);
    const comment = await call("POST", `/v1/sac/tickets/${ticketId}/comments`, asAdminB, { body: "intruso" });
    expect(comment.status).toBe(404);
    expect(await comment.text()).not.toContain("intruso");
    expect((await getSacTicket(ctxA, ticketId))?.status).toBe("nuevo");
    expect((await listSacTicketEvents(ctxA, ticketId)).map((e) => e.action)).toEqual(["open"]);
  });

  test("a comment outside 1 to 2000 characters answers 400 invalid_comment", async () => {
    const empty = await call("POST", `/v1/sac/tickets/${ticketId}/comments`, asAdminA, { body: "   " });
    expect(empty.status).toBe(400);
    expect(((await empty.json()) as { error: string }).error).toBe("invalid_comment");
    const long = await call("POST", `/v1/sac/tickets/${ticketId}/comments`, asAdminA, { body: "x".repeat(2001) });
    expect(long.status).toBe(400);
  });

  test("a closed ticket answers 409 ticket_closed to a comment", async () => {
    await call("PATCH", `/v1/sac/tickets/${ticketId}/status`, asAdminA, { status: "en_proceso" });
    await call("PATCH", `/v1/sac/tickets/${ticketId}/status`, asAdminA, { status: "resuelto" });
    await call("PATCH", `/v1/sac/tickets/${ticketId}/status`, asAdminA, { status: "cerrado" });
    const res = await call("POST", `/v1/sac/tickets/${ticketId}/comments`, asAdminA, { body: "Tarde" });
    expect(res.status).toBe(409);
    expect(((await res.json()) as { error: string }).error).toBe("ticket_closed");
  });
});
