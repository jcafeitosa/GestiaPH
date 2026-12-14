// A revoked session must stop authorizing the tenant guard at once. Better Auth's cookie cache (5 min) would
// otherwise keep serving it. The flag is read once at module load, so production mode (dev auth off) runs in a
// child process with real Better Auth sessions and cookies. Gated on TEST_DATABASE_URL like the other DB suites.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { eq, sql } from "drizzle-orm";
import { resolve } from "node:path";
import { db } from "../db/client.ts";
import { coproperties, managementCompanies, user } from "../db/schema.ts";
import { ownerInsertManagementCompanies, ownerInsertCoproperties, ownerLinkActive } from "./owner-write.ts";

const apiRoot = resolve(import.meta.dir, "../..");
const authModule = resolve(import.meta.dir, "../auth/auth.ts");
const guardModule = resolve(import.meta.dir, "./guard.ts");
const clientModule = resolve(import.meta.dir, "../db/client.ts");
const schemaModule = resolve(import.meta.dir, "../db/schema.ts");
const authSchemaModule = resolve(import.meta.dir, "../db/auth-schema.ts");
const rlsModule = resolve(import.meta.dir, "./rls.ts");

const mcId = crypto.randomUUID();
const coId = crypto.randomUUID();
const email = `revoked-${crypto.randomUUID()}@test.local`;
const password = "clave-de-prueba-123";

type Outcome = { status: number; error?: string };
type CaseResult = { userId: string; before: Outcome; after: Outcome };

// Signs in for real, authorizes once (which primes the cookie cache), deletes the session row directly in
// the DB, then calls the guard again with the same cookies.
async function runRevocationCase(): Promise<CaseResult> {
  const script = `
const { auth } = await import(${JSON.stringify(authModule)});
const { requireTenantContext } = await import(${JSON.stringify(guardModule)});
const { db } = await import(${JSON.stringify(clientModule)});
const { user, memberships } = await import(${JSON.stringify(schemaModule)});
const { session } = await import(${JSON.stringify(authSchemaModule)});
const { eq } = await import("drizzle-orm");
const email = ${JSON.stringify(email)};
const password = ${JSON.stringify(password)};
const coId = ${JSON.stringify(coId)};
const mcId = ${JSON.stringify(mcId)};

const created = await auth.api.signUpEmail({ body: { email, password, name: "Revocada" } });
const userId = created.user.id;
await db.update(user).set({ emailVerified: true }).where(eq(user.id, userId));
const { enterOwnerTenantScope } = await import(${JSON.stringify(rlsModule)});
await db.transaction(async (tx) => {
  await enterOwnerTenantScope(tx, coId);
  await tx.insert(memberships).values({ userId, copropertyId: coId, managementCompanyId: mcId, roles: ["copropietario"] });
});

const signIn = await auth.api.signInEmail({ body: { email, password }, returnHeaders: true });
const cookie = signIn.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
const request = () => new Request("http://localhost/v1/tenant/ping", {
  headers: { cookie, "x-coproperty-id": coId },
});
const outcome = async (result) =>
  result instanceof Response
    ? { status: result.status, error: (await result.json()).error }
    : { status: 200 };

const before = await outcome(await requireTenantContext(request()));
await db.delete(session).where(eq(session.userId, userId));
const after = await outcome(await requireTenantContext(request()));
console.log(JSON.stringify({ userId, before, after }));
process.exit(0);
`;
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined && key !== "GESTIAPH_E0_DEV_AUTH" && key !== "NODE_ENV" && key !== "APP_ENV")
      env[key] = value;
  }
  env.NODE_ENV = "test";
  env.APP_ENV = "development";
  // The child runs in the bun test runtime via NODE_ENV=test, which reads TEST_DATABASE_URL;
  // DATABASE_URL mirrors it so both connection paths hit the same migrated database.
  env.DATABASE_URL = process.env.TEST_DATABASE_URL || "postgres://gestiaph:x@127.0.0.1:1/gestiaph";
  const proc = Bun.spawn([process.execPath, "-e", script], {
    cwd: apiRoot,
    env,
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
  return JSON.parse(stdout) as CaseResult;
}

describe.skipIf(!process.env.TEST_DATABASE_URL)("tenant guard rejects a revoked session at once (production)", () => {
  let result: CaseResult;

  beforeAll(async () => {
    await ownerInsertManagementCompanies({ id: mcId, legalName: "Revocation test" });
    await ownerInsertCoproperties({
      id: coId,
      managementCompanyId: mcId,
      displayName: "Conjunto Revocado",
      countryCode: "EC",
    });
    // The guard grants the scope only through an ACTIVE link (P0, 0085); the child process inserts the membership.
    await ownerLinkActive(coId, mcId);
    result = await runRevocationCase();
  });

  afterAll(async () => {
    if (result) await db.delete(user).where(eq(user.id, result.userId));
    // Owner delete under FORCE RLS: both root scopes must be set, or the delete matches no row.
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.coproperty_id', ${coId}, true)`);
      await tx.execute(sql`select set_config('app.management_company_id', ${mcId}, true)`);
      await tx.delete(coproperties).where(eq(coproperties.id, coId));
      await tx.delete(managementCompanies).where(eq(managementCompanies.id, mcId));
    });
  });

  test("the session is authorized while it is live", () => {
    expect(result.before.status).toBe(200);
  });

  test("after the session row is deleted, the same cookies get 401 unauthenticated", () => {
    expect(result.after.status).toBe(401);
    expect(result.after.error).toBe("unauthenticated");
  });
});
