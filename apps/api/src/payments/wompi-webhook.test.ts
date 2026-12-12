// Wompi webhook persistence. Fake-store tests run everywhere; the Postgres test runs only when
// TEST_DATABASE_URL is set and migrations are applied (db/migrations/0002_wompi_webhook_events.sql).
import { describe, expect, test, afterAll, spyOn } from "bun:test";
import { eq, sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { RLS_APP_ROLE } from "../tenant/rls.ts";
import { wompiWebhookEvents } from "../db/schema.ts";
import type { WompiConfig } from "../wompi/config.ts";
import { wompiEventChecksum } from "../wompi/webhook.ts";
import { handleWompiWebhook } from "./wompi-routes.ts";
import { wompiEventStore, type WompiEventRecord, type WompiEventStore } from "./wompi-events.ts";

const config: WompiConfig = {
  environment: "sandbox",
  apiBaseUrl: "https://sandbox.wompi.co/v1",
  publicKey: "pub_test",
  privateKey: "priv_test",
  integritySecret: "integrity-secret",
  eventsSecret: "events-secret",
};

const properties = ["transaction.id", "transaction.status", "transaction.amount_in_cents"];

function signedRequest(transactionId: string, status = "APPROVED"): { req: Request; checksum: string } {
  const data = { transaction: { id: transactionId, status, amount_in_cents: 4490000 } };
  const timestamp = 1530291411;
  const checksum = wompiEventChecksum({
    data,
    signature: { properties, checksum: "" },
    timestamp,
    eventsSecret: config.eventsSecret,
  });
  const body = {
    event: "transaction.updated",
    data,
    timestamp,
    signature: { properties, checksum },
  };
  const req = new Request("http://localhost/v1/webhooks/wompi", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Event-Checksum": checksum },
    body: JSON.stringify(body),
  });
  return { req, checksum };
}

function memoryStore(failWith?: Error): WompiEventStore & { records: WompiEventRecord[] } {
  const seen = new Set<string>();
  const records: WompiEventRecord[] = [];
  return {
    records,
    async insertIfAbsent(record) {
      if (failWith) throw failWith;
      records.push(record);
      if (seen.has(record.checksum)) return false;
      seen.add(record.checksum);
      return true;
    },
  };
}

describe("handleWompiWebhook persistence (store)", () => {
  test("first delivery is stored with checksum, transaction id and status", async () => {
    const store = memoryStore();
    const { req, checksum } = signedRequest("tx-first-1");
    const res = await handleWompiWebhook(req, config, store);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ received: true, duplicate: false, status: "APPROVED" });
    expect(store.records).toEqual([
      expect.objectContaining({
        checksum,
        event: "transaction.updated",
        transactionId: "tx-first-1",
        status: "APPROVED",
      }),
    ]);
  });

  test("redelivery of the same signed event is reported as duplicate", async () => {
    const store = memoryStore();
    await handleWompiWebhook(signedRequest("tx-redeliver-1").req, config, store);
    const res = await handleWompiWebhook(signedRequest("tx-redeliver-1").req, config, store);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ duplicate: true });
  });

  test("tampered signed body is rejected before any write", async () => {
    const store = memoryStore();
    const { req, checksum } = signedRequest("tx-bad-1");
    const body = (await req.json()) as { data: { transaction: { status: string } } };
    body.data.transaction.status = "DECLINED";
    const tampered = new Request(req.url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Event-Checksum": checksum },
      body: JSON.stringify(body),
    });
    const res = await handleWompiWebhook(tampered, config, store);
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "invalid_checksum", message: expect.any(String) });
    expect(store.records).toHaveLength(0);
  });

  test("store failure returns 500 with the same request id in response and log", async () => {
    const store = memoryStore(new Error("connection lost"));
    const requestId = "wompi-request-123";
    const { req } = signedRequest("tx-down-1");
    const headers = new Headers(req.headers);
    headers.set("x-request-id", requestId);
    const request = new Request(req, { headers });
    const logged: string[] = [];
    const spy = spyOn(console, "error").mockImplementation((line) => logged.push(String(line)));
    try {
      const res = await handleWompiWebhook(request, config, store);
      expect(res.status).toBe(500);
      expect(await res.json()).toMatchObject({ error: "persist_failed", request_id: requestId });
    } finally {
      spy.mockRestore();
    }
    expect(JSON.parse(logged.at(0) ?? "").request_id).toBe(requestId);
  });
});

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("handleWompiWebhook persistence (Postgres)", () => {
  const txIds: string[] = [];
  afterAll(async () => {
    for (const id of txIds) {
      await db.delete(wompiWebhookEvents).where(eq(wompiWebhookEvents.transactionId, id));
    }
  });

  test("same signed event delivered twice leaves exactly one row", async () => {
    const txId = `tx-pg-${crypto.randomUUID()}`;
    txIds.push(txId);
    const first = signedRequest(txId);
    const second = signedRequest(txId);
    expect(first.checksum).toBe(second.checksum);

    const r1 = await handleWompiWebhook(first.req, config, wompiEventStore);
    const r2 = await handleWompiWebhook(second.req, config, wompiEventStore);
    expect(await r1.json()).toMatchObject({ duplicate: false });
    expect(await r2.json()).toMatchObject({ duplicate: true });

    const rows = await db
      .select()
      .from(wompiWebhookEvents)
      .where(eq(wompiWebhookEvents.checksum, first.checksum));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ event: "transaction.updated", transactionId: txId, status: "APPROVED" });
  });
});

function collectErrorMessages(err: unknown): string {
  const messages: string[] = [];
  let current: unknown = err;
  while (current instanceof Error) {
    messages.push(current.message);
    current = current.cause;
  }
  return messages.join(" | ");
}

async function errorMessageOf(run: Promise<unknown>): Promise<string> {
  try {
    await run;
  } catch (err) {
    return collectErrorMessages(err);
  }
  return "no error";
}

describe.skipIf(!enabled)("wompi_webhook_events RLS (deny-all for gestiaph_app)", () => {
  const checksums: string[] = [];
  afterAll(async () => {
    for (const checksum of checksums) {
      await db.delete(wompiWebhookEvents).where(eq(wompiWebhookEvents.checksum, checksum));
    }
  });

  test("RLS is enabled on the table", async () => {
    const rows = await db.execute<{ enabled: boolean }>(
      sql`select relrowsecurity as enabled from pg_class where relname = 'wompi_webhook_events'`,
    );
    const [row] = rows;
    expect(row?.enabled).toBe(true);
  });

  test("gestiaph_app cannot read or insert into wompi_webhook_events", async () => {
    const readAttempt = db.transaction(async (tx) => {
      await tx.execute(sql`SET LOCAL ROLE ${sql.identifier(RLS_APP_ROLE)}`);
      return tx.select().from(wompiWebhookEvents);
    });
    expect(await errorMessageOf(readAttempt)).toMatch(/permission denied/);

    const writeAttempt = db.transaction(async (tx) => {
      await tx.execute(sql`SET LOCAL ROLE ${sql.identifier(RLS_APP_ROLE)}`);
      await tx.insert(wompiWebhookEvents).values({
        checksum: `deny-${crypto.randomUUID()}`,
        event: "transaction.updated",
        payload: {},
      });
    });
    expect(await errorMessageOf(writeAttempt)).toMatch(/permission denied/);
  });

  test("wompiEventStore persists through the definer function and is idempotent", async () => {
    const checksum = `pg-${crypto.randomUUID()}`;
    checksums.push(checksum);
    const record: WompiEventRecord = {
      checksum,
      event: "transaction.updated",
      transactionId: `tx-${checksum}`,
      status: "APPROVED",
      payload: { data: { transaction: { id: checksum, amount_in_cents: 150000 } } },
    };
    expect(await wompiEventStore.insertIfAbsent(record)).toBe(true);
    expect(await wompiEventStore.insertIfAbsent(record)).toBe(false);

    const rows = await db.select().from(wompiWebhookEvents).where(eq(wompiWebhookEvents.checksum, checksum));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.payload).toEqual(record.payload);
  });
});
