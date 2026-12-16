// Event store (docs/architecture/adr/ADR-024-event-store-postgres.md). Append-only, written in the
// same transaction as the domain change. Callers must not catch StreamVersionConflictError inside
// the transaction: a failed INSERT aborts it, so the error has to propagate to roll it back.
import { asc, eq, and, gte, sql } from "drizzle-orm";
import { eventStore } from "../db/schema.ts";
import type { DbTx } from "../tenant/rls.ts";
import { isUniqueViolation } from "../db/pg-errors.ts";
import { assertNoPiiInPayload } from "./pii-guard.ts";

/** `<contexto>.<agregado>.<fato>.v<n>` (ADR-020 §2). */
export const EVENT_TYPE_PATTERN = /^[a-z][a-z_]*\.[a-z][a-z_]*\.[a-z][a-z_]*\.v[1-9][0-9]*$/;

export type NewEvent = {
  type: string;
  payload: Record<string, unknown>;
  actorUserId?: string | null;
  correlationId?: string | null;
  causationId?: string | null;
};

export type AppendInput = {
  copropertyId: string;
  countryCode: string;
  streamId: string;
  /** Version the stream must have before this append. 0 = stream must not exist yet. */
  expectedVersion: number;
  events: NewEvent[];
  /** Extra payload keys to reject, on top of the default PII list (pii-guard.ts). */
  extraForbiddenPayloadKeys?: readonly string[];
};

export type StoredEvent = {
  eventId: string;
  streamId: string;
  streamVersion: number;
  type: string;
  payload: unknown;
  occurredAt: Date;
  actorUserId: string | null;
  correlationId: string | null;
  causationId: string | null;
};

export class StreamVersionConflictError extends Error {
  constructor(
    readonly streamId: string,
    readonly expectedVersion: number,
  ) {
    super(`stream ${streamId} is not at version ${expectedVersion}`);
    this.name = "StreamVersionConflictError";
  }
}

function assertValidInput(input: AppendInput): void {
  if (input.events.length === 0) throw new Error("appendEvents: no events");
  if (!Number.isInteger(input.expectedVersion) || input.expectedVersion < 0) {
    throw new Error("appendEvents: expectedVersion must be an integer >= 0");
  }
  if (!/^[A-Z]{2}$/.test(input.countryCode)) throw new Error("appendEvents: countryCode must be ISO alpha-2");
  if (input.streamId.length === 0) throw new Error("appendEvents: streamId is empty");
  for (const e of input.events) {
    if (!EVENT_TYPE_PATTERN.test(e.type)) throw new Error(`appendEvents: invalid event type ${e.type}`);
    assertNoPiiInPayload(e.payload, input.extraForbiddenPayloadKeys);
  }
}

/**
 * Current version of one stream in one coproperty (0 when the stream does not exist). Pass the
 * coproperty explicitly: the query filters on it, so it does not depend on RLS being set.
 * Use it as `expectedVersion` in appendEvents, inside the same transaction.
 */
export async function currentStreamVersion(tx: DbTx, copropertyId: string, streamId: string) {
  const [row] = await tx
    .select({ max: sql`coalesce(max(${eventStore.streamVersion}), 0)` })
    .from(eventStore)
    .where(and(eq(eventStore.copropertyId, copropertyId), eq(eventStore.streamId, streamId)));
  return Number(row?.max ?? 0);
}

/**
 * Whether one stream in one coproperty already has an event whose JSON payload carries `value`
 * under `key`. Scoped to the coproperty explicitly, like currentStreamVersion.
 */
export async function hasStreamEventWithPayload(
  tx: DbTx,
  copropertyId: string,
  streamId: string,
  key: string,
  value: string,
) {
  const rows = await tx
    .select({ one: sql`1` })
    .from(eventStore)
    .where(
      and(
        eq(eventStore.copropertyId, copropertyId),
        eq(eventStore.streamId, streamId),
        sql`${eventStore.payload}->>${key} = ${value}`,
      ),
    )
    .limit(1);
  return rows.length !== 0;
}

export type AppendAtCurrentVersionInput = {
  copropertyId: string;
  countryCode: string;
  streamId: string;
  events: NewEvent[];
  /** Extra payload keys to reject, on top of the default PII list (pii-guard.ts). */
  extraForbiddenPayloadKeys?: readonly string[];
};

/**
 * Appends at the stream's current version, re-reading that version on each attempt (RF-173 P2-4). For callers
 * inside a transaction they cannot restart (appendEventsWithRetry needs a fresh transaction per attempt and
 * the target's country code upfront). Each attempt runs in a savepoint: a lost race against a concurrent
 * committer surfaces from appendEvents either as a zero-row version check (nothing written) or as a unique
 * violation (which conversion to StreamVersionConflictError would otherwise mask, while PostgreSQL has
 * already aborted the transaction). Rolling back to the savepoint undoes the aborted attempt and leaves
 * the caller's transaction usable, so re-reading and retrying in place is safe in both cases. Returns the
 * new stream version.
 */
export async function appendEventsAtCurrentVersion(
  tx: DbTx,
  input: AppendAtCurrentVersionInput,
  retries = 3,
): Promise<number> {
  if (!Number.isInteger(retries) || retries < 0) {
    throw new Error("appendEventsAtCurrentVersion: retries must be an integer >= 0");
  }
  let lastConflict: StreamVersionConflictError | null = null;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await tx.transaction(async (sub) => {
        const expectedVersion = await currentStreamVersion(sub, input.copropertyId, input.streamId);
        return appendEvents(sub, { ...input, expectedVersion });
      });
    } catch (err) {
      if (!(err instanceof StreamVersionConflictError)) throw err;
      lastConflict = err;
    }
  }
  throw lastConflict ?? new Error("appendEventsAtCurrentVersion: unreachable");
}

/**
 * Runs `attempt` in a fresh transaction, appends the events it returns, and retries on
 * StreamVersionConflictError (up to `retries` extra attempts, default 3).
 *
 * `attempt` receives the attempt's transaction and the stream version read in it. It makes its
 * domain writes in that transaction and returns the events describing them, so the state change
 * and the events commit or roll back together.
 *
 * `runInTx` must open a NEW transaction on every call, e.g. `(fn) => withTenantContext(scope, fn)`.
 * A conflict aborts the transaction, so the failed attempt must roll back entirely; retrying inside
 * the same transaction would not work. Other errors propagate immediately. When retries run out,
 * the last StreamVersionConflictError is thrown.
 */
export async function appendEventsWithRetry<T>(
  runInTx: <R>(fn: (tx: DbTx) => Promise<R>) => Promise<R>,
  target: { copropertyId: string; countryCode: string; streamId: string },
  attempt: (tx: DbTx, currentVersion: number) => Promise<{ events: NewEvent[]; result: T }>,
  options: { retries?: number } = {},
): Promise<T> {
  const retries = options.retries ?? 3;
  if (!Number.isInteger(retries) || retries < 0) throw new Error("appendEventsWithRetry: retries must be an integer >= 0");
  let lastConflict: StreamVersionConflictError | null = null;
  for (let i = 0; i <= retries; i += 1) {
    try {
      return await runInTx(async (tx) => {
        const currentVersion = await currentStreamVersion(tx, target.copropertyId, target.streamId);
        const { events, result } = await attempt(tx, currentVersion);
        await appendEvents(tx, { ...target, expectedVersion: currentVersion, events });
        return result;
      });
    } catch (err) {
      if (!(err instanceof StreamVersionConflictError)) throw err;
      lastConflict = err;
    }
  }
  throw lastConflict ?? new Error("appendEventsWithRetry: unreachable");
}

/**
 * Appends events to one stream and returns the new stream version. Fails with
 * StreamVersionConflictError when the stream is not at `expectedVersion`; the unique key
 * (coproperty_id, stream_id, stream_version) also rejects concurrent writers that read the same version.
 */
export async function appendEvents(tx: DbTx, input: AppendInput): Promise<number> {
  assertValidInput(input);

  // One statement. Versions come from the stream's current max inside the INSERT; the WHERE clause
  // writes nothing unless that max equals expectedVersion, so a stale or future version leaves no gap.
  const events = JSON.stringify(
    input.events.map((e) => ({
      type: e.type,
      payload: e.payload,
      actor_user_id: e.actorUserId ?? null,
      correlation_id: e.correlationId ?? null,
      causation_id: e.causationId ?? null,
    })),
  );
  const written = await tx
    .execute(
      sql`insert into event_store (coproperty_id, country_code, stream_id, stream_version, type, payload, actor_user_id, correlation_id, causation_id)
select ${input.copropertyId}::uuid, ${input.countryCode}, ${input.streamId}, base.current + e.ord, e.elem->>'type', e.elem->'payload', e.elem->>'actor_user_id', (e.elem->>'correlation_id')::uuid, (e.elem->>'causation_id')::uuid
from (
  select coalesce(max(stream_version), 0) as current
  from event_store
  where coproperty_id = ${input.copropertyId}::uuid and stream_id = ${input.streamId}
) as base
cross join jsonb_array_elements(${events}::text::jsonb) with ordinality as e(elem, ord)
where base.current = ${input.expectedVersion}
returning stream_version`,
    )
    .catch((err: unknown) => {
      if (isUniqueViolation(err)) throw new StreamVersionConflictError(input.streamId, input.expectedVersion);
      throw err;
    });
  if (written.length === 0) throw new StreamVersionConflictError(input.streamId, input.expectedVersion);
  return input.expectedVersion + input.events.length;
}

/** Reads a stream in version order, scoped to one coproperty. RLS also applies; run inside withTenantContext. */
export async function readStream(
  tx: DbTx,
  copropertyId: string,
  streamId: string,
  fromVersion = 1,
): Promise<StoredEvent[]> {
  const rows = await tx
    .select({
      eventId: eventStore.eventId,
      streamId: eventStore.streamId,
      streamVersion: eventStore.streamVersion,
      type: eventStore.type,
      payload: eventStore.payload,
      occurredAt: eventStore.occurredAt,
      actorUserId: eventStore.actorUserId,
      correlationId: eventStore.correlationId,
      causationId: eventStore.causationId,
    })
    .from(eventStore)
    .where(and(eq(eventStore.copropertyId, copropertyId), eq(eventStore.streamId, streamId), gte(eventStore.streamVersion, fromVersion)))
    .orderBy(asc(eventStore.streamVersion));
  return rows;
}
