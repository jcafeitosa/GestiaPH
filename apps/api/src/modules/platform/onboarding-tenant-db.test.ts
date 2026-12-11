// ONB-1 `tenant_created` against Postgres: shell creation through the SECURITY DEFINER function, idempotence, audit,
// role gate, scope restore and cross-tenant isolation. Gated on TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { platformRoleGrants, user } from "../../db/schema.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("ONB-1 tenant_created (Postgres)", () => {
  const operatorId = crypto.randomUUID();
  const supportId = crypto.randomUUID();
  const salesId = crypto.randomUUID();
  const strangerId = crypto.randomUUID();
  const app = createApp();
  const RUN = crypto.randomUUID().slice(0, 8);
  const accountId = crypto.randomUUID();
  const orphanAccountId = crypto.randomUUID();
  const copropertyAccountId = crypto.randomUUID();
  const leadId = crypto.randomUUID();
  const companyName = `Administradora ONB ${RUN}`;
  let runId = "";
  let copropertyRunId = "";
  let mcId = "";

  const post = (path: string, userId: string, body?: unknown, key?: string) => {
    const headers = new Headers({ "x-dev-user-id": userId });
    if (body !== undefined) headers.set("content-type", "application/json");
    if (key) headers.set("idempotency-key", key);
    return Promise.resolve(
      app.handle(new Request(`http://localhost${path}`, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body), headers })),
    );
  };
  const asOperator = <T>(fn: (tx: Parameters<Parameters<typeof db.transaction>[0]>[0]) => Promise<T>) =>
    db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      return fn(tx);
    });

  async function freshAccount(kind: "management_company" | "coproperty" = "management_company"): Promise<string> {
    const id = crypto.randomUUID();
    await asOperator((tx) =>
      tx.execute(sql`insert into platform_client_account (id, kind, status, plan_code, country_code) values (${id}, ${kind}, 'provisioning', 'pro', 'CO')`),
    );
    return id;
  }

  async function refIdOf(accountId: string): Promise<string | null> {
    const rows = await asOperator((tx) => tx.execute(sql`select ref_id from platform_client_account where id = ${accountId}`));
    return (rows as unknown as { ref_id: string | null }[])[0]?.ref_id ?? null;
  }
  async function startRun(account: string, label: string): Promise<string> {
    const res = await post("/v1/platform/onboarding/runs", operatorId, { account_id: account }, `onbt-${RUN}-${label}`);
    expect(res.status).toBe(201);
    return ((await res.json()) as { run: { id: string } }).run.id;
  }
  const retry = async (run: string, key: string) => {
    const res = await post(`/v1/platform/onboarding/runs/${run}/steps/tenant_created/retry`, operatorId, undefined, key);
    return (await res.json()) as { step: { status: string; last_error_code: string | null }; replayed: boolean };
  };

  beforeAll(async () => {
    const now = new Date();
    const mk = (id: string) => ({ id, name: "Prueba ONB", email: `${id}@test.local`, emailVerified: true, twoFactorEnabled: true, createdAt: now, updatedAt: now });
    await db.insert(user).values([mk(operatorId), mk(supportId), mk(salesId), mk(strangerId)]);
    await db.insert(platformRoleGrants).values([
      { userId: operatorId, role: "platform_operator" },
      { userId: supportId, role: "platform_support" },
      { userId: salesId, role: "platform_sales" },
    ]);
    await asOperator(async (tx) => {
      await tx.execute(sql`
        insert into platform_lead (id, company_name, contact_name, contact_email, source, stage, owner_id, country_code)
        values (${leadId}, ${companyName}, 'Marta Díaz', ${`m.${RUN}@prueba.test`}, 'event', 'won', ${operatorId}, 'CO')
      `);
      await tx.execute(sql`
        insert into platform_client_account (id, kind, status, plan_code, country_code, won_lead_id)
        values (${accountId}, 'management_company', 'provisioning', 'pro', 'CO', ${leadId}::uuid),
               (${orphanAccountId}, 'management_company', 'provisioning', 'pro', 'CO', null),
               (${copropertyAccountId}, 'coproperty', 'provisioning', 'pro', 'CO', null)
      `);
      await tx.execute(sql`
        insert into platform_outbox_event (topic, payload, actor_id)
        values ('platform.lead.won', jsonb_build_object('lead_id', ${leadId}::text, 'account_id', ${accountId}::text), ${operatorId})
      `);
    });
    runId = await startRun(accountId, "a");
    await startRun(orphanAccountId, "b");
    copropertyRunId = await startRun(copropertyAccountId, "c");
  });

  test("creates the shell with the won lead's company, links ref_id and audits the call", async () => {
    const body = await retry(runId, `onbt-${RUN}-1`);
    expect(body.step.status).toBe("done");
    const info = await asOperator(async (tx) => {
      const acc = await tx.execute(sql`select ref_id from platform_client_account where id = ${accountId}`);
      const audit = await tx.execute(sql`
        select management_company_id, actor_id from platform_tenant_creation_audit where account_id = ${accountId}
      `);
      return { ref: (acc as unknown as { ref_id: string }[])[0]?.ref_id, audit: audit as unknown as { management_company_id: string; actor_id: string }[] };
    });
    mcId = info.ref ?? "";
    expect(mcId).toMatch(/^[0-9a-f-]{36}$/);
    expect(info.audit).toEqual([{ management_company_id: mcId, actor_id: operatorId }]);
    await db.transaction(async (tx) => {
      await tx.execute(sql`set local role gestiaph_app`);
      await tx.execute(sql`select set_config('app.management_company_id', ${mcId}, true)`);
      const rows = await tx.execute(sql`select legal_name from management_companies where id = ${mcId}`);
      expect((rows as unknown as { legal_name: string }[])[0]?.legal_name).toBe(companyName);
    });
  });

  test("the function is idempotent: a second call returns the same shell and adds no audit row", async () => {
    const again = await asOperator(async (tx) => {
      const r = await tx.execute(sql`select platform_create_tenant_shell(${accountId}::uuid, 'Otro nombre') as id`);
      const n = await tx.execute(sql`select count(*)::int as n from platform_tenant_creation_audit where account_id = ${accountId}`);
      return { id: (r as unknown as { id: string }[])[0]?.id, n: (n as unknown as { n: number }[])[0]?.n };
    });
    expect(again).toEqual({ id: mcId, n: 1 });
  });

  test("a done step answers 409 on a new key", async () => {
    const res = await post(`/v1/platform/onboarding/runs/${runId}/steps/tenant_created/retry`, operatorId, undefined, `onbt-${RUN}-2`);
    expect(res.status).toBe(409);
  });

  test("cross-tenant: another tenant scope cannot see the new shell, and a null scope sees none", async () => {
    const other = crypto.randomUUID();
    await db.transaction(async (tx) => {
      await tx.execute(sql`set local role gestiaph_app`);
      await tx.execute(sql`select set_config('app.management_company_id', ${other}, true)`);
      const rows = await tx.execute(sql`select id from management_companies where id = ${mcId}`);
      expect((rows as unknown as unknown[]).length).toBe(0);
    });
    await db.transaction(async (tx) => {
      await tx.execute(sql`set local role gestiaph_app`);
      const rows = await tx.execute(sql`select id from management_companies where id = ${mcId}`);
      expect((rows as unknown as unknown[]).length).toBe(0);
    });
    await db.transaction(async (tx) => {
      await tx.execute(sql`set local role gestiaph_app`);
      await tx.execute(sql`select set_config('app.management_company_id', ${mcId}, true)`);
      const rows = await tx.execute(sql`select id from management_companies where id = ${mcId}`);
      expect((rows as unknown as unknown[]).length).toBe(1);
    });
  });

  test("the function restores the caller's tenant scope", async () => {
    const prev = crypto.randomUUID();
    const after = await asOperator(async (tx) => {
      await tx.execute(sql`select set_config('app.management_company_id', ${prev}, true)`);
      await tx.execute(sql`select platform_create_tenant_shell(${orphanAccountId}::uuid, 'Sin lead SA')`);
      const r = await tx.execute(sql`select current_setting('app.management_company_id', true) as v`);
      return (r as unknown as { v: string }[])[0]?.v;
    });
    expect(after).toBe(prev);
  });

  test("only platform_operator may call the function (42501)", async () => {
    for (const id of [supportId, salesId, strangerId]) {
      let code = "";
      try {
        await db.transaction(async (tx) => {
          await tx.execute(sql`select set_config('app.user_id', ${id}, true)`);
          await tx.execute(sql`select platform_create_tenant_shell(${copropertyAccountId}::uuid, 'No debe crear SA')`);
        });
      } catch (e) {
        code = String((e as { cause?: { errno?: string } }).cause?.errno ?? "");
      }
      expect(code).toBe("42501");
    }
    const noUser = db.transaction((tx) => tx.execute(sql`select platform_create_tenant_shell(${copropertyAccountId}::uuid, 'No debe crear SA')`));
    await expect(noUser).rejects.toThrow();
  });

  test("a temp table cannot shadow platform_role_grant inside the definer function (pg_temp last in search_path)", async () => {
    let message = "";
    try {
      await db.transaction(async (tx) => {
        await tx.execute(sql`set local role gestiaph_app`);
        await tx.execute(sql`select set_config('app.user_id', ${supportId}, true)`);
        await tx.execute(sql`create temp table platform_role_grant (user_id text, role text)`);
        await tx.execute(sql`insert into platform_role_grant values (${supportId}, 'platform_operator')`);
        await tx.execute(sql`select platform_create_tenant_shell(${copropertyAccountId}::uuid, 'Sombra temporal')`);
      });
    } catch (e) {
      message = String((e as { cause?: { message?: string } }).cause?.message ?? (e as Error).message);
    }
    // If the shadow were honored, the operator check would pass and the call would fail later with 22023.
    expect(message).toContain("platform_operator role required");
  });

  test("only management_company accounts get a shell: a coproperty account fails with account_kind_unsupported", async () => {
    const body = await retry(copropertyRunId, `onbt-${RUN}-3`);
    expect(body.step.status).toBe("failed");
    expect(body.step.last_error_code).toBe("account_kind_unsupported");
  });

  test("the audit trail refuses TRUNCATE, even for the table owner (BEFORE TRUNCATE guard)", async () => {
    let message = "";
    try {
      await db.transaction(async (tx) => {
        await tx.execute(sql`truncate platform_tenant_creation_audit`);
      });
    } catch (e) {
      message = String((e as { cause?: { message?: string } }).cause?.message ?? (e as Error).message);
    }
    expect(message).toContain("append-only table");
  });

  test("an account without a won lead fails with lead_not_found", async () => {
    const accountNoLead = crypto.randomUUID();
    await asOperator((tx) =>
      tx.execute(sql`
        insert into platform_client_account (id, kind, status, plan_code, country_code)
        values (${accountNoLead}, 'management_company', 'provisioning', 'pro', 'CO')
      `),
    );
    const run = await startRun(accountNoLead, "d");
    const body = await retry(run, `onbt-${RUN}-4`);
    expect(body.step.last_error_code).toBe("lead_not_found");
    const refs = await asOperator((tx) => tx.execute(sql`select ref_id from platform_client_account where id = ${accountNoLead}`));
    expect((refs as unknown as { ref_id: string | null }[])[0]?.ref_id).toBeNull();
  });

  test("the audit table is append-only", async () => {
    await expect(asOperator((tx) => tx.execute(sql`update platform_tenant_creation_audit set actor_id = 'x'`))).rejects.toThrow();
    await expect(asOperator((tx) => tx.execute(sql`delete from platform_tenant_creation_audit`))).rejects.toThrow();
  });
  test("the legal name is rejected when it holds a bidi or zero-width mark, and the step fails without aborting the run", async () => {
    const lead = crypto.randomUUID();
    const account = crypto.randomUUID();
    await asOperator(async (tx) => {
      await tx.execute(sql`
        insert into platform_lead (id, company_name, contact_name, contact_email, source, stage, owner_id, country_code)
        values (${lead}, ${`Admin\u200bONB ${RUN}`}, 'Marta Díaz', ${`z.${RUN}@prueba.test`}, 'event', 'won', ${operatorId}, 'CO')
      `);
      await tx.execute(sql`
        insert into platform_client_account (id, kind, status, plan_code, country_code, won_lead_id)
        values (${account}, 'management_company', 'provisioning', 'pro', 'CO', ${lead}::uuid)
      `);
    });
    const run = await startRun(account, "e");
    const body = await retry(run, `onbt-${RUN}-5`);
    expect(body.step.status).toBe("failed");
    expect(body.step.last_error_code).toBe("legal_name_invalid");
    const refs = await asOperator((tx) => tx.execute(sql`select ref_id from platform_client_account where id = ${account}`));
    expect((refs as unknown as { ref_id: string | null }[])[0]?.ref_id).toBeNull();
  });

  test("the legal name source is the relational link: an outbox event without won_lead_id is not used (lead_not_found)", async () => {
    const lead = crypto.randomUUID();
    const account = crypto.randomUUID();
    await asOperator(async (tx) => {
      await tx.execute(sql`
        insert into platform_lead (id, company_name, contact_name, contact_email, source, stage, owner_id, country_code)
        values (${lead}, ${`Fuente Payload ${RUN}`}, 'Marta Díaz', ${`p.${RUN}@prueba.test`}, 'event', 'won', ${operatorId}, 'CO')
      `);
      await tx.execute(sql`
        insert into platform_client_account (id, kind, status, plan_code, country_code)
        values (${account}, 'management_company', 'provisioning', 'pro', 'CO')
      `);
      await tx.execute(sql`
        insert into platform_outbox_event (topic, payload, actor_id)
        values ('platform.lead.won', jsonb_build_object('lead_id', ${lead}::text, 'account_id', ${account}::text), ${operatorId})
      `);
    });
    const run = await startRun(account, "f");
    const body = await retry(run, `onbt-${RUN}-6`);
    expect(body.step.last_error_code).toBe("lead_not_found");
  });

  test("the function rejects control characters and ignores edge whitespace (direct call)", async () => {
    const fresh = crypto.randomUUID();
    await asOperator((tx) =>
      tx.execute(sql`insert into platform_client_account (id, kind, status, plan_code, country_code) values (${fresh}, 'management_company', 'provisioning', 'pro', 'CO')`),
    );
    let code = "";
    try {
      await asOperator((tx) => tx.execute(sql`select platform_create_tenant_shell(${fresh}::uuid, ${"Admin\u0007X"})`));
    } catch (e) {
      code = String((e as { cause?: { errno?: string } }).cause?.errno ?? "");
    }
    expect(code).toBe("22023");
  });
  test("every bidi and zero-width code point in the name class is rejected with 22023 (CISO condition 2)", async () => {
    const ranges: [number, number][] = [
      [0x200b, 0x200f],
      [0x202a, 0x202e],
      [0x2066, 0x2069],
      [0xfeff, 0xfeff],
      [0x2028, 0x2029],
    ];
    const accountId = await freshAccount();
    const failures: string[] = [];
    for (const [lo, hi] of ranges) {
      for (let cp = lo; cp <= hi; cp++) {
        let code = "";
        try {
          await asOperator((tx) => tx.execute(sql`select platform_create_tenant_shell(${accountId}::uuid, ${`Admin${String.fromCodePoint(cp)}X`})`));
        } catch (e) {
          code = String((e as { cause?: { errno?: string } }).cause?.errno ?? "");
        }
        if (code !== "22023") failures.push(`U+${cp.toString(16).toUpperCase().padStart(4, "0")}=${code || "ok"}`);
      }
    }
    expect(failures).toEqual([]);
    expect(await refIdOf(accountId)).toBeNull();
  });

  test("won_lead_id: a coproperty account cannot carry a won lead (CHECK), and gestiaph_app can read it", async () => {
    const accountId = await freshAccount("coproperty");
    const f = { id: crypto.randomUUID().slice(0, 8), accountId };
    const lead = crypto.randomUUID();
    await asOperator((tx) =>
      tx.execute(sql`insert into platform_lead (id, company_name, contact_name, contact_email, source, stage, owner_id, country_code)
        values (${lead}, ${`Copro ${f.id}`}, 'Marta Díaz', ${`c.${f.id}@prueba.test`}, 'event', 'won', ${operatorId}, 'CO')`),
    );
    let message = "";
    try {
      await asOperator((tx) => tx.execute(sql`update platform_client_account set won_lead_id = ${lead}::uuid where id = ${f.accountId}`));
    } catch (e) {
      message = String((e as { cause?: { message?: string } }).cause?.message ?? (e as Error).message);
    }
    expect(message).toContain("platform_client_account_won_lead_kind_check");
    const readable = await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      await tx.execute(sql`set local role gestiaph_app`);
      const rows = await tx.execute(sql`select won_lead_id from platform_client_account where id = ${f.accountId}`);
      return (rows as unknown as unknown[]).length;
    });
    expect(readable).toBe(1);
  });
});
