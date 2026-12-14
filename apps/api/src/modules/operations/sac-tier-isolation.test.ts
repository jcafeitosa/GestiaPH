// M33 SAC tier separation and the single L0 mechanism (#304) against Postgres.
// The tenant routes serve L1/L2 to customer roles and never L0; the platform L0 queue runs only inside an audited
// support session, and full PII needs a break-glass session plus the support_break_glass grant.
// Gated on TEST_DATABASE_URL.
import { beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { platformRoleGrants, sacTicket, user } from "../../db/schema.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_USER_ALPHA, DEV_USER_ETA } from "../../tenant/dev-store.ts";
import { withUserContext } from "../../tenant/rls.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import { resetOperationsFixtures } from "./fixture-store.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("M33 SAC tier separation + break-glass (#304, Postgres)", () => {
  const operatorId = crypto.randomUUID();
  const supportId = crypto.randomUUID();
  const breakGlassId = crypto.randomUUID();
  const RUN = crypto.randomUUID().slice(0, 8);
  const app = createApp();

  function call(path: string, headers: Record<string, string>, init: { method?: string; body?: string } = {}): Promise<Response> {
    const h = new Headers(headers);
    if (init.body !== undefined) h.set("content-type", "application/json");
    return Promise.resolve(app.handle(new Request(`http://localhost${path}`, { method: init.method, body: init.body, headers: h })));
  }
  const tenant = (userId: string, copropertyId = DEV_COPROPERTY_A) => ({ "x-dev-user-id": userId, "x-coproperty-id": copropertyId });
  const platform = (userId: string) => ({ "x-dev-user-id": userId });
  const post = (path: string, headers: Record<string, string>, body?: unknown) =>
    call(path, headers, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });

  async function seedTicket(id: string, copropertyId: string, tier: "L0" | "L1" | "L2", subject = "Ruido nocturno"): Promise<void> {
    await ownerTx(copropertyId, (tx) =>
      tx.insert(sacTicket).values({ id, copropertyId, tier, subject, status: "nuevo" }),
    );
  }

  beforeAll(async () => {
    const now = new Date();
    const mk = (id: string) => ({ id, name: "Prueba L0", email: `${id}@test.local`, emailVerified: true, twoFactorEnabled: true, createdAt: now, updatedAt: now });
    await db.insert(user).values([mk(operatorId), mk(supportId), mk(breakGlassId)]).onConflictDoNothing();
    await db
      .insert(platformRoleGrants)
      .values([
        { userId: operatorId, role: "platform_operator" },
        { userId: supportId, role: "platform_support" },
        { userId: breakGlassId, role: "platform_support" },
        { userId: breakGlassId, role: "support_break_glass" },
      ])
      .onConflictDoNothing();
  });

  beforeEach(async () => {
    await resetOperationsFixtures();
    await seedTicket(`sac-l0-${RUN}`, DEV_COPROPERTY_A, "L0", "Fuga de agua en torre 1");
    await seedTicket(`sac-l1-${RUN}`, DEV_COPROPERTY_A, "L1", "Ascensor detenido");
    await seedTicket(`sac-l2-${RUN}`, DEV_COPROPERTY_A, "L2", "Ruido nocturno");
    await seedTicket(`sac-l0-b-${RUN}`, DEV_COPROPERTY_B, "L0", "Ticket de otra copropiedad");
  });

  test("tenant routes never serve L0: an admin reads L2, and L0/L1 answer 404", async () => {
    expect((await call(`/v1/sac/tickets/sac-l2-${RUN}`, tenant(DEV_USER_ALPHA))).status).toBe(200);
    expect((await call(`/v1/sac/tickets/sac-l1-${RUN}`, tenant(DEV_USER_ALPHA))).status).toBe(404);
    expect((await call(`/v1/sac/tickets/sac-l0-${RUN}`, tenant(DEV_USER_ALPHA))).status).toBe(404);
    const list = (await (await call("/v1/sac/tickets", tenant(DEV_USER_ALPHA))).json()) as { items: { id: string }[] };
    expect(list.items.map((t) => t.id)).toContain(`sac-l2-${RUN}`);
    expect(list.items.map((t) => t.id)).not.toContain(`sac-l0-${RUN}`);
    expect(list.items.map((t) => t.id)).not.toContain(`sac-l1-${RUN}`);
  });

  test("a director views L1 and L2 of its coproperty, never L0", async () => {
    expect((await call(`/v1/sac/tickets/sac-l1-${RUN}`, tenant(DEV_USER_ETA))).status).toBe(200);
    expect((await call(`/v1/sac/tickets/sac-l2-${RUN}`, tenant(DEV_USER_ETA))).status).toBe(200);
    expect((await call(`/v1/sac/tickets/sac-l0-${RUN}`, tenant(DEV_USER_ETA))).status).toBe(404);
  });

  test("the platform L0 queue needs an active support session", async () => {
    expect((await call(`/v1/platform/sac/queue?coproperty_id=${DEV_COPROPERTY_A}`, platform(operatorId))).status).toBe(403);
    expect((await call(`/v1/platform/sac/tickets/sac-l0-${RUN}`, platform(operatorId))).status).toBe(404);
  });

  test("with a support session the L0 queue reads L0 masked and never L2", async () => {
    const started = await post("/v1/platform/support-sessions", platform(operatorId), {
      coproperty_id: DEV_COPROPERTY_A,
      reason: `Prueba de aislamiento de niveles ${RUN}`,
    });
    expect(started.status).toBe(201);

    const one = await call(`/v1/platform/sac/tickets/sac-l0-${RUN}`, platform(operatorId));
    expect(one.status).toBe(200);
    const ticket = ((await one.json()) as { ticket: { pii: string; tier: string } }).ticket;
    expect(ticket).toMatchObject({ tier: "L0", pii: "masked" });
    expect((await call(`/v1/platform/sac/tickets/sac-l2-${RUN}`, platform(operatorId))).status).toBe(404);

    const list = await call(`/v1/platform/sac/queue?coproperty_id=${DEV_COPROPERTY_A}`, platform(operatorId));
    expect(list.status).toBe(200);
    const items = ((await list.json()) as { items: { id: string; tier: string }[] }).items;
    expect(items.map((t) => t.id)).toContain(`sac-l0-${RUN}`);
    expect(items.every((t) => t.tier === "L0")).toBe(true);
    // The session is scoped to A: B's ticket is not found by id.
    expect((await call(`/v1/platform/sac/tickets/sac-l0-b-${RUN}`, platform(operatorId))).status).toBe(404);
    expect((await call(`/v1/platform/sac/queue?coproperty_id=${DEV_COPROPERTY_A}&tier=L2`, platform(operatorId))).status).toBe(403);
  });

  test("break-glass needs the grant; a break-glass session sees full PII and appends an audit event", async () => {
    // Without support_break_glass the session may not be opened as break-glass (handler and DB trigger agree).
    const refused = await post("/v1/platform/support-sessions", platform(operatorId), {
      coproperty_id: DEV_COPROPERTY_A,
      reason: `Intento break-glass sin rol ${RUN}`,
      break_glass: true,
    });
    expect(refused.status).toBe(403);

    const started = await post("/v1/platform/support-sessions", platform(breakGlassId), {
      coproperty_id: DEV_COPROPERTY_A,
      reason: `Break-glass aprobado para P0 ${RUN}`,
      break_glass: true,
    });
    expect(started.status).toBe(201);

    const one = await call(`/v1/platform/sac/tickets/sac-l0-${RUN}`, platform(breakGlassId));
    expect(one.status).toBe(200);
    expect(((await one.json()) as { ticket: { pii: string } }).ticket.pii).toBe("full");

    const events = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.execute(sql`
        select count(*)::int as n from event_store
        where coproperty_id = ${DEV_COPROPERTY_A} and type = 'access.break_glass.read.v1'
          and stream_id = ${`access:${breakGlassId}`}
      `),
    );
    expect(Number((events as unknown as { n: number }[])[0]?.n)).toBe(1);
  });

  test("the database refuses break-glass without the grant, not only the HTTP handler", async () => {
    let failed = false;
    let message = "";
    try {
      await withUserContext(operatorId, (tx) =>
        tx.execute(sql`
          insert into platform_support_session (operator_user_id, coproperty_id, reason, started_at, expires_at, break_glass)
          values (${operatorId}, ${DEV_COPROPERTY_A}, ${`Prueba de trigger ${RUN}`}, now(), now() + interval '1 hour', true)
        `),
      );
    } catch (error) {
      failed = true;
      // drizzle wraps the driver error: the Postgres message lives in the cause chain.
      for (let e: unknown = error; e instanceof Error; e = e.cause) message += `${e.message} `;
    }
    expect(failed).toBe(true);
    expect(message).toMatch(/support_break_glass role required/);
  });
});
