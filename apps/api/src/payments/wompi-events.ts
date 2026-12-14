import { sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { RLS_APP_ROLE } from "../tenant/rls.ts";

export type WompiEventRecord = {
  /**
   * D-5 idempotency key (event | transaction id | status | timestamp), or the
   * verified checksum when the event carries no transaction. This is the
   * uniqueness key: a redelivery that diverges in amount still collides here,
   * so an APPROVED transaction is applied once.
   */
  dedupeKey: string;
  /** Verified X-Event-Checksum (lowercase hex), recomputed from the signed data. Audit copy. */
  checksum: string;
  event: string;
  transactionId: string | null;
  status: string | null;
  payload: Record<string, unknown>;
};

export type WompiEventStore = {
  /** true when the event is new; false when this dedupe key was already stored (redelivery). */
  insertIfAbsent(record: WompiEventRecord): Promise<boolean>;
};

export const wompiEventStore: WompiEventStore = {
  async insertIfAbsent(record) {
    // wompi_webhook_events is deny-all for the app role (migration 0009). Persist through the
    // SECURITY DEFINER function wompi_record_event, which runs as the table owner.
    // SCHEMA GAP (#345): the function's uniqueness column is still named `checksum`; it now
    // holds the D-5 dedupe key so redeliveries collide on (event, transaction, status, time)
    // rather than on the digest alone. Renaming the column needs a migration.
    return db.transaction(async (tx) => {
      await tx.execute(sql`SET LOCAL ROLE ${sql.identifier(RLS_APP_ROLE)}`);
      const rows = await tx.execute<{ inserted: boolean }>(
        sql`select wompi_record_event(${record.dedupeKey}, ${record.event}, ${record.transactionId}, ${record.status}, ${JSON.stringify(record.payload)}::text::jsonb) as inserted`,
      );
      const [row] = rows;
      if (!row) throw new Error("wompi_record_event returned no row");
      return row.inserted;
    });
  },
};
