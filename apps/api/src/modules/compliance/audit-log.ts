// M34-1: append-only, chained, HMAC-authenticated audit trail per coproperty (M34 RN-5, RN-9).
//
// The database holds no key. This module computes row_hash as an HMAC-SHA256 over the row's fields, with a key read from
// the API environment (AUDIT_CHAIN_HMAC_KEY). The database checks the position (seq, prev_hash) and advances the head
// (migration 0109). An operator who can rewrite rows cannot recompute a valid row_hash without the key, so
// verifyAuditChain reports the edit. Signed checkpoints of the head go to a destination outside the database.
//
// Only identifiers and digests are stored: payload_ref points to the payload, payload_hash is its digest (RN-9).
import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import type { DbTx } from "../../tenant/rls.ts";
import { isInternalHost } from "../../security/ssrf-host.ts";

export const AUDIT_ACTOR_TYPES = ["user", "agent", "system"] as const;
export type AuditActorType = (typeof AUDIT_ACTOR_TYPES)[number];

const GENESIS = "0".repeat(64);
const HEX64 = /^[0-9a-f]{64}$/;
const MIN_KEY_BYTES = 32;
/** Backfilled key_id for rows signed before CISO #633 (migration 0151). Omitted from canonicalRow so legacy MACs stay valid. */
const LEGACY_KEY_ID = "00000000";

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

/**
 * Keys used to verify: the current key plus the previous keys still needed for old rows and checkpoints (ADR-054 §1).
 * A single key is accepted as a keyring of one.
 */
export type AuditKeyring = AuditChainKey | readonly AuditChainKey[];

function keyList(keys: AuditKeyring): readonly AuditChainKey[] {
  return "keyId" in keys ? [keys] : keys;
}

/**
 * Keys that may have signed a row or checkpoint with this key_id. A known key_id selects only its key, so a row whose key
 * is not in the keyring fails closed. A legacy or missing key_id (pre-migration 0151) tries every key in the keyring.
 */
function signersFor(keys: AuditKeyring, keyId: string | null | undefined): readonly AuditChainKey[] {
  const list = keyList(keys);
  if (!keyId || keyId === LEGACY_KEY_ID) return list;
  return list.filter((key) => key.keyId === keyId);
}

function macMatches(
  keys: AuditKeyring,
  keyId: string | null | undefined,
  expected: string,
  macWith: (key: AuditChainKey) => string,
): boolean {
  return signersFor(keys, keyId).some((key) => macEquals(macWith(key), expected));
}

/** Reads the chain key from file or environment (base64, at least 32 bytes). Never logged, never stored in the database.
 * Priority: AUDIT_CHAIN_HMAC_KEY_FILE (file mount from secret store) > AUDIT_CHAIN_HMAC_KEY (env var, development/test only;
 * refused in production, see isProductionEnv).
 * CISO #633: key must not appear in process env or container inspect in production. */
export function loadAuditChainKey(env: Record<string, string | undefined> = process.env): AuditChainKey {
  const filePath = env.AUDIT_CHAIN_HMAC_KEY_FILE;
  // CISO #633: in production the key must come from a mounted file. A key in the environment (process list,
  // `docker inspect`) is refused even when a file is also set, so a leftover variable is never silently tolerated.
  // The error names the variables, never a value.
  if (isProductionEnv(env) && env.AUDIT_CHAIN_HMAC_KEY) {
    throw new Error(
      "audit_chain_key_env_forbidden: AUDIT_CHAIN_HMAC_KEY must not be set in production; unset it and mount the key as a file (AUDIT_CHAIN_HMAC_KEY_FILE)",
    );
  }
  if (isProductionEnv(env) && !filePath) {
    throw new Error("audit_chain_key_missing: AUDIT_CHAIN_HMAC_KEY_FILE is required in production");
  }
  let raw: string | undefined;
  if (filePath) {
    // Read from secret store file mount (production). File contains base64 key.
    // Sync read is intentional: runs once at boot, before server listens.
    raw = readFileSync(filePath, "utf8").trim();
    if (!raw) throw new Error("audit_chain_key_missing: AUDIT_CHAIN_HMAC_KEY_FILE is empty");
  } else {
    raw = env.AUDIT_CHAIN_HMAC_KEY;
    if (!raw) throw new Error("audit_chain_key_missing: AUDIT_CHAIN_HMAC_KEY is not set (set AUDIT_CHAIN_HMAC_KEY_FILE in production)");
  }
  const bytes = Buffer.from(raw!, "base64");
  if (bytes.length < MIN_KEY_BYTES) throw new Error(`audit_chain_key_short: at least ${MIN_KEY_BYTES} bytes are required`);
  return { bytes, keyId: deriveKeyId(bytes) };
}

/** Same rule as env.ts: APP_ENV wins, then NODE_ENV; with neither set only bun test (NODE_ENV=test) is non-production,
 * so an unconfigured real process fails closed as production. */
function isProductionEnv(env: Record<string, string | undefined>): boolean {
  const mode = env.APP_ENV ?? env.NODE_ENV ?? (process.env.NODE_ENV === "test" ? "test" : "production");
  return mode !== "development" && mode !== "test";
}

/** Derives a stable key identifier from key bytes (first 8 hex of SHA-256). CISO #633 rotation. */
function deriveKeyId(bytes: Buffer): string {
  return createHash("sha256").update(bytes).digest("hex").slice(0, 8);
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
  /** Key identifier that signed this row (CISO #633 condition 1). Absent or "00000000" (legacy sentinel) on rows signed before migration 0151. */
  key_id?: string;
  /** Epoch milliseconds. */
  occurred_at_ms: number;
  prev_hash: string;
}

/** Canonical form of a row for the MAC: a JSON array of text, so no separator in a value can be spoofed. */
export function canonicalRow(row: AuditRowFields): string {
  // Legacy rows (before CISO #633 migration 0151) have no key_id, or the '00000000'
  // sentinel backfilled by that migration. Omit key_id from the canonical form for
  // those rows so their MACs remain valid; rows signed with a real key include it
  // (position 9), and such rows never existed before this migration.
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
  if (row.key_id && row.key_id !== LEGACY_KEY_ID) base.push(row.key_id);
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
    insert into audit_log_head (coproperty_id, last_key_id) values (${copropertyId}::uuid, ${key.keyId}) on conflict (coproperty_id) do nothing`);
  const headRows = (await tx.execute(sql`
    select last_seq, last_hash, last_key_id from audit_log_head where coproperty_id = ${copropertyId}::uuid for update`)) as unknown as Array<{
    last_seq: string | number;
    last_hash: string;
    last_key_id: string;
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
    key_id: key.keyId,
    occurred_at_ms: Math.max(Date.now(), lastMs + 1),
    prev_hash: head.last_hash.trim(),
  };
  const mac = rowMac(key, row);

  await tx.execute(sql`
    insert into audit_log (id, coproperty_id, seq, actor_type, actor_id, action, entity_ref, payload_ref, payload_hash, key_id, prev_hash, row_hash, occurred_at)
    values (
      ${row.id}::uuid, ${row.coproperty_id}::uuid, ${row.seq}, ${row.actor_type}, ${row.actor_id}, ${row.action}, ${row.entity_ref},
      ${row.payload_ref}, ${row.payload_hash}, ${row.key_id}, ${row.prev_hash}, ${mac}, ${new Date(row.occurred_at_ms).toISOString()}::timestamptz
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
  /** Key identifier that signed this row (CISO #633 condition 1). "00000000" (legacy sentinel) on rows signed before migration 0151. */
  key_id?: string | null;
  prev_hash: string;
  row_hash: string;
  occurred_at: Date | string;
}

/** Reads the trail in seq order, under the caller's tenant context. */
export async function loadAuditRows(tx: DbTx, copropertyId: string): Promise<StoredAuditRow[]> {
  const rows = (await tx.execute(sql`
    select id, coproperty_id, seq, actor_type, actor_id, action, entity_ref, payload_ref, payload_hash, key_id, prev_hash, row_hash, occurred_at
    from audit_log where coproperty_id = ${copropertyId}::uuid order by seq`)) as unknown as Array<StoredAuditRow & { key_id: string }>;
  return rows;
}

/**
 * Verifies every row after the anchor: its MAC (with the keyring key named by its key_id), and that its prev_hash is the
 * MAC of the row before it. The anchor defaults to genesis (seq 0). Returns the seq values that fail; an empty array means
 * intact for the keyring.
 */
export interface AuditAnchor {
  seq: number;
  hash: string;
}

export const GENESIS_ANCHOR: AuditAnchor = { seq: 0, hash: GENESIS };

export function verifyAuditChain(
  rows: readonly StoredAuditRow[],
  keys: AuditKeyring,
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
      key_id: stored.key_id ? stored.key_id.trim() : undefined,
      occurred_at_ms: new Date(stored.occurred_at).getTime(),
      prev_hash: stored.prev_hash.trim(),
    };
    const linkOk = seq === expectedSeq && fields.prev_hash === expectedPrev;
    const macOk = macMatches(keys, fields.key_id, stored.row_hash.trim(), (key) => rowMac(key, fields));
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
  /** Key identifier that signed this checkpoint (CISO #633 condition 1). Absent or "00000000" (legacy sentinel) on checkpoints issued before migration 0151. */
  key_id?: string;
  mac: string;
}

function checkpointPayload(cp: Omit<AuditCheckpoint, "mac">): string {
  const base = [cp.coproperty_id, String(cp.last_seq), cp.last_hash, cp.issued_at];
  if (cp.key_id && cp.key_id !== LEGACY_KEY_ID) base.push(cp.key_id);
  return JSON.stringify(base);
}

export function signCheckpoint(key: AuditChainKey, head: { coproperty_id: string; last_seq: number; last_hash: string }, issuedAt: Date): AuditCheckpoint {
  const body = { ...head, issued_at: issuedAt.toISOString(), key_id: key.keyId };
  return { ...body, mac: createHmac("sha256", key.bytes).update(checkpointPayload(body), "utf8").digest("hex") };
}

export function verifyCheckpoint(keys: AuditKeyring, cp: AuditCheckpoint): boolean {
  const { mac, ...body } = cp;
  return macMatches(keys, cp.key_id, mac, (key) =>
    createHmac("sha256", key.bytes).update(checkpointPayload(body), "utf8").digest("hex"),
  );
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
  keys: AuditKeyring,
  checkpoint: AuditCheckpoint,
  rows: readonly StoredAuditRow[],
  anchor: AuditAnchor = GENESIS_ANCHOR,
): boolean {
  if (!verifyCheckpoint(keys, checkpoint)) return false;
  const at = rows.find((row) => Number(row.seq) === checkpoint.last_seq);
  if (!at || at.row_hash.trim() !== checkpoint.last_hash) return false;
  return verifyAuditChain(rows.filter((row) => Number(row.seq) <= checkpoint.last_seq), keys, anchor).length === 0;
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

// Destination classification lives in security/ssrf-host.ts (RF-179): one SSRF host policy
// shared with the RTSP camera validator, including inet_aton numeric forms.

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
