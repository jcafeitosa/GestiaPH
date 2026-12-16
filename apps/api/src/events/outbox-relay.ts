// Outbox relay (ADR-024 + ADR-020). Shared primitive: other modules only register handlers.
// Delivery is at-least-once, so handlers MUST be idempotent (key on `eventId`).
// Ordering: events of one stream are delivered in order; a failure holds back that stream's
// later events in the same pass, while other streams keep flowing.
// The Postgres-backed OutboxStore (cross-tenant read with a service scope) lives in a separate slice.

export type OutboxEvent = {
  seq: bigint;
  eventId: string;
  copropertyId: string;
  countryCode: string;
  streamId: string;
  streamVersion: number;
  type: string;
  payload: unknown;
  occurredAt: Date;
  correlationId: string | null;
};

export interface OutboxStore {
  /** Unpublished events ordered by seq ascending. */
  fetchUnpublished(limit: number): Promise<OutboxEvent[]>;
  /** Marks events as published (sets published_at). Must be idempotent. */
  markPublished(seqs: bigint[]): Promise<void>;
}

export type OutboxHandler = (event: OutboxEvent) => Promise<void> | void;

export class HandlerRegistry {
  private readonly entries: Array<{ prefix: string; name: string; handler: OutboxHandler }> = [];

  /**
   * Registers a handler for an event type prefix on a segment boundary:
   * `governance.assembly` matches `governance.assembly.convened.v1` but not `governance.assemblyx.a.v1`.
   * A full type (e.g. `governance.assembly.convened.v1`) also matches itself.
   */
  register(prefix: string, name: string, handler: OutboxHandler): void {
    if (!/^[a-z][a-z_]*(\.[a-z][a-z_]*)*(\.v[1-9][0-9]*)?$/.test(prefix)) {
      throw new Error(`outbox: invalid handler prefix ${prefix}`);
    }
    if (this.entries.some((e) => e.prefix === prefix && e.name === name)) {
      throw new Error(`outbox: handler ${name} already registered for ${prefix}`);
    }
    this.entries.push({ prefix, name, handler });
  }

  match(type: string): Array<{ name: string; handler: OutboxHandler }> {
    return this.entries.filter((e) => type === e.prefix || type.startsWith(`${e.prefix}.`));
  }
}

export type RelayResult = {
  published: number;
  failed: Array<{ seq: bigint; type: string; handler: string; error: string }>;
  heldBack: number;
  /** Distinct event types no handler matched this pass (held or marked published, per options.unhandled). */
  unhandledTypes: string[];
};

/**
 * Backlog decision (M73): only the exact value "publish" discards events nobody consumes.
 * Anything else — unset, "hold", a typo — holds them unpublished, so enabling the relay can
 * never silently lose the backlog; discarding is an explicit operator choice.
 */
export function parseUnhandledMode(value: string | undefined): "publish" | "hold" {
  return value === "publish" ? "publish" : "hold";
}

export type RelayOptions = {
  batchSize?: number;
  /** What to do with events no handler wants. Default "publish": nobody consumes them, so mark done. */
  unhandled?: "publish" | "hold";
};

/** One relay pass. Safe to run concurrently only if the store serializes fetches (e.g. FOR UPDATE SKIP LOCKED). */
export async function relayOnce(
  store: OutboxStore,
  registry: HandlerRegistry,
  options: RelayOptions = {},
): Promise<RelayResult> {
  const batchSize = options.batchSize ?? 100;
  const unhandled = options.unhandled ?? "publish";
  const events = await store.fetchUnpublished(batchSize);

  const result: RelayResult = { published: 0, failed: [], heldBack: 0, unhandledTypes: [] };
  const blockedStreams = new Set<string>();
  const done: bigint[] = [];

  for (const event of events) {
    const streamKey = `${event.copropertyId}:${event.streamId}`;
    if (blockedStreams.has(streamKey)) {
      result.heldBack += 1;
      continue;
    }

    const handlers = registry.match(event.type);
    if (handlers.length === 0) {
      if (!result.unhandledTypes.includes(event.type)) result.unhandledTypes.push(event.type);
      if (unhandled === "publish") done.push(event.seq);
      else {
        blockedStreams.add(streamKey);
        result.heldBack += 1;
      }
      continue;
    }

    let failedHandler: { name: string; error: string } | null = null;
    for (const h of handlers) {
      try {
        await h.handler(event);
      } catch (err) {
        failedHandler = { name: h.name, error: err instanceof Error ? err.message : String(err) };
        break;
      }
    }

    if (failedHandler) {
      blockedStreams.add(streamKey);
      result.failed.push({ seq: event.seq, type: event.type, handler: failedHandler.name, error: failedHandler.error });
    } else {
      done.push(event.seq);
    }
  }

  if (done.length > 0) {
    await store.markPublished(done);
    result.published = done.length;
  }
  return result;
}
