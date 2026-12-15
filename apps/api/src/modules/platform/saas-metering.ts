/**
 * SaaS metering (M60 / RF-132 / issue #404): plans, subscriptions and usage
 * counters with a consumable limit.
 *
 * Pure functions, no I/O. Counters track consumable usage (e.g. add-on
 * events) against an optional per-period limit; exceeding the limit is
 * refused, never silently allowed. Money stays in minor units as bigint.
 */

export class MeteringError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "MeteringError";
    this.code = code;
  }
}

/** SaaS plan: one sellable plan per copropiedad. price_minor is the recurring price in minor units (bigint). */
export interface SaasPlan {
  id: string;
  copropertyId: string;
  code: string;
  name: string;
  priceMinor: bigint;
  currency: string;
  interval: "month" | "year";
  active: boolean;
  createdAt: string;
}

/** SaaS subscription: one active (or paused/canceled) subscription per copropiedad. */
export interface SaasSubscription {
  id: string;
  copropertyId: string;
  planId: string;
  status: "active" | "paused" | "canceled";
  startedAt: string;
  endedAt: string | null;
  createdAt: string;
}

/** Usage counter: consumable usage for one (copropiedad, metric, period). */
export interface UsageCounter {
  id: string;
  copropertyId: string;
  metric: string;
  period: string;
  value: bigint;
  limit: bigint | null;
  createdAt: string;
  updatedAt: string;
}

const AMOUNT_MUST_BE_POSITIVE = "amount_must_be_positive";
const LIMIT_EXCEEDED = "limit_exceeded";
const SUBSCRIPTION_NOT_ACTIVE = "subscription_not_active";

function assertPositiveMinor(value: bigint, label: string): void {
  if (typeof value !== "bigint" || value <= 0n) {
    throw new MeteringError(AMOUNT_MUST_BE_POSITIVE, `${label} must be a positive bigint of minor units`);
  }
}

/** How much of the limit is still available. Null when the counter is unlimited. */
export function remaining(counter: UsageCounter): bigint | null {
  if (counter.limit == null) return null;
  const rest = counter.limit - counter.value;
  return rest < 0n ? 0n : rest;
}

/** True when `amount` can be consumed from `counter` without passing its limit. */
export function canConsume(counter: UsageCounter, amount: bigint): boolean {
  if (typeof amount !== "bigint" || amount <= 0n) {
    throw new MeteringError(AMOUNT_MUST_BE_POSITIVE, "amount must be a positive bigint of minor units");
  }
  if (counter.limit == null) return true;
  return counter.value + amount <= counter.limit;
}

/** Consumes `amount` from `counter`, returning a copy with the incremented value. Refuses when the limit would be exceeded. */
export function consume(counter: UsageCounter, amount: bigint): UsageCounter {
  if (!canConsume(counter, amount)) {
    const rest = remaining(counter);
    throw new MeteringError(
      LIMIT_EXCEEDED,
      `usage limit exceeded for metric ${counter.metric} period ${counter.period}: ` +
        `value ${counter.value.toString()} + amount ${amount.toString()} ` +
        (rest == null ? "unlimited" : `limit ${counter.limit.toString()}, remaining ${rest.toString()}`),
    );
  }
  return { ...counter, value: counter.value + amount, updatedAt: new Date().toISOString() };
}

/** True when the subscription can be billed/consumed against (active and not ended). */
export function isBillable(subscription: SaasSubscription, now: string): boolean {
  if (subscription.status !== "active") return false;
  if (subscription.endedAt !== null && subscription.endedAt <= now) return false;
  if (subscription.startedAt > now) return false;
  return true;
}
