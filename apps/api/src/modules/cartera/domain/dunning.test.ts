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
