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
  const direct = (err as { code?: string }).code;
  const cause = (err as { cause?: { code?: string } }).cause?.code;
  return direct === "23505" || cause === "23505";
}

/**
 * Appends events to one stream and returns the new stream version. Fails with
 * StreamVersionConflictError when the stream is not at `expectedVersion`; the unique key
 * (coproperty_id, stream_id, stream_version) also rejects concurrent writers that read the same version.
 */
export async function appendEvents(tx: DbTx, input: AppendInput): Promise<number> {
  assertValidInput(input);

  // Reject a stale or future expectedVersion before inserting: otherwise a version gap is written.
  const [current] = await tx
    .select({ max: sql<number>`coalesce(max(${eventStore.streamVersion}), 0)` })
    .from(eventStore)
    .where(eq(eventStore.streamId, input.streamId));
  if (Number(current?.max ?? 0) !== input.expectedVersion) {
    throw new StreamVersionConflictError(input.streamId, input.expectedVersion);
  }

  const rows = input.events.map((e, i) => ({
    copropertyId: input.copropertyId,
    countryCode: input.countryCode,
    streamId: input.streamId,
    streamVersion: input.expectedVersion + i + 1,
    type: e.type,
    payload: e.payload,
    actorUserId: e.actorUserId ?? null,
    correlationId: e.correlationId ?? null,
    causationId: e.causationId ?? null,
  }));

  try {
    await tx.insert(eventStore).values(rows);
  } catch (err) {
    if (isUniqueViolation(err)) throw new StreamVersionConflictError(input.streamId, input.expectedVersion);
    throw err;
  }
  return input.expectedVersion + input.events.length;
}

/** Reads a stream in version order. Tenant isolation comes from RLS; run inside withTenantContext. */
export async function readStream(
  tx: DbTx,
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
    .where(and(eq(eventStore.streamId, streamId), gte(eventStore.streamVersion, fromVersion)))
    .orderBy(asc(eventStore.streamVersion));
  return rows;
}
