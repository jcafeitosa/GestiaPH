// Concurrency for POST /v1/security/alerts (issue #337). Alerts raised at the same time in one coproperty must all
// persist, one event each. Before the fix, a request that lost the stream-version race raised StreamVersionConflictError
// and its transaction rolled back the alert row too (a 500). Broadcasts have no cooldown, so the cooldown does not
// interfere. Gated on TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { and, eq, inArray, sql } from "drizzle-orm";
import { createApp } from "../app.ts";
import { eventStore } from "../db/schema.ts";
import { DEV_COPROPERTY_A, DEV_USER_ALPHA, DEV_USER_THETA } from "../tenant/dev-store.ts";
import { ensureDevMemberships, ownerTx } from "../tenant/owner-write.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const A = DEV_COPROPERTY_A;

describe.skipIf(!enabled)("POST /v1/security/alerts under concurrency (Postgres)", () => {
  const app = createApp();
  // Each run has its own message text, so the rows of this run are easy to find.
  const RUN = crypto.randomUUID().slice(0, 8);

  // The alert insert needs the raising user's membership and the coproperty row. Seed them here instead of relying on
  // whichever suite ran first in the shared database (the same reason alerts-http seeds in beforeAll).
  beforeAll(async () => {
    await ensureDevMemberships();
  });

  function broadcast(userId: string, message: string): Promise<Response> {
    const headers = new Headers({ "x-dev-user-id": userId, "x-coproperty-id": A, "content-type": "application/json" });
    const body = JSON.stringify({ kind: "emergency_broadcast", message });
    return Promise.resolve(app.handle(new Request("http://localhost/v1/security/alerts", { method: "POST", headers, body })));
  }

  test("four alerts raised at the same time all persist, with one stream event each", async () => {
    const users = [DEV_USER_ALPHA, DEV_USER_THETA, DEV_USER_ALPHA, DEV_USER_THETA];
    const responses = await Promise.all(users.map((u, i) => broadcast(u, `concurrent-${i}-${RUN}`)));
    for (const res of responses) expect(res.status).toBe(201);

    const ids: string[] = [];
    for (const res of responses) ids.push(((await res.json()) as { id: string }).id);

    const events = await ownerTx(A, (tx) =>
      tx
        .select({ alertId: sql<string>`${eventStore.payload}->>'alert_id'`, version: eventStore.streamVersion })
        .from(eventStore)
        .where(
          and(
            eq(eventStore.streamId, `security_alert:${A}`),
            inArray(sql`${eventStore.payload}->>'alert_id'`, ids),
          ),
        ),
    );
    // One event per alert, each in its own stream version: none was lost, none was written twice.
    expect(events.map((e) => e.alertId).sort()).toEqual([...ids].sort());
    expect(new Set(events.map((e) => e.version)).size).toBe(ids.length);
  });
});
