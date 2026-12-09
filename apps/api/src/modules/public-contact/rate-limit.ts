// In-process fixed-window limiter. State is per process: with several API instances the effective limit multiplies.
export type FixedWindowLimiter = {
  /** Returns null when the hit is allowed, or the milliseconds until the window resets when limited. */
  hit(key: string, now?: number): number | null;
};

type Window = { start: number; count: number };

const SWEEP_THRESHOLD = 10_000;

export function createFixedWindowLimiter({ limit, windowMs }: { limit: number; windowMs: number }): FixedWindowLimiter {
  const windows = new Map<string, Window>();

  return {
    hit(key, now = Date.now()) {
      if (windows.size > SWEEP_THRESHOLD) {
        for (const [k, w] of windows) if (now - w.start >= windowMs) windows.delete(k);
      }
      const w = windows.get(key);
      if (!w || now - w.start >= windowMs) {
        windows.set(key, { start: now, count: 1 });
        return null;
      }
      if (w.count >= limit) return windowMs - (now - w.start);
      w.count += 1;
      return null;
    },
  };
}

/** Client key from the first X-Forwarded-For hop. Only trust this behind a proxy that sets the header. */
export function clientKey(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}
