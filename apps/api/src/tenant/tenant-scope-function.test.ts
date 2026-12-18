// ADR-036 stage 2 (B', slice): app_enter_tenant_scope derives the tenant identity in the database from the opaque
// session token, never from a caller-supplied user id. Real Postgres (TEST_DATABASE_URL, migrations applied).
// Skipped without it.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { session, user } from "../db/auth-schema.ts";
import { memberships, platformRoleGrants } from "../db/schema.ts";
import { RLS_APP_ROLE, isTenantScopeDenied } from "./rls.ts";
import { findDbMembership } from "./guard.ts";
import {
  ownerInsertCoproperties,
  ownerInsertManagementCompanies,
  ownerLinkActive,
  ownerTx,
} from "./owner-write.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("app_enter_tenant_scope (B' slice)", () => {
  const mcId = crypto.randomUUID();
  const mcBlocked = crypto.randomUUID();
  const coActive = crypto.randomUUID();
  const coSuspended = crypto.randomUUID();
  const coOther = crypto.randomUUID();
  const coAccountSuspended = crypto.randomUUID();
  const coMcClosing = crypto.randomUUID();
  const userId = `scope-a-${crypto.randomUUID()}`;
  const otherUserId = `scope-b-${crypto.randomUUID()}`;
  const operatorUserId = `scope-op-${crypto.randomUUID()}`;
  const validToken = `token-${crypto.randomUUID()}`;
  const expiredToken = `token-${crypto.randomUUID()}`;
  const unknownToken = `token-${crypto.randomUUID()}`;

  beforeAll(async () => {
    const now = new Date();
    await db.insert(user).values([
      { id: userId, name: "Scope A", email: `${userId}@test.local`, emailVerified: false, createdAt: now, updatedAt: now },
      { id: otherUserId, name: "Scope B", email: `${otherUserId}@test.local`, emailVerified: false, createdAt: now, updatedAt: now },
      { id: operatorUserId, name: "Scope Op", email: `${operatorUserId}@test.local`, emailVerified: true, createdAt: now, updatedAt: now },
    ]);
    await db.insert(session).values([
      {
        id: crypto.randomUUID(),
        token: validToken,
        userId,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        createdAt: now,
        updatedAt: now,
      },
      {
        id: crypto.randomUUID(),
        token: expiredToken,
        userId,
        expiresAt: new Date(Date.now() - 60 * 1000),
        createdAt: now,
        updatedAt: now,
      },
    ]);
    await ownerInsertManagementCompanies({ id: mcId, legalName: "Scope test" });
    await ownerInsertCoproperties([
      { id: coActive, managementCompanyId: mcId, displayName: "Scope active", countryCode: "CO" },
      { id: coSuspended, managementCompanyId: mcId, displayName: "Scope suspended", countryCode: "CO" },
      { id: coOther, managementCompanyId: mcId, displayName: "Scope other", countryCode: "CO" },
    ]);
    await ownerLinkActive(coActive, mcId);
    await ownerLinkActive(coSuspended, mcId);
    await ownerTx(coActive, (tx) =>
      tx.insert(memberships).values({ userId, copropertyId: coActive, managementCompanyId: mcId, roles: ["presidente_consejo", "admin_ph"] }),
    );
    await ownerTx(coSuspended, (tx) =>
      tx.insert(memberships).values({ userId, copropertyId: coSuspended, managementCompanyId: mcId, roles: ["admin_ph"] }),
    );
    // The link is suspended after the membership: the membership exists, but the guard must fail closed (0085, P0).
    await ownerTx(coSuspended, (tx) =>
      tx.execute(sql`update coproperty_management set status = 'SUSPENDED'
        where coproperty_id = ${coSuspended} and management_company_id = ${mcId}`),
    );

    // RF-114 (#386): platform client accounts backing copropeties of this suite. The ACTIVE coproperty gets
    // an active account (no effect); a second coproperty gets a suspended coproperty-kind account; a third
    // sits under a second management company whose account is closing AND gets an active coproperty-kind
    // account of its own: the blocked management-company account must still win in the scope refusal and
    // in the status read the JS paths rely on.
    // A SEPARATE operator user inserts the accounts: granting the tenant user would change what the
    // copropeties RLS shows and would hide the production path (a plain tenant has no L0 grant).
    await db.insert(platformRoleGrants).values({ userId: operatorUserId, role: "platform_operator" });
    await ownerInsertManagementCompanies({ id: mcBlocked, legalName: "Scope blocked mc" });
    await ownerInsertCoproperties([
      { id: coAccountSuspended, managementCompanyId: mcId, displayName: "Scope account suspended", countryCode: "CO" },
      { id: coMcClosing, managementCompanyId: mcBlocked, displayName: "Scope mc closing", countryCode: "CO" },
    ]);
    await ownerLinkActive(coAccountSuspended, mcId);
    await ownerLinkActive(coMcClosing, mcBlocked);
    await ownerTx(coAccountSuspended, (tx) =>
      tx.insert(memberships).values({ userId, copropertyId: coAccountSuspended, managementCompanyId: mcId, roles: ["residente"] }),
    );
    await ownerTx(coMcClosing, (tx) =>
      tx.insert(memberships).values({ userId, copropertyId: coMcClosing, managementCompanyId: mcBlocked, roles: ["residente"] }),
    );
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorUserId}, true)`);
      await tx.execute(sql`
        insert into platform_client_account (id, kind, ref_id, status, plan_code, country_code)
        values (${crypto.randomUUID()}, 'coproperty', ${coActive}, 'active', 'pro', 'CO'),
               (${crypto.randomUUID()}, 'coproperty', ${coAccountSuspended}, 'suspended', 'pro', 'CO'),
               (${crypto.randomUUID()}, 'coproperty', ${coMcClosing}, 'active', 'pro', 'CO'),
               (${crypto.randomUUID()}, 'management_company', ${mcBlocked}, 'closing', 'pro', 'CO')
      `);
    });
  });

  /** The refusal is wrapped by Drizzle with the query text; the helper reads the cause chain. */
  async function expectRefused(run: Promise<unknown>) {
    let caught: unknown;
    try {
      await run;
    } catch (err) {
      caught = err;
    }
    expect(isTenantScopeDenied(caught)).toBe(true);
  }

  afterAll(async () => {
    // The company delete cascades to its coproperties (links, memberships); the users go last (sessions cascade).
    await db.execute(sql`delete from management_companies where id = ${mcId}`);
    await db.execute(sql`delete from management_companies where id = ${mcBlocked}`);
    await db.delete(user).where(sql`id in (${userId}, ${otherUserId}, ${operatorUserId})`);
  });

  async function callAsApp(token: string, copropertyId: string) {
    return db.transaction(async (tx) => {
      await tx.execute(sql`SET LOCAL ROLE ${sql.identifier(RLS_APP_ROLE)}`);
      const rows = (await tx.execute(
        sql`select * from app_enter_tenant_scope(${token}, ${copropertyId})`,
      )) as unknown as Array<{ user_id: string; coproperty_id: string; management_company_id: string; roles: string[] }>;
      const [gucs] = (await tx.execute(
        sql`select current_setting('app.user_id', true) as user_id,
                   current_setting('app.coproperty_id', true) as coproperty_id,
                   current_setting('app.management_company_id', true) as management_company_id`,
      )) as unknown as Array<{ user_id: string; coproperty_id: string; management_company_id: string }>;
      return { scope: rows[0], gucs };
    });
  }

  test("a live token and an ACTIVE link derive the user, the coproperty and the company", async () => {
    const { scope, gucs } = await callAsApp(validToken, coActive);
    expect(scope).toEqual({
      user_id: userId,
      coproperty_id: coActive,
      management_company_id: mcId,
      roles: ["presidente_consejo", "admin_ph"],
    });
    expect(gucs).toEqual({ user_id: userId, coproperty_id: coActive, management_company_id: mcId });
  });

  test("the derived GUCs are what RLS reads: the app role sees the coproperty and no other", async () => {
    const visible = await db.transaction(async (tx) => {
      await tx.execute(sql`SET LOCAL ROLE ${sql.identifier(RLS_APP_ROLE)}`);
      await tx.execute(sql`select app_enter_tenant_scope(${validToken}, ${coActive})`);
      const rows = (await tx.execute(sql`select id from coproperties order by id`)) as unknown as Array<{ id: string }>;
      return rows.map((row) => row.id);
    });
    expect(visible).toEqual([coActive]);
  });

  test("an unknown token is refused", async () => {
    await expectRefused(callAsApp(unknownToken, coActive));
  });

  test("an expired token is refused", async () => {
    await expectRefused(callAsApp(expiredToken, coActive));
  });

  test("a coproperty without membership is refused, even with a valid token", async () => {
    await expectRefused(callAsApp(validToken, coOther));
  });

  test("a membership without an ACTIVE management link is refused (fail closed)", async () => {
    await expectRefused(callAsApp(validToken, coSuspended));
  });

  // RF-114 (#386): suspending/closing the client account blocks tenant use even with a live session,
  // a membership and an ACTIVE link; an active account (or none) changes nothing.
  test("a suspended coproperty-kind client account refuses the scope", async () => {
    await expectRefused(callAsApp(validToken, coAccountSuspended));
  });

  test("a closing management-company client account refuses the scope of its copropeties", async () => {
    await expectRefused(callAsApp(validToken, coMcClosing));
  });

  test("app_platform_account_status answers the backing account status and NULL when there is none", async () => {
    // Called as the app role with the TENANT user's GUC, like the JS session paths (no L0 grant).
    const statusOf = async (co: string, mc: string) =>
      db.transaction(async (tx) => {
        await tx.execute(sql`SET LOCAL ROLE ${sql.identifier(RLS_APP_ROLE)}`);
        await tx.execute(sql`select set_config('app.user_id', ${userId}, true)`);
        const rows = (await tx.execute(sql`select app_platform_account_status(${co}, ${mc}) as status`)) as unknown as Array<{ status: string | null }>;
        return rows[0]?.status ?? null;
      });
    expect(await statusOf(coActive, mcId)).toBe("active");
    expect(await statusOf(coAccountSuspended, mcId)).toBe("suspended");
    expect(await statusOf(coMcClosing, mcBlocked)).toBe("closing");
    expect(await statusOf(coOther, mcId)).toBeNull();
  });

  test("findDbMembership (the JS-set scope path) also refuses a blocked account", async () => {
    expect(await findDbMembership(userId, coAccountSuspended)).toBeNull();
    expect(await findDbMembership(userId, coMcClosing)).toBeNull();
    expect(await findDbMembership(userId, coActive)).not.toBeNull();
  });

  test("a refused call leaves no identity behind in a rolled-back transaction", async () => {
    await expectRefused(callAsApp(validToken, coOther));
    const [row] = (await db.execute(
      sql`select nullif(current_setting('app.user_id', true), '') as user_id`,
    )) as unknown as Array<{ user_id: string | null }>;
    expect(row?.user_id ?? null).toBeNull();
  });

  test("the signature takes only the token and the coproperty: no caller-chosen user id", async () => {
    const [row] = (await db.execute(
      sql`select pg_get_function_identity_arguments(p.oid) as args
          from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'public' and p.proname = 'app_enter_tenant_scope'`,
    )) as unknown as Array<{ args: string }>;
    expect(row?.args).toBe("p_session_token text, p_coproperty_id uuid");
  });

  test("SECURITY DEFINER, non-superuser owner, pinned search_path and timeouts", async () => {
    const [row] = (await db.execute(
      sql`select p.prosecdef as definer, r.rolsuper as owner_is_superuser,
                 has_function_privilege('gestiaph_app', p.oid, 'EXECUTE') as app_may_execute,
                 has_function_privilege('gestiaph_auth', p.oid, 'EXECUTE') as auth_may_execute,
                 array_to_string(p.proconfig, ',') as config
          from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          join pg_roles r on r.oid = p.proowner
          where n.nspname = 'public' and p.proname = 'app_enter_tenant_scope'`,
    )) as unknown as Array<{
      definer: boolean;
      owner_is_superuser: boolean;
      app_may_execute: boolean;
      auth_may_execute: boolean;
      config: string;
    }>;
    expect(row?.definer).toBe(true);
    expect(row?.owner_is_superuser).toBe(false);
    expect(row?.app_may_execute).toBe(true);
    // No PUBLIC grant: a role with no explicit grant cannot execute it.
    expect(row?.auth_may_execute).toBe(false);
    expect(row?.config).toContain("search_path=pg_catalog, public");
    expect(row?.config).toContain("lock_timeout=2s");
    expect(row?.config).toContain("idle_in_transaction_session_timeout=10s");
  });
});
