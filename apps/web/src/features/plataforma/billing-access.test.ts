import { describe, expect, test } from "bun:test";
import { billingCapabilities } from "./billing-access.ts";

describe("billingCapabilities matrix (mirrors the server gates)", () => {
  test("platform_finance issues, credits, reads invoices and MRR", () => {
    expect(billingCapabilities(["platform_finance"])).toEqual({ canIssue: true, canCredit: true, canReadInvoices: true, canReadMrr: true });
  });

  test("platform_operator reads invoices and MRR but cannot issue or credit", () => {
    expect(billingCapabilities(["platform_operator"])).toEqual({ canIssue: false, canCredit: false, canReadInvoices: true, canReadMrr: true });
  });

  test("platform_compliance reads invoices only, never MRR, and cannot issue or credit", () => {
    expect(billingCapabilities(["platform_compliance"])).toEqual({ canIssue: false, canCredit: false, canReadInvoices: true, canReadMrr: false });
  });

  test("platform_support has no billing capability", () => {
    expect(billingCapabilities(["platform_support"])).toEqual({ canIssue: false, canCredit: false, canReadInvoices: false, canReadMrr: false });
  });

  test("no platform role has no billing capability", () => {
    expect(billingCapabilities([])).toEqual({ canIssue: false, canCredit: false, canReadInvoices: false, canReadMrr: false });
  });

  test("finance together with operator keeps the finance write capability", () => {
    expect(billingCapabilities(["platform_operator", "platform_finance"])).toEqual({ canIssue: true, canCredit: true, canReadInvoices: true, canReadMrr: true });
  });
});
