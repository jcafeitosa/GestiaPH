// HTTP coverage for POST /v1/memberships/invitations and POST /v1/memberships/invitations/accept on the production path
// (dev auth off). Like invitations.test.ts, the app runs in a child process so that the dev-auth flag is off; the
// child replaces Better Auth's getSession with request headers. This file adds body validation, the no-session-before-
// body order, token reuse by a user of another coproperty, and the coproperty being taken from the token, not the body.
// Rows are real Postgres rows: gated on TEST_DATABASE_URL.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { eq, inArray } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { memberships, membershipInvitations, session, user } from "../db/schema.ts";
import { hashInvitationToken } from "./invitations.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerLinkActive, ownerTx } from "./owner-write.ts";

const apiRoot = resolve(import.meta.dir, "../..");
const appModule = resolve(import.meta.dir, "../app.ts");
const authModule = resolve(import.meta.dir, "../auth/auth.ts");

const RUN = crypto.randomUUID().slice(0, 8);
const mcId = crypto.randomUUID();
const coA = crypto.randomUUID(); // EC
const coB = crypto.randomUUID(); // CO
const adminA = `hadm-a-${RUN}`;
const memberA = `hmem-a-${RUN}`;
const adminB = `hadm-b-${RUN}`;
const invitee = `hinv-${RUN}`;
const expiredUser = `hexp-${RUN}`;
const crossB = `hcross-${RUN}`;

const email = (tag: string) => `${tag}-${RUN}@test.local`;
const adminAEmail = email("adm-a");
const memberAEmail = email("mem-a");
const adminBEmail = email("adm-b");
const inviteeEmail = email("invitee");
const expiredEmail = email("expired");
const crossEmail = email("cross");
const createdEmail = email("created");

const liveToken = randomBytes(32).toString("base64url");
const expiredToken = randomBytes(32).toString("base64url");
const crossToken = randomBytes(32).toString("base64url");

const preamble = `
const { auth } = await import(${JSON.stringify(authModule)});
const { createApp } = await import(${JSON.stringify(appModule)});
auth.api.getSession = async ({ headers }) => {
  const id = headers.get("x-test-user");
  if (!id) return null;
  return {
    user: { id, email: headers.get("x-test-email"), emailVerified: headers.get("x-test-verified") === "1" },
    // ADR-036 B': the tenant scope is derived in the database from the opaque session token, so the stub session
    // carries one, and the parent inserts the matching "session" row (see beforeAll).
    session: { id: "s-" + id, token: "s-" + id },
  };
};
const app = createApp();
`;

async function runChild(script: string): Promise<string> {
  // Deterministic test-mode child: NODE_ENV=test with APP_ENV unset makes env.NODE_ENV derive "test"
  // (see env.ts), so the app never writes access-log lines to stderr.
  const childEnv: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined && key !== "GESTIAPH_E0_DEV_AUTH" && key !== "NODE_ENV" && key !== "APP_ENV")
      childEnv[key] = value;
  }
  childEnv.NODE_ENV = "test";
  childEnv.DATABASE_URL = process.env.TEST_DATABASE_URL || "postgres://gestiaph:x@127.0.0.1:1/gestiaph";
  const proc = Bun.spawn([process.execPath, "-e", preamble + script], { cwd: apiRoot, env: childEnv, stdout: "pipe", stderr: "pipe" });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  expect(stderr).toBe("");
  expect(exitCode).toBe(0);
  return stdout;
}

function as(id: string, mail: string, verified = true): Record<string, string> {
  return { "x-test-user": id, "x-test-email": mail, "x-test-verified": verified ? "1" : "0" };
}

type Step = { name: string; path: string; headers?: Record<string, string>; body?: unknown };
type Result = { status: number; body: Record<string, unknown> };

const steps: Step[] = [
  { name: "create no session", path: "/v1/memberships/invitations", body: { email: createdEmail, roles: ["residente"] } },
  {
    name: "create invalid email",
    path: "/v1/memberships/invitations",
    headers: { ...as(adminA, adminAEmail), "x-coproperty-id": coA },
    body: { email: "no-es-correo", roles: ["residente"] },
  },
  {
    name: "create empty roles",
    path: "/v1/memberships/invitations",
    headers: { ...as(adminA, adminAEmail), "x-coproperty-id": coA },
    body: { email: createdEmail, roles: [] },
  },
  {
    name: "create unknown role",
    path: "/v1/memberships/invitations",
    headers: { ...as(adminA, adminAEmail), "x-coproperty-id": coA },
    body: { email: createdEmail, roles: ["superusuario"] },
  },
  {
    name: "create by member who is not admin",
    path: "/v1/memberships/invitations",
    headers: { ...as(memberA, memberAEmail), "x-coproperty-id": coA },
    body: { email: createdEmail, roles: ["residente"] },
  },
  {
    name: "create by admin of B into A",
    path: "/v1/memberships/invitations",
    headers: { ...as(adminB, adminBEmail), "x-coproperty-id": coA },
    body: { email: createdEmail, roles: ["residente"] },
  },
  {
    name: "create ok",
    path: "/v1/memberships/invitations",
    headers: { ...as(adminA, adminAEmail), "x-coproperty-id": coA },
    body: { email: createdEmail, roles: ["residente"] },
  },
  { name: "accept no session with empty body", path: "/v1/memberships/invitations/accept", body: {} },
  { name: "accept bad body", path: "/v1/memberships/invitations/accept", headers: as(invitee, inviteeEmail), body: { token: "corto" } },
  { name: "accept unverified e-mail", path: "/v1/memberships/invitations/accept", headers: as(invitee, inviteeEmail, false), body: { token: liveToken } },
  { name: "accept unknown token", path: "/v1/memberships/invitations/accept", headers: as(invitee, inviteeEmail), body: { token: "x".repeat(43) } },
  { name: "accept by admin of B (other e-mail)", path: "/v1/memberships/invitations/accept", headers: as(adminB, adminBEmail), body: { token: liveToken } },
  { name: "accept by member of A (other e-mail)", path: "/v1/memberships/invitations/accept", headers: as(memberA, memberAEmail), body: { token: liveToken } },
  { name: "accept expired", path: "/v1/memberships/invitations/accept", headers: as(expiredUser, expiredEmail), body: { token: expiredToken } },
  { name: "accept ok", path: "/v1/memberships/invitations/accept", headers: as(invitee, inviteeEmail), body: { token: liveToken } },
  { name: "accept replay", path: "/v1/memberships/invitations/accept", headers: as(invitee, inviteeEmail), body: { token: liveToken } },
  {
    name: "cross-tenant reuse by member of B",
    path: "/v1/memberships/invitations/accept",
    headers: as(crossB, crossEmail),
    body: { token: crossToken, coproperty_id: coB },
  },
];

async function runSteps(): Promise<Record<string, Result>> {
  const stepsJson = JSON.stringify(steps);
  const stdout = await runChild(`
const steps = ${stepsJson};
const out = {};
for (const step of steps) {
  const headers = new Headers(step.headers ?? {});
  let body;
  if (step.body !== undefined) {
    headers.set("content-type", "application/json");
    body = JSON.stringify(step.body);
  }
  const res = await app.handle(new Request("http://localhost" + step.path, { method: "POST", headers, body }));
  out[step.name] = { status: res.status, body: await res.json() };
}
console.log(JSON.stringify(out));
`);
  return JSON.parse(stdout) as Record<string, Result>;
}

describe.skipIf(!process.env.TEST_DATABASE_URL)("invitation HTTP routes (production path, Postgres)", () => {
  let results: Record<string, Result>;

  beforeAll(async () => {
    const now = new Date();
    const future = new Date(now.getTime() + 60_000);
    const past = new Date(now.getTime() - 60_000);
    const mk = (id: string, mail: string) => ({ id, name: `Usuario ${id}`, email: mail, emailVerified: true, createdAt: now, updatedAt: now });
    await ownerTx(coA, (tx) =>
      tx.insert(user).values([
        mk(adminA, adminAEmail),
        mk(memberA, memberAEmail),
        mk(adminB, adminBEmail),
        mk(invitee, inviteeEmail),
        mk(expiredUser, expiredEmail),
        mk(crossB, crossEmail),
      ]),
    );
    // The stub session token of the child ("s-" + user id) must exist in the database for app_enter_tenant_scope.
    await ownerTx(coA, (tx) =>
      tx.insert(session).values(
        [adminA, memberA, adminB, invitee, expiredUser, crossB].map((id) => ({
          id: `s-${id}`,
          token: `s-${id}`,
          userId: id,
          expiresAt: new Date(now.getTime() + 60 * 60 * 1000),
          createdAt: now,
          updatedAt: now,
        })),
      ),
    );
    await ownerInsertManagementCompanies({ id: mcId, legalName: `Invitaciones HTTP ${RUN}` });
    await ownerInsertCoproperties([
        { id: coA, managementCompanyId: mcId, displayName: `Conjunto HTTP A ${RUN}`, countryCode: "EC" },
        { id: coB, managementCompanyId: mcId, displayName: `Conjunto HTTP B ${RUN}`, countryCode: "CO" },
      ]);
    // The production guard grants the scope only through an ACTIVE link (P0, 0085); accept inserts under it too.
    await ownerLinkActive(coA, mcId);
    await ownerLinkActive(coB, mcId);
    const members = [
      { userId: adminA, copropertyId: coA, managementCompanyId: mcId, roles: ["admin_ph"] },
      { userId: memberA, copropertyId: coA, managementCompanyId: mcId, roles: ["copropietario"] },
      { userId: adminB, copropertyId: coB, managementCompanyId: mcId, roles: ["admin_ph"] },
      { userId: crossB, copropertyId: coB, managementCompanyId: mcId, roles: ["residente"] },
    ];
    for (const row of members) await ownerTx(row.copropertyId, (tx) => tx.insert(memberships).values(row));

    const seed = (mail: string, token: string, expiresAt: Date, copropertyId = coA) => ({
      copropertyId,
      managementCompanyId: mcId,
      email: mail,
      roles: ["residente"],
      tokenHash: hashInvitationToken(token),
      status: "pending",
      expiresAt,
      createdBy: adminA,
    });
    await ownerTx(coA, (tx) =>
      tx.insert(membershipInvitations).values([
        seed(inviteeEmail, liveToken, future),
        seed(expiredEmail, expiredToken, past),
        seed(crossEmail, crossToken, future),
      ]),
    );
    results = await runSteps();
  });

  afterAll(async () => {
    await ownerTx(coA, (tx) =>
      tx.delete(user).where(inArray(user.id, [adminA, memberA, adminB, invitee, expiredUser, crossB])),
    );
  });

  test("create: no session is 401 before the body is read", () => {
    expect(results["create no session"]).toMatchObject({ status: 401, body: { error: "unauthenticated" } });
  });

  test("create: a malformed e-mail, an empty role list or an unknown role is 400 validation_failed", () => {
    for (const name of ["create invalid email", "create empty roles", "create unknown role"]) {
      expect(results[name], name).toMatchObject({ status: 400, body: { error: "validation_failed" } });
    }
  });

  test("create: a member who is not admin_ph is 403 forbidden_role", () => {
    expect(results["create by member who is not admin"]).toMatchObject({ status: 403, body: { error: "forbidden_role" } });
  });

  test("create: an admin of coproperty B cannot create in coproperty A (403 forbidden_coproperty)", () => {
    expect(results["create by admin of B into A"]).toMatchObject({ status: 403, body: { error: "forbidden_coproperty" } });
  });

  test("create: the admin of A gets 201, a raw token once, and a row stored only as a hash", async () => {
    const created = results["create ok"];
    expect(created?.status).toBe(201);
    const token = created?.body.invitation_token as string;
    expect(token.length).toBeGreaterThanOrEqual(40);
    const rows = await ownerTx(coA, (tx) =>
      tx.select({ tokenHash: membershipInvitations.tokenHash, status: membershipInvitations.status })
        .from(membershipInvitations)
        .where(eq(membershipInvitations.email, createdEmail)),
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.tokenHash).toBe(hashInvitationToken(token));
    expect(rows[0]?.status).toBe("pending");
  });

  test("accept: no session is 401 even with an invalid body (auth runs before validation)", () => {
    expect(results["accept no session with empty body"]).toMatchObject({ status: 401, body: { error: "unauthenticated" } });
  });

  test("accept: a token shorter than 16 characters is 400 validation_failed", () => {
    expect(results["accept bad body"]).toMatchObject({ status: 400, body: { error: "validation_failed" } });
  });

  test("accept: an unverified e-mail is 403 email_not_verified", () => {
    expect(results["accept unverified e-mail"]).toMatchObject({ status: 403, body: { error: "email_not_verified" } });
  });

  test("accept: an unknown token, and a valid token presented by another e-mail, get the same 404 body", () => {
    const unknown = results["accept unknown token"];
    expect(unknown).toMatchObject({ status: 404, body: { error: "invitation_not_found" } });
    // No enumeration: a wrong identity gets the exact answer of a token that does not exist.
    expect(results["accept by admin of B (other e-mail)"]).toEqual(unknown);
    expect(results["accept by member of A (other e-mail)"]).toEqual(unknown);
  });

  test("accept: an expired invitation is 410 invitation_expired and creates no membership", async () => {
    expect(results["accept expired"]).toMatchObject({ status: 410, body: { error: "invitation_expired" } });
    const rows = await ownerTx(coA, (tx) =>
      tx.select({ userId: memberships.userId }).from(memberships).where(eq(memberships.userId, expiredUser)),
    );
    expect(rows).toHaveLength(0);
  });

  test("accept: the verified invitee gets 201 with the coproperty and roles from the invitation", () => {
    expect(results["accept ok"]).toMatchObject({ status: 201, body: { coproperty_id: coA, roles: ["residente"] } });
  });

  test("accept: replaying the same token is 409 invitation_not_pending", () => {
    expect(results["accept replay"]).toMatchObject({ status: 409, body: { error: "invitation_not_pending" } });
  });

  test("cross-tenant reuse: a member of B who presents a token of A (matching e-mail) joins A only; the body's coproperty_id is ignored", async () => {
    expect(results["cross-tenant reuse by member of B"]).toMatchObject({ status: 201, body: { coproperty_id: coA } });
    const rowsB = await ownerTx(coB, (tx) =>
      tx.select({ roles: memberships.roles }).from(memberships).where(eq(memberships.userId, crossB)),
    );
    expect(rowsB).toEqual([{ roles: ["residente"] }]);
    const rowsA = await ownerTx(coA, (tx) =>
      tx.select({ userId: memberships.userId }).from(memberships).where(eq(memberships.userId, crossB)),
    );
    expect(rowsA).toHaveLength(1);
  });

  test("the accepted invitations are recorded as accepted, and the rejected attempts left no other state", async () => {
    const rows = await ownerTx(coA, (tx) =>
      tx.select({ email: membershipInvitations.email, status: membershipInvitations.status })
        .from(membershipInvitations)
        .where(inArray(membershipInvitations.email, [inviteeEmail, expiredEmail, crossEmail])),
    );
    const byEmail = Object.fromEntries(rows.map((r) => [r.email, r.status]));
    expect(byEmail[inviteeEmail]).toBe("accepted");
    expect(byEmail[crossEmail]).toBe("accepted");
    expect(byEmail[expiredEmail]).toBe("pending");
  });
});
