/**
 * Dunning plan for overdue charges (M8 Cartera). Pure; no I/O.
 *
 * Steps and their day thresholds are inputs (decisions by the administradora or the
 * jurisdiction rule), never constants here. For each charge the plan proposes the
 * highest step reached that has not yet been sent, so a charge never receives the same
 * step twice and never gets a lower step after a higher one.
 *
 * Any step that leads to a legal action must come from a jurisdiction rule marked
 * [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]; this module only orders the steps.
 */
import { CarteraRuleError } from "./cartera.ts";

export interface DunningStep {
  id: string;
  /** Minimum days late for this step to apply. */
  minDaysLate: number;
  /** Action label the operator or a notifier executes, e.g. "recordatorio". */
  action: string;
}

export interface OverdueCharge {
  chargeId: string;
  daysLate: number;
}

export interface DunningAction {
  chargeId: string;
  stepId: string;
  action: string;
}

/** Keys already sent, formatted as `${chargeId}:${stepId}`. */
export type SentKeys = ReadonlySet<string>;

export function planDunning(input: {
  charges: readonly OverdueCharge[];
  steps: readonly DunningStep[];
  sent: SentKeys;
}): DunningAction[] {
  const ids = new Set<string>();
  for (const s of input.steps) {
    if (s.id.trim().length === 0) throw new CarteraRuleError("dunning step id is required");
    if (ids.has(s.id)) throw new CarteraRuleError(`duplicate dunning step: ${s.id}`);
    ids.add(s.id);
    if (!Number.isInteger(s.minDaysLate) || s.minDaysLate < 0) {
      throw new CarteraRuleError(`minDaysLate for ${s.id} must be a non-negative integer`);
    }
  }
  const thresholds = new Set(input.steps.map((s) => s.minDaysLate));
  if (thresholds.size !== input.steps.length) {
    throw new CarteraRuleError("dunning steps must have distinct minDaysLate");
  }
  // Ordered by threshold, highest first, so the first match is the highest step reached.
  const ordered = [...input.steps].sort((a, b) => b.minDaysLate - a.minDaysLate);

  const actions: DunningAction[] = [];
  const chargeIds = new Set<string>();
  for (const charge of input.charges) {
    if (charge.chargeId.trim().length === 0) throw new CarteraRuleError("chargeId is required");
    if (chargeIds.has(charge.chargeId)) throw new CarteraRuleError(`duplicate chargeId: ${charge.chargeId}`);
    chargeIds.add(charge.chargeId);
    if (!Number.isInteger(charge.daysLate) || charge.daysLate < 0) {
      throw new CarteraRuleError(`daysLate for ${charge.chargeId} must be a non-negative integer`);
    }
    const step = ordered.find((s) => charge.daysLate >= s.minDaysLate);
    if (!step) continue;
    // Never propose a step below the highest one already sent (e.g. after a payment plan lowers daysLate).
    const sentThresholds = input.steps
      .filter((s) => input.sent.has(`${charge.chargeId}:${s.id}`))
      .map((s) => s.minDaysLate);
    const highestSent = sentThresholds.length > 0 ? Math.max(...sentThresholds) : -1;
    if (step.minDaysLate < highestSent) continue;
    if (input.sent.has(`${charge.chargeId}:${step.id}`)) continue;
    actions.push({ chargeId: charge.chargeId, stepId: step.id, action: step.action });
  }
  return actions;
}
