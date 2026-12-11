// P0 G-TENANT: the API must not run as a role that can become the table owner. Catalog checks run on the owner
// connection (TEST_DATABASE_URL). The behaviour checks run as the API login (APP_DATABASE_URL), the same role the API
// uses at runtime. Both fail when the bootstrap (infra/postgres/sql/owner-bootstrap.sql) has not created that role.
import { describe, expect, test } from "bun:test";
import { SQL } from "bun";
import { sql } from "drizzle-orm";
import { db } from "../db/client.ts";

const ownerEnabled = Boolean(process.env.TEST_DATABASE_URL);
const appEnabled = Boolean(process.env.APP_DATABASE_URL);
const APP_ROLE = "gestiaph_api";
const OWNER_ROLE = "gestiaph_owner";

describe.skipIf(!ownerEnabled)("app login role: catalog (owner connection)", () => {
  test("the API login exists and is not superuser, not BYPASSRLS, not INHERIT", async () => {
    const rows = await db.execute<{ rolsuper: boolean; rolbypassrls: boolean; rolinherit: boolean }>(
      sql`select rolsuper, rolbypassrls, rolinherit from pg_roles where rolname = ${APP_ROLE}`,
    );
    expect(rows.length).toBe(1);
    expect(rows[0]).toEqual({ rolsuper: false, rolbypassrls: false, rolinherit: false });
  });

  test("no membership path from the API login to the owner (direct or transitive)", async () => {
    const rows = await db.execute<{ role: string }>(sql`
      with recursive reach(roleid) as (
        select m.roleid from pg_auth_members m join pg_roles r on r.oid = m.member where r.rolname = ${APP_ROLE}
        union
        select m.roleid from pg_auth_members m join reach on m.member = reach.roleid
      )
      select r.rolname as role from reach join pg_roles r on r.oid = reach.roleid
    `);
    const reachable = rows.map((r) => r.role);
    expect(reachable).not.toContain(OWNER_ROLE);
    // The only grant the API login may carry is the one the tenant middleware needs (SET on gestiaph_app).
    expect(reachable.filter((r) => r !== "gestiaph_app")).toEqual([]);
  });

  test("the API login holds no direct privilege on a table, sequence or function (it reaches data only through gestiaph_app)", async () => {
    const tables = await db.execute<{ n: number }>(sql`
      select count(*)::int as n
      from pg_class c join pg_namespace ns on ns.oid = c.relnamespace
      where ns.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm', 'S')
        and (has_table_privilege(${APP_ROLE}, c.oid, 'SELECT')
          or has_table_privilege(${APP_ROLE}, c.oid, 'INSERT')
          or has_table_privilege(${APP_ROLE}, c.oid, 'UPDATE')
          or has_table_privilege(${APP_ROLE}, c.oid, 'DELETE'))
    `);
    expect(tables[0]?.n ?? 0).toBe(0);
    const functions = await db.execute<{ n: number }>(sql`
      select count(*)::int as n
      from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
      join pg_roles r on r.rolname = ${APP_ROLE}
      where ns.nspname = 'public' and p.proacl is not null
        and exists (select 1 from aclexplode(p.proacl) a where a.grantee = r.oid)
    `);
    expect(functions[0]?.n ?? 0).toBe(0);
  });

  test("the API login owns no table, sequence or function in public", async () => {
    const rows = await db.execute<{ n: number }>(sql`
      select count(*)::int as n
      from pg_class c join pg_namespace ns on ns.oid = c.relnamespace join pg_roles r on r.oid = c.relowner
      where ns.nspname = 'public' and r.rolname = ${APP_ROLE}
    `);
    expect(rows[0]?.n ?? 0).toBe(0);
  });
});

describe.skipIf(!appEnabled)("app login role: behaviour (API login connection)", () => {
  const client = new SQL(process.env.APP_DATABASE_URL as string);

  test("cannot become the table owner", async () => {
    let failed = false;
    try {
      await client.unsafe(`SET ROLE ${OWNER_ROLE}`);
    } catch {
      failed = true;
    }
    expect(failed).toBe(true);
  });

  test("cannot lift FORCE RLS on a tenant table", async () => {
    let failed = false;
    try {
      await client.unsafe("ALTER TABLE coproperties NO FORCE ROW LEVEL SECURITY");
    } catch {
      failed = true;
    }
    expect(failed).toBe(true);
  });

  test("can still take the tenant role the middleware needs", async () => {
    const user = await client.begin(async (tx) => {
      await tx.unsafe("SET LOCAL ROLE gestiaph_app");
      const [row] = await tx.unsafe("SELECT current_user AS u");
      return row?.u;
    });
    expect(user).toBe("gestiaph_app");
  });
});
