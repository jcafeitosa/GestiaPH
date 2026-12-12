// Final decision of an act: the rules are the floor, the AI can only add a hold. Pure, no I/O.
//
// Invariants (tested in decision.test.ts):
// - A rule hold is final. No AI answer, however good, turns it into allow (M53 RN-12, RN-13, RN-29).
// - Any AI outcome other than ok holds the act (fail-closed): unavailable, timeout, invalid output, quota exceeded.
// - An ok answer holds when the risk is at or above AI_HOLD_SCORE or the severity is high. Below that the act follows the rules.
// - The result is "allow" only when the rules allowed and the AI answered ok with a low risk. Nothing else produces allow.
import type { AiOutcome } from "./ai-port.ts";
import type { RuleEvaluation } from "./rules.ts";

/** [INFERÊNCIA] D-3 calibration. Risk at or above this score holds the act. */
export const AI_HOLD_SCORE = 0.5;

export type FinalDecision = {
	finalDecision: "hold" | "allow";
	/** Why the act is held (codes only), in the order the decision read them. Empty for allow. */
	holdReasons: string[];
};

export function decide(
	rules: { outcome: RuleEvaluation["outcome"]; holdCodes: readonly string[] },
	ai: AiOutcome,
): FinalDecision {
	if (rules.outcome === "hold") {
		return {
			finalDecision: "hold",
			holdReasons: rules.holdCodes.map((code) => `rule:${code}`),
		};
	}
	if (ai.status !== "ok") {
		return { finalDecision: "hold", holdReasons: [`ai:${ai.status}`] };
	}
	if (ai.output.score >= AI_HOLD_SCORE || ai.output.severity === "high") {
		const reasons = ai.output.reasons.map((r) => `ai:${r.code}`);
		return {
			finalDecision: "hold",
			holdReasons: reasons.length > 0 ? reasons : ["ai:risk_above_threshold"],
		};
	}
	return { finalDecision: "allow", holdReasons: [] };
}
