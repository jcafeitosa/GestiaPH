// Event store (docs/architecture/adr/ADR-024-event-store-postgres.md). Append-only, written in the
// same transaction as the domain change. Callers must not catch StreamVersionConflictError inside
// the transaction: a failed INSERT aborts it, so the error has to propagate to roll it back.
import { asc, eq, and, gte, sql } from "drizzle-orm";
import { eventStore } from "../db/schema.ts";
import type { DbTx } from "../tenant/rls.ts";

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
  }
}

function isUniqueViolation(err: unknown): boolean {
  // The Bun SQL driver reports the SQLSTATE in `errno` (`code` is a generic server-error tag); drizzle wraps it in `cause`.
  let cur: unknown = err;
  for (let depth = 0; cur && depth < 5; depth++) {
    const e = cur as { code?: unknown; errno?: unknown; cause?: unknown };
    if ((e.errno ?? e.code) === "23505") return true;
    cur = e.cause;
  }
  return false;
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
