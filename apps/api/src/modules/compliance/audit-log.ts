// M34-1: append-only, hash-chained audit trail per coproperty (M34 RN-5, RN-9).
// The database assigns seq, prev_hash and row_hash (migration 0099, trigger audit_log_chain). This module only
// supplies the facts of the event. It never stores content: payload_ref points to the payload, payload_hash is its digest.
import { sql } from "drizzle-orm";
import type { DbTx } from "../../tenant/rls.ts";

export const AUDIT_ACTOR_TYPES = ["user", "agent", "system"] as const;
export type AuditActorType = (typeof AUDIT_ACTOR_TYPES)[number];

export interface AuditEntryInput {
  actorType: AuditActorType;
  /** Null for system events. Never a name, document or contact: this is an identifier. */
  actorId: string | null;
  /** Dotted action name, for example "act.blocked" or "purge.executed". */
  action: string;
  /** Reference to the entity acted on, for example "approval:appr-001". */
  entityRef: string;
  payloadRef?: string | null;
  /** 64 lowercase hex characters (SHA-256 of the payload). Must be set together with payloadRef. */
  payloadHash?: string | null;
}

const HEX64 = /^[0-9a-f]{64}$/;

/**
 * Appends one row to audit_log inside the caller's tenant transaction (withTenantContext or ownerTx for the coproperty).
 * seq, prev_hash and row_hash are placeholders here: the BEFORE INSERT trigger overwrites them.
 * A concurrent append for the same coproperty waits on the coproperty's head row (audit_log_head) and then proceeds;
 * it does not fail.
 */
export async function appendAuditEntry(tx: DbTx, copropertyId: string, entry: AuditEntryInput): Promise<void> {
  const hasRef = entry.payloadRef != null;
  const hasHash = entry.payloadHash != null;
  if (hasRef !== hasHash) {
    throw new Error("audit_entry_payload_pair: payloadRef and payloadHash must be set together");
  }
  if (entry.payloadHash != null && !HEX64.test(entry.payloadHash)) {
    throw new Error("audit_entry_payload_hash: expected 64 lowercase hex characters");
  }
  await tx.execute(sql`
    insert into audit_log (coproperty_id, seq, actor_type, actor_id, action, entity_ref, payload_ref, payload_hash, prev_hash, row_hash)
    values (
      ${copropertyId}::uuid, 0, ${entry.actorType}, ${entry.actorId}, ${entry.action}, ${entry.entityRef},
      ${entry.payloadRef ?? null}, ${entry.payloadHash ?? null}, ${"0".repeat(64)}, ${"0".repeat(64)}
    )`);
}

/** Seq values whose link or hash does not match the chain. An empty array means the chain is intact. */
export async function auditChainBreaks(tx: DbTx, copropertyId: string): Promise<number[]> {
  const rows = (await tx.execute(
    sql`select audit_log_chain_breaks(${copropertyId}::uuid) as seq`,
  )) as unknown as Array<{ seq: string | number }>;
  return rows.map((row) => Number(row.seq));
}
