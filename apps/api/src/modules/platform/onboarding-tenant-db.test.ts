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
    const badNames = ["Admin\u0007X", ...Array.from({ length: 32 }, (_, i) => `Admin${String.fromCodePoint(0x80 + i)}X`)];
    for (const bad of badNames) {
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

  test("every Unicode space is collapsed to one ASCII space in the legal name (locale-independent)", async () => {
    const spaces = [0x20, 0xa0, 0x1680, ...Array.from({ length: 11 }, (_, i) => 0x2000 + i), 0x202f, 0x205f, 0x3000];
    for (const cp of spaces) {
      const sp = String.fromCodePoint(cp);
      const accountId = await freshAccount();
      const mcId = await createShell(accountId, `${sp}Acme${sp}${sp}Ltda${sp}`);
      const rows = await db.transaction(async (tx) => {
        await tx.execute(sql`set local role gestiaph_app`);
        await tx.execute(sql`select set_config('app.management_company_id', ${mcId}, true)`);
        return tx.execute(sql`select legal_name from management_companies where id = ${mcId}`);
      });
      expect((rows as unknown as { legal_name: string }[])[0]?.legal_name).toBe("Acme Ltda");
    }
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

  // Independent derivation (#677, CISO P1-1/P2-1), NOT copied from the migration regex: every code point whose
  // general category in the runtime's Unicode database is Cf or Cc (via \p{Cf}/\p{Cc} property escapes — a
  // different implementation's table than the migration's hand-written ranges, so a code point missed by both
  // hand lists cannot pass silently), minus Cc whitespace U+0009-U+000D (normalized to a space, not refused)
  // and U+0000 (cannot occur in a Postgres text value), plus the non-Cf/Cc code points that render invisible
  // or blank and can disguise a name: U+2028/U+2029 separators, the Hangul fillers, U+034F and the variation
  // selectors (Mn). If a future Unicode version adds a Cf/Cc code point, this test fails until the migration
  // is widened in the same change — that is the point.
  const REFUSED_CODE_POINTS: number[] = [];
  const CF_OR_CC = /[\p{Cc}\p{Cf}]/u;
  let cp = 1;
  while (cp !== 0x110000) {
    if (cp !== 0x09 && cp !== 0x0a && cp !== 0x0b && cp !== 0x0c && cp !== 0x0d && CF_OR_CC.test(String.fromCodePoint(cp))) REFUSED_CODE_POINTS.push(cp);
    cp++;
  }
  for (const cp of [0x034f, 0x115f, 0x1160, 0x2028, 0x2029, 0x3164, 0xffa0]) REFUSED_CODE_POINTS.push(cp);
  for (let cp = 0xfe00; cp !== 0xfe10; cp++) REFUSED_CODE_POINTS.push(cp);
  for (let cp = 0xe0100; cp !== 0xe01f0; cp++) REFUSED_CODE_POINTS.push(cp);

  test("every Cf/Cc code point (derived independently) plus invisible extras is rejected with 22023 (#677)", async () => {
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
  test("backfill: the migration's own statement sets won_lead_id from the latest valid won event (P1-1, #679)", async () => {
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
    const prelinkedAccount = await freshAccount();
    const preLead = crypto.randomUUID();
    const otherLead = crypto.randomUUID();
    const proposalAccount = await freshAccount();
    const proposalLead = crypto.randomUUID();
    const malformedLeadAccount = await freshAccount();
    const wrongTopicAccount = await freshAccount();
    const missingLeadAccount = await freshAccount();
    const nonStringLeadAccount = await freshAccount();
    const upperAccount = await freshAccount();
    const upperLead = crypto.randomUUID();
    const id = crypto.randomUUID().slice(0, 8);
    await asOperator(async (tx) => {
      for (const lead of [olderLead, newerLead, preLead, otherLead, upperLead]) {
        await tx.execute(sql`insert into platform_lead (id, company_name, contact_name, contact_email, source, stage, owner_id, country_code)
          values (${lead}, ${`Backfill ${id}`}, 'Marta Díaz', ${`b.${lead}@prueba.test`}, 'event', 'won', ${operatorId}, 'CO')`);
      }
      await tx.execute(sql`insert into platform_lead (id, company_name, contact_name, contact_email, source, stage, owner_id, country_code)
        values (${proposalLead}, ${`Backfill ${id}`}, 'Marta Díaz', ${`b.${proposalLead}@prueba.test`}, 'event', 'proposal', ${operatorId}, 'CO')`);
      // An account already linked (e.g. by handleWinLead or a previous backfill run) must not be rewritten.
      await tx.execute(sql`update platform_client_account set won_lead_id = ${preLead}::uuid where id = ${prelinkedAccount}`);
    });
    // Three events in order: an older valid one, a malformed account key, then the newer valid one.
    const won = (leadKey: string, accountKey: string, topic = "platform.lead.won") =>
      asOperator((tx) => tx.execute(sql`insert into platform_outbox_event (topic, payload, actor_id)
        values (${topic}, jsonb_build_object('lead_id', ${leadKey}::text, 'account_id', ${accountKey}::text), ${operatorId})`));
    await won(olderLead, accountId);
    await won(olderLead, "not-a-uuid");
    await won(newerLead, accountId);
    // A lead that does not exist is skipped by the join, so the account stays unlinked.
    await won(crypto.randomUUID(), orphanAccount);
    // A coproperty account is never linked by the backfill (kind guard): its won event picks olderLead, still unlinked.
    await won(olderLead, copropertyAccount);
    // Pre-linked account: its won event points at another lead, but the IS NULL guard keeps the existing link.
    await won(otherLead, prelinkedAccount);
    // Lead exists but was never won (stage guard in the join).
    await won(proposalLead, proposalAccount);
    // Malformed lead key: the regex in CASE skips the row instead of failing the cast.
    await won("not-a-uuid", malformedLeadAccount);
    // Only platform.lead.won events count.
    await won(newerLead, wrongTopicAccount, "platform.lead.lost");
    // Malformed payload shapes beyond non-UUID strings: keys missing entirely, and a non-string (numeric) lead_id.
    // Both must be skipped by the regex/CASE (or the join), never fail the cast and abort the migration.
    await asOperator(async (tx) => {
      await tx.execute(sql`insert into platform_outbox_event (topic, payload, actor_id)
        values ('platform.lead.won', jsonb_build_object('account_id', ${missingLeadAccount}::text), ${operatorId})`);
      await tx.execute(sql`insert into platform_outbox_event (topic, payload, actor_id)
        values ('platform.lead.won', jsonb_build_object('lead_id', 42, 'account_id', ${nonStringLeadAccount}::text), ${operatorId})`);
    });
    // Uppercase UUIDs in the payload are valid: the regex is case-insensitive (~*) and the cast normalizes them.
    await won(upperLead.toUpperCase(), upperAccount.toUpperCase());

    type AccountRow = { id: string; kind: string; status: string; plan_code: string; country_code: string; ref_id: string | null; won_lead_id: string | null };
    const accountsOf = async () => {
      const rows = await asOperator((tx) =>
        tx.execute(sql`select id, kind, status, plan_code, country_code, ref_id, won_lead_id from platform_client_account
          where id in (${accountId}, ${orphanAccount}, ${copropertyAccount}, ${prelinkedAccount}, ${proposalAccount}, ${malformedLeadAccount}, ${wrongTopicAccount}, ${missingLeadAccount}, ${nonStringLeadAccount}, ${upperAccount})`),
      );
      return new Map((rows as unknown as AccountRow[]).map((r) => [r.id, r]));
    };
    const before = await accountsOf();

    await asOperator((tx) => tx.execute(sql.raw(backfill)));
    const after = await accountsOf();
    // Second run: idempotent, and the pre-linked account is still not rewritten.
    await asOperator((tx) => tx.execute(sql.raw(backfill)));
    const rerun = await accountsOf();

    const picked = new Map([...after].map(([k, r]) => [k, r.won_lead_id]));
    expect(picked.get(accountId)).toBe(newerLead);
    // Accounts with no valid won event stay unlinked (won_lead_id NULL): tenant_created then reports lead_not_found.
    expect(picked.get(orphanAccount)).toBeNull();
    expect(picked.get(copropertyAccount)).toBeNull();
    expect(picked.get(proposalAccount)).toBeNull();
    expect(picked.get(malformedLeadAccount)).toBeNull();
    expect(picked.get(wrongTopicAccount)).toBeNull();
    expect(picked.get(missingLeadAccount)).toBeNull();
    expect(picked.get(nonStringLeadAccount)).toBeNull();
    expect(picked.get(upperAccount)).toBe(upperLead);
    expect(picked.get(prelinkedAccount)).toBe(preLead);
    expect(rerun).toEqual(after);
    // Existing data untouched: only won_lead_id may change, and only where it was NULL.
    for (const [account, row] of after) {
      const prev = before.get(account);
      if (!prev) throw new Error("account vanished during backfill");
      expect({ kind: row.kind, status: row.status, plan_code: row.plan_code, country_code: row.country_code, ref_id: row.ref_id })
        .toEqual({ kind: prev.kind, status: prev.status, plan_code: prev.plan_code, country_code: prev.country_code, ref_id: prev.ref_id });
      if (prev.won_lead_id !== null) expect(row.won_lead_id).toBe(prev.won_lead_id);
    }
  });

  test("backfill: as the migrator (no app.user_id) the wrapped statement touches rows under FORCE RLS (#679)", async () => {
    const migration = await Bun.file(new URL("../../../db/migrations/0104_platform_tenant_shell_hardening.sql", import.meta.url)).text();
    const marker = "AND a.won_lead_id IS NULL;";
    const disableAt = migration.indexOf('ALTER TABLE "platform_client_account" DISABLE ROW LEVEL SECURITY;');
    const withAt = migration.indexOf("WITH raw AS (");
    const enableAt = migration.indexOf('ALTER TABLE "platform_client_account" ENABLE ROW LEVEL SECURITY;', withAt);
    expect(disableAt).toBeGreaterThan(0);
    expect(withAt).toBeGreaterThan(disableAt);
    expect(enableAt).toBeGreaterThan(withAt);
    const backfill = migration.slice(withAt, migration.indexOf(marker, withAt) + marker.length);
    const tables = ["platform_outbox_event", "platform_lead", "platform_client_account"] as const;
    for (const t of tables) {
      expect(migration).toContain(`ALTER TABLE "${t}" DISABLE ROW LEVEL SECURITY;`);
      expect(migration).toContain(`ALTER TABLE "${t}" ENABLE ROW LEVEL SECURITY;`);
    }

    const accountId = await freshAccount();
    const lead = crypto.randomUUID();
    const id = crypto.randomUUID().slice(0, 8);
    await asOperator(async (tx) => {
      await tx.execute(sql`insert into platform_lead (id, company_name, contact_name, contact_email, source, stage, owner_id, country_code)
        values (${lead}, ${`Migrator ${id}`}, 'Marta Díaz', ${`mig.${id}@prueba.test`}, 'event', 'won', ${operatorId}, 'CO')`);
      await tx.execute(sql`insert into platform_outbox_event (topic, payload, actor_id)
        values ('platform.lead.won', jsonb_build_object('lead_id', ${lead}::text, 'account_id', ${accountId}::text), ${operatorId})`);
    });

    // Migrator conditions: table-owner session, no app.user_id. Without the DISABLE wrapper the FORCE RLS
    // policies filter every row out and the UPDATE touches 0 rows (the original 0104 bug).
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', '', true)`);
      for (const t of tables) await tx.execute(sql.raw(`ALTER TABLE "${t}" DISABLE ROW LEVEL SECURITY`));
      try {
        await tx.execute(sql.raw(backfill));
      } finally {
        for (const t of tables) await tx.execute(sql.raw(`ALTER TABLE "${t}" ENABLE ROW LEVEL SECURITY`));
      }
    });

    const rows = await asOperator((tx) => tx.execute(sql`select won_lead_id from platform_client_account where id = ${accountId}`));
    expect((rows as unknown as { won_lead_id: string | null }[])[0]?.won_lead_id).toBe(lead);
    const forced = await db.execute(sql`select relname, relforcerowsecurity from pg_class where relname in ('platform_client_account', 'platform_lead', 'platform_outbox_event')`);
    expect((forced as unknown as { relforcerowsecurity: boolean }[]).every((r) => r.relforcerowsecurity)).toBe(true);
  });

  test("repair migration 0130: as the migrator it backfills deployed DBs and drops its temporary policies (#679)", async () => {
    const migration = await Bun.file(new URL("../../../db/migrations/0130_won_lead_backfill_rls_repair.sql", import.meta.url)).text();
    const statements = migration.split("--> statement-breakpoint").map((s) => s.trim()).filter(Boolean);
    expect(statements.some((s) => s.startsWith("CREATE POLICY"))).toBe(true);
    expect(statements.some((s) => s.includes("AND a.won_lead_id IS NULL"))).toBe(true);

    const accountId = await freshAccount();
    const lead = crypto.randomUUID();
    const id = crypto.randomUUID().slice(0, 8);
    await asOperator(async (tx) => {
      await tx.execute(sql`insert into platform_lead (id, company_name, contact_name, contact_email, source, stage, owner_id, country_code)
        values (${lead}, ${`Repair ${id}`}, 'Marta Díaz', ${`rep.${id}@prueba.test`}, 'event', 'won', ${operatorId}, 'CO')`);
      await tx.execute(sql`insert into platform_outbox_event (topic, payload, actor_id)
        values ('platform.lead.won', jsonb_build_object('lead_id', ${lead}::text, 'account_id', ${accountId}::text), ${operatorId})`);
    });

    // Deployed-DB conditions: owner session, no app.user_id, migration file applied statement by statement.
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', '', true)`);
      for (const statement of statements) await tx.execute(sql.raw(statement));
    });

    const rows = await asOperator((tx) => tx.execute(sql`select won_lead_id from platform_client_account where id = ${accountId}`));
    expect((rows as unknown as { won_lead_id: string | null }[])[0]?.won_lead_id).toBe(lead);
    const leftovers = await db.execute(sql`select count(*)::int as n from pg_policies where policyname like 'won_lead_backfill_%'`);
    expect((leftovers as unknown as { n: number }[])[0]?.n).toBe(0);
    const forced = await db.execute(sql`select relforcerowsecurity from pg_class where relname = 'platform_client_account'`);
    expect((forced as unknown as { relforcerowsecurity: boolean }[])[0]?.relforcerowsecurity).toBe(true);
  });

  test("handleWinLead writes won_lead_id, and tenant_created reads it from the real flow (#680, P1-2)", async () => {
    // Real producer flow only (#680): the lead is created and advanced to proposal over HTTP as platform_sales,
    // never seeded by SQL, so this fails if handleWinLead stops writing won_lead_id (tenant_created would then
    // report lead_not_found for every new account).
    const id = crypto.randomUUID().slice(0, 8);
    const companyName = `Flujo Won ${id}`;
    const created = await post("/v1/platform/sales/leads", salesId, {
      company_name: companyName,
      contact_name: "Marta Díaz",
      contact_email: `w.${id}@prueba.test`,
      source: "event",
      country_code: "CO",
    });
    expect(created.status).toBe(201);
    const leadId = ((await created.json()) as { lead: { id: string } }).lead.id;
    for (const stage of ["qualified", "proposal"]) {
      const moved = await app.handle(
        new Request(`http://localhost/v1/platform/sales/leads/${leadId}/stage`, {
          method: "PATCH",
          headers: { "x-dev-user-id": salesId, "content-type": "application/json" },
          body: JSON.stringify({ stage }),
        }),
      );
      expect(moved.status).toBe(200);
    }

    const won = await post(`/v1/platform/sales/leads/${leadId}/won`, salesId, { plan_code: "pro" });
    expect(won.status).toBe(201);
    const accountId = ((await won.json()) as { account: { id: string; status: string; plan_code: string } }).account.id;
    const wonRows = await asOperator((tx) =>
      tx.execute(sql`select stage from platform_lead where id = ${leadId}::uuid`),
    );
    expect((wonRows as unknown as { stage: string }[])[0]?.stage).toBe("won");
    const linked = await asOperator((tx) => tx.execute(sql`select won_lead_id from platform_client_account where id = ${accountId}`));
    expect((linked as unknown as { won_lead_id: string }[])[0]?.won_lead_id).toBe(leadId);
    // The sibling producer rows of the same transaction: exactly one won outbox event naming this account and lead.
    const events = await asOperator((tx) =>
      tx.execute(sql`select payload->>'account_id' as account_id, payload->>'lead_id' as lead_id
        from platform_outbox_event where topic = 'platform.lead.won' and payload->>'lead_id' = ${leadId}`),
    );
    expect(events as unknown as unknown[]).toEqual([{ account_id: accountId, lead_id: leadId }]);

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
