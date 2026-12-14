// Wompi webhook settlement against a real Postgres: one approved transaction settles a
// charge once, redelivery is a duplicate, a divergent amount applies nothing, a declined
// transaction only updates the intent. Needs TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { and, eq } from "drizzle-orm";
import { db } from "../db/client.ts";
import { user } from "../db/auth-schema.ts";
import { billingCharges, eventStore, paymentAllocations, paymentIntents, paymentSettlements, units } from "../db/schema.ts";
import { DEV_MANAGEMENT_COMPANY_ID, DEV_USER_ALPHA } from "../tenant/dev-store.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../tenant/owner-write.ts";
import { paymentReference } from "./reference.ts";
import { settleWompiTransaction } from "./settlement.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const CO = crypto.randomUUID();

function token(): string {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
}

describe.skipIf(!DB_TESTS)("Wompi settlement → M8 ledger (Postgres)", () => {
  const unitId = crypto.randomUUID();

  beforeAll(async () => {
    await db.insert(user).values({
      id: DEV_USER_ALPHA,
      name: "Dev Alpha",
      email: "dev-alpha-settlement@example.test",
      emailVerified: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    }).onConflictDoNothing();
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." });
    await ownerInsertCoproperties([
      { id: CO, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Settlement", countryCode: "CO" },
    ]);
    await ownerTx(CO, (tx) =>
      tx.insert(units).values({
        id: unitId,
        copropertyId: CO,
        countryCode: "CO",
        unitCode: "A-101",
        unitType: "apartamento",
        kindCode: "apartamento",
      }).onConflictDoNothing(),
    );
  });

  async function seedChargeAndIntent(amountMinor: bigint, ref: string) {
    const chargeId = crypto.randomUUID();
    const intentId = crypto.randomUUID();
    await ownerTx(CO, async (tx) => {
      await tx.insert(billingCharges).values({
        id: chargeId,
        copropertyId: CO,
        countryCode: "CO",
        unitId,
        period: "2026-12-01",
        concept: `Cuota ${chargeId.slice(0, 8)}`,
        amountMinor,
        fundKind: "operativo",
        dueDate: "2026-12-15",
        createdBy: DEV_USER_ALPHA,
      });
      await tx.insert(paymentIntents).values({
        id: intentId,
        copropertyId: CO,
        reference: ref,
        amountMinor,
        status: "pending",
        unitId,
        createdByUserId: DEV_USER_ALPHA,
      });
    });
    return { chargeId, intentId };
  }

  test("an approved transaction settles the charge once and emits the event", async () => {
    const ref = paymentReference(CO, token());
    const { chargeId, intentId } = await seedChargeAndIntent(30_000_000n, ref);
    const transactionId = `tx-${crypto.randomUUID()}`;
    const first = await settleWompiTransaction({
      transactionId,
      reference: ref,
      amountMinor: 30_000_000n,
      status: "APPROVED",
    });
    expect(first.result).toBe("applied");
    if (first.result !== "applied") throw new Error("expected applied");
    expect(first.allocatedMinor).toBe(30_000_000n);
    expect(first.allocations).toBe(1);

    const charge = await ownerTx(CO, (tx) =>
      tx.select({ status: billingCharges.status }).from(billingCharges).where(eq(billingCharges.id, chargeId)),
    );
    expect(charge[0]?.status).toBe("settled");
    const intent = await ownerTx(CO, (tx) =>
      tx.select({ status: paymentIntents.status }).from(paymentIntents).where(eq(paymentIntents.id, intentId)),
    );
    expect(intent[0]?.status).toBe("approved");
    const events = await ownerTx(CO, (tx) =>
      tx
        .select({ type: eventStore.type })
        .from(eventStore)
        .where(and(eq(eventStore.copropertyId, CO), eq(eventStore.type, "finance.payment.confirmed.v1"))),
    );
    expect(events).toHaveLength(1);

    const again = await settleWompiTransaction({
      transactionId,
      reference: ref,
      amountMinor: 30_000_000n,
      status: "APPROVED",
    });
    expect(again.result).toBe("duplicate");
  });

  test("a divergent amount applies nothing and leaves the intent pending", async () => {
    const ref = paymentReference(CO, token());
    const { chargeId, intentId } = await seedChargeAndIntent(30_000_000n, ref);
    const outcome = await settleWompiTransaction({
      transactionId: `tx-${crypto.randomUUID()}`,
      reference: ref,
      amountMinor: 1n,
      status: "APPROVED",
    });
    expect(outcome.result).toBe("amount_mismatch");
    const charge = await ownerTx(CO, (tx) =>
      tx.select({ status: billingCharges.status }).from(billingCharges).where(eq(billingCharges.id, chargeId)),
    );
    expect(charge[0]?.status).toBe("open");
    const intent = await ownerTx(CO, (tx) =>
      tx.select({ status: paymentIntents.status }).from(paymentIntents).where(eq(paymentIntents.id, intentId)),
    );
    expect(intent[0]?.status).toBe("pending");
    const settlements = await ownerTx(CO, (tx) =>
      tx.select({ id: paymentSettlements.id }).from(paymentSettlements).where(eq(paymentSettlements.paymentIntentId, intentId)),
    );
    expect(settlements).toHaveLength(0);
  });

  test("a declined transaction updates the intent and creates no allocation", async () => {
    const ref = paymentReference(CO, token());
    const { chargeId, intentId } = await seedChargeAndIntent(30_000_000n, ref);
    const outcome = await settleWompiTransaction({
      transactionId: `tx-${crypto.randomUUID()}`,
      reference: ref,
      amountMinor: 30_000_000n,
      status: "DECLINED",
    });
    expect(outcome).toEqual({ result: "status_recorded", status: "declined" });
    const intent = await ownerTx(CO, (tx) =>
      tx.select({ status: paymentIntents.status }).from(paymentIntents).where(eq(paymentIntents.id, intentId)),
    );
    expect(intent[0]?.status).toBe("declined");
    const allocations = await ownerTx(CO, (tx) =>
      tx.select({ id: paymentAllocations.id }).from(paymentAllocations).where(eq(paymentAllocations.chargeId, chargeId)),
    );
    expect(allocations).toHaveLength(0);
  });

  test("an unknown reference or an unparseable one answers unknown_reference", async () => {
    const unknown = await settleWompiTransaction({
      transactionId: `tx-${crypto.randomUUID()}`,
      reference: paymentReference(CO, token()),
      amountMinor: 1n,
      status: "APPROVED",
    });
    expect(unknown.result).toBe("unknown_reference");
    const legacy = await settleWompiTransaction({
      transactionId: `tx-${crypto.randomUUID()}`,
      reference: "DEMO-CUOTA-2026-11-101-1",
      amountMinor: 1n,
      status: "APPROVED",
    });
    expect(legacy.result).toBe("unknown_reference");
  });
});
