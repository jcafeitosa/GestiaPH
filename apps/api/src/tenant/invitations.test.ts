// M2 T-7 invitations and T-6 audit, production mode (dev auth off). The flag is read at module load, so the app
// runs in child processes. The child replaces Better Auth's getSession with headers (x-test-user, x-test-email,
// x-test-verified). Rows are real Postgres rows: gated on TEST_DATABASE_URL.
// access_audit_log is append-only, so this suite leaves its audit rows behind; coproperties are never deleted.
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerLinkActive, ownerTx } from "./owner-write.ts";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { and, asc, eq, inArray } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  accessAuditLog,
  memberships,
  membershipInvitations,
  session,
  user,
} from "../db/schema.ts";
import { env } from "../env.ts";
import { hashInvitationToken } from "./invitations.ts";
import { withTenantContext } from "./rls.ts";

const apiRoot = resolve(import.meta.dir, "../..");
const appModule = resolve(import.meta.dir, "../app.ts");
const authModule = resolve(import.meta.dir, "../auth/auth.ts");

const suffix = crypto.randomUUID().slice(0, 8);
const mcId = crypto.randomUUID();
const coA = crypto.randomUUID(); // country EC
const coB = crypto.randomUUID(); // country CO
const adminA = `adm-${suffix}`;
const memberA = `mem-${suffix}`;
const invitee = `inv-${suffix}`;
const otherUser = `oth-${suffix}`;
const racer = `race-${suffix}`;

const adminEmail = `${adminA}@test.local`;
const inviteeEmail = `invitee-${suffix}@test.local`;
const memberEmail = `member-${suffix}@test.local`;
const expiredEmail = `expired-${suffix}@test.local`;
const otherEmail = `other-${suffix}@test.local`;
const raceEmail = `race-${suffix}@test.local`;

const expiredToken = randomBytes(32).toString("base64url");
const memberToken = randomBytes(32).toString("base64url");
const raceToken = randomBytes(32).toString("base64url");
const sweptToken = randomBytes(32).toString("base64url");

type Step = {
  name: string;
  method?: string;
  path: string;
  headers?: Record<string, string>;
  body?: unknown;
  save?: string;
};
type Result = { status: number; body: Record<string, unknown> };

// Shared child preamble: production app, Better Auth session read from request headers.
const childPreamble = `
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
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined && key !== "GESTIAPH_E0_DEV_AUTH" && key !== "NODE_ENV" && key !== "APP_ENV")
      env[key] = value;
  }
  env.NODE_ENV = "test";
  // The child runs in the bun test runtime via NODE_ENV=test, which reads TEST_DATABASE_URL;
  // DATABASE_URL mirrors it so both connection paths hit the same migrated database.
  env.DATABASE_URL = process.env.TEST_DATABASE_URL || "postgres://gestiaph:x@127.0.0.1:1/gestiaph";
  const proc = Bun.spawn([process.execPath, "-e", childPreamble + script], {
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
  return stdout;
}

function as(id: string, email: string, verified = true): Record<string, string> {
  return { "x-test-user": id, "x-test-email": email, "x-test-verified": verified ? "1" : "0" };
}

const adminHeaders = { ...as(adminA, adminEmail), "x-coproperty-id": coA };

const steps: Step[] = [
  {
    name: "create",
    path: "/v1/memberships/invitations",
    headers: adminHeaders,
    body: { email: inviteeEmail, roles: ["residente"] },
    save: "tok",
  },
  { name: "create duplicate pending", path: "/v1/memberships/invitations", headers: adminHeaders, body: { email: inviteeEmail, roles: ["residente"] } },
  {
    name: "create by non-admin",
    path: "/v1/memberships/invitations",
    headers: { ...as(memberA, memberEmail), "x-coproperty-id": coA },
    body: { email: `x-${suffix}@test.local`, roles: ["residente"] },
  },
  { name: "create with platform role", path: "/v1/memberships/invitations", headers: adminHeaders, body: { email: `y-${suffix}@test.local`, roles: ["platform_operator"] } },
  { name: "accept unverified e-mail", path: "/v1/memberships/invitations/accept", headers: as(invitee, inviteeEmail, false), body: { token: "{{tok}}" } },
  { name: "accept other e-mail", path: "/v1/memberships/invitations/accept", headers: as(otherUser, otherEmail), body: { token: "{{tok}}" } },
  { name: "accept unknown token", path: "/v1/memberships/invitations/accept", headers: as(invitee, inviteeEmail), body: { token: "x".repeat(40) } },
  { name: "accept expired", path: "/v1/memberships/invitations/accept", headers: as(invitee, expiredEmail), body: { token: expiredToken } },
  { name: "accept swept", path: "/v1/memberships/invitations/accept", headers: as(invitee, expiredEmail), body: { token: sweptToken } },
  { name: "accept already member", path: "/v1/memberships/invitations/accept", headers: as(memberA, memberEmail), body: { token: memberToken } },
  { name: "accept ok", path: "/v1/memberships/invitations/accept", headers: as(invitee, inviteeEmail), body: { token: "{{tok}}" } },
  { name: "accept again", path: "/v1/memberships/invitations/accept", headers: as(invitee, inviteeEmail), body: { token: "{{tok}}" } },
  { name: "accept without session", path: "/v1/memberships/invitations/accept", body: { token: "{{tok}}" } },
  { name: "switch by non-member", path: "/v1/session/active-coproperty", headers: { ...as(otherUser, otherEmail), "x-coproperty-id": coB }, body: { coproperty_id: coB } },
  { name: "switch by member", path: "/v1/session/active-coproperty", headers: { ...as(invitee, inviteeEmail), "x-coproperty-id": coA }, body: { coproperty_id: coA } },
  { name: "switch without session", path: "/v1/session/active-coproperty", body: { coproperty_id: coA } },
];

async function runSteps(): Promise<Record<string, Result>> {
  const stepsJson = JSON.stringify(steps);
  const stdout = await runChild(`
const steps = ${stepsJson};
const saved = {};
const fill = (s) => s.replace(/\\{\\{(\\w+)\\}\\}/g, (_, k) => saved[k]);
const out = {};
for (const step of steps) {
  const headers = new Headers(step.headers ?? {});
  let body;
  if (step.body !== undefined) {
    headers.set("content-type", "application/json");
    body = fill(JSON.stringify(step.body));
  }
  const res = await app.handle(new Request("http://localhost" + step.path, { method: step.method ?? "POST", headers, body }));
  const json = await res.json();
  if (step.save && typeof json.invitation_token === "string") saved[step.save] = json.invitation_token;
  out[step.name] = { status: res.status, body: json };
}
console.log(JSON.stringify(out));
`);
  return JSON.parse(stdout) as Record<string, Result>;
}

// Two accepts of the same token fired at once: the pre-read sees "pending" for both, so only the conditional UPDATE
// can serialize them.
async function runRace(): Promise<Result[]> {
  const stdout = await runChild(`
const headers = { "content-type": "application/json", ...${JSON.stringify(as(racer, raceEmail))} };
const accept = () => app.handle(new Request("http://localhost/v1/memberships/invitations/accept", {
  method: "POST", headers, body: JSON.stringify({ token: ${JSON.stringify(raceToken)} }),
}));
const responses = await Promise.all([accept(), accept()]);
const out = [];
for (const res of responses) out.push({ status: res.status, body: await res.json() });
console.log(JSON.stringify(out));
`);
  return JSON.parse(stdout) as Result[];
}

describe.skipIf(!process.env.TEST_DATABASE_URL)("invitations and access audit (production)", () => {
  let results: Record<string, Result>;
  let race: Result[];
  let stepsStartedAtMs = 0;
  let stepsFinishedAtMs = 0;

  beforeAll(async () => {
    const now = new Date();
    // Seeded-token and session windows (RF-099, #371): wide relative margins, so a slow beforeAll or a
    // loaded machine cannot expire the member/race tokens or the stub sessions mid-suite. The old
    // 60 s token window could lapse before the child steps even ran.
    const future = new Date(now.getTime() + 30 * 60_000);
    const past = new Date(now.getTime() - 60_000);
    await ownerTx(coA, (tx) => tx.insert(user).values([
      { id: adminA, email: adminEmail },
      { id: memberA, email: memberEmail },
      { id: invitee, email: inviteeEmail },
      { id: otherUser, email: otherEmail },
      { id: racer, email: raceEmail },
    ].map(({ id, email }) => ({ id, name: `Usuario ${id}`, email, emailVerified: true, createdAt: now, updatedAt: now }))));
    // The stub session token of the child ("s-" + user id) must exist in the database for app_enter_tenant_scope.
    await ownerTx(coA, (tx) =>
      tx.insert(session).values(
        [adminA, memberA, invitee, otherUser, racer].map((id) => ({
          id: `s-${id}`,
          token: `s-${id}`,
          userId: id,
          expiresAt: new Date(now.getTime() + 2 * 60 * 60 * 1000),
          createdAt: now,
          updatedAt: now,
        })),
      ),
    );
    await ownerInsertManagementCompanies({ id: mcId, legalName: "Invitation test" });
    await ownerInsertCoproperties([
      { id: coA, managementCompanyId: mcId, displayName: "Conjunto Invitaciones A", countryCode: "EC" },
      { id: coB, managementCompanyId: mcId, displayName: "Conjunto Invitaciones B", countryCode: "CO" },
    ]);
    // The production guard grants the scope only through an ACTIVE link (P0, 0085); accept inserts under it too.
    await ownerLinkActive(coA, mcId);
    await ownerLinkActive(coB, mcId);
    for (const row of [
      { userId: adminA, copropertyId: coA, managementCompanyId: mcId, roles: ["admin_ph"] },
      { userId: memberA, copropertyId: coA, managementCompanyId: mcId, roles: ["copropietario"] },
    ]) {
      await ownerTx(row.copropertyId, (tx) => tx.insert(memberships).values(row));
    }
    const seed = (email: string, token: string, expiresAt: Date) => ({
      copropertyId: coA,
      managementCompanyId: mcId,
      email,
      roles: ["residente"],
      tokenHash: hashInvitationToken(token),
      status: "pending",
      expiresAt,
      createdBy: adminA,
    });
    for (const row of [
      seed(expiredEmail, expiredToken, past),
      { ...seed(expiredEmail, sweptToken, past), status: "expired" },
      seed(memberEmail, memberToken, future),
      seed(raceEmail, raceToken, future),
    ]) {
      await ownerTx(row.copropertyId, (tx) => tx.insert(membershipInvitations).values(row));
    }
    stepsStartedAtMs = Date.now();
    results = await runSteps();
    race = await runRace();
    stepsFinishedAtMs = Date.now();
  });

  afterAll(async () => {
    await ownerTx(coA, (tx) => tx.delete(user).where(inArray(user.id, [adminA, memberA, invitee, otherUser, racer])));
  });

  test("create returns 201 with the token once, expiry 7 days out, and stores only the hash", async () => {
    expect(results["create"]?.status).toBe(201);
    const token = results["create"]?.body.invitation_token as string;
    expect(token.length).toBeGreaterThanOrEqual(40);
    const expiresAt = new Date(results["create"]?.body.expires_at as string).getTime();
    // Deterministic bracket (RF-099, #371): the server stamped expiry = create-time + 7 days, and the
    // create step ran between stepsStartedAtMs and stepsFinishedAtMs, so the expiry must lie in that
    // shifted window (1 s slack for serialization rounding). No tolerance to tune: a slow suite widens
    // the bracket itself instead of drifting out of a fixed one.
    const weekMs = 7 * 24 * 60 * 60 * 1000;
    expect(expiresAt).toBeGreaterThanOrEqual(stepsStartedAtMs + weekMs - 1_000);
    expect(expiresAt).toBeLessThanOrEqual(stepsFinishedAtMs + weekMs + 1_000);
    const [row] = await ownerTx(coA, (tx) => tx
      .select({ tokenHash: membershipInvitations.tokenHash })
      .from(membershipInvitations)
      .where(eq(membershipInvitations.tokenHash, hashInvitationToken(token))));
    expect(row?.tokenHash).toBe(hashInvitationToken(token));
    expect(row?.tokenHash).not.toBe(token);
  });

  test("create sends the invitation e-mail with the token link and the role label in es-CO", async () => {
    const token = results["create"]?.body.invitation_token as string;
    const outbox = (await readFile(env.EMAIL_OUTBOX_FILE, "utf8")).trim().split("\n");
    const sent = outbox
      .map((line) => JSON.parse(line) as { to: string; text: string; invitationUrl?: string })
      .filter((mail) => mail.to === inviteeEmail)
      .at(-1);
    expect(sent?.invitationUrl).toBe(`${env.WEB_ORIGIN}/invitacion?token=${encodeURIComponent(token)}`);
    expect(sent?.text).toContain("Residente");
  });

  test("a second live invitation for the same e-mail is rejected", () => {
    expect(results["create duplicate pending"]).toMatchObject({
      status: 409,
      body: { error: "invitation_pending" },
    });
  });

  test("only admin_ph creates invitations; platform_operator is not invitable", () => {
    expect(results["create by non-admin"]).toMatchObject({ status: 403, body: { error: "forbidden_role" } });
    expect(results["create with platform role"]?.status).toBe(400);
  });

  test("accept is refused without a verified e-mail", () => {
    expect(results["accept unverified e-mail"]).toMatchObject({ status: 403, body: { error: "email_not_verified" } });
  });

  test("accept by a different e-mail is refused", () => {
    expect(results["accept other e-mail"]).toMatchObject({ status: 404, body: { error: "invitation_not_found" } });
  });

  test("unknown, expired, and already-used tokens get 404, 410, 409", () => {
    expect(results["accept unknown token"]?.status).toBe(404);
    expect(results["accept expired"]).toMatchObject({ status: 410, body: { error: "invitation_expired" } });
    expect(results["accept again"]).toMatchObject({ status: 409, body: { error: "invitation_not_pending" } });
    expect(results["accept swept"]).toMatchObject({ status: 410, body: { error: "invitation_expired" } });
  });

  test("accept by a verified invitee creates the membership, marks the invitation accepted, and audits it", async () => {
    expect(results["accept ok"]).toMatchObject({ status: 201, body: { coproperty_id: coA, roles: ["residente"] } });
    const [m] = await ownerTx(coA, (tx) => tx
      .select({ roles: memberships.roles })
      .from(memberships)
      .where(and(eq(memberships.userId, invitee), eq(memberships.copropertyId, coA))));
    expect(m?.roles).toEqual(["residente"]);
    const [inv] = await ownerTx(coA, (tx) => tx
      .select({ status: membershipInvitations.status, acceptedBy: membershipInvitations.acceptedBy })
      .from(membershipInvitations)
      .where(eq(membershipInvitations.email, inviteeEmail)));
    expect(inv).toEqual({ status: "accepted", acceptedBy: invitee });
  });

  test("accept by an existing member is refused and rolls back: the invitation stays pending", async () => {
    expect(results["accept already member"]).toMatchObject({ status: 409, body: { error: "membership_exists" } });
    const [inv] = await ownerTx(coA, (tx) => tx
      .select({ status: membershipInvitations.status })
      .from(membershipInvitations)
      .where(eq(membershipInvitations.email, memberEmail)));
    expect(inv?.status).toBe("pending");
  });

  test("accept without a session is 401", () => {
    expect(results["accept without session"]).toMatchObject({ status: 401, body: { error: "unauthenticated" } });
  });

  test("two concurrent accepts of one token: exactly one membership, one 201 and one 409", async () => {
    const statuses = race.map((r) => r.status).sort();
    expect(statuses).toEqual([201, 409]);
    expect(race.find((r) => r.status === 409)?.body.error).toBe("invitation_not_pending");
    const rows = await ownerTx(coA, (tx) => tx
      .select({ userId: memberships.userId })
      .from(memberships)
      .where(and(eq(memberships.userId, racer), eq(memberships.copropertyId, coA))));
    expect(rows).toHaveLength(1);
  });

  test("a non-member switch is 403 and writes no audit row", () => {
    expect(results["switch by non-member"]).toMatchObject({ status: 403, body: { error: "forbidden_coproperty" } });
  });

  test("a member switch returns 200; a switch without session is 401", () => {
    expect(results["switch by member"]?.status).toBe(200);
    expect(results["switch without session"]?.status).toBe(401);
  });

  test("audit trail of coproperty A holds exactly the three successful actions, with country and actor", async () => {
    const rows = await withTenantContext(
      { userId: adminA, copropertyId: coA, managementCompanyId: mcId },
      (tx) =>
        tx
          .select({ action: accessAuditLog.action, userId: accessAuditLog.userId, countryCode: accessAuditLog.countryCode })
          .from(accessAuditLog)
          .where(eq(accessAuditLog.copropertyId, coA))
          .orderBy(asc(accessAuditLog.occurredAt)),
    );
    // The race runs after the sequential steps, so compare the multiset of actions. The losing race request rolled back.
    expect(rows.map((r) => r.action).sort()).toEqual([
      "coproperty.switch",
      "invitation.accept",
      "invitation.accept",
      "invitation.create",
    ]);
    const accepted = rows.filter((r) => r.action === "invitation.accept");
    expect(accepted.map((r) => r.userId).sort()).toEqual([invitee, racer].sort());
    expect(rows.every((r) => r.countryCode === "EC")).toBe(true);
    expect(rows.find((r) => r.action === "coproperty.switch")?.userId).toBe(invitee);
  });

  test("RLS: coproperty B context sees no rows of coproperty A in invitations or audit", async () => {
    const scope = { userId: adminA, copropertyId: coB, managementCompanyId: mcId };
    const audit = await withTenantContext(scope, (tx) => tx.select().from(accessAuditLog));
    const invs = await withTenantContext(scope, (tx) => tx.select().from(membershipInvitations));
    expect(audit.filter((r) => r.copropertyId === coA)).toEqual([]);
    expect(invs.filter((r) => r.copropertyId === coA)).toEqual([]);
  });

  test("the non-member's attempt on B left no audit row", async () => {
    const rows = await withTenantContext(
      { userId: adminA, copropertyId: coB, managementCompanyId: mcId },
      (tx) => tx.select().from(accessAuditLog).where(eq(accessAuditLog.copropertyId, coB)),
    );
    expect(rows).toEqual([]);
  });

  test("a terminal invitation cannot change state, even from the table owner", async () => {
    // db connects as the owner, so the column grant does not apply: only the 0011 state guard does.
    const message = await ownerTx(coA, (tx) => tx
      .update(membershipInvitations)
      .set({ status: "pending" })
      .where(eq(membershipInvitations.email, inviteeEmail))
    ).then(
      () => "",
      (err: { cause?: { message?: string }; message: string }) => err.cause?.message ?? err.message,
    );
    expect(message).toContain("state is terminal");
    const [inv] = await ownerTx(coA, (tx) => tx
      .select({ status: membershipInvitations.status })
      .from(membershipInvitations)
      .where(eq(membershipInvitations.email, inviteeEmail)));
    expect(inv?.status).toBe("accepted");
  });

  test("the app role cannot UPDATE or DELETE access_audit_log", async () => {
    const scope = { userId: adminA, copropertyId: coA, managementCompanyId: mcId };
    const text = async (run: () => Promise<unknown>): Promise<string> => {
      try {
        await run();
      } catch (err) {
        // drizzle wraps the driver error ("Failed query: ..."); the server message is in the cause chain.
        let out = "";
        for (let cur: unknown = err; cur; cur = (cur as { cause?: unknown }).cause) {
          out += String((cur as { message?: unknown }).message ?? cur) + "\n";
        }
        return out;
      }
      return "no error";
    };
    expect(
      await text(() =>
        withTenantContext(scope, (tx) =>
          tx.update(accessAuditLog).set({ action: "coproperty.switch" }).where(eq(accessAuditLog.copropertyId, coA)),
        ),
      ),
    ).toMatch(/permission denied/);
    expect(
      await text(() => withTenantContext(scope, (tx) => tx.delete(accessAuditLog).where(eq(accessAuditLog.copropertyId, coA)))),
    ).toMatch(/permission denied/);
  });

  test("the append-only trigger blocks UPDATE and DELETE even for the table owner", async () => {
    // `db` connects as the owner (no SET ROLE), so grants do not apply; only the trigger does.
    const text = async (run: () => Promise<unknown>): Promise<string> => {
      try {
        await run();
      } catch (err) {
        let out = "";
        for (let cur: unknown = err; cur; cur = (cur as { cause?: unknown }).cause) {
          out += String((cur as { message?: unknown }).message ?? cur) + "\n";
        }
        return out;
      }
      return "no error";
    };
    expect(
      await text(() => ownerTx(coA, (tx) => tx.update(accessAuditLog).set({ action: "coproperty.switch" }).where(eq(accessAuditLog.copropertyId, coA)))),
    ).toContain("access_audit_log is append-only");
    expect(await text(() => ownerTx(coA, (tx) => tx.delete(accessAuditLog).where(eq(accessAuditLog.copropertyId, coA))))).toContain(
      "access_audit_log is append-only",
    );
  });
});
