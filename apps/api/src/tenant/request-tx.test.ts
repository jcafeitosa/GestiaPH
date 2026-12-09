// Per-request tenant transaction against a real Postgres (TEST_DATABASE_URL, migrations applied).
// Skipped without TEST_DATABASE_URL.
import { describe, expect, test, beforeAll, afterAll } from "bun:test";
import { eq, sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { coproperties, managementCompanies, memberships, user } from "../db/schema.ts";
import { auth } from "../auth/auth.ts";
import { env } from "../env.ts";
import { withTenantRequest } from "./request-tx.ts";
import { handleTenantPing } from "./routes.ts";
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

  const signUp = async (email: string, name: string) => {
    const { headers, response } = await auth.api.signUpEmail({
      body: { email, password, name },
      returnHeaders: true,
    });
    const cookie = headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");
    return { id: response.user.id, cookie };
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

  const displayNameOf = async (id: string) => {
    const [row] = await db
      .select({ name: coproperties.displayName })
      .from(coproperties)
      .where(eq(coproperties.id, id));
    return row?.name;
  };

  beforeAll(async () => {
    const a = await signUp(emailA, "Req Tx A");
    const b = await signUp(emailB, "Req Tx B");
    userA = a.id;
    userB = b.id;
    cookieA = a.cookie;
    cookieB = b.cookie;

    await db.insert(managementCompanies).values({ id: mcId, legalName: "Req Tx test" });
    await db.insert(coproperties).values([
      { id: coA, managementCompanyId: mcId, displayName: "A" },
      { id: coB, managementCompanyId: mcId, displayName: "B" },
      { id: coW, managementCompanyId: mcId, displayName: "W" },
    ]);
    await db.insert(memberships).values([
      { userId: userA, copropertyId: coA, managementCompanyId: mcId, roles: ["copropietario"] },
      { userId: userA, copropertyId: coW, managementCompanyId: mcId, roles: ["copropietario"] },
      { userId: userB, copropertyId: coB, managementCompanyId: mcId, roles: ["copropietario"] },
    ]);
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

  test("concurrent requests on the pool never see another request's tenant", async () => {
    const plan: Array<{ cookie: string; co: string }> = [
      { cookie: cookieA, co: coA },
      { cookie: cookieB, co: coB },
      { cookie: cookieA, co: coA },
      { cookie: cookieB, co: coB },
      { cookie: cookieA, co: coA },
      { cookie: cookieB, co: coB },
      { cookie: cookieA, co: coA },
      { cookie: cookieB, co: coB },
    ];
    const results = await Promise.all(plan.map((p) => observed(p.cookie, p.co)));
    results.forEach((seen, i) => {
      const expected = plan[i]?.co;
      expect(seen.ctxCoproperty).toBe(expected ?? "");
      expect(seen.appCoproperty).toBe(expected ?? null);
      expect(seen.visible).toEqual([expected ?? ""]);
    });
  });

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

  test("GET /v1/tenant/ping resolves the membership and RLS session in one request", async () => {
    const res = await handleTenantPing(req(cookieA, coA));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({
      coproperty_id: coA,
      management_company_id: mcId,
      rls_session: { app_coproperty_id: coA, app_management_company_id: mcId, visible_coproperties: 1 },
    });
  });
});
