// Submit state machine for one walk-in entry. The sender and the online check are injected, so the tests run without
// a network. The caller clears the screen on "done" and "queued", and keeps the draft on "rejected" and "invalid".
import type { WalkInVisitorInput } from "@gestiaph/contracts/id-document";
import type { WalkInQueue, WalkInSender } from "./walk-in-queue.ts";
import {
	buildWalkInBody,
	isRetryableSubmitError,
	validateEntry,
	type EntryDraft,
	type EntryField,
} from "./visitor-entry-model.ts";

export type SubmitOutcome =
	| { kind: "done" }
	| { kind: "queued"; body: WalkInVisitorInput }
	| { kind: "rejected"; error: unknown }
	| { kind: "invalid"; errors: EntryField[] };

export type SubmitDeps = {
	send: WalkInSender;
	queue: WalkInQueue;
	isOnline: () => boolean;
	newId: () => string;
};

export async function submitVisitorEntry(
	draft: EntryDraft,
	deps: SubmitDeps,
): Promise<SubmitOutcome> {
	const checked = validateEntry(draft);
	if (!checked.ok) return { kind: "invalid", errors: checked.errors };

	// One id per entry, created once. Every retry of this entry reuses it.
	const body = buildWalkInBody(checked.value, deps.newId());

	if (!deps.isOnline()) {
		deps.queue.enqueue(body);
		return { kind: "queued", body };
	}
	try {
		await deps.send(body);
		return { kind: "done" };
	} catch (error) {
		if (isRetryableSubmitError(error)) {
			deps.queue.enqueue(body);
			return { kind: "queued", body };
		}
		return { kind: "rejected", error };
	}
}
