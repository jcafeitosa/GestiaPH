// M53 core against a real Postgres (migration 0200). Needs TEST_DATABASE_URL; without it the whole file is skipped.
// Covers the service flows (assess, hold, council consumption, release, reject), RLS cross-tenant negatives, the
// append-only triggers on fraud_assessment and fraud_audit_event, the hold guard, the DB-level fail-closed check and the
// runtime role's grants (no DELETE). Every assertion is scoped to ids created in the test: rows are never cleaned up.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import type { FraudAssessmentBody } from "@gestiaph/contracts/fraud";
import { eq, sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import {
	fraudAssessment,
	fraudAuditEvent,
	fraudCouncilConsumption,
	fraudHold,
} from "../../db/schema.ts";
import {
	DEV_COPROPERTY_A,
	DEV_COPROPERTY_B,
	DEV_MANAGEMENT_COMPANY_ID,
} from "../../tenant/dev-store.ts";
import {
	ownerInsertCoproperties,
	ownerInsertManagementCompanies,
	ownerTx,
} from "../../tenant/owner-write.ts";
import {
	enterUserContext,
	RLS_APP_ROLE,
	withTenantContext,
} from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { type DecisionSupportPort, unwiredDecisionSupport } from "./ai-port.ts";
import {
	type CouncilApprovalPort,
	type CouncilOpenInput,
	type CouncilVoteRecord,
	unwiredCouncilApproval,
} from "./council-port.ts";
import {
	assessAct,
	FraudCouncilMismatchError,
	FraudCouncilNotApprovedError,
	FraudDualApprovalError,
	FraudHoldNotOpenError,
	FraudIdempotencyConflictError,
	FraudNotFoundError,
	getHold,
	listHolds,
	rejectHold,
	releaseHold,
	resetFraudDeps,
	setFraudDeps,
} from "./service.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const CO_A = DEV_COPROPERTY_A;
const CO_B = DEV_COPROPERTY_B;
/** 10:00 in Bogota on a business day: rules that look at hours or the calendar stay quiet unless a test moves the clock. */
const FIXED_NOW = new Date("2026-12-10T15:00:00Z");
const SUBJECT_A = "3f2b8c1e-5a4d-4c7e-9b1a-2d3e4f5a6b7c";

function tctx(
	copropertyId: string,
	roles: string[] = ["accountant"],
	userId = randomUUID(),
): TenantContext {
	return {
		userId,
		managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
		copropertyId,
		roles: roles as TenantContext["roles"],
	};
}

/** A payout the rules allow: registered account, known device and network, a small amount, business hours. */
function cleanBody(
	overrides: Partial<FraudAssessmentBody> = {},
): FraudAssessmentBody {
	return {
		act_type: "payment.outgoing",
		subject_type: "payment_intent",
		subject_id: randomUUID(),
		payee_id: null,
		amount_minor: 100_000,
		payee_account_registered: true,
		device_known: true,
		ip_known: true,
		...overrides,
	};
}

const okAi = (
	score = 0.1,
	severity: "low" | "medium" | "high" = "low",
): DecisionSupportPort => ({
	async runDecisionSupport() {
		return {
			status: "ok",
			output: {
				score,
				severity,
				reasons: [{ code: "no_signal", summary: "Sin señales adicionales." }],
			},
		};
	},
});

/** Fake council adapter: opens a vote per hold and keeps the vote in memory so a test can approve or change it. */
function fakeCouncil() {
	const votes = new Map<string, CouncilVoteRecord>();
	const opened: CouncilOpenInput[] = [];
	const port: CouncilApprovalPort = {
		async openVote(_tx, input) {
			opened.push(input);
			const approvalId = `apr-${randomUUID()}`;
			votes.set(approvalId, {
				approvalId,
				copropertyId: input.copropertyId,
				status: "pending",
				subjectType: input.subjectType,
				subjectId: input.subjectId,
			});
			return { approvalId };
		},
		async readVote(_tx, approvalId, copropertyId) {
			const vote = votes.get(approvalId);
			return vote && vote.copropertyId === copropertyId ? vote : null;
		},
	};
	return {
		port,
		opened,
		votes,
		approve(approvalId: string) {
			const vote = votes.get(approvalId);
			if (vote) votes.set(approvalId, { ...vote, status: "approved" });
		},
	};
}

/** Text of an error and its causes: drizzle wraps the Postgres message in "Failed query: ...". */
function errorText(err: unknown): string {
	let text = "";
	let cur: unknown = err;
	for (let depth = 0; cur && depth < 5; depth += 1) {
		const e = cur as { message?: unknown; cause?: unknown };
		if (typeof e.message === "string") text += ` ${e.message}`;
		cur = e.cause;
	}
	return text;
}

async function expectDbRaise(
	promise: Promise<unknown>,
	pattern: RegExp,
): Promise<void> {
	let caught: unknown;
	try {
		await promise;
	} catch (err) {
		caught = err;
	}
	if (caught === undefined)
		throw new Error("expected the database to refuse the statement");
	expect(errorText(caught)).toMatch(pattern);
}

describe.skipIf(!DB_TESTS)("M53 core against Postgres", () => {
	const council = fakeCouncil();

	beforeAll(async () => {
		await ownerInsertManagementCompanies({
			id: DEV_MANAGEMENT_COMPANY_ID,
			legalName: "Administradora Dev S.A.S.",
		});
		await ownerInsertCoproperties([
			{
				id: CO_A,
				managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
				displayName: "Conjunto Dev A",
				countryCode: "CO",
			},
			{
				id: CO_B,
				managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
				displayName: "Conjunto Dev B",
				countryCode: "CO",
			},
		]);
		setFraudDeps({
			now: () => FIXED_NOW,
			ai: okAi(),
			council: council.port,
			aiTimeoutMs: 200,
			aiDailyBudget: 1_000_000,
		});
	});

	afterAll(() => {
		resetFraudDeps();
	});

	// ---- assessment ----------------------------------------------------------------------------------------------------------

	test("a clean act is allowed: no hold, rules and AI both allow, one assessment and one audit event", async () => {
		const ctx = tctx(CO_A, ["accountant"]);
		const result = await assessAct(ctx, cleanBody(), `k-${randomUUID()}`);
		expect(result.assessment.finalDecision).toBe("allow");
		expect(result.hold).toBeNull();
		expect(result.ai.status).toBe("ok");
		expect(result.replayed).toBe(false);
		const events = await ownerTx(CO_A, (tx) =>
			tx
				.select()
				.from(fraudAuditEvent)
				.where(eq(fraudAuditEvent.assessmentId, result.assessment.id)),
		);
		expect(events.map((e) => e.eventType)).toEqual(["assessment.recorded"]);
	});

	test("the AI is unavailable (no provider wired): the act is held, and the council is recorded as unavailable", async () => {
		setFraudDeps({
			ai: unwiredDecisionSupport,
			council: unwiredCouncilApproval,
		});
		try {
			const result = await assessAct(
				tctx(CO_A, ["accountant"]),
				cleanBody(),
				`k-${randomUUID()}`,
			);
			expect(result.assessment.finalDecision).toBe("hold");
			expect(result.assessment.aiStatus).toBe("ai_unavailable");
			expect(result.assessment.aiReason).toBe("ai_provider_not_wired");
			expect(result.hold?.status).toBe("open");
			expect(result.hold?.councilApprovalId).toBeNull();
			const events = await ownerTx(CO_A, (tx) =>
				tx
					.select()
					.from(fraudAuditEvent)
					.where(eq(fraudAuditEvent.holdId, result.hold?.id ?? randomUUID())),
			);
			expect(events.map((e) => e.eventType)).toEqual([
				"hold.applied",
				"council.unavailable",
			]);
		} finally {
			setFraudDeps({ ai: okAi(), council: council.port });
		}
	});

	test("timeout: a provider slower than the deadline holds the act", async () => {
		setFraudDeps({
			ai: { runDecisionSupport: () => new Promise(() => {}) },
			aiTimeoutMs: 20,
		});
		try {
			const result = await assessAct(
				tctx(CO_A, ["admin_ph"]),
				cleanBody({ device_known: true, ip_known: true }),
				`k-${randomUUID()}`,
			);
			expect(result.ai.status).toBe("timeout");
			expect(result.assessment.aiStatus).toBe("timeout");
			expect(result.assessment.finalDecision).toBe("hold");
		} finally {
			setFraudDeps({ ai: okAi(), aiTimeoutMs: 200 });
		}
	});

	test("a provider that throws synchronously holds the act: recorded as held with ai_unavailable, never as allow", async () => {
		setFraudDeps({
			ai: {
				runDecisionSupport() {
					throw new Error("provider exploded before returning a promise");
				},
			},
		});
		try {
			const result = await assessAct(
				tctx(CO_A, ["accountant"]),
				cleanBody(),
				`k-${randomUUID()}`,
			);
			expect(result.ai.status).toBe("ai_unavailable");
			expect(result.assessment.aiStatus).toBe("ai_unavailable");
			expect(result.assessment.aiReason).toBe("provider_error");
			expect(result.assessment.finalDecision).toBe("hold");
			expect(result.hold?.status).toBe("open");
			const stored = await ownerTx(CO_A, (tx) =>
				tx
					.select()
					.from(fraudAssessment)
					.where(eq(fraudAssessment.id, result.assessment.id)),
			);
			expect(stored[0]?.finalDecision).toBe("hold");
		} finally {
			setFraudDeps({ ai: okAi() });
		}
	});

	test("invalid output: a score out of range holds the act", async () => {
		setFraudDeps({
			ai: {
				runDecisionSupport: async () => ({
					status: "ok",
					output: { score: 3, severity: "low", reasons: [] },
				}),
			},
		});
		try {
			const result = await assessAct(
				tctx(CO_A, ["accountant"]),
				cleanBody(),
				`k-${randomUUID()}`,
			);
			expect(result.assessment.aiStatus).toBe("invalid_output");
			expect(result.assessment.finalDecision).toBe("hold");
		} finally {
			setFraudDeps({ ai: okAi() });
		}
	});

	test("AI cannot release a rule hold: a privileged act on an unknown device stays held even with a perfect AI answer", async () => {
		setFraudDeps({ ai: okAi(0, "low") });
		const result = await assessAct(
			tctx(CO_A, ["accountant"]),
			cleanBody({ device_known: false }),
			`k-${randomUUID()}`,
		);
		expect(result.assessment.ruleOutcome).toBe("hold");
		expect(result.assessment.aiStatus).toBe("ok");
		expect(result.assessment.finalDecision).toBe("hold");
		expect(result.hold?.status).toBe("open");
	});

	test("the AI's risk above the threshold holds an act the rules allowed", async () => {
		setFraudDeps({ ai: okAi(0.8, "medium") });
		try {
			const result = await assessAct(
				tctx(CO_A, ["residente"]),
				cleanBody(),
				`k-${randomUUID()}`,
			);
			expect(result.assessment.ruleOutcome).toBe("allow");
			expect(result.assessment.finalDecision).toBe("hold");
		} finally {
			setFraudDeps({ ai: okAi() });
		}
	});

	test("velocity: the sixth act of one type by one actor in the window is held by FR-06", async () => {
		const actor = tctx(CO_A, ["staff"]);
		for (let i = 0; i < 5; i += 1) {
			const r = await assessAct(
				actor,
				cleanBody({ act_type: "billing.charge_waived", amount_minor: 1000 }),
				`k-${randomUUID()}`,
			);
			expect(r.assessment.finalDecision).toBe("allow");
		}
		const sixth = await assessAct(
			actor,
			cleanBody({ act_type: "billing.charge_waived", amount_minor: 1000 }),
			`k-${randomUUID()}`,
		);
		expect(sixth.rules.find((r) => r.code === "FR-06")?.outcome).toBe("hold");
		expect(sixth.assessment.finalDecision).toBe("hold");
	});

	test("change then immediate payout: a payout after a bank change of the payee is held by FR-08, and a later one passes", async () => {
		const payee = randomUUID();
		const ctx = tctx(CO_A, ["accountant"]);
		const change = await assessAct(
			ctx,
			cleanBody({
				act_type: "vendor.bank_changed",
				subject_type: "vendor",
				subject_id: payee,
				payee_id: payee,
			}),
			`k-${randomUUID()}`,
		);
		expect(change.assessment.finalDecision).toBe("hold");

		setFraudDeps({ now: () => new Date(FIXED_NOW.getTime() + 10 * 60_000) });
		const early = await assessAct(
			ctx,
			cleanBody({ payee_id: payee }),
			`k-${randomUUID()}`,
		);
		expect(early.rules.find((r) => r.code === "FR-08")?.outcome).toBe("hold");

		setFraudDeps({
			now: () => new Date(FIXED_NOW.getTime() + 25 * 60 * 60_000),
		});
		const later = await assessAct(
			ctx,
			cleanBody({ payee_id: payee }),
			`k-${randomUUID()}`,
		);
		expect(later.rules.find((r) => r.code === "FR-08")?.outcome).toBe("allow");
		setFraudDeps({ now: () => FIXED_NOW });
	});

	test("the per-tenant AI budget: past the day's budget no call is made and the act is held with ai_quota_exceeded", async () => {
		let calls = 0;
		setFraudDeps({
			aiDailyBudget: 0,
			ai: {
				runDecisionSupport: async () => {
					calls += 1;
					return {
						status: "ok",
						output: { score: 0, severity: "low", reasons: [] },
					};
				},
			},
		});
		try {
			const result = await assessAct(
				tctx(CO_A, ["accountant"]),
				cleanBody(),
				`k-${randomUUID()}`,
			);
			expect(result.assessment.aiStatus).toBe("ai_quota_exceeded");
			expect(result.assessment.finalDecision).toBe("hold");
			expect(calls).toBe(0);
		} finally {
			setFraudDeps({ aiDailyBudget: 1_000_000, ai: okAi() });
		}
	});

	test("idempotency: the same key and body return the stored result without a second AI call", async () => {
		let calls = 0;
		setFraudDeps({
			ai: {
				runDecisionSupport: async () => {
					calls += 1;
					return {
						status: "ok",
						output: { score: 0.1, severity: "low", reasons: [] },
					};
				},
			},
		});
		try {
			const ctx = tctx(CO_A, ["accountant"]);
			const body = cleanBody();
			const key = `k-${randomUUID()}`;
			const first = await assessAct(ctx, body, key);
			const second = await assessAct(ctx, body, key);
			expect(second.replayed).toBe(true);
			expect(second.assessment.id).toBe(first.assessment.id);
			expect(calls).toBe(1);
		} finally {
			setFraudDeps({ ai: okAi() });
		}
	});

	test("idempotency: the same key with a different body is a conflict", async () => {
		const ctx = tctx(CO_A, ["accountant"]);
		const key = `k-${randomUUID()}`;
		await assessAct(ctx, cleanBody({ amount_minor: 100 }), key);
		await expect(
			assessAct(ctx, cleanBody({ amount_minor: 200 }), key),
		).rejects.toBeInstanceOf(FraudIdempotencyConflictError);
	});

	// ---- hold decisions ------------------------------------------------------------------------------------------------------

	test("release: refused while the council vote is pending, refused for the proposer, then released once, by another council member", async () => {
		const proposer = tctx(CO_A, ["accountant"]);
		const held = await assessAct(
			proposer,
			cleanBody({ device_known: false }),
			`k-${randomUUID()}`,
		);
		const hold = held.hold;
		const approvalId = hold?.councilApprovalId;
		if (!hold || !approvalId)
			throw new Error("expected a hold with a council vote");

		const council_member = tctx(CO_A, ["presidente_consejo"]);
		await expect(
			releaseHold(council_member, hold.id, approvalId),
		).rejects.toBeInstanceOf(FraudCouncilNotApprovedError);
		await expect(
			releaseHold(proposer, hold.id, approvalId),
		).rejects.toBeInstanceOf(FraudDualApprovalError);

		council.approve(approvalId);
		await expect(
			releaseHold(council_member, hold.id, `apr-other-${randomUUID()}`),
		).rejects.toBeInstanceOf(FraudCouncilMismatchError);

		const released = await releaseHold(council_member, hold.id, approvalId);
		expect(released.status).toBe("released");
		expect(released.decidedByUserId).toBe(council_member.userId);
		expect(released.councilApprovalId).toBe(approvalId);

		await expect(
			releaseHold(council_member, hold.id, approvalId),
		).rejects.toBeInstanceOf(FraudHoldNotOpenError);
		await expect(
			rejectHold(council_member, hold.id, "ya no"),
		).rejects.toBeInstanceOf(FraudHoldNotOpenError);
	});

	test("release consumes the approval in the same transaction: one consumption row, and a second release is refused", async () => {
		const held = await assessAct(
			tctx(CO_A, ["accountant"]),
			cleanBody({ device_known: false }),
			`k-${randomUUID()}`,
		);
		const hold = held.hold;
		const approvalId = hold?.councilApprovalId ?? "";
		if (!hold) throw new Error("expected a hold with a council vote");
		council.approve(approvalId);
		const member = tctx(CO_A, ["presidente_consejo"]);
		await releaseHold(member, hold.id, approvalId);

		const rows = await ownerTx(CO_A, (tx) =>
			tx
				.select()
				.from(fraudCouncilConsumption)
				.where(eq(fraudCouncilConsumption.councilApprovalId, approvalId)),
		);
		expect(rows).toHaveLength(1);
		expect(rows[0]?.holdId).toBe(hold.id);
		expect(rows[0]?.consumedByUserId).toBe(member.userId);

		await expect(
			releaseHold(tctx(CO_A, ["tesorero_consejo"]), hold.id, approvalId),
		).rejects.toBeInstanceOf(FraudHoldNotOpenError);
	});

	test("the approval is unique for consumption on its own key: a second consumption of the same approval, on another hold, is refused by the table", async () => {
		const first = await assessAct(
			tctx(CO_A, ["accountant"]),
			cleanBody({ device_known: false }),
			`k-${randomUUID()}`,
		);
		const second = await assessAct(
			tctx(CO_A, ["accountant"]),
			cleanBody({ device_known: false }),
			`k-${randomUUID()}`,
		);
		const approvalId = first.hold?.councilApprovalId ?? "";
		const otherHoldId = second.hold?.id ?? "";
		council.approve(approvalId);
		await releaseHold(
			tctx(CO_A, ["presidente_consejo"]),
			first.hold?.id ?? "",
			approvalId,
		);
		// Bypasses the service on purpose: the table's own unique key must refuse it, not the service check.
		await expectDbRaise(
			ownerTx(CO_A, (tx) =>
				tx.insert(fraudCouncilConsumption).values({
					copropertyId: CO_A,
					countryCode: "CO",
					councilApprovalId: approvalId,
					holdId: otherHoldId,
					consumedByUserId: randomUUID(),
				}),
			),
			/fraud_council_consumption_approval_unique|duplicate key/,
		);
	});

	test("a failed status update rolls back the council consumption: the approval stays unconsumed and the hold stays open", async () => {
		const held = await assessAct(
			tctx(CO_A, ["accountant"]),
			cleanBody({ device_known: false }),
			`k-${randomUUID()}`,
		);
		const hold = held.hold;
		const approvalId = hold?.councilApprovalId ?? "";
		if (!hold) throw new Error("expected a hold with a council vote");
		council.approve(approvalId);

		// A temporary trigger makes the status update of this one hold fail after the consumption row was inserted.
		const fn = `fraud_test_fail_${randomUUID().replaceAll("-", "")}`;
		await db.execute(
			sql.raw(
				`create function ${fn}() returns trigger language plpgsql as $$ begin raise exception 'forced status update failure'; end $$`,
			),
		);
		await db.execute(
			sql.raw(
				`create trigger ${fn} before update on fraud_hold for each row when (new.id = '${hold.id}') execute function ${fn}()`,
			),
		);
		const member = tctx(CO_A, ["presidente_consejo"]);
		try {
			await expectDbRaise(
				releaseHold(member, hold.id, approvalId),
				/forced status update failure/,
			);
		} finally {
			await db.execute(sql.raw(`drop trigger if exists ${fn} on fraud_hold`));
			await db.execute(sql.raw(`drop function if exists ${fn}()`));
		}

		const rows = await ownerTx(CO_A, (tx) =>
			tx
				.select()
				.from(fraudCouncilConsumption)
				.where(eq(fraudCouncilConsumption.councilApprovalId, approvalId)),
		);
		expect(rows).toEqual([]);
		expect((await getHold(member, hold.id)).status).toBe("open");

		// The approval was not consumed, so the release now succeeds, once.
		const released = await releaseHold(member, hold.id, approvalId);
		expect(released.status).toBe("released");
	});

	test("release: a vote approved for another subject does not release this hold", async () => {
		const held = await assessAct(
			tctx(CO_A, ["accountant"]),
			cleanBody({ device_known: false }),
			`k-${randomUUID()}`,
		);
		const approvalId = held.hold?.councilApprovalId ?? "";
		const vote = council.votes.get(approvalId);
		if (!vote) throw new Error("expected a vote");
		council.votes.set(approvalId, {
			...vote,
			status: "approved",
			subjectId: randomUUID(),
		});
		await expect(
			releaseHold(
				tctx(CO_A, ["presidente_consejo"]),
				held.hold?.id ?? "",
				approvalId,
			),
		).rejects.toBeInstanceOf(FraudCouncilNotApprovedError);
		council.votes.set(approvalId, vote);
	});

	test("reject: an open hold is rejected with a reason, once", async () => {
		const held = await assessAct(
			tctx(CO_A, ["accountant"]),
			cleanBody({ device_known: false }),
			`k-${randomUUID()}`,
		);
		const hold = held.hold;
		if (!hold) throw new Error("expected a hold");
		const rejected = await rejectHold(
			tctx(CO_A, ["director"]),
			hold.id,
			"Pago no solicitado por el consejo",
		);
		expect(rejected.status).toBe("rejected");
		expect(rejected.decisionReason).toContain("consejo");
		await expect(
			rejectHold(tctx(CO_A, ["director"]), hold.id, "otra vez"),
		).rejects.toBeInstanceOf(FraudHoldNotOpenError);
	});

	test("getHold and listHolds: the hold is visible to its own coproperty; a missing id is not found", async () => {
		const held = await assessAct(
			tctx(CO_A, ["accountant"]),
			cleanBody({ device_known: false }),
			`k-${randomUUID()}`,
		);
		const hold = held.hold;
		if (!hold) throw new Error("expected a hold");
		expect((await getHold(tctx(CO_A, ["accountant"]), hold.id)).id).toBe(
			hold.id,
		);
		const open = await listHolds(tctx(CO_A, ["accountant"]), "open");
		expect(open.every((h) => h.status === "open")).toBe(true);
		await expect(
			getHold(tctx(CO_A, ["accountant"]), randomUUID()),
		).rejects.toBeInstanceOf(FraudNotFoundError);
	});

	test("the council vote is opened with the hold as its subject (fraud_hold, BOARD_MAJORITY, module M53)", async () => {
		const before = council.opened.length;
		const held = await assessAct(
			tctx(CO_A, ["accountant"]),
			cleanBody({ device_known: false }),
			`k-${randomUUID()}`,
		);
		const opened = council.opened.slice(before);
		expect(opened).toHaveLength(1);
		expect(opened[0]).toMatchObject({
			subjectType: "fraud_hold",
			subjectId: held.hold?.id,
			policy: "BOARD_MAJORITY",
			moduleRef: "M53",
		});
	});

	// ---- RLS -------------------------------------------------------------------------------------------------------------------

	test("RLS: a hold of coproperty A is invisible to coproperty B (list, read, and raw select)", async () => {
		const held = await assessAct(
			tctx(CO_A, ["accountant"]),
			cleanBody({ device_known: false }),
			`k-${randomUUID()}`,
		);
		const holdId = held.hold?.id ?? "";
		const ctxB = tctx(CO_B, ["presidente_consejo"]);
		const listedB = await listHolds(ctxB);
		expect(listedB.map((h) => h.id)).not.toContain(holdId);
		await expect(getHold(ctxB, holdId)).rejects.toBeInstanceOf(
			FraudNotFoundError,
		);
		const raw = await withTenantContext(ctxB, (tx) =>
			tx.select().from(fraudHold).where(eq(fraudHold.id, holdId)),
		);
		expect(raw).toEqual([]);
		const rawAssessment = await withTenantContext(ctxB, (tx) =>
			tx
				.select()
				.from(fraudAssessment)
				.where(eq(fraudAssessment.id, held.assessment.id)),
		);
		expect(rawAssessment).toEqual([]);
	});

	test("RLS: coproperty B cannot release or reject a hold of coproperty A", async () => {
		const held = await assessAct(
			tctx(CO_A, ["accountant"]),
			cleanBody({ device_known: false }),
			`k-${randomUUID()}`,
		);
		const approvalId = held.hold?.councilApprovalId ?? "";
		council.approve(approvalId);
		await expect(
			releaseHold(
				tctx(CO_B, ["presidente_consejo"]),
				held.hold?.id ?? "",
				approvalId,
			),
		).rejects.toBeInstanceOf(FraudNotFoundError);
		await expect(
			rejectHold(tctx(CO_B, ["director"]), held.hold?.id ?? "", "x"),
		).rejects.toBeInstanceOf(FraudNotFoundError);
		const still = await getHold(
			tctx(CO_A, ["accountant"]),
			held.hold?.id ?? "",
		);
		expect(still.status).toBe("open");
	});

	test("RLS: an insert that names coproperty A while the context is B is refused by the policy", async () => {
		await expect(
			withTenantContext(tctx(CO_B, ["accountant"]), (tx) =>
				tx.insert(fraudAssessment).values({
					copropertyId: CO_A,
					countryCode: "CO",
					actType: "payment.outgoing",
					subjectType: "payment_intent",
					subjectId: SUBJECT_A,
					actorUserId: randomUUID(),
					ruleOutcome: "allow",
					rules: [],
					aiStatus: "ok",
					finalDecision: "allow",
					idempotencyKey: `cross-${randomUUID()}`,
					requestHash: "a".repeat(64),
				}),
			),
		).rejects.toThrow();
	});

	test("RLS fails closed: the runtime role with no tenant set sees no M53 rows, and the unscoped owner sees none either (FORCE)", async () => {
		await assessAct(
			tctx(CO_A, ["accountant"]),
			cleanBody({ device_known: false }),
			`k-${randomUUID()}`,
		);
		const runtimeRows = await db.transaction(async (tx) => {
			await enterUserContext(tx, randomUUID());
			return tx.select().from(fraudHold);
		});
		expect(runtimeRows).toEqual([]);
		const ownerRows = await db.select().from(fraudAssessment);
		expect(ownerRows).toEqual([]);
	});

	// ---- append-only, guard and grants ----------------------------------------------------------------------------------------

	test("append-only: the owner cannot update or delete an audit event, nor update an assessment", async () => {
		const held = await assessAct(
			tctx(CO_A, ["accountant"]),
			cleanBody({ device_known: false }),
			`k-${randomUUID()}`,
		);
		await expectDbRaise(
			ownerTx(CO_A, (tx) =>
				tx
					.update(fraudAuditEvent)
					.set({ eventType: "hold.rejected" })
					.where(eq(fraudAuditEvent.assessmentId, held.assessment.id)),
			),
			/append-only/,
		);
		await expectDbRaise(
			ownerTx(CO_A, (tx) =>
				tx
					.delete(fraudAuditEvent)
					.where(eq(fraudAuditEvent.assessmentId, held.assessment.id)),
			),
			/append-only/,
		);
		await expectDbRaise(
			ownerTx(CO_A, (tx) =>
				tx
					.update(fraudAssessment)
					.set({ finalDecision: "allow" })
					.where(eq(fraudAssessment.id, held.assessment.id)),
			),
			/append-only/,
		);
	});

	test("hold guard: a hold cannot be deleted, and once decided it cannot change again", async () => {
		const held = await assessAct(
			tctx(CO_A, ["accountant"]),
			cleanBody({ device_known: false }),
			`k-${randomUUID()}`,
		);
		const hold = held.hold;
		if (!hold) throw new Error("expected a hold");
		await expectDbRaise(
			ownerTx(CO_A, (tx) =>
				tx.delete(fraudHold).where(eq(fraudHold.id, hold.id)),
			),
			/never deleted/,
		);
		await rejectHold(tctx(CO_A, ["director"]), hold.id, "motivo");
		await expectDbRaise(
			ownerTx(CO_A, (tx) =>
				tx
					.update(fraudHold)
					.set({ status: "released" })
					.where(eq(fraudHold.id, hold.id)),
			),
			/is final/,
		);
	});

	test("DB fail-closed: an allow that the AI did not answer ok is refused by the table", async () => {
		await expect(
			ownerTx(CO_A, (tx) =>
				tx.insert(fraudAssessment).values({
					copropertyId: CO_A,
					countryCode: "CO",
					actType: "payment.outgoing",
					subjectType: "payment_intent",
					subjectId: SUBJECT_A,
					actorUserId: randomUUID(),
					ruleOutcome: "allow",
					rules: [],
					aiStatus: "timeout",
					finalDecision: "allow",
					idempotencyKey: `dbcheck-${randomUUID()}`,
					requestHash: "b".repeat(64),
				}),
			),
		).rejects.toThrow();
	});

	test("grants: the runtime role can read and insert M53 tables, but never delete, and cannot update assessments or audit events", async () => {
		const check = async (table: string, privilege: string) => {
			const rows = await db.execute(
				sql`select has_table_privilege(${RLS_APP_ROLE}, ${table}, ${privilege}) as ok`,
			);
			return (rows[0] as { ok: boolean }).ok;
		};
		for (const table of [
			"fraud_assessment",
			"fraud_hold",
			"fraud_audit_event",
			"fraud_council_consumption",
		]) {
			expect(await check(table, "DELETE")).toBe(false);
			expect(await check(table, "SELECT")).toBe(true);
			expect(await check(table, "INSERT")).toBe(true);
		}
		expect(await check("fraud_assessment", "UPDATE")).toBe(false);
		expect(await check("fraud_audit_event", "UPDATE")).toBe(false);
		// Column-level grant: has_table_privilege is false, so ask for any column privilege on fraud_hold.
		const cols = await db.execute(
			sql`select has_any_column_privilege(${RLS_APP_ROLE}, 'fraud_hold', 'UPDATE') as ok`,
		);
		expect((cols[0] as { ok: boolean }).ok).toBe(true);
		expect(await check("fraud_hold", "UPDATE")).toBe(false);
	});

	test("the runtime role cannot delete an audit event through the tenant context", async () => {
		const held = await assessAct(
			tctx(CO_A, ["accountant"]),
			cleanBody(),
			`k-${randomUUID()}`,
		);
		await expect(
			withTenantContext(tctx(CO_A, ["accountant"]), (tx) =>
				tx
					.delete(fraudAuditEvent)
					.where(eq(fraudAuditEvent.assessmentId, held.assessment.id)),
			),
		).rejects.toThrow();
	});

	test("every M53 table has FORCE row level security and a tenant policy", async () => {
		const rows = await db.execute(sql`
      select c.relname as name, c.relforcerowsecurity as forced, c.relrowsecurity as enabled,
             (select count(*) from pg_policy p where p.polrelid = c.oid) as policies
        from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relname in ('fraud_assessment', 'fraud_hold', 'fraud_audit_event', 'fraud_council_consumption')`);
		expect(rows).toHaveLength(4);
		for (const row of rows as {
			name: string;
			forced: boolean;
			enabled: boolean;
			policies: number | string;
		}[]) {
			expect(row.forced).toBe(true);
			expect(row.enabled).toBe(true);
			expect(Number(row.policies)).toBeGreaterThanOrEqual(1);
		}
	});
});

/** Fake AI that answers after `ms` ms, to make concurrent evaluations overlap inside the quota transaction. */
const slowOkAi = (ms: number): DecisionSupportPort => ({
	async runDecisionSupport() {
		await new Promise((resolve) => setTimeout(resolve, ms));
		return {
			status: "ok",
			output: {
				score: 0.1,
				severity: "low",
				reasons: [{ code: "no_signal", summary: "Sin señales adicionales." }],
			},
		};
	},
});

/** Fake AI that is always unavailable: a failed call must not consume the budget (refund). */
const failingAi = (): DecisionSupportPort => ({
	async runDecisionSupport() {
		return { status: "ai_unavailable", reason: "test_provider_down" };
	},
});

describe.skipIf(!DB_TESTS)(
	"M53 AI quota: atomic reservation, refund and attempt limit",
	() => {
		/** A coproperty of its own, so budgets count only this test's assessments. */
		async function freshCoproperty(): Promise<string> {
			const id = randomUUID();
			await ownerInsertCoproperties([
				{
					id,
					managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
					displayName: `Conjunto quota ${id.slice(0, 8)}`,
					countryCode: "CO",
				},
			]);
			return id;
		}

		afterAll(() => {
			resetFraudDeps();
		});

		test("concurrent evaluations never overshoot the coproperty budget: exactly one AI call of budget 1", async () => {
			const coproperty = await freshCoproperty();
			setFraudDeps({
				now: () => FIXED_NOW,
				ai: slowOkAi(60),
				council: fakeCouncil().port,
				aiTimeoutMs: 1000,
				aiDailyBudget: 1,
				aiActorDailyBudget: 1000,
				aiActorAttemptLimit: 1000,
			});
			const results = await Promise.all(
				Array.from({ length: 5 }, () =>
					assessAct(tctx(coproperty), cleanBody(), `k-${randomUUID()}`),
				),
			);
			const statuses = results.map((r) => r.ai.status).sort();
			expect(statuses.filter((s) => s === "ok")).toHaveLength(1);
			expect(statuses.filter((s) => s === "ai_quota_exceeded")).toHaveLength(4);
		});

		test("a failed AI call is refunded: it does not consume the coproperty budget", async () => {
			const coproperty = await freshCoproperty();
			setFraudDeps({
				now: () => FIXED_NOW,
				ai: failingAi(),
				council: fakeCouncil().port,
				aiTimeoutMs: 1000,
				aiDailyBudget: 1,
				aiActorDailyBudget: 1000,
				aiActorAttemptLimit: 1000,
			});
			const first = await assessAct(
				tctx(coproperty),
				cleanBody(),
				`k-${randomUUID()}`,
			);
			const second = await assessAct(
				tctx(coproperty),
				cleanBody(),
				`k-${randomUUID()}`,
			);
			expect(first.ai.status).toBe("ai_unavailable");
			expect(second.ai.status).toBe("ai_unavailable");
		});

		test("the attempt limit counts failed calls per actor in the window and stops further calls", async () => {
			const coproperty = await freshCoproperty();
			const actor = randomUUID();
			setFraudDeps({
				now: () => FIXED_NOW,
				ai: failingAi(),
				council: fakeCouncil().port,
				aiTimeoutMs: 1000,
				aiDailyBudget: 1000,
				aiActorDailyBudget: 1000,
				aiActorAttemptLimit: 2,
			});
			const a = await assessAct(
				tctx(coproperty, ["accountant"], actor),
				cleanBody(),
				`k-${randomUUID()}`,
			);
			const b = await assessAct(
				tctx(coproperty, ["accountant"], actor),
				cleanBody(),
				`k-${randomUUID()}`,
			);
			const c = await assessAct(
				tctx(coproperty, ["accountant"], actor),
				cleanBody(),
				`k-${randomUUID()}`,
			);
			expect([a.ai.status, b.ai.status]).toEqual([
				"ai_unavailable",
				"ai_unavailable",
			]);
			expect(c.ai.status).toBe("ai_quota_exceeded");
		});
	},
);
