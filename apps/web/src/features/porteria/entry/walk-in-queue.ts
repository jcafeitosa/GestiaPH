// In-memory retry queue for walk-in entries. Each entry keeps the client_event_id it was created with, so a retry after
// a lost response is answered as a replay by the API (RN-6) and never creates a second visit.
// Only the API body (the walk-in allow-list) is stored. The queue is not persisted: a page reload drops it.
import type { WalkInVisitorInput } from "@gestiaph/contracts/id-document";

export type WalkInSender = (body: WalkInVisitorInput) => Promise<unknown>;

export type FlushResult = {
	/** Entries accepted by the API (new or replayed). */
	sent: number;
	/** Entries refused for good (a 4xx that a retry cannot fix). They are removed from the queue. */
	dropped: number;
	/** Entries still waiting. */
	pending: number;
};

export class WalkInQueue {
	private items: WalkInVisitorInput[] = [];
	private running: Promise<FlushResult> | null = null;

	get size(): number {
		return this.items.length;
	}

	enqueue(body: WalkInVisitorInput): void {
		this.items.push(body);
	}

	/**
	 * Sends the queued entries in order. Stops at the first retryable failure and keeps the rest. Concurrent calls share
	 * the running flush, so the same entry is never sent twice at once.
	 */
	flush(
		send: WalkInSender,
		isRetryable: (error: unknown) => boolean,
	): Promise<FlushResult> {
		if (this.running !== null) return this.running;
		this.running = this.run(send, isRetryable).finally(() => {
			this.running = null;
		});
		return this.running;
	}

	private async run(
		send: WalkInSender,
		isRetryable: (error: unknown) => boolean,
	): Promise<FlushResult> {
		const batch = this.items;
		this.items = [];
		let sent = 0;
		let dropped = 0;
		for (let index = 0; index < batch.length; index += 1) {
			const body = batch[index];
			if (body === undefined) continue;
			try {
				await send(body);
				sent += 1;
			} catch (error) {
				if (isRetryable(error)) {
					// Keep this entry and everything after it, in their original order, ahead of anything queued meanwhile.
					this.items = [...batch.slice(index), ...this.items];
					break;
				}
				dropped += 1;
			}
		}
		return { sent, dropped, pending: this.items.length };
	}
}
