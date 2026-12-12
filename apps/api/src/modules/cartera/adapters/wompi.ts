/**
 * Wompi adapter for cartera (M9 maps into the core). Provider vocabulary stays here.
 * RN-2: only APPROVED confirms money. DECLINED, VOIDED and ERROR record the
 * attempt without moving the balance. PENDING waits.
 */
import { CarteraRuleError, canApplySettledPayment } from "../domain/cartera.ts";

export type WompiStatus = "APPROVED" | "DECLINED" | "VOIDED" | "ERROR" | "PENDING";

export type WompiEffect = "apply" | "record_only" | "wait";

export function wompiEffect(status: WompiStatus): WompiEffect {
  switch (status) {
    case "APPROVED":
      return "apply";
    case "DECLINED":
    case "VOIDED":
    case "ERROR":
      return "record_only";
    case "PENDING":
      return "wait";
    default:
      throw new CarteraRuleError(`unknown Wompi status: ${String(status)}`);
  }
}

/** RN-1: a Wompi transaction id is applied at most once (checked against the ledger). */
export function canApplyWompiTransaction(
  status: WompiStatus,
  alreadyApplied: boolean,
): boolean {
  return canApplySettledPayment({
    settled: wompiEffect(status) === "apply",
    alreadyApplied,
  });
}
