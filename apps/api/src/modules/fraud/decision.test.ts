// The final decision combines the rules floor with the AI answer. Invariant under test: the AI can only add a hold. A rule hold is
// never released by an AI answer, and no AI status other than ok can produce allow.
import { describe, expect, test } from "bun:test";
import type { AiOutcome } from "./ai-port.ts";
import { AI_HOLD_SCORE, decide } from "./decision.ts";

const RULES_ALLOW = { outcome: "allow" as const, holdCodes: [] as string[] };
const RULES_HOLD = { outcome: "hold" as const, holdCodes: ["FR-07"] };

const ok = (score: number, severity: "low" | "medium" | "high" = "low", reasons: { code: string; summary: string }[] = []): AiOutcome => ({
  status: "ok",
  output: { score, severity, reasons },
});

describe("AI can only add holds", () => {
  test("a rule hold is final: a perfect AI answer does not release it", () => {
    const result = decide(RULES_HOLD, ok(0, "low"));
    expect(result.finalDecision).toBe("hold");
    expect(result.holdReasons).toEqual(["rule:FR-07"]);
  });

  test("a rule hold is final whatever the AI says, for every AI status", () => {
    const statuses: AiOutcome[] = [
      ok(0, "low"),
      { status: "ai_unavailable", reason: "x" },
      { status: "timeout" },
      { status: "invalid_output" },
      { status: "ai_quota_exceeded" },
    ];
    for (const ai of statuses) expect(decide(RULES_HOLD, ai).finalDecision).toBe("hold");
  });

  test("the AI holds an act the rules allowed when the risk is at the threshold", () => {
    expect(decide(RULES_ALLOW, ok(AI_HOLD_SCORE)).finalDecision).toBe("hold");
    expect(decide(RULES_ALLOW, ok(0.9)).finalDecision).toBe("hold");
  });

  test("the AI holds an act the rules allowed when its severity is high, even with a low score", () => {
    expect(decide(RULES_ALLOW, ok(0.1, "high")).finalDecision).toBe("hold");
  });

  test("the AI reasons become the hold reasons, as codes", () => {
    const result = decide(RULES_ALLOW, ok(0.7, "medium", [{ code: "unusual_payee", summary: "Beneficiario poco frecuente." }]));
    expect(result.holdReasons).toEqual(["ai:unusual_payee"]);
  });
});

describe("fail-closed on every non-ok AI status", () => {
  test("unavailable, timeout, invalid output and quota exceeded hold an act the rules allowed", () => {
    const cases: [AiOutcome, string][] = [
      [{ status: "ai_unavailable", reason: "ai_provider_not_wired" }, "ai:ai_unavailable"],
      [{ status: "timeout" }, "ai:timeout"],
      [{ status: "invalid_output" }, "ai:invalid_output"],
      [{ status: "ai_quota_exceeded" }, "ai:ai_quota_exceeded"],
    ];
    for (const [ai, reason] of cases) {
      const result = decide(RULES_ALLOW, ai);
      expect(result.finalDecision).toBe("hold");
      expect(result.holdReasons).toEqual([reason]);
    }
  });
});

describe("allow is reachable only through the rules and a low-risk ok answer", () => {
  test("rules allow, AI ok and low: allow with no hold reasons", () => {
    expect(decide(RULES_ALLOW, ok(0.1, "low"))).toEqual({ finalDecision: "allow", holdReasons: [] });
  });

  test("the threshold is strict on the allow side: just below it still allows", () => {
    expect(decide(RULES_ALLOW, ok(AI_HOLD_SCORE - 0.01, "low")).finalDecision).toBe("allow");
  });

  test("exhaustive: allow only for rules allow, AI ok, score below threshold and not high severity", () => {
    const rulesOptions = [RULES_ALLOW, RULES_HOLD];
    const aiOptions: AiOutcome[] = [
      ok(0, "low"),
      ok(0.49, "medium"),
      ok(0.5, "low"),
      ok(0.2, "high"),
      { status: "ai_unavailable", reason: "x" },
      { status: "timeout" },
      { status: "invalid_output" },
      { status: "ai_quota_exceeded" },
    ];
    for (const rules of rulesOptions) {
      for (const ai of aiOptions) {
        const result = decide(rules, ai);
        const mayAllow = rules.outcome === "allow" && ai.status === "ok" && ai.output.score < AI_HOLD_SCORE && ai.output.severity !== "high";
        expect(result.finalDecision === "allow").toBe(mayAllow);
      }
    }
  });
});
