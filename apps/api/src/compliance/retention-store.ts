// Retention purge execution (RF-027 #314). Reads the single `retention_policy` row and lets the pure
// decision in retention.ts refuse closed: no row, no period, no legal basis, legal hold, automatic
// purge disabled — all write nothing. An eligible purge anonymises through the SECURITY DEFINER SQL
// function (migration 0152) and appends one `purge.executed` audit record in the same transaction;
// transactional rows are never DELETEd. Categories without an executor here refuse as `no_executor`
// until their treatment is designed (security_audit chain, visitor/staff follow-ups).
import { createHash } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { retentionPolicy } from "../db/schema.ts";
import { appendAuditEntry, loadAuditChainKey } from "../modules/compliance/audit-log.ts";
import { withTenantContext, type DbTx } from "../tenant/rls.ts";
import type { TenantContext } from "../tenant/types.ts";
import {
  buildPurgeExecutedEvent,
  purgeDecision,
  type PurgeExecutedEvent,
  type PurgeRefusalReason,
  type RetentionCategory,
  type RetentionPolicy,
} from "./retention.ts";

export type RetentionPurgeResult =
  | {
      executed: false;
      reason: PurgeRefusalReason | "no_executor";
      category: RetentionCategory;
      countryCode: string;
      anonymized: 0;
    }
  | {
      executed: true;
      reason: "eligible";
      category: RetentionCategory;
      countryCode: string;
      anonymized: number;
      /** The `purge.executed` record appended to the audit log; null when nothing was past retention. */
      event: PurgeExecutedEvent | null;
    };

/** Categories with a purge executor in this module. Everything else fails closed as `no_executor`. */
const EXECUTABLE_CATEGORIES: ReadonlySet<RetentionCategory> = new Set(["access_auth_log"]);

function toPolicy(row: typeof retentionPolicy.$inferSelect): RetentionPolicy {
  return {
    category: row.category as RetentionCategory,
    countryCode: row.countryCode,
    legalBasisRef: row.legalBasisRef,
    periodMonths: row.periodMonths,
    trigger: row.triggerKind as RetentionPolicy["trigger"],
    action: row.action as RetentionPolicy["action"],
    legalHold: row.legalHold,
    purgeEnabled: row.purgeEnabled,
  };
}

/** Loads the policy row for (country, category) inside the caller's transaction, or null when absent. */
export async function loadRetentionPolicy(
  tx: DbTx,
  countryCode: string,
  category: RetentionCategory,
): Promise<RetentionPolicy | null> {
  const [row] = await tx
    .select()
    .from(retentionPolicy)
    .where(and(eq(retentionPolicy.countryCode, countryCode), eq(retentionPolicy.category, category)))
    .limit(1);
  return row ? toPolicy(row) : null;
}

/**
 * Runs one retention purge pass for a tenant. The per-record decision is evaluated at the period
 * boundary (a record exactly `periodMonths` old at `now`), which is the same refusal ladder the pure
 * tests pin; the SQL function then anonymises everything at or past that boundary.
 */
export function executeRetentionPurge(
  ctx: TenantContext,
  category: RetentionCategory,
  countryCode = "CO",
  now: Date = new Date(),
): Promise<RetentionPurgeResult> {
  return withTenantContext(ctx, async (tx) => {
    const policy = await loadRetentionPolicy(tx, countryCode, category);
    const boundary = new Date(now.getTime());
    if (policy?.periodMonths != null) boundary.setUTCMonth(boundary.getUTCMonth() - policy.periodMonths);
    const decision = purgeDecision(policy, boundary, now);
    if (!decision.eligible) {
      return { executed: false, reason: decision.reason, category, countryCode, anonymized: 0 } as const;
    }
    if (!EXECUTABLE_CATEGORIES.has(category) || policy === null) {
      return { executed: false, reason: "no_executor", category, countryCode, anonymized: 0 } as const;
    }

    const rows = await tx.execute<{ n: number }>(
      sql`select access_audit_log_purge_expired(${ctx.copropertyId}::uuid, make_interval(months => ${policy.periodMonths})) as n`,
    );
    const anonymized = Number(rows[0]?.n ?? 0);
    if (anonymized === 0) {
      return { executed: true, reason: "eligible", category, countryCode, anonymized: 0, event: null } as const;
    }

    const event = buildPurgeExecutedEvent({ policy, copropertyId: ctx.copropertyId, count: anonymized, executedAt: now });
    await appendAuditEntry(
      tx,
      ctx.copropertyId,
      {
        actorType: "system",
        actorId: null,
        action: event.type,
        entityRef: `retention:${category}`,
        payloadRef: `retention-purge:${category}:${countryCode}`,
        payloadHash: createHash("sha256").update(JSON.stringify(event)).digest("hex"),
      },
      loadAuditChainKey(),
    );
    return { executed: true, reason: "eligible", category, countryCode, anonymized, event } as const;
  });
}
