import { describe, expect, test } from "bun:test";
import {
  approvePurchaseOrder,
  canActivateVendor,
  canApprovePurchaseOrder,
  documentExpiryStatus,
  evaluateVendorEligibility,
  planReceipt,
  planVendorStatusChange,
  planVendorUnblock,
  ProveedoresRuleError,
  type ProveedoresErrorCode,
  routePurchaseOrderApproval,
  threeWayMatch,
  validateApprovalThresholds,
  validateTaxIdentity,
  assertPurchaseOrderTransition,
  type ApprovalThresholds,
  type ThreeWayMatchInput,
  type VendorDocument,
} from "./vendors.ts";

function expectRuleError(fn: () => unknown, code: ProveedoresErrorCode): void {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(ProveedoresRuleError);
    expect((error as ProveedoresRuleError).code).toBe(code);
    return;
  }
  throw new Error(`expected ${code} to be thrown`);
}

describe("planVendorStatusChange (onboarding and RN-9)", () => {
  test("follows the allowed onboarding path", () => {
    expect(planVendorStatusChange({ from: "draft", to: "pending_review", reason: null })).toEqual({
      status: "pending_review",
      reason: null,
    });
    expect(
      planVendorStatusChange({ from: "pending_review", to: "active", reason: null }).status,
    ).toBe("active");
  });

  test("returns a pending review to draft for correction", () => {
    expect(
      planVendorStatusChange({ from: "pending_review", to: "draft", reason: null }).status,
    ).toBe("draft");
  });

  test("rejects transitions outside the table", () => {
    expectRuleError(() => planVendorStatusChange({ from: "draft", to: "active", reason: null }), "INVALID_TRANSITION");
    expectRuleError(() => planVendorStatusChange({ from: "draft", to: "blocked", reason: "x" }), "INVALID_TRANSITION");
    expectRuleError(() => planVendorStatusChange({ from: "active", to: "draft", reason: null }), "INVALID_TRANSITION");
    expectRuleError(() => planVendorStatusChange({ from: "active", to: "active", reason: null }), "INVALID_TRANSITION");
  });

  test("T-14: blocked leaves only through unblock: the generic status change refuses every target from blocked", () => {
    for (const to of ["draft", "pending_review", "active", "suspended", "blocked"]) {
      expectRuleError(
        () => planVendorStatusChange({ from: "blocked", to, reason: "motivo" }),
        "INVALID_TRANSITION",
      );
    }
  });

  test("T-14: blocked -> active is the unblock plan (reason trimmed)", () => {
    expect(planVendorUnblock({ from: "blocked", reason: "  fraude descartado  " })).toEqual({
      status: "active",
      reason: "fraude descartado",
    });
  });

  test("T-14: blocked -> suspended is refused by the unblock plan, and active -> unblock is refused", () => {
    expectRuleError(() => planVendorStatusChange({ from: "blocked", to: "suspended", reason: "x" }), "INVALID_TRANSITION");
    expectRuleError(() => planVendorUnblock({ from: "active", reason: "x" }), "INVALID_TRANSITION");
    expectRuleError(() => planVendorUnblock({ from: "suspended", reason: "x" }), "INVALID_TRANSITION");
  });

  test("T-15: unblock needs a non-empty reason of at most 500 characters", () => {
    expectRuleError(() => planVendorUnblock({ from: "blocked", reason: "   " }), "UNBLOCK_REASON_REQUIRED");
    expectRuleError(() => planVendorUnblock({ from: "blocked", reason: undefined }), "UNBLOCK_REASON_REQUIRED");
    expect(planVendorUnblock({ from: "blocked", reason: "a".repeat(500) }).reason.length).toBe(500);
    expectRuleError(() => planVendorUnblock({ from: "blocked", reason: "a".repeat(501) }), "INVALID_INPUT");
  });

  test("T-12: suspension and blocking require a non-empty trimmed reason", () => {
    expectRuleError(
      () => planVendorStatusChange({ from: "active", to: "suspended", reason: null }),
      "REASON_REQUIRED",
    );
    expectRuleError(
      () => planVendorStatusChange({ from: "active", to: "blocked", reason: "   " }),
      "REASON_REQUIRED",
    );
    expect(
      planVendorStatusChange({ from: "active", to: "blocked", reason: "  fraude  " }),
    ).toEqual({ status: "blocked", reason: "fraude" });
  });

  test("reactivation does not need a reason", () => {
    expect(
      planVendorStatusChange({ from: "suspended", to: "active", reason: null }),
    ).toEqual({ status: "active", reason: null });
  });

  test("rejects unknown status values at runtime", () => {
    expectRuleError(() => planVendorStatusChange({ from: "activo", to: "active", reason: null }), "INVALID_INPUT");
    expectRuleError(() => planVendorStatusChange({ from: "active", to: "gone", reason: null }), "INVALID_INPUT");
  });
});

describe("canActivateVendor (pending_review -> active needs the required documents)", () => {
  const rut: VendorDocument = { kind: "rut", expiresOn: null, mandatory: true };
  const camara: VendorDocument = { kind: "camara_comercio", expiresOn: "2026-12-31", mandatory: true };
  const required = ["rut", "camara_comercio"];

  test("the table allows pending_review -> active, so the guard is the only barrier", () => {
    expect(
      planVendorStatusChange({ from: "pending_review", to: "active", reason: null }).status,
    ).toBe("active");
  });

  test("activation without a required document is not eligible", () => {
    const result = canActivateVendor({ requiredDocumentKinds: required, documents: [rut], asOf: "2026-12-10" });
    expect(result).toEqual({ eligible: false, missingKinds: ["camara_comercio"], expiredKinds: [] });
  });

  test("activation with no documents at all reports every required kind", () => {
    const result = canActivateVendor({ requiredDocumentKinds: required, documents: [], asOf: "2026-12-10" });
    expect(result.eligible).toBe(false);
    expect(result.missingKinds).toEqual(["rut", "camara_comercio"]);
  });

  test("an expired required document is not eligible", () => {
    const expired: VendorDocument = { kind: "camara_comercio", expiresOn: "2026-12-01", mandatory: true };
    const result = canActivateVendor({
      requiredDocumentKinds: required,
      documents: [rut, expired],
      asOf: "2026-12-10",
    });
    expect(result).toEqual({ eligible: false, missingKinds: [], expiredKinds: ["camara_comercio"] });
  });

  test("a kind with one valid and one expired document is eligible", () => {
    const expired: VendorDocument = { kind: "rut", expiresOn: "2020-01-01", mandatory: true };
    expect(
      canActivateVendor({ requiredDocumentKinds: ["rut"], documents: [expired, rut], asOf: "2026-12-10" }).eligible,
    ).toBe(true);
  });

  test("all required documents present and valid is eligible", () => {
    expect(
      canActivateVendor({ requiredDocumentKinds: required, documents: [rut, camara], asOf: "2026-12-10" }),
    ).toEqual({ eligible: true, missingKinds: [], expiredKinds: [] });
  });

  test("no required kinds means nothing blocks activation", () => {
    expect(canActivateVendor({ requiredDocumentKinds: [], documents: [], asOf: "2026-12-10" }).eligible).toBe(true);
  });

  test("rejects an invalid asOf date", () => {
    expectRuleError(
      () => canActivateVendor({ requiredDocumentKinds: [], documents: [], asOf: "2026-02-30" }),
      "INVALID_INPUT",
    );
  });
});

describe("validateTaxIdentity (RN-2)", () => {
  const allowed = ["nit", "cc", "ce"];

  test("T-4: accepts a type from the injected country pack and trims the id", () => {
    expect(validateTaxIdentity({ taxIdType: "nit", taxId: " 900123456-7 " }, allowed)).toEqual({
      taxIdType: "nit",
      taxId: "900123456-7",
    });
  });

  test("T-4: rejects a type outside the country pack", () => {
    expectRuleError(
      () => validateTaxIdentity({ taxIdType: "rfc", taxId: "ABC123" }, allowed),
      "TAX_ID_TYPE_NOT_ALLOWED",
    );
  });

  test("rejects an empty country pack instead of accepting any type", () => {
    expectRuleError(() => validateTaxIdentity({ taxIdType: "nit", taxId: "1" }, []), "INVALID_INPUT");
  });

  test("rejects empty or malformed ids", () => {
    expectRuleError(() => validateTaxIdentity({ taxIdType: "nit", taxId: "   " }, allowed), "INVALID_INPUT");
    expectRuleError(() => validateTaxIdentity({ taxIdType: "nit", taxId: "12 34" }, allowed), "INVALID_INPUT");
  });

  test("a non-string taxId throws the module error class, not a TypeError", () => {
    expectRuleError(
      () => validateTaxIdentity({ taxIdType: "nit", taxId: 900123456 as unknown as string }, allowed),
      "INVALID_INPUT",
    );
    expectRuleError(
      () => validateTaxIdentity({ taxIdType: "nit", taxId: undefined as unknown as string }, allowed),
      "INVALID_INPUT",
    );
  });
});

describe("planReceipt (receipt never exceeds ordered)", () => {
  test("partial receipt keeps the order partially received", () => {
    expect(
      planReceipt({ status: "approved", orderedQty: 10n, receivedQty: 0n, receivingQty: 4n }),
    ).toEqual({ receivedTotal: 4n, nextStatus: "partially_received" });
  });

  test("receipt that completes the order moves it to received", () => {
    expect(
      planReceipt({ status: "partially_received", orderedQty: 10n, receivedQty: 4n, receivingQty: 6n }),
    ).toEqual({ receivedTotal: 10n, nextStatus: "received" });
  });

  test("a single receipt of the full quantity goes straight to received", () => {
    expect(
      planReceipt({ status: "approved", orderedQty: 3n, receivedQty: 0n, receivingQty: 3n }).nextStatus,
    ).toBe("received");
  });

  test("rejects a receipt that would exceed the ordered quantity by one unit", () => {
    expectRuleError(
      () => planReceipt({ status: "partially_received", orderedQty: 10n, receivedQty: 4n, receivingQty: 7n }),
      "QUANTITY_EXCEEDS_ORDERED",
    );
  });

  test("rejects receipts on draft, cancelled or received orders", () => {
    for (const status of ["draft", "cancelled", "received"]) {
      expectRuleError(
        () => planReceipt({ status, orderedQty: 5n, receivedQty: 0n, receivingQty: 1n }),
        "INVALID_TRANSITION",
      );
    }
  });

  test("rejects zero or negative receiving quantities and JS numbers", () => {
    expectRuleError(
      () => planReceipt({ status: "approved", orderedQty: 5n, receivedQty: 0n, receivingQty: 0n }),
      "INVALID_INPUT",
    );
    expectRuleError(
      () => planReceipt({ status: "approved", orderedQty: 5n, receivedQty: 0n, receivingQty: -1n }),
      "INVALID_INPUT",
    );
    expectRuleError(
      () =>
        planReceipt({
          status: "approved",
          orderedQty: 5n,
          receivedQty: 0n,
          receivingQty: 1 as unknown as bigint,
        }),
      "INVALID_INPUT",
    );
  });

  test("rejects an inconsistent stored received quantity above ordered", () => {
    expectRuleError(
      () => planReceipt({ status: "partially_received", orderedQty: 5n, receivedQty: 6n, receivingQty: 1n }),
      "INVALID_INPUT",
    );
  });
});

describe("assertPurchaseOrderTransition", () => {
  test("allows the documented transitions", () => {
    expect(() => assertPurchaseOrderTransition("draft", "approved")).not.toThrow();
    expect(() => assertPurchaseOrderTransition("draft", "cancelled")).not.toThrow();
    expect(() => assertPurchaseOrderTransition("approved", "partially_received")).not.toThrow();
    expect(() => assertPurchaseOrderTransition("approved", "received")).not.toThrow();
    expect(() => assertPurchaseOrderTransition("partially_received", "received")).not.toThrow();
  });

  test("terminal states reject any change (received and cancelled)", () => {
    expectRuleError(() => assertPurchaseOrderTransition("received", "draft"), "INVALID_TRANSITION");
    expectRuleError(() => assertPurchaseOrderTransition("cancelled", "approved"), "INVALID_TRANSITION");
  });

  test("a partially received order cannot be cancelled", () => {
    expectRuleError(
      () => assertPurchaseOrderTransition("partially_received", "cancelled"),
      "INVALID_TRANSITION",
    );
  });

  test("an approved order cannot return to draft", () => {
    expectRuleError(() => assertPurchaseOrderTransition("approved", "draft"), "INVALID_TRANSITION");
  });

  test("rejects unknown statuses", () => {
    expectRuleError(() => assertPurchaseOrderTransition("emitida", "approved"), "INVALID_INPUT");
  });
});

describe("threeWayMatch (bigint, tolerance in basis points, cumulative quantities)", () => {
  const base: ThreeWayMatchInput = {
    purchaseOrder: { quantityOrdered: 10n, unitPriceMinor: 100_000n, currencyCode: "COP" },
    receipt: { quantityReceived: 10n },
    alreadyInvoiced: { quantityInvoiced: 0n },
    invoice: { quantityInvoiced: 10n, amountMinor: 1_000_000n, currencyCode: "COP" },
    toleranceBps: 0n,
  };

  test("exact match with zero tolerance", () => {
    const result = threeWayMatch(base);
    expect(result.matched).toBe(true);
    expect(result.expectedAmountMinor).toBe(1_000_000n);
    expect(result.differenceMinor).toBe(0n);
    expect(result.issues).toEqual([]);
  });

  test("accepts a difference equal to the tolerance and rejects one unit above", () => {
    // 1% tolerance (100 bps) of 1_000_000 is 10_000.
    const edge = threeWayMatch({ ...base, toleranceBps: 100n, invoice: { ...base.invoice, amountMinor: 1_010_000n } });
    expect(edge.toleranceMinor).toBe(10_000n);
    expect(edge.matched).toBe(true);

    const over = threeWayMatch({ ...base, toleranceBps: 100n, invoice: { ...base.invoice, amountMinor: 1_010_001n } });
    expect(over.matched).toBe(false);
    expect(over.issues).toEqual(["amount_out_of_tolerance"]);
  });

  test("differences below the expected amount are measured in absolute value", () => {
    const low = threeWayMatch({ ...base, toleranceBps: 100n, invoice: { ...base.invoice, amountMinor: 989_999n } });
    expect(low.differenceMinor).toBe(10_001n);
    expect(low.matched).toBe(false);
  });

  test("tolerance is floored, never widening the band", () => {
    // Expected 1_000_001; 1 bps of it is 100.0001, floored to 100.
    const input = {
      purchaseOrder: { quantityOrdered: 1n, unitPriceMinor: 1_000_001n, currencyCode: "COP" },
      receipt: { quantityReceived: 1n },
      alreadyInvoiced: { quantityInvoiced: 0n },
      toleranceBps: 1n,
    };
    const invoice = { quantityInvoiced: 1n, currencyCode: "COP" };
    const atEdge = threeWayMatch({ ...input, invoice: { ...invoice, amountMinor: 1_000_101n } });
    expect(atEdge.toleranceMinor).toBe(100n);
    expect(atEdge.differenceMinor).toBe(100n);
    expect(atEdge.matched).toBe(true);

    const overEdge = threeWayMatch({ ...input, invoice: { ...invoice, amountMinor: 1_000_102n } });
    expect(overEdge.matched).toBe(false);
  });

  test("invoice quantity above received is an issue even when the amount matches", () => {
    const result = threeWayMatch({
      ...base,
      receipt: { quantityReceived: 8n },
    });
    expect(result.matched).toBe(false);
    expect(result.issues).toEqual(["quantity_exceeds_received"]);
  });

  test("invoice quantity above ordered is an issue", () => {
    const result = threeWayMatch({
      purchaseOrder: { quantityOrdered: 5n, unitPriceMinor: 100_000n, currencyCode: "COP" },
      receipt: { quantityReceived: 10n },
      alreadyInvoiced: { quantityInvoiced: 0n },
      invoice: { quantityInvoiced: 6n, amountMinor: 600_000n, currencyCode: "COP" },
      toleranceBps: 0n,
    });
    expect(result.issues).toEqual(["quantity_exceeds_ordered"]);
  });

  test("reports every issue together", () => {
    const result = threeWayMatch({
      purchaseOrder: { quantityOrdered: 5n, unitPriceMinor: 100_000n, currencyCode: "COP" },
      receipt: { quantityReceived: 2n },
      alreadyInvoiced: { quantityInvoiced: 0n },
      invoice: { quantityInvoiced: 6n, amountMinor: 1n, currencyCode: "COP" },
      toleranceBps: 0n,
    });
    expect(result.issues).toEqual([
      "quantity_exceeds_ordered",
      "quantity_exceeds_received",
      "amount_out_of_tolerance",
    ]);
  });

  test("double invoicing the same receipt is rejected: prior invoice plus this one exceeds received", () => {
    // Received 10 units; first invoice already billed 6; a second invoice for 6 must not match.
    const second = threeWayMatch({
      purchaseOrder: { quantityOrdered: 20n, unitPriceMinor: 100_000n, currencyCode: "COP" },
      receipt: { quantityReceived: 10n },
      alreadyInvoiced: { quantityInvoiced: 6n },
      invoice: { quantityInvoiced: 6n, amountMinor: 600_000n, currencyCode: "COP" },
      toleranceBps: 0n,
    });
    expect(second.matched).toBe(false);
    expect(second.issues).toEqual(["quantity_exceeds_received"]);
  });

  test("a second partial invoice that fits the received quantity matches", () => {
    const second = threeWayMatch({
      purchaseOrder: { quantityOrdered: 20n, unitPriceMinor: 100_000n, currencyCode: "COP" },
      receipt: { quantityReceived: 10n },
      alreadyInvoiced: { quantityInvoiced: 4n },
      invoice: { quantityInvoiced: 6n, amountMinor: 600_000n, currencyCode: "COP" },
      toleranceBps: 0n,
    });
    expect(second.matched).toBe(true);
    expect(second.issues).toEqual([]);
  });

  test("cumulative invoicing above ordered is an issue even when received covers it", () => {
    const result = threeWayMatch({
      purchaseOrder: { quantityOrdered: 5n, unitPriceMinor: 100_000n, currencyCode: "COP" },
      receipt: { quantityReceived: 10n },
      alreadyInvoiced: { quantityInvoiced: 3n },
      invoice: { quantityInvoiced: 3n, amountMinor: 300_000n, currencyCode: "COP" },
      toleranceBps: 0n,
    });
    expect(result.issues).toEqual(["quantity_exceeds_ordered"]);
  });

  test("a negative already-invoiced quantity is rejected", () => {
    expectRuleError(
      () => threeWayMatch({ ...base, alreadyInvoiced: { quantityInvoiced: -1n } }),
      "INVALID_INPUT",
    );
  });

  test("an invoice with quantity 0 is rejected, never matched", () => {
    expectRuleError(
      () => threeWayMatch({ ...base, invoice: { ...base.invoice, quantityInvoiced: 0n, amountMinor: 1n } }),
      "INVALID_INPUT",
    );
  });

  test("an invoice with amount 0 is rejected, never matched", () => {
    expectRuleError(
      () => threeWayMatch({ ...base, invoice: { ...base.invoice, amountMinor: 0n } }),
      "INVALID_INPUT",
    );
  });

  test("an invoice with quantity 0 and amount 0 is rejected, not matched", () => {
    expectRuleError(
      () => threeWayMatch({ ...base, invoice: { ...base.invoice, quantityInvoiced: 0n, amountMinor: 0n } }),
      "INVALID_INPUT",
    );
  });

  test("an invoice in a currency other than the purchase order is rejected", () => {
    expectRuleError(
      () => threeWayMatch({ ...base, invoice: { ...base.invoice, currencyCode: "USD" } }),
      "INVALID_INPUT",
    );
  });

  test("malformed currency codes are rejected", () => {
    expectRuleError(
      () => threeWayMatch({ ...base, purchaseOrder: { ...base.purchaseOrder, currencyCode: "cop" } }),
      "INVALID_INPUT",
    );
  });

  test("tolerance of exactly 10000 bps is accepted and 10001 is rejected", () => {
    // 100% tolerance of expected 1_000_000 is 1_000_000: an invoice of 2_000_000 matches.
    const atCap = threeWayMatch({
      ...base,
      toleranceBps: 10_000n,
      invoice: { ...base.invoice, amountMinor: 2_000_000n },
    });
    expect(atCap.toleranceMinor).toBe(1_000_000n);
    expect(atCap.matched).toBe(true);

    const overCap = threeWayMatch({
      ...base,
      toleranceBps: 10_000n,
      invoice: { ...base.invoice, amountMinor: 2_000_001n },
    });
    expect(overCap.matched).toBe(false);

    expectRuleError(() => threeWayMatch({ ...base, toleranceBps: 10_001n }), "INVALID_INPUT");
  });

  test("tolerance must be between 0 and 10000 bps", () => {
    expectRuleError(() => threeWayMatch({ ...base, toleranceBps: -1n }), "INVALID_INPUT");
    expectRuleError(() => threeWayMatch({ ...base, toleranceBps: 10_001n }), "INVALID_INPUT");
    expect(threeWayMatch({ ...base, toleranceBps: 10_000n }).matched).toBe(true);
  });

  test("rejects JS numbers and non-positive prices or quantities", () => {
    expectRuleError(
      () => threeWayMatch({ ...base, toleranceBps: 0 as unknown as bigint }),
      "INVALID_INPUT",
    );
    expectRuleError(
      () =>
        threeWayMatch({
          ...base,
          invoice: { ...base.invoice, amountMinor: 1_000_000 as unknown as bigint },
        }),
      "INVALID_INPUT",
    );
    expectRuleError(
      () =>
        threeWayMatch({
          ...base,
          purchaseOrder: { ...base.purchaseOrder, quantityOrdered: 0n, unitPriceMinor: 1n },
        }),
      "INVALID_INPUT",
    );
    expectRuleError(
      () =>
        threeWayMatch({
          ...base,
          purchaseOrder: { ...base.purchaseOrder, quantityOrdered: 10n, unitPriceMinor: 0n },
        }),
      "INVALID_INPUT",
    );
  });
});

describe("approval threshold routing (RN-4, injected thresholds)", () => {
  // Test values only; the real thresholds are data in approval_thresholds (D-4).
  const thresholds: ApprovalThresholds = {
    currencyCode: "COP",
    level1AmountMinor: 1_000_000n,
    level2AmountMinor: 5_000_000n,
  };
  const route = (amountMinor: bigint) =>
    routePurchaseOrderApproval({ amountMinor, currencyCode: "COP" }, thresholds);

  test("amounts up to level 1 go to admin_ph", () => {
    expect(route(1n)).toEqual({ level: 1, requiredRole: "admin_ph", requiresBoardAct: false });
    expect(route(1_000_000n).level).toBe(1);
  });

  test("amounts above level 1 and up to level 2 go to director", () => {
    expect(route(1_000_001n)).toEqual({ level: 2, requiredRole: "director", requiresBoardAct: false });
    expect(route(5_000_000n).level).toBe(2);
  });

  test("amounts above level 2 require the consejo and a board act", () => {
    expect(route(5_000_001n)).toEqual({ level: 3, requiredRole: "consejo", requiresBoardAct: true });
  });

  test("a different thresholds version changes the routing without code changes", () => {
    const other = { ...thresholds, level1AmountMinor: 10n, level2AmountMinor: 20n };
    expect(routePurchaseOrderApproval({ amountMinor: 15n, currencyCode: "COP" }, other).level).toBe(2);
  });

  test("rejects an order whose currency differs from the thresholds", () => {
    expectRuleError(
      () => routePurchaseOrderApproval({ amountMinor: 1n, currencyCode: "USD" }, thresholds),
      "INVALID_INPUT",
    );
  });

  test("rejects non-positive or float amounts", () => {
    expectRuleError(() => route(0n), "INVALID_INPUT");
    expectRuleError(() => route(-1n), "INVALID_INPUT");
    expectRuleError(
      () => routePurchaseOrderApproval({ amountMinor: 1.5 as unknown as bigint, currencyCode: "COP" }, thresholds),
      "INVALID_INPUT",
    );
  });

  test("validateApprovalThresholds requires level1 < level2 and positive bigint values", () => {
    expect(validateApprovalThresholds(thresholds)).toEqual(thresholds);
    expectRuleError(
      () => validateApprovalThresholds({ ...thresholds, level1AmountMinor: 5_000_000n }),
      "INVALID_THRESHOLDS",
    );
    expectRuleError(
      () => validateApprovalThresholds({ ...thresholds, level1AmountMinor: 0n }),
      "INVALID_THRESHOLDS",
    );
    expectRuleError(
      () => validateApprovalThresholds({ ...thresholds, level2AmountMinor: 5_000_000 as unknown as bigint }),
      "INVALID_INPUT",
    );
    expectRuleError(
      () => validateApprovalThresholds({ ...thresholds, currencyCode: "cop" }),
      "INVALID_THRESHOLDS",
    );
  });
});

describe("canApprovePurchaseOrder (alçada, US-3, US-4)", () => {
  test("admin_ph approves level 1 only", () => {
    expect(canApprovePurchaseOrder({ level: 1, actorRole: "admin_ph", boardActDocumentId: null })).toBe(true);
    expect(canApprovePurchaseOrder({ level: 2, actorRole: "admin_ph", boardActDocumentId: null })).toBe(false);
  });

  test("director approves level 2 and not level 1 by spec mapping", () => {
    expect(canApprovePurchaseOrder({ level: 2, actorRole: "director", boardActDocumentId: null })).toBe(true);
    expect(canApprovePurchaseOrder({ level: 1, actorRole: "director", boardActDocumentId: null })).toBe(false);
  });

  test("level 3 is never approved by admin_ph or director", () => {
    expect(canApprovePurchaseOrder({ level: 3, actorRole: "admin_ph", boardActDocumentId: "doc-1" })).toBe(false);
    expect(canApprovePurchaseOrder({ level: 3, actorRole: "director", boardActDocumentId: "doc-1" })).toBe(false);
  });

  test("level 3 needs a board act and presidente_consejo", () => {
    expect(canApprovePurchaseOrder({ level: 3, actorRole: "presidente_consejo", boardActDocumentId: null })).toBe(false);
    expect(canApprovePurchaseOrder({ level: 3, actorRole: "presidente_consejo", boardActDocumentId: "  " })).toBe(false);
    expect(canApprovePurchaseOrder({ level: 3, actorRole: "presidente_consejo", boardActDocumentId: "doc-1" })).toBe(true);
    expect(canApprovePurchaseOrder({ level: 3, actorRole: "secretario_consejo", boardActDocumentId: "doc-1" })).toBe(false);
  });
});

describe("approvePurchaseOrder (transition and approver authority together)", () => {
  const thresholds: ApprovalThresholds = {
    currencyCode: "COP",
    level1AmountMinor: 1_000_000n,
    level2AmountMinor: 5_000_000n,
  };
  const amount = (amountMinor: bigint, currencyCode = "COP") => ({ amountMinor, currencyCode });

  test("a draft order approved by the level 1 approver is approved and routed", () => {
    const result = approvePurchaseOrder("draft", amount(500_000n), "admin_ph", thresholds);
    expect(result.status).toBe("approved");
    expect(result.route).toEqual({ level: 1, requiredRole: "admin_ph", requiresBoardAct: false });
  });

  test("a draft order at level 2 is approved by the director", () => {
    expect(approvePurchaseOrder("draft", amount(2_000_000n), "director", thresholds).route.level).toBe(2);
  });

  test("a level 2 order approved by admin_ph is rejected even though the transition is allowed", () => {
    expect(() => assertPurchaseOrderTransition("draft", "approved")).not.toThrow();
    expectRuleError(
      () => approvePurchaseOrder("draft", amount(2_000_000n), "admin_ph", thresholds),
      "APPROVER_NOT_AUTHORIZED",
    );
  });

  test("a level 1 order approved by the director is rejected", () => {
    expectRuleError(
      () => approvePurchaseOrder("draft", amount(500_000n), "director", thresholds),
      "APPROVER_NOT_AUTHORIZED",
    );
  });

  test("a level 3 order needs presidente_consejo and a board act", () => {
    expectRuleError(
      () => approvePurchaseOrder("draft", amount(9_000_000n), "presidente_consejo", thresholds),
      "APPROVER_NOT_AUTHORIZED",
    );
    expectRuleError(
      () => approvePurchaseOrder("draft", amount(9_000_000n), "director", thresholds, "doc-1"),
      "APPROVER_NOT_AUTHORIZED",
    );
    const result = approvePurchaseOrder("draft", amount(9_000_000n), "presidente_consejo", thresholds, "doc-1");
    expect(result.route).toEqual({ level: 3, requiredRole: "consejo", requiresBoardAct: true });
  });

  test("only a draft order can be approved, whatever the approver", () => {
    for (const status of ["approved", "partially_received", "received", "cancelled"]) {
      expectRuleError(
        () => approvePurchaseOrder(status, amount(500_000n), "admin_ph", thresholds),
        "INVALID_TRANSITION",
      );
    }
  });

  test("an unknown current status is rejected", () => {
    expectRuleError(
      () => approvePurchaseOrder("emitida", amount(500_000n), "admin_ph", thresholds),
      "INVALID_INPUT",
    );
  });

  test("an order in a currency other than the thresholds is rejected", () => {
    expectRuleError(
      () => approvePurchaseOrder("draft", amount(500_000n, "USD"), "admin_ph", thresholds),
      "INVALID_INPUT",
    );
  });
});

describe("documentExpiryStatus", () => {
  test("no expiry date means no_expiry", () => {
    expect(documentExpiryStatus(null, "2026-12-10")).toBe("no_expiry");
  });

  test("valid through the expiry day, expired from the next day", () => {
    expect(documentExpiryStatus("2026-12-10", "2026-12-10")).toBe("valid");
    expect(documentExpiryStatus("2026-12-10", "2026-12-11")).toBe("expired");
    expect(documentExpiryStatus("2026-12-11", "2026-12-10")).toBe("valid");
  });

  test("handles leap days", () => {
    expect(documentExpiryStatus("2028-02-29", "2028-03-01")).toBe("expired");
    expect(documentExpiryStatus("2028-02-29", "2028-02-29")).toBe("valid");
  });

  test("rejects calendar-invalid and malformed dates", () => {
    expectRuleError(() => documentExpiryStatus("2026-02-31", "2026-12-10"), "INVALID_INPUT");
    expectRuleError(() => documentExpiryStatus("2025-02-29", "2026-12-10"), "INVALID_INPUT");
    expectRuleError(() => documentExpiryStatus("2026-12-10", "2026-13-01"), "INVALID_INPUT");
    expectRuleError(() => documentExpiryStatus("10/12/2026", "2026-12-10"), "INVALID_INPUT");
    expectRuleError(() => documentExpiryStatus("2026-1-1", "2026-12-10"), "INVALID_INPUT");
  });
});

describe("evaluateVendorEligibility (mandatory documents block new purchase orders)", () => {
  const rut: VendorDocument = { kind: "rut", expiresOn: null, mandatory: true };
  const camara: VendorDocument = { kind: "camara_comercio", expiresOn: "2026-12-01", mandatory: true };
  const optional: VendorDocument = { kind: "brochure", expiresOn: "2020-01-01", mandatory: false };

  test("active vendor with valid mandatory documents is eligible", () => {
    expect(
      evaluateVendorEligibility({ status: "active", documents: [rut, optional], asOf: "2026-12-10" }),
    ).toEqual({ eligible: true, blockers: [] });
  });

  test("an expired mandatory document blocks new purchase orders", () => {
    expect(
      evaluateVendorEligibility({ status: "active", documents: [rut, camara], asOf: "2026-12-10" }),
    ).toEqual({
      eligible: false,
      blockers: [{ code: "MANDATORY_DOCUMENT_EXPIRED", documentKind: "camara_comercio" }],
    });
  });

  test("an expired optional document does not block", () => {
    expect(
      evaluateVendorEligibility({ status: "active", documents: [rut, optional], asOf: "2026-12-10" }).eligible,
    ).toBe(true);
  });

  test("blocked and suspended vendors are not eligible", () => {
    expect(
      evaluateVendorEligibility({ status: "blocked", documents: [rut], asOf: "2026-12-10" }).blockers,
    ).toEqual([{ code: "VENDOR_NOT_ACTIVE", status: "blocked" }]);
    expect(
      evaluateVendorEligibility({ status: "suspended", documents: [rut], asOf: "2026-12-10" }).eligible,
    ).toBe(false);
  });

  test("reports every blocker together", () => {
    const result = evaluateVendorEligibility({
      status: "pending_review",
      documents: [camara],
      asOf: "2026-12-10",
    });
    expect(result.eligible).toBe(false);
    expect(result.blockers).toHaveLength(2);
  });

  test("a document expiring on the as-of date does not yet block", () => {
    expect(
      evaluateVendorEligibility({
        status: "active",
        documents: [{ kind: "rut", expiresOn: "2026-12-10", mandatory: true }],
        asOf: "2026-12-10",
      }).eligible,
    ).toBe(true);
  });

  test("rejects unknown status and invalid asOf", () => {
    expectRuleError(() => evaluateVendorEligibility({ status: "activo", documents: [], asOf: "2026-12-10" }), "INVALID_INPUT");
    expectRuleError(() => evaluateVendorEligibility({ status: "active", documents: [], asOf: "2026-02-30" }), "INVALID_INPUT");
  });
});
