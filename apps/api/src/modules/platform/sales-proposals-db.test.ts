// M61 follow-up against Postgres: proposal drafting, versions, status moves, RBAC, and audited contact reveal.
// Gated on TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { platformRoleGrants, user } from "../../db/schema.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const RUN = crypto.randomUUID().slice(0, 8);

describe.skipIf(!enabled)("M61 proposals and contact reveal (Postgres)", () => {
  const salesId = crypto.randomUUID();
  const operatorId = crypto.randomUUID();
  const financeId = crypto.randomUUID();
  const clientId = crypto.randomUUID();
  const qualifiedLeadId = crypto.randomUUID();
  const newLeadId = crypto.randomUUID();
  const contactEmail = `r.${RUN}@prueba.test`;
  const app = createApp();

  function call(path: string, userId?: string, init: { method?: string; body?: string } = {}): Promise<Response> {
    const headers = new Headers();
    if (userId) headers.set("x-dev-user-id", userId);
    if (init.body !== undefined) headers.set("content-type", "application/json");
    return Promise.resolve(app.handle(new Request(`http://localhost${path}`, { ...init, headers })));
  }
  const post = (path: string, userId: string, body: unknown) => call(path, userId, { method: "POST", body: JSON.stringify(body) });
  const patch = (path: string, userId: string, body: unknown) => call(path, userId, { method: "PATCH", body: JSON.stringify(body) });

  beforeAll(async () => {
    const now = new Date();
    const mk = (id: string) => ({ id, name: "Prueba L0", email: `${id}@test.local`, emailVerified: true, twoFactorEnabled: true, createdAt: now, updatedAt: now });
    await db.insert(user).values([mk(salesId), mk(operatorId), mk(financeId), mk(clientId)]);
    await db.insert(platformRoleGrants).values([
      { userId: salesId, role: "platform_sales" },
      { userId: operatorId, role: "platform_operator" },
      { userId: financeId, role: "platform_finance" },
    ]);
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${salesId}, true)`);
      await tx.execute(sql`
        insert into platform_lead (id, company_name, contact_name, contact_email, contact_phone, source, stage, owner_id, country_code)
        values (${qualifiedLeadId}, ${`Admin Calificada ${RUN}`}, 'Rosa Mena', ${contactEmail}, '3001234567', 'partner', 'qualified', ${salesId}, 'CO'),
               (${newLeadId}, ${`Admin Nueva ${RUN}`}, 'Luis Gil', ${`l.${RUN}@prueba.test`}, null, 'website', 'new', ${salesId}, 'CO')
      `);
    });
  });

  test("RBAC: only sales drafts proposals; finance can read them; operator cannot reveal contacts", async () => {
    const body = { plan_code: "basic", amount_cents: 0 };
    expect((await post(`/v1/platform/sales/leads/${qualifiedLeadId}/proposals`, operatorId, body)).status).toBe(403);
    expect((await call(`/v1/platform/sales/leads/${qualifiedLeadId}/proposals`, financeId)).status).toBe(200);
    expect((await post(`/v1/platform/sales/leads/${qualifiedLeadId}/contact-reveal`, operatorId, { reason: "Revisión de cuenta comercial" })).status).toBe(403);
  });

  test("a draft needs a qualified or proposal lead, and versions count up per lead", async () => {
    const newLead = await post(`/v1/platform/sales/leads/${newLeadId}/proposals`, salesId, { plan_code: "pro" });
    expect(newLead.status).toBe(409);
    expect(((await newLead.json()) as { error: string }).error).toBe("invalid_stage");

    const v1 = await post(`/v1/platform/sales/leads/${qualifiedLeadId}/proposals`, salesId, { plan_code: "basic", amount_cents: 29000000 });
    expect(v1.status).toBe(201);
    const v1Body = (await v1.json()) as { proposal: { version: number; status: string; amount_cents: string } };
    expect(v1Body.proposal.version).toBe(1);
    expect(v1Body.proposal.status).toBe("draft");
    expect(v1Body.proposal.amount_cents).toBe("29000000");

    const v2 = (await (await post(`/v1/platform/sales/leads/${qualifiedLeadId}/proposals`, salesId, { plan_code: "pro" })).json()) as { proposal: { version: number } };
    expect(v2.proposal.version).toBe(2);

    const list = (await (await call(`/v1/platform/sales/leads/${qualifiedLeadId}/proposals`, salesId)).json()) as { proposals: { version: number }[] };
    expect(list.proposals.map((p) => p.version)).toEqual([2, 1]);
  });

  test("status moves follow draft -> sent -> accepted and refuse skips with 409", async () => {
    const list = (await (await call(`/v1/platform/sales/leads/${qualifiedLeadId}/proposals`, salesId)).json()) as { proposals: { id: string; version: number }[] };
    const v1Id = list.proposals.find((p) => p.version === 1)!.id;

    const skip = await patch(`/v1/platform/sales/proposals/${v1Id}/status`, salesId, { status: "accepted" });
    expect(skip.status).toBe(409);

    const sent = await patch(`/v1/platform/sales/proposals/${v1Id}/status`, salesId, { status: "sent" });
    expect(sent.status).toBe(200);
    const sentBody = (await sent.json()) as { proposal: { status: string; sent_at: string | null } };
    expect(sentBody.proposal.status).toBe("sent");
    expect(sentBody.proposal.sent_at).not.toBeNull();

    const accepted = await patch(`/v1/platform/sales/proposals/${v1Id}/status`, salesId, { status: "accepted" });
    expect(accepted.status).toBe(200);
    const again = await patch(`/v1/platform/sales/proposals/${v1Id}/status`, salesId, { status: "sent" });
    expect(again.status).toBe(409);
  });

  test("contact reveal needs a reason, returns the full contact, and writes an audit row", async () => {
    const short = await post(`/v1/platform/sales/leads/${qualifiedLeadId}/contact-reveal`, salesId, { reason: "corto" });
    expect(short.status).toBe(422);

    const reveal = await post(`/v1/platform/sales/leads/${qualifiedLeadId}/contact-reveal`, salesId, { reason: "Enviar la propuesta v1 al contacto" });
    expect(reveal.status).toBe(200);
    const body = (await reveal.json()) as { lead: { contact_email: string; contact_phone: string }; revealed: boolean };
    expect(body.revealed).toBe(true);
    expect(body.lead.contact_email).toBe(contactEmail);
    expect(body.lead.contact_phone).toBe("3001234567");

    const audit = await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      const rows = await tx.execute(sql`
        select actor_id, reason from platform_lead_contact_reveal where lead_id = ${qualifiedLeadId}
      `);
      return rows as unknown as { actor_id: string; reason: string }[];
    });
    expect(audit.length).toBe(1);
    expect(audit[0]!.actor_id).toBe(salesId);
  });

  test("the audit table is append-only", async () => {
    await expect(
      db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.user_id', ${salesId}, true)`);
        await tx.execute(sql`update platform_lead_contact_reveal set reason = 'x' where lead_id = ${qualifiedLeadId}`);
      }),
    ).rejects.toThrow();
  });
});
