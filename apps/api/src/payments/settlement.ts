/**
 * Wompi webhook → M8 ledger settlement (#293).
 *
 * The webhook is the idempotent consumer of its own event: the settlement is
 * keyed by the Wompi transaction id (unique), so a redelivery applies once.
 * The reference embeds the coproperty id (payments/reference.ts), which lets a
 * signed event enter the right tenant context without a cross-tenant lookup.
 *
 * Only APPROVED settles charges. DECLINED, VOIDED and ERROR update the intent
 * and emit no allocation (M8 RN-2). The event store append happens in the same
 * transaction as the money movement.
 */
import { and, eq, sql } from "drizzle-orm";
import { billingCharges, coproperties, paymentAllocations, paymentIntents, paymentSettlements } from "../db/schema.ts";
import { appendEvents, currentStreamVersion } from "../events/event-store.ts";
import { withSystemTenantContext, type DbTx } from "../tenant/rls.ts";
import { allocatePayment, type OpenCharge } from "../modules/cartera/domain/cartera.ts";
import { parsePaymentReference } from "./reference.ts";

export type SettlementOutcome =
  | { result: "applied"; settlementId: string; allocatedMinor: bigint; unappliedMinor: bigint; allocations: number }
  | { result: "duplicate" }
  | { result: "unknown_reference" }
  | { result: "amount_mismatch"; expectedMinor: bigint; receivedMinor: bigint }
  | { result: "unit_missing" }
  | { result: "not_payable"; status: string }
  | { result: "status_recorded"; status: string }
  | { result: "pending" };

export interface WompiSettlementInput {
  /** Wompi transaction id. Unique key of the ledger application. */
  transactionId: string;
  reference: string;
  /** Transaction amount in minor units, as sent by Wompi. */
  amountMinor: bigint;
  /** Wompi status: APPROVED, DECLINED, VOIDED, ERROR or PENDING. */
  status: string;
}

/** Maps a Wompi terminal status to the intent status. PENDING is not terminal. */
export function intentStatusFor(wompiStatus: string): "approved" | "declined" | "voided" | "error" | null {
  switch (wompiStatus.trim().toUpperCase()) {
    case "APPROVED":
      return "approved";
    case "DECLINED":
      return "declined";
    case "VOIDED":
      return "voided";
    case "ERROR":
      return "error";
    default:
      return null;
  }
}

/**
 * Applies one verified Wompi transaction. Runs as a system tenant context (no
 * user) after the reference proved the coproperty. Safe to call on every
 * delivery: the unique transaction id answers `duplicate` after the first.
 */
export function settleWompiTransaction(input: WompiSettlementInput): Promise<SettlementOutcome> {
  const parsed = parsePaymentReference(input.reference);
  if (!parsed) return Promise.resolve({ result: "unknown_reference" });
  return withSystemTenantContext(parsed.copropertyId, (tx) => settleInTx(tx, parsed.copropertyId, input));
}

/** The transaction body, exported for tests that already hold a tenant transaction. */
export async function settleInTx(tx: DbTx, copropertyId: string, input: WompiSettlementInput): Promise<SettlementOutcome> {
  const target = intentStatusFor(input.status);
  if (target === null) return { result: "pending" };

  const [intent] = await tx
    .select({
      id: paymentIntents.id,
      amountMinor: paymentIntents.amountMinor,
      status: paymentIntents.status,
      unitId: paymentIntents.unitId,
    })
    .from(paymentIntents)
    .where(and(eq(paymentIntents.copropertyId, copropertyId), eq(paymentIntents.reference, input.reference)))
    .limit(1)
    .for("update");
  if (!intent) return { result: "unknown_reference" };

  const streamId = `payment_intent:${intent.id}`;
  const countryRows = await tx
    .select({ countryCode: coproperties.countryCode })
    .from(coproperties)
    .where(eq(coproperties.id, copropertyId))
    .limit(1);
  const countryCode = countryRows[0]?.countryCode;
  if (!countryCode) throw new Error("coproperty not found in its own tenant context");

  if (target !== "approved") {
    if (intent.status !== "pending") return { result: "not_payable", status: intent.status };
    await tx
      .update(paymentIntents)
      .set({ status: target })
      .where(eq(paymentIntents.id, intent.id));
    await appendEvents(tx, {
      copropertyId,
      countryCode,
      streamId,
      expectedVersion: await currentStreamVersion(tx, copropertyId, streamId),
      events: [
        {
          type: "finance.payment.failed.v1",
          payload: {
            payment_intent_id: intent.id,
            wompi_transaction_id: input.transactionId,
            provider_status: input.status.trim().toUpperCase(),
          },
        },
      ],
    });
    return { result: "status_recorded", status: target };
  }

  if (intent.amountMinor !== input.amountMinor) {
    return { result: "amount_mismatch", expectedMinor: intent.amountMinor, receivedMinor: input.amountMinor };
  }
  if (input.amountMinor <= 0n) {
    return { result: "amount_mismatch", expectedMinor: intent.amountMinor, receivedMinor: input.amountMinor };
  }
  if (!intent.unitId) return { result: "unit_missing" };
  if (intent.status === "approved") {
    // A redelivery after a successful settlement: the unique key below also covers a race.
    return { result: "duplicate" };
  }
  if (intent.status !== "pending") return { result: "not_payable", status: intent.status };

  const [settlement] = await tx
    .insert(paymentSettlements)
    .values({
      copropertyId,
      paymentIntentId: intent.id,
      wompiTransactionId: input.transactionId,
      amountMinor: input.amountMinor,
    })
    .onConflictDoNothing()
    .returning({ id: paymentSettlements.id });
  if (!settlement) return { result: "duplicate" };

  // Interest accrual is not persisted yet (#298 covers the rule); the ledger
  // pays capital only until an interest_accrual table exists.
  const chargeRows = (await tx.execute(sql`
    select c.id, c.due_date::text as due_date, c.fund_kind, c.concept,
           c.amount_minor - coalesce(sum(a.amount_minor) filter (where a.kind = 'payment'), 0) as outstanding
    from billing_charge c
    left join payment_allocation a on a.charge_id = c.id
    where c.coproperty_id = ${copropertyId} and c.unit_id = ${intent.unitId} and c.status = 'open'
    group by c.id
    having c.amount_minor - coalesce(sum(a.amount_minor) filter (where a.kind = 'payment'), 0) > 0
    order by c.due_date, c.id
  `)) as unknown as { id: string; due_date: string; fund_kind: string; concept: string; outstanding: string | number }[];

  const openCharges: OpenCharge[] = chargeRows.map((row) => ({
    id: row.id,
    dueDate: row.due_date,
    kind: row.fund_kind === "extraordinario" ? "extraordinaria" : "ordinaria",
    outstanding: BigInt(String(row.outstanding)),
    accruedInterest: 0n,
    fundKind: row.fund_kind,
  }));

  const plan = allocatePayment(input.amountMinor, openCharges);
  if (plan.allocations.length > 0) {
    await tx.insert(paymentAllocations).values(
      plan.allocations.map((allocation) => ({
        copropertyId,
        settlementId: settlement.id,
        chargeId: allocation.chargeId,
        fundKind: allocation.fundKind,
        interestAmountMinor: allocation.interestAmount,
        capitalAmountMinor: allocation.capitalAmount,
        amountMinor: allocation.amount,
        kind: "payment" as const,
        createdBy: "wompi-webhook",
      })),
    );
    for (const allocation of plan.allocations) {
      const charge = openCharges.find((c) => c.id === allocation.chargeId);
      if (charge && allocation.amount === charge.outstanding) {
        await tx
          .update(billingCharges)
          .set({ status: "settled" })
          .where(and(eq(billingCharges.id, charge.id), eq(billingCharges.copropertyId, copropertyId)));
      }
    }
  }
  if (plan.unapplied > 0n) {
    await tx
      .update(paymentSettlements)
      .set({ unappliedMinor: plan.unapplied })
      .where(eq(paymentSettlements.id, settlement.id));
  }
  await tx.update(paymentIntents).set({ status: "approved" }).where(eq(paymentIntents.id, intent.id));

  await appendEvents(tx, {
    copropertyId,
    countryCode,
    streamId,
    expectedVersion: await currentStreamVersion(tx, copropertyId, streamId),
    events: [
      {
        type: "finance.payment.confirmed.v1",
        payload: {
          payment_intent_id: intent.id,
          wompi_transaction_id: input.transactionId,
          amount_minor: input.amountMinor.toString(),
          allocated_minor: (input.amountMinor - plan.unapplied).toString(),
          unapplied_minor: plan.unapplied.toString(),
          allocations: plan.allocations.length,
        },
      },
    ],
  });

  return {
    result: "applied",
    settlementId: settlement.id,
    allocatedMinor: input.amountMinor - plan.unapplied,
    unappliedMinor: plan.unapplied,
    allocations: plan.allocations.length,
  };
}
