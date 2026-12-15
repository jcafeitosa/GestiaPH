// M34-1: append-only, chained, HMAC-authenticated audit trail per coproperty (M34 RN-5, RN-9).
//
// The database holds no key. This module computes row_hash as an HMAC-SHA256 over the row's fields, with a key read from
// the API environment (AUDIT_CHAIN_HMAC_KEY). The database checks the position (seq, prev_hash) and advances the head
// (migration 0109). An operator who can rewrite rows cannot recompute a valid row_hash without the key, so
// verifyAuditChain reports the edit. Signed checkpoints of the head go to a destination outside the database.
//
// Only identifiers and digests are stored: payload_ref points to the payload, payload_hash is its digest (RN-9).
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { sql } from "drizzle-orm";
import type { DbTx } from "../../tenant/rls.ts";

export const AUDIT_ACTOR_TYPES = ["user", "agent", "system"] as const;
export type AuditActorType = (typeof AUDIT_ACTOR_TYPES)[number];

const GENESIS = "0".repeat(64);
const HEX64 = /^[0-9a-f]{64}$/;
const MIN_KEY_BYTES = 32;

export interface AuditEntryInput {
  actorType: AuditActorType;
  /** Null for system events. An identifier, never a name, document or contact. */
  actorId: string | null;
  /** Dotted action name, for example "act.blocked" or "purge.executed". */
  action: string;
  /** Reference to the entity acted on, for example "approval:appr-001". */
  entityRef: string;
  payloadRef?: string | null;
  /** 64 lowercase hex characters (SHA-256 of the payload). Must be set together with payloadRef. */
  payloadHash?: string | null;
}

export interface AuditChainKey {
  readonly bytes: Buffer;
  /** Key identifier for rotation (CISO #633). Never logged, only stored in audit rows/checkpoints. */
  readonly keyId: string;
}

/** Reads the chain key from file or environment (base64, at least 32 bytes). Never logged, never stored in the database.
 * Priority: AUDIT_CHAIN_HMAC_KEY_FILE (file mount from secret store) > AUDIT_CHAIN_HMAC_KEY (env var, dev only).
 * CISO #633: key must not appear in process env or container inspect in production. */
export function loadAuditChainKey(env: Record<string, string | undefined> = process.env): AuditChainKey {
  const filePath = env.AUDIT_CHAIN_HMAC_KEY_FILE;
  let raw: string | undefined;
  if (filePath) {
    // Read from secret store file mount (production). File contains base64 key.
    // Sync read is intentional: runs once at boot, before server listens.
    const fs = require("node:fs");
    raw = fs.readFileSync(filePath, "utf8").trim();
    if (!raw) throw new Error("audit_chain_key_missing: AUDIT_CHAIN_HMAC_KEY_FILE is empty");
  } else {
    raw = env.AUDIT_CHAIN_HMAC_KEY;
    if (!raw) throw new Error("audit_chain_key_missing: AUDIT_CHAIN_HMAC_KEY is not set (set AUDIT_CHAIN_HMAC_KEY_FILE in production)");
  }
  const bytes = Buffer.from(raw!, "base64");
  if (bytes.length < MIN_KEY_BYTES) throw new Error(`audit_chain_key_short: at least ${MIN_KEY_BYTES} bytes are required`);
  return { bytes, keyId: deriveKeyId(bytes) };
}

/** Derives a stable key identifier from key bytes (first 8 hex of SHA-256). CISO #633 rotation. */
function deriveKeyId(bytes: Buffer): string {
  const crypto = require("node:crypto");
  return crypto.createHash("sha256").update(bytes).digest("hex").slice(0, 8);
}

export interface AuditRowFields {
  id: string;
  coproperty_id: string;
  seq: number;
  actor_type: string;
  actor_id: string | null;
  action: string;
  entity_ref: string;
  payload_ref: string | null;
  payload_hash: string | null,
  /** Key identifier that signed this row (CISO #633 condition 1). Sentinel "00000000" for legacy rows. */
  keyId?: string;
  /** Epoch milliseconds. */
  occurred_at_ms: number;
  prev_hash: string;
}

/** Canonical form of a row for the MAC: a JSON array of text, so no separator in a value can be spoofed. */
export function canonicalRow(row: AuditRowFields): string {
  // Legacy rows (before CISO #633 migration 0146) have key_id = '00000000' sentinel.
  // Omit key_id from canonical form for sentinel so their MACs remain valid.
  // New rows with real key_id include it in position 9.
  const base = [
    row.id,
    row.coproperty_id,
    String(row.seq),
    row.actor_type,
    row.actor_id,
    row.action,
    row.entity_ref,
    row.payload_ref,
    row.payload_hash,
  ];
  if (row.keyId && row.keyId !== "00000000") base.push(row.keyId);
  base.push(String(row.occurred_at_ms), row.prev_hash);
  return JSON.stringify(base);
}

export function rowMac(key: AuditChainKey, row: AuditRowFields): string {
  return createHmac("sha256", key.bytes).update(canonicalRow(row), "utf8").digest("hex");
}

function macEquals(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  return left.length === right.length && timingSafeEqual(left, right);
}

/**
 * Appends one row inside the caller's tenant transaction. The head row is locked first (FOR UPDATE), so concurrent
 * appends for one coproperty wait for each other and none fails. The trigger re-checks seq and prev_hash against the head.
 */
export async function appendAuditEntry(
  tx: DbTx,
  copropertyId: string,
  entry: AuditEntryInput,
  key: AuditChainKey,
): Promise<{ id: string; seq: number }> {
  const hasRef = entry.payloadRef != null;
  const hasHash = entry.payloadHash != null;
  if (hasRef !== hasHash) {
    throw new Error("audit_entry_payload_pair: payloadRef and payloadHash must be set together");
  }
  if (entry.payloadHash != null && !HEX64.test(entry.payloadHash)) {
    throw new Error("audit_entry_payload_hash: expected 64 lowercase hex characters");
  }

  await tx.execute(sql`
    insert into audit_log_head (coproperty_id) values (${copropertyId}::uuid) on conflict (coproperty_id) do nothing`);
  const headRows = (await tx.execute(sql`
    select last_seq, last_hash from audit_log_head where coproperty_id = ${copropertyId}::uuid for update`)) as unknown as Array<{
    last_seq: string | number;
    last_hash: string;
  }>;
  const head = headRows[0];
  if (!head) throw new Error("audit_log_head_missing");
  const lastRows = (await tx.execute(sql`
    select occurred_at from audit_log where coproperty_id = ${copropertyId}::uuid order by seq desc limit 1`)) as unknown as Array<{
    occurred_at: Date | string;
  }>;
  const lastMs = lastRows[0] ? new Date(lastRows[0].occurred_at).getTime() : 0;

  const row: AuditRowFields = {
    id: randomUUID(),
    coproperty_id: copropertyId,
    seq: Number(head.last_seq) + 1,
    actor_type: entry.actorType,
    actor_id: entry.actorId,
    action: entry.action,
    entity_ref: entry.entityRef,
    payload_ref: entry.payloadRef ?? null,
    payload_hash: entry.payloadHash ?? null,
    keyId: key.keyId,
    occurred_at_ms: Math.max(Date.now(), lastMs + 1),
    prev_hash: head.last_hash.trim(),
  };
  const mac = rowMac(key, row);

  await tx.execute(sql`
    insert into audit_log (id, coproperty_id, seq, actor_type, actor_id, action, entity_ref, payload_ref, payload_hash, key_id, prev_hash, row_hash, occurred_at)
    values (
      ${row.id}::uuid, ${row.coproperty_id}::uuid, ${row.seq}, ${row.actor_type}, ${row.actor_id}, ${row.action}, ${row.entity_ref},
      ${row.payload_ref}, ${row.payload_hash}, ${row.keyId}, ${row.prev_hash}, ${mac}, ${new Date(row.occurred_at_ms).toISOString()}::timestamptz
    )`);
  return { id: row.id, seq: row.seq };
}

export interface StoredAuditRow {
  id: string;
  coproperty_id: string;
  seq: string | number;
  actor_type: string;
  actor_id: string | null;
  action: string;
  entity_ref: string;
  payload_ref: string | null;
  payload_hash: string | null;
  /** Key identifier that signed this row (CISO #633 condition 1). Sentinel "00000000" for legacy rows. */
  keyId?: string;
  prev_hash: string;
  row_hash: string;
  occurred_at: Date | string;
}

/** Reads the trail in seq order, under the caller's tenant context. */
export async function loadAuditRows(tx: DbTx, copropertyId: string): Promise<StoredAuditRow[]> {
  const rows = (await tx.execute(sql`
    select id, coproperty_id, seq, actor_type, actor_id, action, entity_ref, payload_ref, payload_hash, key_id, prev_hash, row_hash, occurred_at
    from audit_log where coproperty_id = ${copropertyId}::uuid order by seq`)) as unknown as Array<StoredAuditRow & { key_id: string }>;
  return rows.map(r => ({ ...r, keyId: r.key_id }));
}

/**
 * Verifies every row after the anchor with the key: its MAC, and that its prev_hash is the MAC of the row before it.
 * The anchor defaults to genesis (seq 0). Returns the seq values that fail; an empty array means intact for this key.
 */
export interface AuditAnchor {
  seq: number;
  hash: string;
}

export const GENESIS_ANCHOR: AuditAnchor = { seq: 0, hash: GENESIS };

export function verifyAuditChain(
  rows: readonly StoredAuditRow[],
  key: AuditChainKey,
  anchor: AuditAnchor = GENESIS_ANCHOR,
): number[] {
  const bad: number[] = [];
  let expectedSeq = anchor.seq + 1;
  let expectedPrev = anchor.hash;
  for (const stored of rows) {
    const seq = Number(stored.seq);
    if (seq <= anchor.seq) continue;
    const fields: AuditRowFields = {
      id: stored.id,
      coproperty_id: stored.coproperty_id,
      seq,
      actor_type: stored.actor_type,
      actor_id: stored.actor_id,
      action: stored.action,
      entity_ref: stored.entity_ref,
      payload_ref: stored.payload_ref,
      payload_hash: stored.payload_hash === null ? null : stored.payload_hash.trim(),
      keyId: stored.keyId,
      occurred_at_ms: new Date(stored.occurred_at).getTime(),
      prev_hash: stored.prev_hash.trim(),
    };
    const linkOk = seq === expectedSeq && fields.prev_hash === expectedPrev;
    const macOk = macEquals(rowMac(key, fields), stored.row_hash.trim());
    if (!linkOk || !macOk) bad.push(seq);
    expectedSeq = seq + 1;
    expectedPrev = stored.row_hash.trim();
  }
  return bad;
}

/** Structural check in the database (no key): seq values where the sequence, the link or the head breaks. */
export async function auditChainBreaks(tx: DbTx, copropertyId: string): Promise<number[]> {
  const rows = (await tx.execute(
    sql`select audit_log_chain_breaks(${copropertyId}::uuid) as seq`,
  )) as unknown as Array<{ seq: string | number }>;
  return rows.map((row) => Number(row.seq));
}

// ---- Signed checkpoints (CEO decision 2026-12-11: publish the signed head outside the database) ----

export interface AuditCheckpoint {
  coproperty_id: string;
  last_seq: number;
  last_hash: string;
  issued_at: string;
  /** Key identifier that signed this checkpoint (CISO #633 condition 1). */
  keyId: string;
  mac: string;
}

function checkpointPayload(cp: Omit<AuditCheckpoint, "mac">): string {
  return JSON.stringify([cp.coproperty_id, String(cp.last_seq), cp.last_hash, cp.issued_at, cp.keyId]);
}

export function signCheckpoint(key: AuditChainKey, head: { coproperty_id: string; last_seq: number; last_hash: string }, issuedAt: Date): AuditCheckpoint {
  const body = { ...head, issued_at: issuedAt.toISOString(), keyId: key.keyId };
  return { ...body, mac: createHmac("sha256", key.bytes).update(checkpointPayload(body), "utf8").digest("hex") };
}

export function verifyCheckpoint(key: AuditChainKey, cp: AuditCheckpoint): boolean {
  const { mac, ...body } = cp;
  return macEquals(createHmac("sha256", key.bytes).update(checkpointPayload(body), "utf8").digest("hex"), mac);
}

/** Destination outside the database. An HTTP sink is provided; tests use an in-memory one. */
export interface CheckpointSink {
  publish(checkpoint: AuditCheckpoint): Promise<void>;
}

/**
 * Checks a published checkpoint against the trail: the MAC is valid, the row at last_seq carries last_hash, and the rows up
 * to last_seq verify with the key. A tail removed with its head reset still fails here, because the checkpoint was published
 * before the removal and the trail no longer holds its row.
 */
export function verifyCheckpointAgainstTrail(
  key: AuditChainKey,
  checkpoint: AuditCheckpoint,
  rows: readonly StoredAuditRow[],
  anchor: AuditAnchor = GENESIS_ANCHOR,
): boolean {
  if (!verifyCheckpoint(key, checkpoint)) return false;
  const at = rows.find((row) => Number(row.seq) === checkpoint.last_seq);
  if (!at || at.row_hash.trim() !== checkpoint.last_hash) return false;
  return verifyAuditChain(rows.filter((row) => Number(row.seq) <= checkpoint.last_seq), key, anchor).length === 0;
}

/** HTTPS only, no redirects, a timeout, and a refusal raised to the caller (the checkpoint job retries or alerts). */
/**
 * Accepts only a public https URL for the checkpoint sink. Refuses http, userinfo, a non-default port, and hosts that
 * point inside the network (loopback, private, link-local, CGNAT, metadata and internal names), so the API cannot be
 * steered into probing internal services (SSRF). Literal addresses and names are checked here; DNS rebinding is covered
 * by refusing redirects and by the egress policy of the environment, which must also block private ranges.
 */
export function assertSafeCheckpointUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("audit_checkpoint_sink_insecure: AUDIT_CHECKPOINT_URL is not a valid URL");
  }
  if (url.protocol !== "https:") throw new Error("audit_checkpoint_sink_insecure: an https URL is required");
  if (url.username || url.password) throw new Error("audit_checkpoint_sink_unsafe: credentials in the URL are refused");
  if (url.port && url.port !== "443") throw new Error("audit_checkpoint_sink_unsafe: only the default https port is allowed");
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (isInternalHost(host)) throw new Error("audit_checkpoint_sink_unsafe: the URL points to an internal or private address");
  return url;
}

const INTERNAL_NAME = /(^|\.)(localhost|localdomain|internal|local|lan|home|corp|intranet|svc|cluster\.local|metadata\.google\.internal)$/;

function isInternalHost(host: string): boolean {
  if (!host || INTERNAL_NAME.test(host) || !host.includes(".") && !host.includes(":")) return true;
  const v4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    return (
      a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }
  if (host.includes(":")) {
    if (host === "::" || host === "::1") return true;
    if (host.startsWith("::ffff:")) return true;
    const first = parseInt(host.split(":")[0] || "0", 16);
    return (first & 0xfe00) === 0xfc00 || (first & 0xffc0) === 0xfe80 || (first & 0xff00) === 0xff00;
  }
  return false;
}

export function httpCheckpointSink(url: string, fetchImpl: typeof fetch = fetch): CheckpointSink {
  const safe = assertSafeCheckpointUrl(url).toString();
  return {
    async publish(checkpoint) {
      const response = await fetchImpl(safe, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(checkpoint),
        redirect: "error",
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error(`audit_checkpoint_refused: HTTP ${response.status}`);
    },
  };
}

/**
 * Reads the head under the tenant context of the coproperty, signs it and publishes it. runTenant must run fn inside a
 * tenant transaction for that coproperty (withTenantContext in production).
 */
export async function publishCheckpointOnce(
  runTenant: <T>(fn: (tx: DbTx) => Promise<T>) => Promise<T>,
  copropertyId: string,
  key: AuditChainKey,
  sink: CheckpointSink,
  now: Date = new Date(),
): Promise<AuditCheckpoint | null> {
  const head = await runTenant(async (tx) => {
    const rows = (await tx.execute(sql`
      select last_seq, last_hash from audit_log_head where coproperty_id = ${copropertyId}::uuid`)) as unknown as Array<{
      last_seq: string | number;
      last_hash: string;
    }>;
    return rows[0] ?? null;
  });
  if (!head) return null;
  const checkpoint = signCheckpoint(
    key,
    { coproperty_id: copropertyId, last_seq: Number(head.last_seq), last_hash: head.last_hash.trim() },
    now,
  );
  await sink.publish(checkpoint);
  return checkpoint;
}
