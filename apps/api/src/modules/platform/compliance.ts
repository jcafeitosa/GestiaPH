/**
 * platform_compliance: review of the support-session log (PLAT-15, PLAT-16).
 * Rows come from the append-only platform_support_session table, which holds no tenant data.
 * Export uses an allowlist: operator and coproperty are ids, not personal data.
 */
import { sql } from "drizzle-orm";
import { Role } from "../../auth/roles.ts";
import { runAsPlatformRole } from "./guard.ts";

export const SUPPORT_SESSION_EXPORT_FIELDS = [
  "id",
  "operator_user_id",
  "coproperty_id",
  "reason",
  "started_at",
  "expires_at",
] as const;

export type SupportSessionExportRow = Record<(typeof SUPPORT_SESSION_EXPORT_FIELDS)[number], string>;

/** Allowlist projection: any other column of the stored row is dropped. */
export function toSupportSessionExportRow(row: Record<string, unknown>): SupportSessionExportRow {
  const out = {} as SupportSessionExportRow;
  for (const field of SUPPORT_SESSION_EXPORT_FIELDS) {
    const value = row[field];
    if (value instanceof Date) out[field] = value.toISOString();
    else out[field] = value === null || value === undefined ? "" : String(value);
  }
  return out;
}

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100;

/** GET /v1/platform/compliance/support-sessions?limit=50 (newest first). platform_compliance only. */
export function handleComplianceSupportSessions(request: Request): Promise<Response> {
  return runAsPlatformRole(request, [Role.PLATFORM_COMPLIANCE], async (tx) => {
    const raw = new URL(request.url).searchParams.get("limit");
    const limit = raw === null ? DEFAULT_LIMIT : /^\d+$/.test(raw) ? Number(raw) : NaN;
    if (!(limit >= 1 && limit <= MAX_LIMIT)) {
      return Response.json(
        { error: "invalid_limit", message: `limit debe estar entre 1 y ${MAX_LIMIT}.` },
        { status: 400 },
      );
    }
    const rows = await tx.execute(sql`
      select id, operator_user_id, coproperty_id, reason, started_at, expires_at
      from platform_support_session
      order by started_at desc, id desc
      limit ${limit}
    `);
    return Response.json({
      support_sessions: (rows as unknown as Record<string, unknown>[]).map(toSupportSessionExportRow),
    });
  });
}
