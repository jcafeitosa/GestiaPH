// M8 ledger append-only (#401, RF-129) against a real Postgres: charges, settlements and
// allocations refuse UPDATE of their economic identity and DELETE for both the owner
// connection (guard trigger) and the app role (column grants), while the legitimate
// money flows keep working: INSERT, the settlement status/unapplied moves, and the
// reversal-by-new-row (estorno) with its compensating charge reopen. Needs TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { db } from "../db/client.ts";
import { user } from "../db/auth-schema.ts";
import { billingCharges, paymentAllocations, paymentIntents, paymentSettlements, units } from "../db/schema.ts";
import { DEV_MANAGEMENT_COMPANY_ID, DEV_USER_ALPHA } from "../tenant/dev-store.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../tenant/owner-write.ts";
import { withTenantContext, type TenantScope } from "../tenant/rls.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const CO = crypto.randomUUID();

describe.skipIf(!DB_TESTS)("M8 ledger append-only (Postgres, #401)", () => {
  const unitId = crypto.randomUUID();
  const scope: TenantScope = { userId: DEV_USER_ALPHA, copropertyId: CO, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID };

  beforeAll(async () => {
    await db.insert(user).values({
      id: DEV_USER_ALPHA,
      name: "Dev Alpha",
      email: "dev-alpha-appendonly@example.test",
      emailVerified: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    }).onConflictDoNothing();
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." });
    await ownerInsertCoproperties([
      { id: CO, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "AppendOnly", countryCode: "CO" },
    ]);
    await ownerTx(CO, (tx) =>
      tx.insert(units).values({
        id: unitId,
        copropertyId: CO,
        countryCode: "CO",
        unitCode: "A-401",
        unitType: "apartamento",
        kindCode: "apartamento",
      }).onConflictDoNothing(),
    );
  });

  async function insertCharge(amountMinor: bigint): Promise<string> {
    const chargeId = crypto.randomUUID();
    await withTenantContext(scope, (tx) =>
      tx.insert(billingCharges).values({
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
      }),
    );
    return chargeId;
  }

  async function insertSettlement(amountMinor: bigint): Promise<{ settlementId: string; intentId: string }> {
    const intentId = crypto.randomUUID();
    const settlementId = crypto.randomUUID();
    await ownerTx(CO, async (tx) => {
      await tx.insert(paymentIntents).values({
        id: intentId,
        copropertyId: CO,
        reference: `REF-${intentId}`,
        amountMinor,
        status: "approved",
        unitId,
        createdByUserId: DEV_USER_ALPHA,
      });
      await tx.insert(paymentSettlements).values({
        id: settlementId,
        copropertyId: CO,
        paymentIntentId: intentId,
        wompiTransactionId: `tx-${settlementId}`,
        amountMinor,
      });
    });
    return { settlementId, intentId };
  }

  test("billing_charge: INSERT ok, economic UPDATE and DELETE refused for app and owner, status flow stays open", async () => {
    const chargeId = await insertCharge(10_000_000n);

    // The economic identity of a posted charge is immutable, whoever asks.
    await expect(
      withTenantContext(scope, (tx) => tx.update(billingCharges).set({ amountMinor: 1n }).where(eq(billingCharges.id, chargeId))),
    ).rejects.toThrow();
    await expect(
      ownerTx(CO, (tx) => tx.update(billingCharges).set({ amountMinor: 1n }).where(eq(billingCharges.id, chargeId))),
    ).rejects.toThrow();
    await expect(
      withTenantContext(scope, (tx) => tx.update(billingCharges).set({ fundKind: "inversion" }).where(eq(billingCharges.id, chargeId))),
    ).rejects.toThrow();
    await expect(
      ownerTx(CO, (tx) => tx.update(billingCharges).set({ fundKind: "inversion" }).where(eq(billingCharges.id, chargeId))),
    ).rejects.toThrow();
    // Multi-column UPDATE cannot smuggle an economic column past the column
    // grant (app) or the guard trigger (owner) by bundling it with status.
    await expect(
      withTenantContext(scope, (tx) =>
        tx.update(billingCharges).set({ status: "settled", amountMinor: 1n }).where(eq(billingCharges.id, chargeId)),
      ),
    ).rejects.toThrow();
    await expect(
      ownerTx(CO, (tx) =>
        tx.update(billingCharges).set({ status: "settled", amountMinor: 1n }).where(eq(billingCharges.id, chargeId)),
      ),
    ).rejects.toThrow();
    await expect(
      withTenantContext(scope, (tx) => tx.delete(billingCharges).where(eq(billingCharges.id, chargeId))),
    ).rejects.toThrow();
    await expect(
      ownerTx(CO, (tx) => tx.delete(billingCharges).where(eq(billingCharges.id, chargeId))),
    ).rejects.toThrow();

    // Legitimate flow (settlement.ts): open -> settled. A void charge never reopens.
    await withTenantContext(scope, (tx) =>
      tx.update(billingCharges).set({ status: "settled" }).where(eq(billingCharges.id, chargeId)),
    );
    await expect(
      withTenantContext(scope, (tx) => tx.update(billingCharges).set({ status: "void" }).where(eq(billingCharges.id, chargeId))),
    ).rejects.toThrow();

    const voidId = await insertCharge(5_000_000n);
    await withTenantContext(scope, (tx) =>
      tx.update(billingCharges).set({ status: "void" }).where(eq(billingCharges.id, voidId)),
    );
    await expect(
      withTenantContext(scope, (tx) => tx.update(billingCharges).set({ status: "open" }).where(eq(billingCharges.id, voidId))),
    ).rejects.toThrow();

    const [row] = await ownerTx(CO, (tx) => tx.select().from(billingCharges).where(eq(billingCharges.id, chargeId)));
    expect(row?.amountMinor).toBe(10_000_000n);
    expect(row?.fundKind).toBe("operativo");
    expect(row?.status).toBe("settled");
  });

  test("payment_settlement: INSERT ok, economic UPDATE and DELETE refused, unapplied/status flow stays open", async () => {
    const { settlementId } = await insertSettlement(30_000_000n);

    await expect(
      withTenantContext(scope, (tx) =>
        tx.update(paymentSettlements).set({ amountMinor: 1n }).where(eq(paymentSettlements.id, settlementId)),
      ),
    ).rejects.toThrow();
    await expect(
      ownerTx(CO, (tx) => tx.update(paymentSettlements).set({ wompiTransactionId: "tx-otro" }).where(eq(paymentSettlements.id, settlementId))),
    ).rejects.toThrow();
    // Multi-column UPDATE cannot smuggle an economic column past the column
    // grant (app) or the guard trigger (owner) by bundling it with a liberated one.
    await expect(
      withTenantContext(scope, (tx) =>
        tx.update(paymentSettlements).set({ status: "reversed", amountMinor: 1n }).where(eq(paymentSettlements.id, settlementId)),
      ),
    ).rejects.toThrow();
    await expect(
      ownerTx(CO, (tx) =>
        tx.update(paymentSettlements).set({ unappliedMinor: 1n, amountMinor: 1n }).where(eq(paymentSettlements.id, settlementId)),
      ),
    ).rejects.toThrow();
    await expect(
      withTenantContext(scope, (tx) => tx.delete(paymentSettlements).where(eq(paymentSettlements.id, settlementId))),
    ).rejects.toThrow();
    await expect(
      ownerTx(CO, (tx) => tx.delete(paymentSettlements).where(eq(paymentSettlements.id, settlementId))),
    ).rejects.toThrow();

    // Legitimate flows (settlement.ts): same-transaction unapplied credit, then applied -> reversed.
    await withTenantContext(scope, (tx) =>
      tx.update(paymentSettlements).set({ unappliedMinor: 2_500_000n }).where(eq(paymentSettlements.id, settlementId)),
    );
    await withTenantContext(scope, (tx) =>
      tx.update(paymentSettlements).set({ status: "reversed" }).where(eq(paymentSettlements.id, settlementId)),
    );
    await expect(
      withTenantContext(scope, (tx) =>
        tx.update(paymentSettlements).set({ status: "applied" }).where(eq(paymentSettlements.id, settlementId)),
      ),
    ).rejects.toThrow();
    // Reversed is terminal: not even the liberated unapplied credit moves after it.
    await expect(
      withTenantContext(scope, (tx) =>
        tx.update(paymentSettlements).set({ unappliedMinor: 0n }).where(eq(paymentSettlements.id, settlementId)),
      ),
    ).rejects.toThrow();
    await expect(
      ownerTx(CO, (tx) =>
        tx.update(paymentSettlements).set({ unappliedMinor: 0n }).where(eq(paymentSettlements.id, settlementId)),
      ),
    ).rejects.toThrow();

    const [row] = await ownerTx(CO, (tx) => tx.select().from(paymentSettlements).where(eq(paymentSettlements.id, settlementId)));
    expect(row?.amountMinor).toBe(30_000_000n);
    expect(row?.unappliedMinor).toBe(2_500_000n);
    expect(row?.status).toBe("reversed");
  });

  test("payment_allocation: INSERT and reversal-by-new-row ok, UPDATE and DELETE refused", async () => {
    const chargeId = await insertCharge(10_000_000n);
    const { settlementId } = await insertSettlement(10_000_000n);
    const reversalSettlement = await insertSettlement(10_000_000n);

    const [payment] = await withTenantContext(scope, (tx) =>
      tx
        .insert(paymentAllocations)
        .values({
          copropertyId: CO,
          settlementId,
          chargeId,
          fundKind: "operativo",
          interestAmountMinor: 0n,
          capitalAmountMinor: 10_000_000n,
          amountMinor: 10_000_000n,
          kind: "payment",
          createdBy: "wompi-webhook",
        })
        .returning({ id: paymentAllocations.id }),
    );
    if (!payment) throw new Error("payment allocation missing");
    await withTenantContext(scope, (tx) =>
      tx.update(billingCharges).set({ status: "settled" }).where(eq(billingCharges.id, chargeId)),
    );

    // Estorno: a new reversal row linked to the original, never an edit; the
    // compensating reopen (settled -> open) is the only status move it needs.
    await withTenantContext(scope, (tx) =>
      tx.insert(paymentAllocations).values({
        copropertyId: CO,
        settlementId: reversalSettlement.settlementId,
        chargeId,
        fundKind: "operativo",
        interestAmountMinor: 0n,
        capitalAmountMinor: 10_000_000n,
        amountMinor: 10_000_000n,
        kind: "reversal",
        reversalOf: payment.id,
        reason: "Pago aplicado por error: se devuelve al residente",
        createdBy: DEV_USER_ALPHA,
      }),
    );
    await withTenantContext(scope, (tx) =>
      tx.update(billingCharges).set({ status: "open" }).where(eq(billingCharges.id, chargeId)),
    );

    await expect(
      withTenantContext(scope, (tx) =>
        tx.update(paymentAllocations).set({ amountMinor: 1n }).where(eq(paymentAllocations.id, payment.id)),
      ),
    ).rejects.toThrow();
    await expect(
      ownerTx(CO, (tx) => tx.update(paymentAllocations).set({ amountMinor: 1n }).where(eq(paymentAllocations.id, payment.id))),
    ).rejects.toThrow();
    await expect(
      withTenantContext(scope, (tx) => tx.delete(paymentAllocations).where(eq(paymentAllocations.id, payment.id))),
    ).rejects.toThrow();
    await expect(
      ownerTx(CO, (tx) => tx.delete(paymentAllocations).where(eq(paymentAllocations.id, payment.id))),
    ).rejects.toThrow();

    const rows = await ownerTx(CO, (tx) =>
      tx.select({ kind: paymentAllocations.kind }).from(paymentAllocations).where(eq(paymentAllocations.chargeId, chargeId)),
    );
    expect(rows.map((r) => r.kind).sort()).toEqual(["payment", "reversal"]);
    const [charge] = await ownerTx(CO, (tx) => tx.select({ status: billingCharges.status }).from(billingCharges).where(eq(billingCharges.id, chargeId)));
    expect(charge?.status).toBe("open");
  });
});
