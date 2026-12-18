import { and, eq } from "drizzle-orm";
import { paymentIntents } from "../db/schema.ts";
import { withTenantContext, type TenantScope } from "../tenant/rls.ts";
import { newPaymentReference, parsePaymentReference } from "./reference.ts";

export type PaymentIntentRow = {
  reference: string;
  amountMinor: bigint;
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
        amountMinor: paymentIntents.amountMinor,
        currency: paymentIntents.currency,
        status: paymentIntents.status,
      })
      .from(paymentIntents)
      .where(and(eq(paymentIntents.copropertyId, scope.copropertyId), eq(paymentIntents.reference, reference)))
      .limit(1);
    return row ?? null;
  });
}

/**
 * Persists a pending intent for a unit. The amount is the server's value; callers must derive it from the charge,
 * not a request. The reference is generated from the coproperty id unless the caller supplies one (seed, tests),
 * in which case it must belong to the same coproperty.
 */
export function insertPaymentIntent(
  scope: TenantScope,
  input: { unitId: string; amountMinor: bigint; reference?: string },
): Promise<string> {
  const reference = input.reference ?? newPaymentReference(scope.copropertyId);
  const parsed = parsePaymentReference(reference);
  if (parsed?.copropertyId !== scope.copropertyId.toLowerCase()) {
    throw new Error("payment reference does not belong to the caller's coproperty");
  }
  return withTenantContext(scope, async (tx) => {
    const [row] = await tx
      .insert(paymentIntents)
      .values({
        copropertyId: scope.copropertyId,
        reference,
        amountMinor: input.amountMinor,
        currency: "COP",
        status: "pending",
        unitId: input.unitId,
        createdByUserId: scope.userId,
      })
      .returning({ reference: paymentIntents.reference });
    if (!row) throw new Error("payment intent insert returned no row");
    return row.reference;
  });
}
