// Edge pairing pool starvation. The public announce/status routes used to run inside runInRequestTx while the
// pairing service opened its own app-role transaction: at pool max 10, ten concurrent requests held every
// connection and waited for the eleventh, a hang. Same class as the M43 pool test (vendor-bid-pool.test.ts).
// Drives the real app; needs Postgres.
import { describe, expect, test } from "bun:test";
import { randomBytes, randomUUID } from "node:crypto";
import { createApp } from "../app.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const CONCURRENT = 30;
const DEADLINE_MS = 15_000;

/** A random IPv4 in 10/8, unique per request, so the per-address announce quota never rejects the burst. */
function freshClientIp(): string {
	return `10.${[0, 0, 0].map(() => 1 + Math.floor(Math.random() * 254)).join(".")}`;
}

function withDeadline<T>(work: Promise<T>): Promise<T> {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const deadline = new Promise<never>((_, reject) => {
		timer = setTimeout(
			() =>
				reject(
					new Error(
						`pool starved: requests still pending after ${DEADLINE_MS} ms`,
					),
				),
			DEADLINE_MS,
		);
	});
	return Promise.race([work, deadline]).finally(() => clearTimeout(timer));
}

describe.skipIf(!enabled)(
	"public edge pairing routes do not starve the connection pool (Postgres)",
	() => {
		test(
			`${CONCURRENT} concurrent announces all complete`,
			async () => {
				const app = createApp();
				const requests = Array.from({ length: CONCURRENT }, () =>
					app.handle(
						new Request("http://localhost/v1/edge/announce", {
							method: "POST",
							headers: {
								"content-type": "application/json",
								"x-forwarded-for": freshClientIp(),
							},
							body: JSON.stringify({ device_key: randomUUID() }),
						}),
					),
				);
				const responses = await withDeadline(Promise.all(requests));
				expect(responses.map((res) => res.status)).toEqual(
					Array.from({ length: CONCURRENT }, () => 201),
				);
			},
			DEADLINE_MS + 5_000,
		);

		test(
			`${CONCURRENT} concurrent status polls all complete`,
			async () => {
				const app = createApp();
				const requests = Array.from({ length: CONCURRENT }, () =>
					app.handle(
						new Request("http://localhost/v1/edge/announce/status", {
							headers: {
								authorization: `Bearer ${randomBytes(32).toString("base64url")}`,
							},
						}),
					),
				);
				const responses = await withDeadline(Promise.all(requests));
				expect(responses.map((res) => res.status)).toEqual(
					Array.from({ length: CONCURRENT }, () => 200),
				);
			},
			DEADLINE_MS + 5_000,
		);
	},
);
