// Privacy canary for the visitor entry. A synthetic cédula carries recognizable RH and minutiae bytes and a birth date.
// None of them may reach the draft, the request body, the queue, the wire, or any console call. All values are made up.
import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { parseIdDocument } from "@gestiaph/contracts/id-document";
import { ApiError } from "@/api/client.ts";
import { registerWalkInVisit } from "../api.ts";
import { WalkInQueue } from "./walk-in-queue.ts";
import {
	draftFromScan,
	emptyDraft,
	type EntryDraft,
} from "./visitor-entry-model.ts";
import { submitVisitorEntry, type SubmitDeps } from "./visitor-entry-submit.ts";

const NUL = "\u0000";
const RH = "ZZ";
const MINUTIAE = "CANARY-MINUTIAE-7F3A-9C1E";
const BIRTH = "19950412";
const CANARIES = [RH, MINUTIAE, BIRTH, "1995-04-12", "CANARY"];
const ALLOWED_KEYS = [
	"kind",
	"document_type",
	"document_number",
	"visitor_name",
	"client_event_id",
	"unit_id",
	"destination",
];
const NOW = new Date(Date.UTC(2030, 5, 1));

/** Synthetic PDF417 cédula with the RH slot and a minutiae block filled with canary bytes. Same layout as the contracts tests. */
function canaryPdf417(): string {
	const seg = (value: string, width: number) => value.padEnd(width, NUL);
	return [
		"00",
		"12345678",
		NUL.repeat(30),
		"87654321",
		"0099999999",
		seg("PRUEBA", 22),
		NUL,
		seg("TEST", 23),
		seg("ANA", 23),
		seg("", 23),
		NUL,
		"F",
		BIRTH.slice(0, 4),
		BIRTH.slice(4, 6),
		BIRTH.slice(6, 8),
		"05",
		"001",
		NUL,
		RH,
		`\u0001${MINUTIAE}\u0002${"\u0003".repeat(40)}`,
	].join("");
}

const CONSOLE_METHODS = ["log", "info", "warn", "error", "debug"] as const;
let consoleSpies: ReturnType<typeof spyOn>[] = [];

beforeEach(() => {
	consoleSpies = CONSOLE_METHODS.map((method) => spyOn(console, method));
});

afterEach(() => {
	for (const spy of consoleSpies) spy.mockRestore();
});

function scannedDraft(): { draft: EntryDraft; raw: string } {
	const raw = canaryPdf417();
	const result = parseIdDocument(raw, { now: NOW });
	if (!result.ok) throw new Error(`fixture did not parse: ${result.error}`);
	const draft = {
		...draftFromScan(result.record, "keyboard"),
		unitId: "6f1c2a3e-4b5d-4e6f-8a9b-0c1d2e3f4a5b",
		destination: "Domicilio",
	};
	return { draft, raw };
}

function expectNoCanary(text: string) {
	for (const token of CANARIES) expect(text).not.toContain(token);
	expect(text).not.toContain("\u0001");
}

function deps(overrides: Partial<SubmitDeps> = {}) {
	const sent: unknown[] = [];
	const queue = new WalkInQueue();
	const base: SubmitDeps = {
		send: async (body) => void sent.push(body),
		queue,
		isOnline: () => true,
		newId: () => "11111111-2222-4333-8444-555555555555",
	};
	return { sent, queue, deps: { ...base, ...overrides } };
}

describe("visitor entry canary", () => {
	test("the scanned draft keeps the name and document number, and nothing else", () => {
		const { draft, raw } = scannedDraft();
		expect(draft.documentNumber).toBe("99999999");
		expect(draft.visitorName).toBe("ANA PRUEBA TEST");
		expectNoCanary(JSON.stringify(draft));
		expect(JSON.stringify(draft)).not.toContain(raw);
	});

	test("the request body built from a scan carries only the allow-listed keys and no raw payload", async () => {
		const { draft, raw } = scannedDraft();
		const { sent, deps: d } = deps();
		const outcome = await submitVisitorEntry(draft, d);
		expect(outcome).toEqual({ kind: "done" });

		expect(sent).toHaveLength(1);
		const json = JSON.stringify(sent[0]);
		expectNoCanary(json);
		expect(json).not.toContain(raw);
		expect(Object.keys(sent[0] as object).sort()).toEqual(
			[...ALLOWED_KEYS].sort(),
		);
	});

	test("a queued entry (offline) keeps the same canary-free body and client_event_id on retry", async () => {
		const { draft } = scannedDraft();
		const seen: string[] = [];
		let attempt = 0;
		const sendThatFailsOnce = async (body: unknown) => {
			seen.push(JSON.stringify(body));
			attempt += 1;
			if (attempt === 1) throw new TypeError("Failed to fetch");
		};
		const { queue } = deps();
		const outcome = await submitVisitorEntry(
			draft,
			deps({ send: sendThatFailsOnce, queue }).deps,
		);
		expect(outcome.kind).toBe("queued");
		await queue.flush(sendThatFailsOnce as never, () => true);
		expect(seen).toHaveLength(2);
		expect(seen[0]).toBe(seen[1]);
		for (const json of seen) expectNoCanary(json);
	});

	test("the wire body of registerWalkInVisit carries no canary", async () => {
		const { draft } = scannedDraft();
		const captured: string[] = [];
		const originalFetch = globalThis.fetch;
		const originalStorageDescriptor = Object.getOwnPropertyDescriptor(
			globalThis,
			"localStorage",
		);
		try {
			globalThis.fetch = (async (_input: unknown, init?: RequestInit) => {
				captured.push(String(init?.body ?? ""));
				return new Response(JSON.stringify({ visit: {} }), {
					status: 201,
					headers: { "content-type": "application/json" },
				});
			}) as typeof fetch;
			Object.defineProperty(globalThis, "localStorage", {
				value: {
					getItem: () => "copro-test",
					setItem() {},
					removeItem() {},
				},
				writable: true,
				configurable: true,
			});
			const outcome = await submitVisitorEntry(
				draft,
				deps({ send: registerWalkInVisit }).deps,
			);
			expect(outcome).toEqual({ kind: "done" });
		} finally {
			globalThis.fetch = originalFetch;
			if (originalStorageDescriptor)
				Object.defineProperty(globalThis, "localStorage", originalStorageDescriptor);
			else delete (globalThis as { localStorage?: unknown }).localStorage;
		}
		expect(captured).toHaveLength(1);
		expectNoCanary(captured[0] ?? "");
	});

	test("nothing in the flow reaches the console", async () => {
		const { draft } = scannedDraft();
		await submitVisitorEntry(draft, deps().deps);
		for (const spy of consoleSpies) expect(spy).not.toHaveBeenCalled();
	});
});

describe("submitVisitorEntry state machine", () => {
	test("an incomplete draft is refused without a request", async () => {
		const { sent, deps: d } = deps();
		const outcome = await submitVisitorEntry(emptyDraft(), d);
		expect(outcome).toEqual({
			kind: "invalid",
			errors: ["visitorName", "documentNumber", "unitId"],
		});
		expect(sent).toHaveLength(0);
	});

	test("a refusal is reported as rejected and is not queued", async () => {
		const { draft } = scannedDraft();
		const { queue, deps: d } = deps({
			send: async () => {
				throw new ApiError(403, "forbiddenRole");
			},
		});
		const outcome = await submitVisitorEntry(draft, d);
		expect(outcome.kind).toBe("rejected");
		expect(queue.size).toBe(0);
	});

	test("offline at submit time queues the entry without sending", async () => {
		const { draft } = scannedDraft();
		const { sent, queue, deps: d } = deps({ isOnline: () => false });
		const outcome = await submitVisitorEntry(draft, d);
		expect(outcome.kind).toBe("queued");
		expect(sent).toHaveLength(0);
		expect(queue.size).toBe(1);
	});
});
