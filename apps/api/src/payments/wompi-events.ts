import { db } from "../db/client.ts";
import { wompiWebhookEvents } from "../db/schema.ts";

export type WompiEventRecord = {
  /** Verified X-Event-Checksum (lowercase hex). Idempotency key. */
  checksum: string;
  event: string;
  transactionId: string | null;
  status: string | null;
  payload: Record<string, unknown>;
};

export type WompiEventStore = {
  /** true when the event is new; false when this checksum was already stored (redelivery). */
  insertIfAbsent(record: WompiEventRecord): Promise<boolean>;
};

export const wompiEventStore: WompiEventStore = {
  async insertIfAbsent(record) {
    const inserted = await db
      .insert(wompiWebhookEvents)
      .values(record)
      .onConflictDoNothing({ target: wompiWebhookEvents.checksum })
      .returning({ id: wompiWebhookEvents.id });
    return inserted.length === 1;
  },
};
