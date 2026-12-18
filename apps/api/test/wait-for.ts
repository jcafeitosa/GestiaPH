// Condition waits for integration tests (RF-099, #371). Background sends (Better Auth mails its own
// verification/reset links fire-and-forget) expose no awaitable handle, so suites poll the outbox —
// but they poll on a *condition* with a deadline, never sleep a fixed duration and hope. The poll
// interval is pacing only; correctness never depends on it.

export interface WaitForOptions {
  /** Overall deadline in milliseconds. Default 5_000. */
  timeoutMs?: number;
  /** Pacing between probes in milliseconds. Default 50. */
  intervalMs?: number;
  /** Label used in the timeout error. */
  label?: string;
}

/**
 * Polls `probe` until it returns a truthy value, then returns that value. Throws after the deadline
 * with the last probe result described, instead of returning empty and failing later on a downstream
 * assertion that hides which wait timed out.
 */
export async function waitForCondition<T>(
  probe: () => Promise<T | null | undefined>,
  options: WaitForOptions = {},
): Promise<T> {
  const timeoutMs = options.timeoutMs ?? 5_000;
  const intervalMs = options.intervalMs ?? 50;
  const label = options.label ?? "condition";
  const deadline = Date.now() + timeoutMs;
  let last: T | null | undefined;
  for (;;) {
    last = await probe();
    if (last) return last;
    if (Date.now() >= deadline) {
      throw new Error(`waitForCondition: ${label} not met within ${timeoutMs} ms`);
    }
    await Bun.sleep(intervalMs);
  }
}

/**
 * Negative counterpart: asserts `probe` stays empty for the whole observation window and fails as
 * soon as something appears. Absence cannot be proven instantly (a stray background send could land
 * late), so a bounded window is inherent; what makes this deterministic is that the window is a
 * named budget checked by condition, not a blind sleep followed by a single read — a send landing
 * at any point in the window is caught, and nothing depends on how fast it arrives.
 */
export async function expectStaysEmptyFor(
  probe: () => Promise<readonly unknown[]>,
  options: WaitForOptions = {},
): Promise<void> {
  const timeoutMs = options.timeoutMs ?? 1_000;
  const intervalMs = options.intervalMs ?? 50;
  const label = options.label ?? "stray send";
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const found = await probe();
    if (found.length > 0) {
      throw new Error(`expectStaysEmptyFor: ${label} appeared within ${timeoutMs} ms window: ${JSON.stringify(found)}`);
    }
    if (Date.now() >= deadline) return;
    await Bun.sleep(intervalMs);
  }
}
