import { and, eq } from "drizzle-orm";
import { paymentIntents } from "../db/schema.ts";
import { withTenantContext, type TenantScope } from "../tenant/rls.ts";

export type PaymentIntentRow = {
  reference: string;
  amountInCents: bigint;
  currency: string;
  status: string;
};

/**
 * Loads a payment intent inside the caller's tenant transaction (FORCE RLS by coproperty_id). An intent of another
 * coproperty is invisible here, so it answers null exactly like a missing one.
 */
export function findPaymentIntent(scope: TenantScope, reference: string): Promise<PaymentIntentRow | null> {
  return withTenantContext(scope, async (tx) => {
    const [row] = await tx
      .select({
        reference: paymentIntents.reference,
        amountInCents: paymentIntents.amountInCents,
        currency: paymentIntents.currency,
        status: paymentIntents.status,
      })
      .from(paymentIntents)
      .where(and(eq(paymentIntents.copropertyId, scope.copropertyId), eq(paymentIntents.reference, reference)))
      .limit(1);
    return row ?? null;
  });
}

/** Persists a pending intent. The amount is the server's value; callers must derive it from the charge, not a request. */
export function insertPaymentIntent(
  scope: TenantScope,
  input: { reference: string; amountInCents: bigint },
): Promise<void> {
  return withTenantContext(scope, async (tx) => {
    await tx.insert(paymentIntents).values({
      copropertyId: scope.copropertyId,
      reference: input.reference,
      amountInCents: input.amountInCents,
      currency: "COP",
      status: "pending",
      createdByUserId: scope.userId,
    });
  });
}
