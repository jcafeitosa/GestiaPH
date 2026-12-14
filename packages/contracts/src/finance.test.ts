import { describe, expect, test } from "bun:test";
import {
  monthCloseNotImplementedSchema,
  monthCloseResponseSchema,
  monthCloseSchema,
} from "./finance.ts";

// #349: the month-close contract must model every body the route can answer.
// The route answers 501 not_implemented today (handlers.test.ts pins that
// against the live app); the success branch is the persisted shape to come.
const successBody = {
  period: "2026-11",
  coproperty_id: "11111111-1111-4111-8111-111111111111",
  bank_reconciled: true,
  wompi_matched: false,
  ledger_closed: false,
};

const notImplementedBody = {
  error: "not_implemented",
  message: "Cierre mensual aún no está disponible.",
};

describe("month-close response contract (#349)", () => {
  test("the success body parses as monthCloseSchema and as the union's success branch", () => {
    expect(monthCloseSchema.parse(successBody)).toEqual(successBody);
    const parsed = monthCloseResponseSchema.parse(successBody);
    expect(parsed).toEqual(successBody);
    expect("error" in parsed).toBe(false);
  });

  test("the 501 body parses as monthCloseNotImplementedSchema and as the union's error branch", () => {
    expect(monthCloseNotImplementedSchema.parse(notImplementedBody)).toEqual(notImplementedBody);
    const parsed = monthCloseResponseSchema.parse(notImplementedBody);
    expect(parsed).toEqual(notImplementedBody);
    expect("error" in parsed && parsed.error).toBe("not_implemented");
  });

  test("the two branches are mutually exclusive", () => {
    expect(monthCloseSchema.safeParse(notImplementedBody).success).toBe(false);
    expect(monthCloseNotImplementedSchema.safeParse(successBody).success).toBe(false);
  });

  test("the union rejects bodies that match neither branch", () => {
    expect(monthCloseResponseSchema.safeParse({}).success).toBe(false);
    expect(monthCloseResponseSchema.safeParse({ error: "other", message: "x" }).success).toBe(false);
    expect(monthCloseResponseSchema.safeParse({ period: "2026-11" }).success).toBe(false);
  });
});
