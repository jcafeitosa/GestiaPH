import { describe, expect, test } from "bun:test";
import { CarteraRuleError } from "./cartera.ts";
import { planDunning, type DunningStep } from "./dunning.ts";

const steps: DunningStep[] = [
  { id: "recordatorio", minDaysLate: 1, action: "enviar_recordatorio" },
  { id: "aviso", minDaysLate: 30, action: "enviar_aviso_mora" },
  { id: "gestion", minDaysLate: 60, action: "gestion_prejuridica" },
];

describe("planDunning", () => {
  test("proposes the highest step reached, not every lower one", () => {
    const actions = planDunning({
      charges: [{ chargeId: "c1", daysLate: 45 }],
      steps,
      sent: new Set(),
    });
    expect(actions).toEqual([{ chargeId: "c1", stepId: "aviso", action: "enviar_aviso_mora" }]);
  });

  test("a charge below the first threshold gets nothing", () => {
    expect(planDunning({ charges: [{ chargeId: "c2", daysLate: 0 }], steps, sent: new Set() })).toEqual([]);
  });

  test("a step already sent is not proposed again", () => {
    const actions = planDunning({
      charges: [{ chargeId: "c1", daysLate: 45 }],
      steps,
      sent: new Set(["c1:aviso"]),
    });
    expect(actions).toEqual([]);
  });

  test("a charge that reached a higher step gets it even if lower steps were sent", () => {
    const actions = planDunning({
      charges: [{ chargeId: "c1", daysLate: 70 }],
      steps,
      sent: new Set(["c1:recordatorio", "c1:aviso"]),
    });
    expect(actions[0]?.stepId).toBe("gestion");
  });

  test("validates step ids, thresholds and days late", () => {
    expect(() =>
      planDunning({ charges: [], steps: [steps[0] ?? { id: "x", minDaysLate: 0, action: "a" }, { id: "recordatorio", minDaysLate: 5, action: "a" }], sent: new Set() }),
    ).toThrow(CarteraRuleError);
    expect(() =>
      planDunning({ charges: [], steps: [{ id: "x", minDaysLate: -1, action: "a" }], sent: new Set() }),
    ).toThrow(CarteraRuleError);
    expect(() =>
      planDunning({ charges: [{ chargeId: "c", daysLate: -3 }], steps, sent: new Set() }),
    ).toThrow(CarteraRuleError);
  });
});

describe("planDunning monotonicity and boundaries", () => {
  test("after a higher step was sent, a lower step is never proposed when daysLate drops", () => {
    const actions = planDunning({
      charges: [{ chargeId: "c1", daysLate: 45 }],
      steps,
      sent: new Set(["c1:gestion"]),
    });
    expect(actions).toEqual([]);
  });

  test("daysLate exactly equal to a threshold reaches that step", () => {
    const actions = planDunning({ charges: [{ chargeId: "c1", daysLate: 30 }], steps, sent: new Set() });
    expect(actions[0]?.stepId).toBe("aviso");
  });

  test("two steps with the same minDaysLate are refused", () => {
    expect(() =>
      planDunning({
        charges: [],
        steps: [
          { id: "a", minDaysLate: 10, action: "x" },
          { id: "b", minDaysLate: 10, action: "y" },
        ],
        sent: new Set(),
      }),
    ).toThrow(CarteraRuleError);
  });
});

describe("dunning chargeId (QA)", () => {
  const steps: DunningStep[] = [{ id: "s1", minDaysLate: 1, action: "reminder" }];

  test("a duplicate chargeId in one run is rejected", () => {
    expect(() =>
      planDunning({
        charges: [
          { chargeId: "c1", daysLate: 3 },
          { chargeId: "c1", daysLate: 3 },
        ],
        steps,
        sent: new Set(),
      }),
    ).toThrow(CarteraRuleError);
  });

  test("an empty chargeId is rejected", () => {
    expect(() => planDunning({ charges: [{ chargeId: " ", daysLate: 3 }], steps, sent: new Set() })).toThrow(
      CarteraRuleError,
    );
  });
});
