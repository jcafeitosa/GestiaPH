// Queue tests with a scripted sender. The same client_event_id must reach the API on every retry.
import { describe, expect, test } from "bun:test";
import type { WalkInVisitorInput } from "@gestiaph/contracts/id-document";
import { ApiError } from "@/api/client.ts";
import { WalkInQueue } from "./walk-in-queue.ts";
import { isRetryableSubmitError } from "./visitor-entry-model.ts";

function body(id: string): WalkInVisitorInput {
	return {
		kind: "walk_in",
		document_type: "CC",
		document_number: "99999999",
		visitor_name: "Ana Prueba",
		client_event_id: id,
		unit_id: "6f1c2a3e-4b5d-4e6f-8a9b-0c1d2e3f4a5b",
	};
}

describe("WalkInQueue", () => {
	test("a network failure keeps the entry and a later retry reuses its client_event_id", async () => {
		const queue = new WalkInQueue();
		queue.enqueue(body("evt-1"));
		const seen: string[] = [];
		let attempt = 0;
		const send = async (payload: WalkInVisitorInput) => {
			seen.push(payload.client_event_id ?? "");
			attempt += 1;
			if (attempt === 1) throw new TypeError("Failed to fetch");
		};

		const first = await queue.flush(send, isRetryableSubmitError);
		expect(first).toEqual({ sent: 0, dropped: 0, pending: 1 });
		const second = await queue.flush(send, isRetryableSubmitError);
		expect(second).toEqual({ sent: 1, dropped: 0, pending: 0 });
		expect(seen).toEqual(["evt-1", "evt-1"]);
	});

	test("a refusal that a retry cannot fix is dropped and does not block later entries", async () => {
		const queue = new WalkInQueue();
		queue.enqueue(body("bad"));
		queue.enqueue(body("good"));
		const seen: string[] = [];
		const send = async (payload: WalkInVisitorInput) => {
			seen.push(payload.client_event_id ?? "");
			if (payload.client_event_id === "bad")
				throw new ApiError(400, "invalid_field");
		};
		expect(await queue.flush(send, isRetryableSubmitError)).toEqual({
			sent: 1,
			dropped: 1,
			pending: 0,
		});
		expect(seen).toEqual(["bad", "good"]);
	});

	test("stops at the first retryable failure and keeps order", async () => {
		const queue = new WalkInQueue();
		for (const id of ["a", "b", "c"]) queue.enqueue(body(id));
		const seen: string[] = [];
		const send = async (payload: WalkInVisitorInput) => {
			seen.push(payload.client_event_id ?? "");
			if (payload.client_event_id === "b") throw new ApiError(503);
		};
		expect(await queue.flush(send, isRetryableSubmitError)).toEqual({
			sent: 1,
			dropped: 0,
			pending: 2,
		});
		expect(seen).toEqual(["a", "b"]);
		const sentAgain: string[] = [];
		await queue.flush(
			async (payload) => void sentAgain.push(payload.client_event_id ?? ""),
			isRetryableSubmitError,
		);
		expect(sentAgain).toEqual(["b", "c"]);
	});

	test("concurrent flushes share one run, so no entry is sent twice", async () => {
		const queue = new WalkInQueue();
		queue.enqueue(body("only"));
		const seen: string[] = [];
		const send = async (payload: WalkInVisitorInput) => {
			seen.push(payload.client_event_id ?? "");
			await new Promise((resolve) => setTimeout(resolve, 5));
		};
		const [a, b] = await Promise.all([
			queue.flush(send, isRetryableSubmitError),
			queue.flush(send, isRetryableSubmitError),
		]);
		expect(a).toBe(b);
		expect(seen).toEqual(["only"]);
		expect(queue.size).toBe(0);
	});
});
