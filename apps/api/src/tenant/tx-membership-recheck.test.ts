// GES-62 / #357 (RF-075), acceptance 2: TOCTOU between the membership check and the write.
// The scope is derived at the start of the request transaction (app_enter_tenant_scope). A revocation that commits
// before the write must not let the write through: the transaction re-checks the membership under FOR SHARE before it
// commits and refuses (tenant_scope_denied), so nothing of the request commits. Real Postgres (TEST_DATABASE_URL,
// migrations applied). Skipped without it.
import { describe, expect, test } from "bun:test";
import { and, eq, sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { session, user } from "../db/auth-schema.ts";
import { memberships } from "../db/schema.ts";
import { isTenantScopeDenied, withDerivedTenantScope } from "./rls.ts";
import {
  ownerInsertCoproperties,
  ownerInsertManagementCompanies,
  ownerLinkActive,
  ownerTx,
} from "./owner-write.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

/** A user with an opaque session token, an ACTIVE coproperty and an active membership of that user in it. */
async function seedActiveMembership() {
  const mcId = crypto.randomUUID();
  const coId = crypto.randomUUID();
  const userId = `toctou-${crypto.randomUUID()}`;
  const token = `token-${crypto.randomUUID()}`;
  const now = new Date();
  const displayName = `TOCTOU ${coId}`;

  await db.insert(user).values({
    id: userId,
    name: "TOCTOU",
    email: `${userId}@test.local`,
    emailVerified: false,
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(session).values({
    id: crypto.randomUUID(),
    token,
    userId,
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    createdAt: now,
    updatedAt: now,
  });
  await ownerInsertManagementCompanies({ id: mcId, legalName: "TOCTOU test" });
  await ownerInsertCoproperties({ id: coId, managementCompanyId: mcId, displayName, countryCode: "CO" });
  await ownerLinkActive(coId, mcId);
  await ownerTx(coId, (tx) =>
    tx.insert(memberships).values({ userId, copropertyId: coId, managementCompanyId: mcId, roles: ["admin_ph"] }),
  );
  return { userId, token, coId, displayName };
}

/** Revokes the membership on the owner connection; commits at once (another request's revocation). */
function revoke(userId: string, coId: string) {
  return ownerTx(coId, (owner) =>
    owner.delete(memberships).where(and(eq(memberships.userId, userId), eq(memberships.copropertyId, coId))),
  );
}

/** The display name as the owner sees it after a request, to check what committed. */
async function displayNameOf(coId: string): Promise<string | undefined> {
  const rows = (await ownerTx(coId, (tx) =>
    tx.execute(sql`select display_name from coproperties where id = ${coId}`),
  )) as unknown as Array<{ display_name: string }>;
  return rows[0]?.display_name;
}

describe.skipIf(!enabled)("membership re-check inside the request transaction (TOCTOU, #357)", () => {
  test("membership ativa no início da request, revogada antes da escrita → a escrita é recusada", async () => {
    const { userId, token, coId, displayName } = await seedActiveMembership();

    // 1. Membership active at the start of the request: the scope is derived for this coproperty.
    let startScope: { copropertyId: string } | undefined;
    let refusal: unknown;
    try {
      await withDerivedTenantScope(token, coId, async (tx, scope) => {
        startScope = scope;
        // 2. Revocation commits on another connection after the scope was derived and before the write.
        await revoke(userId, coId);
        // 3. The write under the tenant. It must be refused, not committed.
        await tx.execute(sql`update coproperties set display_name = ${"Escrita apos revogacao"} where id = ${coId}`);
      });
    } catch (err) {
      refusal = err;
    }

    expect(startScope?.copropertyId).toBe(coId);
    expect(refusal).toBeDefined();
    expect(isTenantScopeDenied(refusal)).toBe(true);

    // 4. Nothing of the refused request committed.
    expect(await displayNameOf(coId)).toBe(displayName);
  });

  test("membership ativa até o commit → a escrita é gravada (a re-checagem não bloqueia o caminho feliz)", async () => {
    const { token, coId } = await seedActiveMembership();
    const newName = `Escrita ok ${coId}`;

    await withDerivedTenantScope(token, coId, async (tx) => {
      await tx.execute(sql`update coproperties set display_name = ${newName} where id = ${coId}`);
    });

    expect(await displayNameOf(coId)).toBe(newName);
  });
});
