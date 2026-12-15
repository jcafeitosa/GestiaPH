import { sql } from "drizzle-orm";
import type { DbTx } from "./rls.ts";
import { accessAuditLog } from "../db/schema.ts";

export type AccessAuditAction =
  | "coproperty.switch"
  | "invitation.create"
  | "invitation.accept"
  // M43 vendor portal (migration 0085 extends access_audit_log_action_check to match).
  | "vendor.invitation.create"
  | "vendor.bid.submit"
  | "vendor.bid.open_request"
  | "vendor.bid.open"
  | "vendor.bid.open_refused"
  | "vendor.bid.unseal_failed"
  | "vendor.bid.open_request_cancelled"
  // Written by the owner-side integrity audit (vendor-bid-integrity.ts) when a stored opening no longer matches its commitment.
  | "vendor.bid.commitment_divergence";

/**
 * Appends one row to access_audit_log. Call inside the tenant transaction of the coproperty the action touches,
 * so the RLS WITH CHECK confirms the row belongs to that coproperty.
 * ip is PII and is never returned by any API.
 */
export async function recordAccessAudit(
  tx: DbTx,
  entry: {
    userId: string;
    copropertyId: string;
    countryCode: string;
    action: AccessAuditAction;
    ip: string | null;
    /** Structured context (object). Never put amounts, references or commitments here. */
    details?: Record<string, string | number | null>;
  },
): Promise<void> {
  await tx.insert(accessAuditLog).values({
    userId: entry.userId,
    copropertyId: entry.copropertyId,
    countryCode: entry.countryCode,
    action: entry.action,
    ipAddress: entry.ip,
    // Serialized here: the driver would otherwise store the JSON text as a JSON string, which the object check refuses.
    details: entry.details ? (sql`${JSON.stringify(entry.details)}::text::jsonb` as unknown as Record<string, unknown>) : null,
  });
}

/**
 * Client IP from the reverse proxy. apps/web/nginx.conf sets X-Real-IP from $remote_addr (overwrites any
 * client value). X-Forwarded-For is appended to, so its first entry is client-controlled: it is not used.
 * Without that proxy in front, the header is client-controlled: the value is evidence only, not identity.
 */
export function clientIp(req: Request): string | null {
  return req.headers.get("x-real-ip")?.trim() || null;
}
