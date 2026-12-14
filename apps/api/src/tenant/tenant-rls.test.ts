// RLS isolation against a real Postgres. Runs only when TEST_DATABASE_URL is set and
// migrations are applied (db/migrations/0001_tenant_rls.sql). Without it the suite is skipped.
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerLinkActive, ownerTx } from "./owner-write.ts";
import { describe, expect, test, beforeAll, afterAll } from "bun:test";
import { sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { coproperties, managementCompanies, memberships, user } from "../db/schema.ts";
import { withTenantContext, withUserContext } from "./rls.ts";
import { findDbMembership } from "./guard.ts";
import { auth } from "../auth/auth.ts";
import { env } from "../env.ts";
import { resolve } from "node:path";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

const apiRoot = resolve(import.meta.dir, "../..");
const runtimeModule = resolve(import.meta.dir, "../db/runtime.ts");
const guardModule = resolve(import.meta.dir, "./guard.ts");

type GuardProbe =
  | { status: number }
  | { userId: string; copropertyId: string; managementCompanyId: string; roles: string[] };

/**
 * requireTenantContext per case, in a child process with GESTIAPH_E0_DEV_AUTH=0. The flag is read when env.ts loads,
 * so the child uses dynamic imports after setting the runtime (same as tenant/dev-auth.test.ts).
 */
async function runGuardProbe(cases: Record<string, Record<string, string>>): Promise<Record<string, GuardProbe>> {
  const script = `
const { markBunTestRuntime } = await import(${JSON.stringify(runtimeModule)});
markBunTestRuntime();
const { requireTenantContext } = await import(${JSON.stringify(guardModule)});
const url = ${JSON.stringify(`${env.BETTER_AUTH_URL}/v1/tenant/ping`)};
const cases = ${JSON.stringify(cases)};
const out = {};
for (const [name, headers] of Object.entries(cases)) {
  const res = await requireTenantContext(new Request(url, { headers }));
  out[name] = res instanceof Response ? { status: res.status } : res;
}
console.log(JSON.stringify(out));
process.exit(0);
`;
  const childEnv: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined && key !== "GESTIAPH_E0_DEV_AUTH" && key !== "NODE_ENV" && key !== "APP_ENV")
      childEnv[key] = value;
  }
  childEnv.GESTIAPH_E0_DEV_AUTH = "0";
  childEnv.NODE_ENV = "test";
  childEnv.APP_ENV = "development";
  const proc = Bun.spawn([process.execPath, "-e", script], {
    cwd: apiRoot,
    env: childEnv,
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  expect(stderr).toBe("");
  expect(exitCode).toBe(0);
  return JSON.parse(stdout);
}

describe.skipIf(!enabled)("tenant RLS (Postgres)", () => {
  const mcId = crypto.randomUUID();
  const coA = crypto.randomUUID();
  const coB = crypto.randomUUID();
  const userA = `rls-a-${crypto.randomUUID()}`;
  const userB = `rls-b-${crypto.randomUUID()}`;

  beforeAll(async () => {
    const now = new Date();
    await db.insert(user).values([
      { id: userA, name: "RLS A", email: `${userA}@test.local`, emailVerified: false, createdAt: now, updatedAt: now },
      { id: userB, name: "RLS B", email: `${userB}@test.local`, emailVerified: false, createdAt: now, updatedAt: now },
    ]);
    await ownerInsertManagementCompanies({ id: mcId, legalName: "RLS test" });
    await ownerInsertCoproperties([
      { id: coA, managementCompanyId: mcId, displayName: "A", countryCode: "CO" },
      { id: coB, managementCompanyId: mcId, displayName: "B", countryCode: "CO" },
    ]);
    // The guard derives the scope from an ACTIVE link (P0, 0085): without it findDbMembership fails closed.
    await ownerLinkActive(coA, mcId);
    await ownerLinkActive(coB, mcId);
    for (const row of [
      { userId: userA, copropertyId: coA, managementCompanyId: mcId, roles: ["copropietario"] },
      { userId: userB, copropertyId: coB, managementCompanyId: mcId, roles: ["copropietario"] },
    ]) {
      await ownerTx(row.copropertyId, (tx) => tx.insert(memberships).values(row));
    }
  });

  afterAll(async () => {
    await db.delete(managementCompanies).where(sql`id = ${mcId}`);
    await db.delete(user).where(sql`id in (${userA}, ${userB})`);
  });

  test("tenant context sees only its own coproperty", async () => {
    const rows = await withTenantContext(
      { userId: userA, copropertyId: coA, managementCompanyId: mcId },
      (tx) => tx.select({ id: coproperties.id }).from(coproperties),
    );
    expect(rows.map((r) => r.id)).toEqual([coA]);
  });

  test("tenant context cannot read another coproperty", async () => {
    const rows = await withTenantContext(
      { userId: userA, copropertyId: coA, managementCompanyId: mcId },
      (tx) => tx.select({ id: coproperties.id }).from(coproperties).where(sql`id = ${coB}`),
    );
    expect(rows).toEqual([]);
  });

  test("tenant context cannot insert a membership into another coproperty", async () => {
    const attempt = withTenantContext(
      { userId: userA, copropertyId: coA, managementCompanyId: mcId },
      (tx) =>
        tx.insert(memberships).values({
          userId: userA,
          copropertyId: coB,
          managementCompanyId: mcId,
          roles: ["admin_ph"],
        }),
    );
    await expect(attempt).rejects.toThrow();
  });

  test("without tenant context no coproperty is visible (fail closed)", async () => {
    const rows = await db.transaction(async (tx) => {
      await tx.execute(sql`SET LOCAL ROLE gestiaph_app`);
      return tx.select({ id: coproperties.id }).from(coproperties);
    });
    expect(rows).toEqual([]);
  });

  test("user context reads only own memberships", async () => {
    const rows = await withUserContext(userA, (tx) =>
      tx.select({ copropertyId: memberships.copropertyId }).from(memberships),
    );
    expect(rows.map((r) => r.copropertyId)).toEqual([coA]);
  });

  test("membership lookup resolves the caller's own coproperty", async () => {
    const m = await findDbMembership(userA, coA);
    expect(m?.copropertyId).toBe(coA);
    expect(m?.managementCompanyId).toBe(mcId);
  });

  test("membership lookup cannot resolve another tenant's coproperty (guard path)", async () => {
    expect(await findDbMembership(userA, coB)).toBeNull();
  });

  test("user context cannot read another user's membership", async () => {
    const rows = await withUserContext(userB, (tx) =>
      tx.select({ copropertyId: memberships.copropertyId }).from(memberships).where(sql`user_id = ${userA}`),
    );
    expect(rows).toEqual([]);
  });

  describe("production guard path (Better Auth session)", () => {
    // test/preload.ts forces GESTIAPH_E0_DEV_AUTH=1, which makes requireTenantContext take the dev header.
    // The production branch runs in a child process with the flag off, as tenant/dev-auth.test.ts does.
    const email = `rls-guard-${crypto.randomUUID()}@test.local`;
    const password = "rls-guard-password-123";
    let guardUserId = "";
    let probes: Record<string, GuardProbe>;

    beforeAll(async () => {
      // Real sign-up through the Better Auth API, then a verified email and a real sign-in for the session cookie.
      const created = await auth.api.signUpEmail({ body: { email, password, name: "RLS Guard" } });
      guardUserId = created.user.id;
      await db.update(user).set({ emailVerified: true }).where(sql`id = ${guardUserId}`);
      const { headers } = await auth.api.signInEmail({ body: { email, password }, returnHeaders: true });
      const cookie = headers
        .getSetCookie()
        .map((c) => c.split(";")[0])
        .join("; ");
      await ownerTx(coA, (tx) => tx.insert(memberships).values({
        userId: guardUserId,
        copropertyId: coA,
        managementCompanyId: mcId,
        roles: ["copropietario"],
      }));
      probes = await runGuardProbe({
        own: { cookie, "x-coproperty-id": coA },
        otherTenant: { cookie, "x-coproperty-id": coB },
        noSession: { "x-coproperty-id": coA },
        noCoproperty: { cookie },
      });
    });

    afterAll(async () => {
      await db.delete(user).where(sql`id = ${guardUserId}`);
    });

    test("signed-in member resolves its own coproperty", () => {
      expect(probes.own).toMatchObject({ userId: guardUserId, copropertyId: coA, managementCompanyId: mcId });
    });

    test("signed-in member gets 403 for another tenant's coproperty", () => {
      expect(probes.otherTenant).toEqual({ status: 403 });
    });

    test("request without session gets 401", () => {
      expect(probes.noSession).toEqual({ status: 401 });
    });

    test("request without X-Coproperty-Id gets 400", () => {
      expect(probes.noCoproperty).toEqual({ status: 400 });
    });
  });
});
