// Per-request tenant transaction against a real Postgres (TEST_DATABASE_URL, migrations applied).
// Skipped without TEST_DATABASE_URL.
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerLinkActive, ownerTx } from "./owner-write.ts";
import { describe, expect, test, beforeAll, afterAll } from "bun:test";
import { eq, sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { coproperties, managementCompanies, memberships, user } from "../db/schema.ts";
import { auth } from "../auth/auth.ts";
import { env } from "../env.ts";
import { withTenantRequest } from "./request-tx.ts";
import type { DbTx } from "./rls.ts";
import type { TenantContext } from "./types.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

type Observed = {
  ctxCoproperty: string;
  role: string;
  appCoproperty: string | null;
  visible: string[];
};

const probe = async (tx: DbTx, ctx: TenantContext): Promise<Observed> => {
  const [who] = await tx.execute<{ role: string; co: string | null }>(
    sql`select current_user as role, current_setting('app.coproperty_id', true) as co`,
  );
  const rows = await tx.select({ id: coproperties.id }).from(coproperties);
  return {
    ctxCoproperty: ctx.copropertyId,
    role: who?.role ?? "",
    appCoproperty: who?.co ?? null,
    visible: rows.map((r) => r.id),
  };
};

describe.skipIf(!enabled)("per-request tenant transaction (Postgres)", () => {
  const mcId = crypto.randomUUID();
  const coA = crypto.randomUUID();
  const coB = crypto.randomUUID();
  const coW = crypto.randomUUID();
  const emailA = `req-tx-a-${crypto.randomUUID()}@test.local`;
  const emailB = `req-tx-b-${crypto.randomUUID()}@test.local`;
  const password = "req-tx-password-123";
  let userA = "";
  let userB = "";
  let cookieA = "";
  let cookieB = "";

  // requireEmailVerification is on: sign-up alone yields no session. Verify the account, then sign in.
  const signUp = async (email: string, name: string) => {
    const created = await auth.api.signUpEmail({ body: { email, password, name } });
    await db.update(user).set({ emailVerified: true }).where(eq(user.id, created.user.id));
    const { headers } = await auth.api.signInEmail({
      body: { email, password },
      returnHeaders: true,
    });
    const cookie = headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");
    return { id: created.user.id, cookie };
  };

  const req = (cookie: string, coproperty: string) =>
    new Request(`${env.BETTER_AUTH_URL}/v1/tenant/ping`, {
      headers: { cookie, "x-coproperty-id": coproperty },
    });

  const observed = async (cookie: string, coproperty: string): Promise<Observed> => {
    const result = await withTenantRequest(req(cookie, coproperty), probe);
    if (result instanceof Response) throw new Error(`expected tenant transaction, got ${result.status}`);
    return result;
  };

  // Owner read under FORCE RLS: the coproperty's own scope is needed to see its row.
  const displayNameOf = (id: string) =>
    ownerTx(id, async (tx) => {
      const [row] = await tx.select({ name: coproperties.displayName }).from(coproperties).where(eq(coproperties.id, id));
      return row?.name;
    });

  beforeAll(async () => {
    const a = await signUp(emailA, "Req Tx A");
    const b = await signUp(emailB, "Req Tx B");
    userA = a.id;
    userB = b.id;
    cookieA = a.cookie;
    cookieB = b.cookie;

    await ownerInsertManagementCompanies({ id: mcId, legalName: "Req Tx test" });
    await ownerInsertCoproperties([
      { id: coA, managementCompanyId: mcId, displayName: "A", countryCode: "CO" },
      { id: coB, managementCompanyId: mcId, displayName: "B", countryCode: "CO" },
      { id: coW, managementCompanyId: mcId, displayName: "W", countryCode: "CO" },
    ]);
    // A membership may name the company only under an ACTIVE link (migration 0085, which binds the owner too).
    for (const co of [coA, coB, coW]) await ownerLinkActive(co, mcId);
    for (const row of [
      { userId: userA, copropertyId: coA, managementCompanyId: mcId, roles: ["copropietario"] },
      { userId: userA, copropertyId: coW, managementCompanyId: mcId, roles: ["copropietario"] },
      { userId: userB, copropertyId: coB, managementCompanyId: mcId, roles: ["copropietario"] },
    ]) {
      await ownerTx(row.copropertyId, (tx) => tx.insert(memberships).values(row));
    }
  });

  afterAll(async () => {
    await db.delete(managementCompanies).where(eq(managementCompanies.id, mcId));
    await db.delete(user).where(sql`id in (${userA}, ${userB})`);
  });

  test("handler runs as the RLS role with the tenant variables set and sees only its coproperty", async () => {
    const seen = await observed(cookieA, coA);
    expect(seen).toEqual({
      ctxCoproperty: coA,
      role: "gestiaph_app",
      appCoproperty: coA,
      visible: [coA],
    });
  });

  test("another tenant's coproperty gets 403 and the handler never runs", async () => {
    let ran = false;
    const res = await withTenantRequest(req(cookieA, coB), async () => {
      ran = true;
      return "unreachable";
    });
    expect(res instanceof Response ? res.status : null).toBe(403);
    expect(ran).toBe(false);
  });

  test("request without session gets 401 and the handler never runs", async () => {
    let ran = false;
    const res = await withTenantRequest(
      new Request(`${env.BETTER_AUTH_URL}/v1/tenant/ping`, { headers: { "x-coproperty-id": coA } }),
      async () => {
        ran = true;
        return "unreachable";
      },
    );
    expect(res instanceof Response ? res.status : null).toBe(401);
    expect(ran).toBe(false);
  });

  test("request without X-Coproperty-Id gets 400 and the handler never runs", async () => {
    let ran = false;
    const res = await withTenantRequest(
      new Request(`${env.BETTER_AUTH_URL}/v1/tenant/ping`, { headers: { cookie: cookieA } }),
      async () => {
        ran = true;
        return "unreachable";
      },
    );
    expect(res instanceof Response ? res.status : null).toBe(400);
    expect(ran).toBe(false);
  });

  test("handler error rolls back the whole request transaction", async () => {
    await expect(
      withTenantRequest(req(cookieA, coW), async (tx) => {
        await tx.update(coproperties).set({ displayName: "rolled back" }).where(eq(coproperties.id, coW));
        throw new Error("handler failed");
      }),
    ).rejects.toThrow("handler failed");
    expect(await displayNameOf(coW)).toBe("W");
  });

  test("handler success commits its writes", async () => {
    const res = await withTenantRequest(req(cookieA, coW), async (tx) => {
      await tx.update(coproperties).set({ displayName: "committed" }).where(eq(coproperties.id, coW));
      return Response.json({ ok: true });
    });
    expect(res instanceof Response ? res.status : null).toBe(200);
    expect(await displayNameOf(coW)).toBe("committed");
  });

  test("pool connections carry the server-side statement timeout (#288)", async () => {
    const rows = await db.execute<{ statement_timeout: string }>(sql`show statement_timeout`);
    expect(rows[0]?.statement_timeout).toBe("30s");
  });

  test("concurrent requests on the pool never see another request's tenant", async () => {
    // More requests than pool connections (max 10): the extra ones wait for a slot instead of deadlocking,
    // and a connection is never reused with another request's tenant settings.
    const plan: Array<{ cookie: string; co: string }> = Array.from({ length: 16 }, (_, i) =>
      i % 2 === 0 ? { cookie: cookieA, co: coA } : { cookie: cookieB, co: coB },
    );
    const results = await Promise.all(plan.map((p) => observed(p.cookie, p.co)));
    results.forEach((seen, i) => {
      const expected = plan[i]?.co;
      expect(seen.ctxCoproperty).toBe(expected ?? "");
      expect(seen.appCoproperty).toBe(expected ?? null);
      expect(seen.visible).toEqual([expected ?? ""]);
    });
  }, 30_000);

  test("tenant settings and role do not survive the transaction on the pool", async () => {
    await observed(cookieA, coA);
    const leftovers = await Promise.all(
      [0, 1, 2, 3].map(() =>
        db.execute<{ role: string; co: string | null }>(
          sql`select current_user as role, current_setting('app.coproperty_id', true) as co`,
        ),
      ),
    );
    for (const [row] of leftovers) {
      expect(row?.role).not.toBe("gestiaph_app");
      expect(row?.co ?? "").toBe("");
    }
  });
});
