// AI port behaviour: ok, unavailable, timeout, invalid output, provider error, free-text refusal, and the unwired default.
// The fake port stands in for F6's runDecisionSupport; no provider is built here.
import { describe, expect, test } from "bun:test";
import {
	assertNoFreeText,
	callDecisionSupport,
	type DecisionSupportPort,
	type DecisionSupportRequest,
	type DecisionSupportResult,
	unwiredDecisionSupport,
} from "./ai-port.ts";

const ctx = {
	userId: "00000000-0000-4000-8000-000000000001",
	copropertyId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
	managementCompanyId: "11111111-1111-4111-8111-111111111111",
};
const subjectId = "3f2b8c1e-5a4d-4c7e-9b1a-2d3e4f5a6b7c";

function request(
	overrides: Partial<DecisionSupportRequest> = {},
): DecisionSupportRequest {
	return {
		purpose: "fraud_risk_assessment",
		subjectId,
		features: {
			act_type: "payment.outgoing",
			actor_privileged: 1,
			local_hour: 10,
		},
		timeoutMs: 200,
		...overrides,
	};
}

/** Fake port: answers with a fixed result and records each call. */
function fakePort(
	answer: () => Promise<DecisionSupportResult> | DecisionSupportResult,
) {
	const calls: { ctx: unknown; request: DecisionSupportRequest }[] = [];
	const port: DecisionSupportPort = {
		async runDecisionSupport(c, r) {
			calls.push({ ctx: c, request: r });
			return answer();
		},
	};
	return { port, calls };
}

const goodOutput = {
	score: 0.12,
	severity: "low" as const,
	reasons: [
		{ code: "no_signal", summary: "Sin señales de riesgo adicionales." },
	],
};

describe("callDecisionSupport outcomes", () => {
	test("ok: a valid output is returned as ok, and the port received the request and the tenant context", async () => {
		const { port, calls } = fakePort(() => ({
			status: "ok",
			output: goodOutput,
		}));
		const outcome = await callDecisionSupport(port, ctx, request());
		expect(outcome).toEqual({ status: "ok", output: goodOutput });
		expect(calls).toHaveLength(1);
		expect(calls[0]?.request.purpose).toBe("fraud_risk_assessment");
		expect(calls[0]?.request.subjectId).toBe(subjectId);
		expect(calls[0]?.ctx).toEqual(ctx);
	});

	test("ai_unavailable: the provider's own unavailable answer is kept with its reason", async () => {
		const { port } = fakePort(() => ({
			status: "ai_unavailable",
			reason: "provider_down",
		}));
		expect(await callDecisionSupport(port, ctx, request())).toEqual({
			status: "ai_unavailable",
			reason: "provider_down",
		});
	});

	test("a synchronous throw from the provider (before it returns a promise) is ai_unavailable and never rejects the caller", async () => {
		const port: DecisionSupportPort = {
			runDecisionSupport() {
				throw new Error("sync boom");
			},
		};
		expect(await callDecisionSupport(port, ctx, request())).toEqual({
			status: "ai_unavailable",
			reason: "provider_error",
		});
	});

	test("a thrown error from the provider is ai_unavailable, never an exception to the caller", async () => {
		const { port } = fakePort(() => {
			throw new Error("socket reset");
		});
		expect(await callDecisionSupport(port, ctx, request())).toEqual({
			status: "ai_unavailable",
			reason: "provider_error",
		});
	});

	test("timeout: an answer after the deadline is timeout, and the late answer is ignored", async () => {
		const { port } = fakePort(
			() =>
				new Promise<DecisionSupportResult>((resolve) =>
					setTimeout(() => resolve({ status: "ok", output: goodOutput }), 80),
				),
		);
		const started = Date.now();
		const outcome = await callDecisionSupport(
			port,
			ctx,
			request({ timeoutMs: 15 }),
		);
		expect(outcome).toEqual({ status: "timeout" });
		expect(Date.now() - started).toBeLessThan(70);
	});

	test("a provider that never answers is a timeout too (the deadline is enforced here)", async () => {
		const { port } = fakePort(
			() => new Promise<DecisionSupportResult>(() => {}),
		);
		expect(
			await callDecisionSupport(port, ctx, request({ timeoutMs: 10 })),
		).toEqual({ status: "timeout" });
	});

	test("invalid output: score above 1 is invalid_output", async () => {
		const { port } = fakePort(
			() =>
				({
					status: "ok",
					output: { ...goodOutput, score: 1.5 },
				}) as DecisionSupportResult,
		);
		expect(await callDecisionSupport(port, ctx, request())).toEqual({
			status: "invalid_output",
		});
	});

	test("invalid output: an unknown severity is invalid_output", async () => {
		const { port } = fakePort(
			() =>
				({
					status: "ok",
					output: { ...goodOutput, severity: "critical" },
				}) as unknown as DecisionSupportResult,
		);
		expect(await callDecisionSupport(port, ctx, request())).toEqual({
			status: "invalid_output",
		});
	});

	test("invalid output: more than five reasons is invalid_output", async () => {
		const reasons = Array.from({ length: 6 }, (_, i) => ({
			code: `r_${i}`,
			summary: "texto",
		}));
		const { port } = fakePort(() => ({
			status: "ok",
			output: { ...goodOutput, reasons },
		}));
		expect(await callDecisionSupport(port, ctx, request())).toEqual({
			status: "invalid_output",
		});
	});

	test("invalid output: a reason code with spaces or a missing summary is invalid_output", async () => {
		const spaced = fakePort(() => ({
			status: "ok",
			output: { ...goodOutput, reasons: [{ code: "bad code", summary: "x" }] },
		}));
		expect(await callDecisionSupport(spaced.port, ctx, request())).toEqual({
			status: "invalid_output",
		});
		const missing = fakePort(
			() =>
				({
					status: "ok",
					output: { ...goodOutput, reasons: [{ code: "ok_code" }] },
				}) as unknown as DecisionSupportResult,
		);
		expect(await callDecisionSupport(missing.port, ctx, request())).toEqual({
			status: "invalid_output",
		});
	});

	test("invalid output: an output with no body is invalid_output", async () => {
		const { port } = fakePort(
			() => ({ status: "ok" }) as unknown as DecisionSupportResult,
		);
		expect(await callDecisionSupport(port, ctx, request())).toEqual({
			status: "invalid_output",
		});
	});

	test("the default adapter is fail-closed: every call is ai_unavailable (provider not wired)", async () => {
		expect(
			await callDecisionSupport(unwiredDecisionSupport, ctx, request()),
		).toEqual({
			status: "ai_unavailable",
			reason: "ai_provider_not_wired",
		});
	});
});

describe("feature check before the call", () => {
	test("free text is refused before the provider sees anything", async () => {
		const { port, calls } = fakePort(() => ({
			status: "ok",
			output: goodOutput,
		}));
		await expect(
			callDecisionSupport(
				port,
				ctx,
				request({ features: { note: "Juan Pérez transfirió" } }),
			),
		).rejects.toThrow();
		expect(calls).toHaveLength(0);
	});

	test("accepts numbers and short enum words", () => {
		expect(() =>
			assertNoFreeText({
				act_type: "vendor.bank_changed",
				device_known: -1,
				minutes_since_payee_change: 1440,
			}),
		).not.toThrow();
	});

	test("refuses a sentence, an object, a non-finite number and an unsafe key", () => {
		expect(() => assertNoFreeText({ a: "two words" })).toThrow();
		expect(() => assertNoFreeText({ a: "foo@example.com" })).toThrow();
		expect(() =>
			assertNoFreeText({ a: { nested: 1 } as unknown as number }),
		).toThrow();
		expect(() => assertNoFreeText({ a: Number.NaN })).toThrow();
		expect(() => assertNoFreeText({ "Bad Key": 1 })).toThrow();
		expect(() => assertNoFreeText({ "1starts_digit": 1 })).toThrow();
	});

	test("a feature string may not exceed 40 characters", () => {
		expect(() => assertNoFreeText({ a: "x".repeat(41) })).toThrow();
		expect(() => assertNoFreeText({ a: "x".repeat(40) })).not.toThrow();
	});
});
