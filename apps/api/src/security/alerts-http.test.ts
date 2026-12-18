// HTTP-level tests for POST /v1/security/alerts (M65 slice 11): validation, identity, role gate for broadcasts,
// panic cooldown, and coproperty isolation. Gated on TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { and, desc, eq } from "drizzle-orm";
import { createApp } from "../app.ts";
import { db } from "../db/client.ts";
import { user } from "../db/auth-schema.ts";
import { securityAlerts } from "../db/schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_BETA,
  DEV_USER_DELTA,
  DEV_USER_EPSILON,
  DEV_USER_ZETA,
} from "../tenant/dev-store.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../tenant/owner-write.ts";
import { PANIC_COOLDOWN_SECONDS } from "./alert-rules.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const A = DEV_COPROPERTY_A;
const B = DEV_COPROPERTY_B;

describe.skipIf(!enabled)("POST /v1/security/alerts (HTTP, Postgres)", () => {
  const app = createApp();

  type Opts = { user?: string; copro?: string; body?: unknown; raw?: string };
  function post(path: string, opts: Opts): Promise<Response> {
    const headers = new Headers();
    if (opts.user) headers.set("x-dev-user-id", opts.user);
    if (opts.copro) headers.set("x-coproperty-id", opts.copro);
    const body = opts.raw !== undefined ? opts.raw : opts.body !== undefined ? JSON.stringify(opts.body) : undefined;
    if (body !== undefined) headers.set("content-type", "application/json");
    return Promise.resolve(app.handle(new Request(`http://localhost${path}`, { method: "POST", headers, body })));
  }
  const alerts = `/v1/security/alerts`;
  const asZeta = { user: DEV_USER_ZETA, copro: A };
  const asDelta = { user: DEV_USER_DELTA, copro: A };
  const asEpsilon = { user: DEV_USER_EPSILON, copro: A };

  // Each run has its own message text, so rows from this run are easy to find.
  const RUN = crypto.randomUUID().slice(0, 8);

  /** Waits out a panic cooldown left by an earlier run, so the cooldown assertions do not depend on timing. */
  async function clearPanicCooldown(userId: string): Promise<void> {
    const [last] = await ownerTx(A, (tx) =>
      tx
        .select({ createdAt: securityAlerts.createdAt })
        .from(securityAlerts)
        .where(and(eq(securityAlerts.raisedByUserId, userId), eq(securityAlerts.kind, "panic")))
        .orderBy(desc(securityAlerts.createdAt))
        .limit(1),
    );
    if (!last) return;
    const waitMs = last.createdAt.getTime() + PANIC_COOLDOWN_SECONDS * 1000 - Date.now();
    if (waitMs > 0) await new Promise((resolve) => setTimeout(resolve, waitMs + 50));
  }

  beforeAll(async () => {
    const now = new Date();
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." });
    await ownerInsertCoproperties([
        { id: A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
        { id: B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
      ]);
    for (const id of [DEV_USER_BETA, DEV_USER_DELTA, DEV_USER_EPSILON, DEV_USER_ZETA]) {
      await db
        .insert(user)
        .values({ id, name: "alerts-http", email: `${id}@test.local`, emailVerified: false, createdAt: now, updatedAt: now })
        .onConflictDoNothing();
    }
    // Epsilon and Zeta panic in these tests; wait out any cooldown from an earlier run first.
    await clearPanicCooldown(DEV_USER_EPSILON);
    await clearPanicCooldown(DEV_USER_ZETA);
    // The cooldown is up to PANIC_COOLDOWN_SECONDS (30 s), longer than the default 5 s hook timeout.
  }, PANIC_COOLDOWN_SECONDS * 1000 + 30_000);

  test("a panic by any member of the coproperty is 201, with the alert id and kind", async () => {
    const res = await post(alerts, { ...asEpsilon, body: { kind: "panic", location: `Torre 2 ${RUN}` } });
    expect(res.status).toBe(201);
    const body = (await res.json()) as { id: string; kind: string; createdAt: string };
    expect(body.kind).toBe("panic");
    expect(typeof body.id).toBe("string");
    const [row] = await ownerTx(A, (tx) => tx.select().from(securityAlerts).where(eq(securityAlerts.id, body.id)));
    expect(row?.raisedByUserId).toBe(DEV_USER_EPSILON);
    expect(row?.location).toBe(`Torre 2 ${RUN}`);
    expect(row?.message).toBeNull();
  });

  test("a second panic by the same user inside the cooldown is 429 panic_cooldown", async () => {
    const res = await post(alerts, { ...asEpsilon, body: { kind: "panic" } });
    expect(res.status).toBe(429);
    expect(((await res.json()) as { error: string }).error).toBe("panic_cooldown");
  });

  test("a resident may press panic (201), but may not broadcast (403 forbidden_role)", async () => {
    expect((await post(alerts, { ...asZeta, body: { kind: "panic" } })).status).toBe(201);
    const res = await post(alerts, { ...asZeta, body: { kind: "emergency_broadcast", message: `Evacuar ${RUN}` } });
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: string }).error).toBe("forbidden_role");
  });

  test("a revisor fiscal (not porteria, staff or admin) may not broadcast (403)", async () => {
    const res = await post(alerts, { ...asEpsilon, body: { kind: "emergency_broadcast", message: `Aviso ${RUN}` } });
    expect(res.status).toBe(403);
  });

  test("a porteria user broadcasts to the coproperty (201)", async () => {
    const res = await post(alerts, { ...asDelta, body: { kind: "emergency_broadcast", message: `Corte de agua ${RUN}` } });
    expect(res.status).toBe(201);
    const body = (await res.json()) as { id: string; kind: string };
    expect(body.kind).toBe("emergency_broadcast");
    const [row] = await ownerTx(A, (tx) => tx.select().from(securityAlerts).where(eq(securityAlerts.id, body.id)));
    expect(row?.message).toBe(`Corte de agua ${RUN}`);
  });

  test("body validation: unknown kind 422, broadcast without message 422 message_required, long message 422, bad JSON 400", async () => {
    expect((await post(alerts, { ...asDelta, body: { kind: "fire" } })).status).toBe(422);
    const noMsg = await post(alerts, { ...asDelta, body: { kind: "emergency_broadcast", message: "   " } });
    expect(noMsg.status).toBe(422);
    expect(((await noMsg.json()) as { error: string }).error).toBe("message_required");
    const long = await post(alerts, { ...asDelta, body: { kind: "emergency_broadcast", message: "x".repeat(281) } });
    expect(long.status).toBe(422);
    expect((await post(alerts, { ...asDelta, body: { kind: "panic", message: 42 } })).status).toBe(422);
    expect((await post(alerts, { ...asDelta, raw: "{oops" })).status).toBe(400);
  });

  test("no dev identity header is 401; no coproperty header is 400", async () => {
    expect((await post(alerts, { copro: A, body: { kind: "panic" } })).status).toBe(401);
    expect((await post(alerts, { user: DEV_USER_DELTA, body: { kind: "panic" } })).status).toBe(400);
  });

  test("a user of B cannot raise an alert in A (403 forbiddenCoproperty) and nothing is written", async () => {
    const before = await ownerTx(A, (tx) => tx.select({ id: securityAlerts.id }).from(securityAlerts));
    const res = await post(alerts, { user: DEV_USER_BETA, copro: A, body: { kind: "emergency_broadcast", message: `Intruso ${RUN}` } });
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: string }).error).toBe("forbidden_coproperty");
    const after = await ownerTx(A, (tx) => tx.select({ id: securityAlerts.id }).from(securityAlerts));
    expect(after.length).toBe(before.length);
  });

  test("an alert raised in B is invisible from A", async () => {
    const res = await post(alerts, { user: DEV_USER_BETA, copro: B, body: { kind: "emergency_broadcast", message: `Aviso B ${RUN}` } });
    expect(res.status).toBe(201);
    const { id } = (await res.json()) as { id: string };
    const seenByA = await ownerTx(A, (tx) => tx.select({ id: securityAlerts.id }).from(securityAlerts).where(eq(securityAlerts.id, id)));
    expect(seenByA).toEqual([]);
    const seenByB = await ownerTx(B, (tx) => tx.select({ id: securityAlerts.id }).from(securityAlerts).where(eq(securityAlerts.id, id)));
    expect(seenByB.length).toBe(1);
  });
});
