// M8/M9 month-close store: reads the payment intents of one period under the tenant RLS context.
import { and, eq, gte, lt } from "drizzle-orm";
import { paymentIntents } from "../../db/schema.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import type { MonthClosePayment } from "./month-close.ts";

/** Payment intents created in [start, end) of the caller's coproperty. RLS scopes the rows by coproperty_id. */
export function monthClosePayments(
  ctx: TenantContext,
  start: Date,
  end: Date,
): Promise<MonthClosePayment[]> {
  return withTenantContext(ctx, async (tx) => {
    const rows = await tx
      .select({ status: paymentIntents.status, amountInCents: paymentIntents.amountInCents })
      .from(paymentIntents)
      .where(
        and(
          eq(paymentIntents.copropertyId, ctx.copropertyId),
          gte(paymentIntents.createdAt, start),
          lt(paymentIntents.createdAt, end),
        ),
      );
    return rows;
  });
}
