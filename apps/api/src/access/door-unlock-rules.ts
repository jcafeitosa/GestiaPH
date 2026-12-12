// Door unlock request rules (M12 PR 1, contract only): pure validation, no I/O, no database.
// The command is recorded in the event store; no MQTT publish happens in this PR. A later PR publishes
// `gestiaph/{coproperty_id}/command/...` from the recorded event (outbox), once the broker and ACL are wired.

export const DOOR_UNLOCK_ROLE = "supervisor_seguridad" as const;

/** Event type recorded for every accepted unlock request (ADR-020 naming). */
export const DOOR_COMMAND_REQUESTED = "access.door_command.requested.v1";

export const MAX_UNLOCK_REASON_LENGTH = 280;

/** Keys are client-generated. Allow the usual UUID and token shapes, bounded so they fit a stream id comfortably. */
const IDEMPOTENCY_KEY_RE = /^[A-Za-z0-9._:-]{1,128}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type IdempotencyKeyValidation = { ok: true; value: string } | { ok: false; error: string };

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

/** Validates the Idempotency-Key header. Missing or empty is a 400; malformed is a 400 too. */
export function validateIdempotencyKey(raw: string | null): IdempotencyKeyValidation {
  const value = raw?.trim() ?? "";
  if (value === "") return { ok: false, error: "idempotency_key_required" };
  if (!IDEMPOTENCY_KEY_RE.test(value)) return { ok: false, error: "invalid_idempotency_key" };
  return { ok: true, value };
}

export type UnlockInput = { reason: string };
export type UnlockValidation = { ok: true; value: UnlockInput } | { ok: false; error: string };

/** The reason is mandatory (M12 RN-3): an unlock without a motive is rejected before anything is recorded. */
export function validateUnlockInput(body: unknown): UnlockValidation {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return { ok: false, error: "invalid_body" };
  const reason = (body as Record<string, unknown>).reason;
  if (reason === undefined || reason === null) return { ok: false, error: "reason_required" };
  if (typeof reason !== "string") return { ok: false, error: "invalid_reason" };
  const trimmed = reason.trim();
  if (trimmed === "") return { ok: false, error: "reason_required" };
  if (trimmed.length > MAX_UNLOCK_REASON_LENGTH) return { ok: false, error: "invalid_reason" };
  return { ok: true, value: { reason: trimmed } };
}

/** Event stream that holds one unlock command. The idempotency key is part of the stream id, so a repeat hits the
 * (coproperty_id, stream_id, stream_version) unique constraint and is replayed instead of recorded twice. */
export function doorCommandStreamId(idempotencyKey: string): string {
  return `access.door_command:${idempotencyKey}`;
}
