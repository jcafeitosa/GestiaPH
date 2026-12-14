// M53 core service: assess an act before it takes effect, hold it when the rules or the AI say so, and release or reject a
// hold. Every database access runs under the tenant context (RLS by coproperty_id). Ports are injected; the defaults are
// fail-closed (no AI provider, no council adapter).
import { createHash } from "node:crypto";
import type { FraudAssessmentBody } from "@gestiaph/contracts/fraud";
import { and, count, desc, eq, gte, sql } from "drizzle-orm";
import { isUniqueViolation } from "../../db/pg-errors.ts";
import {
	fraudAssessment,
	fraudAuditEvent,
	fraudCouncilConsumption,
	fraudHold,
} from "../../db/schema.ts";
import { type DbTx, withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import {
	type AiOutcome,
	callDecisionSupport,
	type DecisionSupportPort,
	unwiredDecisionSupport,
} from "./ai-port.ts";
import { appendEvents, currentStreamVersion } from "../../events/event-store.ts";
import type { CouncilApprovalPort } from "./council-port.ts";
import { m36CouncilAdapter } from "./council-adapter.ts";
import { decide } from "./decision.ts";
import {
	bogotaDayStart,
	evaluateRules,
	FRAUD_RULE_CONFIG,
	factsFromBody,
	featuresFor,
	type RuleEvaluation,
	type RuleResult,
} from "./rules.ts";
import { copropertyCountryCode } from "../../tenant/country.ts";

/** Jurisdiction of this slice (M53 §Jurisdição). Rules for other countries come from country packs, not from this constant. */

/** [INFERÊNCIA] Deadline for the AI answer. Past it the act is held (fail-closed). */
export const DEFAULT_AI_TIMEOUT_MS = 1500;
/** [INFERÊNCIA] Per-tenant budget of AI calls per Bogota day. Past it the act is held with ai_quota_exceeded. */
export const DEFAULT_AI_DAILY_BUDGET = 500;
/** Per-actor daily AI calls, so one evaluator cannot exhaust the coproperty budget (critic finding E). */
export const DEFAULT_AI_ACTOR_DAILY_BUDGET = 100;
/** Attempts per actor in a rolling window, failures included: a degraded provider cannot be called without limit. */
export const DEFAULT_AI_ACTOR_ATTEMPT_LIMIT = 60;
export const AI_ACTOR_ATTEMPT_WINDOW_MINUTES = 60;

export type FraudDeps = {
	ai: DecisionSupportPort;
	council: CouncilApprovalPort;
	now: () => Date;
	aiTimeoutMs: number;
	aiDailyBudget: number;
	aiActorDailyBudget?: number;
	aiActorAttemptLimit?: number;
};

const defaultDeps: FraudDeps = {
	ai: unwiredDecisionSupport,
	// #545: the real M36 adapter opens the council vote and notifies the members in this transaction.
	// Tests or environments without a council pass unwiredCouncilApproval through setFraudDeps.
	council: m36CouncilAdapter,
	now: () => new Date(),
	aiTimeoutMs: DEFAULT_AI_TIMEOUT_MS,
	aiDailyBudget: DEFAULT_AI_DAILY_BUDGET,
};

let deps: FraudDeps = { ...defaultDeps };

/** Replaces some ports or settings. Tests use it with fakes and a fake clock; resetFraudDeps restores the defaults. */
export function setFraudDeps(overrides: Partial<FraudDeps>): void {
	deps = { ...deps, ...overrides };
}

export function resetFraudDeps(): void {
	deps = { ...defaultDeps };
}

export class FraudNotFoundError extends Error {}
export class FraudHoldNotOpenError extends Error {}
export class FraudDualApprovalError extends Error {}
export class FraudCouncilMismatchError extends Error {}
export class FraudCouncilNotApprovedError extends Error {}
export class FraudIdempotencyConflictError extends Error {}
/** The council approval already released a hold (fraud_council_consumption unique key). Mapped to the same 409 as a closed hold. */
export class FraudCouncilAlreadyConsumedError extends Error {}

export type HoldRow = typeof fraudHold.$inferSelect;
export type AssessmentRow = typeof fraudAssessment.$inferSelect;

export type AssessResult = {
	assessment: AssessmentRow;
	hold: HoldRow | null;
	rules: RuleResult[];
	ai: AiOutcome;
	replayed: boolean;
};

// ---- helpers -----------------------------------------------------------------------------------------------------------

/** JSON with sorted keys, so the same body always hashes the same way (idempotency). */
function stableJson(value: unknown): string {
	if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
	if (value && typeof value === "object") {
		const entries = Object.entries(value as Record<string, unknown>)
			.filter(([, v]) => v !== undefined)
			.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
		return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableJson(v)}`).join(",")}}`;
	}
	return JSON.stringify(value);
}

export function requestHashOf(body: FraudAssessmentBody): string {
	return createHash("sha256").update(stableJson(body)).digest("hex");
}

async function audit(
	tx: DbTx,
	ctx: TenantContext,
	now: Date,
	entry: {
		type:
			| "assessment.recorded"
			| "hold.applied"
			| "council.requested"
			| "council.unavailable"
			| "hold.released"
			| "hold.rejected";
		assessmentId?: string | null;
		holdId?: string | null;
		payload: Record<string, unknown>;
	},
): Promise<void> {
	await tx.insert(fraudAuditEvent).values({
		copropertyId: ctx.copropertyId,
		countryCode: await copropertyCountryCode(tx, ctx.copropertyId),
		assessmentId: entry.assessmentId ?? null,
		holdId: entry.holdId ?? null,
		eventType: entry.type,
		actorUserId: ctx.userId,
		payload: entry.payload,
		createdAt: now,
	});
}

async function findAssessmentByKey(
	ctx: TenantContext,
	key: string,
): Promise<AssessmentRow | null> {
	return withTenantContext(ctx, async (tx) => {
		const [row] = await tx
			.select()
			.from(fraudAssessment)
			.where(
				and(
					eq(fraudAssessment.copropertyId, ctx.copropertyId),
					eq(fraudAssessment.idempotencyKey, key),
				),
			)
			.limit(1);
		return row ?? null;
	});
}

async function holdOfAssessment(
	tx: DbTx,
	assessmentId: string,
	copropertyId: string,
): Promise<HoldRow | null> {
	const [hold] = await tx
		.select()
		.from(fraudHold)
		.where(
			and(
				eq(fraudHold.assessmentId, assessmentId),
				eq(fraudHold.copropertyId, copropertyId),
			),
		)
		.limit(1);
	return hold ?? null;
}

// ---- assess ------------------------------------------------------------------------------------------------------------

/**
 * Evaluates one act before it takes effect. Same Idempotency-Key and same body: the stored result, no second AI call.
 * Same key with a different body: FraudIdempotencyConflictError. A new key: rules, then AI, then the decision, all persisted.
 */
export async function assessAct(
	ctx: TenantContext,
	body: FraudAssessmentBody,
	idempotencyKey: string,
): Promise<AssessResult> {
	const requestHash = requestHashOf(body);
	const previous = await findAssessmentByKey(ctx, idempotencyKey);
	if (previous) return replay(ctx, previous, requestHash);

	const now = deps.now();
	const sinceWindow = new Date(
		now.getTime() - FRAUD_RULE_CONFIG.velocity.windowMinutes * 60_000,
	);
	const dayStart = bogotaDayStart(now);
	const actorBudgetLimit =
		deps.aiActorDailyBudget ?? DEFAULT_AI_ACTOR_DAILY_BUDGET;
	const actorAttemptLimit =
		deps.aiActorAttemptLimit ?? DEFAULT_AI_ACTOR_ATTEMPT_LIMIT;
	const attemptsSince = new Date(
		now.getTime() - AI_ACTOR_ATTEMPT_WINDOW_MINUTES * 60_000,
	);

	try {
		return await withTenantContext(ctx, async (tx) => {
			// One transaction holds the quota check, the AI call and the insert. The advisory lock (per coproperty) makes
			// concurrent evaluations queue here, so the budget cannot be overshot between the read and the AI call (critic
			// finding E, TOCTOU). The lock ends at commit or rollback.
			await tx.execute(
				sql`select pg_advisory_xact_lock(hashtextextended(${`fraud-ai:${ctx.copropertyId}`}, 0))`,
			);

			const [velocity] = await tx
				.select({ n: count() })
				.from(fraudAssessment)
				.where(
					and(
						eq(fraudAssessment.copropertyId, ctx.copropertyId),
						eq(fraudAssessment.actorUserId, ctx.userId),
						eq(fraudAssessment.actType, body.act_type),
						gte(fraudAssessment.createdAt, sinceWindow),
					),
				);
			let minutesSincePayeeChange: number | null = null;
			if (body.payee_id) {
				const [last] = await tx
					.select({ at: sql<Date | null>`max(${fraudAssessment.createdAt})` })
					.from(fraudAssessment)
					.where(
						and(
							eq(fraudAssessment.copropertyId, ctx.copropertyId),
							eq(fraudAssessment.actType, "vendor.bank_changed"),
							eq(fraudAssessment.payeeId, body.payee_id),
						),
					);
				if (last?.at)
					minutesSincePayeeChange = Math.floor(
						(now.getTime() - new Date(last.at).getTime()) / 60_000,
					);
			}
			// Only completed AI calls count against the budgets. A failed call (timeout, unavailable, invalid output) is
			// refunded: it does not consume budget, so a degraded provider cannot lock the coproperty out of AI.
			const [budget] = await tx
				.select({ n: count() })
				.from(fraudAssessment)
				.where(
					and(
						eq(fraudAssessment.copropertyId, ctx.copropertyId),
						gte(fraudAssessment.createdAt, dayStart),
						sql`${fraudAssessment.aiStatus} = 'ok'`,
					),
				);
			const [actorBudget] = await tx
				.select({ n: count() })
				.from(fraudAssessment)
				.where(
					and(
						eq(fraudAssessment.copropertyId, ctx.copropertyId),
						eq(fraudAssessment.actorUserId, ctx.userId),
						gte(fraudAssessment.createdAt, dayStart),
						sql`${fraudAssessment.aiStatus} = 'ok'`,
					),
				);

			const [attempts] = await tx
				.select({ n: count() })
				.from(fraudAssessment)
				.where(
					and(
						eq(fraudAssessment.copropertyId, ctx.copropertyId),
						eq(fraudAssessment.actorUserId, ctx.userId),
						gte(fraudAssessment.createdAt, attemptsSince),
						sql`${fraudAssessment.aiStatus} <> 'ai_quota_exceeded'`,
					),
				);

			const facts = factsFromBody(body, {
				actorRoles: ctx.roles,
				priorActsInWindow: velocity?.n ?? 0,
				minutesSincePayeeChange,
				occurredAt: now,
			});
			const rules: RuleEvaluation = evaluateRules(facts);

			const quotaExceeded =
				(budget?.n ?? 0) >= deps.aiDailyBudget ||
				(actorBudget?.n ?? 0) >= actorBudgetLimit ||
				(attempts?.n ?? 0) >= actorAttemptLimit;
			const ai: AiOutcome = quotaExceeded
				? { status: "ai_quota_exceeded" }
				: await callDecisionSupport(
						deps.ai,
						{
							userId: ctx.userId,
							copropertyId: ctx.copropertyId,
							managementCompanyId: ctx.managementCompanyId,
						},
						{
							purpose: "fraud_risk_assessment",
							subjectId: body.subject_id,
							features: featuresFor(facts, rules),
							timeoutMs: deps.aiTimeoutMs,
						},
					);

			const decision = decide(rules, ai);

			const [assessment] = await tx
				.insert(fraudAssessment)
				.values({
					copropertyId: ctx.copropertyId,
					countryCode: await copropertyCountryCode(tx, ctx.copropertyId),
					actType: body.act_type,
					subjectType: body.subject_type,
					subjectId: body.subject_id,
					payeeId: body.payee_id ?? null,
					amountMinor: body.amount_minor ?? null,
					actorUserId: ctx.userId,
					ruleOutcome: rules.outcome,
					rules: rules.rules,
					aiStatus: ai.status,
					aiOutcome: ai.status === "ok" ? ai.output : null,
					aiReason: ai.status === "ai_unavailable" ? ai.reason : null,
					finalDecision: decision.finalDecision,
					idempotencyKey,
					requestHash,
					createdAt: now,
				})
				.returning();
			if (!assessment)
				throw new Error("fraud_assessment insert returned no row");
			await audit(tx, ctx, now, {
				type: "assessment.recorded",
				assessmentId: assessment.id,
				payload: {
					act_type: body.act_type,
					rule_outcome: rules.outcome,
					rule_codes: rules.holdCodes,
					ai_status: ai.status,
					final_decision: decision.finalDecision,
				},
			});

			if (decision.finalDecision === "allow") {
				return {
					assessment,
					hold: null,
					rules: rules.rules,
					ai,
					replayed: false,
				};
			}

			const [hold] = await tx
				.insert(fraudHold)
				.values({
					copropertyId: ctx.copropertyId,
					countryCode: await copropertyCountryCode(tx, ctx.copropertyId),
					assessmentId: assessment.id,
					status: "open",
					createdAt: now,
				})
				.returning();
			if (!hold) throw new Error("fraud_hold insert returned no row");
			await audit(tx, ctx, now, {
				type: "hold.applied",
				assessmentId: assessment.id,
				holdId: hold.id,
				payload: { hold_reasons: decision.holdReasons },
			});

			// RN-12 / US-6: the hold opens a fraud alert event so consumers (M36 council vote, notifications)
			// learn about it through the outbox, same transaction as the hold row.
			const alertStreamId = `fraud:alert:${hold.id}`;
			await appendEvents(tx, {
				copropertyId: ctx.copropertyId,
				countryCode: await copropertyCountryCode(tx, ctx.copropertyId),
				streamId: alertStreamId,
				expectedVersion: await currentStreamVersion(tx, ctx.copropertyId, alertStreamId),
				events: [
					{
						type: "fraud.alert.opened.v1",
						payload: {
							assessment_id: assessment.id,
							hold_id: hold.id,
							act_type: body.act_type,
							subject_type: body.subject_type,
							subject_id: body.subject_id,
							hold_reasons: decision.holdReasons,
						},
						actorUserId: ctx.userId,
					},
				],
			});

			// The vote is opened inside a savepoint: a failing council adapter cannot abort the assessment; the hold stays open.
			let councilApprovalId: string | null = null;
			try {
				const opened = await tx.transaction(async (sub) => {
					const vote = await deps.council.openVote(sub, {
						copropertyId: ctx.copropertyId,
						managementCompanyId: ctx.managementCompanyId,
						actorUserId: ctx.userId,
						subjectType: "fraud_hold",
						subjectId: hold.id,
						policy: "BOARD_MAJORITY",
						moduleRef: "M53",
						amountMinor: body.amount_minor ?? null,
					});
					if (vote) {
						await sub
							.update(fraudHold)
							.set({ councilApprovalId: vote.approvalId })
							.where(eq(fraudHold.id, hold.id));
					}
					return vote;
				});
				councilApprovalId = opened?.approvalId ?? null;
			} catch {
				councilApprovalId = null;
			}
			await audit(tx, ctx, now, {
				type: councilApprovalId ? "council.requested" : "council.unavailable",
				assessmentId: assessment.id,
				holdId: hold.id,
				payload: councilApprovalId
					? { approval_id: councilApprovalId }
					: { reason: "no_council_vote_opened" },
			});
			const stored = councilApprovalId ? { ...hold, councilApprovalId } : hold;
			return {
				assessment,
				hold: stored,
				rules: rules.rules,
				ai,
				replayed: false,
			};
		});
	} catch (err) {
		if (isUniqueViolation(err)) {
			const raced = await findAssessmentByKey(ctx, idempotencyKey);
			if (raced) return replay(ctx, raced, requestHash);
		}
		throw err;
	}
}

async function replay(
	ctx: TenantContext,
	assessment: AssessmentRow,
	requestHash: string,
): Promise<AssessResult> {
	if (assessment.requestHash !== requestHash)
		throw new FraudIdempotencyConflictError();
	// The replay is bound to the actor who made the first request: another evaluator with the same key gets a conflict, not the result.
	if (assessment.actorUserId !== ctx.userId)
		throw new FraudIdempotencyConflictError();
	const hold = await withTenantContext(ctx, (tx) =>
		holdOfAssessment(tx, assessment.id, ctx.copropertyId),
	);
	const storedAi = assessment.aiStatus as AiOutcome["status"];
	const ai: AiOutcome =
		storedAi === "ok"
			? {
					status: "ok",
					output: assessment.aiOutcome as Extract<
						AiOutcome,
						{ status: "ok" }
					>["output"],
				}
			: storedAi === "ai_unavailable"
				? { status: "ai_unavailable", reason: assessment.aiReason ?? "unknown" }
				: ({ status: storedAi } as AiOutcome);
	return {
		assessment,
		hold,
		rules: assessment.rules as RuleResult[],
		ai,
		replayed: true,
	};
}

// ---- holds -------------------------------------------------------------------------------------------------------------

export async function listHolds(
	ctx: TenantContext,
	status?: HoldRow["status"],
): Promise<HoldRow[]> {
	return withTenantContext(ctx, (tx) =>
		tx
			.select()
			.from(fraudHold)
			.where(
				status
					? and(
							eq(fraudHold.copropertyId, ctx.copropertyId),
							eq(fraudHold.status, status),
						)
					: eq(fraudHold.copropertyId, ctx.copropertyId),
			)
			.orderBy(desc(fraudHold.createdAt))
			.limit(100),
	);
}

/** Hold joined with its assessment: the read model of the consejo console (M53 holds UI, frente C). */
export type HoldDetail = { hold: HoldRow; assessment: AssessmentRow };

export async function listHoldDetails(
	ctx: TenantContext,
	status?: HoldRow["status"],
): Promise<HoldDetail[]> {
	return withTenantContext(ctx, (tx) =>
		tx
			.select({ hold: fraudHold, assessment: fraudAssessment })
			.from(fraudHold)
			.innerJoin(
				fraudAssessment,
				and(
					eq(fraudAssessment.id, fraudHold.assessmentId),
					eq(fraudAssessment.copropertyId, fraudHold.copropertyId),
				),
			)
			.where(
				status
					? and(
							eq(fraudHold.copropertyId, ctx.copropertyId),
							eq(fraudHold.status, status),
						)
					: eq(fraudHold.copropertyId, ctx.copropertyId),
			)
			.orderBy(desc(fraudHold.createdAt))
			.limit(100),
	);
}

export async function getHoldDetail(
	ctx: TenantContext,
	holdId: string,
): Promise<HoldDetail> {
	return withTenantContext(ctx, async (tx) => {
		const [row] = await tx
			.select({ hold: fraudHold, assessment: fraudAssessment })
			.from(fraudHold)
			.innerJoin(
				fraudAssessment,
				and(
					eq(fraudAssessment.id, fraudHold.assessmentId),
					eq(fraudAssessment.copropertyId, fraudHold.copropertyId),
				),
			)
			.where(
				and(
					eq(fraudHold.id, holdId),
					eq(fraudHold.copropertyId, ctx.copropertyId),
				),
			)
			.limit(1);
		if (!row) throw new FraudNotFoundError("hold");
		return row;
	});
}

export async function getHold(
	ctx: TenantContext,
	holdId: string,
): Promise<HoldRow> {
	return withTenantContext(ctx, async (tx) => {
		const [hold] = await tx
			.select()
			.from(fraudHold)
			.where(
				and(
					eq(fraudHold.id, holdId),
					eq(fraudHold.copropertyId, ctx.copropertyId),
				),
			)
			.limit(1);
		if (!hold) throw new FraudNotFoundError("hold");
		return hold;
	});
}

/**
 * Releases a held act. Only after its council vote is approved, for the subject this hold names (subject_type fraud_hold,
 * subject_id = hold id), and only by someone other than the proposer (RN-12). The status moves from open once; a second
 * release finds no open hold. The AI has no path to this function.
 */
export async function releaseHold(
	ctx: TenantContext,
	holdId: string,
	councilApprovalId: string,
): Promise<HoldRow> {
	const now = deps.now();
	return withTenantContext(ctx, async (tx) => {
		const [hold] = await tx
			.select()
			.from(fraudHold)
			.where(
				and(
					eq(fraudHold.id, holdId),
					eq(fraudHold.copropertyId, ctx.copropertyId),
				),
			)
			.limit(1);
		if (!hold) throw new FraudNotFoundError("hold");
		if (hold.status !== "open") throw new FraudHoldNotOpenError();

		const [assessment] = await tx
			.select({ actorUserId: fraudAssessment.actorUserId })
			.from(fraudAssessment)
			.where(
				and(
					eq(fraudAssessment.id, hold.assessmentId),
					eq(fraudAssessment.copropertyId, ctx.copropertyId),
				),
			)
			.limit(1);
		if (assessment?.actorUserId === ctx.userId)
			throw new FraudDualApprovalError();

		if (hold.councilApprovalId !== councilApprovalId)
			throw new FraudCouncilMismatchError();
		const vote = await deps.council.readVote(tx, councilApprovalId, ctx.copropertyId);
		if (
			vote?.status !== "approved" ||
			vote.subjectType !== "fraud_hold" ||
			vote.subjectId !== holdId
		) {
			throw new FraudCouncilNotApprovedError();
		}

		// Consumption and the status change are one unit. The consumption row is inserted first, in this transaction; its own
		// unique key (coproperty, approval) refuses a second release of the same approval even if the hold index were absent.
		// If the status update below matches no row, the throw rolls the consumption back, so the approval stays unconsumed.
		await consumeCouncilApproval(tx, ctx, now, councilApprovalId, holdId);

		// RN-12 / T-11: the council decision on this hold is published so M36 (and notifiers) see the outcome.
		const decisionStreamId = `fraud:alert:${holdId}`;
		await appendEvents(tx, {
			copropertyId: ctx.copropertyId,
			countryCode: await copropertyCountryCode(tx, ctx.copropertyId),
			streamId: decisionStreamId,
			expectedVersion: await currentStreamVersion(tx, ctx.copropertyId, decisionStreamId),
			events: [
				{
					type: "governance.approval.completed.v1",
					payload: {
						approval_id: councilApprovalId,
						status: "approved",
						subject_type: "fraud_hold",
						subject_id: holdId,
					},
					actorUserId: ctx.userId,
				},
			],
		});

		const updated = await tx
			.update(fraudHold)
			.set({ status: "released", decidedByUserId: ctx.userId, decidedAt: now })
			.where(
				and(
					eq(fraudHold.id, holdId),
					eq(fraudHold.copropertyId, ctx.copropertyId),
					eq(fraudHold.status, "open"),
				),
			)
			.returning();
		const released = updated[0];
		if (!released) throw new FraudHoldNotOpenError();
		await audit(tx, ctx, now, {
			type: "hold.released",
			assessmentId: hold.assessmentId,
			holdId,
			payload: { council_approval_id: councilApprovalId },
		});
		return released;
	});
}

/** Records the single consumption of a council approval. Runs inside the release transaction (the caller's tx). */
async function consumeCouncilApproval(
	tx: DbTx,
	ctx: TenantContext,
	now: Date,
	councilApprovalId: string,
	holdId: string,
): Promise<void> {
	try {
		await tx.insert(fraudCouncilConsumption).values({
			copropertyId: ctx.copropertyId,
			countryCode: await copropertyCountryCode(tx, ctx.copropertyId),
			councilApprovalId,
			holdId,
			consumedByUserId: ctx.userId,
			consumedAt: now,
		});
	} catch (err) {
		if (isUniqueViolation(err)) throw new FraudCouncilAlreadyConsumedError();
		throw err;
	}
}

/** Rejects a held act: it does not happen. Only an open hold can be rejected, once. */
export async function rejectHold(
	ctx: TenantContext,
	holdId: string,
	reason: string,
): Promise<HoldRow> {
	const now = deps.now();
	return withTenantContext(ctx, async (tx) => {
		const [hold] = await tx
			.select()
			.from(fraudHold)
			.where(
				and(
					eq(fraudHold.id, holdId),
					eq(fraudHold.copropertyId, ctx.copropertyId),
				),
			)
			.limit(1);
		if (!hold) throw new FraudNotFoundError("hold");
		if (hold.status !== "open") throw new FraudHoldNotOpenError();
		const updated = await tx
			.update(fraudHold)
			.set({
				status: "rejected",
				decidedByUserId: ctx.userId,
				decidedAt: now,
				decisionReason: reason,
			})
			.where(
				and(
					eq(fraudHold.id, holdId),
					eq(fraudHold.copropertyId, ctx.copropertyId),
					eq(fraudHold.status, "open"),
				),
			)
			.returning();
		const rejected = updated[0];
		if (!rejected) throw new FraudHoldNotOpenError();
		await audit(tx, ctx, now, {
			type: "hold.rejected",
			assessmentId: hold.assessmentId,
			holdId,
			payload: { reason_length: reason.length },
		});
		return rejected;
	});
}
