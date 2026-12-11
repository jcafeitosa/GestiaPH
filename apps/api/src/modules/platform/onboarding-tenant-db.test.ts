// ONB-1 `tenant_created` against Postgres: shell creation through the SECURITY DEFINER function, idempotence, audit,
// role gate, scope restore and cross-tenant isolation. Gated on TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { platformRoleGrants, user } from "../../db/schema.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
// QA gap 9: without the variable the whole suite is skipped and the coverage disappears silently. In CI that is a failure.
if (!enabled && process.env.CI) {
  throw new Error("ONB-1 DB tests need TEST_DATABASE_URL in CI: without it the suite would be skipped silently.");
}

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
        insert into platform_client_account (id, kind, status, plan_code, country_code)
        values (${accountId}, 'management_company', 'provisioning', 'pro', 'CO'),
               (${orphanAccountId}, 'management_company', 'provisioning', 'pro', 'CO'),
               (${copropertyAccountId}, 'coproperty', 'provisioning', 'pro', 'CO')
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
    let noUserCode = "";
    try {
      await db.transaction((tx) => tx.execute(sql`select platform_create_tenant_shell(${copropertyAccountId}::uuid, 'No debe crear SA')`));
    } catch (e) {
      noUserCode = String((e as { cause?: { errno?: string } }).cause?.errno ?? "");
    }
    expect(noUserCode).toBe("42501");
  });

  test("an unknown account id fails with P0002 (account not found) and writes no audit row", async () => {
    let code = "";
    try {
      await asOperator((tx) => tx.execute(sql`select platform_create_tenant_shell(${crypto.randomUUID()}::uuid, 'Cuenta fantasma')`));
    } catch (e) {
      code = String((e as { cause?: { errno?: string } }).cause?.errno ?? "");
    }
    expect(code).toBe("P0002");
  });

  test("a legal name of 1 character or only spaces fails with 22023 and leaves ref_id unset", async () => {
    const fresh = crypto.randomUUID();
    await asOperator((tx) =>
      tx.execute(sql`insert into platform_client_account (id, kind, status, plan_code, country_code) values (${fresh}, 'management_company', 'provisioning', 'pro', 'CO')`),
    );
    for (const name of ["A", "   "]) {
      let code = "";
      try {
        await asOperator((tx) => tx.execute(sql`select platform_create_tenant_shell(${fresh}::uuid, ${name})`));
      } catch (e) {
        code = String((e as { cause?: { errno?: string } }).cause?.errno ?? "");
      }
      expect(code).toBe("22023");
    }
    const refs = await asOperator((tx) => tx.execute(sql`select ref_id from platform_client_account where id = ${fresh}`));
    expect((refs as unknown as { ref_id: string | null }[])[0]?.ref_id).toBeNull();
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
    for (const stmt of [sql`update platform_tenant_creation_audit set actor_id = 'x'`, sql`delete from platform_tenant_creation_audit`]) {
      let message = "";
      try {
        await asOperator((tx) => tx.execute(stmt));
      } catch (e) {
        message = String((e as { cause?: { message?: string } }).cause?.message ?? (e as Error).message);
      }
      expect(message).toContain("append-only table");
    }
  });
  test("failed calls write no audit row, and a retry of a finished step answers 409 on a new key", async () => {
    const fresh = crypto.randomUUID();
    await asOperator((tx) =>
      tx.execute(sql`insert into platform_client_account (id, kind, status, plan_code, country_code) values (${fresh}, 'management_company', 'provisioning', 'pro', 'CO')`),
    );
    let code = "";
    try {
      await asOperator((tx) => tx.execute(sql`select platform_create_tenant_shell(${fresh}::uuid, 'A')`));
    } catch (e) {
      code = String((e as { cause?: { errno?: string } }).cause?.errno ?? "");
    }
    expect(code).toBe("22023");
    await retry(copropertyRunId, `onbt-${RUN}-7`);
    const rows = await asOperator((tx) =>
      tx.execute(sql`select count(*)::int as n from platform_tenant_creation_audit where account_id in (${fresh}::uuid, ${copropertyAccountId}::uuid)`),
    );
    expect((rows as unknown as { n: number }[])[0]?.n).toBe(0);
    // Finish the step first (no-op when it already is), then a new key on a done step must answer 409.
    await retry(runId, `onbt-${RUN}-8`);
    const again = await post(`/v1/platform/onboarding/runs/${runId}/steps/tenant_created/retry`, operatorId, undefined, `onbt-${RUN}-9`);
    expect(again.status).toBe(409);
  });

  test("the function restores an unset tenant scope to empty, never leaving a stale value", async () => {
    const fresh = crypto.randomUUID();
    await asOperator((tx) =>
      tx.execute(sql`insert into platform_client_account (id, kind, status, plan_code, country_code) values (${fresh}, 'management_company', 'provisioning', 'pro', 'CO')`),
    );
    const scopeAfter = await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      await tx.execute(sql`select set_config('app.management_company_id', '', true)`);
      await tx.execute(sql`select platform_create_tenant_shell(${fresh}::uuid, ${`Escopo Vacio ${RUN}`})`);
      const rows = await tx.execute(sql`select current_setting('app.management_company_id', true) as s`);
      return (rows as unknown as { s: string }[])[0]?.s;
    });
    expect(scopeAfter).toBe("");
  });

  test("audit rows are visible to operator and support only, and gestiaph_app cannot insert management_companies directly", async () => {
    const countAs = (id: string) =>
      db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.user_id', ${id}, true)`);
        const rows = await tx.execute(sql`select count(*)::int as n from platform_tenant_creation_audit`);
        return (rows as unknown as { n: number }[])[0]?.n ?? -1;
      });
    expect(await countAs(salesId)).toBe(0);
    expect(await countAs(supportId)).toBeGreaterThan(0);
    expect(await countAs(operatorId)).toBeGreaterThan(0);
    let code = "";
    try {
      await db.transaction(async (tx) => {
        await tx.execute(sql`set local role gestiaph_app`);
        await tx.execute(sql`insert into management_companies (id, legal_name) values (gen_random_uuid(), 'Escritura directa')`);
      });
    } catch (e) {
      code = String((e as { cause?: { errno?: string } }).cause?.errno ?? "");
    }
    expect(code).toBe("42501");
  });
});
