import { describe, expect, test } from "bun:test";
import { fraudCapabilities, type FraudHold } from "./api.ts";
import { canRejectHold, canReleaseHold, filterFraudHolds, formatCop, holdingRules } from "./logic.ts";

const hold = (over: Partial<FraudHold>): FraudHold => ({
  id: "11111111-2222-4333-8444-555555555555",
  assessment_id: "11111111-2222-4333-8444-555555555556",
  assessment: {
    act_type: "payment.outgoing",
    subject_type: "payment_intent",
    subject_id: "11111111-2222-4333-8444-555555555557",
    amount_cop: 1500000,
    rule_outcome: "hold",
    rules: [
      { code: "FR-01", outcome: "hold", summary: "cuenta nueva" },
      { code: "FR-02", outcome: "allow", summary: "ok" },
    ],
    ai: { status: "ai_unavailable", score: null, severity: null, reasons: [] },
  },
  status: "open",
  council_approval_id: "apr-1",
  decided_at: null,
  decision_reason: null,
  created_at: "2026-12-12T14:00:00Z",
  ...over,
});

describe("fraud holds console rules", () => {
  test("capabilities mirror M53 policy: consejo releases, director rejects, residente sees nothing", () => {
    expect(fraudCapabilities(["consejero"])).toEqual({ canRead: true, canRelease: true, canReject: false });
    expect(fraudCapabilities(["director"])).toEqual({ canRead: true, canRelease: false, canReject: true });
    expect(fraudCapabilities(["admin_ph"]).canRelease).toBe(false);
    expect(fraudCapabilities(["residente"]).canRead).toBe(false);
  });
  test("release needs an open hold with an opened council vote; reject needs open", () => {
    expect(canReleaseHold(hold({}))).toBe(true);
    expect(canReleaseHold(hold({ council_approval_id: null }))).toBe(false);
    expect(canReleaseHold(hold({ status: "released" }))).toBe(false);
    expect(canRejectHold(hold({ council_approval_id: null }))).toBe(true);
    expect(canRejectHold(hold({ status: "rejected" }))).toBe(false);
  });
  test("open first, newest first; filter by status", () => {
    const items = [
      hold({ status: "released", created_at: "2026-12-12T15:00:00Z" }),
      hold({ created_at: "2026-12-12T13:00:00Z" }),
      hold({ created_at: "2026-12-12T16:00:00Z" }),
    ];
    expect(filterFraudHolds(items, "all").map((h) => h.created_at)).toEqual([
      "2026-12-12T16:00:00Z",
      "2026-12-12T13:00:00Z",
      "2026-12-12T15:00:00Z",
    ]);
    expect(filterFraudHolds(items, "released")).toHaveLength(1);
  });
  test("only holding rules explain the card; COP formats es-CO", () => {
    expect(holdingRules(hold({})).map((r) => r.code)).toEqual(["FR-01"]);
    expect(formatCop(null)).toBeNull();
    expect(formatCop(1500000)).toContain("1.500.000");
  });
});
