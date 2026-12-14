import { z } from "zod";

/**
 * GET /v1/finance/month-close?period=YYYY-MM success body (issue #402).
 * wompi_matched comes from the persisted payment intents of the period; bank_reconciled and ledger_closed
 * stay false until those sources are persisted. closable is true only when the three checks are true.
 */
export const monthCloseSchema = z.object({
  period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  coproperty_id: z.string().uuid(),
  bank_reconciled: z.boolean(),
  wompi_matched: z.boolean(),
  ledger_closed: z.boolean(),
  closable: z.boolean(),
  payments: z.object({
    total: z.number().int().nonnegative(),
    pending: z.number().int().nonnegative(),
    approved: z.number().int().nonnegative(),
    declined: z.number().int().nonnegative(),
    voided: z.number().int().nonnegative(),
    error: z.number().int().nonnegative(),
    approved_cents: z.number().int().nonnegative(),
    pending_cents: z.number().int().nonnegative(),
  }),
});

/** The route no longer answers 501: the success body is the only documented answer (invalid period: 422). */
export const monthCloseResponseSchema = monthCloseSchema;

/** GET /v1/finance/month-close query: the period is required and must be YYYY-MM. */
export const monthCloseQuerySchema = z.object({
  period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
});

/** 422 body of GET /v1/finance/month-close when `period` is missing or malformed. */
export const monthCloseInvalidPeriodSchema = z.object({
  error: z.literal("invalid_period"),
  message: z.string(),
});
