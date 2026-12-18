// M59 client accounts against Postgres: RBAC matrix, transitions, append-only history. Gated on TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { membershipInvitations, platformRoleGrants, user } from "../../db/schema.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../../tenant/owner-write.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("M59 client accounts (Postgres)", () => {
  const financeId = crypto.randomUUID();
  const supportId = crypto.randomUUID();
  const complianceId = crypto.randomUUID();
  const operatorId = crypto.randomUUID();
  const mcRef = crypto.randomUUID();
  const coRef = crypto.randomUUID();
  const accountId = crypto.randomUUID();
  const app = createApp();

  function call(path: string, userId?: string, init: { method?: string; body?: string } = {}): Promise<Response> {
    const headers = new Headers();
    if (userId) headers.set("x-dev-user-id", userId);
    if (init.body !== undefined) headers.set("content-type", "application/json");
    return Promise.resolve(app.handle(new Request(`http://localhost${path}`, { ...init, headers })));
  }
  const post = (path: string, userId: string, body: unknown) =>
    call(path, userId, { method: "POST", body: JSON.stringify(body) });

  beforeAll(async () => {
    const now = new Date();
    const mk = (id: string) => ({ id, name: "Prueba L0", email: `${id}@test.local`, emailVerified: true, twoFactorEnabled: true, createdAt: now, updatedAt: now });
    await db.insert(user).values([mk(financeId), mk(supportId), mk(complianceId), mk(operatorId)]);
    await db.insert(platformRoleGrants).values([
      { userId: financeId, role: "platform_finance" },
      { userId: supportId, role: "platform_support" },
      { userId: complianceId, role: "platform_compliance" },
      { userId: operatorId, role: "platform_operator" },
    ]);
    await ownerInsertManagementCompanies({ id: mcRef, legalName: "M59 clients test" });
    await ownerInsertCoproperties([{ id: coRef, managementCompanyId: mcRef, displayName: "M59 closing test", countryCode: "CO" }]);
    // A pending invitation of this management company: closing must expire it (offboarding, RF-114).
    await ownerTx(coRef, (tx) =>
      tx.insert(membershipInvitations).values({
        copropertyId: coRef,
        managementCompanyId: mcRef,
        email: `closing-${accountId}@test.local`,
        roles: ["residente"],
        tokenHash: `hash-${accountId}`,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        createdBy: operatorId,
      }),
    );
    // Platform table: seed as the operator, so the insert policy (operator grant) applies.
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      await tx.execute(sql`
        insert into platform_client_account (id, kind, ref_id, plan_code, country_code)
        values (${accountId}, 'management_company', ${mcRef}, 'pro', 'CO')
      `);
    });
  });

  test("every L0 role reads the list and one client", async () => {
    for (const id of [operatorId, supportId, financeId, complianceId]) {
      const list = await call("/v1/platform/clients?limit=10", id);
      expect(list.status).toBe(200);
      const body = (await list.json()) as { clients: Record<string, string>[] };
      expect(body.clients.some((c) => c.id === accountId)).toBe(true);
      expect((await call(`/v1/platform/clients/${accountId}`, id)).status).toBe(200);
    }
  });

  test("unknown client answers 404, malformed id too", async () => {
    expect((await call(`/v1/platform/clients/${crypto.randomUUID()}`, operatorId)).status).toBe(404);
    expect((await call("/v1/platform/clients/nope", operatorId)).status).toBe(404);
  });

  test("only the operator may suspend or reactivate", async () => {
    for (const id of [supportId, financeId, complianceId]) {
      const res = await post(`/v1/platform/clients/${accountId}/suspend`, id, { reason: "intento de cambio no autorizado" });
      expect(res.status).toBe(403);
    }
  });

  test("suspend needs a reason; a repeated suspend is 409 and writes no second history row", async () => {
    expect((await post(`/v1/platform/clients/${accountId}/suspend`, operatorId, { reason: "corta" })).status).toBe(422);

    const first = await post(`/v1/platform/clients/${accountId}/suspend`, operatorId, { reason: "inadimplencia acordada con la administradora" });
    expect(first.status).toBe(200);
    const again = await post(`/v1/platform/clients/${accountId}/suspend`, operatorId, { reason: "segundo intento de suspensión" });
    expect(again.status).toBe(409);

    const list = (await (await call("/v1/platform/clients?status=suspended", financeId)).json()) as { clients: { id: string }[] };
    expect(list.clients.some((c) => c.id === accountId)).toBe(true);
  });

  test("reactivate returns the account to active; reactivating an active one is 409", async () => {
    const back = await post(`/v1/platform/clients/${accountId}/reactivate`, operatorId, { reason: "pago recibido, se reactiva el servicio" });
    expect(back.status).toBe(200);
    expect((await post(`/v1/platform/clients/${accountId}/reactivate`, operatorId, { reason: "ya estaba activo, otra vez" })).status).toBe(409);
  });

  test("history rows are append-only and record actor and reason", async () => {
    const rows = await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      return tx.execute(sql`select from_status, to_status, actor_id, reason from platform_account_status_history where account_id = ${accountId} order by at`);
    });
    const list = rows as unknown as { from_status: string; to_status: string; actor_id: string }[];
    expect(list.map((r) => `${r.from_status}->${r.to_status}`)).toEqual(["active->suspended", "suspended->active"]);
    expect(list.every((r) => r.actor_id === operatorId)).toBe(true);

    // Enforced by a statement-level trigger, so it raises for every role, owner included, with or without RLS rows.
    await expect(
      db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
        await tx.execute(sql`update platform_account_status_history set reason = 'alterado a posteriori'`);
      }),
    ).rejects.toThrow();
    await expect(
      db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
        await tx.execute(sql`delete from platform_account_status_history`);
      }),
    ).rejects.toThrow();
  });

  // RF-114 (#386): closing is the offboarding step; closed is terminal.
  test("begin-closing expires pending invitations and blocks reactivation; finish-closing is terminal", async () => {
    const closing = await post(`/v1/platform/clients/${accountId}/begin-closing`, operatorId, {
      reason: "la administradora termina el contrato con GestiaPH",
    });
    expect(closing.status).toBe(200);
    expect(await closing.json()).toMatchObject({ client: { status: "closing" } });

    const invitations = await ownerTx(coRef, (tx) =>
      tx.execute(sql`select status from membership_invitation where management_company_id = ${mcRef}`),
    );
    expect((invitations as unknown as { status: string }[]).map((r) => r.status)).toEqual(["expired"]);

    // From closing there is no way back to active.
    expect((await post(`/v1/platform/clients/${accountId}/reactivate`, operatorId, { reason: "intento de reactivar un cliente en cierre" })).status).toBe(409);
    expect((await post(`/v1/platform/clients/${accountId}/suspend`, operatorId, { reason: "intento de suspender un cliente en cierre" })).status).toBe(409);
    // Non-operator and short reason stay refused on the new routes too.
    expect((await post(`/v1/platform/clients/${accountId}/begin-closing`, financeId, { reason: "intento sin permiso de cierre" })).status).toBe(403);
    expect((await post(`/v1/platform/clients/${accountId}/finish-closing`, operatorId, { reason: "corta" })).status).toBe(422);

    const closed = await post(`/v1/platform/clients/${accountId}/finish-closing`, operatorId, {
      reason: "cierre terminado, datos conservados según retención",
    });
    expect(closed.status).toBe(200);
    expect(await closed.json()).toMatchObject({ client: { status: "closed" } });

    // Closed is terminal: every further transition answers 409 and writes nothing.
    for (const action of ["suspend", "reactivate", "begin-closing", "finish-closing"]) {
      expect((await post(`/v1/platform/clients/${accountId}/${action}`, operatorId, { reason: "intento de mover una cuenta cerrada" })).status).toBe(409);
    }
  });
});
