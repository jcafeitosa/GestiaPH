import { z } from "zod";

export const monthCloseSchema = z.object({
  period: z.string(),
  coproperty_id: z.string().uuid(),
  bank_reconciled: z.boolean(),
  wompi_matched: z.boolean(),
  ledger_closed: z.boolean(),
});

/**
 * GET /v1/finance/month-close always answers 501 until bank reconciliation, Wompi matching and the ledger close
 * are persisted (M8/M9). The handler reads no query parameter, so the period is not checked.
 */
export const monthCloseNotImplementedSchema = z.object({
  error: z.literal("not_implemented"),
  message: z.string(),
});

/**
 * Every body GET /v1/finance/month-close can answer: the month-close success
 * shape once it is persisted, or the 501 not_implemented body it answers today
 * (#349). Clients parse this union instead of assuming success (or a throw).
 */
export const monthCloseResponseSchema = z.union([
  monthCloseSchema,
  monthCloseNotImplementedSchema,
]);

/** Minor-unit money crosses JSON as a decimal string (bigint), never a float. */
const minorUnitsString = z.string().regex(/^\d+$/);

export const billingChargeStatementSchema = z.object({
  id: z.uuid(),
  period: z.string(),
  concept: z.string(),
  fund_kind: z.string(),
  due_date: z.string(),
  status: z.enum(["open", "settled", "void"]),
  amount_minor: minorUnitsString,
  paid_minor: minorUnitsString,
  outstanding_minor: minorUnitsString,
  accrued_interest_minor: minorUnitsString,
});

export const paymentAllocationStatementSchema = z.object({
  id: z.uuid(),
  charge_id: z.uuid(),
  amount_minor: minorUnitsString,
  kind: z.enum(["payment", "reversal"]),
  created_at: z.string(),
});

export const accountStatementSchema = z.object({
  unit_id: z.uuid(),
  as_of: z.string(),
  balance_minor: minorUnitsString,
  aging_status: z.string(),
  interest_status: z.enum(["applied", "sin_regla_certificada"]),
  charges: z.array(billingChargeStatementSchema),
  allocations: z.array(paymentAllocationStatementSchema),
});

/** GET /v1/billing/my-account: one statement per unit of the resident. */
export const myAccountResponseSchema = z.object({
  units: z.array(accountStatementSchema),
});

/** GET /v1/billing/units/:unitId/statement. */
export const unitStatementResponseSchema = accountStatementSchema;

export type BillingChargeStatement = z.infer<typeof billingChargeStatementSchema>;
export type PaymentAllocationStatement = z.infer<typeof paymentAllocationStatementSchema>;
export type AccountStatement = z.infer<typeof accountStatementSchema>;
