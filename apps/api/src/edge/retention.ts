// Edge event media retention (RF-179 #451, spec M71 §7): snapshot references and plate
// hashes are the personal-data surface of edge events. The purge (migration 0146,
// edge_event_media_purge_expired) clears both past the retention; the event row stays.
// The default follows the spec's provisional term (30 days for events/snapshots);
// bounds 7..365 days are enforced again in the database function.
import { sql } from "drizzle-orm";
import { withTenantContext } from "../tenant/rls.ts";
import type { TenantContext } from "../tenant/types.ts";

export const EDGE_MEDIA_RETENTION_DAYS = 30;
export const EDGE_MEDIA_RETENTION_MIN_DAYS = 7;
export const EDGE_MEDIA_RETENTION_MAX_DAYS = 365;

/** Cutoff instant: events that occurred at or before it are past retention. Pure. */
export function edgeMediaRetentionCutoff(now: Date, retentionDays: number = EDGE_MEDIA_RETENTION_DAYS): Date {
  return new Date(now.getTime() - retentionDays * 24 * 60 * 60 * 1000);
}

/** True when an event is past the media retention at `now`. Pure. */
export function isPastEdgeMediaRetention(occurredAt: Date, now: Date, retentionDays: number = EDGE_MEDIA_RETENTION_DAYS): boolean {
  return occurredAt.getTime() <= edgeMediaRetentionCutoff(now, retentionDays).getTime();
}

/**
 * Clears snapshot_ref and plate_hash on this tenant's events past the retention
 * (migration 0146 function, which checks the tenant GUC and the retention bounds).
 * Runs inside withTenantContext, so RLS applies to the app role.
 */
export function purgeExpiredEdgeMedia(ctx: TenantContext, retentionDays = EDGE_MEDIA_RETENTION_DAYS): Promise<number> {
  return withTenantContext(ctx, async (tx) => {
    const rows = await tx.execute(
      sql`select edge_event_media_purge_expired(${ctx.copropertyId}::uuid, make_interval(days => ${retentionDays})) as n`,
    );
    const first = (rows as unknown as Array<{ n: number }>)[0];
    return first?.n ?? 0;
  });
}
