// ONB-1 `tenant_created` against Postgres: shell creation through the SECURITY DEFINER function, idempotence, audit,
// role gate, scope restore and cross-tenant isolation. Gated on TEST_DATABASE_URL.
// Every test builds its own fixtures (fixture()), so each one runs alone (`bun test -t <name>`) and in any order.
import { beforeAll, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { platformRoleGrants, user } from "../../db/schema.ts";
import { TENANT_SHELL_ERRORS } from "./onboarding.ts";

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
  const errnoOf = (e: unknown) => String((e as { cause?: { errno?: string } }).cause?.errno ?? "");
  const messageOf = (e: unknown) => String((e as { cause?: { message?: string } }).cause?.message ?? (e as Error).message);

  /** A fresh lead (optional), a provisioning account linked to it, and a run for that account. */
  async function fixture(opts: { kind?: "management_company" | "coproperty"; lead?: boolean; companyName?: string } = {}) {
    const id = crypto.randomUUID().slice(0, 8);
    const accountId = crypto.randomUUID();
    const leadId = opts.lead === false ? null : crypto.randomUUID();
    const companyName = opts.companyName ?? `Administradora ONB ${id}`;
    await asOperator(async (tx) => {
      if (leadId) {
        await tx.execute(sql`
          insert into platform_lead (id, company_name, contact_name, contact_email, source, stage, owner_id, country_code)
          values (${leadId}, ${companyName}, 'Marta Díaz', ${`m.${id}@prueba.test`}, 'event', 'won', ${operatorId}, 'CO')
        `);
      }
      await tx.execute(sql`
        insert into platform_client_account (id, kind, status, plan_code, country_code, won_lead_id)
        values (${accountId}, ${opts.kind ?? "management_company"}, 'provisioning', 'pro', 'CO',
          ${(opts.kind ?? "management_company") === "management_company" ? leadId : null}::uuid)
      `);
      if (leadId) {
        await tx.execute(sql`
          insert into platform_outbox_event (topic, payload, actor_id)
          values ('platform.lead.won', jsonb_build_object('lead_id', ${leadId}::text, 'account_id', ${accountId}::text), ${operatorId})
        `);
      }
    });
    const res = await post("/v1/platform/onboarding/runs", operatorId, { account_id: accountId }, `onbt-${id}-run`);
    expect(res.status).toBe(201);
    const runId = ((await res.json()) as { run: { id: string } }).run.id;
    return { id, accountId, leadId, companyName, runId };
  }
  const retry = async (runId: string, key: string) => {
    const res = await post(`/v1/platform/onboarding/runs/${runId}/steps/tenant_created/retry`, operatorId, undefined, key);
    return (await res.json()) as { step: { status: string; last_error_code: string | null }; replayed: boolean };
  };
  /** Creates the shell directly through the function (operator) and returns its id. */
  const createShell = async (accountId: string, name: string) => {
    const rows = await asOperator((tx) => tx.execute(sql`select platform_create_tenant_shell(${accountId}::uuid, ${name}) as id`));
    const row = (rows as unknown as { id: string }[])[0];
    if (!row) throw new Error("platform_create_tenant_shell returned no row");
    return row.id;
  };
  const refIdOf = async (accountId: string) => {
    const rows = await asOperator((tx) => tx.execute(sql`select ref_id from platform_client_account where id = ${accountId}`));
    return (rows as unknown as { ref_id: string | null }[])[0]?.ref_id ?? null;
  };
  async function freshAccount(kind: "management_company" | "coproperty" = "management_company"): Promise<string> {
    const id = crypto.randomUUID();
    await asOperator((tx) =>
      tx.execute(sql`insert into platform_client_account (id, kind, status, plan_code, country_code) values (${id}, ${kind}, 'provisioning', 'pro', 'CO')`),
    );
    return id;
  }

  beforeAll(async () => {
    const now = new Date();
    const mk = (id: string) => ({ id, name: "Prueba ONB", email: `${id}@test.local`, emailVerified: true, twoFactorEnabled: true, createdAt: now, updatedAt: now });
    await db.insert(user).values([mk(operatorId), mk(supportId), mk(salesId), mk(strangerId)]);
    await db.insert(platformRoleGrants).values([
      { userId: operatorId, role: "platform_operator" },
      { userId: supportId, role: "platform_support" },
      { userId: salesId, role: "platform_sales" },
    ]);
  });

  test("creates the shell with the won lead's company, links ref_id and audits the call", async () => {
    const f = await fixture();
    const body = await retry(f.runId, `onbt-${f.id}-1`);
    expect(body.step.status).toBe("done");
    const mcId = await refIdOf(f.accountId);
    expect(mcId).toMatch(/^[0-9a-f-]{36}$/);
    const audit = await asOperator((tx) =>
      tx.execute(sql`select management_company_id, actor_id from platform_tenant_creation_audit where account_id = ${f.accountId}`),
    );
    expect(audit as unknown as unknown[]).toEqual([{ management_company_id: mcId, actor_id: operatorId }]);
    await db.transaction(async (tx) => {
      await tx.execute(sql`set local role gestiaph_app`);
      await tx.execute(sql`select set_config('app.management_company_id', ${mcId}, true)`);
      const rows = await tx.execute(sql`select legal_name from management_companies where id = ${mcId}`);
      expect((rows as unknown as { legal_name: string }[])[0]?.legal_name).toBe(f.companyName);
    });
  });

  test("the function is idempotent: a second call returns the same shell and adds no audit row", async () => {
    const f = await fixture({ lead: false });
    const first = await createShell(f.accountId, "Primera SA");
    const second = await createShell(f.accountId, "Otro nombre");
    const n = await asOperator((tx) => tx.execute(sql`select count(*)::int as n from platform_tenant_creation_audit where account_id = ${f.accountId}`));
    expect(second).toBe(first);
    expect((n as unknown as { n: number }[])[0]?.n).toBe(1);
  });

  test("a done step answers 409 on a new key", async () => {
    const f = await fixture();
    await retry(f.runId, `onbt-${f.id}-1`);
    const res = await post(`/v1/platform/onboarding/runs/${f.runId}/steps/tenant_created/retry`, operatorId, undefined, `onbt-${f.id}-2`);
    expect(res.status).toBe(409);
  });

  test("cross-tenant: another tenant scope cannot see the new shell, and a null scope sees none", async () => {
    const f = await fixture({ lead: false });
    const mcId = await createShell(f.accountId, "Cruzado SA");
    const countWithScope = (scope: string | null) =>
      db.transaction(async (tx) => {
        await tx.execute(sql`set local role gestiaph_app`);
        if (scope !== null) await tx.execute(sql`select set_config('app.management_company_id', ${scope}, true)`);
        const rows = await tx.execute(sql`select id from management_companies where id = ${mcId}`);
        return (rows as unknown as unknown[]).length;
      });
    expect(await countWithScope(crypto.randomUUID())).toBe(0);
    expect(await countWithScope(null)).toBe(0);
    expect(await countWithScope(mcId)).toBe(1);
  });

  test("the function restores the caller's tenant scope", async () => {
    const f = await fixture({ lead: false });
    const prev = crypto.randomUUID();
    const after = await asOperator(async (tx) => {
      await tx.execute(sql`select set_config('app.management_company_id', ${prev}, true)`);
      await tx.execute(sql`select platform_create_tenant_shell(${f.accountId}::uuid, 'Sin lead SA')`);
      const r = await tx.execute(sql`select current_setting('app.management_company_id', true) as v`);
      return (r as unknown as { v: string }[])[0]?.v;
    });
    expect(after).toBe(prev);
  });

  test("the function restores an unset tenant scope to empty, never leaving a stale value", async () => {
    const f = await fixture({ lead: false });
    const scopeAfter = await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      await tx.execute(sql`select set_config('app.management_company_id', '', true)`);
      await tx.execute(sql`select platform_create_tenant_shell(${f.accountId}::uuid, ${`Escopo Vacio ${f.id}`})`);
      const rows = await tx.execute(sql`select current_setting('app.management_company_id', true) as s`);
      return (rows as unknown as { s: string }[])[0]?.s;
    });
    expect(scopeAfter).toBe("");
  });

  test("only platform_operator may call the function (42501), including with no user", async () => {
    const f = await fixture({ lead: false });
    for (const id of [supportId, salesId, strangerId]) {
      let code = "";
      try {
        await db.transaction(async (tx) => {
          await tx.execute(sql`select set_config('app.user_id', ${id}, true)`);
          await tx.execute(sql`select platform_create_tenant_shell(${f.accountId}::uuid, 'No debe crear SA')`);
        });
      } catch (e) {
        code = errnoOf(e);
      }
      expect(code).toBe("42501");
    }
    let noUserCode = "";
    try {
      await db.transaction((tx) => tx.execute(sql`select platform_create_tenant_shell(${f.accountId}::uuid, 'No debe crear SA')`));
    } catch (e) {
      noUserCode = errnoOf(e);
    }
    expect(noUserCode).toBe("42501");
  });

  test("a temp table cannot shadow platform_role_grant inside the definer function (pg_temp last in search_path)", async () => {
    const f = await fixture({ lead: false });
    let message = "";
    try {
      await db.transaction(async (tx) => {
        await tx.execute(sql`set local role gestiaph_app`);
        await tx.execute(sql`select set_config('app.user_id', ${supportId}, true)`);
        await tx.execute(sql`create temp table platform_role_grant (user_id text, role text)`);
        await tx.execute(sql`insert into platform_role_grant values (${supportId}, 'platform_operator')`);
        await tx.execute(sql`select platform_create_tenant_shell(${f.accountId}::uuid, 'Sombra temporal')`);
      });
    } catch (e) {
      message = messageOf(e);
    }
    // If the shadow were honored, the operator check would pass and the call would fail later with 22023.
    expect(message).toContain("platform_operator role required");
  });

  test("only management_company accounts get a shell: a coproperty account fails with account_kind_unsupported", async () => {
    const f = await fixture({ kind: "coproperty" });
    const body = await retry(f.runId, `onbt-${f.id}-3`);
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
      message = messageOf(e);
    }
    expect(message).toContain("append-only table");
  });

  test("an account without a won lead fails with lead_not_found and keeps ref_id unset", async () => {
    const f = await fixture({ lead: false });
    const body = await retry(f.runId, `onbt-${f.id}-4`);
    expect(body.step.last_error_code).toBe("lead_not_found");
    expect(await refIdOf(f.accountId)).toBeNull();
  });

  test("a legal name of 1 character or only spaces fails with 22023 and leaves ref_id unset", async () => {
    const f = await fixture({ lead: false });
    for (const name of ["A", "   "]) {
      let code = "";
      try {
        await asOperator((tx) => tx.execute(sql`select platform_create_tenant_shell(${f.accountId}::uuid, ${name})`));
      } catch (e) {
        code = errnoOf(e);
      }
      expect(code).toBe("22023");
    }
    expect(await refIdOf(f.accountId)).toBeNull();
  });

  test("an unknown account id fails with P0002 (account not found)", async () => {
    let code = "";
    try {
      await asOperator((tx) => tx.execute(sql`select platform_create_tenant_shell(${crypto.randomUUID()}::uuid, 'Cuenta fantasma')`));
    } catch (e) {
      code = errnoOf(e);
    }
    expect(code).toBe("P0002");
  });

  test("failed calls write no audit row, and a finished step answers 409 on a new key", async () => {
    const f = await fixture();
    const bad = await fixture({ lead: false });
    let code = "";
    try {
      await asOperator((tx) => tx.execute(sql`select platform_create_tenant_shell(${bad.accountId}::uuid, 'A')`));
    } catch (e) {
      code = errnoOf(e);
    }
    expect(code).toBe("22023");
    const rows = await asOperator((tx) =>
      tx.execute(sql`select count(*)::int as n from platform_tenant_creation_audit where account_id = ${bad.accountId}`),
    );
    expect((rows as unknown as { n: number }[])[0]?.n).toBe(0);
    await retry(f.runId, `onbt-${f.id}-7`);
    const again = await post(`/v1/platform/onboarding/runs/${f.runId}/steps/tenant_created/retry`, operatorId, undefined, `onbt-${f.id}-8`);
    expect(again.status).toBe(409);
  });

  test("audit rows are visible to operator and support only, and gestiaph_app cannot insert management_companies directly", async () => {
    const f = await fixture({ lead: false });
    await createShell(f.accountId, "Visible SA");
    const countAs = (id: string) =>
      db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.user_id', ${id}, true)`);
        const rows = await tx.execute(sql`select count(*)::int as n from platform_tenant_creation_audit where account_id = ${f.accountId}`);
        return (rows as unknown as { n: number }[])[0]?.n ?? -1;
      });
    expect(await countAs(salesId)).toBe(0);
    expect(await countAs(supportId)).toBe(1);
    expect(await countAs(operatorId)).toBe(1);
    let code = "";
    try {
      await db.transaction(async (tx) => {
        await tx.execute(sql`set local role gestiaph_app`);
        await tx.execute(sql`insert into management_companies (id, legal_name) values (gen_random_uuid(), 'Escritura directa')`);
      });
    } catch (e) {
      code = errnoOf(e);
    }
    expect(code).toBe("42501");
  });

  test("the audit table is append-only", async () => {
    for (const stmt of [sql`update platform_tenant_creation_audit set actor_id = 'x'`, sql`delete from platform_tenant_creation_audit`]) {
      let message = "";
      try {
        await asOperator((tx) => tx.execute(stmt));
      } catch (e) {
        message = messageOf(e);
      }
      expect(message).toContain("append-only table");
    }
  });

  test("the legal name is rejected when it holds a bidi or zero-width mark, and the step fails without aborting the run", async () => {
    const f = await fixture({ companyName: `Admin\u200BONB ${crypto.randomUUID().slice(0, 8)}` });
    const body = await retry(f.runId, `onbt-${f.id}-bidi`);
    expect(body.step.status).toBe("failed");
    expect(body.step.last_error_code).toBe("legal_name_invalid");
    expect(await refIdOf(f.accountId)).toBeNull();
  });

  test("#573: a SQL raise inside the function is a failed step (not a 500): attempts and last_error_code persist, run stays running", async () => {
    const f = await fixture({ companyName: `Paso\u2060 ${crypto.randomUUID().slice(0, 8)}` });
    const first = await post(`/v1/platform/onboarding/runs/${f.runId}/steps/tenant_created/retry`, operatorId, undefined, `onbt-${f.id}-sp1`);
    expect(first.status).toBe(200);
    const firstBody = (await first.json()) as { step: { status: string; attempts: number; last_error_code: string | null } };
    expect(firstBody.step.status).toBe("failed");
    expect(firstBody.step.attempts).toBe(1);
    expect(firstBody.step.last_error_code).toBe("legal_name_invalid");

    // RN-4: the run is still in course and the account stays in provisioning; a new key retries and increments attempts.
    const run = await app.handle(new Request(`http://localhost/v1/platform/onboarding/runs/${f.runId}`, { headers: { "x-dev-user-id": operatorId } }));
    expect(run.status).toBe(200);
    const runBody = (await run.json()) as { run: { status: string } };
    expect(runBody.run.status).toBe("running");
    const accountStatus = await asOperator((tx) => tx.execute(sql`select status from platform_client_account where id = ${f.accountId}`));
    expect((accountStatus as unknown as { status: string }[])[0]?.status).toBe("provisioning");

    const second = await post(`/v1/platform/onboarding/runs/${f.runId}/steps/tenant_created/retry`, operatorId, undefined, `onbt-${f.id}-sp2`);
    expect(second.status).toBe(200);
    const secondBody = (await second.json()) as { step: { status: string; attempts: number; last_error_code: string | null } };
    expect(secondBody.step.status).toBe("failed");
    expect(secondBody.step.attempts).toBe(2);
    expect(secondBody.step.last_error_code).toBe("legal_name_invalid");
    // The persisted row agrees with what the endpoint returned.
    const persistedRows = await asOperator((tx) =>
      tx.execute(sql`select status, attempts, last_error_code from platform_onboarding_step where run_id = ${f.runId} and step_code = 'tenant_created'`),
    );
    const persisted = persistedRows as unknown as { status: string; attempts: number; last_error_code: string | null }[];
    expect(persisted).toEqual([{ status: "failed", attempts: 2, last_error_code: "legal_name_invalid" }]);
    expect(await refIdOf(f.accountId)).toBeNull();
  });

  test("the legal name source is the relational link: an outbox event without won_lead_id is not used (lead_not_found)", async () => {
    const f = await fixture({ lead: false });
    const lead = crypto.randomUUID();
    await asOperator(async (tx) => {
      await tx.execute(sql`
        insert into platform_lead (id, company_name, contact_name, contact_email, source, stage, owner_id, country_code)
        values (${lead}, ${`Fuente Payload ${f.id}`}, 'Marta Díaz', ${`p.${f.id}@prueba.test`}, 'event', 'won', ${operatorId}, 'CO')
      `);
      await tx.execute(sql`
        insert into platform_outbox_event (topic, payload, actor_id)
        values ('platform.lead.won', jsonb_build_object('lead_id', ${lead}::text, 'account_id', ${f.accountId}::text), ${operatorId})
      `);
    });
    const body = await retry(f.runId, `onbt-${f.id}-payload`);
    expect(body.step.last_error_code).toBe("lead_not_found");
  });

  test("the function rejects C0/C1 controls and collapses edge whitespace of any code point (direct call)", async () => {
    const fresh = await freshAccount();
    for (const bad of ["Admin\u0007X", "Admin\u0085X", "Admin\u0080X", "Admin\u009FX"]) {
      let code = "";
      try {
        await asOperator((tx) => tx.execute(sql`select platform_create_tenant_shell(${fresh}::uuid, ${bad})`));
      } catch (e) {
        code = errnoOf(e);
      }
      expect(code).toBe("22023");
    }
    expect(await refIdOf(fresh)).toBeNull();
    // Positive: NBSP, U+3000, U+1680, tab and CR/LF on the edges, and runs inside, are normalized to one ASCII space.
    const mcId = await createShell(fresh, "\u3000\u00A0\u1680 Acme\t\u00A0 Ltda\r\n\u2003");
    await db.transaction(async (tx) => {
      await tx.execute(sql`set local role gestiaph_app`);
      await tx.execute(sql`select set_config('app.management_company_id', ${mcId}, true)`);
      const rows = await tx.execute(sql`select legal_name from management_companies where id = ${mcId}`);
      expect((rows as unknown as { legal_name: string }[])[0]?.legal_name).toBe("Acme Ltda");
    });
  });

  test("no shell and no audit row are written when a legal name is refused", async () => {
    const fresh = await freshAccount();
    let code = "";
    try {
      await asOperator((tx) => tx.execute(sql`select platform_create_tenant_shell(${fresh}::uuid, ${"Acme\u200BLtda"})`));
    } catch (e) {
      code = errnoOf(e);
    }
    expect(code).toBe("22023");
    const audit = await asOperator((tx) =>
      tx.execute(sql`select count(*)::int as n from platform_tenant_creation_audit where account_id = ${fresh}`),
    );
    expect((audit as unknown as { n: number }[])[0]?.n).toBe(0);
  });

  // Independent SAMPLE, not copied from the migration's regex: C0/C1 controls, bidi and zero-width marks, the invisible
  // fillers (U+115F, U+1160, U+3164, U+FFA0) and the tag block. It is not the full Cc/Cf categories (CISO P2-1, accepted).
  const REFUSED_CODE_POINTS: number[] = [
    0x0001, 0x001f, 0x007f, 0x0080, 0x009f, // C0 and C1 controls (sample ends)
    0x00ad, 0x034f, 0x061c, 0x115f, 0x1160, 0x180e,
    0x200b, 0x200c, 0x200d, 0x200e, 0x200f,
    0x202a, 0x202b, 0x202c, 0x202d, 0x202e,
    0x2028, 0x2029,
    0x2060, 0x2061, 0x2062, 0x2063, 0x2064, 0x2066, 0x2067, 0x2068, 0x2069,
    0x3164, 0xfeff, 0xffa0,
    0xe0001, 0xe0041, 0xe007f,
  ];

  test("every code point in the independent refused list is rejected with 22023 (CISO condition 2, P1-1)", async () => {
    const accountId = await freshAccount();
    const failures: string[] = [];
    for (const cp of REFUSED_CODE_POINTS) {
      let code = "";
      try {
        await asOperator((tx) => tx.execute(sql`select platform_create_tenant_shell(${accountId}::uuid, ${`Admin${String.fromCodePoint(cp)}X`})`));
      } catch (e) {
        code = errnoOf(e);
      }
      if (code !== "22023") failures.push(`U+${cp.toString(16).toUpperCase().padStart(4, "0")}=${code || "ok"}`);
    }
    expect(failures).toEqual([]);
    expect(await refIdOf(accountId)).toBeNull();
  });

  test("won_lead_id: a coproperty account cannot carry a won lead (CHECK), and gestiaph_app can read it", async () => {
    const accountId = await freshAccount("coproperty");
    const id = crypto.randomUUID().slice(0, 8);
    const lead = crypto.randomUUID();
    await asOperator((tx) =>
      tx.execute(sql`insert into platform_lead (id, company_name, contact_name, contact_email, source, stage, owner_id, country_code)
        values (${lead}, ${`Copro ${id}`}, 'Marta Díaz', ${`c.${id}@prueba.test`}, 'event', 'won', ${operatorId}, 'CO')`),
    );
    let message = "";
    try {
      await asOperator((tx) => tx.execute(sql`update platform_client_account set won_lead_id = ${lead}::uuid where id = ${accountId}`));
    } catch (e) {
      message = String((e as { cause?: { message?: string } }).cause?.message ?? (e as Error).message);
    }
    expect(message).toContain("platform_client_account_won_lead_kind_check");
    const readable = await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      await tx.execute(sql`set local role gestiaph_app`);
      const rows = await tx.execute(sql`select won_lead_id from platform_client_account where id = ${accountId}`);
      return (rows as unknown as unknown[]).length;
    });
    expect(readable).toBe(1);
  });
  test("backfill: the migration's own statement sets won_lead_id from the latest valid won event (P1-1)", async () => {
    const migration = await Bun.file(new URL("../../../db/migrations/0104_platform_tenant_shell_hardening.sql", import.meta.url)).text();
    const marker = "AND a.won_lead_id IS NULL;";
    const start = migration.indexOf("WITH raw AS (");
    const end = migration.indexOf(marker, start);
    expect(start).toBeGreaterThan(0);
    expect(end).toBeGreaterThan(start);
    const backfill = migration.slice(start, end + marker.length);

    const accountId = await freshAccount();
    const olderLead = crypto.randomUUID();
    const newerLead = crypto.randomUUID();
    const orphanAccount = await freshAccount();
    const copropertyAccount = await freshAccount("coproperty");
    const id = crypto.randomUUID().slice(0, 8);
    await asOperator(async (tx) => {
      for (const lead of [olderLead, newerLead]) {
        await tx.execute(sql`insert into platform_lead (id, company_name, contact_name, contact_email, source, stage, owner_id, country_code)
          values (${lead}, ${`Backfill ${id}`}, 'Marta Díaz', ${`b.${lead}@prueba.test`}, 'event', 'won', ${operatorId}, 'CO')`);
      }
    });
    // Three events in order: an older valid one, a malformed account key, then the newer valid one.
    await asOperator((tx) => tx.execute(sql`insert into platform_outbox_event (topic, payload, actor_id)
      values ('platform.lead.won', jsonb_build_object('lead_id', ${olderLead}::text, 'account_id', ${accountId}::text), ${operatorId})`));
    await asOperator((tx) => tx.execute(sql`insert into platform_outbox_event (topic, payload, actor_id)
      values ('platform.lead.won', jsonb_build_object('lead_id', ${olderLead}::text, 'account_id', 'not-a-uuid'), ${operatorId})`));
    await asOperator((tx) => tx.execute(sql`insert into platform_outbox_event (topic, payload, actor_id)
      values ('platform.lead.won', jsonb_build_object('lead_id', ${newerLead}::text, 'account_id', ${accountId}::text), ${operatorId})`));
    // A lead that does not exist is skipped by the join, so the account stays unlinked.
    await asOperator((tx) => tx.execute(sql`insert into platform_outbox_event (topic, payload, actor_id)
      values ('platform.lead.won', jsonb_build_object('lead_id', ${crypto.randomUUID()}::text, 'account_id', ${orphanAccount}::text), ${operatorId})`));
    // A coproperty account is never linked by the backfill (kind guard): its won event picks olderLead, still unlinked.
    await asOperator((tx) => tx.execute(sql`insert into platform_outbox_event (topic, payload, actor_id)
      values ('platform.lead.won', jsonb_build_object('lead_id', ${olderLead}::text, 'account_id', ${copropertyAccount}::text), ${operatorId})`));

    await asOperator((tx) => tx.execute(sql.raw(backfill)));

    const rows = await asOperator((tx) =>
      tx.execute(sql`select id, won_lead_id from platform_client_account where id in (${accountId}, ${orphanAccount}, ${copropertyAccount})`),
    );
    const byId = new Map((rows as unknown as { id: string; won_lead_id: string | null }[]).map((r) => [r.id, r.won_lead_id]));
    expect(byId.get(accountId)).toBe(newerLead);
    expect(byId.get(orphanAccount)).toBeNull();
    expect(byId.get(copropertyAccount)).toBeNull();
  });

  test("handleWinLead writes won_lead_id, and tenant_created reads it from the real flow (P1-2)", async () => {
    const id = crypto.randomUUID().slice(0, 8);
    const leadId = crypto.randomUUID();
    const companyName = `Flujo Won ${id}`;
    await asOperator((tx) =>
      tx.execute(sql`insert into platform_lead (id, company_name, contact_name, contact_email, source, stage, owner_id, country_code)
        values (${leadId}, ${companyName}, 'Marta Díaz', ${`w.${id}@prueba.test`}, 'event', 'proposal', ${operatorId}, 'CO')`),
    );
    const won = await post(`/v1/platform/sales/leads/${leadId}/won`, salesId, { plan_code: "pro" });
    expect(won.status).toBe(201);
    const accountId = ((await won.json()) as { account: { id: string } }).account.id;
    const linked = await asOperator((tx) => tx.execute(sql`select won_lead_id from platform_client_account where id = ${accountId}`));
    expect((linked as unknown as { won_lead_id: string }[])[0]?.won_lead_id).toBe(leadId);

    const run = await post("/v1/platform/onboarding/runs", operatorId, { account_id: accountId }, `onbt-${id}-flow-run`);
    expect(run.status).toBe(201);
    const runId = ((await run.json()) as { run: { id: string } }).run.id;
    const body = await retry(runId, `onbt-${id}-flow-step`);
    expect(body.step.status).toBe("done");
    const mcId = await refIdOf(accountId);
    expect(mcId).toMatch(/^[0-9a-f-]{36}$/);
    await db.transaction(async (tx) => {
      await tx.execute(sql`set local role gestiaph_app`);
      await tx.execute(sql`select set_config('app.management_company_id', ${mcId}, true)`);
      const names = await tx.execute(sql`select legal_name from management_companies where id = ${mcId}`);
      expect((names as unknown as { legal_name: string }[])[0]?.legal_name).toBe(companyName);
    });
  });

  test("a coproperty account passed straight to the function raises GP001, not 22023 (P2-2)", async () => {
    const accountId = await freshAccount("coproperty");
    let code = "";
    try {
      await asOperator((tx) => tx.execute(sql`select platform_create_tenant_shell(${accountId}::uuid, ${"Acme Ltda"})`));
    } catch (e) {
      code = errnoOf(e);
    }
    expect(code).toBe("GP001");
  });

  test("the SQLSTATE map is pinned: 42501, P0002 and 22023 map to their step codes (P1-3)", async () => {
    // Runtime paths: 42501 and 22023 are raised by the function (tests above). A role that could read the account and
    // lead but lacks operator is not available in the seed, so the step-level 42501 mapping is pinned here instead.
    expect(TENANT_SHELL_ERRORS).toEqual({ "42501": "platform_role_required", P0002: "account_not_found", "22023": "legal_name_invalid", GP001: "account_kind_unsupported" });
  });
});
