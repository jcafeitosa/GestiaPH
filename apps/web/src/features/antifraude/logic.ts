// Pure rules for the M53 holds console, shared by the page and its tests.
import type { FraudHold } from "./api.ts";

export type HoldFilter = "all" | FraudHold["status"];

/** Open holds first (the consejo queue), then newest first inside each status. */
export function sortFraudHolds(items: readonly FraudHold[]): FraudHold[] {
  const rank = (s: FraudHold["status"]) => (s === "open" ? 0 : 1);
  return [...items].sort(
    (a, b) => rank(a.status) - rank(b.status) || b.created_at.localeCompare(a.created_at),
  );
}

export function filterFraudHolds(items: readonly FraudHold[], filter: HoldFilter): FraudHold[] {
  return sortFraudHolds(filter === "all" ? items : items.filter((h) => h.status === filter));
}

/** A hold can be released from this console only while open and with its council vote already opened. */
export function canReleaseHold(hold: FraudHold): boolean {
  return hold.status === "open" && hold.council_approval_id !== null;
}

export function canRejectHold(hold: FraudHold): boolean {
  return hold.status === "open";
}

/** Only the rules that held the act explain the retention; allow/not_applicable stay out of the card. */
export function holdingRules(hold: FraudHold) {
  return hold.assessment.rules.filter((r) => r.outcome === "hold");
}

/** Formats a minor-unit amount (COP centavos) as whole pesos; the division by 100 happens only here. */
export function formatCop(amount: number | null): string | null {
  if (amount === null) return null;
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(amount / 100);
}
