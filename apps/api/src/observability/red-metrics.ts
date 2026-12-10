/**
 * RED metrics per route (G-OBS-DASHBOARD, PLAT-22): request rate, error count and duration.
 * In-process aggregate only. The export backend is pending the OpenTelemetry ADR (PLAT-18).
 * Labels are the route template (`/v1/platform/coproperties`), never the raw URL, so no ids leak into labels.
 */

export type RouteStats = {
  route: string;
  requests: number;
  errors: number;
  durationMsTotal: number;
  durationMsMax: number;
};

export class RedMetrics {
  private readonly stats = new Map<string, RouteStats>();

  /** Records one request. A status of 5xx counts as an error (RED "errors" means server-side failures). */
  record(route: string, status: number, durationMs: number): void {
    const current = this.stats.get(route) ?? {
      route,
      requests: 0,
      errors: 0,
      durationMsTotal: 0,
      durationMsMax: 0,
    };
    current.requests += 1;
    if (status >= 500) current.errors += 1;
    current.durationMsTotal += durationMs;
    current.durationMsMax = Math.max(current.durationMsMax, durationMs);
    this.stats.set(route, current);
  }

  snapshot(): RouteStats[] {
    return [...this.stats.values()].map((s) => ({ ...s })).sort((a, b) => a.route.localeCompare(b.route));
  }
}
