// M43 pool starvation (BLOCKER 2). A public route used to hold one pool connection in runInRequestTx while the quota took
// a second one. With the pool at 10, ten concurrent requests held every connection and waited for the eleventh: a hang.
// This drives the real app with 30 concurrent public requests and fails if they do not all finish. Needs Postgres.
import { describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { createApp } from "../../app.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const CONCURRENT = 30;
const DEADLINE_MS = 8_000;

/** A random IPv4 in 10/8, unique per run, so the per-IP quota never carries over from an earlier run. */
function freshClientIp(): string {
  const octets = [0, 0, 0].map(() => 1 + Math.floor(Math.random() * 254));
  return `10.${octets.join(".")}`;
}

describe.skipIf(!enabled)("public vendor routes do not starve the connection pool (Postgres)", () => {
  test(`${CONCURRENT} concurrent public requests all complete with their own answer`, async () => {
    const app = createApp();
    const ip = freshClientIp();
    const requests = Array.from({ length: CONCURRENT }, (_, i) =>
      app.handle(
        new Request("http://localhost/v1/public/vendor-bids/lookup", {
          headers: { "x-real-ip": ip, "x-vendor-token": `unknown-${randomUUID()}-${i}` },
        }),
      ),
    );

    let timer: ReturnType<typeof setTimeout> | undefined;
    const deadline = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`pool starved: requests still pending after ${DEADLINE_MS} ms`)), DEADLINE_MS);
    });
    try {
      const responses = await Promise.race([Promise.all(requests), deadline]);
      expect(responses.map((res) => res.status)).toEqual(Array.from({ length: CONCURRENT }, () => 404));
    } finally {
      clearTimeout(timer);
    }
  }, DEADLINE_MS + 5_000);
});
