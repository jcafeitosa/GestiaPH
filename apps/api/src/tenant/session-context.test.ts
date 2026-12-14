// ADR-036 stage 2 (B') slice, M43 #557: app_enter_session_context derives the tenant context from the
// opaque session token inside the database. Real Postgres (TEST_DATABASE_URL, migrations applied);
// skipped without it.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { eq, sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { coproperties, copropertyManagements, managementCompanies, memberships, session, user } from "../db/schema.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerLinkActive, ownerTx } from "./owner-write.ts";
import { enterAppRole } from "./rls.ts";
import { enterSessionContext } from "./session-context.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe("enterSessionContext error handling", () => {
  test("a driver failure is rethrown without the session token or the statement", async () => {
    const token = `secret-${crypto.randomUUID()}`;
    const tx = {
      execute: async () => {
        throw Object.assign(new Error(`Failed query: select app_enter_session_context($1)\nparams: ${token}`), {
          cause: { code: "28P01" },
        });
      },
    } as unknown as Parameters<typeof enterSessionContext>[0];
    let caught: unknown;
    try {
      await enterSessionContext(tx, token, crypto.randomUUID());
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toBe("app_enter_session_context failed (28P01)");
    expect((caught as Error).message).not.toContain(token);
    expect(String((caught as Error).stack)).not.toContain(token);
  });
});

describe.skipIf(!enabled)("app_enter_session_context (B' slice, Postgres)", () => {
  const mcId = crypto.randomUUID();
  const coA = crypto.randomUUID();
  const coB = crypto.randomUUID();
  const coNoLink = crypto.randomUUID();
  const userId = crypto.randomUUID();
  const userNoMembership = crypto.randomUUID();
  const now = new Date();
  const later = new Date(now.getTime() + 60 * 60 * 1000);
  const past = new Date(now.getTime() - 60 * 60 * 1000);
  const token = `token-${crypto.randomUUID()}`;
  const expiredToken = `token-${crypto.randomUUID()}`;
  const tokenNoMembership = `token-${crypto.randomUUID()}`;

  const insertSession = (id: string, sessionToken: string, ownerId: string, expiresAt: Date) =>
    db.insert(session).values({
      id,
      token: sessionToken,
      userId: ownerId,
      expiresAt,
      createdAt: now,
      updatedAt: now,
    });

  beforeAll(async () => {
    await db.insert(user).values([
      { id: userId, name: "B' user", email: `${userId}@test.local`, emailVerified: false, createdAt: now, updatedAt: now },
      {
        id: userNoMembership,
        name: "B' user without membership",
        email: `${userNoMembership}@test.local`,
        emailVerified: false,
        createdAt: now,
        updatedAt: now,
      },
    ]);
    await insertSession(crypto.randomUUID(), token, userId, later);
    await insertSession(crypto.randomUUID(), expiredToken, userId, past);
    await insertSession(crypto.randomUUID(), tokenNoMembership, userNoMembership, later);
    await ownerInsertManagementCompanies({ id: mcId, legalName: "B' test" });
    await ownerInsertCoproperties([
      { id: coA, managementCompanyId: mcId, displayName: "B' A", countryCode: "CO" },
      { id: coB, managementCompanyId: mcId, displayName: "B' B", countryCode: "CO" },
      { id: coNoLink, managementCompanyId: mcId, displayName: "B' no link", countryCode: "CO" },
    ]);
    await ownerLinkActive(coA, mcId);
    await ownerLinkActive(coB, mcId);
    // coNoLink starts with a link so the membership can be created (0085), then the link is terminated:
    // the membership stays, the ACTIVE link does not.
    await ownerLinkActive(coNoLink, mcId);
    for (const row of [
      { userId, copropertyId: coA, managementCompanyId: mcId, roles: ["copropietario"] },
      { userId, copropertyId: coNoLink, managementCompanyId: mcId, roles: ["copropietario"] },
    ]) {
      await ownerTx(row.copropertyId, (tx) => tx.insert(memberships).values(row));
    }
    await ownerTx(coNoLink, (tx) =>
      tx
        .update(copropertyManagements)
        .set({ status: "TERMINATED", endedAt: now })
        .where(eq(copropertyManagements.copropertyId, coNoLink)),
    );
  });

  afterAll(async () => {
    await db.delete(user).where(sql`id in (${userId}, ${userNoMembership})`);
    await db.delete(managementCompanies).where(eq(managementCompanies.id, mcId));
  });

  const gucs = (tx: Parameters<Parameters<typeof db.transaction>[0]>[0]) =>
    tx.execute<{ u: string | null; c: string | null; m: string | null }>(
      sql`select nullif(current_setting('app.user_id', true), '') as u,
                 nullif(current_setting('app.coproperty_id', true), '') as c,
                 nullif(current_setting('app.management_company_id', true), '') as m`,
    );

  test("a valid token enters the derived scope and the tenant policies see only that coproperty", async () => {
    const result = await db.transaction(async (tx) => {
      await enterAppRole(tx);
      const scope = await enterSessionContext(tx, token, coA);
      const [guc] = await gucs(tx);
      const visible = await tx.select({ id: coproperties.id }).from(coproperties);
      return { scope, guc, visible: visible.map((r) => r.id) };
    });
    expect(result.scope).toEqual({ userId, copropertyId: coA, managementCompanyId: mcId });
    expect(result.guc).toEqual({ u: userId, c: coA, m: mcId });
    expect(result.visible).toEqual([coA]);
  });

  test("the same token for another coproperty without membership is refused and sets nothing", async () => {
    const result = await db.transaction(async (tx) => {
      await enterAppRole(tx);
      const scope = await enterSessionContext(tx, token, coB);
      const [guc] = await gucs(tx);
      return { scope, guc };
    });
    expect(result.scope).toBeNull();
    expect(result.guc).toEqual({ u: null, c: null, m: null });
  });

  test("an expired token is refused and sets nothing", async () => {
    const result = await db.transaction(async (tx) => {
      await enterAppRole(tx);
      const scope = await enterSessionContext(tx, expiredToken, coA);
      const [guc] = await gucs(tx);
      return { scope, guc };
    });
    expect(result.scope).toBeNull();
    expect(result.guc).toEqual({ u: null, c: null, m: null });
  });

  test("a membership without an ACTIVE management link is refused and sets nothing", async () => {
    const result = await db.transaction(async (tx) => {
      await enterAppRole(tx);
      const scope = await enterSessionContext(tx, token, coNoLink);
      const [guc] = await gucs(tx);
      return { scope, guc };
    });
    expect(result.scope).toBeNull();
    expect(result.guc).toEqual({ u: null, c: null, m: null });
  });

  test("a user without membership is refused", async () => {
    const scope = await db.transaction(async (tx) => {
      await enterAppRole(tx);
      return enterSessionContext(tx, tokenNoMembership, coA);
    });
    expect(scope).toBeNull();
  });

  test("an unknown or empty token is refused", async () => {
    for (const candidate of ["", `unknown-${crypto.randomUUID()}`]) {
      const scope = await db.transaction(async (tx) => {
        await enterAppRole(tx);
        return enterSessionContext(tx, candidate, coA);
      });
      expect(scope).toBeNull();
    }
  });

  test("the app role cannot read the session table directly: the token check is inside the definer function", async () => {
    const denied = await db.transaction(async (tx) => {
      await enterAppRole(tx);
      try {
        // A savepoint keeps the outer transaction usable after the refused statement.
        await tx.transaction(async (sub) => {
          await sub.execute(sql`select token from "session" limit 1`);
        });
        return null;
      } catch (err) {
        const parts: string[] = [];
        let current = err as { code?: unknown; errno?: unknown; message?: unknown; cause?: unknown } | undefined;
        while (current) {
          for (const value of [current.code, current.errno, current.message]) {
            if (value !== undefined) parts.push(String(value));
          }
          current = current.cause as typeof current;
        }
        return parts.join(" | ");
      }
    });
    expect(denied).toMatch(/42501|permission denied/);
  });
});
