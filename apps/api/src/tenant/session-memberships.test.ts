// GET /v1/session/memberships in production mode (dev auth off). The flag is read once at module load,
// so the app runs in a child process. The child replaces Better Auth's getSession; the membership rows
// are real Postgres rows, so the suite is gated on TEST_DATABASE_URL like the other DB suites.
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerLinkActive, ownerTx } from "./owner-write.ts";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { eq, inArray, sql } from "drizzle-orm";
import { resolve } from "node:path";
import { db } from "../db/client.ts";
import { managementCompanies, memberships, user } from "../db/schema.ts";

const apiRoot = resolve(import.meta.dir, "../..");
const appModule = resolve(import.meta.dir, "../app.ts");
const authModule = resolve(import.meta.dir, "../auth/auth.ts");
const dbModule = resolve(import.meta.dir, "../db/client.ts");

const mcId = crypto.randomUUID();
const coA = crypto.randomUUID();
const coB = crypto.randomUUID();
const coOther = crypto.randomUUID();
const userTwo = crypto.randomUUID();
const userNone = crypto.randomUUID();
const userOther = crypto.randomUUID();
const userStatus = crypto.randomUUID();
const coSuspended = crypto.randomUUID();
const coEnded = crypto.randomUUID();
const userResidente = crypto.randomUUID();
const userIds = [userTwo, userNone, userOther, userStatus, userResidente];

type Membership = {
  management_company_id: string;
  coproperty_id: string;
  coproperty_name: string;
  status: string;
  roles: string[];
};
type CaseResult = {
  status: number;
  statements?: number;
  transactions?: number;
  body: { memberships?: Membership[]; error?: string };
};

async function runProductionCases(): Promise<Record<string, CaseResult>> {
  const cases = { twoMemberships: userTwo, noMemberships: userNone, statusCases: userStatus, residente: userResidente, noSession: null };
  const script = `
const { auth } = await import(${JSON.stringify(authModule)});
const { createApp } = await import(${JSON.stringify(appModule)});
// Count the statements the request sends through the shared db client (#352). Drizzle's bun-sql
// session runs transactional queries on the tx-scoped client handed to the begin callback
// (node_modules/drizzle-orm/bun-sql/session.js:109-110), not on db.$client, and calls
// client.unsafe(query, params) on that tx client (session.js:33 and :43). Patching db.$client.unsafe
// therefore never fires for these reads; wrap the tx client in the begin callback instead.
const { db } = await import(${JSON.stringify(dbModule)});
const statements = [];
const sqlClient = db.$client;
let transactions = 0;
const originalBegin = sqlClient.begin.bind(sqlClient);
sqlClient.begin = (...args) => {
  transactions += 1;
  const [callback, ...rest] = args;
  const wrappedCallback = async (txClient) => {
    const originalUnsafe = txClient.unsafe.bind(txClient);
    txClient.unsafe = (text, ...unsafeRest) => {
      statements.push(String(text));
      return originalUnsafe(text, ...unsafeRest);
    };
    return callback(txClient);
  };
  return originalBegin(wrappedCallback, ...rest);
};
auth.api.getSession = async ({ headers }) => {
  const id = headers.get("x-test-user");
  return id ? { user: { id }, session: { id: "test-session" } } : null;
};
const app = createApp();
const cases = ${JSON.stringify(cases)};
const out = {};
for (const [name, id] of Object.entries(cases)) {
  statements.length = 0;
  transactions = 0;
  const res = await app.handle(
    new Request("http://localhost/v1/session/memberships", { headers: id ? { "x-test-user": id } : {} }),
  );
  // Data statements only: the set_config / SET LOCAL ROLE setup issued by the context helpers is
  // excluded, everything else sent on the tx client is counted.
  const infra = /set_config\\s*\\(|set\\s+local\\s+role/i;
  out[name] = {
    status: res.status,
    body: await res.json(),
    statements: statements.filter((s) => !infra.test(s)).length,
    transactions,
  };
}
console.log(JSON.stringify(out));
`;
  // Deterministic test-mode child: NODE_ENV=test with APP_ENV unset makes env.NODE_ENV derive "test"
  // (see env.ts), so the app never writes access-log lines to stderr.
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined && key !== "GESTIAPH_E0_DEV_AUTH" && key !== "NODE_ENV" && key !== "APP_ENV")
      env[key] = value;
  }
  env.NODE_ENV = "test";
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
  return JSON.parse(stdout) as Record<string, CaseResult>;
}

describe.skipIf(!process.env.TEST_DATABASE_URL)("GET /v1/session/memberships (production)", () => {
  let results: Record<string, CaseResult>;

  beforeAll(async () => {
    const now = new Date();
    await db.insert(user).values(
      userIds.map((id) => ({
        id,
        name: `Usuario ${id.slice(0, 8)}`,
        email: `${id}@test.local`,
        emailVerified: true,
        createdAt: now,
        updatedAt: now,
      })),
    );
    await ownerInsertManagementCompanies({ id: mcId, legalName: "Membership test" });
    await ownerInsertCoproperties([
      { id: coA, managementCompanyId: mcId, displayName: "Conjunto Alfa", countryCode: "EC" },
      { id: coB, managementCompanyId: mcId, displayName: "Conjunto Beta", countryCode: "EC" },
      { id: coOther, managementCompanyId: mcId, displayName: "Conjunto Ajeno", countryCode: "EC" },
    ]);
    // The production guard grants the scope only through an ACTIVE link (P0, 0085).
    for (const co of [coA, coB, coOther]) await ownerLinkActive(co, mcId);
    for (const row of [
      { userId: userTwo, copropertyId: coA, managementCompanyId: mcId, roles: ["copropietario"] },
      { userId: userTwo, copropertyId: coB, managementCompanyId: mcId, roles: ["admin_ph"] },
      { userId: userOther, copropertyId: coOther, managementCompanyId: mcId, roles: ["copropietario"] },
      { userId: userResidente, copropertyId: coB, managementCompanyId: mcId, roles: ["residente"] },
    ]) {
      await ownerTx(row.copropertyId, (tx) => tx.insert(memberships).values(row));
    }
    // One membership whose link is SUSPENDED, and one whose link has ended (no open link: UNLINKED).
    await ownerInsertCoproperties([
      { id: coSuspended, managementCompanyId: mcId, displayName: "Conjunto Suspendido", countryCode: "EC" },
      { id: coEnded, managementCompanyId: mcId, displayName: "Conjunto Finalizado", countryCode: "EC" },
    ]);
    for (const co of [coSuspended, coEnded]) await ownerLinkActive(co, mcId);
    for (const co of [coSuspended, coEnded]) {
      await ownerTx(co, (tx) =>
        tx.insert(memberships).values({ userId: userStatus, copropertyId: co, managementCompanyId: mcId, roles: ["copropietario"] }),
      );
    }
    await ownerTx(coSuspended, (tx) =>
      tx.execute(sql`update coproperty_management set status = 'SUSPENDED' where coproperty_id = ${coSuspended}::uuid`),
    );
    await ownerTx(coEnded, (tx) =>
      tx.execute(sql`update coproperty_management set ended_at = now() where coproperty_id = ${coEnded}::uuid`),
    );
    results = await runProductionCases();
  });

  afterAll(async () => {
    await db.delete(user).where(inArray(user.id, userIds));
    await db.delete(managementCompanies).where(eq(managementCompanies.id, mcId));
  });

  test("a user with two memberships sees both, with coproperty names, and no other coproperty", () => {
    expect(results.twoMemberships?.status).toBe(200);
    const list = results.twoMemberships?.body.memberships ?? [];
    expect(list).toHaveLength(2);
    expect(list.map((m) => m.coproperty_id).sort()).toEqual([coA, coB].sort());
    expect(list.find((m) => m.coproperty_id === coA)).toMatchObject({
      coproperty_name: "Conjunto Alfa",
      status: "ACTIVE",
      roles: ["copropietario"],
    });
    expect(list.find((m) => m.coproperty_id === coB)).toMatchObject({
      coproperty_name: "Conjunto Beta",
      status: "ACTIVE",
      roles: ["admin_ph"],
    });
  });

  // #352: one transaction for the whole request (was one per membership), but the data-statement count
  // still grows per membership: 1 memberships+roles statement, then 1 detail select per membership
  // (name/link/account status), so a 2-membership user issues exactly 1 more data statement than a
  // 1-membership user. The 1-query acceptance is NOT met without the SECURITY DEFINER
  // app_session_memberships migration proposed with this change, since the coproperties and link
  // policies key on the single app.coproperty_id GUC. Asserting the delta (not an absolute) keeps any
  // constant per-request data statements out of the growth figure.
  test("one transaction; one data statement per membership (#352)", () => {
    expect(results.twoMemberships?.transactions).toBe(1);
    expect(results.residente?.transactions).toBe(1);
    expect(results.twoMemberships?.statements).toBe((results.residente?.statements ?? 0) + 1);
    expect(results.twoMemberships?.body.memberships).toHaveLength(2);
    expect(results.residente?.body.memberships).toHaveLength(1);
  });

  test("each membership reports the status of its management link: SUSPENDED, or UNLINKED once the link ended", () => {
    const list = results.statusCases?.body.memberships ?? [];
    expect(list.find((m) => m.coproperty_id === coSuspended)).toMatchObject({ status: "SUSPENDED" });
    expect(list.find((m) => m.coproperty_id === coEnded)).toMatchObject({ status: "UNLINKED" });
  });

  test("a resident sees only their own residente membership, reported ACTIVE on an active link", () => {
    expect(results.residente?.status).toBe(200);
    const list = results.residente?.body.memberships ?? [];
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ coproperty_id: coB, status: "ACTIVE", roles: ["residente"] });
  });

  test("a user without memberships gets an empty list", () => {
    expect(results.noMemberships?.status).toBe(200);
    expect(results.noMemberships?.body).toMatchObject({ memberships: [] });
  });

  test("no session gets 401 unauthenticated", () => {
    expect(results.noSession?.status).toBe(401);
    expect(results.noSession?.body.error).toBe("unauthenticated");
  });
});
