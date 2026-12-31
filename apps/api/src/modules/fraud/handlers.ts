// M53 HTTP layer (docs/specs/modulos/M53-anti-fraude.md §6). Authenticate, check the role policy, validate the body, call the
// service and map its errors to the error catalog. Business rules live in rules.ts and decision.ts; persistence in service.ts.
import {
	fraudAiSchema,
	type FraudAssessmentResponse,
	type FraudHold,
	fraudRuleSchema,
	fraudAssessmentBodySchema,
	fraudHoldRejectBodySchema,
	fraudHoldReleaseBodySchema,
	fraudHoldsQuerySchema,
} from "@gestiaph/contracts/fraud";
import { errorResponse } from "../../tenant/errors.ts";
import { requireTenantContext } from "../../tenant/guard.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { type FraudRoute, roleAllowed } from "./policy.ts";
import {
	type AssessResult,
	assessAct,
	FraudCouncilAlreadyConsumedError,
	FraudCouncilMismatchError,
	FraudCouncilNotApprovedError,
	FraudDualApprovalError,
	FraudHoldNotOpenError,
	FraudAssessmentInProgressError,
	FraudAssessmentLeaseLostError,
	FraudIdempotencyConflictError,
	FraudNotFoundError,
	type AssessmentRow,
	getHoldDetail,
	type HoldDetail,
	type HoldRow,
	listHoldDetails,
	rejectHold,
	releaseHold,
} from "./service.ts";

const IDEMPOTENCY_MIN = 8;
const IDEMPOTENCY_MAX = 128;
const UUID_RE =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function context(
	request: Request,
	route: FraudRoute,
): Promise<TenantContext | Response> {
	const ctx = await requireTenantContext(request);
	if (ctx instanceof Response) return ctx;
	if (!roleAllowed(route, ctx.roles)) return errorResponse("forbiddenRole");
	return ctx;
}

async function readJson(request: Request): Promise<unknown> {
	return request.json().catch(() => undefined);
}

function iso(value: Date | string | null): string | null {
	if (value === null) return null;
	return new Date(value).toISOString();
}

function assessmentSummary(assessment: AssessmentRow): FraudHold["assessment"] {
	const rules = fraudRuleSchema.array().safeParse(assessment.rules);
	const ai =
		assessment.aiStatus === "ok"
			? fraudAiSchema.safeParse({
					status: "ok",
					...(assessment.aiOutcome as Record<string, unknown> | null),
				})
			: fraudAiSchema.safeParse({
					status: assessment.aiStatus,
					score: null,
					severity: null,
					reasons: [],
				});
	return {
		act_type: assessment.actType as FraudHold["assessment"]["act_type"],
		subject_type:
			assessment.subjectType as FraudHold["assessment"]["subject_type"],
		subject_id: assessment.subjectId,
		amount_minor: assessment.amountMinor ?? null,
		rule_outcome:
			assessment.ruleOutcome as FraudHold["assessment"]["rule_outcome"],
		rules: rules.success ? rules.data : [],
		ai: ai.success
			? ai.data
			: { status: "ai_unavailable", score: null, severity: null, reasons: [] },
	};
}

export function holdView(hold: HoldRow, assessment: AssessmentRow): FraudHold {
	return {
		id: hold.id,
		assessment_id: hold.assessmentId,
		assessment: assessmentSummary(assessment),
		status: hold.status as FraudHold["status"],
		council_approval_id: hold.councilApprovalId ?? null,
		decided_at: iso(hold.decidedAt),
		decision_reason: hold.decisionReason ?? null,
		created_at: iso(hold.createdAt) ?? new Date(0).toISOString(),
	};
}

export function assessmentView(result: AssessResult): FraudAssessmentResponse {
	const { assessment, ai } = result;
	return {
		id: assessment.id,
		act_type: assessment.actType as FraudAssessmentResponse["act_type"],
		subject_type:
			assessment.subjectType as FraudAssessmentResponse["subject_type"],
		subject_id: assessment.subjectId,
		final_decision:
			assessment.finalDecision as FraudAssessmentResponse["final_decision"],
		rule_outcome:
			assessment.ruleOutcome as FraudAssessmentResponse["rule_outcome"],
		rules: result.rules.map((r) => ({
			code: r.code,
			outcome: r.outcome,
			summary: r.summary,
		})),
		ai:
			ai.status === "ok"
				? {
						status: "ok",
						score: ai.output.score,
						severity: ai.output.severity,
						reasons: ai.output.reasons,
					}
				: { status: ai.status, score: null, severity: null, reasons: [] },
		hold: result.hold ? holdView(result.hold, assessment) : null,
		replayed: result.replayed,
		created_at: iso(assessment.createdAt) ?? new Date(0).toISOString(),
	};
}

/** Maps a service error to its catalog entry. Unknown errors propagate, so the request transaction rolls back. */
function mapError(err: unknown): Response {
	if (err instanceof FraudNotFoundError)
		return errorResponse("fraudHoldNotFound");
	if (
		err instanceof FraudHoldNotOpenError ||
		err instanceof FraudCouncilAlreadyConsumedError
	)
		return errorResponse("fraudHoldNotOpen");
	if (err instanceof FraudDualApprovalError)
		return errorResponse("dualApprovalRequired");
	if (err instanceof FraudCouncilMismatchError)
		return errorResponse("councilApprovalMismatch");
	if (err instanceof FraudCouncilNotApprovedError)
		return errorResponse("councilApprovalNotApproved");
	if (err instanceof FraudIdempotencyConflictError)
		return errorResponse("idempotencyConflict");
	// An evaluation for the same key is in flight, or its lease ran out before write-back. Same 409 as a key conflict: retry later.
	if (
		err instanceof FraudAssessmentInProgressError ||
		err instanceof FraudAssessmentLeaseLostError
	)
		return errorResponse("idempotencyConflict");
	throw err;
}

// ---- routes ----------------------------------------------------------------------------------------------------------------

/**
 * POST /v1/fraud/assessments. Evaluates one act before it takes effect. The caller keeps the act pending while it waits for
 * the answer: final_decision "allow" means the act may proceed, "hold" means it waits for the council.
 */
export async function handleEvaluateAct(request: Request): Promise<Response> {
	const ctx = await context(request, "evaluate");
	if (ctx instanceof Response) return ctx;

	const raw = request.headers.get("idempotency-key")?.trim() ?? "";
	if (raw.length < IDEMPOTENCY_MIN || raw.length > IDEMPOTENCY_MAX)
		return errorResponse("fraudIdempotencyKeyRequired");

	const parsed = fraudAssessmentBodySchema.safeParse(await readJson(request));
	if (!parsed.success)
		return errorResponse("validationFailed", {
			field: parsed.error.issues[0]?.path.join(".") || "body",
		});

	try {
		const result = await assessAct(ctx, parsed.data, raw);
		return Response.json(assessmentView(result), { status: 201 });
	} catch (err) {
		return mapError(err);
	}
}

/** GET /v1/fraud/holds?status=open. The holds of the caller's coproperty, newest first. */
export async function handleListHolds(request: Request): Promise<Response> {
	const ctx = await context(request, "read_holds");
	if (ctx instanceof Response) return ctx;

	const url = new URL(request.url);
	const query = fraudHoldsQuerySchema.safeParse({
		status: url.searchParams.get("status") ?? undefined,
	});
	if (!query.success)
		return errorResponse("validationFailed", { field: "status" });

	const rows: HoldDetail[] = await listHoldDetails(ctx, query.data.status);
	return Response.json({
		items: rows.map((row) => holdView(row.hold, row.assessment)),
	});
}

export async function handleGetHold(
	request: Request,
	id: string,
): Promise<Response> {
	const ctx = await context(request, "read_holds");
	if (ctx instanceof Response) return ctx;
	if (!UUID_RE.test(id)) return errorResponse("fraudHoldNotFound");
	try {
				const row = await getHoldDetail(ctx, id);
		return Response.json(holdView(row.hold, row.assessment));
	} catch (err) {
		return mapError(err);
	}
}

/**
 * POST /v1/fraud/holds/:id/release. Human only. The body names the council approval M36 issued for this hold; the release
 * happens only when that vote is approved and the caller is not the proposer. A second release is refused (single consumption).
 */
export async function handleReleaseHold(
	request: Request,
	id: string,
): Promise<Response> {
	const ctx = await context(request, "release");
	if (ctx instanceof Response) return ctx;
	if (!UUID_RE.test(id)) return errorResponse("fraudHoldNotFound");

	const parsed = fraudHoldReleaseBodySchema.safeParse(await readJson(request));
	if (!parsed.success)
		return errorResponse("validationFailed", { field: "council_approval_id" });

	try {
		await releaseHold(ctx, id, parsed.data.council_approval_id);
		const row = await getHoldDetail(ctx, id);
		return Response.json(holdView(row.hold, row.assessment));
	} catch (err) {
		return mapError(err);
	}
}

/** POST /v1/fraud/holds/:id/reject. Human only. The held act does not happen. */
export async function handleRejectHold(
	request: Request,
	id: string,
): Promise<Response> {
	const ctx = await context(request, "reject");
	if (ctx instanceof Response) return ctx;
	if (!UUID_RE.test(id)) return errorResponse("fraudHoldNotFound");

	const parsed = fraudHoldRejectBodySchema.safeParse(await readJson(request));
	if (!parsed.success)
		return errorResponse("validationFailed", { field: "reason" });

	try {
		await rejectHold(ctx, id, parsed.data.reason);
		const row = await getHoldDetail(ctx, id);
		return Response.json(holdView(row.hold, row.assessment));
	} catch (err) {
		return mapError(err);
	}
}
