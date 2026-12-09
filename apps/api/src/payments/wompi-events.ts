import { sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { RLS_APP_ROLE } from "../tenant/rls.ts";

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
    // wompi_webhook_events is deny-all for the app role (migration 0009). Persist through the
    // SECURITY DEFINER function wompi_record_event, which runs as the table owner.
    return db.transaction(async (tx) => {
      await tx.execute(sql`SET LOCAL ROLE ${sql.identifier(RLS_APP_ROLE)}`);
      const rows = await tx.execute<{ inserted: boolean }>(
        sql`select wompi_record_event(${record.checksum}, ${record.event}, ${record.transactionId}, ${record.status}, ${JSON.stringify(record.payload)}::text::jsonb) as inserted`,
      );
      const [row] = rows;
      if (!row) throw new Error("wompi_record_event returned no row");
      return row.inserted;
    });
  },
};
