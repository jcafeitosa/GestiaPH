import { describe, expect, test } from "bun:test";
import { monthCloseQuerySchema, monthCloseResponseSchema, monthCloseSchema } from "./finance.ts";

// #402: the month-close route no longer answers 501. The success body is the real checklist:
// wompi_matched from the persisted payment intents, the other two checks false until their source exists.
const successBody = {
  period: "2026-11",
  coproperty_id: "11111111-1111-4111-8111-111111111111",
  bank_reconciled: false,
  wompi_matched: true,
  ledger_closed: false,
  closable: false,
  payments: {
    total: 2,
    pending: 0,
    approved: 2,
    declined: 0,
    voided: 0,
    error: 0,
    approved_cents: 25_000,
    pending_cents: 0,
  },
};

describe("month-close response contract (#402)", () => {
  test("the checklist parses as the success schema and as the route response", () => {
    expect(monthCloseSchema.parse(successBody)).toEqual(successBody);
    expect(monthCloseResponseSchema.parse(successBody)).toEqual(successBody);
  });

  test("the old 501 body is no longer part of the contract", () => {
    const notImplemented = { error: "not_implemented", message: "Cierre mensual aún no está disponible." };
    expect(monthCloseSchema.safeParse(notImplemented).success).toBe(false);
  });

  test("closable and the payment counters are required: a partial body is refused", () => {
    const { closable: _closable, ...withoutClosable } = successBody;
    expect(monthCloseSchema.safeParse(withoutClosable).success).toBe(false);
    expect(monthCloseSchema.safeParse({ ...successBody, payments: { total: 1 } }).success).toBe(false);
  });

  test("the period in the body and in the query is YYYY-MM", () => {
    expect(monthCloseQuerySchema.parse({ period: "2026-01" })).toEqual({ period: "2026-01" });
    expect(monthCloseQuerySchema.safeParse({ period: "2026-13" }).success).toBe(false);
    expect(monthCloseQuerySchema.safeParse({}).success).toBe(false);
    expect(monthCloseSchema.safeParse({ ...successBody, period: "2026-1" }).success).toBe(false);
  });
});
