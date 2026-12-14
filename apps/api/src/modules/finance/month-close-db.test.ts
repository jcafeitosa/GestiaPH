// #402 month-close over HTTP with Postgres: the checklist reads the persisted payment intents of the period
// under RLS, and never fabricates bank or ledger checks. Without TEST_DATABASE_URL: skipped.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { user } from "../../db/auth-schema.ts";
import { db } from "../../db/client.ts";
import { paymentIntents } from "../../db/schema.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../../tenant/owner-write.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_BETA,
} from "../../tenant/dev-store.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("month-close (Postgres)", () => {
  const app = createApp();
  const tag = crypto.randomUUID().slice(0, 8);
  const creatorId = crypto.randomUUID();
  // Per-run period: the test database is not reset between runs, so no run sees another run's intents.
  const year = 2060 + Math.floor(Math.random() * 40);
  const period = `${year}-${String(1 + Math.floor(Math.random() * 12)).padStart(2, "0")}`;
  const createdAt = new Date(`${period}-15T12:00:00.000-05:00`);
  const refA = (n: number) => `MC-${tag}-A-${n}`;
  const refB = (n: number) => `MC-${tag}-B-${n}`;

  function call(userId: string, copropertyId: string, path: string) {
    return app.handle(
      new Request(`http://localhost${path}`, {
        method: "GET",
        headers: { "x-coproperty-id": copropertyId, "x-dev-user-id": userId },
      }),
    );
  }

  function insertIntent(copropertyId: string, reference: string, amountInCents: bigint, status: string) {
    return ownerTx(copropertyId, (tx) =>
      tx.insert(paymentIntents).values({
        copropertyId,
        reference,
        amountMinor: amountInCents,
        status,
        createdByUserId: creatorId,
        createdAt,
      }),
    );
  }

  beforeAll(async () => {
    // Self-contained fixtures: a fresh test database has no dev coproperties (onConflictDoNothing when it does).
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Dev fixtures" });
    await ownerInsertCoproperties([
      { id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Dev A", countryCode: "CO" },
      { id: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Dev B", countryCode: "CO" },
    ]);
    const now = new Date();
    await db.insert(user).values({
      id: creatorId,
      name: `month-close-${tag}`,
      email: `month-close-${tag}@test.local`,
      emailVerified: true,
      createdAt: now,
      updatedAt: now,
    });
    await insertIntent(DEV_COPROPERTY_A, refA(1), 10_000n, "approved");
    await insertIntent(DEV_COPROPERTY_A, refA(2), 5_000n, "pending");
    await insertIntent(DEV_COPROPERTY_B, refB(1), 99_000n, "approved");
  });

  afterAll(async () => {
    await ownerTx(DEV_COPROPERTY_A, (tx) => tx.execute(sql`delete from payment_intents where reference like ${`MC-${tag}-A-%`}`));
    await ownerTx(DEV_COPROPERTY_B, (tx) => tx.execute(sql`delete from payment_intents where reference like ${`MC-${tag}-B-%`}`));
    await db.delete(user).where(sql`id = ${creatorId}`);
  });

  test("a pending intent blocks Wompi matching and the close; bank and ledger stay false", async () => {
    const res = await call(DEV_USER_ALPHA, DEV_COPROPERTY_A, `/v1/finance/month-close?period=${period}`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      period,
      coproperty_id: DEV_COPROPERTY_A,
      bank_reconciled: false,
      wompi_matched: false,
      ledger_closed: false,
      closable: false,
      payments: {
        total: 2,
        pending: 1,
        approved: 1,
        declined: 0,
        voided: 0,
        error: 0,
        approved_cents: 10_000,
        pending_cents: 5_000,
      },
    });
  });

  test("after the pending intent settles, Wompi is matched but the month is still not closable", async () => {
    await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.execute(sql`update payment_intents set status = 'approved' where reference = ${refA(2)}`),
    );
    const res = await call(DEV_USER_ALPHA, DEV_COPROPERTY_A, `/v1/finance/month-close?period=${period}`);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      wompi_matched: true,
      bank_reconciled: false,
      ledger_closed: false,
      closable: false,
      payments: { total: 2, pending: 0, approved: 2, approved_cents: 15_000, pending_cents: 0 },
    });
  });

  test("tenant B sees only its own intents (RLS)", async () => {
    const res = await call(DEV_USER_BETA, DEV_COPROPERTY_B, `/v1/finance/month-close?period=${period}`);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      coproperty_id: DEV_COPROPERTY_B,
      wompi_matched: true,
      payments: { total: 1, approved: 1, approved_cents: 99_000 },
    });
  });

  test("a period without intents answers zeroes, not an error", async () => {
    const empty = `${year === 2099 ? 2098 : year + 1}-01`;
    const res = await call(DEV_USER_ALPHA, DEV_COPROPERTY_A, `/v1/finance/month-close?period=${empty}`);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ period: empty, wompi_matched: true, closable: false, payments: { total: 0 } });
  });
});
