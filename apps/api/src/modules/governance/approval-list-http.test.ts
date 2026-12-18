// M36 approval listing over HTTP with real Better Auth sessions and isolated synthetic Postgres fixtures.
// Runs only when TEST_DATABASE_URL points at a migrated test database.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { and, eq, inArray, sql } from "drizzle-orm";
import { auth } from "../../auth/auth.ts";
import { db } from "../../db/client.ts";
import { approval, coproperties, managementCompanies, memberships, user } from "../../db/schema.ts";
import { env } from "../../env.ts";
import { Role } from "../../auth/roles.ts";
import { probeProductionApp, type ProbeResponse } from "../../../test/prod-child.ts";
import { ownerInsertCopropertiesLinked, ownerInsertManagementCompanies, ownerTx } from "../../tenant/owner-write.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const copropertyId = crypto.randomUUID();
const managementCompanyId = crypto.randomUUID();
const approvalId = `approval-${crypto.randomUUID()}`;
const emails = [`m36-voter-${crypto.randomUUID()}@test.local`, `m36-reader-${crypto.randomUUID()}@test.local`];
const userIds: string[] = [];
const password = "m36-approval-http-test-2026!";
const path = "/v1/governance/approvals";
const tenantFixtureReady = { value: false };

async function createSession(email: string, name: string): Promise<{ userId: string; cookie: string }> {
  const created = await auth.api.signUpEmail({ body: { email, password, name } });
  userIds.push(created.user.id);
  await db.update(user).set({ emailVerified: true }).where(eq(user.id, created.user.id));

  const signedIn = await auth.api.signInEmail({ body: { email, password }, returnHeaders: true });
  const cookie = signedIn.headers
    .getSetCookie()
    .map((value) => value.split(";")[0] ?? "")
    .filter((value) => value.includes("=") && !value.endsWith("="))
    // The production child (probeProductionApp) runs with useSecureCookies, which prefixes the cookie name with __Secure-.
    // The session is created in this test process (non-secure), so we normalize the name for the prod child.
    .map((value) => (value.startsWith("gestiaph.") ? `__Secure-${value}` : value))
    .join("; ");
  if (!cookie) throw new Error(`Better Auth did not issue a session cookie for ${email}`);
  return { userId: created.user.id, cookie };
}

describe.skipIf(!enabled)("GET /v1/governance/approvals (HTTP, Better Auth + Postgres)", () => {
  let voterCookie = "";
  let readerCookie = "";
  let responses: Record<"voter" | "reader", ProbeResponse> | undefined;

  beforeAll(async () => {
    await ownerInsertManagementCompanies({ id: managementCompanyId, legalName: "M36 HTTP test" });
    await ownerInsertCopropertiesLinked({
      id: copropertyId,
      managementCompanyId,
      displayName: "M36 HTTP test coproperty",
      countryCode: "CO",
    });
    tenantFixtureReady.value = true;

    const voter = await createSession(emails[0]!, "M36 voter");
    const reader = await createSession(emails[1]!, "M36 reader");
    voterCookie = voter.cookie;
    readerCookie = reader.cookie;

    await ownerTx(copropertyId, async (tx) => {
      await tx.insert(memberships).values([
        { userId: voter.userId, copropertyId, managementCompanyId, roles: [Role.CONSEJERO] },
        { userId: reader.userId, copropertyId, managementCompanyId, roles: [Role.SECRETARIO_CONSEJO] },
      ]);
      await tx.insert(approval).values({
        id: approvalId,
        copropertyId,
        title: "Reparación del ascensor",
        amountMinor: 120_000,
        quorum: "double",
        votesRequired: 2,
        moduleRef: "M36",
      });
    });

    responses = await probeProductionApp(
      {
        voter: { path, headers: { cookie: voterCookie, "x-coproperty-id": copropertyId } },
        reader: { path, headers: { cookie: readerCookie, "x-coproperty-id": copropertyId } },
      },
      {
        // Production child: identity runs on its own gestiaph_auth pool, so AUTH_DATABASE_URL must carry that URL
        // (TEST_AUTH_DATABASE_URL, set by CI and scripts/test-db.sh); without it the child session lookup fails and
        // the route answers 500. Fallback to the owner TEST_DATABASE_URL covers local contexts without an auth pool
        // reaching only this child; the test process itself still needs TEST_AUTH_DATABASE_URL for its authDb.
        DATABASE_URL: process.env.TEST_DATABASE_URL!,
        AUTH_DATABASE_URL: process.env.TEST_AUTH_DATABASE_URL ?? process.env.TEST_DATABASE_URL!,
        BETTER_AUTH_SECRET: env.BETTER_AUTH_SECRET,
        BETTER_AUTH_URL: env.BETTER_AUTH_URL,
        WEB_ORIGIN: env.WEB_ORIGIN,
        GESTIAPH_E0_DEV_AUTH: "0",
      },
    );
  });

  afterAll(async () => {
    try {
      if (tenantFixtureReady.value) {
        await ownerTx(copropertyId, async (tx) => {
          await tx.delete(approval).where(and(eq(approval.copropertyId, copropertyId), eq(approval.id, approvalId)));
          if (userIds.length) {
            await tx.delete(memberships).where(
              and(eq(memberships.copropertyId, copropertyId), inArray(memberships.userId, userIds)),
            );
          }
        });
      }
    } finally {
      try {
        if (emails.length) await db.delete(user).where(inArray(user.email, emails));
      } finally {
        await db.transaction(async (tx) => {
          await tx.execute(sql`select set_config('app.coproperty_id', ${copropertyId}, true)`);
          await tx.execute(sql`select set_config('app.management_company_id', ${managementCompanyId}, true)`);
          await tx.delete(coproperties).where(eq(coproperties.id, copropertyId));
          await tx.delete(managementCompanies).where(eq(managementCompanies.id, managementCompanyId));
        });
      }
    }
  });

  test("returns the normal approval list and voter capability only to the voter", () => {
    if (!responses) throw new Error("HTTP responses were not captured");
    const expectedItems = [
      {
        id: approvalId,
        copropertyId,
        title: "Reparación del ascensor",
        amountMinor: 120_000,
        quorum: "double",
        votes_required: 2,
        votes_cast: 0,
        status: "pending",
        module_ref: "M36",
        mode: "DUAL",
        order: "sequential",
        subject_type: null,
        subject_id: null,
      },
    ];

    expect(responses.voter.status).toBe(200);
    expect(JSON.parse(responses.voter.body)).toEqual({ items: expectedItems, next_cursor: null, can_vote: true });
    expect(responses.reader.status).toBe(200);
    expect(JSON.parse(responses.reader.body)).toEqual({ items: expectedItems, next_cursor: null, can_vote: false });
  });
});
