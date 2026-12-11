/**
 * Wompi split planner (M9 G-PAY). Pure; no I/O.
 *
 * Sandbox only: this planner refuses the production environment (CEO, 2026-12-11).
 * The Wompi fee, the platform commission and every beneficiary share are inputs, never
 * constants. All amounts are integer minor units (bigint). The allocations always sum
 * exactly to the gross amount; rounding remainders go to the largest share, ties by id.
 */
import { PaymentRuleError, type WompiEnv } from "./payments.ts";

export interface SplitBeneficiary {
  /** Beneficiary id, e.g. administradora or condominio tenant. Unique within one split. */
  id: string;
  /** Share of the distributable amount, in basis points. All shares must sum to 10000. */
  shareBps: number;
}

export interface SplitInput {
  env: WompiEnv;
  grossCents: bigint;
  /** Wompi fee for this transaction, as reported by the sandbox. Must be below the gross amount. */
  wompiFeeCents: bigint;
  /** Platform commission on the net amount, in basis points (0..10000). Injected per contract. */
  platformCommissionBps: number;
  beneficiaries: readonly SplitBeneficiary[];
}

export interface SplitAllocation {
  id: string;
  amountCents: bigint;
}

export interface SplitPlan {
  grossCents: bigint;
  wompiFeeCents: bigint;
  netCents: bigint;
  platformCommissionCents: bigint;
  distributableCents: bigint;
  allocations: readonly SplitAllocation[];
}

const BPS_TOTAL = 10_000n;

function assertBps(value: number, label: string): void {
  if (!Number.isInteger(value) || value < 0 || value > 10_000) {
    throw new PaymentRuleError(`${label} must be an integer between 0 and 10000`);
  }
}

export function planSplit(input: SplitInput): SplitPlan {
  if (input.env !== "sandbox") {
    throw new PaymentRuleError("split planning runs only in the Wompi sandbox (G-PAY)");
  }
  if (input.grossCents <= 0n) throw new PaymentRuleError("grossCents must be positive");
  if (input.wompiFeeCents < 0n || input.wompiFeeCents >= input.grossCents) {
    throw new PaymentRuleError("wompiFeeCents must be >= 0 and below grossCents");
  }
  assertBps(input.platformCommissionBps, "platformCommissionBps");
  if (input.beneficiaries.length === 0) throw new PaymentRuleError("at least one beneficiary is required");
  // Ids are normalized once, so " a" and "a" cannot both pass the duplicate check and then collide in the allocation.
  const beneficiaries = input.beneficiaries.map((b) => ({ ...b, id: b.id.trim() }));

  const seen = new Set<string>();
  let shareTotal = 0;
  for (const b of beneficiaries) {
    if (b.id.length === 0) throw new PaymentRuleError("beneficiary id is required");
    if (seen.has(b.id)) throw new PaymentRuleError(`duplicate beneficiary: ${b.id}`);
    seen.add(b.id);
    assertBps(b.shareBps, `shareBps for ${b.id}`);
    shareTotal += b.shareBps;
  }
  if (shareTotal !== 10_000) throw new PaymentRuleError("beneficiary shares must sum to 10000 bps");

  const netCents = input.grossCents - input.wompiFeeCents;
  const platformCommissionCents = (netCents * BigInt(input.platformCommissionBps)) / BPS_TOTAL;
  const distributableCents = netCents - platformCommissionCents;
  if (distributableCents <= 0n) {
    throw new PaymentRuleError("distributable amount must be positive after fee and commission");
  }

  const allocations: SplitAllocation[] = beneficiaries.map((b) => ({
    id: b.id,
    amountCents: (distributableCents * BigInt(b.shareBps)) / BPS_TOTAL,
  }));

  // Rounding remainder goes to the largest share; ties resolved by id for determinism.
  const assigned = allocations.reduce((sum, a) => sum + a.amountCents, 0n);
  const remainder = distributableCents - assigned;
  if (remainder > 0n) {
    const largest = [...beneficiaries].sort((a, b) =>
      b.shareBps !== a.shareBps ? b.shareBps - a.shareBps : a.id < b.id ? -1 : 1,
    )[0];
    const target = allocations.find((a) => a.id === largest?.id);
    if (target) target.amountCents += remainder;
  }

  return {
    grossCents: input.grossCents,
    wompiFeeCents: input.wompiFeeCents,
    netCents,
    platformCommissionCents,
    distributableCents,
    allocations,
  };
}
