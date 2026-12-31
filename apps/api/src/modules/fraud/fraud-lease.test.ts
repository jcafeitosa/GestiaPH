// M53 claim lease (#286): the AI call runs outside any transaction, so the lease, not a lock, is what keeps a second
// evaluation out and what stops a late write-back. Needs TEST_DATABASE_URL; without it the file is skipped.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import type { FraudAssessmentBody } from "@gestiaph/contracts/fraud";
import { eq } from "drizzle-orm";
import { fraudAssessment } from "../../db/schema.ts";
import {
	DEV_COPROPERTY_A,
	DEV_MANAGEMENT_COMPANY_ID,
} from "../../tenant/dev-store.ts";
import {
	ownerInsertCoproperties,
	ownerInsertManagementCompanies,
} from "../../tenant/owner-write.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import type { DecisionSupportPort } from "./ai-port.ts";
import { unwiredCouncilApproval } from "./council-port.ts";
import {
	assessAct,
	FraudAssessmentInProgressError,
	FraudAssessmentLeaseLostError,
	FraudIdempotencyConflictError,
	resetFraudDeps,
	setFraudDeps,
} from "./service.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const FIXED_NOW = new Date("2026-12-10T15:00:00Z");

function tctx(userId: string): TenantContext {
	return {
		userId,
		managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
		copropertyId: DEV_COPROPERTY_A,
		roles: ["accountant"],
	};
}

function cleanBody(): FraudAssessmentBody {
	return {
		act_type: "payment.outgoing",
		subject_type: "payment_intent",
		subject_id: randomUUID(),
		payee_id: null,
		amount_minor: 100_000,
		payee_account_registered: true,
		device_known: true,
		ip_known: true,
	};
}

const okOutcome = {
	status: "ok" as const,
	output: {
		score: 0.1,
		severity: "low" as const,
		reasons: [{ code: "no_signal", summary: "Sin señales adicionales." }],
	},
};

async function storedFor(ctx: TenantContext, key: string): Promise<number> {
	const rows = await withTenantContext(ctx, (tx) =>
		tx
			.select({ id: fraudAssessment.id })
			.from(fraudAssessment)
			.where(eq(fraudAssessment.idempotencyKey, key)),
	);
	return rows.length;
}

describe.skipIf(!DB_TESTS)("M53 claim lease against Postgres", () => {
	beforeAll(async () => {
		await ownerInsertManagementCompanies({
			id: DEV_MANAGEMENT_COMPANY_ID,
			legalName: "Administradora Dev S.A.S.",
		});
		await ownerInsertCoproperties([
			{
				id: DEV_COPROPERTY_A,
				managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
				displayName: "Conjunto Dev A",
				countryCode: "CO",
			},
		]);
	});

	afterAll(() => {
		resetFraudDeps();
	});

	test("a second evaluation with the same key during the AI call is refused and nothing is written twice", async () => {
		const userId = randomUUID();
		const key = `lease-inflight-${randomUUID()}`;
		const body = cleanBody();
		let inner: unknown;
		const ai: DecisionSupportPort = {
			async runDecisionSupport() {
				await assessAct(tctx(userId), body, key).catch((err) => {
					inner = err;
				});
				return okOutcome;
			},
		};
		setFraudDeps({
			now: () => FIXED_NOW,
			ai,
			council: unwiredCouncilApproval,
			aiTimeoutMs: 200,
		});

		const outer = await assessAct(tctx(userId), body, key);
		expect(outer.assessment.idempotencyKey).toBe(key);
		expect(inner).toBeInstanceOf(FraudAssessmentInProgressError);
		expect(await storedFor(tctx(userId), key)).toBe(1);
	});

	test("a write-back after the lease ran out writes nothing and reports a lost lease", async () => {
		const userId = randomUUID();
		const key = `lease-lost-${randomUUID()}`;
		const body = cleanBody();
		const ai: DecisionSupportPort = {
			async runDecisionSupport() {
				// The clock moves past the lease (timeout + grace) while the AI call is in flight.
				setFraudDeps({ now: () => new Date(FIXED_NOW.getTime() + 60_000) });
				return okOutcome;
			},
		};
		setFraudDeps({
			now: () => FIXED_NOW,
			ai,
			council: unwiredCouncilApproval,
			aiTimeoutMs: 200,
		});

		await expect(assessAct(tctx(userId), body, key)).rejects.toBeInstanceOf(
			FraudAssessmentLeaseLostError,
		);
		expect(await storedFor(tctx(userId), key)).toBe(0);
	});

	test("an expired claim with no stored result still rejects the same key with a different body", async () => {
		const userId = randomUUID();
		const key = `lease-body-change-${randomUUID()}`;
		const body = cleanBody();
		const ai: DecisionSupportPort = {
			async runDecisionSupport() {
				setFraudDeps({ now: () => new Date(FIXED_NOW.getTime() + 60_000) });
				return okOutcome;
			},
		};
		setFraudDeps({
			now: () => FIXED_NOW,
			ai,
			council: unwiredCouncilApproval,
			aiTimeoutMs: 200,
		});
		await expect(assessAct(tctx(userId), body, key)).rejects.toBeInstanceOf(
			FraudAssessmentLeaseLostError,
		);

		// The first claim's lease has run out and nothing was stored. A changed body under the same key must conflict.
		setFraudDeps({ now: () => new Date(FIXED_NOW.getTime() + 120_000) });
		const changed = { ...body, amount_minor: (body.amount_minor ?? 0) + 1 };
		await expect(assessAct(tctx(userId), changed, key)).rejects.toBeInstanceOf(
			FraudIdempotencyConflictError,
		);
		expect(await storedFor(tctx(userId), key)).toBe(0);
	});
});
